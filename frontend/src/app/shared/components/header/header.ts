import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { NavigationEnd, Router, RouterLink } from '@angular/router';

import { filter } from 'rxjs';

import { AuthStore } from '../../../core/state/auth.store';
import { ThemeStore } from '../../../core/state/theme.store';
import { LanguageStore } from '../../../core/state/language.store';
import type { Language } from '../../../core/i18n/translations';

@Component({
  selector: 'app-header',
  imports: [RouterLink],
  templateUrl: './header.html',
  styleUrl: './header.scss',
})
export class Header {
  private readonly authStore = inject(AuthStore);

  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly themeStore = inject(ThemeStore);
  private readonly languageStore = inject(LanguageStore);

  readonly theme = this.themeStore.theme;
  readonly isAuthenticated = this.authStore.isAuthenticated;
  readonly language = this.languageStore.language;

  private readonly currentUrl = signal(this.router.url);

  readonly isProductsPage = computed(() => this.currentUrl().startsWith('/admin/products'));

  readonly isCategoriesPage = computed(() => this.currentUrl().startsWith('/admin/categories'));

  readonly t = this.languageStore.t;

  constructor() {
    this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .pipe(takeUntilDestroyed())
      .subscribe((event) => {
        this.currentUrl.set(event.urlAfterRedirects);
      });
  }

  toggleTheme(): void {
    this.themeStore.toggle();
  }

  setLanguage(language: Language): void {
    this.languageStore.setLanguage(language);
  }

  logout(): void {
    this.authStore
      .logout()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        void this.router.navigateByUrl('/');
      });
  }
}
