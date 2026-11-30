import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';

import type { Language } from '../i18n/translations';

const LANGUAGE_STORAGE_KEY = 'alrayan-language';
const DEFAULT_LANGUAGE: Language = 'en';

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);

  getInitialLanguage(): Language {
    if (!isPlatformBrowser(this.platformId)) return DEFAULT_LANGUAGE;

    try {
      const saved = this.document.defaultView?.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (saved === 'en' || saved === 'ar') return saved;
    } catch {
      // The default language remains usable when storage is unavailable.
    }

    return DEFAULT_LANGUAGE;
  }

  /** Keep the document language in sync with the selected UI language (SSR-safe). */
  applyLanguage(language: Language): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const root = this.document.documentElement;
    if (!root) return;

    root.setAttribute('lang', language);
    // Layout direction is intentionally global LTR; Arabic text uses local RTL.
    root.setAttribute('dir', 'ltr');
  }

  persistLanguage(language: Language): void {
    if (!isPlatformBrowser(this.platformId)) return;

    try {
      this.document.defaultView?.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // The selection remains usable for this session when storage is unavailable.
    }
  }
}
