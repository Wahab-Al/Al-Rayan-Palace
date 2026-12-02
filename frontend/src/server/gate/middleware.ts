import express, { type Request, type RequestHandler, type Response, type Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import type { AdminGateConfig } from './config';
import { createCsrfToken, csrfTokensMatch } from './csrf';
import { renderGatePage } from './page';
import {
  classifyApiRequest,
  isAdminPagePath,
  isGatePagePath,
  normalizeRequestPath,
  sanitizeNextPath,
} from './paths';
import { verifyGateCode } from './password';
import { signGateToken, verifyGateToken } from './token';

export interface AdminGateContext {
  readonly adminGateVerified: true;
  readonly adminGateExpiresAt: number;
}

export interface AdminGate {
  readonly enabled: boolean;
  readonly apiGuard: RequestHandler;
  readonly pageGuard: RequestHandler;
  readonly router: Router;
  /** Clears the gate cookie; used after a successful admin logout. */
  clearGateCookie(res: Response): void;
}

const CSRF_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

const GATE_PAGE_HEADERS: Readonly<Record<string, string>> = {
  'Cache-Control': 'no-store, max-age=0',
  Vary: 'Cookie',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin',
  'Content-Security-Policy':
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};

function readCookie(req: Request, name: string): string | undefined {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const value = cookies?.[name];

  return typeof value === 'string' ? value : undefined;
}

function readBodyValue(req: Request, name: string): unknown {
  const body = req.body as Record<string, unknown> | undefined;

  return body?.[name];
}

/**
 * Test-only rate-limit partition. Production never sets a test header, so the
 * limiter keeps using Express's default `req.ip` key.
 */
function createRateLimitKeyGenerator(
  config: AdminGateConfig,
): ((req: Request) => string) | undefined {
  const header = config.testClientKeyHeader;

  if (!header) {
    return undefined;
  }

  return (req) => req.get(header)?.trim() || req.socket.remoteAddress || 'unknown';
}

function requestOrigin(req: Request): string | null {
  const source = req.get('origin') ?? req.get('referer');

  if (!source) {
    return null;
  }

  try {
    const origin = new URL(source).origin;

    return origin === 'null' ? null : origin;
  } catch {
    return null;
  }
}

/**
 * Creates the gate middleware for a validated configuration.
 *
 * A `null` configuration means the gate is intentionally disabled outside
 * production; every guard then passes through unchanged.
 */
export function createAdminGate(config: AdminGateConfig | null): AdminGate {
  if (!config) {
    const passThrough: RequestHandler = (_req, _res, next) => next();
    const router = express.Router();

    // Outside production the gate is disabled, but the client guard still asks
    // the server. Report "verified" so development behaves like an open gate.
    router.get('/admin/gate', (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.redirect(303, sanitizeNextPath(req.query['next']));
    });

    router.get('/admin/gate/status', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Vary', 'Cookie');
      res.json({ verified: true });
    });

    router.post('/admin/gate', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.status(404).json({ message: 'Not found' });
    });

    return {
      enabled: false,
      apiGuard: passThrough,
      pageGuard: passThrough,
      router,
      clearGateCookie: () => undefined,
    };
  }

  const baseCookieOptions = {
    httpOnly: true,
    secure: config.secureCookies,
    sameSite: 'strict' as const,
    path: '/',
  };

  const setGateCookie = (res: Response, expiresAt: number): void => {
    const token = signGateToken(config.secret, config.ttlSeconds);

    res.cookie(config.cookieName, token, {
      ...baseCookieOptions,
      maxAge: Math.max(0, expiresAt - Date.now()),
    });
  };

  const setCsrfCookie = (res: Response, token: string): void => {
    res.cookie(config.csrfCookieName, token, {
      ...baseCookieOptions,
      maxAge: config.ttlSeconds * 1000,
    });
  };

  const clearGateCookie = (res: Response): void => {
    res.clearCookie(config.cookieName, baseCookieOptions);
  };

  const clearCsrfCookie = (res: Response): void => {
    res.clearCookie(config.csrfCookieName, baseCookieOptions);
  };

  const verifyRequest = (req: Request) =>
    verifyGateToken(config.secret, readCookie(req, config.cookieName), config.ttlSeconds);

  const applyGatePageHeaders = (res: Response): void => {
    for (const [name, value] of Object.entries(GATE_PAGE_HEADERS)) {
      res.setHeader(name, value);
    }
  };

  const sendGatePage = (
    res: Response,
    status: number,
    options: { csrfToken: string; next: string; error?: string },
  ): void => {
    applyGatePageHeaders(res);
    res.status(status).type('html').send(renderGatePage(options));
  };

  const issueCsrfToken = (res: Response): string => {
    const token = createCsrfToken();
    setCsrfCookie(res, token);

    return token;
  };

  const apiGuard: RequestHandler = (req, res, next) => {
    const normalized = normalizeRequestPath(req.originalUrl);

    if (!normalized.ok) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(400).json({ message: 'Bad request' });
      return;
    }

    const classification = classifyApiRequest(normalized.key, req.method);

    if (classification === 'unknown') {
      res.setHeader('Cache-Control', 'no-store');
      res.status(404).json({ message: 'Not found' });
      return;
    }

    if (classification !== 'protected') {
      next();
      return;
    }

    res.setHeader('Cache-Control', 'no-store');

    const verification = verifyRequest(req);

    if (!verification.valid || verification.expiresAt === undefined) {
      res.setHeader('X-Admin-Gate-Required', '1');
      res.status(401).json({ message: 'Admin access code required' });
      return;
    }

    const context: AdminGateContext = {
      adminGateVerified: true,
      adminGateExpiresAt: verification.expiresAt,
    };

    res.locals['adminGate'] = context;
    res.locals['gateProtected'] = true;
    next();
  };

  const pageGuard: RequestHandler = (req, res, next) => {
    const normalized = normalizeRequestPath(req.originalUrl);

    if (!normalized.ok) {
      res.status(400).type('text').send('Bad request');
      return;
    }

    if (!isAdminPagePath(normalized.key) || isGatePagePath(normalized.key)) {
      next();
      return;
    }

    const verification = verifyRequest(req);

    if (verification.valid && verification.expiresAt !== undefined) {
      const context: AdminGateContext = {
        adminGateVerified: true,
        adminGateExpiresAt: verification.expiresAt,
      };

      res.locals['adminGate'] = context;
      res.setHeader('Cache-Control', 'no-store');
      next();
      return;
    }

    res.setHeader('Cache-Control', 'no-store');
    res.redirect(302, `/admin/gate?next=${encodeURIComponent(req.originalUrl)}`);
  };

  const gateLimiter = rateLimit({
    windowMs: config.windowMs,
    limit: config.maxAttempts,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: createRateLimitKeyGenerator(config),
    handler: (req, res) => {
      const nextTarget = sanitizeNextPath(req.body?.['next'] ?? req.query['next']);
      const csrfToken = issueCsrfToken(res);

      sendGatePage(res, 429, {
        csrfToken,
        next: nextTarget,
        error: 'Too many attempts. Try again in a few minutes.',
      });
    },
  });

  const router = express.Router();

  router.get('/admin/gate', (req, res) => {
    const nextTarget = sanitizeNextPath(req.query['next']);

    const verification = verifyRequest(req);

    if (verification.valid) {
      clearCsrfCookie(res);
      res.setHeader('Cache-Control', 'no-store');
      res.redirect(303, nextTarget);
      return;
    }

    sendGatePage(res, 200, { csrfToken: issueCsrfToken(res), next: nextTarget });
  });

  router.get('/admin/gate/status', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Vary', 'Cookie');

    const verification = verifyRequest(req);

    if (verification.valid && verification.expiresAt !== undefined) {
      res.json({ verified: true, expiresAt: verification.expiresAt });
      return;
    }

    res.setHeader('X-Admin-Gate-Required', '1');
    res.status(401).json({ verified: false });
  });

  router.post(
    '/admin/gate',
    gateLimiter,
    express.urlencoded({ extended: false, limit: '4kb', parameterLimit: 10 }),
    async (req, res, next) => {
      try {
        const nextTarget = sanitizeNextPath(readBodyValue(req, 'next'));

        const providedOrigin = requestOrigin(req);

        if (!providedOrigin || !config.allowedOrigins.includes(providedOrigin)) {
          sendGatePage(res, 403, {
            csrfToken: issueCsrfToken(res),
            next: nextTarget,
            error: 'Request origin is not allowed.',
          });
          return;
        }

        const csrfCookie = readCookie(req, config.csrfCookieName);
        const csrfValue = readBodyValue(req, 'csrf');

        if (
          !csrfCookie ||
          !CSRF_TOKEN_PATTERN.test(csrfCookie) ||
          !csrfTokensMatch(csrfCookie, csrfValue)
        ) {
          sendGatePage(res, 403, {
            csrfToken: issueCsrfToken(res),
            next: nextTarget,
            error: 'Your session expired. Please try again.',
          });
          return;
        }

        const verified = await verifyGateCode(readBodyValue(req, 'code'), config.codeHash);

        if (!verified) {
          sendGatePage(res, 401, {
            csrfToken: issueCsrfToken(res),
            next: nextTarget,
            error: 'Incorrect access code.',
          });
          return;
        }

        clearCsrfCookie(res);
        setGateCookie(res, Date.now() + config.ttlSeconds * 1000);
        res.setHeader('Cache-Control', 'no-store');
        res.redirect(303, nextTarget);
      } catch (error) {
        next(error);
      }
    },
  );

  return { enabled: true, apiGuard, pageGuard, router, clearGateCookie };
}
