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

  it('translates every footer label with the selected language', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.footer-title')?.textContent?.trim()).toBe('Al Rayan Palace');
    expect(el.querySelector('.footer-bottom')?.textContent).toContain('Instagram');

    TestBed.inject(LanguageStore).setLanguage('ar');
    fixture.detectChanges();

    expect(el.querySelector('.footer-title')?.textContent?.trim()).toBe('قصر الريان');
    expect(el.querySelector('.footer-tagline')?.textContent).toContain('للمفروشات');
    expect(el.querySelector('.footer-bottom')?.textContent).toContain('إنستغرام');
    expect(el.querySelector('.footer-bottom')?.textContent).not.toContain('Instagram');
  });
});
