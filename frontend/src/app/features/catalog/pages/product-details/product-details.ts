import { Component, effect, inject, Renderer2, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Meta, Title } from '@angular/platform-browser';

import { ActivatedRoute, RouterLink } from '@angular/router';
import { distinctUntilChanged, map } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import type { Product } from '../../../../shared/models/product';
import { ProductDetailStore } from '../../state/product-detail.store';
import { LanguageStore } from '../../../../core/state/language.store';
import { ProductShareService } from '../../../../core/services/product-share';
import { WhatsappButton } from '../../../../shared/components/whatsapp-button/whatsapp-button';

@Component({
  selector: 'app-product-details',
  imports: [RouterLink, WhatsappButton],
  providers: [ProductDetailStore],
  templateUrl: './product-details.html',
  styleUrl: './product-details.scss',
})
export class ProductDetail {
  private readonly route = inject(ActivatedRoute);

  private readonly productStore = inject(ProductDetailStore);

  private readonly title = inject(Title);

  private readonly meta = inject(Meta);

  private readonly document = inject(DOCUMENT);
  private readonly renderer = inject(Renderer2);

  private readonly languageStore = inject(LanguageStore);

  private readonly share = inject(ProductShareService);

  readonly t = this.languageStore.t;
  readonly language = this.languageStore.language;

  readonly product = this.productStore.product;
  readonly activeImageIndex = this.productStore.activeImageIndex;
  readonly linkCopied = signal(false);
  readonly copyFailed = signal(false);
  readonly loading = this.productStore.isLoading;
  readonly error = this.productStore.error;

  constructor() {
    this.route.paramMap
      .pipe(
        map((params) => params.get('id')),
        distinctUntilChanged(),
        takeUntilDestroyed(),
      )
      .subscribe((id) => {
        if (id) this.productStore.loadProduct(id);
        else this.productStore.setNotFound();
      });

    effect(() => {
      const product = this.product();
      this.language();
      if (product) this.updateMetadata(product);
    });
  }

  selectImage(index: number): void {
    this.productStore.selectImage(index);
  }

  instagramHref(product: Product): string | null {
    return this.share.instagramHref(product);
  }

  resetShareHint(): void {
    this.linkCopied.set(false);
    this.copyFailed.set(false);
  }

  onCopyResult(copied: boolean): void {
    this.linkCopied.set(copied);
    this.copyFailed.set(!copied);
  }

  private updateMetadata(product: Product): void {
    const brand = this.t('brand.name');
    const pageTitle = `${product.title} | ${brand}`;
    const description = (
      product.description || this.t('productDetail.metaDescription', { title: product.title })
    )
      .replace(/\s+/g, ' ')
      .slice(0, 160);
    const canonicalUrl = this.share.productUrl(product);

    this.title.setTitle(pageTitle);
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ property: 'og:type', content: 'product' });
    this.meta.updateTag({ property: 'og:title', content: pageTitle });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.meta.updateTag({ property: 'og:image', content: product.mediaUrl });
    this.meta.updateTag({ property: 'og:url', content: canonicalUrl });
    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });

    let canonical = this.document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = this.renderer.createElement('link');
      this.renderer.setAttribute(canonical, 'rel', 'canonical');
      this.renderer.appendChild(this.document.head, canonical);
    }
    this.renderer.setAttribute(canonical, 'href', canonicalUrl);

    let structuredData = this.document.querySelector('script[data-product-jsonld]');
    if (!structuredData) {
      structuredData = this.renderer.createElement('script');
      this.renderer.setAttribute(structuredData, 'type', 'application/ld+json');
      this.renderer.setAttribute(structuredData, 'data-product-jsonld', 'true');
      this.renderer.appendChild(this.document.head, structuredData);
    }
    this.renderer.setProperty(
      structuredData,
      'textContent',
      JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product.title,
        description,
        category: product.category,
        image: product.mediaUrl,
        url: canonicalUrl,
        brand: { '@type': 'Brand', name: brand },
      }).replace(/</g, '\\u003c'),
    );
  }
}
