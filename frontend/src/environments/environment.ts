import type { StoreContactConfig } from '../app/core/config/store-info';

export const environment = {
  production: false,
  apiUrl: 'http://localhost:5000/api',

  // Get in Touch contact list. Phone links open a WhatsApp chat with each contact.
  storeContacts: [
    {
      id: 'contact-1',
      nameKey: 'contact.nameAdelSaleh',
      phone: '+974 30666301',
    },
    {
      id: 'contact-2',
      nameKey: 'contact.nameAmerSaleh',
      phone: '+974 30580001',
    },
    {
      id: 'contact-3',
      nameKey: 'contact.nameAdhamSaleh',
      phone: '+974 66575789',
    },
  ] satisfies readonly StoreContactConfig[],

  whatsapp: {
    primary: '+905350877900',
    additional: [],
  },

  instagramProfileUrl: 'https://www.instagram.com/alrayan_palacee/',

  // Only the verified city and country are available; Zone/Street/Building are not supplied.
  storeAddress: 'Doha, Qatar',
  // Exact location supplied by the client. Only this fixed URL is trusted for the iframe.
  storeLocationEmbedUrl: 'https://www.google.com/maps?q=25.1848889,51.4303333&output=embed',
  storeLocationUrl: 'https://maps.app.goo.gl/vixKMw6ypZJYLMiY8?g_st=ig',
};
