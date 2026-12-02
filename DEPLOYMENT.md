# Google Cloud Run deployment

Deploy `backend/` and `frontend/` as separate Cloud Run services from their respective Dockerfiles.

## Backend service

Configure these environment variables or Secret Manager references:

- `FRONTEND_ORIGIN`: the deployed frontend service URL or its custom domain.
- `MONGO_URI`: MongoDB connection string.
- `MONGO_MAX_POOL_SIZE`: per-instance MongoDB pool ceiling; start at 20 and tune against the MongoDB plan and Cloud Run maximum instances.
- `MONGO_DNS_SERVERS`: optional comma-separated DNS IPs. Leave unset on Cloud Run unless its resolver fails; for the reported local Node DNS issue, use `1.1.1.1` in the untracked local `.env` only.
- `JWT_SECRET`: a long random secret.
- `ADMIN_USERNAME` and `ADMIN_PASSWORD_HASH`: admin credentials; do not use a plain password.
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`.

The service listens on Cloud Run's `PORT`. Configure the startup/readiness probe to use `/api/ready` and liveness to use `/api/health`.

## Frontend SSR service

Set `API_ORIGIN` to the backend Cloud Run service origin, without a trailing slash or `/api` suffix. The SSR process calls `${API_ORIGIN}/api`; browser API requests are proxied through the frontend service to the backend, avoiding browser CORS and cookie domain mismatches.

Set `PUBLIC_SITE_URL` to the canonical HTTPS frontend domain. The frontend serves `robots.txt` with a sitemap reference and proxies `/sitemap.xml` to the backend's streaming product sitemap endpoint.

Build and deploy each directory independently with Cloud Build or `gcloud run deploy --source`. Set a minimum instance count and maximum instance count only after load testing with the chosen MongoDB connection limits. Configure the frontend custom domain and HTTPS after both services are healthy.

## Admin access gate (frontend SSR service)

The frontend SSR service serves a server-rendered access gate in front of every `/admin/**` page and every protected `/api` route. It is an additional UI barrier only: the backend JWT and `requireAdmin` remain the authoritative authorization layer, and direct requests to the backend origin are still rejected without a valid admin JWT.

Configure these variables on the frontend service:

- `ADMIN_GATE_ENABLED`: `true` enables the gate outside production. Ignored in production, where the gate is always enabled.
- `ADMIN_GATE_SECRET`: high-entropy HMAC secret, at least 32 characters. Rotating it invalidates every gate session.
- `ADMIN_GATE_CODE_HASH`: scrypt hash of the shared access code in the form `scrypt$N$r$p$saltBase64Url$hashBase64Url`. Never store the plaintext code.
- `ADMIN_GATE_TTL_SECONDS`: gate session lifetime; default `1800`.
- `ADMIN_GATE_MAX_ATTEMPTS`: gate form submissions allowed per IP per window; default `10`.
- `ADMIN_GATE_WINDOW_MINUTES`: rate-limit window in minutes; default `15`.
- `ADMIN_GATE_ALLOWED_ORIGIN`: comma-separated trusted browser origins for gate form submissions. Falls back to `PUBLIC_SITE_URL`.
- `TRUST_PROXY_HOPS`: number of trusted reverse-proxy hops. Use `1` on Render and `0` for direct local runs. Never use `true`; a numeric hop count keeps `req.ip` accurate for rate limiting and prevents `X-Forwarded-For` spoofing.
- `PUBLIC_SITE_URL`: canonical HTTPS frontend origin, also used for the gate origin allowlist and the sitemap.
- `API_ORIGIN`: backend origin, unchanged.

Generate the access-code hash locally with a one-off Node command that mirrors the server format. In Git Bash, read the plaintext code with hidden input so it is not echoed and does not appear in shell history:

```bash
cd frontend
IFS= read -rsp "Admin Gate Code (input hidden): " ADMIN_GATE_CODE
printf '\n'
export ADMIN_GATE_CODE

ADMIN_GATE_CODE_HASH="$(node -e "
const { randomBytes, scryptSync } = require('node:crypto');
const code = process.env.ADMIN_GATE_CODE;
const N = 16384, r = 8, p = 1;
const salt = randomBytes(16);
const hash = scryptSync(code, salt, 32, { N, r, p, maxmem: 64 * 1024 * 1024 });
console.log(['scrypt', N, r, p, salt.toString('base64url'), hash.toString('base64url')].join('\$'));
")"

unset ADMIN_GATE_CODE
printf '%s\n' "$ADMIN_GATE_CODE_HASH"
```

The command prints only `ADMIN_GATE_CODE_HASH`. The value must use the server format `scrypt$N$r$p$saltBase64Url$hashBase64Url` with `N=16384`, `r=8`, `p=1`, a 16-byte random salt, and a 32-byte derived hash.

Storage:

- **Plaintext Admin Gate Code:** the owner keeps it in a password manager. Do not store it in Render, source files, local `.env` files, or Git.
- **`ADMIN_GATE_CODE_HASH`:** store the printed hash in the frontend service's Render environment variables.
- **`ADMIN_GATE_SECRET`:** store a separate high-entropy secret in the frontend service's Render environment variables.
- Never place plaintext credentials or secrets in source files or Git.

Operational rules:

- Production startup fails closed when `ADMIN_GATE_SECRET`, `ADMIN_GATE_CODE_HASH`, or the allowed origin is missing or malformed.
- Gate and CSRF cookies are stripped before the request is proxied to the backend; `alrayan_admin_token` and unrelated cookies are forwarded unchanged.
- Unknown `/api` routes return `404` without being proxied. Every new backend endpoint must be explicitly classified in `frontend/src/server/gate/paths.ts` before it is exposed through the frontend proxy.
- Successful admin logout clears both the backend admin JWT and the frontend gate cookie.
- The rate limiter is in-memory and per instance. If the service scales beyond one instance, move the limiter to a shared store or an edge limiter.

## Load test gate

Test at gradually increasing concurrency up to 10,000 simultaneous sessions. Record requests per second, p50/p95/p99 latency, 5xx rates, Cloud Run instance count, memory, CPU, and MongoDB connection usage. Do not set production autoscaling limits from the target session count alone; tune them from the measured request rate and database capacity.
