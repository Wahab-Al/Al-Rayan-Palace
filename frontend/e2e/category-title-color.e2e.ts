import { expect, test } from '@playwright/test';

import { mockPublicApi } from './support';

const viewports = [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
] as const;

for (const language of ['en', 'ar'] as const) {
  for (const viewport of viewports) {
    test(`main category title is black in ${language} (${viewport.name})`, async ({ page }) => {
      await page.addInitScript((lang) => localStorage.setItem('alrayan-language', lang), language);
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await mockPublicApi(page);

      await page.goto('/categories/sofas', { waitUntil: 'domcontentloaded' });

      const title = page.locator('.category-heading h1');
      await expect(title).toBeVisible();
      await expect(title).toHaveCSS('color', 'rgb(0, 0, 0)');

      const productTitle = page.locator('app-product-card h3').first();
      await expect(productTitle).toBeVisible();
      await expect(productTitle).not.toHaveCSS('color', 'rgb(0, 0, 0)');
    });
  }
}
