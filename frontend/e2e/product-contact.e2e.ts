import { expect, type Page, test } from '@playwright/test';

import { expectProductPage, makeProduct, mockPublicApi } from './support';

const WHATSAPP_BASE = 'https://wa.me/905350877900';
const INSTAGRAM_PROFILE = 'https://www.instagram.com/alrayan_palacee/';
const PRODUCT_ID = 'living-room-set';
const PRODUCT_TITLE = 'Modern Living Room Set';

async function mockWhatsappPopup(page: Page): Promise<void> {
  await page
    .context()
    .route('https://wa.me/**', (route) =>
      route.fulfill({ status: 200, contentType: 'text/plain', body: '' }),
    );
}

async function canonicalProductUrl(page: Page): Promise<string> {
  return new URL(`/products/${PRODUCT_ID}`, page.url()).toString();
}

async function expectWhatsappHref(page: Page, expectedMessage: string): Promise<void> {
  const href = await page.locator('a.whatsapp-button').getAttribute('href');
  expect(href).toBeTruthy();

  const url = new URL(href!);
  expect(`${url.origin}${url.pathname}`).toBe(WHATSAPP_BASE);
  expect(url.searchParams.get('text')).toBe(expectedMessage);
  expect(href).not.toContain('/api/');
  expect(href).not.toContain('/admin/');
}

test('product details use the product Instagram post and keep WhatsApp available', async ({
  page,
}) => {
  const instagramUrl = 'https://www.instagram.com/p/example-post/';
  await mockPublicApi(page, {
    product: makeProduct({ instagramUrl }),
  });

  await page.goto(`/products/${PRODUCT_ID}`, { waitUntil: 'domcontentloaded' });

  await expectProductPage(page, PRODUCT_TITLE);
  const instagramLink = page.getByRole('link', { name: 'View on Instagram' });
  await expect(instagramLink).toHaveAttribute('href', instagramUrl);
  await expect(instagramLink).toHaveAttribute('target', '_blank');
  await expect(instagramLink).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(page.locator('a.whatsapp-button')).toHaveCount(1);
});

test('product details fall back to the configured Instagram profile', async ({ page }) => {
  await mockPublicApi(page, { product: makeProduct({ instagramUrl: undefined }) });

  await page.goto(`/products/${PRODUCT_ID}`, { waitUntil: 'domcontentloaded' });

  await expect(page.getByRole('link', { name: 'View on Instagram' })).toHaveAttribute(
    'href',
    INSTAGRAM_PROFILE,
  );
  await expect(page.locator('a.whatsapp-button')).toBeVisible();
});

test('WhatsApp action copies the canonical public URL and opens the configured number', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await mockWhatsappPopup(page);
  await mockPublicApi(page, { product: makeProduct({ instagramUrl: undefined }) });

  await page.goto(`/products/${PRODUCT_ID}`, { waitUntil: 'domcontentloaded' });
  await expectProductPage(page, PRODUCT_TITLE);

  const productUrl = await canonicalProductUrl(page);
  await expect(page.getByRole('link', { name: 'Contact on WhatsApp' })).toBeVisible();
  await expectWhatsappHref(
    page,
    `Hello Al Rayan Palace, I am interested in this product:\n\nProduct: ${PRODUCT_TITLE}\n\nProduct link: ${productUrl}\n\nPlease provide me with more information. Thank you.`,
  );

  const popupPromise = page.waitForEvent('popup');
  await page.locator('a.whatsapp-button').click();
  const popup = await popupPromise;

  await expect(popup).toHaveURL(
    new RegExp(`^${WHATSAPP_BASE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\?text=`),
  );
  await popup.close();

  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(productUrl);
  await expect(page.locator('.copy-link-hint')).toContainText('Product link copied.');
});

test('Arabic mode uses the Arabic WhatsApp label and message', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('alrayan-language', 'ar'));
  await mockPublicApi(page, { product: makeProduct({ instagramUrl: undefined }) });

  await page.goto(`/products/${PRODUCT_ID}`, { waitUntil: 'domcontentloaded' });

  await expect(page.locator('a.whatsapp-button')).toContainText('تواصل عبر واتساب');
  await expect(page.locator('a.instagram-button')).toContainText('عرض المنتج على إنستغرام');
  await expectWhatsappHref(
    page,
    `مرحباً Al Rayan Palace، أنا مهتم بهذا المنتج:\n\nاسم المنتج: ${PRODUCT_TITLE}\n\nرابط المنتج: ${await canonicalProductUrl(page)}\n\nأرجو تزويدي بمزيد من المعلومات. شكراً لكم.`,
  );
});

test('clipboard failure still opens WhatsApp and shows a graceful notice', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error('permission denied')) },
    });
  });
  await mockWhatsappPopup(page);
  await mockPublicApi(page, { product: makeProduct({ instagramUrl: undefined }) });

  await page.goto(`/products/${PRODUCT_ID}`, { waitUntil: 'domcontentloaded' });

  const popupPromise = page.waitForEvent('popup');
  await page.locator('a.whatsapp-button').click();
  const popup = await popupPromise;

  await expect(popup).toHaveURL(new RegExp(`^${WHATSAPP_BASE}`));
  await popup.close();
  await expect(page.locator('.copy-link-hint')).toContainText(
    'Could not copy the link automatically. WhatsApp is still opening.',
  );
});

test('rapid duplicate clicks open only one WhatsApp conversation', async ({ page }) => {
  await mockWhatsappPopup(page);
  await mockPublicApi(page, { product: makeProduct({ instagramUrl: undefined }) });

  await page.goto(`/products/${PRODUCT_ID}`, { waitUntil: 'domcontentloaded' });

  const popups: Page[] = [];
  page.on('popup', (popup) => popups.push(popup));

  await page.locator('a.whatsapp-button').dblclick({ delay: 0 });
  await expect(page.locator('a.whatsapp-button')).toBeVisible();
  await expect.poll(() => popups.length).toBe(1);

  await popups[0].close();
});

test('contact actions work on a mobile viewport without breaking product details', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockWhatsappPopup(page);
  await mockPublicApi(page, { product: makeProduct({ instagramUrl: undefined }) });

  await page.goto(`/products/${PRODUCT_ID}`, { waitUntil: 'domcontentloaded' });

  await expectProductPage(page, PRODUCT_TITLE);
  await expect(page.locator('a.instagram-button')).toBeVisible();
  await expect(page.locator('a.whatsapp-button')).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);

  const popupPromise = page.waitForEvent('popup');
  await page.locator('a.whatsapp-button').click();
  const popup = await popupPromise;
  await expect(popup).toHaveURL(new RegExp(`^${WHATSAPP_BASE}`));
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
  await expect(page.locator('a.whatsapp-button')).toHaveCount(1);
});
