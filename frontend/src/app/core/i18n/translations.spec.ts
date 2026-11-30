import { TRANSLATIONS, translate, type TranslationKey } from './translations';

describe('UI translations', () => {
  it('provides non-empty English and Arabic copy for every key', () => {
    const keys = Object.keys(TRANSLATIONS) as TranslationKey[];
    expect(keys.length).toBeGreaterThan(0);

    for (const key of keys) {
      expect(TRANSLATIONS[key].en.trim(), `${key} (en)`).not.toBe('');
      expect(TRANSLATIONS[key].ar.trim(), `${key} (ar)`).not.toBe('');
    }
  });

  it('replaces every interpolation parameter', () => {
    const text = translate('en', 'category.count', { count: 7 });
    expect(text).toBe('7 products in this category');
    expect(text).not.toContain('{count}');
  });

  it('uses the required localized hero title', () => {
    expect(translate('en', 'hero.title')).toBe(
      'Al Rayan Palace Furniture & Décor — Your Best Choice',
    );
    expect(translate('ar', 'hero.title')).toBe('قصر الريان للمفروشات و الديكور خيارك الأفضل');
  });

  it('localizes the featured terminology in each language', () => {
    expect(translate('en', 'home.featuredHeading')).toBe('Featured Products');
    expect(translate('ar', 'home.featuredHeading')).toBe('الأكثر مبيعا');
    expect(translate('en', 'productForm.featuredLabel')).toBe('Featured product');
    expect(translate('ar', 'productForm.featuredLabel')).toBe('الأكثر مبيعا');
  });

  it('translates all public and admin navigation, button and message labels', () => {
    const keys: TranslationKey[] = [
      'header.home',
      'header.categories',
      'header.manage',
      'header.logout',
      'categories.addCategory',
      'products.addProduct',
      'productForm.addTitle',
      'productForm.editTitle',
      'common.save',
      'common.cancel',
      'common.delete',
      'common.search',
      'login.showPassword',
      'login.hidePassword',
      'login.username',
      'login.password',
      'login.signIn',
      'api.connectionError',
    ];

    for (const key of keys) {
      expect(translate('en', key)).not.toBe(translate('ar', key));
    }
  });
});
