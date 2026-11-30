import { expect, test } from '@playwright/test';

test('global switcher translates public and admin pages, persists on reload, and keeps LTR', async ({
  page,
}) => {
  test.setTimeout(90_000);

  await page.goto('/admin/login', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: 'AR', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();

  await page.getByRole('button', { name: 'AR', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'مرحباً بعودتك' })).toBeVisible();
  await expect(page.getByLabel('Username', { exact: true })).toHaveCount(0);
  await expect(page.getByLabel('اسم المستخدم', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'إظهار كلمة المرور' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'تسجيل الدخول' })).toBeVisible();
  await expect(page.locator('.app-shell')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');

  await page.locator('a.brand').click();
  await expect(page.getByRole('heading', { name: 'الأكثر مبيعا' })).toBeVisible();
  await expect(page.locator('.nav a').first()).toHaveText('الرئيسية');

  const hydrationErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && /NG050|hydration/i.test(message.text())) {
      hydrationErrors.push(message.text());
    }
  });

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.nav a').first()).toHaveText('الرئيسية');
  await expect(page.getByRole('button', { name: 'AR', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(hydrationErrors).toEqual([]);

  // Admin pages keep the selected language too.
  await page.goto('/admin/login', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'مرحباً بعودتك' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'AR', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('.app-shell')).toHaveAttribute('dir', 'ltr');

  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('alrayan-language'))).toBe('en');
});

test('admin login password toggle changes visibility without submitting', async ({ page }) => {
  await page.goto('/admin/login', { waitUntil: 'domcontentloaded' });

  const password = page.locator('#password');
  const eye = page.getByRole('button', { name: 'Show password' });

  await expect(password).toHaveAttribute('type', 'password');
  await expect(eye).toHaveAttribute('type', 'button');

  await eye.click();
  await expect(password).toHaveAttribute('type', 'text');
  await expect(page.getByRole('button', { name: 'Hide password' })).toBeVisible();

  await page.getByRole('button', { name: 'Hide password' }).click();
  await expect(password).toHaveAttribute('type', 'password');
  await expect(page).toHaveURL(/\/admin\/login$/);
});
