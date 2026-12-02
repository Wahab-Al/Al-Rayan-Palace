import { createHash } from 'node:crypto';
import { createServer } from 'node:http';

const PORT = Number(process.env['MOCK_API_PORT'] ?? 5099);
const ADMIN_COOKIE_NAME = 'alrayan_admin_token';
const ADMIN_COOKIE_VALUE = 'gate-e2e-admin-jwt';

/** Requests observed by the mock backend, used to prove gate blocking. */
const observed = [];

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];

    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function parseCookies(header) {
  const cookies = {};

  if (!header) {
    return cookies;
  }

  for (const pair of header.split(';')) {
    const index = pair.indexOf('=');

    if (index === -1) {
      continue;
    }

    cookies[pair.slice(0, index).trim()] = pair.slice(index + 1).trim();
  }

  return cookies;
}

function sendJson(res, status, payload, headers = {}) {
  const body = JSON.stringify(payload);

  res.writeHead(status, {
    'content-type': 'application/json',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
    ...headers,
  });
  res.end(body);
}

function isAdmin(req) {
  return parseCookies(req.headers.cookie)[ADMIN_COOKIE_NAME] === ADMIN_COOKIE_VALUE;
}

const publicProduct = {
  id: 'mock-product',
  title: 'Mock Product',
  category: 'Sofas',
  mediaUrl: 'https://assets.test/mock.jpg',
  mediaType: 'image',
  featured: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');
  const path = url.pathname;
  const method = req.method ?? 'GET';

  if (path === '/health' || path === '/api/health') {
    sendJson(res, 200, { ok: true });
    return;
  }

  if (path === '/api/ready') {
    sendJson(res, 200, { ok: true, database: 'connected' });
    return;
  }

  if (path === '/api/sitemap.xml') {
    res.writeHead(200, { 'content-type': 'application/xml' });
    res.end('<?xml version="1.0" encoding="UTF-8"?><urlset></urlset>');
    return;
  }

  if (method === 'OPTIONS') {
    res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-methods': '*' });
    res.end();
    return;
  }

  if (path === '/__requests' && method === 'GET') {
    sendJson(res, 200, { requests: observed });
    return;
  }

  if (path === '/__requests' && method === 'DELETE') {
    observed.length = 0;
    sendJson(res, 200, { cleared: true });
    return;
  }

  const rawBody = method === 'GET' || method === 'HEAD' ? Buffer.alloc(0) : await readBody(req);

  observed.push({
    method,
    path: path + url.search,
    cookie: req.headers.cookie ?? '',
    contentType: req.headers['content-type'] ?? '',
    bytes: rawBody.length,
    sha256: createHash('sha256').update(rawBody).digest('hex'),
  });

  if (path === '/api/auth/login' && method === 'POST') {
    sendJson(
      res,
      200,
      { user: { username: 'admin', role: 'admin' } },
      {
        'set-cookie': `${ADMIN_COOKIE_NAME}=${ADMIN_COOKIE_VALUE}; Path=/; HttpOnly; SameSite=Lax`,
      },
    );
    return;
  }

  if (path === '/api/auth/logout' && method === 'POST') {
    sendJson(
      res,
      200,
      { message: 'Logged out' },
      {
        'set-cookie': `${ADMIN_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
      },
    );
    return;
  }

  if (path === '/api/auth/me' && method === 'GET') {
    if (!isAdmin(req)) {
      sendJson(res, 401, { message: 'Unauthorized' });
      return;
    }

    sendJson(res, 200, { authenticated: true, admin: { sub: 'admin', role: 'admin' } });
    return;
  }

  if (path === '/api/admin' || path.startsWith('/api/admin/')) {
    if (!isAdmin(req)) {
      sendJson(res, 401, { message: 'Unauthorized' });
      return;
    }

    sendJson(
      res,
      200,
      {
        ok: true,
        method,
        path,
        bytes: rawBody.length,
        sha256: createHash('sha256').update(rawBody).digest('hex'),
      },
      // Simulates a backend that would otherwise allow caching.
      { 'cache-control': 'public, max-age=60' },
    );
    return;
  }

  if (path === '/api/products' && method === 'GET') {
    sendJson(res, 200, {
      items: [publicProduct],
      total: 1,
      page: 1,
      pages: 1,
      categories: ['Sofas'],
      categoryPreviews: [],
      allPreview: null,
    });
    return;
  }

  if (path === '/api/products/unclassified' && method === 'GET') {
    sendJson(res, 200, { items: [publicProduct], total: 1, page: 1, pages: 1 });
    return;
  }

  if (path.startsWith('/api/products/') && method === 'GET') {
    sendJson(res, 200, { item: publicProduct });
    return;
  }

  if (path === '/api/categories' && method === 'GET') {
    sendJson(res, 200, {
      categories: [
        {
          id: 'cat-1',
          name: 'كراسي',
          slug: 'كراسي',
          iconKey: 'chair',
          productCount: 1,
          children: [],
        },
      ],
    });
    return;
  }

  if (path.startsWith('/api/categories/') && method === 'GET') {
    const slug = decodeURIComponent(path.slice('/api/categories/'.length));

    sendJson(res, 200, {
      category: {
        id: 'cat-1',
        name: slug,
        slug,
        parentId: null,
        parent: null,
        iconKey: 'chair',
        legacyCategoryValues: [],
        productCount: 1,
        children: [],
      },
    });
    return;
  }

  sendJson(res, 404, { message: 'Not found' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`mock backend listening on http://127.0.0.1:${PORT}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
