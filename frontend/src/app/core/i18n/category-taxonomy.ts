import type { Language } from './translations';

/**
 * Display translations for the predefined seed taxonomy. These are application
 * labels, not user content: the database values are never changed or overwritten.
 * Unknown names (merchant-created categories / legacy product categories) are
 * returned untouched because inventing translations for them is not safe.
 */
const TAXONOMY: Readonly<Record<string, Readonly<Record<Language, string>>>> = {
  'غرف نوم': { en: 'Bedrooms', ar: 'غرف نوم' },
  خزائن: { en: 'Wardrobes', ar: 'خزائن' },
  سراير: { en: 'Beds', ar: 'سراير' },
  'غرف أطفال': { en: 'Kids rooms', ar: 'غرف أطفال' },
  تسريحة: { en: 'Dressers', ar: 'تسريحة' },
  كراسي: { en: 'Chairs', ar: 'كراسي' },
  'كنب كلاسيكي': { en: 'Classic sofas', ar: 'كنب كلاسيكي' },
  'كراسي مفردة': { en: 'Armchairs', ar: 'كراسي مفردة' },
  'كراسي مجالس': { en: 'Majlis seating', ar: 'كراسي مجالس' },
  'كراسي خارجية': { en: 'Outdoor chairs', ar: 'كراسي خارجية' },
  أبواب: { en: 'Doors', ar: 'أبواب' },
  'أبواب خشبية': { en: 'Wooden doors', ar: 'أبواب خشبية' },
  'أبواب PVC': { en: 'PVC doors', ar: 'أبواب بلاستيكية' },
  ستائر: { en: 'Curtains', ar: 'ستائر' },
  ريفي: { en: 'Rustic', ar: 'ريفي' },
  أمريكي: { en: 'American', ar: 'أمريكي' },
  فينتج: { en: 'Vintage', ar: 'فينتج' },
  'أنواع أخرى': { en: 'Other types', ar: 'أنواع أخرى' },
  'باركيه أرضيات': { en: 'Parquet flooring', ar: 'باركيه أرضيات' },
  'ورق جدران': { en: 'Wallpaper', ar: 'ورق جدران' },
  'جبس بورد': { en: 'Gypsum board', ar: 'جبس بورد' },
  'أسقف جبس': { en: 'Gypsum ceilings', ar: 'أسقف جبس' },
  بانوهات: { en: 'Gypsum panels', ar: 'بانوهات' },
  'ديكور جدار تلفاز - TV Unit': { en: 'TV wall units', ar: 'ديكور جدار تلفاز' },
  'طاولات طعام': { en: 'Dining tables', ar: 'طاولات طعام' },
  خيم: { en: 'Tents', ar: 'خيم' },
  رخام: { en: 'Marble', ar: 'رخام' },
  فيديوهات: { en: 'Videos', ar: 'فيديوهات' },
  تصميمنا: { en: 'Our designs', ar: 'تصميمنا' },
};

export function localizedCategoryName(name: string, language: Language): string {
  const entry = TAXONOMY[name.trim()];
  return entry ? entry[language] : name;
}
