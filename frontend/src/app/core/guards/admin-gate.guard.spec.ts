import { PLATFORM_ID, REQUEST_CONTEXT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';

import { Observable, firstValueFrom, of } from 'rxjs';

import { AdminGateService } from '../services/admin-gate';
import { adminGateGuard } from './admin-gate.guard';

function runGuard(url: string): Observable<boolean> {
  return TestBed.runInInjectionContext(() =>
    adminGateGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
  ) as Observable<boolean>;
}

describe('adminGateGuard', () => {
  let check: ReturnType<typeof vi.fn>;
  let redirectToGate: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    check = vi.fn(() => of(false));
    redirectToGate = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: AdminGateService, useValue: { check, redirectToGate } },
      ],
    });
  });

  it('preserves a directly requested admin destination after the gate', async () => {
    const result = await firstValueFrom(runGuard('/admin/products'));

    expect(result).toBe(false);
    expect(redirectToGate).toHaveBeenCalledTimes(1);
    expect(redirectToGate).toHaveBeenCalledWith('/admin/products');
  });

  it('preserves an internally requested admin destination after the gate', async () => {
    const result = await firstValueFrom(runGuard('/admin/products?page=2'));

    expect(result).toBe(false);
    expect(redirectToGate).toHaveBeenCalledTimes(1);
    expect(redirectToGate).toHaveBeenCalledWith('/admin/products?page=2');
  });

  it('does not redirect when the gate is verified', async () => {
    check.mockReturnValue(of(true));

    const result = await firstValueFrom(runGuard('/admin/products'));

    expect(result).toBe(true);
    expect(redirectToGate).not.toHaveBeenCalled();
  });

  it('uses the server request context during server-side rendering', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        {
          provide: REQUEST_CONTEXT,
          useValue: { adminGateVerified: true, adminGateExpiresAt: Date.now() + 60_000 },
        },
      ],
    });

    const result = TestBed.runInInjectionContext(() =>
      adminGateGuard(
        {} as ActivatedRouteSnapshot,
        { url: '/admin/products' } as RouterStateSnapshot,
      ),
    );

    expect(result).toBe(true);
  });
});
