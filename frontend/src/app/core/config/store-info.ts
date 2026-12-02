import { InjectionToken } from '@angular/core';

import type { TranslationKey } from '../i18n/translations';
import { environment } from '../../../environments/environment';

export interface StoreContactConfig {
  readonly id: string;
  /** Localized contact display name. */
  readonly nameKey: TranslationKey;
  /** Verified phone number shown to customers. */
  readonly phone: string;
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
  /** Verified business address; contains only fields that are actually supplied. */
  address: string;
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
    address: environment.storeAddress,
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

/**
 * Extracts the business username from a verified Instagram profile URL.
 * Multi-segment URLs (posts, reels, etc.) are rejected so they can never be
 * mistaken for a direct-message username.
 */
export function instagramUsername(rawUrl: string | undefined): string | null {
  const normalized = normalizeInstagramUrl(rawUrl);
  if (!normalized) return null;

  try {
    const url = new URL(normalized);
    const segments = url.pathname.split('/').filter(Boolean);

    if (segments.length !== 1) return null;

    const username = decodeURIComponent(segments[0]);

    return /^[A-Za-z0-9._]+$/.test(username) ? username : null;
  } catch {
    return null;
  }
}

/** Builds the direct-message URL for the configured Instagram business account. */
export function instagramDmUrl(rawProfileUrl: string | undefined): string | null {
  const username = instagramUsername(rawProfileUrl);

  return username ? `https://ig.me/m/${encodeURIComponent(username)}` : null;
}

/** Strips formatting so `+905350877900` becomes the wa.me path `905350877900`. */
export function normalizeWhatsappNumber(number: string): string {
  return number.replace(/[^\d]/g, '');
}

/** Builds a chat-only WhatsApp link without a prefilled message. */
export function whatsappChatUrl(number: string): string | null {
  const digits = normalizeWhatsappNumber(number);

  return digits ? `https://wa.me/${digits}` : null;
}

export function whatsappUrl(number: string, message: string): string | null {
  const digits = normalizeWhatsappNumber(number);

  if (!digits) {
    return null;
  }

  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
