import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { STORE_INFO } from '../config/store-info';
import { LanguageStore } from '../state/language.store';
import { WhatsappButton } from '../../shared/components/whatsapp-button/whatsapp-button';
import { ProductShareService } from './product-share';
import type { Product } from '../../shared/models/product';

describe('ProductShareService', () => {
  const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

  const product: Product = {
    id: 'sofa & chairs',
    title: 'Modern Sofa',
    category: 'Sofas',
    mediaUrl: 'https://example.com/sofa.jpg',
    mediaType: 'image',
    featured: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  const canonicalUrl = new URL(
    `/products/${encodeURIComponent(product.id)}`,
    document.baseURI,
  ).toString();

  let service: ProductShareService;
  let writeText: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    await TestBed.configureTestingModule({
      imports: [WhatsappButton],
    }).compileComponents();

    service = TestBed.inject(ProductShareService);
  });

  afterEach(() => {
    if (originalClipboard) {
      Object.defineProperty(navigator, 'clipboard', originalClipboard);
    } else {
      Reflect.deleteProperty(navigator, 'clipboard');
    }
  });

  it('builds a canonical public URL with the encoded product id', () => {
    expect(service.productUrl(product)).toBe(canonicalUrl);
    expect(service.productUrl(product)).not.toContain('/api/');
    expect(service.productUrl(product)).not.toContain('/admin/');
  });

  it('uses the configured number and exact English message', () => {
    const url = new URL(service.whatsappHref(product)!);

    expect(`${url.origin}${url.pathname}`).toBe('https://wa.me/905350877900');
    expect(url.searchParams.get('text')).toBe(
      `Hello Al Rayan Palace, I am interested in this product:\n\nProduct: ${product.title}\n\nProduct link: ${canonicalUrl}\n\nPlease provide me with more information. Thank you.`,
    );
  });

  it('uses the exact Arabic message after the language changes', () => {
    TestBed.inject(LanguageStore).setLanguage('ar');

    const url = new URL(service.whatsappHref(product)!);

    expect(url.searchParams.get('text')).toBe(
      `مرحباً Al Rayan Palace، أنا مهتم بهذا المنتج:\n\nاسم المنتج: ${product.title}\n\nرابط المنتج: ${canonicalUrl}\n\nأرجو تزويدي بمزيد من المعلومات. شكراً لكم.`,
    );
  });

  it('prefers a valid product Instagram post and falls back to the configured profile', () => {
    expect(
      service.instagramHref({ ...product, instagramUrl: 'https://www.instagram.com/p/example/' }),
    ).toBe('https://www.instagram.com/p/example/');
    expect(service.instagramHref(product)).toBe('https://www.instagram.com/alrayan_palacee/');
  });

  it('returns no Instagram destination when neither URL is valid', async () => {
    TestBed.resetTestingModule();

    await TestBed.configureTestingModule({
      providers: [
        {
          provide: STORE_INFO,
          useValue: {
            contacts: [],
            whatsapp: { primary: '+905350877900', additional: [] },
            instagramProfileUrl: '',
            address: '',
            locationEmbedUrl: '',
            locationUrl: '',
          },
        },
      ],
    }).compileComponents();

    const isolatedService = TestBed.inject(ProductShareService);

    expect(
      isolatedService.instagramHref({
        ...product,
        instagramUrl: 'https://example.com/not-instagram',
      }),
    ).toBeNull();
  });

  it('copies the canonical URL and reports success', async () => {
    await expect(service.copyProductUrl(product)).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith(canonicalUrl);
  });

  it('reports clipboard failure instead of throwing', async () => {
    writeText.mockRejectedValueOnce(new Error('permission denied'));

    await expect(service.copyProductUrl(product)).resolves.toBe(false);
  });

  it('prevents a second share from opening another window', () => {
    const first = new MouseEvent('click', { cancelable: true });
    const second = new MouseEvent('click', { cancelable: true });

    expect(service.tryBeginShare(first, product)).toBe(true);
    expect(first.defaultPrevented).toBe(false);
    expect(service.tryBeginShare(second, product)).toBe(false);
    expect(second.defaultPrevented).toBe(true);
  });
});
