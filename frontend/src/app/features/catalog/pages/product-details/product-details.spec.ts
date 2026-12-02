import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { ProductService } from '../../services/product';
import type { Product } from '../../../../shared/models/product';
import { LanguageStore } from '../../../../core/state/language.store';
import { ProductDetail } from './product-details';

describe('ProductDetail', () => {
  let fixture: ComponentFixture<ProductDetail>;
  let writeText: ReturnType<typeof vi.fn>;

  const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

  const product: Product = {
    id: 'gallery-product',
    title: 'Three image sofa',
    category: 'Sofas',
    mediaUrl: 'https://example.com/sofa-1.jpg',
    images: [
      'https://example.com/sofa-1.jpg',
      'https://example.com/sofa-2.jpg',
      'https://example.com/sofa-3.jpg',
    ],
    mediaType: 'image',
    featured: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  const canonicalUrl = new URL(`/products/${product.id}`, document.baseURI).toString();

  function stubClipboard(): void {
    writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
  }

  async function setup(detailProduct: Product = product): Promise<void> {
    TestBed.resetTestingModule();

    await TestBed.configureTestingModule({
      imports: [ProductDetail],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ id: detailProduct.id })) },
        },
        {
          provide: ProductService,
          useValue: { getProduct: () => of({ item: detailProduct }) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProductDetail);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    window.localStorage.removeItem('alrayan-language');
    stubClipboard();
    await setup();
  });

  afterEach(() => {
    if (originalClipboard) {
      Object.defineProperty(navigator, 'clipboard', originalClipboard);
    } else {
      Reflect.deleteProperty(navigator, 'clipboard');
    }
  });

  function contactButton(): HTMLAnchorElement {
    const element = fixture.nativeElement as HTMLElement;
    const link = element.querySelector<HTMLAnchorElement>('a.instagram-button');
    expect(link).toBeTruthy();
    return link!;
  }

  function notificationText(): string {
    const element = fixture.nativeElement as HTMLElement;

    return (element.querySelector('.contact-notification')?.textContent ?? '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  it('shows the main image on the left and two selectable thumbnails', () => {
    const element = fixture.nativeElement as HTMLElement;
    const thumbnails = element.querySelectorAll<HTMLButtonElement>('.gallery-thumbnail');
    const mainImage = element.querySelector<HTMLImageElement>('.gallery-main img');

    expect(thumbnails).toHaveLength(2);
    expect(mainImage?.src).toBe(product.images?.[0]);

    thumbnails[0].click();
    fixture.detectChanges();

    expect(mainImage?.src).toBe(product.images?.[1]);
  });

  it('shows only the Instagram contact action and no WhatsApp controls', () => {
    const element = fixture.nativeElement as HTMLElement;
    const link = contactButton();

    expect(link.textContent).toContain('Contact us for it');
    expect(link.getAttribute('href')).toBe('https://ig.me/m/alrayan_palacee');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    expect(link.querySelector('svg.instagram-icon')).toBeTruthy();

    expect(element.querySelector('app-whatsapp-button')).toBeNull();
    expect(element.querySelector('a.whatsapp-button')).toBeNull();
    expect(element.querySelector('svg.whatsapp-icon')).toBeNull();
    expect(element.querySelector('a[href*="wa.me"]')).toBeNull();
    expect(element.querySelector('.product-detail')?.textContent).not.toContain('WhatsApp');
    expect(element.querySelector('.product-detail')?.textContent).not.toContain('واتساب');
  });

  it('opens the configured Instagram DM conversation instead of the product post', async () => {
    await setup({ ...product, instagramUrl: 'https://www.instagram.com/p/example/' });

    const link = contactButton();

    expect(link.getAttribute('href')).toBe('https://ig.me/m/alrayan_palacee');
    expect(link.getAttribute('href')).not.toContain('/p/example');
  });

  it('copies the canonical product URL and shows the localized success notification', async () => {
    contactButton().click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(writeText).toHaveBeenCalledWith(canonicalUrl);
    expect(notificationText()).toBe(
      'Product link copied. The Instagram conversation has opened — paste the link there and send it.',
    );
    expect(notificationText()).not.toMatch(/\bmessage (?:was )?sent\b/i);

    const notice = (fixture.nativeElement as HTMLElement).querySelector('.contact-notification');
    expect(notice?.getAttribute('role')).toBe('status');
    expect(notice?.getAttribute('aria-live')).toBe('polite');
  });

  it('keeps the Instagram DM link available and shows a graceful notice on clipboard failure', async () => {
    writeText.mockRejectedValueOnce(new Error('permission denied'));

    const link = contactButton();
    const hrefBeforeClick = link.getAttribute('href');

    link.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(contactButton().getAttribute('href')).toBe(hrefBeforeClick);
    expect(hrefBeforeClick).toBe('https://ig.me/m/alrayan_palacee');
    expect(notificationText()).toBe(
      'Could not copy the product link automatically. The Instagram conversation is still opening — please copy the product link manually.',
    );
    expect(notificationText()).not.toMatch(/\bmessage (?:was )?sent\b/i);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.contact-notification.is-error'),
    ).toBeTruthy();
  });

  it('shows the Arabic contact label and localized success notification', async () => {
    TestBed.inject(LanguageStore).setLanguage('ar');
    fixture.detectChanges();

    expect(contactButton().textContent).toContain('تواصل معنا بخصوص هذا المنتج');

    contactButton().click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(notificationText()).toBe(
      'تم نسخ رابط المنتج. تم فتح محادثة إنستغرام — الصق الرابط هناك وأرسله.',
    );
    expect(notificationText()).not.toContain('تم إرسال الرسالة');
  });
});
