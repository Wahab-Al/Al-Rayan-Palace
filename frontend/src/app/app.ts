import { Component, effect, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { RouterOutlet } from '@angular/router';

import { Header } from './shared/components/header/header';
import { Footer } from './shared/components/footer/footer';
import { LanguageStore } from './core/state/language.store';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, Footer],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly languageStore = inject(LanguageStore);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  constructor() {
    effect(() => {
      const brand = this.languageStore.t('brand.name');
      this.title.setTitle(brand);
      this.meta.updateTag({
        name: 'description',
        content: this.languageStore.t('home.metaDescription'),
      });
    });
  }
}
