import { createCsrfToken, csrfTokensMatch } from './csrf';

describe('CSRF synchronizer token', () => {
  it('creates unpredictable tokens', () => {
    const tokens = new Set(Array.from({ length: 50 }, () => createCsrfToken()));

    expect(tokens.size).toBe(50);

    for (const token of tokens) {
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    }
  });

  it('matches identical tokens', () => {
    const token = createCsrfToken();

    expect(csrfTokensMatch(token, token)).toBe(true);
  });

  it('rejects mismatched tokens', () => {
    expect(csrfTokensMatch(createCsrfToken(), createCsrfToken())).toBe(false);
    expect(csrfTokensMatch('a'.repeat(43), 'b'.repeat(43))).toBe(false);
  });

  it('rejects length mismatches without throwing', () => {
    const token = createCsrfToken();

    expect(csrfTokensMatch(token, token.slice(1))).toBe(false);
    expect(csrfTokensMatch(token, `${token}x`)).toBe(false);
  });

  it('rejects missing, empty, and non-string values', () => {
    const token = createCsrfToken();

    expect(csrfTokensMatch(undefined, token)).toBe(false);
    expect(csrfTokensMatch(token, undefined)).toBe(false);
    expect(csrfTokensMatch('', '')).toBe(false);
    expect(csrfTokensMatch(token, 42)).toBe(false);
  });

  it('rejects oversized values', () => {
    const oversized = 'a'.repeat(500);

    expect(csrfTokensMatch(oversized, oversized)).toBe(false);
  });
});
