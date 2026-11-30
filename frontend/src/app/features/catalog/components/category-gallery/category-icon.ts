import { Component, computed, input } from '@angular/core';

import { resolveCategoryIconPaths } from './category-icon.registry';

@Component({
  selector: 'app-category-icon',
  template: `
    <svg
      class="category-icon-svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      @for (path of paths(); track path) {
        <path [attr.d]="path" />
      }
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: inherit;
    }

    .category-icon-svg {
      width: 100%;
      height: 100%;
      display: block;
    }
  `,
})
export class CategoryIcon {
  readonly iconKey = input<string | null | undefined>(null);
  readonly paths = computed(() => resolveCategoryIconPaths(this.iconKey()));
}
