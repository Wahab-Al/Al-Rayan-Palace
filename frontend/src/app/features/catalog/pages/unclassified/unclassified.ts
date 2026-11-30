import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Meta, Title } from '@angular/platform-browser';

import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EMPTY, catchError, distinctUntilChanged, map, switchMap } from 'rxjs';

import { ProductCard } from '../../components/product-card/product-card';
import { Pagination } from '../../components/pagination/pagination';
import { ProductService } from '../../services/product';
import { LanguageStore } from '../../../../core/state/language.store';
import { apiErrorMessage } from '../../../../core/errors/api-error-message';
import type { LocalizedMessage } from '../../../../core/i18n/translations';
import type { UnassignedProduct } from '../../../../shared/models/category';

@Component({
  selector: 'app-unclassified-page',
  imports: [RouterLink, ProductCard, Pagination],
  templateUrl: './unclassified.html',
  styleUrl: './unclassified.scss',
})
export class UnclassifiedPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly productService = inject(ProductService);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly destroyRef = inject(DestroyRef);

  private readonly languageStore = inject(LanguageStore);

  readonly t = this.languageStore.t;
  readonly language = this.languageStore.language;

  readonly products = signal<UnassignedProduct[]>([]);
  readonly loading = signal(true);
  readonly error = signal<LocalizedMessage | null>(null);
  readonly currentPage = signal(1);
  readonly totalPages = signal(1);
  readonly total = signal(0);

  constructor() {
    effect(() => {
      this.language();
      this.title.setTitle(this.t('unclassified.metaTitle', { brand: this.t('brand.name') }));
    });
    this.meta.updateTag({
      name: 'robots',
      content: 'noindex, nofollow',
    });

    this.route.queryParamMap
      .pipe(
        map((params) => {
          const rawPage = Number.parseInt(params.get('page') ?? '1', 10);
          return Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
        }),
        distinctUntilChanged(),
        switchMap((page) => {
          this.currentPage.set(page);
          this.loading.set(true);
          this.error.set(null);

          return this.productService.getUnclassified(page, 12).pipe(
            catchError((error: unknown) => {
              this.products.set([]);
              this.error.set(apiErrorMessage(error, 'unclassified.loadError'));
              this.loading.set(false);
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((response) => {
        this.products.set(response.items);
        this.totalPages.set(response.pages);
        this.total.set(response.total);
        this.loading.set(false);
      });
  }

  changePage(page: number): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page },
      queryParamsHandling: 'merge',
    });
  }
}
