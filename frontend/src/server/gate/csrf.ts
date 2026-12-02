import { randomBytes, timingSafeEqual } from 'node:crypto';

const CSRF_TOKEN_BYTES = 32;
const MAX_CSRF_TOKEN_LENGTH = 128;

/** Creates an unguessable synchronizer token. */
export function createCsrfToken(): string {
  return randomBytes(CSRF_TOKEN_BYTES).toString('base64url');
}

/** Constant-time comparison of the CSRF cookie and the submitted form value. */
export function csrfTokensMatch(cookieValue: unknown, formValue: unknown): boolean {
  if (typeof cookieValue !== 'string' || typeof formValue !== 'string') {
    return false;
  }

  if (
    cookieValue.length === 0 ||
    formValue.length === 0 ||
    cookieValue.length > MAX_CSRF_TOKEN_LENGTH ||
    formValue.length > MAX_CSRF_TOKEN_LENGTH
  ) {
    return false;
  }

  const cookieBuffer = Buffer.from(cookieValue, 'utf8');
  const formBuffer = Buffer.from(formValue, 'utf8');

  if (cookieBuffer.length !== formBuffer.length) {
    return false;
  }

  return timingSafeEqual(cookieBuffer, formBuffer);
}
