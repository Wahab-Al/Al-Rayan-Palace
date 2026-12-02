import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { Home } from './home';
import { ProductService } from '../../services/product';
import { CategoryService } from '../../services/category';
import { LanguageStore } from '../../../../core/state/language.store';
import { STORE_INFO } from '../../../../core/config/store-info';
import type { ProductListResponse } from '../../../../shared/models/product-list-response';
import type { CategoryTreeNode } from '../../../../shared/models/category';

describe('Home', () => {
  let fixture: ComponentFixture<Home>;
  let component: Home;
  let getProducts: ReturnType<typeof vi.fn>;
  let getCategories: ReturnType<typeof vi.fn>;

  const featuredProduct = {
    id: 'p1',
    title: 'Featured Sofa',
    description: 'desc',
    category: 'Sofas',
    categoryId: 'cat-sofa',
    categoryName: 'كراسي',
    mediaUrl: 'https://assets.test/sofa.jpg',
    mediaType: 'image' as const,
    images: ['https://assets.test/sofa.jpg'],
    featured: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  const featuredResponse: ProductListResponse = {
    items: [featuredProduct],
    total: 1,
    page: 1,
    pages: 1,
    categories: [],
    categoryPreviews: [],
    allPreview: null,
  };

  const categories: CategoryTreeNode[] = [
    {
      id: 'cat-chairs',
      name: 'كراسي',
      slug: 'كراسي',
      iconKey: 'chair',
      image: { url: 'https://assets.test/chairs.jpg' },
      productCount: 3,
      children: [
        {
          id: 'cat-classic',
          name: 'كنب كلاسيكي',
          slug: 'كنب-كلاسيكي',
          iconKey: 'sofa',
          productCount: 1,
          children: [],
        },
      ],
    },
    {
      id: 'cat-tables',
      name: 'طاولات طعام',
      slug: 'طاولات-طعام',
      iconKey: 'table',
      productCount: 2,
      children: [],
    },
  ];

  beforeEach(async () => {
    window.localStorage.removeItem('alrayan-language');
    getProducts = vi.fn(
      (page = 1, limit = 10, category = 'all', featured: boolean | 'all' = 'all') => {
        if (featured === true) {
          return of(featuredResponse);
        }
        return of({
          items: [],
          total: 0,
          page,
          pages: 1,
          categories: [],
          categoryPreviews: [],
          allPreview: null,
        } satisfies ProductListResponse);
      },
    );
    getCategories = vi.fn(() => of({ categories }));

    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [
        provideRouter([]),
        { provide: ProductService, useValue: { getProducts } },
        { provide: CategoryService, useValue: { getCategories } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders hero, featured before category gallery, and preserves featured products', () => {
    expect(component).toBeTruthy();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('app-hero')).toBeTruthy();
    expect(getProducts).toHaveBeenCalledWith(1, 4, 'all', true);
    expect(el.textContent).toContain('Featured Sofa');

    const featured = el.querySelector('.featured-section');
    const gallery = el.querySelector('app-category-gallery');
    const contactSection = el.querySelector('.contact-location-section');
    expect(featured).toBeTruthy();
    expect(gallery).toBeTruthy();
    expect(contactSection).toBeTruthy();
    expect(
      featured!.compareDocumentPosition(gallery!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      gallery!.compareDocumentPosition(contactSection!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('renders category gallery from backend data with names and actions', () => {
    const el = fixture.nativeElement as HTMLElement;

    expect(getCategories).toHaveBeenCalled();
    expect(el.textContent).toContain('Chairs');
    expect(el.textContent).toContain('Dining tables');
    expect(el.textContent).toContain('Explore category');
    expect(el.querySelectorAll('a.category-card').length).toBeGreaterThan(0);
  });

  it('localizes the featured heading and badge in each language', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.featured-section h2')?.textContent?.trim()).toBe('Featured Products');
    expect(el.querySelector('.featured-badge')?.textContent?.trim()).toBe('Featured');

    TestBed.inject(LanguageStore).setLanguage('ar');
    fixture.detectChanges();

    expect(el.querySelector('.featured-section h2')?.textContent?.trim()).toBe('الأكثر مبيعا');
    expect(el.querySelector('.featured-badge')?.textContent?.trim()).toBe('الأكثر مبيعا');
    expect(el.querySelector('.featured-section h2')?.getAttribute('dir')).toBe('rtl');
  });

  it('renders three contact entries and the exact working hours in both languages', () => {
    const el = fixture.nativeElement as HTMLElement;
    const contactSection = el.querySelector('.contact-location-section') as HTMLElement;

    expect(contactSection.querySelectorAll('.contact-entry').length).toBe(3);
    expect(contactSection.querySelectorAll('a.contact-phone').length).toBe(3);
    expect(contactSection.querySelectorAll('.contact-phone.is-placeholder').length).toBe(0);

    const expectedContacts = [
      ['عادل صالح', '+974 30666301', 'https://wa.me/97430666301'],
      ['عامر صالح', '+974 30580001', 'https://wa.me/97430580001'],
      ['أدهم صالح', '+974 66575789', 'https://wa.me/97466575789'],
    ] as const;

    for (const [name, displayNumber, href] of expectedContacts) {
      const link = contactSection.querySelector<HTMLAnchorElement>(
        `a.contact-phone[href="${href}"]`,
      );

      expect(link).toBeTruthy();
      expect(link?.textContent?.trim()).toBe(displayNumber);
      expect(link?.getAttribute('target')).toBe('_blank');
      expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
      expect(contactSection.textContent).toContain(name);
    }

    expect(contactSection.textContent).toContain('Get in Touch');
    expect(contactSection.textContent).toContain('Contact Information');
    expect(contactSection.textContent).toContain('Business Service');
    expect(contactSection.textContent).toContain('Saturday to Thursday');
    expect(contactSection.textContent).toContain('08:00 AM – 07:00 PM');
    expect(contactSection.textContent).toContain('Friday');
    expect(contactSection.textContent).toContain('Closed');
    expect(contactSection.querySelectorAll('.hours-group').length).toBe(1);
    expect(contactSection.querySelectorAll('.hours-row').length).toBe(2);

    expect(contactSection.textContent).not.toContain('Customer Support');
    expect(contactSection.textContent).not.toContain('Monday to Friday');
    expect(contactSection.textContent).not.toContain('8:00 AM – 6:00 PM');
    expect(contactSection.textContent).not.toContain('10:00 AM – 4:00 PM');

    TestBed.inject(LanguageStore).setLanguage('ar');
    fixture.detectChanges();

    expect(contactSection.textContent).toContain('تواصل معنا');
    expect(contactSection.textContent).toContain('معلومات التواصل');
    expect(contactSection.textContent).toContain('خدمة الأعمال');
    expect(contactSection.textContent).toContain('السبت إلى الخميس');
    expect(contactSection.textContent).toContain('من ٨:٠٠ صباحاً إلى ٧:٠٠ مساءً');
    expect(contactSection.textContent).toContain('الجمعة');
    expect(contactSection.textContent).toContain('مغلق');
    expect(contactSection.textContent).not.toContain('خدمة العملاء');
    expect(contactSection.textContent).not.toContain('من الاثنين إلى الجمعة');
    expect(contactSection.textContent).not.toContain('من ١٠:٠٠ صباحاً إلى ٤:٠٠ مساءً');
    expect(contactSection.textContent).toContain('موقعنا');
    expect(contactSection.querySelector('.panel-content')?.getAttribute('dir')).toBe('rtl');
  });

  it('places a WhatsApp icon link beside each contact number with a localized accessible label', () => {
    const el = fixture.nativeElement as HTMLElement;
    const contactSection = el.querySelector('.contact-location-section') as HTMLElement;

    const expectedContacts = [
      ['عادل صالح', '+974 30666301', 'https://wa.me/97430666301'],
      ['عامر صالح', '+974 30580001', 'https://wa.me/97430580001'],
      ['أدهم صالح', '+974 66575789', 'https://wa.me/97466575789'],
    ] as const;

    expect(contactSection.querySelectorAll('a.contact-whatsapp').length).toBe(3);

    for (const [name, displayNumber, href] of expectedContacts) {
      const entry = Array.from(contactSection.querySelectorAll<HTMLElement>('.contact-entry')).find(
        (item) => item.textContent?.includes(name),
      );

      expect(entry).toBeTruthy();

      const group = entry!.querySelector<HTMLElement>('.contact-phone-group');
      const phone = group?.querySelector<HTMLAnchorElement>('a.contact-phone');
      const icon = group?.querySelector<HTMLAnchorElement>('a.contact-whatsapp');

      expect(group).toBeTruthy();
      expect(phone?.textContent?.trim()).toBe(displayNumber);
      expect(phone?.getAttribute('href')).toBe(href);
      expect(phone?.getAttribute('target')).toBe('_blank');
      expect(phone?.getAttribute('rel')).toBe('noopener noreferrer');
      expect(phone?.nextElementSibling).toBe(icon);
      expect(icon?.getAttribute('href')).toBe(href);
      expect(icon?.getAttribute('target')).toBe('_blank');
      expect(icon?.getAttribute('rel')).toBe('noopener noreferrer');
      expect(icon?.getAttribute('aria-label')).toBe(`Contact ${name} on WhatsApp`);
      expect(icon?.querySelector('svg.whatsapp-icon')).toBeTruthy();
    }

    TestBed.inject(LanguageStore).setLanguage('ar');
    fixture.detectChanges();

    const arabicIcon = contactSection.querySelector<HTMLAnchorElement>(
      'a.contact-whatsapp[href="https://wa.me/97430666301"]',
    );

    expect(arabicIcon?.getAttribute('aria-label')).toBe('تواصل مع عادل صالح عبر واتساب');
    expect(contactSection.querySelector('.panel-content')?.getAttribute('dir')).toBe('rtl');
  });

  it('renders the exact configured address, map, and original Google Maps link', () => {
    const el = fixture.nativeElement as HTMLElement;
    const contactSection = el.querySelector('.contact-location-section') as HTMLElement;
    const iframe = contactSection.querySelector('iframe');
    const mapLink = contactSection.querySelector<HTMLAnchorElement>('a.map-link');
    const address = contactSection.querySelector<HTMLElement>('.store-address');

    expect(address?.textContent?.trim()).toBe('Doha, Qatar');
    expect(address?.textContent).not.toContain('5CMJ');
    expect(address?.getAttribute('dir')).toBe('ltr');
    expect(iframe?.getAttribute('src')).toBe(
      'https://www.google.com/maps?q=25.1848889,51.4303333&output=embed',
    );
    expect(iframe?.getAttribute('title')).toBe('Store location map');
    expect(mapLink?.getAttribute('href')).toBe('https://maps.app.goo.gl/vixKMw6ypZJYLMiY8?g_st=ig');
    expect(mapLink?.getAttribute('target')).toBe('_blank');
    expect(mapLink?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(mapLink?.textContent).toContain('Open in Google Maps');
    expect(contactSection.querySelector('.map-placeholder')).toBeNull();
  });

  it('does not render Our Products or Shop by Category on the homepage', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text).not.toContain('Our Products');
    expect(text).not.toContain('Shop by Category');
    expect((fixture.nativeElement as HTMLElement).querySelector('.products-section')).toBeNull();
  });

  async function configureWithMapUrl(locationEmbedUrl: string): Promise<HTMLElement> {
    TestBed.resetTestingModule();

    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [
        provideRouter([]),
        { provide: ProductService, useValue: { getProducts } },
        { provide: CategoryService, useValue: { getCategories } },
        {
          provide: STORE_INFO,
          useValue: {
            contacts: [],
            whatsapp: { primary: '+905350877900', additional: [] },
            address: 'Doha, Qatar',
            locationEmbedUrl,
            locationUrl: 'https://maps.app.goo.gl/vixKMw6ypZJYLMiY8?g_st=ig',
          },
        },
      ],
    }).compileComponents();

    const mapFixture = TestBed.createComponent(Home);
    mapFixture.detectChanges();
    return mapFixture.nativeElement as HTMLElement;
  }

  it('localizes the accessible map title and external link in Arabic', async () => {
    const el = await configureWithMapUrl(
      'https://www.google.com/maps?q=25.1848889,51.4303333&output=embed',
    );

    TestBed.inject(LanguageStore).setLanguage('ar');
    const mapFixture = TestBed.createComponent(Home);
    mapFixture.detectChanges();
    const localizedEl = mapFixture.nativeElement as HTMLElement;

    expect(localizedEl.querySelector('.map-frame iframe')?.getAttribute('title')).toBe(
      'خريطة موقع المتجر',
    );
    expect(localizedEl.querySelector('a.map-link')?.textContent).toContain('افتح في خرائط جوجل');
    expect(el.querySelector('.map-placeholder')).toBeNull();
  });

  it('rejects an unrelated map URL and keeps the placeholder visible', async () => {
    const el = await configureWithMapUrl('https://example.com/maps?output=embed');

    expect(el.querySelector('iframe')).toBeNull();
    expect(el.querySelector('.map-placeholder')?.textContent).toContain(
      'Add the verified Google Maps embed URL',
    );
  });
});
