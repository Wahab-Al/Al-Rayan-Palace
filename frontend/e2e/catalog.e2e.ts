import { expect, test, type Page } from '@playwright/test';

import { expectProductPage, makeProduct, mockPublicApi } from './support';

async function selectArabicLanguage(page: Page): Promise<void> {
  const arabicButton = page.getByRole('button', {
    name: 'AR',
    exact: true,
  });

  await expect(arabicButton).toBeVisible();

  if ((await arabicButton.getAttribute('aria-pressed')) !== 'true') {
    await arabicButton.click();
  }

  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
}

async function openLivingRoomSetFromCategory(page: Page): Promise<void> {
  await selectArabicLanguage(page);

  // The actual category card class is "category-card".
  const categoryCard = page.locator('.category-card').filter({ hasText: 'كراسي' });

  await expect(categoryCard).toHaveCount(1);
  await categoryCard.click();

  await page.waitForURL(/\/categories\//);

  // The product card uses this Arabic aria-label.
  const productLink = page.locator('a[aria-label="عرض Modern Living Room Set"]');

  await expect(productLink).toHaveCount(1);
  await productLink.click();

  await expectProductPage(page, 'Modern Living Room Set');
}

test('catalog opens a product and its image gallery switches the main image', async ({ page }) => {
  await mockPublicApi(page);

  await page.goto('/', { waitUntil: 'domcontentloaded' });

  // Explicitly select Arabic because the application's default is English.
  await selectArabicLanguage(page);

  // Verify the current homepage structure.
  await expect(page.getByRole('heading', { name: 'الأكثر مبيعا' })).toBeVisible();

  await expect(page.getByRole('heading', { name: 'اكتشف مجموعاتنا' })).toBeVisible();

  await expect(page.getByRole('heading', { name: 'Our Products' })).toHaveCount(0);

  // Navigate: Home → Category → Product.
  await openLivingRoomSetFromCategory(page);

  // The default mock product contains three images.
  await expect(page.locator('.gallery-thumbnail')).toHaveCount(2);

  // Select the second image.
  await page.locator('.gallery-thumbnail').first().click();

  // Verify that the main image changes.
  await expect(
    page
      .getByRole('img', {
        name: 'Modern Living Room Set',
      })
      .first(),
  ).toHaveAttribute('src', 'https://assets.test/living-room-side.jpg');
});

test('two-image gallery keeps both images full-sized on tablet and phone widths', async ({
  page,
}) => {
  const mainImage = 'https://assets.test/living-room-main.jpg';
  const secondImage = 'https://assets.test/living-room-side.jpg';

  await mockPublicApi(page, {
    product: makeProduct({
      mediaUrl: mainImage,
      images: [mainImage, secondImage],
    }),
  });

  for (const width of [650, 390]) {
    await page.setViewportSize({
      width,
      height: 864,
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });

    // Navigate using the real category card and product card.
    await openLivingRoomSetFromCategory(page);

    const mainImageBox = await page
      .getByRole('img', {
        name: 'Modern Living Room Set',
        exact: true,
      })
      .boundingBox();

    const secondThumbnail = page.locator('.gallery-thumbnail');

    await expect(secondThumbnail).toHaveCount(1);

    const secondImageBox = await secondThumbnail.boundingBox();

    if (!mainImageBox || !secondImageBox) {
      throw new Error(`Both product images must be visible at viewport width ${width}px.`);
    }

    // Verify that both images have matching dimensions.
    expect(Math.abs(mainImageBox.width - secondImageBox.width)).toBeLessThanOrEqual(2);

    expect(Math.abs(mainImageBox.height - secondImageBox.height)).toBeLessThanOrEqual(2);
  }
});
