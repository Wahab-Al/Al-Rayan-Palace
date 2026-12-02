import { Component, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DomSanitizer, Meta, Title, type SafeResourceUrl } from '@angular/platform-browser';

import { Hero } from '../../components/hero/hero';
import { CategoryGallery } from '../../components/category-gallery/category-gallery';
import { ProductCard } from '../../components/product-card/product-card';

import { CatalogStore } from '../../state/catalog.store';
import { CategoryService } from '../../services/category';
import { LanguageStore } from '../../../../core/state/language.store';
import {
  STORE_INFO,
  whatsappChatUrl,
  type StoreContactConfig,
} from '../../../../core/config/store-info';
import { apiErrorMessage } from '../../../../core/errors/api-error-message';
import type { LocalizedMessage } from '../../../../core/i18n/translations';
import type { CategoryTreeNode } from '../../../../shared/models/category';

@Component({
  selector: 'app-home',
  imports: [Hero, CategoryGallery, ProductCard],
  providers: [CatalogStore],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  private readonly catalogStore = inject(CatalogStore);

  private readonly categoryService = inject(CategoryService);

  private readonly title = inject(Title);

  private readonly meta = inject(Meta);

  private readonly languageStore = inject(LanguageStore);

  private readonly storeInfo = inject(STORE_INFO);

  private readonly sanitizer = inject(DomSanitizer);

  readonly t = this.languageStore.t;
  readonly language = this.languageStore.language;

  readonly featuredProducts = this.catalogStore.featuredProducts;

  readonly contacts: readonly StoreContactConfig[] = this.storeInfo.contacts;

  readonly address = this.storeInfo.address;

  /** Chat-only WhatsApp link derived from the contact's verified display number. */
  whatsappHref(contact: StoreContactConfig): string | null {
    return whatsappChatUrl(contact.phone);
  }

  /** Accessible, localized label for the small WhatsApp icon beside a number. */
  whatsappAriaLabel(contact: StoreContactConfig): string {
    return this.t('contact.whatsappAria', { name: this.t(contact.nameKey) });
  }

  readonly mapEmbedUrl: SafeResourceUrl | null = this.buildMapEmbedUrl(
    this.storeInfo.locationEmbedUrl,
  );

  readonly mapLinkUrl: string | null = this.buildMapLinkUrl(this.storeInfo.locationUrl);

  readonly categories = signal<CategoryTreeNode[]>([]);
  readonly categoriesLoading = signal(true);
  readonly categoriesError = signal<LocalizedMessage | null>(null);

  constructor() {
    effect(() => {
      const brand = this.t('brand.name');
      this.language();
      this.title.setTitle(this.t('home.metaTitle', { brand }));
      this.meta.updateTag({ name: 'description', content: this.t('home.metaDescription') });
      this.meta.updateTag({ property: 'og:type', content: 'website' });
      this.meta.updateTag({ property: 'og:title', content: brand });
      this.meta.updateTag({
        property: 'og:description',
        content: this.t('home.metaOgDescription'),
      });
    });

    this.catalogStore.loadFeaturedProducts();
    this.loadCategories();
  }

  /** Only the fixed short link supplied by the client is exposed as an external link. */
  private buildMapLinkUrl(rawUrl: string): string | null {
    try {
      const url = new URL(rawUrl.trim());

      if (url.protocol !== 'https:' || url.hostname !== 'maps.app.goo.gl') {
        return null;
      }

      return url.toString();
    } catch {
      return null;
    }
  }

  /** Only a verified HTTPS Google Maps embed URL is trusted for the iframe. */
  private buildMapEmbedUrl(rawUrl: string): SafeResourceUrl | null {
    const value = rawUrl.trim();

    if (!value) {
      return null;
    }

    try {
      const url = new URL(value);
      const allowedHosts = new Set([
        'google.com',
        'www.google.com',
        'maps.google.com',
        'www.maps.google.com',
      ]);
      const isEmbed =
        url.pathname.startsWith('/maps/embed') || url.searchParams.get('output') === 'embed';

      if (
        url.protocol !== 'https:' ||
        !allowedHosts.has(url.hostname) ||
        !url.pathname.startsWith('/maps') ||
        !isEmbed
      ) {
        return null;
      }

      return this.sanitizer.bypassSecurityTrustResourceUrl(url.toString());
    } catch {
      return null;
    }
  }

  private loadCategories(): void {
    this.categoriesLoading.set(true);
    this.categoriesError.set(null);

    this.categoryService
      .getCategories()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: ({ categories }) => {
          this.categories.set(categories);
          this.categoriesLoading.set(false);
        },
        error: (error: unknown) => {
          this.categoriesError.set(apiErrorMessage(error, 'categoryGallery.errorFallback'));
          this.categoriesLoading.set(false);
        },
      });
  }
}
