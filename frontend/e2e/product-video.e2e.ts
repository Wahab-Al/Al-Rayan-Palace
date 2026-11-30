import { expect, test } from '@playwright/test';

import { expectProductPage, makeProduct, mockPublicApi } from './support';

test('video products are configured to autoplay silently and loop', async ({ page }) => {
  await mockPublicApi(page, {
    product: makeProduct({
      mediaType: 'video',
      mediaUrl: 'https://assets.test/living-room-tour.mp4',
      images: [],
    }),
  });

  await page.goto('/', { waitUntil: 'domcontentloaded' });

  // Select Arabic because the category test uses Arabic category names.
  const arabicButton = page.getByRole('button', {
    name: 'AR',
    exact: true,
  });

  if ((await arabicButton.getAttribute('aria-pressed')) !== 'true') {
    await arabicButton.click();
  }

  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');

  // Navigate through the actual category card.
  const categoryCard = page.locator('.category-card').filter({ hasText: 'كراسي' });

  await expect(categoryCard).toHaveCount(1);
  await categoryCard.click();

  await page.waitForURL(/\/categories\//);

  // Open the video product from the category listing.
  const productLink = page.locator('a[aria-label="عرض Modern Living Room Set"]');

  await expect(productLink).toHaveCount(1);
  await productLink.click();

  await expectProductPage(page, 'Modern Living Room Set');

  // Verify video playback configuration.
  const video = page.getByTestId('product-detail-video');

  await expect(video).toHaveAttribute('autoplay', '');
  await expect(video).toHaveAttribute('muted', '');
  await expect(video).toHaveAttribute('loop', '');
  await expect(video).toHaveAttribute('playsinline', '');
});
