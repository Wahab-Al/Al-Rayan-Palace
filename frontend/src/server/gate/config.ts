import { parseScryptHash, type ScryptHash } from './password';

export const DEFAULT_GATE_TTL_SECONDS = 1800;
export const DEFAULT_GATE_MAX_ATTEMPTS = 10;
export const DEFAULT_GATE_WINDOW_MINUTES = 15;

const MIN_GATE_TTL_SECONDS = 60;
const MAX_GATE_TTL_SECONDS = 86_400;
const MIN_GATE_MAX_ATTEMPTS = 1;
const MAX_GATE_MAX_ATTEMPTS = 100;
const MIN_GATE_WINDOW_MINUTES = 1;
const MAX_GATE_WINDOW_MINUTES = 1440;
const MIN_GATE_SECRET_LENGTH = 32;
const TEST_CLIENT_KEY_HEADER_PATTERN = /^[A-Za-z0-9-]+$/;

export const PRODUCTION_GATE_COOKIE = '__Host-alrayan_admin_gate';
export const PRODUCTION_GATE_CSRF_COOKIE = '__Host-alrayan_admin_gate_csrf';
export const DEVELOPMENT_GATE_COOKIE = 'alrayan_admin_gate';
export const DEVELOPMENT_GATE_CSRF_COOKIE = 'alrayan_admin_gate_csrf';

export type EnvRecord = Readonly<Record<string, string | undefined>>;

export interface AdminGateConfig {
  readonly cookieName: string;
  readonly csrfCookieName: string;
  readonly secret: Buffer;
  readonly codeHash: ScryptHash;
  readonly ttlSeconds: number;
  readonly maxAttempts: number;
  readonly windowMs: number;
  readonly allowedOrigins: readonly string[];
  readonly secureCookies: boolean;
  readonly isProduction: boolean;
  /**
   * Test-only header used to partition the in-memory rate limiter. Always
   * `null` in production so arbitrary forwarded headers are never trusted.
   */
  readonly testClientKeyHeader: string | null;
}

/** Configuration failure that never includes secret material in its message. */
export class AdminGateConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AdminGateConfigError';
  }
}

export function isProductionEnvironment(env: EnvRecord): boolean {
  return env['NODE_ENV'] === 'production';
}

function readBoolean(value: string | undefined): boolean | null {
  if (value === undefined || value.trim() === '') {
    return null;
  }

  const normalized = value.trim().toLowerCase();

  if (normalized === 'true' || normalized === '1' || normalized === 'yes') {
    return true;
  }

  if (normalized === 'false' || normalized === '0' || normalized === 'no') {
    return false;
  }

  return null;
}

function readBoundedInteger(
  env: EnvRecord,
  name: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const raw = env[name];

  if (raw === undefined || raw.trim() === '') {
    return fallback;
  }

  const value = Number(raw);

  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new AdminGateConfigError(`${name} must be an integer between ${min} and ${max}`);
  }

  return value;
}

function parseAllowedOrigins(env: EnvRecord): readonly string[] {
  const explicit = env['ADMIN_GATE_ALLOWED_ORIGIN']?.trim();
  const raw = explicit ? explicit : (env['PUBLIC_SITE_URL'] ?? '');
  const origins = new Set<string>();

  for (const candidate of raw.split(',')) {
    const trimmed = candidate.trim();

    if (!trimmed) {
      continue;
    }

    let origin: string;

    try {
      origin = new URL(trimmed).origin;
    } catch {
      throw new AdminGateConfigError('ADMIN_GATE_ALLOWED_ORIGIN must contain absolute URLs');
    }

    if (origin === 'null') {
      throw new AdminGateConfigError('ADMIN_GATE_ALLOWED_ORIGIN must contain absolute URLs');
    }

    origins.add(origin);
  }

  return [...origins];
}

/**
 * Resolves the opt-in, test-only header used to isolate rate-limit buckets.
 *
 * The header is honored only when `NODE_ENV === 'test'`. Development, staging,
 * production, and every other environment ignore it entirely. It exists solely
 * so local Playwright runs can simulate distinct clients while
 * `TRUST_PROXY_HOPS` stays at `0` and arbitrary `X-Forwarded-For` headers
 * remain untrusted.
 */
function resolveTestClientKeyHeader(env: EnvRecord): string | null {
  if (env['NODE_ENV'] !== 'test') {
    return null;
  }

  const raw = env['ADMIN_GATE_TEST_CLIENT_KEY_HEADER']?.trim().toLowerCase();

  if (!raw) {
    return null;
  }

  if (!TEST_CLIENT_KEY_HEADER_PATTERN.test(raw)) {
    throw new AdminGateConfigError(
      'ADMIN_GATE_TEST_CLIENT_KEY_HEADER must be a valid HTTP header name',
    );
  }

  return raw;
}

/**
 * Resolves the trusted proxy hop count.
 *
 * Numeric hops are required so `req.ip` cannot be spoofed through an
 * attacker-controlled `X-Forwarded-For` header. `true` is never accepted.
 */
export function resolveTrustProxyHops(env: EnvRecord): number {
  const raw = env['TRUST_PROXY_HOPS'];

  if (raw === undefined || raw.trim() === '') {
    return isProductionEnvironment(env) ? 1 : 0;
  }

  const value = Number(raw.trim());

  if (!Number.isSafeInteger(value) || value < 0 || value > 10) {
    throw new AdminGateConfigError('TRUST_PROXY_HOPS must be an integer between 0 and 10');
  }

  return value;
}

/**
 * Loads the gate configuration.
 *
 * - Production always enables the gate and fails closed on invalid configuration.
 * - Non-production enables the gate only when `ADMIN_GATE_ENABLED=true`.
 * - Returns `null` when the gate is intentionally disabled outside production.
 */
export function loadAdminGateConfig(env: EnvRecord): AdminGateConfig | null {
  const isProduction = isProductionEnvironment(env);
  const enabledFlag = readBoolean(env['ADMIN_GATE_ENABLED']);

  if (!isProduction && enabledFlag !== true) {
    return null;
  }

  const secretValue = env['ADMIN_GATE_SECRET']?.trim() ?? '';

  if (secretValue.length < MIN_GATE_SECRET_LENGTH) {
    throw new AdminGateConfigError(
      `ADMIN_GATE_SECRET must be at least ${MIN_GATE_SECRET_LENGTH} characters`,
    );
  }

  const hashValue = env['ADMIN_GATE_CODE_HASH']?.trim() ?? '';

  if (!hashValue) {
    throw new AdminGateConfigError('ADMIN_GATE_CODE_HASH is required');
  }

  let codeHash: ScryptHash;

  try {
    codeHash = parseScryptHash(hashValue);
  } catch {
    throw new AdminGateConfigError('ADMIN_GATE_CODE_HASH is malformed');
  }

  const allowedOrigins = parseAllowedOrigins(env);

  if (allowedOrigins.length === 0) {
    throw new AdminGateConfigError(
      'ADMIN_GATE_ALLOWED_ORIGIN or PUBLIC_SITE_URL must be configured',
    );
  }

  const ttlSeconds = readBoundedInteger(
    env,
    'ADMIN_GATE_TTL_SECONDS',
    DEFAULT_GATE_TTL_SECONDS,
    MIN_GATE_TTL_SECONDS,
    MAX_GATE_TTL_SECONDS,
  );

  const maxAttempts = readBoundedInteger(
    env,
    'ADMIN_GATE_MAX_ATTEMPTS',
    DEFAULT_GATE_MAX_ATTEMPTS,
    MIN_GATE_MAX_ATTEMPTS,
    MAX_GATE_MAX_ATTEMPTS,
  );

  const windowMinutes = readBoundedInteger(
    env,
    'ADMIN_GATE_WINDOW_MINUTES',
    DEFAULT_GATE_WINDOW_MINUTES,
    MIN_GATE_WINDOW_MINUTES,
    MAX_GATE_WINDOW_MINUTES,
  );

  return {
    cookieName: isProduction ? PRODUCTION_GATE_COOKIE : DEVELOPMENT_GATE_COOKIE,
    csrfCookieName: isProduction ? PRODUCTION_GATE_CSRF_COOKIE : DEVELOPMENT_GATE_CSRF_COOKIE,
    secret: Buffer.from(secretValue, 'utf8'),
    codeHash,
    ttlSeconds,
    maxAttempts,
    windowMs: windowMinutes * 60 * 1000,
    allowedOrigins,
    secureCookies: isProduction,
    isProduction,
    testClientKeyHeader: resolveTestClientKeyHeader(env),
  };
}
