import { createHmac } from 'node:crypto';

import { signGateToken, verifyGateToken } from './token';

const SECRET = Buffer.from('unit-test-secret-that-is-at-least-32-chars');
const OTHER_SECRET = Buffer.from('a-different-secret-that-is-also-32-chars');
const MAX_TTL = 1800;
const NOW_MS = 1_700_000_000_000;
const NOW_SECONDS = Math.floor(NOW_MS / 1000);
const BASE64URL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function tokenParts(token: string): [string, string, string] {
  const parts = token.split('.');
  expect(parts).toHaveLength(3);

  return parts as [string, string, string];
}

function signEncodedPayload(encodedPayload: string, secret: Buffer = SECRET): string {
  const signingInput = `v1.${encodedPayload}`;
  const signature = createHmac('sha256', secret).update(signingInput).digest('base64url');

  return `${signingInput}.${signature}`;
}

function signPayload(payload: Record<string, unknown>, secret: Buffer = SECRET): string {
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');

  return signEncodedPayload(encodedPayload, secret);
}

function makeNonCanonical(value: string): string {
  const remainder = value.length % 4;

  expect(remainder).not.toBe(0);
  expect(remainder).not.toBe(1);

  const lastIndex = BASE64URL_ALPHABET.indexOf(value[value.length - 1]);

  expect(lastIndex).toBeGreaterThanOrEqual(0);

  return `${value.slice(0, -1)}${BASE64URL_ALPHABET[lastIndex ^ 1]}`;
}

describe('gate token', () => {
  it('signs and verifies a token', () => {
    const token = signGateToken(SECRET, MAX_TTL);
    const result = verifyGateToken(SECRET, token, MAX_TTL);

    expect(result.valid).toBe(true);
    expect(result.expiresAt).toBeGreaterThan(Date.now());
  });

  it('rejects a tampered payload', () => {
    const [version, payload, signature] = tokenParts(signGateToken(SECRET, MAX_TTL));
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<
      string,
      unknown
    >;
    decoded['exp'] = Number(decoded['exp']) + 10_000;

    const tamperedPayload = Buffer.from(JSON.stringify(decoded), 'utf8').toString('base64url');
    const result = verifyGateToken(SECRET, `${version}.${tamperedPayload}.${signature}`, MAX_TTL);

    expect(result.valid).toBe(false);
    expect(result.reason).toBe('signature');
  });

  it('rejects a tampered signature', () => {
    const [version, payload, signature] = tokenParts(signGateToken(SECRET, MAX_TTL));
    const flipped = signature.startsWith('a') ? `b${signature.slice(1)}` : `a${signature.slice(1)}`;

    const result = verifyGateToken(SECRET, `${version}.${payload}.${flipped}`, MAX_TTL);

    expect(result.valid).toBe(false);
    expect(result.reason).toBe('signature');
  });

  it('rejects a token signed with a different secret', () => {
    const token = signGateToken(OTHER_SECRET, MAX_TTL);

    expect(verifyGateToken(SECRET, token, MAX_TTL).valid).toBe(false);
  });

  it('rejects an expired token', () => {
    const token = signGateToken(SECRET, 60, NOW_MS - 120_000);

    const result = verifyGateToken(SECRET, token, MAX_TTL, NOW_MS);

    expect(result.valid).toBe(false);
    expect(result.reason).toBe('expired');
  });

  it('rejects a token whose expiry equals its issued-at', () => {
    const iat = NOW_SECONDS + 10;
    const token = signPayload({ v: 1, iat, exp: iat, jti: 'equal-exp-iat' });

    const result = verifyGateToken(SECRET, token, MAX_TTL, NOW_MS);

    expect(result.valid).toBe(false);
    expect(result.reason).toBe('invalid-time');
  });

  it('rejects a token whose expiry is earlier than its issued-at', () => {
    const iat = NOW_SECONDS + 10;
    const token = signPayload({ v: 1, iat, exp: iat - 1, jti: 'early-exp' });

    const result = verifyGateToken(SECRET, token, MAX_TTL, NOW_MS);

    expect(result.valid).toBe(false);
    expect(result.reason).toBe('invalid-time');
  });

  it('rejects a negative issued-at value', () => {
    const token = signPayload({
      v: 1,
      iat: -1,
      exp: NOW_SECONDS + 60,
      jti: 'negative-iat',
    });

    const result = verifyGateToken(SECRET, token, MAX_TTL, NOW_MS);

    expect(result.valid).toBe(false);
    expect(result.reason).toBe('invalid-time');
  });

  it('accepts a token within the configured TTL', () => {
    const token = signPayload({
      v: 1,
      iat: NOW_SECONDS,
      exp: NOW_SECONDS + MAX_TTL,
      jti: 'within-ttl',
    });

    const result = verifyGateToken(SECRET, token, MAX_TTL, NOW_MS);

    expect(result.valid).toBe(true);
    expect(result.expiresAt).toBe((NOW_SECONDS + MAX_TTL) * 1000);
  });

  it('rejects a future issued-at value', () => {
    const token = signGateToken(SECRET, MAX_TTL, Date.now() + 60 * 60 * 1000);

    const result = verifyGateToken(SECRET, token, MAX_TTL);

    expect(result.valid).toBe(false);
    expect(result.reason).toBe('not-yet-valid');
  });

  it('rejects a lifetime longer than the configured maximum', () => {
    const token = signGateToken(SECRET, MAX_TTL * 10);

    const result = verifyGateToken(SECRET, token, MAX_TTL);

    expect(result.valid).toBe(false);
    expect(result.reason).toBe('lifetime');
  });

  it('rejects a wrong version', () => {
    const [version, payload, signature] = tokenParts(signGateToken(SECRET, MAX_TTL));

    expect(verifyGateToken(SECRET, `v2.${payload}.${signature}`, MAX_TTL).reason).toBe('version');
    expect(version).toBe('v1');
  });

  it.each([['not-a-token'], ['v1.only-two-parts'], ['v1...'], ['v1.!!!.???'], ['v1.eyJ2IjoxfQ.']])(
    'rejects malformed tokens: %s',
    (token) => {
      expect(verifyGateToken(SECRET, token, MAX_TTL).valid).toBe(false);
    },
  );

  it('rejects malformed payload and signature Base64URL values', () => {
    const [version, payload, signature] = tokenParts(signGateToken(SECRET, MAX_TTL, NOW_MS));

    expect(
      verifyGateToken(SECRET, `${version}.${payload}=.${signature}`, MAX_TTL, NOW_MS).reason,
    ).toBe('malformed');
    expect(
      verifyGateToken(SECRET, `${version}.${payload}.${signature}=`, MAX_TTL, NOW_MS).reason,
    ).toBe('malformed');
    expect(verifyGateToken(SECRET, `${version}.A.${signature}`, MAX_TTL, NOW_MS).reason).toBe(
      'malformed',
    );
  });

  it('rejects a non-canonical Base64URL payload', () => {
    let encodedPayload = '';

    for (let length = 1; length <= 8; length += 1) {
      const payload = {
        v: 1,
        iat: NOW_SECONDS,
        exp: NOW_SECONDS + 60,
        jti: 'j'.repeat(length),
      };

      encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');

      if (encodedPayload.length % 4 !== 0) {
        break;
      }
    }

    const token = signEncodedPayload(makeNonCanonical(encodedPayload));
    const result = verifyGateToken(SECRET, token, MAX_TTL, NOW_MS);

    expect(result.valid).toBe(false);
    expect(result.reason).toBe('malformed');
  });

  it('rejects a non-canonical Base64URL signature', () => {
    const [version, payload, signature] = tokenParts(signGateToken(SECRET, MAX_TTL, NOW_MS));
    const nonCanonicalSignature = makeNonCanonical(signature);

    const result = verifyGateToken(
      SECRET,
      `${version}.${payload}.${nonCanonicalSignature}`,
      MAX_TTL,
      NOW_MS,
    );

    expect(result.valid).toBe(false);
    expect(result.reason).toBe('malformed');
  });

  it('rejects non-string and oversized tokens', () => {
    expect(verifyGateToken(SECRET, undefined, MAX_TTL).valid).toBe(false);
    expect(verifyGateToken(SECRET, 42, MAX_TTL).valid).toBe(false);
    expect(verifyGateToken(SECRET, 'v1.' + 'a'.repeat(600), MAX_TTL).valid).toBe(false);
  });

  it('produces a unique token per call', () => {
    expect(signGateToken(SECRET, MAX_TTL)).not.toBe(signGateToken(SECRET, MAX_TTL));
  });
});
