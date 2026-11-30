import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';

import { App } from './app';
import { AuthService } from './core/services/auth';
import { LanguageStore } from './core/state/language.store';

describe('App', () => {
  beforeEach(async () => {
    window.localStorage.removeItem('alrayan-language');
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        { provide: AuthService, useValue: { isAuthenticated: signal(false) } },
      ],
    }).compileComponents();
  });

  it('renders the shared header and footer around the router outlet', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-header')).toBeTruthy();
    expect(compiled.querySelector('router-outlet')).toBeTruthy();
    expect(compiled.querySelector('app-footer')).toBeTruthy();
  });

  it('keeps the public shell LTR even when Arabic is selected', () => {
    TestBed.inject(LanguageStore).setLanguage('ar');

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const shell = (fixture.nativeElement as HTMLElement).querySelector('.app-shell');
    expect(shell?.getAttribute('dir')).toBe('ltr');
    expect(document.documentElement.getAttribute('dir')).not.toBe('rtl');
  });
});
