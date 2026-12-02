import { defineConfig, devices } from '@playwright/test';

import {
  GATE_BASE_URL,
  GATE_PORT,
  GATE_TEST_SECRET,
  MOCK_API_PORT,
  MOCK_API_URL,
  createTestGateHash,
} from './e2e/gate/gate-fixtures';

/**
 * Production-like gate suite.
 *
 * Builds the Angular production application, runs the built SSR server, and
 * points it at a local mock backend. Nothing here can reach the production
 * backend or Cloudinary.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: 'admin-gate.e2e.ts',
  forbidOnly: Boolean(process.env['CI']),
  retries: 0,
  workers: 1,
  reporter: 'list',
  outputDir: './test-results/gate',
  use: {
    baseURL: GATE_BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    ...devices['Desktop Chrome'],
  },
  webServer: [
    {
      command: 'node e2e/gate/mock-backend.mjs',
      url: `${MOCK_API_URL}/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { MOCK_API_PORT: String(MOCK_API_PORT) },
      stdout: 'pipe',
      stderr: 'pipe',
    },
    {
      command:
        'npm run build && node --require ./e2e/gate/set-test-env.cjs dist/frontend/server/server.mjs',
      url: `${GATE_BASE_URL}/`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: {
        PORT: String(GATE_PORT),
        API_ORIGIN: MOCK_API_URL,
        PUBLIC_SITE_URL: GATE_BASE_URL,
        TRUST_PROXY_HOPS: '0',
        ADMIN_GATE_TEST_CLIENT_KEY_HEADER: 'x-gate-test-client',
        ADMIN_GATE_ENABLED: 'true',
        ADMIN_GATE_SECRET: GATE_TEST_SECRET,
        ADMIN_GATE_CODE_HASH: createTestGateHash(),
        ADMIN_GATE_ALLOWED_ORIGIN: GATE_BASE_URL,
        ADMIN_GATE_TTL_SECONDS: '1800',
        ADMIN_GATE_MAX_ATTEMPTS: '10',
        ADMIN_GATE_WINDOW_MINUTES: '15',
      },
      stdout: 'pipe',
      stderr: 'pipe',
    },
  ],
});
