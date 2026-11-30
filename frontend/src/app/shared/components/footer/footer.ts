import { Component, inject } from '@angular/core';

import { LanguageStore } from '../../../core/state/language.store';

@Component({
  imports: [],
  selector: 'app-footer',
  styleUrl: './footer.scss',
  templateUrl: './footer.html',
})
export class Footer {
  private readonly languageStore = inject(LanguageStore);

  readonly language = this.languageStore.language;
  readonly t = this.languageStore.t;
}
