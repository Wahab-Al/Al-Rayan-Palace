import { Component, computed, inject, input, output } from '@angular/core';

import { LanguageStore } from '../../../core/state/language.store';
import { ProductShareService } from '../../../core/services/product-share';
import type { Product } from '../../../shared/models/product';

@Component({
  selector: 'app-whatsapp-button',
  templateUrl: './whatsapp-button.html',
  styleUrl: './whatsapp-button.scss',
})
export class WhatsappButton {
  readonly product = input.required<Product>();

  readonly shareStart = output<void>();
  readonly copyResult = output<boolean>();

  private readonly languageStore = inject(LanguageStore);
  private readonly share = inject(ProductShareService);

  readonly t = this.languageStore.t;
  readonly href = computed(() => this.share.whatsappHref(this.product()));

  onShare(event: MouseEvent): void {
    // Keep this standalone details-page action from bubbling into any ancestor UI.
    event.stopPropagation();

    if (!this.share.tryBeginShare(event, this.product())) {
      return;
    }

    this.shareStart.emit();
    void this.share.copyProductUrl(this.product()).then((copied) => this.copyResult.emit(copied));
  }
}
