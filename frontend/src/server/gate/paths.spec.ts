import {
  classifyApiRequest,
  isAdminPagePath,
  isGatePagePath,
  normalizeRequestPath,
  sanitizeNextPath,
} from './paths';

function keyOf(rawUrl: string): string {
  const result = normalizeRequestPath(rawUrl);

  if (!result.ok) {
    throw new Error(`Expected ${rawUrl} to normalize: ${result.reason}`);
  }

  return result.key;
}

describe('normalizeRequestPath', () => {
  it('normalizes ordinary admin and API paths', () => {
    expect(keyOf('/admin')).toBe('/admin');
    expect(keyOf('/admin/login')).toBe('/admin/login');
    expect(keyOf('/admin/products/123')).toBe('/admin/products/123');
    expect(keyOf('/api/admin/products?page=2')).toBe('/api/admin/products');
    expect(keyOf('/')).toBe('/');
  });

  it('decodes percent-encoded path segments', () => {
    expect(keyOf('/api/%61dmin/products')).toBe('/api/admin/products');
    expect(keyOf('/API/ADMIN/PRODUCTS')).toBe('/api/admin/products');
    expect(keyOf('/api/admin%2Fproducts')).toBe('/api/admin/products');
  });

  it('preserves Arabic and other Unicode category slugs', () => {
    expect(keyOf('/api/categories/%D9%83%D8%B1%D8%A7%D8%B3%D9%8A')).toBe('/api/categories/كراسي');
    expect(keyOf('/categories/غرف-نوم')).toBe('/categories/غرف-نوم');
  });

  it('preserves valid Arabic slugs before and after NFC normalization', () => {
    const composed = '/api/categories/أثاث';
    const decomposed = composed.normalize('NFD');

    expect(decomposed).not.toBe(composed);
    expect(keyOf(decomposed)).toBe(composed.normalize('NFC'));
  });

  it('decodes encoded Arabic category slugs', () => {
    expect(keyOf('/api/categories/%D8%A3%D8%AB%D8%A7%D8%AB')).toBe('/api/categories/أثاث');
    expect(keyOf('/api/categories/%D8%BA%D8%B1%D9%81-%D9%86%D9%88%D9%85')).toBe(
      '/api/categories/غرف-نوم',
    );
  });

  it.each([
    ['/api／admin', 'fullwidth slash'],
    ['/api／／admin', 'fullwidth duplicate separators'],
    ['/api／/admin', 'mixed duplicate separators'],
    ['/api/／admin', 'mixed duplicate separators'],
    ['/api＼admin', 'fullwidth reverse solidus'],
    ['/api；admin', 'fullwidth semicolon'],
    ['/api/admin．', 'fullwidth full stop'],
    ['/api/．/admin', 'fullwidth dot segment'],
    ['/api/．．/admin', 'fullwidth dot-dot segment'],
    ['/api/admin/．', 'fullwidth trailing dot segment'],
    ['/api／．／admin', 'fullwidth slash and dot segment'],
  ])('rejects compatibility syntax: %s (%s)', (rawUrl) => {
    expect(normalizeRequestPath(rawUrl).ok).toBe(false);
  });

  it('detects fullwidth admin after compatibility normalization', () => {
    expect(keyOf('/ａｄｍｉｎ')).toBe('/admin');
    expect(isAdminPagePath(keyOf('/ａｄｍｉｎ'))).toBe(true);
    expect(classifyApiRequest(keyOf('/api/ａｄｍｉｎ/products'), 'GET')).toBe('protected');
  });

  it.each([
    ['//evil.example/path', 'protocol-relative target'],
    ['https://evil.example/path', 'absolute target'],
    ['/api/admin/../products', 'dot segment'],
    ['/api/admin/%2e%2e/products', 'encoded dot segment'],
    ['/api/admin/./products', 'single dot segment'],
    ['/api//admin', 'duplicate slash'],
    ['/api/admin;foo', 'path parameter separator'],
    ['/api/admin%00', 'NUL byte'],
    ['/api/admin\\products', 'backslash'],
    ['/api/admin/products/', 'trailing slash'],
    ['/api/%E0%A4%A', 'malformed encoding'],
    ['/api/%252e%252e/admin', 'over-encoded dot segment'],
  ])('rejects %s (%s)', (rawUrl) => {
    expect(normalizeRequestPath(rawUrl).ok).toBe(false);
  });

  it('rejects missing, non-string, and oversized targets', () => {
    expect(normalizeRequestPath(undefined).ok).toBe(false);
    expect(normalizeRequestPath('').ok).toBe(false);
    expect(normalizeRequestPath(`/${'a'.repeat(3000)}`).ok).toBe(false);
  });
});

describe('classifyApiRequest', () => {
  it('protects every method under the admin API', () => {
    for (const method of ['GET', 'POST', 'PATCH', 'PUT', 'DELETE']) {
      expect(classifyApiRequest('/api/admin', method)).toBe('protected');
      expect(classifyApiRequest('/api/admin/products', method)).toBe('protected');
      expect(classifyApiRequest('/api/admin/categories/abc/image', method)).toBe('protected');
    }
  });

  it('protects admin login for every method', () => {
    expect(classifyApiRequest('/api/auth/login', 'POST')).toBe('protected');
    expect(classifyApiRequest('/api/auth/login', 'GET')).toBe('protected');
  });

  it('exempts session inspection and logout', () => {
    expect(classifyApiRequest('/api/auth/me', 'GET')).toBe('exempt');
    expect(classifyApiRequest('/api/auth/me', 'HEAD')).toBe('exempt');
    expect(classifyApiRequest('/api/auth/logout', 'POST')).toBe('exempt');
  });

  it('allows only the explicit public read allowlist', () => {
    const allowed = [
      '/api/health',
      '/api/ready',
      '/api/sitemap.xml',
      '/api/products',
      '/api/products/unclassified',
      '/api/products/abc',
      '/api/categories',
      '/api/categories/sofas',
      '/api/categories/كراسي',
    ];

    for (const path of allowed) {
      expect(classifyApiRequest(path, 'GET'), path).toBe('allow');
      expect(classifyApiRequest(path, 'HEAD'), path).toBe('allow');
    }
  });

  it('allows CORS preflight for every path', () => {
    expect(classifyApiRequest('/api/admin/products', 'OPTIONS')).toBe('allow');
    expect(classifyApiRequest('/api/anything', 'OPTIONS')).toBe('allow');
  });

  it('fails closed for unknown routes and unknown methods', () => {
    expect(classifyApiRequest('/api/unknown', 'GET')).toBe('unknown');
    expect(classifyApiRequest('/api/administrator', 'GET')).toBe('unknown');
    expect(classifyApiRequest('/api/products', 'PATCH')).toBe('unknown');
    expect(classifyApiRequest('/api/categories', 'DELETE')).toBe('unknown');
    expect(classifyApiRequest('/api/auth/logout', 'GET')).toBe('unknown');
    expect(classifyApiRequest('/api/auth/me', 'POST')).toBe('unknown');
  });
});

describe('page path helpers', () => {
  it('detects admin pages', () => {
    expect(isAdminPagePath('/admin')).toBe(true);
    expect(isAdminPagePath('/admin/login')).toBe(true);
    expect(isAdminPagePath('/admin/products/1')).toBe(true);
    expect(isAdminPagePath('/')).toBe(false);
    expect(isAdminPagePath('/administrator')).toBe(false);
    expect(isAdminPagePath('/api/admin')).toBe(false);
  });

  it('detects gate pages', () => {
    expect(isGatePagePath('/admin/gate')).toBe(true);
    expect(isGatePagePath('/admin/gate/status')).toBe(true);
    expect(isGatePagePath('/admin/login')).toBe(false);
  });
});

describe('sanitizeNextPath', () => {
  it('keeps same-origin admin targets', () => {
    expect(sanitizeNextPath('/admin/login')).toBe('/admin/login');
    expect(sanitizeNextPath('/admin/products?page=2')).toBe('/admin/products?page=2');
  });

  it.each([
    '//evil.example/steal',
    'https://evil.example/steal',
    '/\\evil.example',
    '/admin/gate',
    '/admin/gate/status',
    '/products',
    'javascript:alert(1)',
    '/admin/../api/products',
    '/admin/%2e%2e/api',
    '/／evil.example/steal',
    '/admin／../api',
    '/admin/．．/api',
    ' /admin/login',
    '',
  ])('falls back for %s', (value) => {
    expect(sanitizeNextPath(value)).toBe('/admin/login');
  });

  it('falls back for non-string values', () => {
    expect(sanitizeNextPath(undefined)).toBe('/admin/login');
    expect(sanitizeNextPath(['/admin/login'])).toBe('/admin/login');
  });
});
