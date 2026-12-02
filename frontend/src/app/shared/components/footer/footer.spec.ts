import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Footer } from './footer';
import { LanguageStore } from '../../../core/state/language.store';

describe('Footer', () => {
  let component: Footer;
  let fixture: ComponentFixture<Footer>;

  beforeEach(async () => {
    window.localStorage.removeItem('alrayan-language');
    await TestBed.configureTestingModule({
      imports: [Footer],
    }).compileComponents();

    fixture = TestBed.createComponent(Footer);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renders the centralized WhatsApp contacts and store address without mock data', () => {
    const el = fixture.nativeElement as HTMLElement;
    const footerInfo = el.querySelector('.footer-info') as HTMLElement;

    const expectedContacts = [
      ['عادل صالح', '+974 30666301', 'https://wa.me/97430666301'],
      ['عامر صالح', '+974 30580001', 'https://wa.me/97430580001'],
      ['أدهم صالح', '+974 66575789', 'https://wa.me/97466575789'],
    ] as const;

    for (const [name, phone, href] of expectedContacts) {
      const link = footerInfo.querySelector<HTMLAnchorElement>(`a.footer-contact[href="${href}"]`);

      expect(link).toBeTruthy();
      expect(link?.textContent).toContain(name);
      expect(link?.textContent).toContain(phone);
      expect(link?.getAttribute('target')).toBe('_blank');
      expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
    }

    expect(footerInfo.textContent).toContain('Doha, Qatar');
    expect(footerInfo.textContent).not.toContain('5CMJ');
    expect(footerInfo.querySelector('a[href^="tel:"]')).toBeNull();
    expect(footerInfo.textContent).not.toContain('66624024');
    expect(footerInfo.textContent).not.toContain('State of Qatar');
  });

  it('does not expose an admin or gate link in the public footer', () => {
    const el = fixture.nativeElement as HTMLElement;
    const links = Array.from(el.querySelectorAll<HTMLAnchorElement>('a'));

    expect(
      links.some((link) => {
        const href = link.getAttribute('href') ?? '';

        return href.startsWith('/admin') || href.includes('/admin/gate');
      }),
    ).toBe(false);
  });

  it('translates every footer label with the selected language', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.footer-title')?.textContent?.trim()).toBe('Al Rayan Palace');
    expect(el.querySelector('.footer-established')?.textContent?.trim()).toBe(
      'Established in 2008',
    );
    expect(el.querySelector('.footer-bottom')?.textContent).toContain('Instagram');

    TestBed.inject(LanguageStore).setLanguage('ar');
    fixture.detectChanges();

    expect(el.querySelector('.footer-title')?.textContent?.trim()).toBe('قصر الريان');
    expect(el.querySelector('.footer-tagline')?.textContent).toContain('للمفروشات');
    expect(el.querySelector('.footer-established')?.textContent?.trim()).toBe('تأسس عام 2008');
    expect(el.querySelector('.footer-bottom')?.textContent).toContain('إنستغرام');
    expect(el.querySelector('.footer-bottom')?.textContent).not.toContain('Instagram');
    expect(el.querySelector('.footer-bottom')?.textContent).not.toContain('Established in 2008');
  });
});
