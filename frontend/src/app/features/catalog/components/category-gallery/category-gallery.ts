import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { LanguageStore } from '../../../../core/state/language.store';
import type { LocalizedMessage } from '../../../../core/i18n/translations';
import { localizedCategoryName } from '../../../../core/i18n/category-taxonomy';
import type { CategoryTreeNode } from '../../../../shared/models/category';

@Component({
  selector: 'app-category-gallery',
  imports: [RouterLink],
  templateUrl: './category-gallery.html',
  styleUrl: './category-gallery.scss',
})
export class CategoryGallery {
  readonly categories = input.required<CategoryTreeNode[]>();
  readonly loading = input(false);
  readonly error = input<LocalizedMessage | null>(null);

  private readonly languageStore = inject(LanguageStore);

  readonly t = this.languageStore.t;
  readonly language = this.languageStore.language;

  readonly categoryName = (name: string): string => localizedCategoryName(name, this.language());

  categoryLink(category: CategoryTreeNode): string[] {
    return ['/categories', category.slug];
  }

  categoryImageUrl(category: CategoryTreeNode): string | null {
    const url = category.image?.url;
    return url && !/cline/i.test(url) ? url : null;
  }

  categoryAriaLabel(category: CategoryTreeNode): string {
    const name = this.categoryName(category.name);
    return category.children.length > 0
      ? this.t('categoryGallery.ariaChildren', { name })
      : this.t('categoryGallery.aria', { name });
  }
}
