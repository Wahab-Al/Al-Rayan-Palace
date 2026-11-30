import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { CategoryPage } from './category';
import { CategoryService } from '../../services/category';
import { ProductService } from '../../services/product';
import type { CategoryDetail } from '../../../../shared/models/category';
import type { ProductListResponse } from '../../../../shared/models/product-list-response';

function makeCategory(overrides: Partial<CategoryDetail> = {}): CategoryDetail {
  return {
    id: 'cat-parent',
    name: 'كراسي',
    slug: 'كراسي',
    parentId: null,
    parent: null,
    iconKey: 'chair',
    image: { url: 'https://assets.test/chairs.jpg' },
    legacyCategoryValues: [],
    productCount: 10,
    children: [
      {
        id: 'cat-child-1',
        name: 'كنب كلاسيكي',
        slug: 'كنب-كلاسيكي',
        iconKey: 'sofa',
        image: { url: 'https://assets.test/classic.jpg' },
        productCount: 4,
        children: [],
      },
      {
        id: 'cat-child-2',
        name: 'كراسي مفردة',
        slug: 'كراسي-مفردة',
        iconKey: 'chair',
        productCount: 6,
        children: [],
      },
    ],
    ...overrides,
  };
}

describe('CategoryPage', () => {
  let getCategory: ReturnType<typeof vi.fn>;
  let getCategoryProducts: ReturnType<typeof vi.fn>;

  const emptyProducts: ProductListResponse = {
    items: [],
    total: 0,
    page: 1,
    pages: 1,
    categories: [],
    categoryPreviews: [],
    allPreview: null,
  };

  async function setup(
    params: Record<string, string>,
    query: Record<string, string> = {},
    category = makeCategory(),
  ) {
    getCategory = vi.fn(() => of({ category }));
    getCategoryProducts = vi.fn(() => of(emptyProducts));

    await TestBed.configureTestingModule({
      imports: [CategoryPage],
      providers: [
        provideRouter([
          { path: 'categories/:parentSlug/:childSlug', component: CategoryPage },
          { path: 'categories/:slug', component: CategoryPage },
        ]),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap(params)),
            queryParamMap: of(convertToParamMap(query)),
          },
        },
        { provide: CategoryService, useValue: { getCategory } },
        { provide: ProductService, useValue: { getCategoryProducts } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(CategoryPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('renders circular subcategory cards for main category with children and no product grid/empty message', async () => {
    const fixture = await setup({ slug: 'كراسي' });
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.subcategory-circles')).toBeTruthy();
    expect(el.querySelectorAll('.subcategory-circle-card').length).toBe(2);
    expect(el.querySelector('.subcategory-links')).toBeNull();
    expect(el.querySelector('.products-grid')).toBeNull();
    expect(el.textContent).not.toContain('No products in this category');
    expect(el.textContent).toContain('Classic sofas');
    expect(el.textContent).toContain('Armchairs');
  });

  it('keeps the main category title black', async () => {
    const fixture = await setup({ slug: 'كراسي' });
    const el = fixture.nativeElement as HTMLElement;
    const mainTitle = el.querySelector<HTMLElement>('.category-heading h1')!;

    expect(getComputedStyle(mainTitle).color).toBe('rgb(0, 0, 0)');
  });

  it('shows image or fallback icon and navigates to parent/child route', async () => {
    const fixture = await setup({ slug: 'كراسي' });
    const el = fixture.nativeElement as HTMLElement;
    const links = Array.from(el.querySelectorAll<HTMLAnchorElement>('a.subcategory-circle-card'));

    const classic = links.find((l) => l.textContent?.includes('Classic sofas'));
    const single = links.find((l) => l.textContent?.includes('Armchairs'));
    expect(classic?.getAttribute('href')).toBe(
      '/categories/%D9%83%D8%B1%D8%A7%D8%B3%D9%8A/%D9%83%D9%86%D8%A8-%D9%83%D9%84%D8%A7%D8%B3%D9%8A%D9%83%D9%8A',
    );
    expect(single?.getAttribute('href')).toBe(
      '/categories/%D9%83%D8%B1%D8%A7%D8%B3%D9%8A/%D9%83%D8%B1%D8%A7%D8%B3%D9%8A-%D9%85%D9%81%D8%B1%D8%AF%D8%A9',
    );
    expect(el.querySelector('img[alt="Classic sofas"]')).toBeTruthy();
    expect(el.querySelectorAll('app-category-icon').length).toBeGreaterThan(0);
  });

  it('loads child category as product listing with 12-item pagination and no sibling leakage', async () => {
    const childCategory = makeCategory({
      id: 'cat-child-1',
      name: 'كنب كلاسيكي',
      slug: 'كنب-كلاسيكي',
      parentId: 'cat-parent',
      parent: { id: 'cat-parent', name: 'كراسي', slug: 'كراسي' },
      children: [],
      productCount: 13,
    });
    const products: ProductListResponse = {
      items: [
        {
          id: 'p1',
          title: 'Classic Sofa',
          description: '',
          category: 'كنب كلاسيكي',
          categoryId: 'cat-child-1',
          mediaUrl: 'https://assets.test/p1.jpg',
          mediaType: 'image',
          images: [],
          featured: false,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      total: 13,
      page: 2,
      pages: 2,
      categories: [],
      categoryPreviews: [],
      allPreview: null,
    };

    getCategory = vi.fn(() => of({ category: childCategory }));
    getCategoryProducts = vi.fn(() => of(products));

    await TestBed.configureTestingModule({
      imports: [CategoryPage],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ parentSlug: 'كراسي', childSlug: 'كنب-كلاسيكي' })),
            queryParamMap: of(convertToParamMap({ page: '2' })),
          },
        },
        { provide: CategoryService, useValue: { getCategory } },
        { provide: ProductService, useValue: { getCategoryProducts } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(CategoryPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(getCategoryProducts).toHaveBeenCalledWith('cat-child-1', 2, 12);
    expect(el.querySelector('.subcategory-circles')).toBeNull();
    expect(el.querySelectorAll('app-product-card').length).toBe(1);
    expect(el.textContent).toContain('Classic Sofa');
  });

  it('loads main category without children directly as product listing', async () => {
    const leaf = makeCategory({
      children: [],
      id: 'cat-leaf',
      name: 'طاولات طعام',
      slug: 'طاولات-طعام',
    });
    const fixture = await setup({ slug: 'طاولات-طعام' }, {}, leaf);
    const el = fixture.nativeElement as HTMLElement;

    expect(getCategoryProducts).toHaveBeenCalledWith('cat-leaf', 1, 12);
    expect(el.querySelector('.subcategory-circles')).toBeNull();
    expect(el.querySelector('.products-grid')).toBeTruthy();
  });

  it('does not render cline logo as category banner fallback', async () => {
    const badImage = makeCategory({
      name: 'كراسي',
      image: { url: 'https://res.cloudinary.com/demo/image/upload/cline-logo.png' },
    });
    const fixture = await setup({ slug: 'كراسي' }, {}, badImage);
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.category-hero-image')).toBeNull();
    expect(el.querySelector('.category-hero-fallback')).toBeTruthy();
  });

  it('click rotates card then navigates after animation; reduced motion navigates immediately', async () => {
    vi.useFakeTimers();
    const originalMatchMedia = window.matchMedia;
    const originalAnimate = (HTMLElement.prototype as any).animate;
    const animateMock = vi.fn(() => {
      const listeners: Record<string, Function[]> = {};
      return {
        addEventListener: (name: string, cb: Function) => {
          (listeners[name] ??= []).push(cb);
        },
        finish: () => listeners['finish']?.forEach((cb) => cb()),
      };
    });
    (HTMLElement.prototype as any).animate = animateMock;
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as any;

    const fixture = await setup({ slug: 'كراسي' });
    const el = fixture.nativeElement as HTMLElement;
    const link = Array.from(
      el.querySelectorAll<HTMLAnchorElement>('a.subcategory-circle-card'),
    ).find((l) => l.textContent?.includes('Classic sofas'))!;
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true as any);

    link.click();
    fixture.detectChanges();
    expect(animateMock).toHaveBeenCalled();
    expect(navSpy).not.toHaveBeenCalled();
    (animateMock.mock.results[0].value as any).finish();
    await vi.runAllTimersAsync();
    await fixture.whenStable();
    expect(navSpy).toHaveBeenCalledWith(['/categories', 'كراسي', 'كنب-كلاسيكي']);

    navSpy.mockClear();
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as any;
    link.click();
    await vi.runAllTimersAsync();
    expect(navSpy).toHaveBeenCalledWith(['/categories', 'كراسي', 'كنب-كلاسيكي']);

    window.matchMedia = originalMatchMedia;
    (HTMLElement.prototype as any).animate = originalAnimate;
    vi.useRealTimers();
  });
});
