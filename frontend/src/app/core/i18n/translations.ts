export type Language = 'en' | 'ar';

/**
 * The single source of truth for every application-owned UI string, public and
 * admin. Stored catalog content (category and product text) is never translated
 * or overwritten here; only explicitly provided localized fields are used.
 */
export const TRANSLATIONS = {
  'brand.name': { en: 'Al Rayan Palace', ar: 'قصر الريان' },

  // ---------------------------------------------------------------- header
  'header.home': { en: 'Home', ar: 'الرئيسية' },
  'header.manage': { en: 'Manage Products', ar: 'إدارة المنتجات' },
  'header.categories': { en: 'Categories', ar: 'التصنيفات' },
  'header.logout': { en: 'Logout', ar: 'تسجيل الخروج' },
  'header.instagram': { en: 'Instagram', ar: 'إنستغرام' },
  'header.admin': { en: 'Admin', ar: 'لوحة التحكم' },
  'header.lightMode': { en: 'Light', ar: 'فاتح' },
  'header.darkMode': { en: 'Dark', ar: 'داكن' },
  'header.lightModeLabel': { en: 'Light mode', ar: 'الوضع الفاتح' },
  'header.darkModeLabel': { en: 'Dark mode', ar: 'الوضع الداكن' },
  'header.switchToLight': { en: 'Switch to light mode', ar: 'التبديل إلى الوضع الفاتح' },
  'header.switchToDark': { en: 'Switch to dark mode', ar: 'التبديل إلى الوضع الداكن' },
  'header.languageGroup': { en: 'Language', ar: 'اللغة' },

  // ----------------------------------------------------------------- common
  'common.administration': { en: 'Administration', ar: 'الإدارة' },
  'common.save': { en: 'Save', ar: 'حفظ' },
  'common.cancel': { en: 'Cancel', ar: 'إلغاء' },
  'common.delete': { en: 'Delete', ar: 'حذف' },
  'common.edit': { en: 'Edit', ar: 'تعديل' },
  'common.search': { en: 'Search', ar: 'بحث' },
  'common.clear': { en: 'Clear', ar: 'مسح' },
  'common.loading': { en: 'Loading...', ar: 'جارٍ التحميل...' },
  'common.previous': { en: 'Previous', ar: 'السابق' },
  'common.next': { en: 'Next', ar: 'التالي' },
  'common.yes': { en: 'Yes', ar: 'نعم' },
  'common.no': { en: 'No', ar: 'لا' },
  'common.all': { en: 'All', ar: 'الكل' },
  'common.name': { en: 'Name', ar: 'الاسم' },
  'common.category': { en: 'Category', ar: 'التصنيف' },
  'common.type': { en: 'Type', ar: 'النوع' },
  'common.actions': { en: 'Actions', ar: 'الإجراءات' },
  'common.status': { en: 'Status', ar: 'الحالة' },
  'common.order': { en: 'Order', ar: 'الترتيب' },
  'common.parent': { en: 'Parent', ar: 'الرئيسي' },
  'common.products': { en: 'Products', ar: 'المنتجات' },
  'common.image': { en: 'Image', ar: 'صورة' },
  'common.video': { en: 'Video', ar: 'فيديو' },
  'common.featured': { en: 'Featured', ar: 'الأكثر مبيعا' },
  'common.notFeatured': { en: 'Not featured', ar: 'غير الأكثر مبيعا' },
  'common.allCategories': { en: 'All categories', ar: 'كل التصنيفات' },
  'common.allTypes': { en: 'All types', ar: 'كل الأنواع' },
  'common.allProducts': { en: 'All products', ar: 'كل المنتجات' },
  'common.chooseCategory': { en: 'Choose a category', ar: 'اختر تصنيفاً' },
  'common.assignTo': { en: 'Assign to', ar: 'تعيين إلى' },
  'common.backToProducts': { en: 'Back to Products', ar: 'العودة إلى المنتجات' },
  'common.unassignedProducts': { en: 'Unassigned Products', ar: 'منتجات غير مصنفة' },

  // ---------------------------------------------------------------- public
  'hero.title': {
    en: 'Al Rayan Palace Furniture & Décor — Your Best Choice',
    ar: 'قصر الريان للمفروشات و الديكور خيارك الأفضل',
  },
  'hero.firstLine': { en: 'Discover Your', ar: 'اكتشف' },
  'hero.secondLine': { en: 'Style', ar: 'أسلوبك' },
  'hero.contactInstagram': {
    en: 'Contact us on Instagram',
    ar: 'تواصل معنا على إنستغرام',
  },

  'home.eyebrow': { en: 'CURATED FOR YOU', ar: 'اختيارات مختارة لك' },
  'home.metaTitle': {
    en: '{brand} | Furniture and Interior Decor',
    ar: '{brand} | الأثاث والديكور الداخلي',
  },
  'home.metaDescription': {
    en: 'Discover furniture, furnishings, and interior decor collections from Al Rayan Palace in Qatar.',
    ar: 'اكتشف مجموعات الأثاث والمفروشات والديكور الداخلي من قصر الريان في قطر.',
  },
  'home.metaOgDescription': {
    en: 'Furniture, furnishings, and interior decor in Qatar.',
    ar: 'الأثاث والمفروشات والديكور الداخلي في قطر.',
  },
  'home.featuredHeading': { en: 'Featured Products', ar: 'الأكثر مبيعا' },
  'home.featuredEmpty': {
    en: 'No featured products yet.',
    ar: 'لا توجد منتجات الأكثر مبيعا بعد.',
  },
  'catalog.loadError': {
    en: 'Unable to load products. Please try again.',
    ar: 'تعذر تحميل المنتجات. حاول مرة أخرى.',
  },
  'catalog.featuredError': {
    en: 'Unable to load featured products.',
    ar: 'تعذر تحميل منتجات الأكثر مبيعا.',
  },

  'product.viewAria': { en: 'View {title}', ar: 'عرض {title}' },
  'product.featured': { en: 'Featured', ar: 'الأكثر مبيعا' },
  'product.viewProduct': { en: 'View Product', ar: 'عرض المنتج' },

  'categoryGallery.eyebrow': { en: 'Browse by category', ar: 'تصفح حسب التصنيف' },
  'categoryGallery.title': { en: 'Discover our collections', ar: 'اكتشف مجموعاتنا' },
  'categoryGallery.loading': { en: 'Loading categories...', ar: 'جارٍ تحميل التصنيفات...' },
  'categoryGallery.errorFallback': {
    en: 'Unable to load categories. Please try again.',
    ar: 'تعذر تحميل التصنيفات. حاول مرة أخرى.',
  },
  'categoryGallery.empty': {
    en: 'No categories available at the moment.',
    ar: 'لا توجد تصنيفات متاحة حالياً.',
  },
  'categoryGallery.explore': { en: 'Explore category', ar: 'استكشف التصنيف' },
  'categoryGallery.aria': { en: 'Browse products in {name}', ar: 'استعرض منتجات تصنيف {name}' },
  'categoryGallery.ariaChildren': {
    en: 'Browse subcategories in {name}',
    ar: 'استعرض التصنيفات الفرعية في {name}',
  },

  // ------------------------------------------------- contact and store location
  'contact.eyebrow': { en: 'CONTACT', ar: 'اتصل بنا' },
  'contact.title': { en: 'Get in Touch', ar: 'تواصل معنا' },
  'contact.contactInformation': {
    en: 'Contact Information',
    ar: 'معلومات التواصل',
  },
  'contact.workingHours': { en: 'Working Hours', ar: 'ساعات العمل' },
  'contact.businessService': { en: 'Business Service', ar: 'خدمة الأعمال' },
  'contact.customerSupport': { en: 'Customer Support', ar: 'خدمة العملاء' },
  'contact.mondayToFriday': {
    en: 'Monday to Friday',
    ar: 'من الاثنين إلى الجمعة',
  },
  'contact.saturdayAndSunday': {
    en: 'Saturday and Sunday',
    ar: 'السبت والأحد',
  },
  'contact.saturday': { en: 'Saturday', ar: 'السبت' },
  'contact.sunday': { en: 'Sunday', ar: 'الأحد' },
  'contact.hours8To6': {
    en: '8:00 AM – 6:00 PM',
    ar: 'من ٨:٠٠ صباحاً إلى ٦:٠٠ مساءً',
  },
  'contact.hours10To4': {
    en: '10:00 AM – 4:00 PM',
    ar: 'من ١٠:٠٠ صباحاً إلى ٤:٠٠ مساءً',
  },
  'contact.closed': { en: 'Closed', ar: 'مغلق' },
  'contact.namePlaceholder1': {
    en: 'Contact name 1 (to configure)',
    ar: 'اسم جهة الاتصال ١ (مطلوب الإعداد)',
  },
  'contact.namePlaceholder2': {
    en: 'Contact name 2 (to configure)',
    ar: 'اسم جهة الاتصال ٢ (مطلوب الإعداد)',
  },
  'contact.namePlaceholder3': {
    en: 'Contact name 3 (to configure)',
    ar: 'اسم جهة الاتصال ٣ (مطلوب الإعداد)',
  },
  'contact.phonePlaceholder': {
    en: 'Mobile number (to configure)',
    ar: 'رقم الجوال (مطلوب الإعداد)',
  },
  'contact.locationEyebrow': { en: 'VISIT US', ar: 'زرنا' },
  'contact.locationTitle': { en: 'Our Location', ar: 'موقعنا' },
  'contact.mapTitle': { en: 'Store location map', ar: 'خريطة موقع المتجر' },
  'contact.mapLink': { en: 'Open in Google Maps', ar: 'افتح في خرائط جوجل' },
  'contact.mapPlaceholder': {
    en: 'Add the verified Google Maps embed URL in the store configuration to display the map here.',
    ar: 'أضف رابط تضمين خرائط جوجل المعتمد في إعدادات المتجر لعرض الخريطة هنا.',
  },

  'categoryFilter.eyebrow': { en: 'Explore', ar: 'استكشف' },
  'categoryFilter.title': { en: 'Shop by category', ar: 'تسوق حسب التصنيف' },
  'categoryFilter.subtitle': {
    en: 'Discover our furniture collections.',
    ar: 'اكتشف مجموعات الأثاث لدينا.',
  },
  'categoryFilter.allAlt': { en: 'All products', ar: 'كل المنتجات' },
  'categoryFilter.all': { en: 'All', ar: 'الكل' },

  'pagination.aria': { en: 'Product pagination', ar: 'تصفح المنتجات' },
  'pagination.previous': { en: 'Previous', ar: 'السابق' },
  'pagination.next': { en: 'Next', ar: 'التالي' },

  'category.breadcrumbAria': { en: 'Breadcrumb', ar: 'مسار التصفح' },
  'category.home': { en: 'Home', ar: 'الرئيسية' },
  'category.loading': { en: 'Loading category...', ar: 'جارٍ تحميل التصنيف...' },
  'category.notFound': { en: 'Category not found', ar: 'التصنيف غير موجود' },
  'category.loadError': {
    en: 'Unable to load category products.',
    ar: 'تعذر تحميل منتجات التصنيف.',
  },
  'category.backHome': { en: 'Back to home', ar: 'العودة للرئيسية' },
  'category.sectionEyebrow': { en: 'Category', ar: 'تصنيف' },
  'category.count': { en: '{count} products in this category', ar: '{count} منتج في هذا التصنيف' },
  'category.metaDescription': {
    en: 'Browse {name} at Al Rayan Palace. {count} products in the category.',
    ar: 'تصفح {name} في قصر الريان. {count} منتج في التصنيف.',
  },
  'category.subcategoryEyebrow': { en: 'Subcategories', ar: 'التصنيفات الفرعية' },
  'category.subcategoryTitle': { en: 'Choose a subcategory', ar: 'اختر تصنيفاً فرعياً' },
  'category.subcategoryAria': {
    en: 'Browse products in {name}',
    ar: 'استعرض منتجات تصنيف {name}',
  },
  'category.subcategoryCount': { en: '{count} products', ar: '{count} منتج' },
  'category.subcategoryCta': { en: 'View products', ar: 'عرض المنتجات' },
  'category.empty': {
    en: 'No products in this category at the moment.',
    ar: 'لا توجد منتجات في هذا التصنيف حالياً.',
  },

  'unclassified.breadcrumbAria': { en: 'Breadcrumb', ar: 'مسار التصفح' },
  'unclassified.home': { en: 'Home', ar: 'الرئيسية' },
  'unclassified.current': { en: 'Unclassified products', ar: 'منتجات غير مصنفة' },
  'unclassified.eyebrow': { en: 'Catalog review', ar: 'مراجعة الكتالوج' },
  'unclassified.title': { en: 'Unclassified products', ar: 'منتجات غير مصنفة' },
  'unclassified.metaTitle': {
    en: 'Unclassified Products | {brand}',
    ar: 'منتجات غير مصنفة | {brand}',
  },
  'unclassified.description': {
    en: 'These products are not linked to a store category yet. They can be managed from the admin panel.',
    ar: 'هذه المنتجات لم تُربط بعد بتصنيف من تصنيفات المتجر. يمكن إدارتها من لوحة التحكم.',
  },
  'unclassified.count': { en: '{count} products', ar: '{count} منتج' },
  'unclassified.loading': { en: 'Loading products...', ar: 'جارٍ تحميل المنتجات...' },
  'unclassified.loadError': {
    en: 'Unable to load unclassified products.',
    ar: 'تعذر تحميل المنتجات غير المصنفة.',
  },
  'unclassified.empty': {
    en: 'All products are classified. There is nothing here.',
    ar: 'كل المنتجات مصنفة. لا توجد منتجات هنا.',
  },

  'productDetail.back': { en: '← Back to catalog', ar: '← العودة إلى الكتالوج' },
  'productDetail.loading': { en: 'Loading product...', ar: 'جارٍ تحميل المنتج...' },
  'productDetail.notFound': { en: 'Product not found', ar: 'المنتج غير موجود' },
  'productDetail.metaDescription': {
    en: '{title} furniture at Al Rayan Palace.',
    ar: '{title} من أثاث قصر الريان.',
  },
  'productDetail.imagesAria': { en: 'Product images', ar: 'صور المنتج' },
  'productDetail.showImage': { en: 'Show product image {index}', ar: 'عرض صورة المنتج {index}' },
  'productDetail.imageAlt': { en: '{title} image {index}', ar: 'صورة {title} {index}' },
  'productDetail.clickMe': { en: 'Click me', ar: 'اضغط هنا' },
  'productDetail.featured': { en: 'Featured', ar: 'الأكثر مبيعا' },
  'productDetail.viewInstagram': {
    en: 'View on Instagram',
    ar: 'عرض المنتج على إنستغرام',
  },
  'whatsapp.button': { en: 'Contact on WhatsApp', ar: 'تواصل عبر واتساب' },
  'whatsapp.message': {
    en: 'Hello Al Rayan Palace, I am interested in this product:\n\nProduct: {title}\n\nProduct link: {url}\n\nPlease provide me with more information. Thank you.',
    ar: 'مرحباً Al Rayan Palace، أنا مهتم بهذا المنتج:\n\nاسم المنتج: {title}\n\nرابط المنتج: {url}\n\nأرجو تزويدي بمزيد من المعلومات. شكراً لكم.',
  },
  'productDetail.linkCopied': { en: 'Link copied', ar: 'تم نسخ الرابط' },
  'productDetail.copiedHint': {
    en: 'Product link copied. Review the message in WhatsApp before sending.',
    ar: 'تم نسخ رابط المنتج. راجع الرسالة في واتساب قبل الإرسال.',
  },
  'productDetail.copyHint': {
    en: 'The product link will be copied before WhatsApp opens.',
    ar: 'سيتم نسخ رابط المنتج قبل فتح واتساب.',
  },
  'productDetail.copyFailedHint': {
    en: 'Could not copy the link automatically. WhatsApp is still opening.',
    ar: 'تعذر نسخ الرابط تلقائياً. ما زال يتم فتح واتساب.',
  },

  'footer.title': { en: 'Al Rayan Palace', ar: 'قصر الريان' },
  'footer.tagline': {
    en: 'For furnishings, decor and interior furniture',
    ar: 'للمفروشات والديكور والأثاث الداخلي',
  },
  'footer.chairs': { en: 'Seating chairs', ar: 'كراسي جلسات' },
  'footer.woodDecor': { en: 'Wood decor', ar: 'ديكورات أخشاب' },
  'footer.qatar': { en: 'State of Qatar', ar: 'دولة قطر' },
  'footer.copyright': { en: '© 2026 Al Rayan Palace', ar: '© 2026 قصر الريان' },
  'footer.instagram': { en: 'Instagram', ar: 'إنستغرام' },

  // ------------------------------------------------------------ admin login
  'login.eyebrow': { en: 'Admin', ar: 'لوحة التحكم' },
  'login.title': { en: 'Welcome back', ar: 'مرحباً بعودتك' },
  'login.username': { en: 'Username', ar: 'اسم المستخدم' },
  'login.usernamePlaceholder': { en: 'Enter your username', ar: 'أدخل اسم المستخدم' },
  'login.password': { en: 'Password', ar: 'كلمة المرور' },
  'login.passwordPlaceholder': { en: 'Enter your password', ar: 'أدخل كلمة المرور' },
  'login.showPassword': { en: 'Show password', ar: 'إظهار كلمة المرور' },
  'login.hidePassword': { en: 'Hide password', ar: 'إخفاء كلمة المرور' },
  'login.signingIn': { en: 'Signing in...', ar: 'جارٍ تسجيل الدخول...' },
  'login.signIn': { en: 'Sign in', ar: 'تسجيل الدخول' },
  'login.backToStore': { en: '← Back to store', ar: '← العودة إلى المتجر' },
  'login.validation': {
    en: 'Please enter username and password.',
    ar: 'يرجى إدخال اسم المستخدم وكلمة المرور.',
  },
  'auth.invalidCredentials': {
    en: 'Invalid username or password.',
    ar: 'اسم المستخدم أو كلمة المرور غير صحيحة.',
  },

  // ------------------------------------------------------------- admin home
  'dashboard.eyebrow': { en: 'Administration', ar: 'الإدارة' },
  'dashboard.title': { en: 'Dashboard', ar: 'لوحة التحكم' },
  'dashboard.welcome': { en: 'Welcome,', ar: 'مرحباً،' },
  'dashboard.catalog': { en: 'Catalog', ar: 'الكتالوج' },
  'dashboard.manageProducts': { en: 'Manage Products', ar: 'إدارة المنتجات' },
  'dashboard.manageProductsDescription': {
    en: 'Add, edit and delete furniture products.',
    ar: 'إضافة منتجات الأثاث وتعديلها وحذفها.',
  },

  // --------------------------------------------------------- admin products
  'products.title': { en: 'Products', ar: 'المنتجات' },
  'products.subtitle': { en: 'Manage your furniture catalog.', ar: 'إدارة كتالوج الأثاث لديك.' },
  'products.addProduct': { en: 'Add Product', ar: 'إضافة منتج' },
  'products.searchLabel': { en: 'Search products', ar: 'البحث في المنتجات' },
  'products.searchAria': {
    en: 'Search by product name, category, type or featured status',
    ar: 'البحث حسب اسم المنتج أو التصنيف أو النوع أو حالة الأكثر مبيعا',
  },
  'products.searchPlaceholder': {
    en: 'Name, category, type or featured',
    ar: 'الاسم أو التصنيف أو النوع أو الأكثر مبيعا',
  },
  'products.featuredLabel': { en: 'Featured', ar: 'الأكثر مبيعا' },
  'products.colProduct': { en: 'Product', ar: 'المنتج' },
  'products.colCategory': { en: 'Category', ar: 'التصنيف' },
  'products.colType': { en: 'Type', ar: 'النوع' },
  'products.colFeatured': { en: 'Featured', ar: 'الأكثر مبيعا' },
  'products.colActions': { en: 'Actions', ar: 'الإجراءات' },
  'products.paginationAria': { en: 'Products pagination', ar: 'تصفح المنتجات' },
  'products.empty': {
    en: 'No products match the current filters.',
    ar: 'لا توجد منتجات تطابق عوامل التصفية الحالية.',
  },
  'products.deleteTitle': { en: 'Delete product?', ar: 'حذف المنتج؟' },
  'products.deleteConfirm': {
    en: 'Are you sure you want to delete {title}?',
    ar: 'هل أنت متأكد من حذف {title}؟',
  },
  'products.deleteWarning': {
    en: 'This action cannot be undone.',
    ar: 'لا يمكن التراجع عن هذا الإجراء.',
  },

  // ------------------------------------------------------- admin product form
  'productForm.addTitle': { en: 'Add Product', ar: 'إضافة منتج' },
  'productForm.editTitle': { en: 'Edit Product', ar: 'تعديل منتج' },
  'productForm.addSubtitle': {
    en: 'Create a new product for the catalog.',
    ar: 'إنشاء منتج جديد للكتالوج.',
  },
  'productForm.editSubtitle': {
    en: 'Update product information and media.',
    ar: 'تعديل معلومات المنتج ووسائطه.',
  },
  'productForm.loading': { en: 'Loading product...', ar: 'جارٍ تحميل المنتج...' },
  'productForm.title': { en: 'Title', ar: 'العنوان' },
  'productForm.titlePlaceholder': { en: 'Modern Sofa', ar: 'كنب حديث' },
  'productForm.titleError': {
    en: 'Title is required and must be 120 characters or less.',
    ar: 'العنوان مطلوب ويجب ألا يتجاوز 120 حرفاً.',
  },
  'productForm.categoryError': {
    en: 'Choose a category for this product.',
    ar: 'اختر تصنيفاً لهذا المنتج.',
  },
  'productForm.categoriesLoading': { en: 'Loading categories...', ar: 'جارٍ تحميل التصنيفات...' },
  'productForm.instagramLabel': {
    en: 'Instagram reference URL (optional)',
    ar: 'رابط إنستغرام المرجعي (اختياري)',
  },
  'productForm.instagramPlaceholder': {
    en: 'https://www.instagram.com/p/...',
    ar: 'https://www.instagram.com/p/...',
  },
  'productForm.instagramHint': {
    en: 'Paste the Instagram post or reel that features this product.',
    ar: 'الصق رابط منشور أو فيديو إنستغرام يعرض هذا المنتج.',
  },
  'productForm.instagramError': {
    en: 'Enter a valid HTTPS Instagram URL.',
    ar: 'أدخل رابط إنستغرام صالحاً يبدأ بـ HTTPS.',
  },
  'productForm.description': { en: 'Description', ar: 'الوصف' },
  'productForm.descriptionPlaceholder': {
    en: 'Describe this furniture piece...',
    ar: 'صف هذه القطعة من الأثاث...',
  },
  'productForm.descriptionError': {
    en: 'Description must be 1000 characters or less.',
    ar: 'يجب ألا يتجاوز الوصف 1000 حرف.',
  },
  'productForm.featuredLabel': { en: 'Featured product', ar: 'الأكثر مبيعا' },
  'productForm.media': { en: 'Product media', ar: 'وسائط المنتج' },
  'productForm.mediaHint': {
    en: 'Choose 1–3 images across one or more selections, or choose one video. Each file can be up to 25MB.',
    ar: 'اختر صورة إلى 3 صور على دفعات، أو اختر فيديو واحداً. لا يتجاوز حجم الملف 25 ميجابايت.',
  },
  'productForm.filesSelected': {
    en: '{count} media file(s) selected.',
    ar: 'تم تحديد {count} ملف وسائط.',
  },
  'productForm.previewAlt': { en: 'Product image preview', ar: 'معاينة صورة المنتج' },
  'productForm.saving': { en: 'Saving...', ar: 'جارٍ الحفظ...' },
  'productForm.update': { en: 'Update Product', ar: 'تحديث المنتج' },
  'productForm.create': { en: 'Create Product', ar: 'إنشاء منتج' },
  'productForm.successUpdate': {
    en: 'Product updated successfully.',
    ar: 'تم تحديث المنتج بنجاح.',
  },
  'productForm.successCreate': {
    en: 'Product created successfully.',
    ar: 'تم إنشاء المنتج بنجاح.',
  },
  'productForm.mediaMixError': {
    en: 'Choose 1 to 3 images, or choose a single video. Do not mix media types.',
    ar: 'اختر صورة إلى 3 صور، أو فيديو واحداً. لا تخلط بين أنواع الوسائط.',
  },
  'productForm.mediaSizeError': {
    en: 'Each file must be 25MB or smaller.',
    ar: 'يجب ألا يتجاوز حجم كل ملف 25 ميجابايت.',
  },
  'productForm.mediaRequiredError': {
    en: 'Please select 1 to 3 images or one video.',
    ar: 'يرجى تحديد صورة إلى 3 صور أو فيديو واحد.',
  },
  'productForm.categoriesLoadError': {
    en: 'Unable to load categories. Please refresh and try again.',
    ar: 'تعذر تحميل التصنيفات. يرجى تحديث الصفحة والمحاولة مرة أخرى.',
  },

  // ------------------------------------------------------ admin categories
  'categories.title': { en: 'Categories', ar: 'التصنيفات' },
  'categories.subtitle': {
    en: 'Manage the storefront taxonomy, visibility, ordering and category images.',
    ar: 'إدارة تصنيفات المتجر وظهورها وترتيبها وصورها.',
  },
  'categories.addCardTitle': { en: 'Add category', ar: 'إضافة تصنيف' },
  'categories.namePlaceholder': { en: 'Category name', ar: 'اسم التصنيف' },
  'categories.parent': { en: 'Parent', ar: 'الرئيسي' },
  'categories.mainCategory': { en: 'Main category', ar: 'تصنيف رئيسي' },
  'categories.iconKey': { en: 'Icon key', ar: 'مفتاح الأيقونة' },
  'categories.addCategory': { en: 'Add Category', ar: 'إضافة تصنيف' },
  'categories.nameRequiredLong': {
    en: 'Category name is required and must be 80 characters or less.',
    ar: 'اسم التصنيف مطلوب ويجب ألا يتجاوز 80 حرفاً.',
  },
  'categories.editTitle': { en: 'Edit {name}', ar: 'تعديل {name}' },
  'categories.legacyAliases': {
    en: 'Legacy aliases (comma separated)',
    ar: 'الأسماء السابقة (يفصل بينها بفاصلة)',
  },
  'categories.aliasesLabel': { en: 'Aliases:', ar: 'الأسماء السابقة:' },
  'categories.aliasConflicts': { en: 'Alias conflicts', ar: 'تعارضات الأسماء السابقة' },
  'categories.aliasConflictsDescription': {
    en: 'These values match more than one category. Choose the correct category or dismiss the conflict.',
    ar: 'تطابق هذه القيم أكثر من تصنيف. اختر التصنيف الصحيح أو تجاهل التعارض.',
  },
  'categories.assignToCategory': { en: 'Assign to {name}', ar: 'تعيين إلى {name}' },
  'categories.fallbackCategory': { en: 'category', ar: 'تصنيف' },
  'categories.dismiss': { en: 'Dismiss', ar: 'تجاهل' },
  'categories.loading': { en: 'Loading categories...', ar: 'جارٍ تحميل التصنيفات...' },
  'categories.empty': {
    en: 'No categories yet. Add the first category above.',
    ar: 'لا توجد تصنيفات بعد. أضف التصنيف الأول أعلاه.',
  },
  'categories.colCategory': { en: 'Category', ar: 'التصنيف' },
  'categories.colParent': { en: 'Parent', ar: 'الرئيسي' },
  'categories.colProducts': { en: 'Products', ar: 'المنتجات' },
  'categories.colStatus': { en: 'Status', ar: 'الحالة' },
  'categories.colOrder': { en: 'Order', ar: 'الترتيب' },
  'categories.colActions': { en: 'Actions', ar: 'الإجراءات' },
  'categories.archived': { en: 'Archived', ar: 'مؤرشف' },
  'categories.active': { en: 'Active', ar: 'نشط' },
  'categories.inactive': { en: 'Inactive', ar: 'غير نشط' },
  'categories.moveUp': { en: 'Move category up', ar: 'تحريك التصنيف للأعلى' },
  'categories.moveDown': { en: 'Move category down', ar: 'تحريك التصنيف للأسفل' },
  'categories.uploading': { en: 'Uploading...', ar: 'جارٍ الرفع...' },
  'categories.removeImage': { en: 'Remove image', ar: 'إزالة الصورة' },
  'categories.deactivate': { en: 'Deactivate', ar: 'إلغاء التنشيط' },
  'categories.activate': { en: 'Activate', ar: 'تنشيط' },
  'categories.archive': { en: 'Archive', ar: 'أرشفة' },
  'categories.restore': { en: 'Restore', ar: 'استعادة' },
  'categories.deleteBlocked': {
    en: 'Move or delete its products/children first',
    ar: 'انقل أو احذف منتجاته وتصنيفاته الفرعية أولاً',
  },
  'categories.deleteCategory': { en: 'Delete category', ar: 'حذف التصنيف' },
  'categories.nameRequired': { en: 'Category name is required.', ar: 'اسم التصنيف مطلوب.' },
  'categories.nameTooLong': {
    en: 'Category name must be 80 characters or less.',
    ar: 'يجب ألا يتجاوز اسم التصنيف 80 حرفاً.',
  },
  'categories.iconRequired': { en: 'Icon key is required.', ar: 'مفتاح الأيقونة مطلوب.' },
  'categories.iconTooLong': {
    en: 'Icon key must be 60 characters or less.',
    ar: 'يجب ألا يتجاوز مفتاح الأيقونة 60 حرفاً.',
  },
  'categories.confirmDelete': {
    en: 'Delete "{name}" permanently? This cannot be undone.',
    ar: 'حذف "{name}" نهائياً؟ لا يمكن التراجع عن هذا الإجراء.',
  },
  'categories.parentFallback': { en: '—', ar: '—' },

  // ------------------------------------------------- admin unassigned page
  'unassigned.description': {
    en: '{count} product(s) need a category.',
    ar: '{count} منتج يحتاج إلى تصنيف.',
  },
  'unassigned.manageCategories': { en: 'Manage Categories', ar: 'إدارة التصنيفات' },
  'unassigned.searchLabel': {
    en: 'Search unassigned products',
    ar: 'البحث في المنتجات غير المصنفة',
  },
  'unassigned.searchPlaceholder': {
    en: 'Title or legacy category',
    ar: 'العنوان أو التصنيف القديم',
  },
  'unassigned.selected': { en: '{count} selected', ar: 'تم تحديد {count}' },
  'unassigned.assigning': { en: 'Assigning...', ar: 'جارٍ التعيين...' },
  'unassigned.assignSelected': { en: 'Assign Selected', ar: 'تعيين المحدد' },
  'unassigned.loading': {
    en: 'Loading unassigned products...',
    ar: 'جارٍ تحميل المنتجات غير المصنفة...',
  },
  'unassigned.empty': {
    en: 'All products are assigned to a category.',
    ar: 'كل المنتجات معينة إلى تصنيف.',
  },
  'unassigned.selectAll': {
    en: 'Select all products on this page',
    ar: 'تحديد كل المنتجات في هذه الصفحة',
  },
  'unassigned.colProduct': { en: 'Product', ar: 'المنتج' },
  'unassigned.colLegacyCategory': { en: 'Legacy category', ar: 'التصنيف القديم' },
  'unassigned.colSuggestion': { en: 'Suggestion', ar: 'الاقتراح' },
  'unassigned.selectProduct': { en: 'Select {title}', ar: 'تحديد {title}' },
  'unassigned.useSuggestion': { en: 'Use {name}', ar: 'استخدام {name}' },
  'unassigned.noSuggestion': { en: 'No suggestion', ar: 'لا يوجد اقتراح' },
  'unassigned.assignedNotice': {
    en: '{assigned} product(s) assigned to {category}. {skipped} already assigned.',
    ar: 'تم تعيين {assigned} منتج إلى {category}. {skipped} معين بالفعل.',
  },

  // ---------------------------------------------- admin errors and notices
  'adminError.loadProducts': { en: 'Failed to load products.', ar: 'تعذر تحميل المنتجات.' },
  'adminError.loadProductCategories': {
    en: 'Failed to load product categories.',
    ar: 'تعذر تحميل تصنيفات المنتجات.',
  },
  'adminError.loadProduct': { en: 'Failed to load product.', ar: 'تعذر تحميل المنتج.' },
  'adminError.saveProduct': { en: 'Failed to save product.', ar: 'تعذر حفظ المنتج.' },
  'adminError.deleteProduct': { en: 'Failed to delete product.', ar: 'تعذر حذف المنتج.' },
  'adminError.loadCategories': { en: 'Failed to load categories.', ar: 'تعذر تحميل التصنيفات.' },
  'adminError.categoryAction': { en: 'The category action failed.', ar: 'فشل إجراء التصنيف.' },
  'adminError.loadUnassigned': {
    en: 'Failed to load unassigned products.',
    ar: 'تعذر تحميل المنتجات غير المصنفة.',
  },
  'adminError.loadCategoryOptions': {
    en: 'Failed to load category options.',
    ar: 'تعذر تحميل خيارات التصنيفات.',
  },
  'adminError.assignCategory': { en: 'Failed to assign category.', ar: 'تعذر تعيين التصنيف.' },

  'notice.categoryCreated': { en: 'Category created.', ar: 'تم إنشاء التصنيف.' },
  'notice.categoryUpdated': { en: 'Category updated.', ar: 'تم تحديث التصنيف.' },
  'notice.categoryActivated': { en: 'Category activated.', ar: 'تم تنشيط التصنيف.' },
  'notice.categoryDeactivated': { en: 'Category deactivated.', ar: 'تم إلغاء تنشيط التصنيف.' },
  'notice.categoryArchived': { en: 'Category archived.', ar: 'تم أرشفة التصنيف.' },
  'notice.categoryRestored': { en: 'Category restored.', ar: 'تمت استعادة التصنيف.' },
  'notice.categoryDeleted': { en: 'Category deleted.', ar: 'تم حذف التصنيف.' },
  'notice.categoryOrderSaved': { en: 'Category order saved.', ar: 'تم حفظ ترتيب التصنيفات.' },
  'notice.categoryImageUpdated': { en: 'Category image updated.', ar: 'تم تحديث صورة التصنيف.' },
  'notice.categoryImageRemoved': { en: 'Category image removed.', ar: 'تمت إزالة صورة التصنيف.' },
  'notice.aliasResolved': { en: 'Alias conflict resolved.', ar: 'تم حل تعارض الاسم السابق.' },
  'notice.aliasDismissed': { en: 'Alias conflict dismissed.', ar: 'تم تجاهل تعارض الاسم السابق.' },

  // --------------------------------------------------------- API / generic
  'api.connectionError': {
    en: 'Unable to connect to the service. Check your connection and try again.',
    ar: 'تعذر الاتصال بالخدمة. تحقق من اتصالك وحاول مرة أخرى.',
  },
  'api.unknownError': {
    en: 'Something went wrong. Please try again.',
    ar: 'حدث خطأ ما. يرجى المحاولة مرة أخرى.',
  },
  'api.unauthorized': {
    en: 'You are not authorized to perform this action.',
    ar: 'غير مصرح لك بتنفيذ هذا الإجراء.',
  },
  'api.notFound': {
    en: 'The requested item was not found.',
    ar: 'لم يتم العثور على العنصر المطلوب.',
  },
  'api.serverError': {
    en: 'The service is temporarily unavailable. Please try again.',
    ar: 'الخدمة غير متاحة مؤقتاً. يرجى المحاولة مرة أخرى.',
  },
  'api.validationError': {
    en: 'Please check the entered values and try again.',
    ar: 'يرجى التحقق من القيم المدخلة والمحاولة مرة أخرى.',
  },
  'api.rateLimited': {
    en: 'Too many requests. Please try again shortly.',
    ar: 'طلبات كثيرة جداً. يرجى المحاولة بعد قليل.',
  },
} as const satisfies Record<string, Record<Language, string>>;

export type TranslationKey = keyof typeof TRANSLATIONS;

export type TranslationParams = Record<string, string | number>;

/** A translation key plus its parameters, so messages re-render on language change. */
export interface LocalizedMessage {
  key: TranslationKey;
  params?: TranslationParams;
}

export function localized(key: TranslationKey, params?: TranslationParams): LocalizedMessage {
  return params ? { key, params } : { key };
}

export function translate(
  language: Language,
  key: TranslationKey,
  params?: TranslationParams,
): string {
  let text: string = TRANSLATIONS[key][language];

  if (params) {
    for (const [name, value] of Object.entries(params)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }

  return text;
}
