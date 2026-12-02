import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';

import { instagramDmUrl, STORE_INFO, whatsappUrl } from '../config/store-info';
import { translate } from '../i18n/translations';
import { LanguageStore } from '../state/language.store';
import type { Product } from '../../shared/models/product';

type ShareableProduct = Pick<Product, 'id' | 'title'>;

/**
 * Single source of truth for public product URLs, Instagram DM destinations,
 * localized WhatsApp messages, clipboard copying, and duplicate-click protection.
 */
@Injectable({ providedIn: 'root' })
export class ProductShareService {
  private readonly document = inject(DOCUMENT);
  private readonly languageStore = inject(LanguageStore);
  private readonly storeInfo = inject(STORE_INFO);

  private lastShareAt = 0;

  /** Canonical public product URL — never an admin or backend API URL. */
  productUrl(product: ShareableProduct): string {
    return new URL(
      `/products/${encodeURIComponent(product.id)}`,
      this.document.location?.origin ?? this.document.baseURI,
    ).toString();
  }

  message(product: ShareableProduct, url = this.productUrl(product)): string {
    return translate(this.languageStore.language(), 'whatsapp.message', {
      title: product.title,
      url,
    });
  }

  whatsappHref(product: ShareableProduct): string | null {
    return whatsappUrl(this.storeInfo.whatsapp.primary, this.message(product));
  }

  /** Direct-message destination for the configured Instagram business account. */
  instagramDmHref(): string | null {
    return instagramDmUrl(this.storeInfo.instagramProfileUrl);
  }

  /**
   * Guards rapid repeat clicks before the anchor's default navigation runs.
   * Clipboard work is deliberately done separately so it cannot block WhatsApp.
   */
  tryBeginShare(event: MouseEvent, product: ShareableProduct): boolean {
    const now = Date.now();

    if (now - this.lastShareAt < 500 || !this.whatsappHref(product)) {
      event.preventDefault();
      return false;
    }

    this.lastShareAt = now;
    return true;
  }

  async copyProductUrl(product: ShareableProduct): Promise<boolean> {
    try {
      const clipboard = this.document.defaultView?.navigator.clipboard;
      if (!clipboard) throw new Error('Clipboard is unavailable');
      await clipboard.writeText(this.productUrl(product));
      return true;
    } catch {
      return false;
    }
  }
}
