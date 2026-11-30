import { Component, inject } from '@angular/core';

import { LanguageStore } from '../../../../core/state/language.store';

@Component({
  selector: 'app-hero',
  imports: [],
  templateUrl: './hero.html',
  styleUrl: './hero.scss',
})
export class Hero {
  private readonly languageStore = inject(LanguageStore);

  readonly t = this.languageStore.t;
  readonly language = this.languageStore.language;
}
