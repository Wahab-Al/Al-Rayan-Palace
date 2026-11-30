import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { ProductService } from '../../services/product';
import type { Product } from '../../../../shared/models/product';
import { LanguageStore } from '../../../../core/state/language.store';
import { ProductShareService } from '../../../../core/services/product-share';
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

  function whatsappLink(): HTMLAnchorElement {
    const element = fixture.nativeElement as HTMLElement;
    const link = element.querySelector<HTMLAnchorElement>('app-whatsapp-button a.whatsapp-button');
    expect(link).toBeTruthy();
    return link!;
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

  it('shows both contact actions together and no old copy-link button', () => {
    const element = fixture.nativeElement as HTMLElement;
    const instagramLink = element.querySelector<HTMLAnchorElement>('a.instagram-button');

    expect(instagramLink?.textContent).toContain('View on Instagram');
    expect(instagramLink?.getAttribute('href')).toBe('https://www.instagram.com/alrayan_palacee/');
    expect(instagramLink?.querySelector('svg.instagram-icon')).toBeTruthy();
    expect(element.querySelector('.contact-actions app-whatsapp-button')).toBeTruthy();
    expect(element.textContent).toContain('Contact on WhatsApp');
    expect(whatsappLink().querySelector('svg.whatsapp-icon')).toBeTruthy();
    expect(element.querySelector('button.copy-product-link')).toBeNull();
  });

  it('builds the WhatsApp URL from the shared service in English', () => {
    const url = new URL(whatsappLink().getAttribute('href') ?? '');
    const expected = TestBed.inject(ProductShareService).message(product, canonicalUrl);

    expect(`${url.origin}${url.pathname}`).toBe('https://wa.me/905350877900');
    expect(url.searchParams.get('text')).toBe(expected);
    expect(expected).toBe(
      `Hello Al Rayan Palace, I am interested in this product:\n\nProduct: ${product.title}\n\nProduct link: ${canonicalUrl}\n\nPlease provide me with more information. Thank you.`,
    );
  });

  it('builds the Arabic WhatsApp message when Arabic is selected', () => {
    TestBed.inject(LanguageStore).setLanguage('ar');
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const link = whatsappLink();
    const url = new URL(link.getAttribute('href') ?? '');

    expect(link.textContent).toContain('تواصل عبر واتساب');
    expect(url.searchParams.get('text')).toBe(
      `مرحباً Al Rayan Palace، أنا مهتم بهذا المنتج:\n\nاسم المنتج: ${product.title}\n\nرابط المنتج: ${canonicalUrl}\n\nأرجو تزويدي بمزيد من المعلومات. شكراً لكم.`,
    );
  });

  it('copies the canonical URL and shows the copied hint', async () => {
    whatsappLink().click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(writeText).toHaveBeenCalledWith(canonicalUrl);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.copy-link-hint')?.textContent,
    ).toContain('Product link copied.');
  });

  it('keeps WhatsApp available and shows a graceful notice on clipboard failure', async () => {
    writeText.mockRejectedValueOnce(new Error('permission denied'));
    const hrefBeforeClick = whatsappLink().getAttribute('href');

    whatsappLink().click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(whatsappLink().getAttribute('href')).toBe(hrefBeforeClick);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.copy-link-hint')?.textContent,
    ).toContain('Could not copy the link automatically. WhatsApp is still opening.');
  });

  it('uses the direct Instagram post when present and keeps WhatsApp available', async () => {
    await setup({ ...product, instagramUrl: 'https://www.instagram.com/p/example/' });

    const instagramLink = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      'a.instagram-button',
    );

    expect(instagramLink?.getAttribute('href')).toBe('https://www.instagram.com/p/example/');
    expect(instagramLink?.getAttribute('target')).toBe('_blank');
    expect(instagramLink?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(instagramLink?.textContent).toContain('View on Instagram');
    expect(whatsappLink()).toBeTruthy();
  });
});
