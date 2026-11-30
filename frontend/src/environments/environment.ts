import type { StoreContactConfig } from '../app/core/config/store-info';

export const environment = {
  production: false,
  apiUrl: 'http://localhost:5000/api',

  // The first two numbers are already published in the site footer. The names
  // and the third number are placeholders until the business supplies them.
  storeContacts: [
    {
      id: 'contact-1',
      nameKey: 'contact.namePlaceholder1',
      namePlaceholder: true,
      phone: '30580001',
    },
    {
      id: 'contact-2',
      nameKey: 'contact.namePlaceholder2',
      namePlaceholder: true,
      phone: '66624024',
    },
    {
      id: 'contact-3',
      nameKey: 'contact.namePlaceholder3',
      namePlaceholder: true,
      phoneKey: 'contact.phonePlaceholder',
    },
  ] satisfies readonly StoreContactConfig[],

  whatsapp: {
    primary: '+905350877900',
    additional: [],
  },

  instagramProfileUrl: 'https://www.instagram.com/alrayan_palacee/',

  // Exact location supplied by the client. Only this fixed URL is trusted for the iframe.
  storeLocationEmbedUrl: 'https://www.google.com/maps?q=25.1848889,51.4303333&output=embed',
  storeLocationUrl: 'https://maps.app.goo.gl/vixKMw6ypZJYLMiY8?g_st=ig',
};
