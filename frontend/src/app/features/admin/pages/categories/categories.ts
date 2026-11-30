import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AdminCategoriesStore } from '../../state/admin-categories.store';
import { LanguageStore } from '../../../../core/state/language.store';
import { localized, type LocalizedMessage } from '../../../../core/i18n/translations';
import { localizedCategoryName } from '../../../../core/i18n/category-taxonomy';
import type { AdminCategory, CategoryAliasConflict } from '../../../../shared/models/category';

@Component({
  selector: 'app-admin-categories',
  imports: [ReactiveFormsModule, RouterLink],
  providers: [AdminCategoriesStore],
  templateUrl: './categories.html',
  styleUrl: './categories.scss',
})
export class Categories {
  private readonly fb = inject(FormBuilder);
  private readonly store = inject(AdminCategoriesStore);
  private readonly languageStore = inject(LanguageStore);

  readonly t = this.languageStore.t;
  readonly language = this.languageStore.language;

  readonly categoryName = (name: string): string => localizedCategoryName(name, this.language());

  readonly categories = this.store.categories;
  readonly conflicts = this.store.conflicts;
  readonly loading = this.store.isLoading;
  readonly saving = this.store.isSaving;
  readonly error = this.store.error;
  readonly notice = this.store.notice;

  readonly editing = signal<AdminCategory | null>(null);
  readonly editName = signal('');
  readonly editIconKey = signal('');
  readonly editLegacy = signal('');
  readonly editError = signal<LocalizedMessage | null>(null);
  readonly imageUploadingId = signal<string | null>(null);

  readonly createForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    parentId: [''],
    iconKey: ['default-category', Validators.maxLength(60)],
  });

  readonly mainCategories = computed(() =>
    this.categories()
      .filter((category) => category.parentId === null)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'ar')),
  );

  readonly orderedCategories = computed(() => {
    const all = this.categories();
    const result: AdminCategory[] = [];

    for (const main of this.mainCategories()) {
      result.push(main);

      const children = all
        .filter((category) => category.parentId === main.id)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'ar'));

      result.push(...children);
    }

    return result;
  });

  constructor() {
    this.store.load();
  }

  createCategory(): void {
    if (this.createForm.invalid) {
      this.createForm.markAllAsTouched();
      return;
    }

    const value = this.createForm.getRawValue();

    this.store.createCategory({
      name: value.name.trim(),
      parentId: value.parentId || null,
      iconKey: value.iconKey.trim() || 'default-category',
    });

    this.createForm.reset({
      name: '',
      parentId: '',
      iconKey: 'default-category',
    });
  }

  startEdit(category: AdminCategory): void {
    this.store.clearNotice();
    this.editing.set(category);
    this.editName.set(category.name);
    this.editIconKey.set(category.iconKey);
    this.editLegacy.set(category.legacyCategoryValues.join(', '));
    this.editError.set(null);
  }

  cancelEdit(): void {
    this.editing.set(null);
    this.editError.set(null);
  }

  saveEdit(): void {
    const category = this.editing();
    if (!category) {
      return;
    }

    const name = this.editName().trim();
    const iconKey = this.editIconKey().trim();

    if (!name) {
      this.editError.set(localized('categories.nameRequired'));
      return;
    }

    if (name.length > 80) {
      this.editError.set(localized('categories.nameTooLong'));
      return;
    }

    if (!iconKey) {
      this.editError.set(localized('categories.iconRequired'));
      return;
    }

    if (iconKey.length > 60) {
      this.editError.set(localized('categories.iconTooLong'));
      return;
    }

    const legacyCategoryValues = this.editLegacy()
      .split(/[,\n]/)
      .map((value) => value.trim())
      .filter(Boolean);

    this.editError.set(null);
    this.store.updateCategory(
      category.id,
      {
        name,
        iconKey,
        legacyCategoryValues,
      },
      () => this.cancelEdit(),
    );
  }

  setEditNameFromEvent(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.editName.set(event.target.value);
    }
  }

  setEditIconFromEvent(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.editIconKey.set(event.target.value);
    }
  }

  setEditLegacyFromEvent(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.editLegacy.set(event.target.value);
    }
  }

  toggleStatus(category: AdminCategory): void {
    this.store.setStatus(category.id, !category.isActive);
  }

  archive(category: AdminCategory): void {
    this.store.archiveCategory(category.id);
  }

  restore(category: AdminCategory): void {
    this.store.restoreCategory(category.id);
  }

  deleteCategory(category: AdminCategory): void {
    if (category.productCount > 0 || this.hasChildren(category)) {
      return;
    }

    const confirmed =
      typeof window === 'undefined' ||
      window.confirm(
        this.t('categories.confirmDelete', { name: this.categoryName(category.name) }),
      );

    if (confirmed) {
      this.store.deleteCategory(category.id);
    }
  }

  move(category: AdminCategory, direction: -1 | 1): void {
    const siblings = this.categories()
      .filter((candidate) => candidate.parentId === category.parentId)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'ar'));

    const index = siblings.findIndex((candidate) => candidate.id === category.id);
    const target = index + direction;

    if (index < 0 || target < 0 || target >= siblings.length) {
      return;
    }

    const reordered = [...siblings];
    const [moved] = reordered.splice(index, 1);

    if (!moved) {
      return;
    }

    reordered.splice(target, 0, moved);
    const order = reordered.map((candidate) => candidate.id);

    this.store.reorderCategories(order[0] ?? category.id, order);
  }

  onImageSelected(category: AdminCategory, event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) {
      return;
    }

    const input = event.target;
    const file = input.files?.[0];

    if (!file) {
      return;
    }

    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      input.value = '';
      return;
    }

    this.imageUploadingId.set(category.id);
    this.store.uploadImage(category.id, file);
    input.value = '';
    this.imageUploadingId.set(null);
  }

  removeImage(category: AdminCategory): void {
    this.store.removeImage(category.id);
  }

  resolveConflict(conflict: CategoryAliasConflict, categoryId: string): void {
    this.store.resolveConflict(conflict.id, categoryId);
  }

  dismissConflict(conflict: CategoryAliasConflict): void {
    this.store.dismissConflict(conflict.id);
  }

  parentName(category: AdminCategory): string {
    const fallback = this.t('categories.parentFallback');
    if (!category.parentId) {
      return fallback;
    }

    const name = this.categories().find((candidate) => candidate.id === category.parentId)?.name;
    return name ? this.categoryName(name) : fallback;
  }

  hasChildren(category: AdminCategory): boolean {
    return this.categories().some((candidate) => candidate.parentId === category.id);
  }

  isFirst(category: AdminCategory): boolean {
    return this.siblings(category)[0]?.id === category.id;
  }

  isLast(category: AdminCategory): boolean {
    const siblings = this.siblings(category);
    return siblings[siblings.length - 1]?.id === category.id;
  }

  private siblings(category: AdminCategory): AdminCategory[] {
    return this.categories()
      .filter((candidate) => candidate.parentId === category.parentId)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'ar'));
  }
}
