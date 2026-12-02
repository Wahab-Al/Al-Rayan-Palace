import { provideHttpClient } from '@angular/common/http';
import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { AdminGateService } from './admin-gate';

function stubWindow(pathname: string): ReturnType<typeof vi.fn> {
  const assign = vi.fn();

  vi.stubGlobal('window', { location: { pathname, assign } });

  return assign;
}

describe('AdminGateService', () => {
  let service: AdminGateService;
  let router: { url: string };

  beforeEach(() => {
    router = { url: '/admin/products' };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        { provide: Router, useValue: router },
        { provide: PLATFORM_ID, useValue: 'browser' },
      ],
    });

    service = TestBed.inject(AdminGateService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('redirects with an explicit next URL', () => {
    const assign = stubWindow('/');

    service.redirectToGate('/admin/products?page=2');

    expect(assign).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith('/admin/gate?next=%2Fadmin%2Fproducts%3Fpage%3D2');
  });

  it('falls back to the current router URL', () => {
    const assign = stubWindow('/');
    router.url = '/admin/categories';

    service.redirectToGate();

    expect(assign).toHaveBeenCalledWith('/admin/gate?next=%2Fadmin%2Fcategories');
  });

  it('does not redirect twice', () => {
    const assign = stubWindow('/');

    service.redirectToGate('/admin/products');
    service.redirectToGate('/admin/categories');

    expect(assign).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith('/admin/gate?next=%2Fadmin%2Fproducts');
  });

  it('does not redirect recursively while already on the gate page', () => {
    const assign = stubWindow('/admin/gate');

    service.redirectToGate('/admin/products');

    expect(assign).not.toHaveBeenCalled();
  });

  it('does not redirect outside the browser', () => {
    const assign = stubWindow('/');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        { provide: Router, useValue: router },
        { provide: PLATFORM_ID, useValue: 'server' },
      ],
    });

    const serverService = TestBed.inject(AdminGateService);

    serverService.redirectToGate('/admin/products');

    expect(assign).not.toHaveBeenCalled();
  });
});
