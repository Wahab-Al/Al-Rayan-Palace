import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { Categories } from './categories';
import { AdminCategoryService } from '../../services/admin-category';
import type { AdminCategory } from '../../../../shared/models/category';

const baseCategory: AdminCategory = {
  id: 'cat-1',
  name: 'كراسي',
  slug: 'كراسي',
  parentId: null,
  sortOrder: 0,
  isActive: true,
  archived: false,
  iconKey: 'chair',
  legacyCategoryValues: ['كراسي قديمة'],
  lifecycleVersion: 1,
  productCount: 2,
};

describe('Admin Categories page', () => {
  let service: {
    getCategories: ReturnType<typeof vi.fn>;
    getConflicts: ReturnType<typeof vi.fn>;
    updateCategory: ReturnType<typeof vi.fn>;
    createCategory: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    service = {
      getCategories: vi.fn(() => of({ categories: [baseCategory] })),
      getConflicts: vi.fn(() => of({ conflicts: [] })),
      updateCategory: vi.fn(() =>
        of({
          category: {
            ...baseCategory,
            name: 'كراسي حديثة',
            iconKey: 'sofa',
            legacyCategoryValues: ['كراسي قديمة', 'كراسي'],
          },
        }),
      ),
      createCategory: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [Categories],
      providers: [provideRouter([]), { provide: AdminCategoryService, useValue: service }],
    }).compileComponents();
  });

  it('opens edit interface with prefilled selected category values', async () => {
    const fixture = TestBed.createComponent(Categories);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const editBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Edit'),
    );
    expect(editBtn).toBeTruthy();
    editBtn!.click();
    fixture.detectChanges();

    expect(el.textContent).toContain('Edit Chairs');
    const inputs = Array.from(el.querySelectorAll('.edit-card input')) as HTMLInputElement[];
    expect(inputs[0].value).toBe('كراسي');
    expect(inputs[1].value).toBe('chair');
    expect(inputs[2].value).toContain('كراسي قديمة');
  });

  it('sends correct PATCH payload for name and icon, keeps slug unchanged in UI, refreshes and shows success', async () => {
    const fixture = TestBed.createComponent(Categories);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.startEdit(baseCategory);
    fixture.detectChanges();

    comp.editName.set('كراسي حديثة');
    comp.editIconKey.set('sofa');
    comp.editLegacy.set('كراسي قديمة, كراسي');
    comp.saveEdit();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(service.updateCategory).toHaveBeenCalledWith('cat-1', {
      name: 'كراسي حديثة',
      iconKey: 'sofa',
      legacyCategoryValues: ['كراسي قديمة', 'كراسي'],
    });

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Category updated.');
    expect(el.querySelector('.edit-card')).toBeNull(); // closes on success
    expect(service.getCategories).toHaveBeenCalledTimes(2); // initial load + refresh after save
    expect(el.textContent).toContain('Chairs'); // localized display name in refreshed row
  });

  it('displays validation errors and does not send PATCH', async () => {
    const fixture = TestBed.createComponent(Categories);
    fixture.detectChanges();
    await fixture.whenStable();

    const comp = fixture.componentInstance;
    comp.startEdit(baseCategory);
    comp.editName.set('');
    comp.saveEdit();
    fixture.detectChanges();

    expect(service.updateCategory).not.toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Category name is required',
    );

    comp.editName.set('ok');
    comp.editIconKey.set('');
    comp.saveEdit();
    fixture.detectChanges();
    expect(service.updateCategory).not.toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Icon key is required');
  });

  it('shows backend error and does not falsely show success on failed request', async () => {
    service.updateCategory.mockReturnValueOnce(
      throwError(() => ({ status: 409, error: { message: 'Alias conflict detected' } })),
    );

    const fixture = TestBed.createComponent(Categories);
    fixture.detectChanges();
    await fixture.whenStable();

    const comp = fixture.componentInstance;
    comp.startEdit(baseCategory);
    comp.editName.set('New name');
    comp.saveEdit();
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('The category action failed.');
    expect(el.textContent).not.toContain('Category updated.');
    expect(el.querySelector('.edit-card')).toBeTruthy(); // stays open on failure
  });

  it('clears legacy aliases when field is emptied and sends empty array', async () => {
    service.updateCategory.mockReturnValueOnce(
      of({ category: { ...baseCategory, legacyCategoryValues: [] } }),
    );
    service.getCategories.mockReturnValueOnce(of({ categories: [baseCategory] })); // initial
    service.getCategories.mockReturnValueOnce(
      of({ categories: [{ ...baseCategory, legacyCategoryValues: [] }] }),
    );

    const fixture = TestBed.createComponent(Categories);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.startEdit(baseCategory);
    comp.editLegacy.set('   ');
    comp.saveEdit();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(service.updateCategory).toHaveBeenCalledWith('cat-1', {
      name: 'كراسي',
      iconKey: 'chair',
      legacyCategoryValues: [],
    });
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('Aliases: كراسي قديمة');
  });

  it('replaces legacy alias and shows persisted value after reload', async () => {
    service.updateCategory.mockReturnValueOnce(
      of({ category: { ...baseCategory, legacyCategoryValues: ['بديل'] } }),
    );
    service.getCategories.mockReturnValueOnce(of({ categories: [baseCategory] }));
    service.getCategories.mockReturnValueOnce(
      of({ categories: [{ ...baseCategory, legacyCategoryValues: ['بديل'] }] }),
    );

    const fixture = TestBed.createComponent(Categories);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.startEdit(baseCategory);
    comp.editLegacy.set('بديل');
    comp.saveEdit();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(service.updateCategory).toHaveBeenCalledWith('cat-1', {
      name: 'كراسي',
      iconKey: 'chair',
      legacyCategoryValues: ['بديل'],
    });
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('بديل');
    expect(el.textContent).not.toContain('كراسي قديمة');
  });
});
