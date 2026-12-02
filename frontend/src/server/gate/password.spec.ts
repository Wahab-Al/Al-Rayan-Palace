import { randomBytes, scryptSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  createScryptHash,
  createScryptHashSync,
  DEFAULT_SCRYPT_PARAMETERS,
  parseScryptHash,
  verifyGateCode,
} from './password';

const DEFAULT_HASH_PREFIX = 'scrypt$16384$8$1$';
const BASE64URL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const VALID_SALT = Buffer.alloc(16).toString('base64url');
const VALID_HASH = Buffer.alloc(32).toString('base64url');

interface StoredHashOptions {
  readonly N?: number;
  readonly r?: number;
  readonly p?: number;
  readonly salt?: string;
  readonly hash?: string;
}

function storedHash(options: StoredHashOptions = {}): string {
  const {
    N = DEFAULT_SCRYPT_PARAMETERS.N,
    r = DEFAULT_SCRYPT_PARAMETERS.r,
    p = DEFAULT_SCRYPT_PARAMETERS.p,
    salt = VALID_SALT,
    hash = VALID_HASH,
  } = options;

  return `scrypt$${N}$${r}$${p}$${salt}$${hash}`;
}

function makeNonCanonical(value: string): string {
  const remainder = value.length % 4;

  expect(remainder).not.toBe(0);
  expect(remainder).not.toBe(1);

  const lastIndex = BASE64URL_ALPHABET.indexOf(value[value.length - 1]);

  expect(lastIndex).toBeGreaterThanOrEqual(0);

  return `${value.slice(0, -1)}${BASE64URL_ALPHABET[lastIndex ^ 1]}`;
}

describe('scrypt access-code hashing', () => {
  it('accepts the approved default parameters', () => {
    const hash = createScryptHashSync('access-code');
    const parsed = parseScryptHash(hash);

    expect(hash.startsWith(DEFAULT_HASH_PREFIX)).toBe(true);
    expect(parsed.N).toBe(DEFAULT_SCRYPT_PARAMETERS.N);
    expect(parsed.r).toBe(DEFAULT_SCRYPT_PARAMETERS.r);
    expect(parsed.p).toBe(DEFAULT_SCRYPT_PARAMETERS.p);
    expect(parsed.salt).toHaveLength(16);
    expect(parsed.hash).toHaveLength(32);
  });

  it('creates asynchronous hashes with the approved default parameters', async () => {
    const hash = await createScryptHash('access-code');
    const parsed = parseScryptHash(hash);

    expect(hash.startsWith(DEFAULT_HASH_PREFIX)).toBe(true);
    expect(parsed.salt).toHaveLength(16);
    expect(parsed.hash).toHaveLength(32);
  });

  it.each([
    ['N = 8192', { N: 8192, r: 8, p: 1 }],
    ['N = 32768', { N: 32768, r: 8, p: 1 }],
    ['r = 7', { N: 16384, r: 7, p: 1 }],
    ['r = 9', { N: 16384, r: 9, p: 1 }],
    ['p = 0', { N: 16384, r: 8, p: 0 }],
    ['p = 2', { N: 16384, r: 8, p: 2 }],
  ])('rejects unsupported parameters: %s', async (_label, parameters) => {
    expect(() => parseScryptHash(storedHash(parameters))).toThrow(RangeError);
    expect(() => createScryptHashSync('access-code', parameters)).toThrow(RangeError);
    await expect(createScryptHash('access-code', parameters)).rejects.toThrow(RangeError);
  });

  it('rejects unsupported parameters before invoking Scrypt', async () => {
    // N=1024 is valid for Node's Scrypt, so our own validation must reject it.
    const parameters = { N: 1024, r: 8, p: 1 };

    expect(() => createScryptHashSync('access-code', parameters)).toThrow('Scrypt N must be 16384');
    await expect(createScryptHash('access-code', parameters)).rejects.toThrow(
      'Scrypt N must be 16384',
    );
  });

  it('rejects unsupported parsed parameters before invoking Scrypt', async () => {
    const salt = randomBytes(16);
    const hash = scryptSync('access-code', salt, 32, {
      N: 1024,
      r: 8,
      p: 1,
      maxmem: 64 * 1024 * 1024,
    });
    const parsed = { N: 1024, r: 8, p: 1, salt, hash };

    // Without parameter validation this matching N=1024 hash would verify.
    await expect(verifyGateCode('access-code', parsed)).resolves.toBe(false);
  });

  it('verifies correct codes and rejects incorrect codes', async () => {
    const parsed = parseScryptHash(createScryptHashSync('correct horse battery staple'));

    await expect(verifyGateCode('correct horse battery staple', parsed)).resolves.toBe(true);
    await expect(verifyGateCode('incorrect horse battery staple', parsed)).resolves.toBe(false);
  });

  it('keeps timing-safe comparison in access-code verification', () => {
    const source = readFileSync(join(process.cwd(), 'src/server/gate/password.ts'), 'utf8');

    expect(source).toContain('timingSafeEqual(derived, parsed.hash)');
  });

  it('rejects empty, non-string, and oversized codes without throwing', async () => {
    const parsed = parseScryptHash(createScryptHashSync('right-code'));

    await expect(verifyGateCode('', parsed)).resolves.toBe(false);
    await expect(verifyGateCode(undefined, parsed)).resolves.toBe(false);
    await expect(verifyGateCode(42, parsed)).resolves.toBe(false);
    await expect(verifyGateCode('a'.repeat(513), parsed)).resolves.toBe(false);
  });

  it('supports Unicode access codes', async () => {
    const code = 'رمز-الوصول-الخاص';
    const parsed = parseScryptHash(createScryptHashSync(code));

    await expect(verifyGateCode(code, parsed)).resolves.toBe(true);
  });

  it('serializes without exposing the plaintext code', () => {
    const hash = createScryptHashSync('super-secret-code');

    expect(hash.startsWith(DEFAULT_HASH_PREFIX)).toBe(true);
    expect(hash).not.toContain('super-secret-code');
    expect(hash.split('$')).toHaveLength(6);
  });
});

describe('stored hash Base64URL validation', () => {
  it('accepts canonical unpadded Base64URL values', () => {
    const parsed = parseScryptHash(storedHash());

    expect(parsed.salt).toEqual(Buffer.alloc(16));
    expect(parsed.hash).toEqual(Buffer.alloc(32));
  });

  it('rejects invalid Base64URL characters', () => {
    expect(() => parseScryptHash(storedHash({ salt: `${VALID_SALT.slice(0, -1)}!` }))).toThrow(
      TypeError,
    );
    expect(() => parseScryptHash(storedHash({ hash: `${VALID_HASH.slice(0, -1)}*` }))).toThrow(
      TypeError,
    );
  });

  it('rejects padded Base64URL values', () => {
    expect(() => parseScryptHash(storedHash({ salt: `${VALID_SALT}=` }))).toThrow(TypeError);
    expect(() => parseScryptHash(storedHash({ hash: `${VALID_HASH}=` }))).toThrow(TypeError);
  });

  it('rejects non-canonical Base64URL values', () => {
    expect(() => parseScryptHash(storedHash({ salt: makeNonCanonical(VALID_SALT) }))).toThrow(
      TypeError,
    );
    expect(() => parseScryptHash(storedHash({ hash: makeNonCanonical(VALID_HASH) }))).toThrow(
      TypeError,
    );
  });

  it('rejects malformed Base64URL lengths', () => {
    expect(() => parseScryptHash(storedHash({ salt: 'A' }))).toThrow(TypeError);
    expect(() => parseScryptHash(storedHash({ hash: 'A' }))).toThrow(TypeError);
  });

  it('rejects salt and hash values with invalid lengths', () => {
    expect(() =>
      parseScryptHash(storedHash({ salt: Buffer.alloc(15).toString('base64url') })),
    ).toThrow(RangeError);
    expect(() =>
      parseScryptHash(storedHash({ salt: Buffer.alloc(17).toString('base64url') })),
    ).toThrow(RangeError);
    expect(() =>
      parseScryptHash(storedHash({ hash: Buffer.alloc(31).toString('base64url') })),
    ).toThrow(RangeError);
    expect(() =>
      parseScryptHash(storedHash({ hash: Buffer.alloc(33).toString('base64url') })),
    ).toThrow(RangeError);
  });
});

describe('access-code length limits', () => {
  it('accepts codes up to 512 UTF-8 bytes and rejects larger codes', async () => {
    const atLimit = 'a'.repeat(512);
    const parsed = parseScryptHash(createScryptHashSync(atLimit));

    await expect(verifyGateCode(atLimit, parsed)).resolves.toBe(true);
    await expect(verifyGateCode('a'.repeat(513), parsed)).resolves.toBe(false);
    expect(() => createScryptHashSync('a'.repeat(513))).toThrow(RangeError);
  });

  it('measures the limit in UTF-8 bytes rather than UTF-16 code units', async () => {
    const atLimit = 'é'.repeat(256);
    const overLimit = 'é'.repeat(300);
    const parsed = parseScryptHash(createScryptHashSync(atLimit));

    expect(Buffer.byteLength(atLimit, 'utf8')).toBe(512);
    expect(Buffer.byteLength(overLimit, 'utf8')).toBe(600);
    expect(overLimit.length).toBeLessThan(512);

    await expect(verifyGateCode(atLimit, parsed)).resolves.toBe(true);
    await expect(verifyGateCode(overLimit, parsed)).resolves.toBe(false);
    expect(() => createScryptHashSync(overLimit)).toThrow(RangeError);
  });
});

describe('stored hash format validation', () => {
  it.each([
    ['plain-text-code'],
    ['scrypt$16384$8$1$onlyfourparts'],
    ['bcrypt$16384$8$1$c2FsdA$aGFzaA'],
    ['scrypt$1000$8$1$c2FsdA$aGFzaA'],
    ['scrypt$16384$0$1$c2FsdA$aGFzaA'],
    ['scrypt$16384$8$1$$'],
  ])('rejects malformed stored hashes: %s', (value) => {
    expect(() => parseScryptHash(value)).toThrow();
  });
});
