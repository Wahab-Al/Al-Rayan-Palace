import { HttpErrorResponse, HttpHandlerFn, HttpHeaders, HttpRequest } from '@angular/common/http';
import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Observable, firstValueFrom, throwError } from 'rxjs';

import { AdminGateService } from '../services/admin-gate';
import { ADMIN_GATE_REQUIRED_HEADER, adminGateInterceptor } from './admin-gate.interceptor';

function gateError(status: number, gateRequired: boolean): HttpErrorResponse {
  return new HttpErrorResponse({
    status,
    headers: gateRequired ? new HttpHeaders({ [ADMIN_GATE_REQUIRED_HEADER]: '1' }) : undefined,
    url: '/api/admin/products',
  });
}

function intercept(request: HttpRequest<unknown>, error: HttpErrorResponse): Observable<unknown> {
  const next: HttpHandlerFn = () => throwError(() => error);

  return TestBed.runInInjectionContext(() => adminGateInterceptor(request, next));
}

describe('adminGateInterceptor', () => {
  let redirectToGate: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    redirectToGate = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: AdminGateService, useValue: { redirectToGate } },
      ],
    });
  });

  it('redirects for a protected admin API request with the gate header', async () => {
    const request = new HttpRequest('GET', '/api/admin/products');
    const error = gateError(401, true);

    await expect(firstValueFrom(intercept(request, error))).rejects.toBe(error);
    expect(redirectToGate).toHaveBeenCalledTimes(1);
  });

  it('redirects for a protected admin API request that returns 403', async () => {
    const request = new HttpRequest('POST', '/api/admin/products', {});
    const error = gateError(403, true);

    await expect(firstValueFrom(intercept(request, error))).rejects.toBe(error);
    expect(redirectToGate).toHaveBeenCalledTimes(1);
  });

  it('does not redirect for an ordinary backend JWT 401', async () => {
    const request = new HttpRequest('GET', '/api/admin/products');
    const error = gateError(401, false);

    await expect(firstValueFrom(intercept(request, error))).rejects.toBe(error);
    expect(redirectToGate).not.toHaveBeenCalled();
  });

  it('does not redirect for a failed GET /admin/gate/status request', async () => {
    const request = new HttpRequest('GET', '/admin/gate/status');
    const error = gateError(401, true);

    await expect(firstValueFrom(intercept(request, error))).rejects.toBe(error);
    expect(redirectToGate).not.toHaveBeenCalled();
  });

  it('does not redirect outside the browser', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: AdminGateService, useValue: { redirectToGate } },
      ],
    });

    const request = new HttpRequest('GET', '/api/admin/products');
    const error = gateError(401, true);

    await expect(firstValueFrom(intercept(request, error))).rejects.toBe(error);
    expect(redirectToGate).not.toHaveBeenCalled();
  });
});
