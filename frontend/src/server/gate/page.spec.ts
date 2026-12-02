import { escapeHtml, renderGatePage } from './page';

describe('renderGatePage', () => {
  it('renders a self-contained form with the CSRF token and next target', () => {
    const html = renderGatePage({ csrfToken: 'csrf-token-value', next: '/admin/login' });

    expect(html).toContain('<!doctype html>');
    expect(html).toContain('method="post" action="/admin/gate"');
    expect(html).toContain('name="csrf" value="csrf-token-value"');
    expect(html).toContain('name="next" value="/admin/login"');
    expect(html).toContain('name="code"');
    expect(html).toContain('type="password"');
  });

  it('contains no scripts and no external resources', () => {
    const html = renderGatePage({ csrfToken: 'token', next: '/admin/login' });

    expect(html).not.toContain('<script');
    expect(html).not.toContain('src=');
    expect(html).not.toContain('href="http');
    expect(html).toContain('name="robots" content="noindex, nofollow"');
  });

  it('escapes the next target and the error message', () => {
    const html = renderGatePage({
      csrfToken: 'token',
      next: '/admin/login"><script>alert(1)</script>',
      error: '<img src=x onerror=alert(1)>',
    });

    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&lt;img src=x');
    expect(html).toContain('&quot;');
  });

  it('omits the error block when no error is provided', () => {
    const html = renderGatePage({ csrfToken: 'token', next: '/admin/login' });

    expect(html).not.toContain('role="alert"');
  });

  it('includes the error block when an error is provided', () => {
    const html = renderGatePage({
      csrfToken: 'token',
      next: '/admin/login',
      error: 'Incorrect access code.',
    });

    expect(html).toContain('role="alert"');
    expect(html).toContain('Incorrect access code.');
  });

  it('never reflects the access code', () => {
    const html = renderGatePage({ csrfToken: 'token', next: '/admin/login' });

    expect(html).not.toContain('access-code');
  });
});

describe('escapeHtml', () => {
  it('escapes every HTML-significant character', () => {
    expect(escapeHtml(`<>&"'`)).toBe('&lt;&gt;&amp;&quot;&#39;');
  });

  it('handles non-string values', () => {
    expect(escapeHtml(undefined)).toBe('');
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(42)).toBe('42');
  });
});
