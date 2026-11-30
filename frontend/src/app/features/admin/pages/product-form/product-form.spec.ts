import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, NEVER, of } from 'rxjs';
import { vi } from 'vitest';

import { mergeMediaFiles, ProductForm } from './product-form';
import { AdminProductService } from '../../services/admin-product';
import { CategoryService } from '../../../catalog/services/category';
import { LanguageStore } from '../../../../core/state/language.store';
import type { Product } from '../../../../shared/models/product';

describe('ProductForm Instagram reference', () => {
  let fixture: ComponentFixture<ProductForm>;
  let component: ProductForm;
  let routeParams: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let service: {
    getProducts: ReturnType<typeof vi.fn>;
    getProduct: ReturnType<typeof vi.fn>;
    createProduct: ReturnType<typeof vi.fn>;
    updateProduct: ReturnType<typeof vi.fn>;
    deleteProduct: ReturnType<typeof vi.fn>;
  };

  const product: Product = {
    id: 'product-1',
    title: 'Sofa',
    description: 'A sofa',
    category: 'Living Rooms',
    categoryId: 'cat-living',
    mediaUrl: 'https://example.com/sofa.jpg',
    mediaType: 'image',
    featured: false,
    instagramUrl: 'https://www.instagram.com/p/original/',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  beforeEach(async () => {
    routeParams = new BehaviorSubject(convertToParamMap({}));
    service = {
      getProducts: vi.fn(() =>
        of({
          items: [product],
          total: 1,
          page: 1,
          pages: 1,
          categories: ['Living Rooms'],
          categoryPreviews: [],
          allPreview: null,
        }),
      ),
      getProduct: vi.fn((_id: string) => of({ item: product })),
      createProduct: vi.fn((_formData: FormData) => NEVER),
      updateProduct: vi.fn((_id: string, _formData: FormData) => NEVER),
      deleteProduct: vi.fn((_id: string) => of(undefined)),
    };

    await TestBed.configureTestingModule({
      imports: [ProductForm],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: routeParams.asObservable() },
        },
        { provide: AdminProductService, useValue: service },
        {
          provide: CategoryService,
          useValue: {
            getCategories: vi.fn(() =>
              of({
                categories: [
                  {
                    id: 'cat-living',
                    name: 'Living Rooms',
                    slug: 'living-rooms',
                    iconKey: 'sofa',
                    productCount: 1,
                    children: [],
                  },
                ],
              }),
            ),
          },
        },
      ],
    }).compileComponents();
  });

  function createFixture(): void {
    fixture = TestBed.createComponent(ProductForm);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function fillValidForm(instagramUrl: string): void {
    component.form.setValue({
      title: 'Sofa',
      description: 'A comfortable sofa',
      categoryId: 'cat-living',
      featured: false,
      instagramUrl,
    });
  }

  it('includes an Instagram reference when creating a product', () => {
    createFixture();
    fillValidForm('https://www.instagram.com/p/new-reference/');
    component.selectedFiles.set([new File(['image'], 'sofa.jpg', { type: 'image/jpeg' })]);

    component.submit();

    expect(service.createProduct).toHaveBeenCalledOnce();
    const formData = service.createProduct.mock.calls[0][0] as FormData;
    expect(formData.get('instagramUrl')).toBe('https://www.instagram.com/p/new-reference/');
    expect(formData.get('categoryId')).toBe('cat-living');
  });

  it('submits all selected gallery images', () => {
    createFixture();
    fillValidForm('');
    component.selectedFiles.set([
      new File(['one'], 'sofa-1.jpg', { type: 'image/jpeg' }),
      new File(['two'], 'sofa-2.jpg', { type: 'image/jpeg' }),
      new File(['three'], 'sofa-3.jpg', { type: 'image/jpeg' }),
    ]);

    component.submit();

    const formData = service.createProduct.mock.calls[0][0] as FormData;
    expect(formData.getAll('media')).toHaveLength(3);
  });

  it('loads and updates an existing Instagram reference when editing', async () => {
    routeParams.next(convertToParamMap({ id: 'product-1' }));
    createFixture();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.form.controls.instagramUrl.value).toBe(product.instagramUrl);

    fillValidForm('https://www.instagram.com/p/updated-reference/');
    component.submit();

    expect(service.updateProduct).toHaveBeenCalledOnce();
    expect(service.updateProduct.mock.calls[0][0]).toBe('product-1');
    const formData = service.updateProduct.mock.calls[0][1] as FormData;
    expect(formData.get('instagramUrl')).toBe('https://www.instagram.com/p/updated-reference/');
  });

  it('rejects URLs outside Instagram before submitting', () => {
    createFixture();
    fillValidForm('https://example.com/not-instagram');
    component.selectedFiles.set([new File(['image'], 'sofa.jpg', { type: 'image/jpeg' })]);

    component.submit();

    expect(component.form.controls.instagramUrl.invalid).toBe(true);
    expect(service.createProduct).not.toHaveBeenCalled();
  });

  it('labels the featured checkbox الأكثر مبيعا on the add form', () => {
    createFixture();

    const checkbox = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      'input[formcontrolname="featured"]',
    );
    expect(checkbox).toBeTruthy();
    expect(checkbox?.closest('.checkbox-field')?.querySelector('span')?.textContent?.trim()).toBe(
      'Featured product',
    );
  });

  it('keeps featured saving and retrieval behavior on the edit form', async () => {
    service.getProduct = vi.fn(() => of({ item: { ...product, featured: true } }));
    routeParams.next(convertToParamMap({ id: 'product-1' }));
    createFixture();
    await fixture.whenStable();
    fixture.detectChanges();

    const checkbox = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      'input[formcontrolname="featured"]',
    );
    expect(checkbox?.closest('.checkbox-field')?.querySelector('span')?.textContent?.trim()).toBe(
      'Featured product',
    );
    expect(component.form.controls.featured.value).toBe(true);

    component.submit();

    expect(service.updateProduct).toHaveBeenCalledOnce();
    const formData = service.updateProduct.mock.calls[0][1] as FormData;
    expect(formData.get('featured')).toBe('true');
  });

  it('localizes the featured checkbox label and all form copy to Arabic', () => {
    createFixture();

    TestBed.inject(LanguageStore).setLanguage('ar');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.checkbox-field span')?.textContent?.trim()).toBe('الأكثر مبيعا');
    expect(el.textContent).toContain('إضافة منتج');
    expect(el.textContent).not.toContain('Add Product');
    expect(el.querySelector('label[for="title"]')?.textContent?.trim()).toBe('العنوان');
    expect(el.querySelector('.product-form-page')?.getAttribute('dir')).toBe('rtl');
  });

  it('still saves featured=false when the featured checkbox is unchecked', () => {
    createFixture();
    fillValidForm('');
    component.selectedFiles.set([new File(['image'], 'sofa.jpg', { type: 'image/jpeg' })]);

    component.submit();

    const formData = service.createProduct.mock.calls[0][0] as FormData;
    expect(formData.get('featured')).toBe('false');
  });
});

describe('product media selection', () => {
  it('accumulates newly selected images and ignores duplicate selections', () => {
    const first = new File(['first'], 'first.jpg', { type: 'image/jpeg', lastModified: 1 });
    const second = new File(['second'], 'second.jpg', { type: 'image/jpeg', lastModified: 2 });
    const third = new File(['third'], 'third.jpg', { type: 'image/jpeg', lastModified: 3 });

    const afterSecondSelection = mergeMediaFiles([first], [second]);
    const afterThirdSelection = mergeMediaFiles(afterSecondSelection, [third, first]);

    expect(afterSecondSelection).toHaveLength(2);
    expect(afterThirdSelection).toEqual([first, second, third]);
  });
});
