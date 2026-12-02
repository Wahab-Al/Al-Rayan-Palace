import { expect, type Page, test } from '@playwright/test';

import { expectProductPage, makeProduct, mockPublicApi } from './support';

const INSTAGRAM_DM = 'https://ig.me/m/alrayan_palacee';
const PRODUCT_ID = 'living-room-set';
const PRODUCT_TITLE = 'Modern Living Room Set';

async function mockInstagramPopup(page: Page): Promise<void> {
  await page.context().route('https://ig.me/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: '<!doctype html><title>Instagram DM</title>',
    }),
  );
}

async function canonicalProductUrl(page: Page): Promise<string> {
  return new URL(`/products/${PRODUCT_ID}`, page.url()).toString();
}

test('product details show only the Instagram contact action', async ({ page }) => {
  const productInstagramPost = 'https://www.instagram.com/p/example-post/';
  await mockPublicApi(page, {
    product: makeProduct({ instagramUrl: productInstagramPost }),
  });

  await page.goto(`/products/${PRODUCT_ID}`, { waitUntil: 'domcontentloaded' });

  await expectProductPage(page, PRODUCT_TITLE);
  const contactLink = page.getByRole('link', { name: 'Contact us for it' });
  await expect(contactLink).toBeVisible();
  await expect(contactLink).toHaveAttribute('href', INSTAGRAM_DM);
  await expect(contactLink).not.toHaveAttribute('href', productInstagramPost);
  await expect(contactLink).toHaveAttribute('target', '_blank');
  await expect(contactLink).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(contactLink.locator('svg.instagram-icon')).toBeVisible();

  const detail = page.locator('.product-detail');
  await expect(detail.locator('app-whatsapp-button')).toHaveCount(0);
  await expect(detail.locator('a.whatsapp-button')).toHaveCount(0);
  await expect(detail.locator('svg.whatsapp-icon')).toHaveCount(0);
  await expect(detail.locator('a[href*="wa.me"]')).toHaveCount(0);
  await expect(detail).not.toContainText('WhatsApp');
  await expect(detail).not.toContainText('واتساب');
});

test('contact action copies the canonical URL and opens the configured Instagram DM', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await mockInstagramPopup(page);
  await mockPublicApi(page, { product: makeProduct({ instagramUrl: undefined }) });

  await page.goto(`/products/${PRODUCT_ID}`, { waitUntil: 'domcontentloaded' });
  await expectProductPage(page, PRODUCT_TITLE);

  const productUrl = await canonicalProductUrl(page);
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('link', { name: 'Contact us for it' }).click();
  const popup = await popupPromise;

  await expect(popup).toHaveURL(INSTAGRAM_DM);
  await popup.close();

  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(productUrl);

  const notice = page.locator('.contact-notification');
  await expect(notice).toHaveAttribute('role', 'status');
  await expect(notice).toContainText(
    'Product link copied. The Instagram conversation has opened — paste the link there and send it.',
  );
  await expect(notice).not.toContainText('message was sent');
});

test('Arabic mode shows the Arabic contact label and localized success notification', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('alrayan-language', 'ar'));
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await mockInstagramPopup(page);
  await mockPublicApi(page, { product: makeProduct({ instagramUrl: undefined }) });

  await page.goto(`/products/${PRODUCT_ID}`, { waitUntil: 'domcontentloaded' });

  const contactLink = page.getByRole('link', { name: 'تواصل معنا بخصوص هذا المنتج' });
  await expect(contactLink).toHaveAttribute('href', INSTAGRAM_DM);

  const popupPromise = page.waitForEvent('popup');
  await contactLink.click();
  const popup = await popupPromise;

  await expect(popup).toHaveURL(INSTAGRAM_DM);
  await popup.close();

  await expect(page.locator('.contact-notification')).toContainText(
    'تم نسخ رابط المنتج. تم فتح محادثة إنستغرام — الصق الرابط هناك وأرسله.',
  );
});

test('clipboard failure still opens Instagram and shows a graceful notice', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error('permission denied')) },
    });
  });
  await mockInstagramPopup(page);
  await mockPublicApi(page, { product: makeProduct({ instagramUrl: undefined }) });

  await page.goto(`/products/${PRODUCT_ID}`, { waitUntil: 'domcontentloaded' });

  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('link', { name: 'Contact us for it' }).click();
  const popup = await popupPromise;

  await expect(popup).toHaveURL(INSTAGRAM_DM);
  await popup.close();

  const notice = page.locator('.contact-notification');
  await expect(notice).toContainText('Could not copy the product link automatically.');
  await expect(notice).toContainText('The Instagram conversation is still opening');
});

test('contact action works on a mobile viewport without breaking product details', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockInstagramPopup(page);
  await mockPublicApi(page, { product: makeProduct({ instagramUrl: undefined }) });

  await page.goto(`/products/${PRODUCT_ID}`, { waitUntil: 'domcontentloaded' });

  await expectProductPage(page, PRODUCT_TITLE);
  const contactLink = page.getByRole('link', { name: 'Contact us for it' });
  await expect(contactLink).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);

  const popupPromise = page.waitForEvent('popup');
  await contactLink.click();
  const popup = await popupPromise;
  await expect(popup).toHaveURL(INSTAGRAM_DM);
  await popup.close();

  await page.locator('.back-link').click();
  await expect(page).toHaveURL(new URL('/', page.url()).toString());
});

test('product cards have no contact buttons and still navigate to product details', async ({
  page,
}) => {
  test.setTimeout(120_000);

  const featured = makeProduct({
    id: 'featured-sofa',
    title: 'Featured Sofa',
    featured: true,
  });
  const categoryProduct = makeProduct({
    id: 'category-chair',
    title: 'Category Chair',
    featured: false,
  });

  await mockPublicApi(page, {
    product: featured,
    products: [featured, categoryProduct],
    featuredProducts: [featured],
  });

  async function expectCleanCards(path: string): Promise<void> {
    await page.goto(path, { waitUntil: 'domcontentloaded' });

    await expect(page.locator('app-product-card a.whatsapp-button')).toHaveCount(0);
    await expect(page.locator('app-product-card a.instagram-button')).toHaveCount(0);
    await expect(page.locator('app-product-card a.contact-button')).toHaveCount(0);
    await expect(page.locator('app-product-card').first()).toBeVisible();
  }

  await expectCleanCards('/');
  await expectCleanCards('/categories/sofas');
  await expectCleanCards('/unclassified');

  await page.goto('/categories/sofas', { waitUntil: 'domcontentloaded' });
  await page.locator('app-product-card a.media-link').first().click();

  await expect(page).toHaveURL(/\/products\/featured-sofa$/);
  await expectProductPage(page, 'Featured Sofa');
  await expect(page.getByRole('link', { name: 'Contact us for it' })).toHaveCount(1);
  await expect(page.locator('a.whatsapp-button')).toHaveCount(0);
});
