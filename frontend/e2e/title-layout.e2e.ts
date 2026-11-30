import { expect, type Locator, type Page, test } from '@playwright/test';

async function headingLineCount(heading: Locator): Promise<number> {
  return heading.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return range.getClientRects().length;
  });
}

async function expectOneLine(heading: Locator, label: string): Promise<void> {
  expect(await headingLineCount(heading), `${label} should occupy one line`).toBe(1);
  const overflow = await heading.evaluate((element) => element.scrollWidth - element.clientWidth);
  expect(overflow, `${label} must not overflow horizontally`).toBeLessThanOrEqual(1);
}

async function noPageOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow, 'page must not scroll horizontally').toBeLessThanOrEqual(1);
}

for (const language of ['en', 'ar'] as const) {
  test(`page and section titles stay on one line on desktop and tablet (${language})`, async ({
    page,
  }) => {
    await page.addInitScript((lang) => localStorage.setItem('alrayan-language', lang), language);

    for (const width of [1280, 820]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/', { waitUntil: 'domcontentloaded' });

      await expectOneLine(page.locator('app-hero h1'), `hero title @${width}`);
      await expectOneLine(page.locator('.featured-section h2'), `featured heading @${width}`);
      await expectOneLine(
        page.locator('#category-gallery-title'),
        `category gallery heading @${width}`,
      );
      await noPageOverflow(page);
    }

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/admin/login', { waitUntil: 'domcontentloaded' });
    await expectOneLine(page.locator('.login-card h1'), `login title @1280`);
    await noPageOverflow(page);
  });

  test(`titles wrap naturally without horizontal overflow on narrow screens (${language})`, async ({
    page,
  }) => {
    await page.addInitScript((lang) => localStorage.setItem('alrayan-language', lang), language);
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('app-hero h1')).toBeVisible();
    await noPageOverflow(page);

    await page.goto('/admin/login', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.login-card h1')).toBeVisible();
    await noPageOverflow(page);
  });
}
