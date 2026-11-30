import { InjectionToken } from '@angular/core';

import type { TranslationKey } from '../i18n/translations';
import { environment } from '../../../environments/environment';

export interface StoreContactConfig {
  readonly id: string;
  /** Localized placeholder or real display name. */
  readonly nameKey: TranslationKey;
  /** Marks a name that still needs to be supplied by the business. */
  readonly namePlaceholder?: boolean;
  /** Existing verified phone number. Omit when it still needs to be supplied. */
  readonly phone?: string;
  /** Localized placeholder shown when the phone number is not configured. */
  readonly phoneKey?: TranslationKey;
}

export interface WhatsAppConfig {
  /** Business number used by product sharing. */
  readonly primary: string;
  /** Reserved for future numbers; left empty until the client supplies them. */
  readonly additional: readonly string[];
}

export interface StoreInfoConfig {
  contacts: readonly StoreContactConfig[];
  whatsapp: WhatsAppConfig;
  /** Published profile used only when a product has no Instagram post URL. */
  instagramProfileUrl: string;
  /** Keyless Google Maps embed URL for the verified store location. */
  locationEmbedUrl: string;
  /** Original Google Maps link opened when customers choose "Open in Google Maps". */
  locationUrl: string;
}

export const STORE_INFO = new InjectionToken<StoreInfoConfig>('STORE_INFO', {
  providedIn: 'root',
  factory: () => ({
    contacts: environment.storeContacts,
    whatsapp: environment.whatsapp,
    instagramProfileUrl: environment.instagramProfileUrl,
    locationEmbedUrl: environment.storeLocationEmbedUrl,
    locationUrl: environment.storeLocationUrl,
  }),
});

/** Accepts only real https Instagram post/profile URLs; never invents one. */
export function normalizeInstagramUrl(rawUrl: string | undefined): string | null {
  if (!rawUrl?.trim()) return null;

  try {
    const url = new URL(rawUrl.trim());
    const allowedHosts = new Set(['instagram.com', 'www.instagram.com']);

    if (
      url.protocol !== 'https:' ||
      !allowedHosts.has(url.hostname) ||
      url.pathname.replace(/\//g, '').length === 0
    ) {
      return null;
    }

    return url.toString();
  } catch {
    return null;
  }
}

/** Strips formatting so `+905350877900` becomes the wa.me path `905350877900`. */
export function normalizeWhatsappNumber(number: string): string {
  return number.replace(/[^\d]/g, '');
}

export function whatsappUrl(number: string, message: string): string | null {
  const digits = normalizeWhatsappNumber(number);

  if (!digits) {
    return null;
  }

  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
