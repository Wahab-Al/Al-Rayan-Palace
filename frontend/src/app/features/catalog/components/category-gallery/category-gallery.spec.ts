import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { CategoryGallery } from './category-gallery';
import { LanguageStore } from '../../../../core/state/language.store';
import { localized } from '../../../../core/i18n/translations';
import type { CategoryTreeNode } from '../../../../shared/models/category';

const categories: CategoryTreeNode[] = [
  {
    id: 'cat-chairs',
    name: 'كراسي',
    slug: 'كراسي',
    iconKey: 'chair',
    image: { url: 'https://assets.test/chairs.jpg' },
    productCount: 8,
    children: [
      {
        id: 'cat-classic-sofa',
        name: 'كنب كلاسيكي',
        slug: 'كنب-كلاسيكي',
        iconKey: 'sofa',
        productCount: 2,
        children: [],
      },
    ],
  },
  {
    id: 'cat-tables',
    name: 'طاولات طعام',
    slug: 'طاولات-طعام',
    iconKey: 'table',
    productCount: 5,
    children: [],
  },
];

describe('CategoryGallery', () => {
  beforeEach(async () => {
    window.localStorage.removeItem('alrayan-language');
    await TestBed.configureTestingModule({
      imports: [CategoryGallery],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('renders category cards with Arabic name, action button, and image (no icon)', () => {
    const fixture = TestBed.createComponent(CategoryGallery);
    fixture.componentRef.setInput('categories', categories);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const cards = Array.from(el.querySelectorAll('a.category-card'));
    expect(cards.length).toBe(2);

    expect(el.textContent).toContain('Chairs');
    expect(el.textContent).toContain('Explore category');
    expect(el.querySelector('app-category-icon')).toBeNull();
    expect(el.querySelector('.category-icon-badge')).toBeNull();
    expect(el.querySelector('img.category-bg-image[alt="Chairs"]')?.getAttribute('src')).toBe(
      'https://assets.test/chairs.jpg',
    );
    const content = cards[0].querySelector('.category-content');
    const children = Array.from(content?.children ?? []).map((c) => c.className);
    expect(children[0]).toContain('category-name');
    expect(children[1]).toContain('category-action');
  });

  it('navigates categories with children to subcategory listing and without children to product listing', () => {
    const fixture = TestBed.createComponent(CategoryGallery);
    fixture.componentRef.setInput('categories', categories);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const links = Array.from(el.querySelectorAll<HTMLAnchorElement>('a.category-card'));
    const chairs = links.find((l) => l.textContent?.includes('Chairs'));
    const tables = links.find((l) => l.textContent?.includes('Dining tables'));

    // Both main categories route to /categories/:slug; category page handles child listing vs products.
    expect(chairs?.getAttribute('href')).toBe('/categories/%D9%83%D8%B1%D8%A7%D8%B3%D9%8A');
    expect(tables?.getAttribute('href')).toBe(
      '/categories/%D8%B7%D8%A7%D9%88%D9%84%D8%A7%D8%AA-%D8%B7%D8%B9%D8%A7%D9%85',
    );
  });

  it('supports child category navigation to that child product listing', () => {
    const childOnly: CategoryTreeNode[] = [categories[0].children[0]];
    const fixture = TestBed.createComponent(CategoryGallery);
    fixture.componentRef.setInput('categories', childOnly);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const link = el.querySelector('a.category-card') as HTMLAnchorElement;
    expect(link.textContent).toContain('Classic sofas');
    expect(link.getAttribute('href')).toBe(
      '/categories/%D9%83%D9%86%D8%A8-%D9%83%D9%84%D8%A7%D8%B3%D9%8A%D9%83%D9%8A',
    );
  });

  it('shows fallback background when image is missing (no icon)', () => {
    const noImage: CategoryTreeNode[] = [{ ...categories[1], image: undefined }];
    const fixture = TestBed.createComponent(CategoryGallery);
    fixture.componentRef.setInput('categories', noImage);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('img.category-bg-image')).toBeNull();
    expect(el.querySelector('.category-bg-fallback')).toBeTruthy();
    expect(el.querySelector('app-category-icon')).toBeNull();
  });

  it('renders loading, error, and empty states', () => {
    const fixture = TestBed.createComponent(CategoryGallery);
    fixture.componentRef.setInput('categories', []);
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Loading categories');

    fixture.componentRef.setInput('loading', false);
    fixture.componentRef.setInput('error', localized('api.unknownError'));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Something went wrong');

    fixture.componentRef.setInput('error', null);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No categories available');
  });

  it('switches static gallery copy to Arabic without changing the overall LTR layout', () => {
    const fixture = TestBed.createComponent(CategoryGallery);
    fixture.componentRef.setInput('categories', categories);
    fixture.detectChanges();

    const store = TestBed.inject(LanguageStore);
    store.setLanguage('ar');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('اكتشف مجموعاتنا');
    expect(el.textContent).toContain('استكشف التصنيف');
    expect(el.querySelector('.section-heading')?.getAttribute('dir')).toBe('rtl');
    // Local RTL is scoped to the text block; the app shell remains LTR.
    expect(document.documentElement.getAttribute('dir')).not.toBe('rtl');
  });
});
