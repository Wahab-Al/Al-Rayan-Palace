import { HttpErrorResponse } from '@angular/common/http';

import { localized, type LocalizedMessage, type TranslationKey } from '../i18n/translations';

/**
 * Backend messages are English-only. Never show them verbatim in the UI: map
 * them to application-owned translation keys so both languages stay clean.
 */
function keyForServerMessage(message: string): TranslationKey {
  const text = message.trim().toLowerCase();

  if (
    /credentials|authentication required|expired authentication|forbidden|unauthorized/.test(text)
  ) {
    return 'api.unauthorized';
  }
  if (/too many requests|rate limit/.test(text)) {
    return 'api.rateLimited';
  }
  if (/temporarily unavailable|server error|sitemap/.test(text)) {
    return 'api.serverError';
  }
  if (/not found/.test(text)) {
    return 'api.notFound';
  }
  if (/alias conflict/.test(text)) {
    return 'categories.aliasConflicts';
  }
  if (/cannot delete|children first|assigned products|unresolved legacy/.test(text)) {
    return 'categories.deleteBlocked';
  }
  if (
    /invalid|required|must |upload|unsupported|exceeded|already|conflict is|empty array|choose |max|at most|between|parent category/.test(
      text,
    )
  ) {
    return 'api.validationError';
  }

  return 'api.unknownError';
}

function serverMessage(error: unknown): string | null {
  if (!(error instanceof HttpErrorResponse)) return null;

  const body: unknown = error.error;
  if (typeof body === 'object' && body !== null && 'message' in body) {
    const message = body.message;
    if (typeof message === 'string' && message.trim()) return message;
  }

  return null;
}

/** Resolve an HTTP error to a translation key + params (never raw backend text). */
export function apiErrorMessage(error: unknown, fallbackKey: TranslationKey): LocalizedMessage {
  if (!(error instanceof HttpErrorResponse)) return localized(fallbackKey);

  if (error.status === 0) return localized('api.connectionError');

  const rawMessage = serverMessage(error);
  if (rawMessage) return localized(keyForServerMessage(rawMessage));

  if (error.status === 401 || error.status === 403) return localized('api.unauthorized');
  if (error.status === 404) return localized('api.notFound');
  if (error.status === 429) return localized('api.rateLimited');
  if (error.status >= 500) return localized('api.serverError');

  return localized(fallbackKey);
}

/** Resolve a plain backend message string (e.g. stored in AuthStore) to UI copy. */
export function serverErrorMessage(
  message: string | null,
  fallbackKey: TranslationKey,
): LocalizedMessage | null {
  if (!message) return null;
  return localized(keyForServerMessage(message) || fallbackKey);
}
