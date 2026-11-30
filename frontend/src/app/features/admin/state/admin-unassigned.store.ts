import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { EMPTY, catchError, exhaustMap, finalize, forkJoin, pipe, switchMap, tap } from 'rxjs';

import { apiErrorMessage } from '../../../core/errors/api-error-message';
import { localized, type LocalizedMessage } from '../../../core/i18n/translations';
import { AdminProductService } from '../services/admin-product';
import { AdminCategoryService } from '../services/admin-category';
import type { AdminCategory, UnassignedProduct } from '../../../shared/models/category';

interface AdminUnassignedState {
  products: UnassignedProduct[];
  categories: AdminCategory[];
  selectedIds: string[];
  searchQuery: string;
  currentPage: number;
  totalPages: number;
  total: number;
  isLoading: boolean;
  isSaving: boolean;
  error: LocalizedMessage | null;
  notice: LocalizedMessage | null;
}

const initialState: AdminUnassignedState = {
  products: [],
  categories: [],
  selectedIds: [],
  searchQuery: '',
  currentPage: 1,
  totalPages: 1,
  total: 0,
  isLoading: false,
  isSaving: false,
  error: null,
  notice: null,
};

export const AdminUnassignedStore = signalStore(
  withState(initialState),
  withComputed(({ selectedIds, products }) => ({
    selectedCount: computed(() => selectedIds().length),
    allOnPageSelected: computed(
      () =>
        products().length > 0 && products().every((product) => selectedIds().includes(product.id)),
    ),
  })),
  withMethods(
    (
      store,
      productService = inject(AdminProductService),
      categoryService = inject(AdminCategoryService),
    ) => {
      const load = rxMethod<void>(
        pipe(
          switchMap(() => {
            patchState(store, { isLoading: true, error: null });

            return productService
              .getUnassignedProducts(store.currentPage(), 20, store.searchQuery())
              .pipe(
                tap((response) =>
                  patchState(store, {
                    products: response.items,
                    totalPages: response.pages,
                    total: response.total,
                    selectedIds: [],
                  }),
                ),
                catchError((error: unknown) => {
                  patchState(store, {
                    error: apiErrorMessage(error, 'adminError.loadUnassigned'),
                  });
                  return EMPTY;
                }),
                finalize(() => patchState(store, { isLoading: false })),
              );
          }),
        ),
      );

      const loadCategories = rxMethod<void>(
        pipe(
          switchMap(() =>
            forkJoin({
              categories: categoryService.getCategories(),
            }).pipe(
              tap(({ categories }) => patchState(store, { categories: categories.categories })),
              catchError((error: unknown) => {
                patchState(store, {
                  error: apiErrorMessage(error, 'adminError.loadCategoryOptions'),
                });
                return EMPTY;
              }),
            ),
          ),
        ),
      );

      const assign = rxMethod<{ categoryId: string }>(
        pipe(
          exhaustMap(({ categoryId }) => {
            if (!categoryId || store.selectedIds().length === 0) {
              return EMPTY;
            }

            patchState(store, { isSaving: true, error: null, notice: null });

            return productService.bulkAssignCategory(store.selectedIds(), categoryId).pipe(
              tap((result) => {
                patchState(store, {
                  notice: localized('unassigned.assignedNotice', {
                    assigned: result.assigned,
                    category: result.category.name,
                    skipped: result.skipped,
                  }),
                });
                load();
              }),
              catchError((error: unknown) => {
                patchState(store, {
                  error: apiErrorMessage(error, 'adminError.assignCategory'),
                });
                return EMPTY;
              }),
              finalize(() => patchState(store, { isSaving: false })),
            );
          }),
        ),
      );

      return {
        load,
        loadCategories,
        assign,
        toggleSelection(productId: string): void {
          const selected = store.selectedIds();
          patchState(store, {
            selectedIds: selected.includes(productId)
              ? selected.filter((id) => id !== productId)
              : [...selected, productId],
          });
        },
        selectAllOnPage(): void {
          const allSelected = store
            .products()
            .every((product) => store.selectedIds().includes(product.id));

          patchState(store, {
            selectedIds: allSelected ? [] : store.products().map((product) => product.id),
          });
        },
        clearSelection(): void {
          patchState(store, { selectedIds: [] });
        },
        setSearchQuery(value: string): void {
          patchState(store, { searchQuery: value });
        },
        applySearch(): void {
          patchState(store, { currentPage: 1 });
          load();
        },
        setPage(page: number): void {
          if (page < 1 || page > store.totalPages() || page === store.currentPage()) {
            return;
          }

          patchState(store, { currentPage: page });
          load();
        },
        clearNotice(): void {
          patchState(store, { notice: null, error: null });
        },
      };
    },
  ),
);
