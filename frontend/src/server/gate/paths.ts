export type ApiClassification = 'allow' | 'exempt' | 'protected' | 'unknown';

export interface NormalizedPath {
  /** Decoded, NFC-normalized path. Used for classification only, never forwarded. */
  readonly path: string;
  /** NFKC + ASCII-lowercase comparison key. */
  readonly key: string;
}

export type NormalizeResult =
  ({ readonly ok: true } & NormalizedPath) | { readonly ok: false; readonly reason: string };

export const DEFAULT_NEXT_PATH = '/admin/login';

const MAX_URL_LENGTH = 2048;
const MAX_SEGMENTS = 64;
const MAX_SEGMENT_LENGTH = 200;
const MAX_DECODE_PASSES = 3;
const MAX_NEXT_LENGTH = 512;
const REMAINING_ENCODING = /%[0-9A-Fa-f]{2}/;
const SAFE_METHODS_WITHOUT_BODY = new Set(['GET', 'HEAD']);
const STRUCTURAL_DELIMITERS = new Set(['/', '\\', ';', '.']);

function fail(reason: string): NormalizeResult {
  return { ok: false, reason };
}

function hasControlCharacters(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);

    if (code < 0x20 || code === 0x7f || (code >= 0x80 && code <= 0x9f)) {
      return true;
    }
  }

  return false;
}

function structureFailure(value: string): string | null {
  if (hasControlCharacters(value) || value.includes('\0') || value.includes('\\')) {
    return 'control-characters';
  }

  if (value.includes(';')) {
    return 'separator';
  }

  if (!value.startsWith('/')) {
    return 'unexpected-target';
  }

  if (value.includes('//')) {
    return 'duplicate-slash';
  }

  if (value.length > 1 && value.endsWith('/')) {
    return 'trailing-slash';
  }

  const segments = value === '/' ? [] : value.split('/').slice(1);

  if (segments.length > MAX_SEGMENTS) {
    return 'too-many-segments';
  }

  for (const segment of segments) {
    if (segment.length === 0) {
      return 'empty-segment';
    }

    if (segment.length > MAX_SEGMENT_LENGTH) {
      return 'segment-length';
    }

    if (segment === '.' || segment === '..') {
      return 'dot-segment';
    }
  }

  return null;
}

/**
 * Compatibility characters may normalize into URL structure in the comparison
 * key. Reject them before the key can be used for classification.
 */
function hasCompatibilityStructuralSyntax(value: string): boolean {
  for (const character of value) {
    const compatibility = character.normalize('NFKC');

    if (compatibility === character) {
      continue;
    }

    for (const candidate of compatibility) {
      if (STRUCTURAL_DELIMITERS.has(candidate)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Normalizes a request path for classification only.
 *
 * The original request URL is always forwarded to the backend unchanged, so
 * this function must never be used to rewrite an outgoing request.
 *
 * Legitimate Unicode path segments (for example Arabic category slugs) are
 * preserved. Only structurally dangerous input is rejected.
 */
export function normalizeRequestPath(rawUrl: unknown): NormalizeResult {
  if (typeof rawUrl !== 'string' || rawUrl.length === 0) {
    return fail('missing');
  }

  if (rawUrl.length > MAX_URL_LENGTH) {
    return fail('length');
  }

  if (hasControlCharacters(rawUrl) || rawUrl.includes('\0') || rawUrl.includes('\\')) {
    return fail('control-characters');
  }

  const hashIndex = rawUrl.indexOf('#');
  const withoutFragment = hashIndex === -1 ? rawUrl : rawUrl.slice(0, hashIndex);
  const queryIndex = withoutFragment.indexOf('?');
  const rawPath = queryIndex === -1 ? withoutFragment : withoutFragment.slice(0, queryIndex);

  // Reject absolute-form, protocol-relative, and authority-style targets.
  if (!rawPath.startsWith('/') || rawPath.startsWith('//')) {
    return fail('unexpected-target');
  }

  let decoded = rawPath;

  for (let pass = 0; pass < MAX_DECODE_PASSES; pass += 1) {
    let next: string;

    try {
      next = decodeURIComponent(decoded);
    } catch {
      return fail('malformed-encoding');
    }

    if (next === decoded) {
      break;
    }

    decoded = next;
  }

  if (REMAINING_ENCODING.test(decoded)) {
    return fail('encoding-depth');
  }

  const decodedFailure = structureFailure(decoded);

  if (decodedFailure) {
    return fail(decodedFailure);
  }

  const path = decoded.normalize('NFC');

  if (hasCompatibilityStructuralSyntax(path)) {
    return fail('compatibility-syntax');
  }

  const key = path.normalize('NFKC').toLowerCase();
  const keyFailure = structureFailure(key);

  if (keyFailure) {
    return fail(keyFailure);
  }

  return { ok: true, path, key };
}

export function isAdminPagePath(key: string): boolean {
  return key === '/admin' || key.startsWith('/admin/');
}

export function isGatePagePath(key: string): boolean {
  return key === '/admin/gate' || key.startsWith('/admin/gate/');
}

/**
 * Classifies an `/api` request.
 *
 * Fail-closed: anything not explicitly classified is `unknown` and must not be
 * proxied. A new backend endpoint requires an explicit entry here.
 */
export function classifyApiRequest(key: string, method: string): ApiClassification {
  const normalizedMethod = method.toUpperCase();

  // CORS preflight never performs a protected operation.
  if (normalizedMethod === 'OPTIONS') {
    return 'allow';
  }

  // Every method under the admin API is protected.
  if (key === '/api/admin' || key.startsWith('/api/admin/')) {
    return 'protected';
  }

  // Admin login must not be reachable before the gate.
  if (key === '/api/auth/login') {
    return 'protected';
  }

  // Session inspection and logout must work with an expired gate.
  if (SAFE_METHODS_WITHOUT_BODY.has(normalizedMethod) && key === '/api/auth/me') {
    return 'exempt';
  }

  if (normalizedMethod === 'POST' && key === '/api/auth/logout') {
    return 'exempt';
  }

  if (SAFE_METHODS_WITHOUT_BODY.has(normalizedMethod)) {
    if (key === '/api/health' || key === '/api/ready' || key === '/api/sitemap.xml') {
      return 'allow';
    }

    // Public read-only routers: products and categories expose GET handlers only.
    if (key === '/api/products' || key.startsWith('/api/products/')) {
      return 'allow';
    }

    if (key === '/api/categories' || key.startsWith('/api/categories/')) {
      return 'allow';
    }
  }

  return 'unknown';
}

/**
 * Validates a post-gate redirect target.
 *
 * Only same-origin admin pages are accepted, so the gate can never be used as
 * an open redirect.
 */
export function sanitizeNextPath(value: unknown): string {
  if (typeof value !== 'string') {
    return DEFAULT_NEXT_PATH;
  }

  const candidate = value.trim();

  if (!candidate || candidate.length > MAX_NEXT_LENGTH) {
    return DEFAULT_NEXT_PATH;
  }

  if (!candidate.startsWith('/') || candidate.startsWith('//')) {
    return DEFAULT_NEXT_PATH;
  }

  if (candidate.includes('\\') || candidate.includes('://') || hasControlCharacters(candidate)) {
    return DEFAULT_NEXT_PATH;
  }

  const normalized = normalizeRequestPath(candidate);

  if (!normalized.ok) {
    return DEFAULT_NEXT_PATH;
  }

  if (isGatePagePath(normalized.key) || !isAdminPagePath(normalized.key)) {
    return DEFAULT_NEXT_PATH;
  }

  return candidate;
}
