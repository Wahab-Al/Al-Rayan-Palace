import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { Router } from '@angular/router';

import { Observable, catchError, map, of } from 'rxjs';

export interface AdminGateStatusResponse {
  verified: boolean;
  expiresAt?: number;
}

export const ADMIN_GATE_PAGE_PATH = '/admin/gate';
export const ADMIN_GATE_STATUS_PATH = '/admin/gate/status';

/**
 * Client-side companion to the Express gate.
 *
 * The Express middleware and the backend JWT remain authoritative. This
 * service only keeps in-app navigation consistent with the server session.
 */
@Injectable({
  providedIn: 'root',
})
export class AdminGateService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private redirecting = false;

  /** Asks the server whether the gate cookie is currently valid. */
  check(): Observable<boolean> {
    return this.http.get<AdminGateStatusResponse>(ADMIN_GATE_STATUS_PATH).pipe(
      map((response) => response.verified === true),
      catchError(() => of(false)),
    );
  }

  /** Performs a full-page navigation to the server-rendered gate page. */
  redirectToGate(nextUrl?: string): void {
    if (!isPlatformBrowser(this.platformId) || this.redirecting) {
      return;
    }

    const pathname = window.location.pathname;

    if (pathname === ADMIN_GATE_PAGE_PATH || pathname.startsWith(`${ADMIN_GATE_PAGE_PATH}/`)) {
      return;
    }

    const next = nextUrl && nextUrl.length > 0 ? nextUrl : this.router.url || '/admin/login';

    this.redirecting = true;
    window.location.assign(`${ADMIN_GATE_PAGE_PATH}?next=${encodeURIComponent(next)}`);
  }
}
