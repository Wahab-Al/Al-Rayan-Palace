import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

export const GATE_TOKEN_VERSION = 'v1';

const MAX_TOKEN_LENGTH = 512;
const CLOCK_SKEW_SECONDS = 60;
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

export interface GateTokenPayload {
  readonly v: 1;
  readonly iat: number;
  readonly exp: number;
  readonly jti: string;
}

export type GateTokenFailure =
  'malformed' | 'signature' | 'version' | 'expired' | 'not-yet-valid' | 'lifetime' | 'invalid-time';

export interface GateTokenResult {
  readonly valid: boolean;
  readonly expiresAt?: number;
  readonly reason?: GateTokenFailure;
}

function sign(secret: Buffer, signingInput: string): string {
  return createHmac('sha256', secret).update(signingInput).digest('base64url');
}

/**
 * Creates a short-lived, HMAC-SHA256 signed gate session token.
 *
 * Format: `v1.<base64url(payload)>.<base64url(signature)>`.
 */
export function signGateToken(
  secret: Buffer,
  ttlSeconds: number,
  now: number = Date.now(),
): string {
  const issuedAt = Math.floor(now / 1000);

  const payload: GateTokenPayload = {
    v: 1,
    iat: issuedAt,
    exp: issuedAt + ttlSeconds,
    jti: randomUUID(),
  };

  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signingInput = `${GATE_TOKEN_VERSION}.${encodedPayload}`;

  return `${signingInput}.${sign(secret, signingInput)}`;
}

function decodeBase64Url(value: string): Buffer | null {
  if (!BASE64URL_PATTERN.test(value) || value.length % 4 === 1) {
    return null;
  }

  const decoded = Buffer.from(value, 'base64url');

  // Re-encoding rejects non-canonical input, including non-zero padding bits.
  return decoded.toString('base64url') === value ? decoded : null;
}

function readPayload(value: Buffer): GateTokenPayload | null {
  let parsed: unknown;

  try {
    parsed = JSON.parse(value.toString('utf8'));
  } catch {
    return null;
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return null;
  }

  const candidate = parsed as Record<string, unknown>;

  if (candidate['v'] !== 1) {
    return null;
  }

  const { iat, exp, jti } = candidate;

  if (!Number.isSafeInteger(iat) || !Number.isSafeInteger(exp)) {
    return null;
  }

  if (typeof jti !== 'string' || jti.length === 0 || jti.length > 64) {
    return null;
  }

  return { v: 1, iat: iat as number, exp: exp as number, jti };
}

/**
 * Verifies a gate token.
 *
 * Rejects malformed or non-canonical input, a wrong version, an invalid
 * signature, an expired token, a future or negative `iat`, a non-positive
 * lifetime, and a lifetime longer than the configured maximum.
 */
export function verifyGateToken(
  secret: Buffer,
  token: unknown,
  maxTtlSeconds: number,
  now: number = Date.now(),
): GateTokenResult {
  if (typeof token !== 'string' || token.length === 0 || token.length > MAX_TOKEN_LENGTH) {
    return { valid: false, reason: 'malformed' };
  }

  const parts = token.split('.');

  if (parts.length !== 3) {
    return { valid: false, reason: 'malformed' };
  }

  const [version, encodedPayload, signature] = parts as [string, string, string];

  if (version !== GATE_TOKEN_VERSION) {
    return { valid: false, reason: 'version' };
  }

  const payloadBuffer = decodeBase64Url(encodedPayload);
  const signatureBuffer = decodeBase64Url(signature);

  if (!payloadBuffer || !signatureBuffer) {
    return { valid: false, reason: 'malformed' };
  }

  // Verify the signature before parsing the untrusted payload.
  const expectedBuffer = Buffer.from(sign(secret, `${version}.${encodedPayload}`), 'base64url');

  if (expectedBuffer.length !== signatureBuffer.length) {
    return { valid: false, reason: 'signature' };
  }

  if (!timingSafeEqual(expectedBuffer, signatureBuffer)) {
    return { valid: false, reason: 'signature' };
  }

  const payload = readPayload(payloadBuffer);

  if (!payload) {
    return { valid: false, reason: 'malformed' };
  }

  const nowSeconds = Math.floor(now / 1000);

  if (payload.iat < 0) {
    return { valid: false, reason: 'invalid-time' };
  }

  if (payload.exp <= payload.iat) {
    return { valid: false, reason: 'invalid-time' };
  }

  if (payload.exp - payload.iat > maxTtlSeconds + CLOCK_SKEW_SECONDS) {
    return { valid: false, reason: 'lifetime' };
  }

  if (payload.iat > nowSeconds + CLOCK_SKEW_SECONDS) {
    return { valid: false, reason: 'not-yet-valid' };
  }

  if (payload.exp <= nowSeconds) {
    return { valid: false, reason: 'expired' };
  }

  return { valid: true, expiresAt: payload.exp * 1000 };
}
