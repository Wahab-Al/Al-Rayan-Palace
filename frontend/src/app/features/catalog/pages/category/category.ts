import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Meta, Title } from '@angular/platform-browser';

import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EMPTY, catchError, combineLatest, distinctUntilChanged, map, of, switchMap } from 'rxjs';

import { ProductCard } from '../../components/product-card/product-card';
import { Pagination } from '../../components/pagination/pagination';
import { CategoryIcon } from '../../components/category-gallery/category-icon';
import { CategoryService } from '../../services/category';
import { ProductService } from '../../services/product';
import { LanguageStore } from '../../../../core/state/language.store';
import { apiErrorMessage } from '../../../../core/errors/api-error-message';
import { localized, type LocalizedMessage } from '../../../../core/i18n/translations';
import { localizedCategoryName } from '../../../../core/i18n/category-taxonomy';
import type { CategoryDetail, CategoryTreeNode } from '../../../../shared/models/category';
import type { Product } from '../../../../shared/models/product';

@Component({
  selector: 'app-category-page',
  imports: [RouterLink, ProductCard, Pagination, CategoryIcon],
  templateUrl: './category.html',
  styleUrl: './category.scss',
})
export class CategoryPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly categoryService = inject(CategoryService);
  private readonly productService = inject(ProductService);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly destroyRef = inject(DestroyRef);

  private readonly languageStore = inject(LanguageStore);

  readonly t = this.languageStore.t;
  readonly language = this.languageStore.language;

  readonly categoryName = (name: string): string => localizedCategoryName(name, this.language());

  readonly category = signal<CategoryDetail | null>(null);
  readonly products = signal<Product[]>([]);
  readonly loading = signal(true);
  readonly error = signal<LocalizedMessage | null>(null);
  readonly currentPage = signal(1);
  readonly totalPages = signal(1);
  readonly animatingChildId = signal<string | null>(null);
  readonly isSubcategoryListing = computed(() => (this.category()?.children.length ?? 0) > 0);

  constructor() {
    effect(() => {
      const category = this.category();
      this.language();
      if (category) this.updateMetadata(category);
    });

    combineLatest([this.route.paramMap, this.route.queryParamMap])
      .pipe(
        map(([params, query]) => {
          const rawPage = Number.parseInt(query.get('page') ?? '1', 10);
          const childSlug = params.get('childSlug') ?? '';
          const slug = childSlug || params.get('slug') || params.get('parentSlug') || '';
          const parentSlug = params.get('parentSlug') ?? '';

          return {
            slug,
            parentSlug,
            page: Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1,
          };
        }),
        distinctUntilChanged(
          (previous, current) =>
            previous.slug === current.slug &&
            previous.parentSlug === current.parentSlug &&
            previous.page === current.page,
        ),
        switchMap(({ slug, parentSlug, page }) => {
          this.loading.set(true);
          this.error.set(null);
          this.currentPage.set(page);

          return this.categoryService.getCategory(slug).pipe(
            catchError((error: unknown) => {
              this.category.set(null);
              this.products.set([]);
              this.error.set(apiErrorMessage(error, 'category.notFound'));
              this.loading.set(false);
              return EMPTY;
            }),
            switchMap(({ category }) => {
              this.category.set(category);
              this.updateMetadata(category);

              if (category.children.length > 0) {
                this.products.set([]);
                this.totalPages.set(1);
                return of({ category, response: null });
              }

              if (parentSlug && category.parent?.slug && category.parent.slug !== parentSlug) {
                this.products.set([]);
                this.error.set(localized('category.notFound'));
                this.loading.set(false);
                return EMPTY;
              }

              return this.productService.getCategoryProducts(category.id, page, 12).pipe(
                map((response) => ({ category, response })),
                catchError((error: unknown) => {
                  this.products.set([]);
                  this.error.set(apiErrorMessage(error, 'category.loadError'));
                  this.loading.set(false);
                  return EMPTY;
                }),
              );
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ category, response }) => {
        if (response) {
          this.products.set(response.items);
          this.totalPages.set(response.pages);
          this.updateMetadata(category, response.total);
        } else {
          this.products.set([]);
          this.totalPages.set(1);
          this.updateMetadata(category, category.productCount);
        }
        this.loading.set(false);
      });
  }

  childCategoryLink(child: CategoryTreeNode): string[] {
    const current = this.category();
    if (!current) return ['/categories', child.slug];
    return ['/categories', current.slug, child.slug];
  }

  isValidCategoryImage(url: string | undefined): boolean {
    if (!url) return false;
    return !/cline/i.test(url);
  }

  categoryBannerImage(category: CategoryDetail): string | null {
    const url = category.image?.url;
    return this.isValidCategoryImage(url) ? url! : null;
  }

  childImageUrl(child: CategoryTreeNode): string | null {
    const url = child.image?.url;
    return this.isValidCategoryImage(url) ? url! : null;
  }

  openChildCategory(child: CategoryTreeNode, event: Event): void {
    event.preventDefault();
    if (this.animatingChildId()) return;

    const commands = this.childCategoryLink(child);
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      void this.router.navigate(commands);
      return;
    }

    const target = event.currentTarget as HTMLElement | null;
    const ring = target?.querySelector<HTMLElement>('.circle-ring');
    if (!ring || typeof ring.animate !== 'function') {
      void this.router.navigate(commands);
      return;
    }

    this.animatingChildId.set(child.id);
    const animation = ring.animate(
      [{ transform: 'rotate(0deg) scale(1)' }, { transform: 'rotate(360deg) scale(1.03)' }],
      { duration: 520, easing: 'cubic-bezier(0.22, 0.8, 0.2, 1)', fill: 'forwards' },
    );

    let navigated = false;
    let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
    const navigateOnce = () => {
      if (navigated) return;
      navigated = true;
      if (fallbackTimer) clearTimeout(fallbackTimer);
      this.animatingChildId.set(null);
      void this.router.navigate(commands);
    };

    animation.addEventListener('finish', navigateOnce, { once: true });
    animation.addEventListener('cancel', navigateOnce, { once: true });
    fallbackTimer = setTimeout(navigateOnce, 700);
  }

  changePage(page: number): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page },
      queryParamsHandling: 'merge',
    });
  }

  private updateMetadata(category: CategoryDetail, total = category.productCount): void {
    const name = this.categoryName(category.name);
    const pageTitle = `${name} | ${this.t('brand.name')}`;
    const description = this.t('category.metaDescription', { name, count: total }).slice(0, 160);

    this.title.setTitle(pageTitle);
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ property: 'og:title', content: pageTitle });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.meta.updateTag({ property: 'og:type', content: 'website' });

    if (category.image?.url) {
      this.meta.updateTag({ property: 'og:image', content: category.image.url });
    }
  }
}
