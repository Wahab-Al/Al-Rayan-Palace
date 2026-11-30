import { inject } from '@angular/core';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { EMPTY, Observable, catchError, finalize, forkJoin, pipe, switchMap, tap } from 'rxjs';

import { apiErrorMessage } from '../../../core/errors/api-error-message';
import { localized, type LocalizedMessage } from '../../../core/i18n/translations';
import { AdminCategoryService, type CategoryWritePayload } from '../services/admin-category';
import type { AdminCategory, CategoryAliasConflict } from '../../../shared/models/category';

interface AdminCategoriesState {
  categories: AdminCategory[];
  conflicts: CategoryAliasConflict[];
  isLoading: boolean;
  isSaving: boolean;
  error: LocalizedMessage | null;
  notice: LocalizedMessage | null;
}

const initialState: AdminCategoriesState = {
  categories: [],
  conflicts: [],
  isLoading: false,
  isSaving: false,
  error: null,
  notice: null,
};

export const AdminCategoriesStore = signalStore(
  withState(initialState),
  withMethods((store, categoryService = inject(AdminCategoryService)) => {
    const load = rxMethod<void>(
      pipe(
        switchMap(() => {
          patchState(store, { isLoading: true, error: null });

          return forkJoin({
            categories: categoryService.getCategories(),
            conflicts: categoryService.getConflicts(),
          }).pipe(
            tap(({ categories, conflicts }) =>
              patchState(store, {
                categories: categories.categories,
                conflicts: conflicts.conflicts,
              }),
            ),
            catchError((error: unknown) => {
              patchState(store, {
                error: apiErrorMessage(error, 'adminError.loadCategories'),
              });
              return EMPTY;
            }),
            finalize(() => patchState(store, { isLoading: false })),
          );
        }),
      ),
    );

    function runAction<T>(
      request: Observable<T>,
      successMessage: LocalizedMessage,
      onSuccess?: () => void,
    ): void {
      patchState(store, { isSaving: true, error: null, notice: null });

      request
        .pipe(
          tap(() => {
            patchState(store, { notice: successMessage });
            onSuccess?.();
            load();
          }),
          catchError((error: unknown) => {
            patchState(store, {
              error: apiErrorMessage(error, 'adminError.categoryAction'),
            });
            return EMPTY;
          }),
          finalize(() => patchState(store, { isSaving: false })),
        )
        .subscribe();
    }

    return {
      load,
      createCategory(payload: CategoryWritePayload): void {
        runAction(categoryService.createCategory(payload), localized('notice.categoryCreated'));
      },
      updateCategory(id: string, payload: CategoryWritePayload, onSuccess?: () => void): void {
        runAction(
          categoryService.updateCategory(id, payload),
          localized('notice.categoryUpdated'),
          onSuccess,
        );
      },
      setStatus(id: string, isActive: boolean): void {
        runAction(
          categoryService.setStatus(id, isActive),
          localized(isActive ? 'notice.categoryActivated' : 'notice.categoryDeactivated'),
        );
      },
      archiveCategory(id: string): void {
        runAction(categoryService.archiveCategory(id), localized('notice.categoryArchived'));
      },
      restoreCategory(id: string): void {
        runAction(categoryService.restoreCategory(id), localized('notice.categoryRestored'));
      },
      deleteCategory(id: string): void {
        runAction(categoryService.deleteCategory(id), localized('notice.categoryDeleted'));
      },
      reorderCategories(firstId: string, order: string[]): void {
        runAction(
          categoryService.reorderCategories(firstId, order),
          localized('notice.categoryOrderSaved'),
        );
      },
      uploadImage(id: string, file: File): void {
        runAction(categoryService.uploadImage(id, file), localized('notice.categoryImageUpdated'));
      },
      removeImage(id: string): void {
        runAction(categoryService.removeImage(id), localized('notice.categoryImageRemoved'));
      },
      resolveConflict(conflictId: string, categoryId: string): void {
        runAction(
          categoryService.resolveConflict(conflictId, categoryId),
          localized('notice.aliasResolved'),
        );
      },
      dismissConflict(conflictId: string): void {
        runAction(categoryService.dismissConflict(conflictId), localized('notice.aliasDismissed'));
      },
      clearNotice(): void {
        patchState(store, { notice: null, error: null });
      },
    };
  }),
);
