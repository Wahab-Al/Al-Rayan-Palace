import { isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { PLATFORM_ID, inject } from '@angular/core';

import { catchError, throwError } from 'rxjs';

import { ADMIN_GATE_STATUS_PATH, AdminGateService } from '../services/admin-gate';

export const ADMIN_GATE_REQUIRED_HEADER = 'X-Admin-Gate-Required';

function isGateStatusRequest(request: HttpRequest<unknown>): boolean {
  if (request.method !== 'GET') {
    return false;
  }

  try {
    return new URL(request.url, 'http://localhost').pathname === ADMIN_GATE_STATUS_PATH;
  } catch {
    return false;
  }
}

/**
 * Redirects to the server gate page only when the response explicitly signals
 * a missing or expired gate session.
 *
 * Ordinary backend JWT `401` responses do not carry this header and must keep
 * their existing behavior.
 */
export const adminGateInterceptor: HttpInterceptorFn = (request, next) => {
  const gateService = inject(AdminGateService);
  const platformId = inject(PLATFORM_ID);

  return next(request).pipe(
    catchError((error: unknown) => {
      if (
        isPlatformBrowser(platformId) &&
        error instanceof HttpErrorResponse &&
        (error.status === 401 || error.status === 403) &&
        error.headers?.get(ADMIN_GATE_REQUIRED_HEADER) === '1' &&
        !isGateStatusRequest(request)
      ) {
        gateService.redirectToGate();
      }

      return throwError(() => error);
    }),
  );
};
