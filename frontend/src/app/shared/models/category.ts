import type { Product } from './product';

export interface CategoryImage {
  url: string;
}

export interface CategoryTreeNode {
  id: string;
  name: string;
  slug: string;
  iconKey: string;
  image?: CategoryImage;
  children: CategoryTreeNode[];
  productCount: number;
}

export interface CategoryTreeResponse {
  categories: CategoryTreeNode[];
}

export interface CategoryParent {
  id: string;
  name: string;
  slug: string;
}

export interface CategoryDetail {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  parent: CategoryParent | null;
  iconKey: string;
  image?: CategoryImage;
  legacyCategoryValues: string[];
  productCount: number;
  children: CategoryTreeNode[];
}

export interface CategoryDetailResponse {
  category: CategoryDetail;
}

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
  archived: boolean;
  iconKey: string;
  image?: CategoryImage;
  legacyCategoryValues: string[];
  lifecycleVersion: number;
  productCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminCategoryListResponse {
  categories: AdminCategory[];
}

export interface CategoryAliasConflict {
  id: string;
  normalizedValue: string;
  candidateCategoryIds: string[];
  candidateCategoryNames: string[];
  conflictStatus: 'pending' | 'resolved';
  reviewStatus: 'unreviewed' | 'reviewed';
  createdAt?: string;
  updatedAt?: string;
}

export interface CategoryAliasConflictListResponse {
  conflicts: CategoryAliasConflict[];
}

export interface UnassignedProduct extends Product {
  suggestedCategory?: {
    id: string;
    name: string;
  };
}

export interface UnassignedProductListResponse {
  items: UnassignedProduct[];
  total: number;
  page: number;
  pages: number;
}

export interface BulkAssignCategoryResponse {
  assigned: number;
  matched: number;
  skipped: number;
  category: {
    id: string;
    name: string;
  };
}
