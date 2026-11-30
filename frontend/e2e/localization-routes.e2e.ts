import { expect, type Page, test } from '@playwright/test';

const AR_ADMIN_ROUTES = [
  { path: '/admin', markers: ['لوحة التحكم', 'إدارة المنتجات', 'الإدارة'] },
  { path: '/admin/login', markers: ['مرحباً بعودتك', 'اسم المستخدم', 'كلمة المرور'] },
  {
    path: '/admin/products',
    markers: ['المنتجات', 'إضافة منتج', 'بحث', 'لا توجد منتجات تطابق عوامل التصفية'],
  },
  {
    path: '/admin/products/new',
    markers: ['إضافة منتج', 'العنوان', 'الوصف', 'الأكثر مبيعا', 'إنشاء منتج'],
  },
  {
    path: '/admin/products/p1/edit',
    markers: ['تعديل منتج', 'العنوان', 'الوصف', 'الأكثر مبيعا', 'تحديث المنتج'],
  },
  { path: '/admin/categories', markers: ['التصنيفات', 'إضافة تصنيف', 'لا توجد تصنيفات بعد'] },
  {
    path: '/admin/products/unassigned',
    markers: ['منتجات غير مصنفة', 'كل المنتجات معينة إلى تصنيف'],
  },
];

const EN_ADMIN_ROUTES = [
  { path: '/admin', markers: ['Dashboard', 'Manage Products', 'Administration'] },
  { path: '/admin/login', markers: ['Welcome back', 'Username', 'Password'] },
  {
    path: '/admin/products',
    markers: ['Products', 'Add Product', 'Search', 'No products match the current filters'],
  },
  {
    path: '/admin/products/new',
    markers: ['Add Product', 'Title', 'Description', 'Featured product', 'Create Product'],
  },
  {
    path: '/admin/products/p1/edit',
    markers: ['Edit Product', 'Title', 'Description', 'Featured product', 'Update Product'],
  },
  { path: '/admin/categories', markers: ['Categories', 'Add category', 'No categories yet'] },
  {
    path: '/admin/products/unassigned',
    markers: ['Unassigned Products', 'All products are assigned to a category'],
  },
];

const ENGLISH_UI_MARKERS = [
  'Welcome back',
  'Username',
  'Password',
  'Dashboard',
  'Manage Products',
  'Add Product',
  'Edit Product',
  'Products',
  'Categories',
  'Administration',
  'Search',
  'Save',
  'Cancel',
  'Delete',
  'Title',
  'Description',
  'Loading',
  'Back to Products',
  'Home',
];

const ARABIC_UI_MARKERS = [
  'مرحباً بعودتك',
  'اسم المستخدم',
  'كلمة المرور',
  'لوحة التحكم',
  'إدارة المنتجات',
  'إضافة منتج',
  'تعديل منتج',
  'المنتجات',
  'التصنيفات',
  'الإدارة',
  'بحث',
  'حفظ',
  'إلغاء',
  'حذف',
  'العنوان',
  'الوصف',
  'جارٍ التحميل',
  'العودة إلى المنتجات',
  'الرئيسية',
];

async function mockAdminApi(page: Page): Promise<void> {
  await page.route('**/api/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;

    if (pathname.endsWith('/auth/me')) {
      await route.fulfill({
        status: 200,
        json: { authenticated: true, admin: { sub: 'admin', role: 'admin' } },
      });
      return;
    }
    if (pathname.endsWith('/auth/logout')) {
      await route.fulfill({ status: 200, json: {} });
      return;
    }
    if (pathname.endsWith('/admin/categories/conflicts')) {
      await route.fulfill({ json: { conflicts: [] } });
      return;
    }
    if (pathname.endsWith('/admin/categories')) {
      await route.fulfill({ json: { categories: [] } });
      return;
    }
    if (pathname.endsWith('/admin/products/unassigned')) {
      await route.fulfill({ json: { items: [], total: 0, page: 1, pages: 1 } });
      return;
    }
    if (/\/admin\/products\/[^/]+$/.test(pathname)) {
      await route.fulfill({
        json: {
          item: {
            id: 'p1',
            title: 'Sample',
            description: '',
            category: '',
            mediaUrl: '',
            mediaType: 'image',
            images: [],
            featured: false,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        },
      });
      return;
    }
    if (pathname.endsWith('/admin/products')) {
      await route.fulfill({
        json: {
          items: [],
          total: 0,
          page: 1,
          pages: 1,
          categories: [],
          categoryPreviews: [],
          allPreview: null,
        },
      });
      return;
    }
    if (pathname.endsWith('/categories')) {
      await route.fulfill({ json: { categories: [] } });
      return;
    }
    if (pathname.endsWith('/products')) {
      await route.fulfill({
        json: {
          items: [],
          total: 0,
          page: 1,
          pages: 1,
          categories: [],
          categoryPreviews: [],
          allPreview: null,
        },
      });
      return;
    }

    await route.fulfill({ status: 404, json: { message: 'Not found' } });
  });
}

async function sweep(page: Page, language: 'ar' | 'en'): Promise<void> {
  await page.addInitScript((lang) => localStorage.setItem('alrayan-language', lang), language);
  await mockAdminApi(page);

  const routes = language === 'ar' ? AR_ADMIN_ROUTES : EN_ADMIN_ROUTES;
  const forbidden = language === 'ar' ? ENGLISH_UI_MARKERS : ARABIC_UI_MARKERS;

  for (const route of routes) {
    await page.goto(route.path, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('html')).toHaveAttribute('lang', language);

    for (const marker of route.markers) {
      await expect(page.getByText(marker, { exact: false }).first()).toBeVisible();
    }

    const text = ((await page.locator('body').innerText()) ?? '').toLowerCase();
    for (const marker of route.markers) {
      expect(text, `${route.path} should contain ${marker}`).toContain(marker.toLowerCase());
    }
    for (const marker of forbidden) {
      expect(
        text,
        `${route.path} must not contain opposite-language UI text: ${marker}`,
      ).not.toContain(marker.toLowerCase());
    }
  }
}

test('every admin route is fully Arabic in Arabic mode', async ({ page }) => {
  test.setTimeout(120_000);
  await sweep(page, 'ar');
});

test('every admin route is fully English in English mode', async ({ page }) => {
  test.setTimeout(120_000);
  await sweep(page, 'en');
});

test('public pages show Arabic static UI in Arabic mode', async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => localStorage.setItem('alrayan-language', 'ar'));

  for (const path of ['/', '/categories/كراسي', '/products/p1', '/unclassified']) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('.nav a').first()).toHaveText('الرئيسية');
    await expect(page.locator('.footer-title')).toHaveText('قصر الريان');
  }
});

test('public pages show English static UI in English mode', async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => localStorage.setItem('alrayan-language', 'en'));

  for (const path of ['/', '/categories/كراسي', '/products/p1', '/unclassified']) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-shell')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('.nav a').first()).toHaveText('Home');
    await expect(page.locator('.footer-title')).toHaveText('Al Rayan Palace');
  }
});
