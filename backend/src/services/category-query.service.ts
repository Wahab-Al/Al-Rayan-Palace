import mongoose, { type QueryFilter } from 'mongoose';

import Category, { type ICategory } from '../models/category.js';
import CategoryAlias from '../models/categoryAlias.js';
import CategoryAliasConflict from '../models/category-alias-conflict.js';
import type { IProduct } from '../models/product.js';
import { normalizeCategoryValue } from './normalization.service.js';

export interface ActiveCategoryContext {
  categories: ICategory[];
  aliasesByCategory: Map<string, string[]>;
  activeAliasValues: string[];
  activeLegacyRawValues: string[];
  conflictValues: string[];
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

/**
 * Loads the active taxonomy and alias registry used to build public product
 * filters. Pending conflicts are deliberately excluded from automatic
 * matching so their products remain visible in the unclassified listing.
 */
export async function loadActiveCategoryContext(): Promise<ActiveCategoryContext> {
  const categories = await Category.find({ isActive: true, archived: false }).lean();
  const categoryIds = categories.map((category) => category._id);

  const [aliases, conflicts] = await Promise.all([
    CategoryAlias.find({ categoryId: { $in: categoryIds } }).lean(),
    CategoryAliasConflict.find({ conflictStatus: 'pending' }).lean(),
  ]);

  const conflictValues = unique(conflicts.map((conflict) => conflict.normalizedValue));
  const conflictSet = new Set(conflictValues);
  const aliasesByCategory = new Map<string, string[]>();

  for (const alias of aliases) {
    if (conflictSet.has(alias.alias)) {
      continue;
    }

    const key = alias.categoryId.toString();
    const categoryAliases = aliasesByCategory.get(key) ?? [];
    categoryAliases.push(alias.alias);
    aliasesByCategory.set(key, categoryAliases);
  }

  const activeAliasValues = unique([...aliasesByCategory.values()].flat());
  const activeLegacyRawValues = unique(
    categories.flatMap((category) => [category.name, ...category.legacyCategoryValues]),
  );

  return {
    categories,
    aliasesByCategory,
    activeAliasValues,
    activeLegacyRawValues,
    conflictValues,
  };
}

function unassignedProductCondition(): QueryFilter<IProduct> {
  return {
    $or: [{ categoryId: { $exists: false } }, { categoryId: null }],
  };
}

function escapeSearchText(value: string): string {
  return value
    .replace(/[.*+?^$()|[\]\\]/g, '\\$&')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}');
}

/**
 * Builds the combined public filter for a category.
 *
 * It includes products canonically assigned to the category plus unassigned
 * legacy products that have one valid alias/legacy-name match. Products
 * assigned to another category are never included.
 */
export function buildCategoryProductFilter(
  category: Pick<ICategory, '_id' | 'name' | 'legacyCategoryValues'>,
  context: ActiveCategoryContext,
): QueryFilter<IProduct> {
  const aliases = context.aliasesByCategory.get(category._id.toString()) ?? [];
  const conflictSet = new Set(context.conflictValues);
  const legacyRawValues = unique([category.name, ...category.legacyCategoryValues]).filter(
    (value) => !conflictSet.has(normalizeCategoryValue(value)),
  );

  const legacyMatch: QueryFilter<IProduct> = {
    $or: [
      { categoryNormalized: { $in: aliases } },
      { categoryNormalized: { $exists: false }, category: { $in: legacyRawValues } },
      { categoryNormalized: null, category: { $in: legacyRawValues } },
    ],
  };

  return {
    $or: [
      { categoryId: category._id },
      {
        $and: [unassignedProductCondition(), legacyMatch],
      },
    ],
  };
}

/**
 * Builds the public unclassified filter.
 *
 * A product is unclassified when it has no canonical categoryId and either:
 * - its normalized category is not a valid active alias;
 * - its legacy category has no active exact match;
 * - its normalized category belongs to a pending alias conflict; or
 * - its only alias points at an inactive/archived category.
 */
export function buildUnclassifiedProductFilter(
  context: ActiveCategoryContext,
): QueryFilter<IProduct> {
  return {
    $and: [
      unassignedProductCondition(),
      {
        $or: [
          { categoryNormalized: { $in: context.conflictValues } },
          { categoryNormalized: { $type: 'string', $nin: context.activeAliasValues } },
          {
            categoryNormalized: { $exists: false },
            category: { $nin: context.activeLegacyRawValues },
          },
          {
            categoryNormalized: null,
            category: { $nin: context.activeLegacyRawValues },
          },
        ],
      },
    ],
  };
}

/**
 * Builds the filter for a main category page. Main categories include their
 * direct children so a parent listing never hides products assigned to a
 * subcategory.
 */
export function buildCategoryTreeProductFilter(
  category: Pick<ICategory, '_id' | 'name' | 'legacyCategoryValues'>,
  children: Array<Pick<ICategory, '_id' | 'name' | 'legacyCategoryValues'>>,
  context: ActiveCategoryContext,
): QueryFilter<IProduct> {
  const filters = [category, ...children].map((item) => buildCategoryProductFilter(item, context));

  return filters.length === 1 ? filters[0]! : { $or: filters };
}

/** All products without a canonical category, regardless of legacy match. */
export function buildUnassignedProductFilter(): QueryFilter<IProduct> {
  return unassignedProductCondition();
}

/**
 * Resolves a public category from a slug or ObjectId. Only active,
 * non-archived categories are returned.
 */
export async function findPublicCategory(value: string): Promise<ICategory | null> {
  const slug = value.trim();

  if (!slug) {
    return null;
  }

  const query: QueryFilter<ICategory> = mongoose.isValidObjectId(slug)
    ? { $or: [{ slug }, { _id: new mongoose.Types.ObjectId(slug) }] }
    : { slug };

  return Category.findOne({
    ...query,
    isActive: true,
    archived: false,
  }).lean();
}

/** Adds a bounded, escaped title/category search to an existing filter. */
export function withProductSearch(
  filter: QueryFilter<IProduct>,
  search: string,
): QueryFilter<IProduct> {
  const trimmed = search.trim().slice(0, 120);

  if (!trimmed) {
    return filter;
  }

  const expression = new RegExp(escapeSearchText(trimmed), 'i');

  return {
    $and: [filter, { $or: [{ title: expression }, { category: expression }] }],
  };
}
