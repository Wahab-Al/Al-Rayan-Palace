import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID, REQUEST_CONTEXT, inject } from '@angular/core';
import { CanActivateFn } from '@angular/router';

import { map } from 'rxjs';

import { AdminGateService } from '../services/admin-gate';

interface AdminGateRequestContext {
  adminGateVerified?: boolean;
  adminGateExpiresAt?: number;
}

/**
 * Verifies the server-side gate session.
 *
 * - Browser: asks the server through `/admin/gate/status`.
 * - Server render: trusts only the `REQUEST_CONTEXT` value set by the Express
 *   page guard after it verified the signed gate cookie.
 * - Neither: fail closed.
 */
export const adminGateGuard: CanActivateFn = (_route, state) => {
  const platformId = inject(PLATFORM_ID);

  if (!isPlatformBrowser(platformId)) {
    const context = inject(REQUEST_CONTEXT, { optional: true }) as AdminGateRequestContext | null;

    return Boolean(
      context?.adminGateVerified === true &&
      typeof context.adminGateExpiresAt === 'number' &&
      context.adminGateExpiresAt > Date.now(),
    );
  }

  const gateService = inject(AdminGateService);

  return gateService.check().pipe(
    map((verified) => {
      if (!verified) {
        gateService.redirectToGate(state.url);
      }

      return verified;
    }),
  );
};
