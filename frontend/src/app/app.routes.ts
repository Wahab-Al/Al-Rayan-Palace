import { Routes } from '@angular/router';

import { adminGateGuard } from './core/guards/admin-gate.guard';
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
    // The gate runs before any admin child, including the login page.
    path: 'admin',
    canActivateChild: [adminGateGuard],
    runGuardsAndResolvers: 'always',
    children: [
      {
        path: 'login',
        loadComponent: () => import('./features/admin/pages/login/login').then((m) => m.Login),
      },

      {
        path: '',
        pathMatch: 'full',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/pages/dashboard/dashboard').then((m) => m.Dashboard),
      },

      {
        path: 'products/new',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/pages/product-form/product-form').then((m) => m.ProductForm),
      },

      {
        path: 'products/:id/edit',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/pages/product-form/product-form').then((m) => m.ProductForm),
      },

      {
        path: 'products/unassigned',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/pages/unassigned-products/unassigned-products').then(
            (m) => m.UnassignedProducts,
          ),
      },

      {
        path: 'products',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/pages/products/products').then((m) => m.Products),
      },

      {
        path: 'categories',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/pages/categories/categories').then((m) => m.Categories),
      },
    ],
  },

  {
    path: '**',
    redirectTo: '',
  },
];
