import { Component, inject } from '@angular/core';

import {
  STORE_INFO,
  whatsappChatUrl,
  type StoreContactConfig,
} from '../../../core/config/store-info';
import { LanguageStore } from '../../../core/state/language.store';

@Component({
  imports: [],
  selector: 'app-footer',
  styleUrl: './footer.scss',
  templateUrl: './footer.html',
})
export class Footer {
  private readonly languageStore = inject(LanguageStore);

  private readonly storeInfo = inject(STORE_INFO);

  readonly language = this.languageStore.language;
  readonly t = this.languageStore.t;
  readonly contacts: readonly StoreContactConfig[] = this.storeInfo.contacts;
  readonly address = this.storeInfo.address;

  /** Chat-only WhatsApp link derived from the contact's verified display number. */
  whatsappHref(contact: StoreContactConfig): string | null {
    return whatsappChatUrl(contact.phone);
  }
}
