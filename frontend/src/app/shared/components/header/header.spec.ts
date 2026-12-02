import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { Header } from './header';
import { AuthStore } from '../../../core/state/auth.store';
import { ThemeStore } from '../../../core/state/theme.store';
import { LanguageStore } from '../../../core/state/language.store';

describe('Header', () => {
  let fixture: ComponentFixture<Header>;
  let router: Router;

  function languageButton(label: 'AR' | 'EN'): HTMLButtonElement {
    const buttons = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
        '.language-button',
      ),
    );
    const button = buttons.find((item) => item.textContent?.trim() === label);
    if (!button) throw new Error(`Language button ${label} not found`);
    return button;
  }

  function homeLink(): HTMLAnchorElement {
    return (fixture.nativeElement as HTMLElement).querySelector('.nav a') as HTMLAnchorElement;
  }

  beforeEach(async () => {
    window.localStorage.removeItem('alrayan-language');
    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [
        provideRouter([
          { path: '', component: Header },
          { path: 'public', component: Header },
          { path: 'admin/products', component: Header },
        ]),
        {
          provide: AuthStore,
          useValue: {
            isAuthenticated: signal(false),
            logout: vi.fn(() => of(undefined)),
          },
        },
        {
          provide: ThemeStore,
          useValue: {
            theme: signal('light'),
            toggle: vi.fn(),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Header);
    router = TestBed.inject(Router);
    fixture.detectChanges();
  });

  it('navigates home when the brand logo is clicked', async () => {
    await router.navigateByUrl('/admin/products');
    fixture.detectChanges();

    const brand = fixture.nativeElement.querySelector('a.brand') as HTMLAnchorElement;
    expect(brand.querySelector('img.brand-logo')).toBeTruthy();
    expect(brand.getAttribute('href')).toBe('/');

    brand.click();
    await fixture.whenStable();

    expect(router.url).toBe('/');
  });

  it('changes the interface language to Arabic when AR is selected', () => {
    languageButton('AR').click();
    fixture.detectChanges();

    expect(homeLink().textContent?.trim()).toBe('الرئيسية');
    expect(languageButton('AR').getAttribute('aria-pressed')).toBe('true');
    expect(languageButton('EN').getAttribute('aria-pressed')).toBe('false');
    expect(window.localStorage.getItem('alrayan-language')).toBe('ar');
  });

  it('changes the interface language to English when EN is selected', () => {
    languageButton('AR').click();
    fixture.detectChanges();
    expect(homeLink().textContent?.trim()).toBe('الرئيسية');

    languageButton('EN').click();
    fixture.detectChanges();

    expect(homeLink().textContent?.trim()).toBe('Home');
    expect(languageButton('EN').getAttribute('aria-pressed')).toBe('true');
    expect(window.localStorage.getItem('alrayan-language')).toBe('en');
  });

  it('applies the restored language after a simulated reload', async () => {
    languageButton('AR').click();
    fixture.detectChanges();

    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({}).compileComponents();
    const reloadedStore = TestBed.inject(LanguageStore);

    expect(reloadedStore.language()).toBe('ar');
  });

  it('keeps the selection across public page navigation', async () => {
    languageButton('AR').click();
    fixture.detectChanges();

    await router.navigateByUrl('/public');
    fixture.detectChanges();

    expect(router.url).toBe('/public');
    expect(homeLink().textContent?.trim()).toBe('الرئيسية');
    expect(languageButton('AR').getAttribute('aria-pressed')).toBe('true');
  });

  it('shows the global switcher and translated labels on admin routes too', async () => {
    TestBed.inject(LanguageStore).setLanguage('ar');
    fixture.detectChanges();
    expect(homeLink().textContent?.trim()).toBe('الرئيسية');

    await router.navigateByUrl('/admin/products');
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('.language-switcher')).toBeTruthy();
    expect(homeLink().textContent?.trim()).toBe('الرئيسية');
  });

  it('does not expose an admin navigation link to unauthenticated visitors', () => {
    const el = fixture.nativeElement as HTMLElement;
    const links = Array.from(el.querySelectorAll<HTMLAnchorElement>('a'));

    expect(el.querySelector('.admin-link')).toBeNull();
    expect(links.some((link) => (link.getAttribute('href') ?? '').startsWith('/admin'))).toBe(
      false,
    );
  });

  it('keeps the switcher LTR and does not set a global RTL direction', () => {
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.language-switcher')?.getAttribute('dir')).toBe('ltr');
    expect(el.querySelector('.site-header')?.hasAttribute('dir')).toBe(false);
    expect(document.documentElement.getAttribute('dir')).not.toBe('rtl');
  });
});
