import { inject } from '@angular/core';
import { patchState, signalStore, withHooks, withMethods, withState } from '@ngrx/signals';

import {
  translate,
  type Language,
  type TranslationKey,
  type TranslationParams,
} from '../i18n/translations';
import { LanguageService } from '../services/language';

export const LanguageStore = signalStore(
  { providedIn: 'root' },
  withState<{ language: Language }>({ language: 'en' }),
  withMethods((store, languageService = inject(LanguageService)) => {
    const setLanguage = (language: Language): void => {
      patchState(store, { language });
      languageService.applyLanguage(language);
      languageService.persistLanguage(language);
    };

    return {
      initialize(): void {
        const language = languageService.getInitialLanguage();
        patchState(store, { language });
        languageService.applyLanguage(language);
      },
      setLanguage,
      toggle(): void {
        setLanguage(store.language() === 'en' ? 'ar' : 'en');
      },
      t(key: TranslationKey, params?: TranslationParams): string {
        return translate(store.language(), key, params);
      },
    };
  }),
  withHooks((store) => ({
    onInit(): void {
      store.initialize();
    },
  })),
);
