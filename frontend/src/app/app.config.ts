import { ApplicationConfig, PLATFORM_ID, inject, provideAppInitializer } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { firstValueFrom } from 'rxjs';

import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideClientHydration } from '@angular/platform-browser';

import { routes } from './app.routes';
import { adminGateInterceptor } from './core/interceptors/admin-gate.interceptor';
import { AuthStore } from './core/state/auth.store';
import { LanguageStore } from './core/state/language.store';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(withInterceptors([adminGateInterceptor])),
    provideClientHydration(),

    // Restore the persisted UI language before the first render / hydration.
    provideAppInitializer(() => {
      inject(LanguageStore).initialize();
    }),

    provideAppInitializer(() => {
      if (!isPlatformBrowser(inject(PLATFORM_ID))) {
        return;
      }

      return firstValueFrom(inject(AuthStore).validateSession());
    }),
  ],
};
