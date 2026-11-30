import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { LanguageStore } from '../../../core/state/language.store';
import { ProductShareService } from '../../../core/services/product-share';
import { WhatsappButton } from './whatsapp-button';
import type { Product } from '../../../shared/models/product';

describe('WhatsappButton', () => {
  const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

  const product: Product = {
    id: 'button-product',
    title: 'Dining Table',
    category: 'Tables',
    mediaUrl: 'https://example.com/table.jpg',
    mediaType: 'image',
    featured: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  let fixture: ComponentFixture<WhatsappButton>;
  let writeText: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    window.localStorage.removeItem('alrayan-language');
    writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    await TestBed.configureTestingModule({
      imports: [WhatsappButton],
    }).compileComponents();

    fixture = TestBed.createComponent(WhatsappButton);
    fixture.componentRef.setInput('product', product);
    fixture.detectChanges();
  });

  afterEach(() => {
    if (originalClipboard) {
      Object.defineProperty(navigator, 'clipboard', originalClipboard);
    } else {
      Reflect.deleteProperty(navigator, 'clipboard');
    }
  });

  function anchor(): HTMLAnchorElement {
    return (fixture.nativeElement as HTMLElement).querySelector('a.whatsapp-button')!;
  }

  it('uses the shared service and exact English label', () => {
    const share = TestBed.inject(ProductShareService);
    const url = new URL(anchor().getAttribute('href') ?? '');

    expect(anchor().textContent).toContain('Contact on WhatsApp');
    expect(`${url.origin}${url.pathname}`).toBe('https://wa.me/905350877900');
    expect(url.searchParams.get('text')).toBe(share.message(product));
    expect(anchor().getAttribute('target')).toBe('_blank');
    expect(anchor().getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('renders the exact Arabic label and message', () => {
    TestBed.inject(LanguageStore).setLanguage('ar');
    fixture.detectChanges();

    const url = new URL(anchor().getAttribute('href') ?? '');

    expect(anchor().textContent).toContain('تواصل عبر واتساب');
    expect(url.searchParams.get('text')).toContain(`اسم المنتج: ${product.title}`);
  });

  it('uses the WhatsApp green background and a white icon', () => {
    const icon = anchor().querySelector<SVGElement>('.whatsapp-icon');

    expect(getComputedStyle(anchor()).backgroundColor).toBe('rgb(37, 211, 102)');
    expect(icon).toBeTruthy();
    expect(getComputedStyle(icon!).fill).toBe('rgb(255, 255, 255)');
  });

  it('copies the product URL, emits the result, and does not bubble the click', async () => {
    const bodyClick = vi.fn();
    document.body.addEventListener('click', bodyClick);

    const copied: boolean[] = [];
    fixture.componentInstance.copyResult.subscribe((value) => copied.push(value));

    anchor().click();
    await fixture.whenStable();

    document.body.removeEventListener('click', bodyClick);

    expect(writeText).toHaveBeenCalledWith(TestBed.inject(ProductShareService).productUrl(product));
    expect(copied).toEqual([true]);
    expect(bodyClick).not.toHaveBeenCalled();
  });
});
