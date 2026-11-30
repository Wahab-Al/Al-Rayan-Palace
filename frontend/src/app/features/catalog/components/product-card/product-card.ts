import { Component, inject, input } from '@angular/core';

import { RouterLink } from '@angular/router';

import { LanguageStore } from '../../../../core/state/language.store';
import { localizedCategoryName } from '../../../../core/i18n/category-taxonomy';
import type { Product } from '../../../../shared/models/product';

@Component({
  selector: 'app-product-card',
  imports: [RouterLink],
  templateUrl: './product-card.html',
  styleUrl: './product-card.scss',
})
export class ProductCard {
  readonly product = input.required<Product>();

  private readonly languageStore = inject(LanguageStore);

  readonly t = this.languageStore.t;
  readonly language = this.languageStore.language;

  readonly categoryName = (name: string): string => localizedCategoryName(name, this.language());
}
