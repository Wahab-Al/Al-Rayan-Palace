import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Pagination } from '../../../catalog/components/pagination/pagination';
import { AdminUnassignedStore } from '../../state/admin-unassigned.store';
import { LanguageStore } from '../../../../core/state/language.store';
import { localizedCategoryName } from '../../../../core/i18n/category-taxonomy';
import { translate, type LocalizedMessage } from '../../../../core/i18n/translations';

@Component({
  selector: 'app-admin-unassigned-products',
  imports: [RouterLink, Pagination],
  providers: [AdminUnassignedStore],
  templateUrl: './unassigned-products.html',
  styleUrl: './unassigned-products.scss',
})
export class UnassignedProducts {
  private readonly store = inject(AdminUnassignedStore);
  private readonly languageStore = inject(LanguageStore);

  readonly t = this.languageStore.t;
  readonly language = this.languageStore.language;

  readonly categoryName = (name: string): string => localizedCategoryName(name, this.language());

  readonly message = (value: LocalizedMessage | null): string => {
    if (!value) return '';
    const params = value.params ? { ...value.params } : undefined;
    if (params && typeof params['category'] === 'string') {
      params['category'] = this.categoryName(params['category']);
    }
    return translate(this.language(), value.key, params);
  };

  readonly products = this.store.products;
  readonly categories = this.store.categories;
  readonly selectedIds = this.store.selectedIds;
  readonly selectedCount = this.store.selectedCount;
  readonly allOnPageSelected = this.store.allOnPageSelected;
  readonly searchQuery = this.store.searchQuery;
  readonly currentPage = this.store.currentPage;
  readonly totalPages = this.store.totalPages;
  readonly total = this.store.total;
  readonly loading = this.store.isLoading;
  readonly saving = this.store.isSaving;
  readonly error = this.store.error;
  readonly notice = this.store.notice;

  readonly targetCategoryId = signal('');

  readonly categoryGroups = computed(() => {
    const all = this.categories();

    return all
      .filter((category) => category.parentId === null && !category.archived)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'ar'))
      .map((main) => ({
        main,
        children: all
          .filter((category) => category.parentId === main.id && !category.archived)
          .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'ar')),
      }));
  });

  constructor() {
    this.store.loadCategories();
    this.store.load();
  }

  setSearchFromEvent(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.store.setSearchQuery(event.target.value);
    }
  }

  applySearch(event: Event): void {
    event.preventDefault();
    this.store.applySearch();
  }

  setTargetCategory(event: Event): void {
    if (event.target instanceof HTMLSelectElement) {
      this.targetCategoryId.set(event.target.value);
    }
  }

  useSuggestion(categoryId: string): void {
    this.targetCategoryId.set(categoryId);
  }

  assign(): void {
    this.store.assign({ categoryId: this.targetCategoryId() });
  }

  toggleSelection(productId: string): void {
    this.store.toggleSelection(productId);
  }

  selectAllOnPage(): void {
    this.store.selectAllOnPage();
  }

  changePage(page: number): void {
    this.store.setPage(page);
  }
}
