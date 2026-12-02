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

  it('localizes the product Instagram contact action and WhatsApp icon labels', () => {
    expect(translate('en', 'productDetail.contactForProduct')).toBe('Contact us for it');
    expect(translate('ar', 'productDetail.contactForProduct')).toBe('تواصل معنا بخصوص هذا المنتج');

    expect(translate('en', 'productDetail.contactCopied')).toBe(
      'Product link copied. The Instagram conversation has opened — paste the link there and send it.',
    );
    expect(translate('ar', 'productDetail.contactCopied')).toBe(
      'تم نسخ رابط المنتج. تم فتح محادثة إنستغرام — الصق الرابط هناك وأرسله.',
    );
    expect(translate('en', 'productDetail.contactCopied')).not.toMatch(
      /\bmessage (?:was )?sent\b/i,
    );

    expect(translate('en', 'contact.whatsappAria', { name: 'عادل صالح' })).toBe(
      'Contact عادل صالح on WhatsApp',
    );
    expect(translate('ar', 'contact.whatsappAria', { name: 'عادل صالح' })).toBe(
      'تواصل مع عادل صالح عبر واتساب',
    );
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
