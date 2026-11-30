import { Component, computed, inject, input, output } from '@angular/core';

import { LanguageStore } from '../../../../core/state/language.store';

@Component({
  selector: 'app-pagination',
  imports: [],
  templateUrl: './pagination.html',
  styleUrl: './pagination.scss',
})
export class Pagination {
  currentPage = input.required<number>();
  totalPages = input.required<number>();

  pageChange = output<number>();

  private readonly languageStore = inject(LanguageStore);

  readonly t = this.languageStore.t;
  readonly language = this.languageStore.language;

  pages = computed(() => Array.from({ length: this.totalPages() }, (_, index) => index + 1));

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages() || page === this.currentPage()) {
      return;
    }

    this.pageChange.emit(page);
  }

  previousPage(): void {
    this.goToPage(this.currentPage() - 1);
  }

  nextPage(): void {
    this.goToPage(this.currentPage() + 1);
  }
}
