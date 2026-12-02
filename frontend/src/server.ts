import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import cookieParser from 'cookie-parser';
import express from 'express';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

import {
  AdminGateConfigError,
  createAdminGate,
  loadAdminGateConfig,
  normalizeRequestPath,
  resolveTrustProxyHops,
} from './server/gate';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();

const gateConfig = (() => {
  try {
    return loadAdminGateConfig(process.env);
  } catch (error) {
    if (error instanceof AdminGateConfigError) {
      console.error(`[admin-gate] configuration error: ${error.message}`);
    }

    throw error;
  }
})();

const gate = createAdminGate(gateConfig);

if (!gateConfig) {
  console.warn('[admin-gate] disabled (non-production and ADMIN_GATE_ENABLED is not "true")');
}

app.disable('x-powered-by');
app.set('trust proxy', resolveTrustProxyHops(process.env));

const angularApp = new AngularNodeAppEngine();
const SKIPPED_UPSTREAM_RESPONSE_HEADERS = new Set([
  'connection',
  'content-encoding',
  'content-length',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'set-cookie',
]);

const GATE_COOKIE_NAMES = gateConfig ? [gateConfig.cookieName, gateConfig.csrfCookieName] : [];

function forwardUpstreamHeaders(headers: Headers, res: express.Response): void {
  headers.forEach((value, name) => {
    if (!SKIPPED_UPSTREAM_RESPONSE_HEADERS.has(name.toLowerCase())) {
      res.setHeader(name, value);
    }
  });

  // Preserve multiple Set-Cookie headers without combining them.
  const cookies = headers.getSetCookie();

  if (cookies.length > 0) {
    res.setHeader('set-cookie', cookies);
  }
}

async function forwardUpstreamBody(
  body: ReadableStream<Uint8Array> | null,
  res: express.Response,
): Promise<void> {
  if (!body) {
    res.end();
    return;
  }

  await pipeline(Readable.fromWeb(body as never), res);
}

/**
 * Removes only the gate cookies from an outgoing Cookie header.
 *
 * The admin JWT cookie and every unrelated cookie are forwarded unchanged.
 */
function stripGateCookies(cookieHeader: string | null): string | null {
  if (!cookieHeader) {
    return null;
  }

  const kept = cookieHeader
    .split(';')
    .map((pair) => pair.trim())
    .filter((pair) => pair.length > 0)
    .filter((pair) => {
      const name = pair.split('=')[0]?.trim() ?? '';

      return !GATE_COOKIE_NAMES.includes(name);
    });

  return kept.length > 0 ? kept.join('; ') : null;
}

function isAdminLogoutRequest(req: express.Request): boolean {
  if (req.method !== 'POST') {
    return false;
  }

  const normalized = normalizeRequestPath(req.originalUrl);

  return normalized.ok && normalized.key === '/api/auth/logout';
}

function resolveErrorStatus(error: unknown): number {
  if (typeof error === 'object' && error !== null) {
    const candidate = error as { status?: unknown; statusCode?: unknown };
    const status = candidate.status ?? candidate.statusCode;

    if (typeof status === 'number' && status >= 400 && status < 600) {
      return status;
    }
  }

  return 500;
}

app.use(cookieParser());

// Classify and protect API requests before anything is proxied to the backend.
app.use('/api', gate.apiGuard);

app.get('/robots.txt', (_req, res) => {
  const publicSiteUrl = process.env['PUBLIC_SITE_URL']?.replace(/\/$/, '');
  res
    .type('text/plain')
    .send(
      `User-agent: *\nAllow: /\nDisallow: /admin\n${publicSiteUrl ? `Sitemap: ${publicSiteUrl}/sitemap.xml\n` : ''}`,
    );
});

app.get('/sitemap.xml', async (_req, res, next) => {
  const apiOrigin = process.env['API_ORIGIN'];

  if (!apiOrigin) {
    res.status(503).type('text').send('Sitemap service is not configured');
    return;
  }

  try {
    const sitemap = await fetch(new URL('/api/sitemap.xml', apiOrigin));

    res.status(sitemap.status);
    forwardUpstreamHeaders(sitemap.headers, res);
    await forwardUpstreamBody(sitemap.body, res);
  } catch (error) {
    next(error);
  }
});

app.use('/api', async (req, res, next) => {
  const apiOrigin = process.env['API_ORIGIN'];

  if (!apiOrigin) {
    res.status(503).json({ message: 'API service is not configured' });
    return;
  }

  try {
    const headers = new Headers(req.headers as HeadersInit);

    headers.delete('host');
    headers.delete('connection');

    const forwardedCookie = stripGateCookies(headers.get('cookie'));

    if (forwardedCookie === null) {
      headers.delete('cookie');
    } else {
      headers.set('cookie', forwardedCookie);
    }

    const hasBody = req.method !== 'GET' && req.method !== 'HEAD';

    const upstream = await fetch(new URL(req.originalUrl, apiOrigin), {
      method: req.method,
      headers,
      ...(hasBody ? { body: req as never, duplex: 'half' } : {}),
    } as RequestInit);

    res.status(upstream.status);

    forwardUpstreamHeaders(upstream.headers, res);

    if (res.locals['gateProtected'] === true) {
      res.setHeader('Cache-Control', 'no-store');
    }

    // The backend clears the admin JWT; the frontend clears the gate cookie.
    if (upstream.ok && isAdminLogoutRequest(req)) {
      gate.clearGateCookie(res);
    }

    await forwardUpstreamBody(upstream.body, res);
  } catch (error) {
    next(error);
  }
});

// Gate page, gate status, and gate form submission.
app.use(gate.router);

// Require a verified gate session before Angular renders any admin page.
app.use(gate.pageGuard);

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 *
 * The verified gate context is passed through `REQUEST_CONTEXT` so a
 * server-rendered admin route can never rely on a browser-only guard.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req, res.locals['adminGate'])
    .then((response) => (response ? writeResponseToNodeResponse(response, res) : next()))
    .catch(next);
});

// Safe final error handler: no stack traces, secrets, or request bodies.
app.use(
  (error: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (res.headersSent) {
      res.end();
      return;
    }

    const status = resolveErrorStatus(error);

    console.error('[ssr] request failed:', error instanceof Error ? error.name : 'unknown error');

    res.setHeader('Cache-Control', 'no-store');

    if (req.originalUrl.startsWith('/api')) {
      res.status(status).json({ message: status === 400 ? 'Bad request' : 'Server error' });
      return;
    }

    res
      .status(status)
      .type('text')
      .send(status === 400 ? 'Bad request' : 'Server error');
  },
);

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const rawPort = process.env['PORT'] ?? '4000';
  const port = Number(rawPort);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT value: ${rawPort}`);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Angular SSR server listening on 0.0.0.0:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
