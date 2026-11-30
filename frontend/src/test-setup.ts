import { beforeEach } from 'vitest';

// Each spec starts from the default UI language, independent of test order.
beforeEach(() => {
  window.localStorage.removeItem('alrayan-language');
  document.documentElement.setAttribute('lang', 'en');
  document.documentElement.setAttribute('dir', 'ltr');
});
