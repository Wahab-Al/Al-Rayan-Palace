import { expect, test } from '@playwright/test';

import { mockPublicApi } from './support';

const EN_TITLE = 'Al Rayan Palace Furniture & Décor — Your Best Choice';
const AR_TITLE = 'قصر الريان للمفروشات و الديكور خيارك الأفضل';

test('hero title follows the selected language and switches without a reload', async ({ page }) => {
  test.setTimeout(90_000);

  await page.addInitScript(() => localStorage.setItem('alrayan-language', 'en'));
  await mockPublicApi(page);
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  const title = page.locator('app-hero h1');

  await expect(title).toHaveText(EN_TITLE);
  await expect(title).not.toContainText(AR_TITLE);

  await page.getByRole('button', { name: 'AR', exact: true }).click();

  await expect(title).toHaveText(AR_TITLE);
  await expect(title).not.toContainText(EN_TITLE);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');

  await page.getByRole('button', { name: 'EN', exact: true }).click();

  await expect(title).toHaveText(EN_TITLE);
  await expect(title).not.toContainText(AR_TITLE);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});
