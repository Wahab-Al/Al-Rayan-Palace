import {
  AdminGateConfigError,
  loadAdminGateConfig,
  resolveTrustProxyHops,
  type EnvRecord,
} from './config';
import { createScryptHashSync } from './password';

const SECRET = 'a-test-secret-value-with-at-least-32-chars';
const HASH = createScryptHashSync('access-code');
const ORIGIN = 'https://frontend.example.com';

function validEnv(overrides: EnvRecord = {}): EnvRecord {
  return {
    ADMIN_GATE_ENABLED: 'true',
    ADMIN_GATE_SECRET: SECRET,
    ADMIN_GATE_CODE_HASH: HASH,
    ADMIN_GATE_ALLOWED_ORIGIN: ORIGIN,
    ...overrides,
  };
}

describe('loadAdminGateConfig', () => {
  it('is disabled outside production when the flag is absent or false', () => {
    expect(loadAdminGateConfig({})).toBeNull();
    expect(loadAdminGateConfig({ ADMIN_GATE_ENABLED: 'false' })).toBeNull();
  });

  it('loads a development configuration with non-secure, non-prefixed cookies', () => {
    const config = loadAdminGateConfig(validEnv());

    expect(config).not.toBeNull();
    expect(config?.cookieName).toBe('alrayan_admin_gate');
    expect(config?.csrfCookieName).toBe('alrayan_admin_gate_csrf');
    expect(config?.secureCookies).toBe(false);
    expect(config?.ttlSeconds).toBe(1800);
    expect(config?.maxAttempts).toBe(10);
    expect(config?.windowMs).toBe(15 * 60 * 1000);
    expect(config?.allowedOrigins).toEqual([ORIGIN]);
    expect(config?.testClientKeyHeader).toBeNull();
  });

  it.each([
    ['test', 'test', 'x-forwarded-for'],
    ['development', 'development', null],
    ['staging', 'staging', null],
    ['production', 'production', null],
  ])('handles the test client key header in %s', (_label, nodeEnv, expected) => {
    const config = loadAdminGateConfig({
      ...validEnv({ ADMIN_GATE_TEST_CLIENT_KEY_HEADER: ' X-Forwarded-For ' }),
      NODE_ENV: nodeEnv,
    });

    expect(config?.testClientKeyHeader).toBe(expected);
  });

  it('always enables the gate in production and ignores ADMIN_GATE_ENABLED=false', () => {
    const config = loadAdminGateConfig({
      ...validEnv({ ADMIN_GATE_ENABLED: 'false' }),
      NODE_ENV: 'production',
    });

    expect(config).not.toBeNull();
    expect(config?.isProduction).toBe(true);
    expect(config?.cookieName).toBe('__Host-alrayan_admin_gate');
    expect(config?.csrfCookieName).toBe('__Host-alrayan_admin_gate_csrf');
    expect(config?.secureCookies).toBe(true);
  });

  it('fails closed in production when configuration is missing', () => {
    expect(() => loadAdminGateConfig({ NODE_ENV: 'production' })).toThrow(AdminGateConfigError);
  });

  const invalidCases: Array<[string, EnvRecord]> = [
    ['short secret', { ADMIN_GATE_SECRET: 'too-short' }],
    ['missing hash', { ADMIN_GATE_CODE_HASH: '' }],
    ['malformed hash', { ADMIN_GATE_CODE_HASH: 'scrypt$16384$8$1$abc$def' }],
    ['missing origin', { ADMIN_GATE_ALLOWED_ORIGIN: '', PUBLIC_SITE_URL: '' }],
    ['invalid origin', { ADMIN_GATE_ALLOWED_ORIGIN: 'not-a-url' }],
    ['ttl too low', { ADMIN_GATE_TTL_SECONDS: '0' }],
    ['ttl too high', { ADMIN_GATE_TTL_SECONDS: '999999' }],
    ['attempts too low', { ADMIN_GATE_MAX_ATTEMPTS: '0' }],
    ['window too high', { ADMIN_GATE_WINDOW_MINUTES: '9999' }],
  ];

  it.each(invalidCases)('rejects %s', (_label, overrides) => {
    expect(() => loadAdminGateConfig(validEnv(overrides))).toThrow(AdminGateConfigError);
  });

  it('rejects a malformed test client key header in the test environment', () => {
    expect(() =>
      loadAdminGateConfig({
        ...validEnv({ ADMIN_GATE_TEST_CLIENT_KEY_HEADER: 'x forwarded for' }),
        NODE_ENV: 'test',
      }),
    ).toThrow(AdminGateConfigError);
  });

  it('parses a comma-separated origin list and falls back to PUBLIC_SITE_URL', () => {
    const config = loadAdminGateConfig(
      validEnv({
        ADMIN_GATE_ALLOWED_ORIGIN: undefined,
        PUBLIC_SITE_URL: 'https://a.example.com/path',
      }),
    );

    expect(config?.allowedOrigins).toEqual(['https://a.example.com']);

    const blank = loadAdminGateConfig(
      validEnv({
        ADMIN_GATE_ALLOWED_ORIGIN: '   ',
        PUBLIC_SITE_URL: 'https://a.example.com/path',
      }),
    );

    expect(blank?.allowedOrigins).toEqual(['https://a.example.com']);

    const multi = loadAdminGateConfig(
      validEnv({
        ADMIN_GATE_ALLOWED_ORIGIN: 'https://a.example.com, https://b.example.com/',
      }),
    );

    expect(multi?.allowedOrigins).toEqual(['https://a.example.com', 'https://b.example.com']);
  });

  it('never includes the secret in configuration error messages', () => {
    try {
      loadAdminGateConfig(validEnv({ ADMIN_GATE_SECRET: 'short' }));
      throw new Error('expected a configuration error');
    } catch (error) {
      expect(error).toBeInstanceOf(AdminGateConfigError);
      expect((error as Error).message).not.toContain('short');
    }
  });
});

describe('resolveTrustProxyHops', () => {
  it('defaults to one hop in production and zero elsewhere', () => {
    expect(resolveTrustProxyHops({ NODE_ENV: 'production' })).toBe(1);
    expect(resolveTrustProxyHops({})).toBe(0);
  });

  it('accepts explicit hop counts', () => {
    expect(resolveTrustProxyHops({ TRUST_PROXY_HOPS: '2' })).toBe(2);
    expect(resolveTrustProxyHops({ TRUST_PROXY_HOPS: '0' })).toBe(0);
  });

  it.each(['true', 'false', '-1', '11', '1.5', 'abc'])('rejects %s', (value) => {
    expect(() => resolveTrustProxyHops({ TRUST_PROXY_HOPS: value })).toThrow(AdminGateConfigError);
  });
});
