import { Routes } from '@angular/router';

import { adminGuard } from './core/guards/admin.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/catalog/pages/home/home').then((m) => m.Home),
  },

  {
    path: 'categories/:parentSlug/:childSlug',
    loadComponent: () =>
      import('./features/catalog/pages/category/category').then((m) => m.CategoryPage),
  },
  {
    path: 'categories/:slug',
    loadComponent: () =>
      import('./features/catalog/pages/category/category').then((m) => m.CategoryPage),
  },

  {
    path: 'unclassified',
    loadComponent: () =>
      import('./features/catalog/pages/unclassified/unclassified').then((m) => m.UnclassifiedPage),
  },

  {
    path: 'products/:id',
    loadComponent: () =>
      import('./features/catalog/pages/product-details/product-details').then(
        (m) => m.ProductDetail,
      ),
  },

  {
    path: 'admin/login',
    loadComponent: () => import('./features/admin/pages/login/login').then((m) => m.Login),
  },

  {
    path: 'admin',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./features/admin/pages/dashboard/dashboard').then((m) => m.Dashboard),
  },

  {
    path: 'admin/products/new',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./features/admin/pages/product-form/product-form').then((m) => m.ProductForm),
  },

  {
    path: 'admin/products/:id/edit',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./features/admin/pages/product-form/product-form').then((m) => m.ProductForm),
  },

  {
    path: 'admin/products/unassigned',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./features/admin/pages/unassigned-products/unassigned-products').then(
        (m) => m.UnassignedProducts,
      ),
  },

  {
    path: 'admin/products',
    canActivate: [adminGuard],
    loadComponent: () => import('./features/admin/pages/products/products').then((m) => m.Products),
  },

  {
    path: 'admin/categories',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./features/admin/pages/categories/categories').then((m) => m.Categories),
  },

  {
    path: '**',
    redirectTo: '',
  },
];
