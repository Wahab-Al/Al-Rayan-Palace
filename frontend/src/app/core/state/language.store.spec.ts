import { TestBed } from '@angular/core/testing';

import { LanguageStore } from './language.store';

describe('LanguageStore', () => {
  beforeEach(() => {
    window.localStorage.clear();
    TestBed.resetTestingModule();
  });

  function createStore(): InstanceType<typeof LanguageStore> {
    TestBed.configureTestingModule({});
    return TestBed.inject(LanguageStore);
  }

  it('uses English as the default language on the first visit', () => {
    const store = createStore();

    expect(store.language()).toBe('en');
    expect(store.t('header.home')).toBe('Home');
    expect(store.t('category.count', { count: 3 })).toBe('3 products in this category');
  });

  it('changes the interface language when AR is selected and persists it', () => {
    const store = createStore();

    store.setLanguage('ar');

    expect(store.language()).toBe('ar');
    expect(store.t('header.home')).toBe('الرئيسية');
    expect(store.t('category.count', { count: 3 })).toBe('3 منتج في هذا التصنيف');
    expect(window.localStorage.getItem('alrayan-language')).toBe('ar');
    expect(document.documentElement.getAttribute('lang')).toBe('ar');
  });

  it('changes the interface language back when EN is selected', () => {
    const store = createStore();
    store.setLanguage('ar');

    store.setLanguage('en');

    expect(store.language()).toBe('en');
    expect(store.t('header.home')).toBe('Home');
    expect(window.localStorage.getItem('alrayan-language')).toBe('en');
  });

  it('restores the selected language after a reload', () => {
    createStore().setLanguage('ar');

    TestBed.resetTestingModule();
    const reloadedStore = createStore();

    expect(reloadedStore.language()).toBe('ar');
    expect(reloadedStore.t('hero.secondLine')).toBe('أسلوبك');
  });

  it('falls back to the default language for an invalid stored value', () => {
    window.localStorage.setItem('alrayan-language', 'fr');

    expect(createStore().language()).toBe('en');
  });

  it('never changes the global layout direction', () => {
    const store = createStore();

    store.setLanguage('ar');

    expect(document.documentElement.getAttribute('dir')).not.toBe('rtl');
  });
});
