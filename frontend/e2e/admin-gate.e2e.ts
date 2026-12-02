import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
  type APIResponse,
} from '@playwright/test';

import { signGateToken } from '../src/server/gate/token';
import {
  ADMIN_COOKIE_NAME,
  ADMIN_COOKIE_VALUE,
  GATE_BASE_URL,
  GATE_COOKIE_NAME,
  GATE_TEST_CODE,
  GATE_TEST_SECRET,
  MOCK_API_URL,
} from './gate/gate-fixtures';

const MOCK_ADMIN_COOKIE = `${ADMIN_COOKIE_NAME}=${ADMIN_COOKIE_VALUE}`;

let clientCounter = 0;

/** Distinct test client key per gate form submission so rate limits stay isolated. */
function nextClientKey(): string {
  clientCounter += 1;

  return `gate-test-client-${clientCounter}`;
}

function cookieValue(pair: string): string {
  return pair.slice(pair.indexOf('=') + 1);
}

function readCsrfToken(html: string): string {
  const match = /name="csrf" value="([^"]*)"/.exec(html);

  expect(match, 'gate page must include a CSRF field').toBeTruthy();

  return match?.[1] ?? '';
}

function setCookies(response: APIResponse): string[] {
  return response
    .headersArray()
    .filter((header) => header.name.toLowerCase() === 'set-cookie')
    .map((header) => header.value);
}

async function clearMockRequests(request: APIRequestContext): Promise<void> {
  await request.delete(`${MOCK_API_URL}/__requests`);
}

async function readMockRequests(
  request: APIRequestContext,
): Promise<Array<{ method: string; path: string; cookie: string; bytes: number }>> {
  const response = await request.get(`${MOCK_API_URL}/__requests`);
  const body = (await response.json()) as {
    requests: Array<{ method: string; path: string; cookie: string; bytes: number }>;
  };

  return body.requests;
}

/** Completes the real gate form and returns the `name=value` gate cookie. */
async function requestGateSession(
  request: APIRequestContext,
  next = '/admin/login',
): Promise<string> {
  const gatePage = await request.get('/admin/gate', {
    headers: { 'x-gate-test-client': nextClientKey() },
  });

  expect(gatePage.status()).toBe(200);

  const csrf = readCsrfToken(await gatePage.text());

  const response = await request.post('/admin/gate', {
    form: { csrf, next, code: GATE_TEST_CODE },
    headers: { origin: GATE_BASE_URL, 'x-gate-test-client': nextClientKey() },
    maxRedirects: 0,
  });

  expect(response.status()).toBe(303);

  const gateCookie = setCookies(response).find((value) => value.startsWith(`${GATE_COOKIE_NAME}=`));

  expect(gateCookie, 'successful gate submission must set the gate cookie').toBeTruthy();

  return (gateCookie ?? '').split(';')[0] ?? '';
}

test.describe('admin page gate', () => {
  test('admin pages redirect to the gate without a gate cookie', async ({ request }) => {
    const response = await request.get('/admin/login', { maxRedirects: 0 });

    expect(response.status()).toBe(302);
    expect(response.headers()['location']).toBe('/admin/gate?next=%2Fadmin%2Flogin');
  });

  test('gate page is server-rendered HTML without scripts or external assets', async ({
    request,
  }) => {
    const response = await request.get('/admin/gate');

    expect(response.status()).toBe(200);

    const html = await response.text();

    expect(html).toContain('Admin Access');
    expect(html).toContain('name="csrf"');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('http://');
    expect(response.headers()['cache-control']).toContain('no-store');
    expect(response.headers()['referrer-policy']).toBe('strict-origin');
    expect(response.headers()['x-frame-options']).toBe('DENY');
    expect(response.headers()['content-security-policy']).toContain("default-src 'none'");
  });

  test('gate cookies are HttpOnly, SameSite=Strict, and signed', async ({ request }) => {
    const gatePage = await request.get('/admin/gate', {
      headers: { 'x-gate-test-client': nextClientKey() },
    });

    const csrfCookie = setCookies(gatePage).find((value) =>
      value.startsWith('alrayan_admin_gate_csrf='),
    );

    expect(csrfCookie, 'gate page must set the CSRF cookie').toBeTruthy();
    expect(csrfCookie ?? '').toContain('HttpOnly');
    expect(csrfCookie ?? '').toContain('SameSite=Strict');
    expect(csrfCookie ?? '').toContain('Path=/');

    const csrf = readCsrfToken(await gatePage.text());

    const response = await request.post('/admin/gate', {
      form: { csrf, next: '/admin/login', code: GATE_TEST_CODE },
      headers: { origin: GATE_BASE_URL, 'x-gate-test-client': nextClientKey() },
      maxRedirects: 0,
    });

    const gateCookie = setCookies(response).find((value) =>
      value.startsWith(`${GATE_COOKIE_NAME}=`),
    );

    expect(gateCookie, 'successful gate submission must set the gate cookie').toBeTruthy();
    expect(gateCookie ?? '').toContain('HttpOnly');
    expect(gateCookie ?? '').toContain('SameSite=Strict');
    expect(gateCookie ?? '').toContain('Path=/');
    expect(gateCookie ?? '').toContain(`${GATE_COOKIE_NAME}=v1.`);
  });

  test('correct access code unlocks admin pages', async ({ request }) => {
    const gateCookie = await requestGateSession(request);

    const response = await request.get('/admin/login', {
      headers: { cookie: gateCookie, 'x-gate-test-client': nextClientKey() },
      maxRedirects: 0,
    });

    expect(response.status()).toBe(200);
    await expect(response.text()).resolves.toContain('app-root');
  });

  test('wrong access code is rejected without issuing a gate cookie', async ({ request }) => {
    const gatePage = await request.get('/admin/gate', {
      headers: { 'x-gate-test-client': nextClientKey() },
    });
    const csrf = readCsrfToken(await gatePage.text());

    const response = await request.post('/admin/gate', {
      form: { csrf, next: '/admin/login', code: 'definitely-wrong' },
      headers: { origin: GATE_BASE_URL, 'x-gate-test-client': nextClientKey() },
      maxRedirects: 0,
    });

    expect(response.status()).toBe(401);

    const cookies = setCookies(response);

    expect(cookies.some((value) => value.startsWith(`${GATE_COOKIE_NAME}=`))).toBe(false);
  });

  test('tampered and expired gate cookies are rejected', async ({ request }) => {
    const tampered = await request.get('/admin/login', {
      headers: { cookie: `${GATE_COOKIE_NAME}=v1.eyJ2IjoxfQ.forged` },
      maxRedirects: 0,
    });

    expect(tampered.status()).toBe(302);

    const expiredToken = signGateToken(Buffer.from(GATE_TEST_SECRET), -60);
    const expired = await request.get('/admin/login', {
      headers: { cookie: `${GATE_COOKIE_NAME}=${expiredToken}` },
      maxRedirects: 0,
    });

    expect(expired.status()).toBe(302);

    const wrongSecret = signGateToken(Buffer.from('a-completely-different-secret-value-123'), 600);
    const forged = await request.get('/admin/login', {
      headers: { cookie: `${GATE_COOKIE_NAME}=${wrongSecret}` },
      maxRedirects: 0,
    });

    expect(forged.status()).toBe(302);
  });

  test('gate rejects untrusted origins and CSRF mismatches', async ({ request }) => {
    const gatePage = await request.get('/admin/gate', {
      headers: { 'x-gate-test-client': nextClientKey() },
    });
    const csrf = readCsrfToken(await gatePage.text());

    const badOrigin = await request.post('/admin/gate', {
      form: { csrf, next: '/admin/login', code: GATE_TEST_CODE },
      headers: { origin: 'https://evil.example', 'x-gate-test-client': nextClientKey() },
      maxRedirects: 0,
    });

    expect(badOrigin.status()).toBe(403);

    const badCsrf = await request.post('/admin/gate', {
      form: { csrf: 'not-the-cookie', next: '/admin/login', code: GATE_TEST_CODE },
      headers: { origin: GATE_BASE_URL, 'x-gate-test-client': nextClientKey() },
      maxRedirects: 0,
    });

    expect(badCsrf.status()).toBe(403);
  });

  test('gate never redirects off-site', async ({ request }) => {
    const response = await request.get('/admin/gate?next=//evil.example/steal');
    const html = await response.text();
    const next = /name="next" value="([^"]*)"/.exec(html)?.[1];

    expect(next).toBe('/admin/login');
  });

  test('rate limiting blocks repeated failed attempts', async ({ request }) => {
    const clientKey = nextClientKey();
    const statuses: number[] = [];

    for (let attempt = 0; attempt < 11; attempt += 1) {
      const response = await request.post('/admin/gate', {
        form: { csrf: 'invalid', next: '/admin/login', code: 'invalid' },
        headers: { origin: GATE_BASE_URL, 'x-gate-test-client': clientKey },
        maxRedirects: 0,
      });

      statuses.push(response.status());
    }

    expect(statuses.slice(0, 10).every((status) => status === 403)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});

test.describe('API gate', () => {
  const protectedEndpoints: Array<[string, string]> = [
    ['GET', '/api/admin/products'],
    ['GET', '/api/admin/products/unassigned'],
    ['PATCH', '/api/admin/products/bulk-assign-category'],
    ['GET', '/api/admin/products/64b7f1c2a1b2c3d4e5f60718'],
    ['POST', '/api/admin/products'],
    ['PATCH', '/api/admin/products/64b7f1c2a1b2c3d4e5f60718'],
    ['DELETE', '/api/admin/products/64b7f1c2a1b2c3d4e5f60718'],
    ['GET', '/api/admin/categories'],
    ['GET', '/api/admin/categories/conflicts'],
    ['PATCH', '/api/admin/categories/conflicts/abc/resolve'],
    ['PATCH', '/api/admin/categories/conflicts/abc/dismiss'],
    ['POST', '/api/admin/categories'],
    ['PATCH', '/api/admin/categories/abc/reorder'],
    ['PATCH', '/api/admin/categories/abc/status'],
    ['PATCH', '/api/admin/categories/abc/archive'],
    ['PATCH', '/api/admin/categories/abc/restore'],
    ['POST', '/api/admin/categories/abc/image'],
    ['DELETE', '/api/admin/categories/abc/image'],
    ['PATCH', '/api/admin/categories/abc'],
    ['DELETE', '/api/admin/categories/abc'],
    ['POST', '/api/auth/login'],
  ];

  test('every protected endpoint requires the gate and never reaches the backend', async ({
    request,
  }) => {
    await clearMockRequests(request);

    for (const [method, path] of protectedEndpoints) {
      const response = await request.fetch(path, { method, maxRedirects: 0 });

      expect(response.status(), `${method} ${path}`).toBe(401);
      expect(response.headers()['x-admin-gate-required'], `${method} ${path}`).toBe('1');
    }

    expect(await readMockRequests(request)).toHaveLength(0);
  });

  test('gated requests reach the backend for every protected endpoint', async ({ request }) => {
    const gateCookie = await requestGateSession(request);

    await clearMockRequests(request);

    for (const [method, path] of protectedEndpoints) {
      const response = await request.fetch(path, {
        method,
        headers: { cookie: `${gateCookie}; ${MOCK_ADMIN_COOKIE}` },
        maxRedirects: 0,
      });

      expect(response.status(), `${method} ${path}`).toBe(200);
      expect(response.headers()['cache-control'], `${method} ${path}`).toBe('no-store');
    }

    expect((await readMockRequests(request)).length).toBe(protectedEndpoints.length);
  });

  test('unknown API routes fail closed without proxying', async ({ request }) => {
    await clearMockRequests(request);

    for (const path of ['/api/unknown-endpoint', '/api/administrator', '/api/auth/unknown']) {
      const response = await request.get(path);

      expect(response.status(), path).toBe(404);
    }

    const writeAttempt = await request.fetch('/api/products', { method: 'PATCH' });

    expect(writeAttempt.status()).toBe(404);
    expect(await readMockRequests(request)).toHaveLength(0);
  });

  test('public read-only APIs stay available without the gate', async ({ request }) => {
    const paths = [
      '/api/products',
      '/api/products/unclassified',
      '/api/products/mock-product',
      '/api/categories',
      '/api/categories/%D9%83%D8%B1%D8%A7%D8%B3%D9%8A',
      '/api/health',
      '/api/ready',
      '/api/sitemap.xml',
    ];

    for (const path of paths) {
      const response = await request.get(path);

      expect(response.status(), path).toBe(200);
    }
  });

  test('CORS preflight is exempt from the gate', async ({ request }) => {
    const response = await request.fetch('/api/admin/products', {
      method: 'OPTIONS',
      headers: { origin: 'https://store.example', 'access-control-request-method': 'POST' },
      maxRedirects: 0,
    });

    expect(response.status()).toBe(204);
    expect(response.headers()['x-admin-gate-required']).toBeUndefined();
  });

  test('Arabic category slugs are forwarded unchanged', async ({ request }) => {
    await clearMockRequests(request);

    const response = await request.get('/api/categories/%D9%83%D8%B1%D8%A7%D8%B3%D9%8A');

    expect(response.status()).toBe(200);

    const body = (await response.json()) as { category: { slug: string } };

    expect(body.category.slug).toBe('كراسي');

    const observed = await readMockRequests(request);

    expect(observed[0]?.path).toBe('/api/categories/%D9%83%D8%B1%D8%A7%D8%B3%D9%8A');
  });

  test('session inspection and logout are exempt from the gate', async ({ request }) => {
    const me = await request.get('/api/auth/me');

    expect(me.status()).toBe(401);
    expect(me.headers()['x-admin-gate-required']).toBeUndefined();

    const logout = await request.post('/api/auth/logout');

    expect(logout.status()).toBe(200);
  });

  test('multipart image and video uploads stream through unchanged', async ({ request }) => {
    const gateCookie = await requestGateSession(request);

    const imageBytes = Buffer.from('gate-image-payload-'.repeat(64));
    const videoBytes = Buffer.from('gate-video-payload-'.repeat(128));

    const image = await request.post('/api/admin/products', {
      headers: { cookie: `${gateCookie}; ${MOCK_ADMIN_COOKIE}` },
      multipart: {
        title: 'Gate Image Upload',
        category: 'Sofas',
        media: { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: imageBytes },
      },
    });

    expect(image.status()).toBe(200);

    const imageBody = (await image.json()) as { bytes: number };

    expect(imageBody.bytes).toBeGreaterThan(imageBytes.length);

    const video = await request.post('/api/admin/products', {
      headers: { cookie: `${gateCookie}; ${MOCK_ADMIN_COOKIE}` },
      multipart: {
        title: 'Gate Video Upload',
        category: 'Sofas',
        media: { name: 'clip.mp4', mimeType: 'video/mp4', buffer: videoBytes },
      },
    });

    expect(video.status()).toBe(200);

    const videoBody = (await video.json()) as { bytes: number };

    expect(videoBody.bytes).toBeGreaterThan(videoBytes.length);

    await clearMockRequests(request);

    // A fresh context guarantees no gate cookie leaks in from `requestGateSession`.
    const anonymous = await playwrightRequest.newContext({ baseURL: GATE_BASE_URL });

    try {
      const blocked = await anonymous.post('/api/admin/products', {
        multipart: {
          title: 'Blocked Upload',
          media: { name: 'blocked.jpg', mimeType: 'image/jpeg', buffer: imageBytes },
        },
      });

      expect(blocked.status()).toBe(401);
      expect(blocked.headers()['x-admin-gate-required']).toBe('1');
    } finally {
      await anonymous.dispose();
    }

    expect(await readMockRequests(request)).toHaveLength(0);
  });

  test('successful logout clears the gate cookie', async ({ request }) => {
    const gateCookie = await requestGateSession(request);

    const response = await request.post('/api/auth/logout', {
      headers: { cookie: `${gateCookie}; ${MOCK_ADMIN_COOKIE}` },
    });

    expect(response.status()).toBe(200);

    const cleared = setCookies(response).some((value) => value.startsWith(`${GATE_COOKIE_NAME}=;`));

    expect(cleared).toBe(true);
  });

  test('gate and CSRF cookies are stripped before proxying', async ({ request }) => {
    const gateCookie = await requestGateSession(request);

    await clearMockRequests(request);

    await request.get('/api/auth/me', {
      headers: { cookie: `${gateCookie}; ${MOCK_ADMIN_COOKIE}; alrayan_admin_gate_csrf=abc` },
    });

    const observed = await readMockRequests(request);

    expect(observed[0]?.cookie).toContain(MOCK_ADMIN_COOKIE);
    expect(observed[0]?.cookie).not.toContain(GATE_COOKIE_NAME);
    expect(observed[0]?.cookie).not.toContain('alrayan_admin_gate_csrf');
  });
});

test.describe('browser behavior', () => {
  test('public pages never expose an admin link', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
  });

  test('browser gate form submits the site origin and unlocks the gate', async ({ page }) => {
    await page.goto('/admin/gate?next=%2Fadmin%2Flogin', { waitUntil: 'domcontentloaded' });
    await page.locator('#code').fill(GATE_TEST_CODE);

    const [postRequest] = await Promise.all([
      page.waitForRequest(
        (request) =>
          request.method() === 'POST' && new URL(request.url()).pathname === '/admin/gate',
      ),
      page.locator('form button[type="submit"]').click(),
    ]);

    const headers = await postRequest.allHeaders();

    // Local runs use HTTP; the production PUBLIC_SITE_URL supplies the HTTPS origin.
    expect(headers['origin']).toBe(new URL(GATE_BASE_URL).origin);
    expect(headers['sec-fetch-site']).toBe('same-origin');

    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  });

  test('admin login still works behind the gate', async ({ page, context, request }) => {
    const gateCookie = await requestGateSession(request);

    await context.addCookies([
      { name: GATE_COOKIE_NAME, value: cookieValue(gateCookie), url: GATE_BASE_URL },
    ]);

    await page.goto('/admin/login', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();

    await page.locator('#username').fill('admin');
    await page.locator('#password').fill('gate-test-password');
    await page.locator('form button[type="submit"]').click();

    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.locator('.dashboard-card')).toBeVisible();
  });

  test('gate expiry during in-app navigation returns to the gate page', async ({
    page,
    context,
    request,
  }) => {
    const gateCookie = await requestGateSession(request);

    await context.addCookies([
      { name: GATE_COOKIE_NAME, value: cookieValue(gateCookie), url: GATE_BASE_URL },
      { name: ADMIN_COOKIE_NAME, value: ADMIN_COOKIE_VALUE, url: GATE_BASE_URL },
    ]);

    await page.goto('/admin', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.dashboard-card')).toBeVisible();

    await context.clearCookies({ name: GATE_COOKIE_NAME });

    await page.locator('.dashboard-card').click();

    await page.waitForURL(/\/admin\/gate/);
    await expect(page.getByRole('heading', { name: 'Admin Access' })).toBeVisible();
  });
});
