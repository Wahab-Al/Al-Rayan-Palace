import { expect, type Page, test } from '@playwright/test';

import { mockPublicApi } from './support';

type Language = 'en' | 'ar';

const CONTENT: Record<
  Language,
  {
    title: string;
    locationTitle: string;
    contactInformation: string;
    businessService: string;
    customerSupport: string;
    weekdays: string;
    morningHours: string;
    lateHours: string;
    closed: string;
    mapTitle: string;
    mapLink: string;
    forbidden: string[];
  }
> = {
  en: {
    title: 'Get in Touch',
    locationTitle: 'Our Location',
    contactInformation: 'Contact Information',
    businessService: 'Business Service',
    customerSupport: 'Customer Support',
    weekdays: 'Monday to Friday',
    morningHours: '8:00 AM – 6:00 PM',
    lateHours: '10:00 AM – 4:00 PM',
    closed: 'Closed',
    mapTitle: 'Store location map',
    mapLink: 'Open in Google Maps',
    forbidden: [
      'تواصل معنا',
      'موقعنا',
      'معلومات التواصل',
      'خدمة الأعمال',
      'خدمة العملاء',
      'ساعات العمل',
    ],
  },
  ar: {
    title: 'تواصل معنا',
    locationTitle: 'موقعنا',
    contactInformation: 'معلومات التواصل',
    businessService: 'خدمة الأعمال',
    customerSupport: 'خدمة العملاء',
    weekdays: 'من الاثنين إلى الجمعة',
    morningHours: 'من ٨:٠٠ صباحاً إلى ٦:٠٠ مساءً',
    lateHours: 'من ١٠:٠٠ صباحاً إلى ٤:٠٠ مساءً',
    closed: 'مغلق',
    mapTitle: 'خريطة موقع المتجر',
    mapLink: 'افتح في خرائط جوجل',
    forbidden: [
      'Get in Touch',
      'Our Location',
      'Contact Information',
      'Business Service',
      'Customer Support',
      'Working Hours',
    ],
  },
};

async function noHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow, 'page must not scroll horizontally').toBeLessThanOrEqual(1);
}

for (const language of ['en', 'ar'] as const) {
  test(`home contact and location sections are localized and correctly ordered (${language})`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.addInitScript((lang) => localStorage.setItem('alrayan-language', lang), language);

    const securityErrors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error' && /sanitiz|unsafe|iframe/i.test(message.text())) {
        securityErrors.push(message.text());
      }
    });
    page.on('pageerror', (error) => {
      if (/sanitiz|unsafe|iframe/i.test(error.message)) {
        securityErrors.push(error.message);
      }
    });

    await mockPublicApi(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const section = page.locator('.contact-location-section');
    await expect(section).toBeVisible();

    const galleryBox = await page.locator('app-category-gallery').boundingBox();
    const sectionBox = await section.boundingBox();
    expect(galleryBox).toBeTruthy();
    expect(sectionBox).toBeTruthy();
    expect(sectionBox!.y).toBeGreaterThanOrEqual(galleryBox!.y + galleryBox!.height - 1);

    const copy = CONTENT[language];
    await expect(page.locator('#contact-heading')).toHaveText(copy.title);
    await expect(page.locator('#location-heading')).toHaveText(copy.locationTitle);
    await expect(page.locator('.contact-entry')).toHaveCount(3);
    await expect(section.getByRole('link', { name: '30580001' })).toBeVisible();
    await expect(section.getByRole('link', { name: '66624024' })).toBeVisible();
    await expect(section.getByText(copy.contactInformation)).toBeVisible();
    await expect(section.getByText(copy.businessService)).toBeVisible();
    await expect(section.getByText(copy.customerSupport)).toBeVisible();
    await expect(section.getByText(copy.weekdays, { exact: true })).toHaveCount(2);
    await expect(section.getByText(copy.morningHours, { exact: true })).toHaveCount(2);
    await expect(section.getByText(copy.lateHours, { exact: true })).toHaveCount(1);
    await expect(section.getByText(copy.closed, { exact: true })).toHaveCount(2);

    const iframe = section.locator('iframe');
    await expect(iframe).toHaveCount(1);
    await expect(iframe).toHaveAttribute(
      'src',
      'https://www.google.com/maps?q=25.1848889,51.4303333&output=embed',
    );
    await expect(iframe).toHaveAttribute('title', copy.mapTitle);

    const mapLink = section.locator('a.map-link');
    await expect(mapLink).toHaveAttribute(
      'href',
      'https://maps.app.goo.gl/vixKMw6ypZJYLMiY8?g_st=ig',
    );
    await expect(mapLink).toHaveAttribute('target', '_blank');
    await expect(mapLink).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(mapLink).toContainText(copy.mapLink);
    await expect(section.locator('.map-placeholder')).toHaveCount(0);

    const sectionText = ((await section.innerText()) ?? '').toLowerCase();
    for (const marker of copy.forbidden) {
      expect(sectionText, `new sections must not contain ${marker}`).not.toContain(
        marker.toLowerCase(),
      );
    }

    expect(securityErrors, 'Angular must not reject the trusted map URL').toEqual([]);
  });

  test(`home contact and location sections are responsive (${language})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.addInitScript((lang) => localStorage.setItem('alrayan-language', lang), language);
    await mockPublicApi(page);

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const contactBox = await page.locator('.contact-panel').boundingBox();
    const locationBox = await page.locator('.location-panel').boundingBox();
    expect(contactBox).toBeTruthy();
    expect(locationBox).toBeTruthy();
    expect(contactBox!.x).toBeLessThan(locationBox!.x);
    expect(locationBox!.x - (contactBox!.x + contactBox!.width)).toBeGreaterThan(20);
    expect(Math.abs(contactBox!.y - locationBox!.y)).toBeLessThan(20);
    await noHorizontalOverflow(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const mobileContactBox = await page.locator('.contact-panel').boundingBox();
    const mobileLocationBox = await page.locator('.location-panel').boundingBox();
    expect(mobileContactBox).toBeTruthy();
    expect(mobileLocationBox).toBeTruthy();
    expect(mobileLocationBox!.y).toBeGreaterThan(
      mobileContactBox!.y + mobileContactBox!.height / 2,
    );
    await expect(page.locator('.contact-entry').first()).toBeVisible();
    await expect(page.locator('.map-frame')).toBeVisible();
    await noHorizontalOverflow(page);
  });
}
