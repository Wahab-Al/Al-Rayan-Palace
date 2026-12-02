import { randomBytes, scryptSync } from 'node:crypto';

export const GATE_TEST_CODE = 'gate-e2e-access-code';
export const GATE_TEST_SECRET = 'gate-e2e-hmac-secret-that-is-long-enough-1234';

export const GATE_PORT = 4201;
export const MOCK_API_PORT = 5099;

export const GATE_BASE_URL = `http://127.0.0.1:${GATE_PORT}`;
export const MOCK_API_URL = `http://127.0.0.1:${MOCK_API_PORT}`;

export const GATE_COOKIE_NAME = 'alrayan_admin_gate';
export const ADMIN_COOKIE_NAME = 'alrayan_admin_token';
export const ADMIN_COOKIE_VALUE = 'gate-e2e-admin-jwt';

/** Mirrors the production scrypt serialization format for test configuration. */
export function createTestGateHash(code: string = GATE_TEST_CODE): string {
  const N = 16_384;
  const r = 8;
  const p = 1;
  const salt = randomBytes(16);
  const hash = scryptSync(code, salt, 32, { N, r, p, maxmem: 64 * 1024 * 1024 });

  return ['scrypt', N, r, p, salt.toString('base64url'), hash.toString('base64url')].join('$');
}
