import { Component, inject, input, output } from '@angular/core';

import { LanguageStore } from '../../../../core/state/language.store';
import type { AllPreview, CategoryPreview } from '../../../../shared/models/product-list-response';

@Component({
  selector: 'app-category-filter',
  imports: [],
  templateUrl: './category-filter.html',
  styleUrl: './category-filter.scss',
})
export class CategoryFilter {
  readonly categories = input<CategoryPreview[]>([]);

  readonly allPreview = input<AllPreview | null>(null);

  readonly selectedCategory = input('all');

  readonly categoryChange = output<string>();

  private readonly languageStore = inject(LanguageStore);

  readonly t = this.languageStore.t;
  readonly language = this.languageStore.language;

  selectCategory(category: string): void {
    this.categoryChange.emit(category);
  }
}
