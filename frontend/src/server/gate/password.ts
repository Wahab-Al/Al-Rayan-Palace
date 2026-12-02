import { randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto';

export interface ScryptHash {
  readonly N: number;
  readonly r: number;
  readonly p: number;
  readonly salt: Buffer;
  readonly hash: Buffer;
}

export interface ScryptParameters {
  readonly N: number;
  readonly r: number;
  readonly p: number;
}

export const DEFAULT_SCRYPT_PARAMETERS: ScryptParameters = { N: 16_384, r: 8, p: 1 };

const FORMAT = 'scrypt';
const PART_COUNT = 6;
const SALT_BYTES = 16;
const DERIVED_KEY_BYTES = 32;
const MAX_CODE_BYTES = 512;
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

function assertSupportedParameters(parameters: ScryptParameters): void {
  if (parameters.N !== DEFAULT_SCRYPT_PARAMETERS.N) {
    throw new RangeError(`Scrypt N must be ${DEFAULT_SCRYPT_PARAMETERS.N}`);
  }

  if (parameters.r !== DEFAULT_SCRYPT_PARAMETERS.r) {
    throw new RangeError(`Scrypt r must be ${DEFAULT_SCRYPT_PARAMETERS.r}`);
  }

  if (parameters.p !== DEFAULT_SCRYPT_PARAMETERS.p) {
    throw new RangeError(`Scrypt p must be ${DEFAULT_SCRYPT_PARAMETERS.p}`);
  }
}

function maxMemoryFor(N: number, r: number): number {
  // Node requires roughly 128 * N * r bytes; keep headroom for the requested cost.
  return Math.max(64 * 1024 * 1024, 256 * N * r);
}

function assertCode(code: unknown): asserts code is string {
  if (typeof code !== 'string') {
    throw new RangeError('Access code must be a non-empty string of at most 512 UTF-8 bytes');
  }

  const byteLength = Buffer.byteLength(code, 'utf8');

  if (byteLength === 0 || byteLength > MAX_CODE_BYTES) {
    throw new RangeError('Access code must be a non-empty string of at most 512 UTF-8 bytes');
  }
}

function decodeBase64Url(value: string, expectedBytes: number, label: string): Buffer {
  if (!BASE64URL_PATTERN.test(value) || value.length % 4 === 1) {
    throw new TypeError(`${label} must be canonical unpadded Base64URL`);
  }

  const decoded = Buffer.from(value, 'base64url');

  if (decoded.toString('base64url') !== value) {
    throw new TypeError(`${label} must be canonical unpadded Base64URL`);
  }

  if (decoded.length !== expectedBytes) {
    throw new RangeError(`${label} must decode to exactly ${expectedBytes} bytes`);
  }

  return decoded;
}

function serialize(parameters: ScryptParameters, salt: Buffer, hash: Buffer): string {
  return [
    FORMAT,
    parameters.N,
    parameters.r,
    parameters.p,
    salt.toString('base64url'),
    hash.toString('base64url'),
  ].join('$');
}

function runScrypt(
  code: string,
  salt: Buffer,
  keyLength: number,
  parameters: ScryptParameters,
): Promise<Buffer> {
  assertSupportedParameters(parameters);

  return new Promise((resolve, reject) => {
    scrypt(
      code,
      salt,
      keyLength,
      {
        N: parameters.N,
        r: parameters.r,
        p: parameters.p,
        maxmem: maxMemoryFor(parameters.N, parameters.r),
      },
      (error, derivedKey) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(derivedKey);
      },
    );
  });
}

/**
 * Serializes a scrypt hash for `ADMIN_GATE_CODE_HASH`.
 *
 * Format: `scrypt$N$r$p$saltBase64Url$hashBase64Url`.
 * The output never contains the plaintext access code.
 */
export async function createScryptHash(
  code: string,
  parameters: ScryptParameters = DEFAULT_SCRYPT_PARAMETERS,
): Promise<string> {
  assertSupportedParameters(parameters);
  assertCode(code);

  const salt = randomBytes(SALT_BYTES);
  const hash = await runScrypt(code, salt, DERIVED_KEY_BYTES, parameters);

  return serialize(parameters, salt, hash);
}

/** Synchronous variant for one-off tooling and tests only. */
export function createScryptHashSync(
  code: string,
  parameters: ScryptParameters = DEFAULT_SCRYPT_PARAMETERS,
): string {
  assertSupportedParameters(parameters);
  assertCode(code);

  const salt = randomBytes(SALT_BYTES);
  const hash = scryptSync(code, salt, DERIVED_KEY_BYTES, {
    N: parameters.N,
    r: parameters.r,
    p: parameters.p,
    maxmem: maxMemoryFor(parameters.N, parameters.r),
  });

  return serialize(parameters, salt, hash);
}

export function parseScryptHash(value: string): ScryptHash {
  if (typeof value !== 'string') {
    throw new TypeError('Scrypt hash must be a string');
  }

  const parts = value.split('$');

  if (parts.length !== PART_COUNT || parts[0] !== FORMAT) {
    throw new TypeError('Scrypt hash must use the scrypt$N$r$p$salt$hash format');
  }

  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);

  assertSupportedParameters({ N, r, p });

  const salt = decodeBase64Url(parts[4] ?? '', SALT_BYTES, 'Scrypt salt');
  const hash = decodeBase64Url(parts[5] ?? '', DERIVED_KEY_BYTES, 'Scrypt hash');

  return { N, r, p, salt, hash };
}

/** Constant-time access-code verification. */
export async function verifyGateCode(code: unknown, parsed: ScryptHash): Promise<boolean> {
  if (typeof code !== 'string') {
    return false;
  }

  const byteLength = Buffer.byteLength(code, 'utf8');

  if (byteLength === 0 || byteLength > MAX_CODE_BYTES) {
    return false;
  }

  let derived: Buffer;

  try {
    derived = await runScrypt(code, parsed.salt, DERIVED_KEY_BYTES, parsed);
  } catch {
    return false;
  }

  if (derived.length !== parsed.hash.length) {
    return false;
  }

  return timingSafeEqual(derived, parsed.hash);
}
