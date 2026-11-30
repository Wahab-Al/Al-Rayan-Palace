import type { RequestHandler } from 'express';
import mongoose from 'mongoose';

import Category, { type ICategory } from '../models/category.js';
import CategoryAlias from '../models/categoryAlias.js';
import CategoryAliasConflict, {
  type ICategoryAliasConflict,
} from '../models/category-alias-conflict.js';
import Product from '../models/product.js';
import { normalizeCategoryValue } from '../services/normalization.service.js';
import {
  clearCategoryAliases,
  reserveCategoryAliases,
  type AliasReservationResult,
} from '../services/category-alias.service.js';
import { recordConflict } from '../services/category-alias-conflict.service.js';
import {
  buildCategoryProductFilter,
  buildCategoryTreeProductFilter,
  loadActiveCategoryContext,
  type ActiveCategoryContext,
} from '../services/category-query.service.js';
import { CATEGORY_MEDIA_FOLDER, deleteMedia, uploadMedia } from '../services/cloudinary.service.js';

type CategoryDocument = mongoose.HydratedDocument<ICategory>;
type CategoryLean = ICategory & { _id: mongoose.Types.ObjectId };
type ConflictLean = ICategoryAliasConflict & { _id: mongoose.Types.ObjectId };

type CategoryTree = {
  id: string;
  name: string;
  slug: string;
  iconKey: string;
  image?: { url: string };
  children: CategoryTree[];
  productCount: number;
};

type PublicCategorySummary = {
  id: string;
  name: string;
  slug: string;
};

const MAX_CATEGORY_NAME_LENGTH = 80;
const MAX_LEGACY_VALUES = 20;

function parseObjectId(value: unknown): mongoose.Types.ObjectId | null {
  if (typeof value !== 'string' || !mongoose.isValidObjectId(value)) {
    return null;
  }

  return new mongoose.Types.ObjectId(value);
}

function imageResponse(category: Pick<ICategory, 'image'>): { image?: { url: string } } {
  return category.image?.url ? { image: { url: category.image.url } } : {};
}

function slugify(name: string): string {
  return name
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\u0600-\u06ff-]/g, '');
}

async function uniqueSlug(
  baseSlug: string,
  session: mongoose.ClientSession | null,
): Promise<string> {
  const fallback = baseSlug || `category-${Date.now().toString(36)}`;
  let slug = fallback;
  let counter = 1;

  while (await Category.exists({ slug }).session(session)) {
    slug = `${fallback}-${counter}`;
    counter += 1;
  }

  return slug;
}

function validateName(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return null;
  }

  const trimmed = value.trim();

  return trimmed.length <= MAX_CATEGORY_NAME_LENGTH ? trimmed : null;
}

function validateLegacyValues(value: unknown): string[] | null {
  if (value === undefined) {
    return null;
  }

  if (!Array.isArray(value) || value.length > MAX_LEGACY_VALUES) {
    return null;
  }

  const result: string[] = [];
  const seen = new Set<string>();

  for (const entry of value) {
    if (typeof entry !== 'string') {
      return null;
    }

    const trimmed = entry.trim();

    if (!trimmed || trimmed.length > MAX_CATEGORY_NAME_LENGTH) {
      return null;
    }

    const normalized = normalizeCategoryValue(trimmed);

    if (!seen.has(normalized)) {
      seen.add(normalized);
      result.push(trimmed);
    }
  }

  return result;
}

function mapTreeCategory(
  category: CategoryLean,
  productCount: number,
  children: CategoryTree[] = [],
): CategoryTree {
  return {
    id: category._id.toString(),
    name: category.name,
    slug: category.slug,
    iconKey: category.iconKey,
    ...imageResponse(category),
    children,
    productCount,
  };
}

function mapAdminCategory(category: CategoryLean, productCount: number) {
  return {
    id: category._id.toString(),
    name: category.name,
    slug: category.slug,
    parentId: category.parentId?.toString() ?? null,
    sortOrder: category.sortOrder,
    isActive: category.isActive,
    archived: category.archived,
    iconKey: category.iconKey,
    ...imageResponse(category),
    legacyCategoryValues: category.legacyCategoryValues,
    lifecycleVersion: category.lifecycleVersion,
    productCount,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  };
}

function conflictCandidates(conflicts: AliasReservationResult[]) {
  return conflicts
    .filter(
      (
        conflict,
      ): conflict is AliasReservationResult & {
        conflict: NonNullable<AliasReservationResult['conflict']>;
      } => Boolean(conflict.conflict),
    )
    .map((conflict) => conflict.conflict);
}

async function persistConflicts(conflicts: AliasReservationResult[]): Promise<void> {
  for (const conflict of conflictCandidates(conflicts)) {
    await recordConflict(
      conflict.normalizedValue,
      conflict.candidateCategoryIds,
      conflict.candidateCategoryNames,
    );
  }
}

function abortIfActive(session: mongoose.ClientSession): Promise<void> {
  if (!session.inTransaction()) {
    return Promise.resolve();
  }

  return session.abortTransaction().catch(() => undefined);
}

function countCategoryProducts(
  category: CategoryLean,
  context: ActiveCategoryContext,
): Promise<number> {
  return Product.countDocuments(buildCategoryProductFilter(category, context)).maxTimeMS(5000);
}

function countCategoryTreeProducts(
  category: CategoryLean,
  children: CategoryLean[],
  context: ActiveCategoryContext,
): Promise<number> {
  return Product.countDocuments(
    buildCategoryTreeProductFilter(category, children, context),
  ).maxTimeMS(5000);
}

/**
 * GET /api/categories
 * Returns active main categories with their active children, ordered by sortOrder.
 */
export const getPublicCategories: RequestHandler = async (_req, res) => {
  try {
    const context = await loadActiveCategoryContext();
    const mains = context.categories
      .filter((category) => !category.parentId)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'ar'));

    const childrenByParent = new Map<string, CategoryLean[]>();

    for (const category of context.categories) {
      if (!category.parentId) {
        continue;
      }

      const key = category.parentId.toString();
      const children = childrenByParent.get(key) ?? [];
      children.push(category);
      childrenByParent.set(key, children);
    }

    const result: CategoryTree[] = await Promise.all(
      mains.map(async (main) => {
        const children = (childrenByParent.get(main._id.toString()) ?? []).sort(
          (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'ar'),
        );

        const [mainCount, childCounts] = await Promise.all([
          countCategoryTreeProducts(main, children, context),
          Promise.all(children.map((child) => countCategoryProducts(child, context))),
        ]);

        return mapTreeCategory(
          main,
          mainCount,
          children.map((child, index) => mapTreeCategory(child, childCounts[index] ?? 0)),
        );
      }),
    );

    res.json({ categories: result });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

/**
 * GET /api/categories/:slug
 * Returns a single public category with its children and parent breadcrumb.
 */
export const getCategoryBySlug: RequestHandler = async (req, res) => {
  try {
    const slug = typeof req.params.slug === 'string' ? req.params.slug.trim() : '';

    if (!slug || slug.length > 120) {
      res.status(404).json({ message: 'Category not found' });
      return;
    }

    const context = await loadActiveCategoryContext();
    const category = context.categories.find(
      (candidate) =>
        candidate.slug === slug ||
        (mongoose.isValidObjectId(slug) && candidate._id.toString() === slug),
    );

    if (!category) {
      res.status(404).json({ message: 'Category not found' });
      return;
    }

    let parent: PublicCategorySummary | null = null;

    if (category.parentId) {
      const parentCategory = context.categories.find(
        (candidate) => candidate._id.toString() === category.parentId?.toString(),
      );

      if (!parentCategory) {
        res.status(404).json({ message: 'Category not found' });
        return;
      }

      parent = {
        id: parentCategory._id.toString(),
        name: parentCategory.name,
        slug: parentCategory.slug,
      };
    }

    const children = category.parentId
      ? []
      : context.categories
          .filter((candidate) => candidate.parentId?.toString() === category._id.toString())
          .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'ar'));

    const [productCount, childCounts] = await Promise.all([
      countCategoryTreeProducts(category, children, context),
      Promise.all(children.map((child) => countCategoryProducts(child, context))),
    ]);

    res.json({
      category: {
        id: category._id.toString(),
        name: category.name,
        slug: category.slug,
        parentId: category.parentId?.toString() ?? null,
        parent,
        iconKey: category.iconKey,
        ...imageResponse(category),
        legacyCategoryValues: category.legacyCategoryValues,
        productCount,
        children: children.map((child, index) => mapTreeCategory(child, childCounts[index] ?? 0)),
      },
    });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

/**
 * GET /api/admin/categories
 * Lists every category, including inactive and archived ones.
 */
export const getAdminCategories: RequestHandler = async (_req, res) => {
  try {
    const categories = (await Category.find()
      .sort({ parentId: 1, sortOrder: 1, name: 1 })
      .lean()) as CategoryLean[];

    const counts = await Promise.all(
      categories.map((category) =>
        Product.countDocuments({ categoryId: category._id }).maxTimeMS(5000),
      ),
    );

    res.json({
      categories: categories.map((category, index) =>
        mapAdminCategory(category, counts[index] ?? 0),
      ),
    });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

/**
 * POST /api/admin/categories
 * Creates a main category or a direct child category.
 */
export const createCategory: RequestHandler = async (req, res) => {
  const name = validateName(req.body?.name);
  const iconKey =
    typeof req.body?.iconKey === 'string' && req.body.iconKey.trim()
      ? req.body.iconKey.trim().slice(0, 60)
      : 'default-category';
  const rawParentId = req.body?.parentId;
  const parentId =
    rawParentId === undefined || rawParentId === null || rawParentId === ''
      ? null
      : parseObjectId(rawParentId);

  if (!name) {
    res
      .status(400)
      .json({ message: 'Category name is required and must be 80 characters or less' });
    return;
  }

  if (rawParentId !== undefined && rawParentId !== null && rawParentId !== '' && !parentId) {
    res.status(400).json({ message: 'Invalid parent id' });
    return;
  }

  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    let parentCategory: CategoryDocument | null = null;

    if (parentId) {
      parentCategory = (await Category.findById(parentId).session(
        session,
      )) as CategoryDocument | null;

      if (!parentCategory) {
        res.status(400).json({ message: 'Parent category not found' });
        return;
      }

      if (parentCategory.parentId !== null) {
        res.status(400).json({ message: 'Maximum hierarchy depth exceeded' });
        return;
      }

      if (!parentCategory.isActive || parentCategory.archived) {
        res.status(400).json({ message: 'Parent category must be active and not archived' });
        return;
      }

      await Category.findByIdAndUpdate(parentId, { $inc: { lifecycleVersion: 1 } }, { session });
    }

    const newCategory = new Category({
      name,
      slug: await uniqueSlug(slugify(name), session),
      parentId: parentCategory ? parentCategory._id : null,
      sortOrder: 0,
      isActive: true,
      archived: false,
      iconKey,
      legacyCategoryValues: [],
      lifecycleVersion: 0,
    });

    await newCategory.save({ session });

    const aliasResult = await reserveCategoryAliases(
      newCategory._id,
      newCategory.name,
      [],
      session,
    );

    if (!aliasResult.success) {
      await persistConflicts(aliasResult.conflicts);
      await abortIfActive(session);
      res.status(409).json({
        message: 'Alias conflict detected',
        conflicts: aliasResult.conflicts,
      });
      return;
    }

    await session.commitTransaction();

    res.status(201).json({
      category: {
        id: newCategory._id.toString(),
        name: newCategory.name,
        slug: newCategory.slug,
        parentId: newCategory.parentId?.toString() ?? null,
        iconKey: newCategory.iconKey,
        isActive: newCategory.isActive,
        archived: newCategory.archived,
      },
    });
  } catch (error: unknown) {
    await abortIfActive(session);

    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: unknown }).code === 11000
    ) {
      res.status(409).json({ message: 'Category slug already exists' });
      return;
    }

    res.status(500).json({ message: 'Server error' });
  } finally {
    session.endSession();
  }
};

/**
 * PATCH /api/admin/categories/:id
 * Edits name, icon and legacy aliases. Slugs are immutable.
 */
export const editCategory: RequestHandler = async (req, res) => {
  const categoryId = parseObjectId(req.params.id);

  if (!categoryId) {
    res.status(400).json({ message: 'Invalid category id' });
    return;
  }

  const rawName = req.body?.name;
  const name = rawName === undefined ? undefined : validateName(rawName);

  if (rawName !== undefined && !name) {
    res
      .status(400)
      .json({ message: 'Category name is required and must be 80 characters or less' });
    return;
  }

  const legacyInput = validateLegacyValues(req.body?.legacyCategoryValues);

  if (req.body?.legacyCategoryValues !== undefined && !legacyInput) {
    res.status(400).json({
      message: `legacyCategoryValues must be an array of at most ${MAX_LEGACY_VALUES} non-empty strings`,
    });
    return;
  }

  const iconKey =
    typeof req.body?.iconKey === 'string' ? req.body.iconKey.trim().slice(0, 60) : undefined;

  if (iconKey !== undefined && iconKey.length === 0) {
    res.status(400).json({ message: 'iconKey must not be empty' });
    return;
  }

  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    const category = (await Category.findById(categoryId).session(
      session,
    )) as CategoryDocument | null;

    if (!category) {
      res.status(404).json({ message: 'Category not found' });
      return;
    }

    await Category.findByIdAndUpdate(categoryId, { $inc: { lifecycleVersion: 1 } }, { session });

    const legacyExplicitlyProvided = req.body?.legacyCategoryValues !== undefined;
    let legacyValues = legacyExplicitlyProvided ? [] : [...(category.legacyCategoryValues ?? [])];

    if (legacyExplicitlyProvided && legacyInput) {
      const seen = new Set<string>();
      for (const value of legacyInput) {
        const normalized = normalizeCategoryValue(value);
        if (!seen.has(normalized)) {
          seen.add(normalized);
          legacyValues.push(value);
        }
      }
    }

    if (name && name !== category.name) {
      const oldNameNormalized = normalizeCategoryValue(category.name);
      if (!legacyValues.some((value) => normalizeCategoryValue(value) === oldNameNormalized)) {
        legacyValues.push(category.name);
      }
      category.name = name;
    }

    const currentNameNormalized = normalizeCategoryValue(category.name);
    const nextLegacyValues = legacyValues.filter(
      (value) => normalizeCategoryValue(value) !== currentNameNormalized,
    );

    if (iconKey !== undefined) {
      category.iconKey = iconKey;
    }

    category.legacyCategoryValues = nextLegacyValues;
    await category.save({ session });

    const aliasResult = await reserveCategoryAliases(
      category._id,
      category.name,
      nextLegacyValues,
      session,
    );

    if (!aliasResult.success) {
      await persistConflicts(aliasResult.conflicts);
      await abortIfActive(session);
      res.status(409).json({
        message: 'Alias conflict detected',
        conflicts: aliasResult.conflicts,
      });
      return;
    }

    await session.commitTransaction();

    res.json({
      category: {
        id: category._id.toString(),
        name: category.name,
        slug: category.slug,
        parentId: category.parentId?.toString() ?? null,
        iconKey: category.iconKey,
        ...imageResponse(category),
        legacyCategoryValues: category.legacyCategoryValues,
      },
    });
  } catch {
    await abortIfActive(session);
    res.status(500).json({ message: 'Server error' });
  } finally {
    session.endSession();
  }
};

/**
 * PATCH /api/admin/categories/reorder
 * Reorders categories that share the same parent.
 */
export const reorderCategories: RequestHandler = async (req, res) => {
  const order = req.body?.order;

  if (!Array.isArray(order) || order.length === 0 || order.length > 200) {
    res.status(400).json({ message: 'Order must be a non-empty array of category ids' });
    return;
  }

  const ids: mongoose.Types.ObjectId[] = [];
  const seen = new Set<string>();

  for (const value of order) {
    const id = parseObjectId(value);

    if (!id || seen.has(id.toString())) {
      res.status(400).json({ message: 'Invalid category id in order' });
      return;
    }

    seen.add(id.toString());
    ids.push(id);
  }

  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    const categories = (await Category.find({ _id: { $in: ids } }).session(
      session,
    )) as CategoryLean[];

    if (categories.length !== ids.length) {
      res.status(400).json({ message: 'One or more categories were not found' });
      return;
    }

    const parentIds = new Set(
      categories.map((category) => category.parentId?.toString() ?? 'root'),
    );

    if (parentIds.size !== 1) {
      res.status(400).json({ message: 'Categories must share the same parent to be reordered' });
      return;
    }

    await Promise.all(
      ids.map((id, index) =>
        Category.findByIdAndUpdate(
          id,
          { sortOrder: index, $inc: { lifecycleVersion: 1 } },
          { session },
        ),
      ),
    );

    await session.commitTransaction();
    res.json({ message: 'Reordered successfully' });
  } catch {
    await abortIfActive(session);
    res.status(500).json({ message: 'Server error' });
  } finally {
    session.endSession();
  }
};

/**
 * PATCH /api/admin/categories/:id/status
 * Idempotent activation/deactivation. Deactivating a parent also deactivates
 * its active children so the public tree cannot expose orphaned children.
 */
export const setCategoryStatus: RequestHandler = async (req, res) => {
  const categoryId = parseObjectId(req.params.id);
  const { isActive } = req.body ?? {};

  if (!categoryId) {
    res.status(400).json({ message: 'Invalid category id' });
    return;
  }

  if (typeof isActive !== 'boolean') {
    res.status(400).json({ message: 'isActive must be a boolean' });
    return;
  }

  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    const category = (await Category.findById(categoryId).session(
      session,
    )) as CategoryDocument | null;

    if (!category) {
      res.status(404).json({ message: 'Category not found' });
      return;
    }

    if (isActive && category.parentId) {
      const parent = (await Category.findById(category.parentId).session(
        session,
      )) as CategoryDocument | null;

      if (!parent || !parent.isActive || parent.archived) {
        res.status(400).json({ message: 'Parent category must be active and not archived' });
        return;
      }
    }

    await Category.findByIdAndUpdate(categoryId, { $inc: { lifecycleVersion: 1 } }, { session });

    category.isActive = isActive;
    await category.save({ session });

    let deactivatedChildren: string[] = [];

    if (!isActive && !category.parentId) {
      const children = (await Category.find({
        parentId: category._id,
        isActive: true,
      }).session(session)) as CategoryLean[];

      if (children.length > 0) {
        await Category.updateMany(
          { _id: { $in: children.map((child) => child._id) } },
          { $set: { isActive: false }, $inc: { lifecycleVersion: 1 } },
          { session },
        );
        deactivatedChildren = children.map((child) => child._id.toString());
      }
    }

    await session.commitTransaction();

    res.json({
      category: {
        id: category._id.toString(),
        isActive: category.isActive,
        archived: category.archived,
      },
      deactivatedChildren,
    });
  } catch {
    await abortIfActive(session);
    res.status(500).json({ message: 'Server error' });
  } finally {
    session.endSession();
  }
};

/**
 * PATCH /api/admin/categories/:id/archive
 * Archives a category and its direct children. Products are preserved.
 */
export const archiveCategory: RequestHandler = async (req, res) => {
  const categoryId = parseObjectId(req.params.id);

  if (!categoryId) {
    res.status(400).json({ message: 'Invalid category id' });
    return;
  }

  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    const category = (await Category.findById(categoryId).session(
      session,
    )) as CategoryDocument | null;

    if (!category) {
      res.status(404).json({ message: 'Category not found' });
      return;
    }

    await Category.findByIdAndUpdate(categoryId, { $inc: { lifecycleVersion: 1 } }, { session });

    if (category.parentId) {
      await Category.findByIdAndUpdate(
        category.parentId,
        { $inc: { lifecycleVersion: 1 } },
        { session },
      );
    }

    category.archived = true;
    await category.save({ session });

    let archivedChildren: string[] = [];

    if (!category.parentId) {
      const children = (await Category.find({
        parentId: category._id,
        archived: false,
      }).session(session)) as CategoryLean[];

      if (children.length > 0) {
        await Category.updateMany(
          { _id: { $in: children.map((child) => child._id) } },
          { $set: { archived: true }, $inc: { lifecycleVersion: 1 } },
          { session },
        );
        archivedChildren = children.map((child) => child._id.toString());
      }
    }

    await session.commitTransaction();

    res.json({
      category: {
        id: category._id.toString(),
        archived: category.archived,
        isActive: category.isActive,
      },
      archivedChildren,
    });
  } catch {
    await abortIfActive(session);
    res.status(500).json({ message: 'Server error' });
  } finally {
    session.endSession();
  }
};

/**
 * PATCH /api/admin/categories/:id/restore
 * Restores an archived category without automatically activating it.
 */
export const restoreCategory: RequestHandler = async (req, res) => {
  const categoryId = parseObjectId(req.params.id);

  if (!categoryId) {
    res.status(400).json({ message: 'Invalid category id' });
    return;
  }

  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    const category = (await Category.findById(categoryId).session(
      session,
    )) as CategoryDocument | null;

    if (!category) {
      res.status(404).json({ message: 'Category not found' });
      return;
    }

    if (!category.archived) {
      res.status(400).json({ message: 'Category is not archived' });
      return;
    }

    if (category.parentId) {
      const parent = (await Category.findById(category.parentId).session(
        session,
      )) as CategoryDocument | null;

      if (!parent || parent.archived) {
        res.status(400).json({ message: 'Restore the parent category first' });
        return;
      }
    }

    await Category.findByIdAndUpdate(categoryId, { $inc: { lifecycleVersion: 1 } }, { session });

    category.archived = false;
    await category.save({ session });

    await session.commitTransaction();

    res.json({
      category: {
        id: category._id.toString(),
        archived: category.archived,
        isActive: category.isActive,
      },
    });
  } catch {
    await abortIfActive(session);
    res.status(500).json({ message: 'Server error' });
  } finally {
    session.endSession();
  }
};

/**
 * DELETE /api/admin/categories/:id
 * Hard delete only when there are no children and no product references.
 */
export const deleteCategory: RequestHandler = async (req, res) => {
  const categoryId = parseObjectId(req.params.id);

  if (!categoryId) {
    res.status(400).json({ message: 'Invalid category id' });
    return;
  }

  const session = await mongoose.startSession();
  let imageToDelete: { publicId: string } | null = null;

  try {
    session.startTransaction();

    const category = (await Category.findByIdAndUpdate(
      categoryId,
      { $inc: { lifecycleVersion: 1 } },
      { session, new: true },
    )) as CategoryDocument | null;

    if (!category) {
      res.status(404).json({ message: 'Category not found' });
      return;
    }

    if (category.parentId) {
      await Category.findByIdAndUpdate(
        category.parentId,
        { $inc: { lifecycleVersion: 1 } },
        { session },
      );
    }

    const childrenCount = await Category.countDocuments({ parentId: categoryId }, { session });

    if (childrenCount > 0) {
      res.status(400).json({ message: 'Cannot delete category with children' });
      return;
    }

    const canonicalCount = await Product.countDocuments({ categoryId }, { session });

    if (canonicalCount > 0) {
      res.status(400).json({ message: 'Cannot delete category with assigned products' });
      return;
    }

    const legacyValues = [category.name, ...(category.legacyCategoryValues ?? [])];
    const legacyCount = await Product.countDocuments(
      {
        $or: [{ categoryId: { $exists: false } }, { categoryId: null }],
        category: { $in: legacyValues },
      },
      { session },
    );

    if (legacyCount > 0) {
      res.status(400).json({
        message: 'Cannot delete category with unresolved legacy product references',
      });
      return;
    }

    await clearCategoryAliases(categoryId, session);
    await Category.findByIdAndDelete(categoryId, { session });

    if (category.image?.publicId) {
      imageToDelete = { publicId: category.image.publicId };
    }

    await session.commitTransaction();

    if (imageToDelete) {
      try {
        await deleteMedia(imageToDelete.publicId, 'image');
      } catch (error: unknown) {
        console.error('[deleteCategory] Failed to delete category image:', error);
      }
    }

    res.status(204).send();
  } catch {
    await abortIfActive(session);
    res.status(500).json({ message: 'Server error' });
  } finally {
    session.endSession();
  }
};

/**
 * POST /api/admin/categories/:id/image
 * Uploads/replaces the category image.
 */
export const uploadCategoryImage: RequestHandler = async (req, res) => {
  const categoryId = parseObjectId(req.params.id);

  if (!categoryId) {
    res.status(400).json({ message: 'Invalid category id' });
    return;
  }

  const file = req.file;

  if (!file) {
    res.status(400).json({ message: 'Category image is required' });
    return;
  }

  let uploaded: { publicId: string; secureUrl: string } | null = null;

  try {
    const category = (await Category.findById(categoryId)) as CategoryDocument | null;

    if (!category) {
      res.status(404).json({ message: 'Category not found' });
      return;
    }

    uploaded = await uploadMedia(file.buffer, 'image', CATEGORY_MEDIA_FOLDER);

    const previousImage = category.image;

    category.image = {
      url: uploaded.secureUrl,
      publicId: uploaded.publicId,
    };
    await category.save();

    if (previousImage?.publicId && previousImage.publicId !== uploaded.publicId) {
      try {
        await deleteMedia(previousImage.publicId, 'image');
      } catch (error: unknown) {
        console.error('[uploadCategoryImage] Failed to delete previous image:', error);
      }
    }

    res.json({
      category: {
        id: category._id.toString(),
        image: { url: category.image.url },
      },
    });
  } catch (error: unknown) {
    if (uploaded) {
      try {
        await deleteMedia(uploaded.publicId, 'image');
      } catch (cleanupError: unknown) {
        console.error('[uploadCategoryImage] Failed to clean up uploaded image:', cleanupError);
      }
    }

    console.error('[uploadCategoryImage] Failed to upload category image:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

/**
 * DELETE /api/admin/categories/:id/image
 * Removes the category image from MongoDB and Cloudinary.
 */
export const removeCategoryImage: RequestHandler = async (req, res) => {
  const categoryId = parseObjectId(req.params.id);

  if (!categoryId) {
    res.status(400).json({ message: 'Invalid category id' });
    return;
  }

  try {
    const category = (await Category.findById(categoryId)) as CategoryDocument | null;

    if (!category) {
      res.status(404).json({ message: 'Category not found' });
      return;
    }

    const previousImage = category.image;

    if (!previousImage) {
      res.status(204).send();
      return;
    }

    category.set('image', undefined);
    await category.save();

    if (previousImage.publicId) {
      try {
        await deleteMedia(previousImage.publicId, 'image');
      } catch (error: unknown) {
        console.error('[removeCategoryImage] Failed to delete category image:', error);
      }
    }

    res.status(204).send();
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

function mapConflict(conflict: ConflictLean) {
  return {
    id: conflict._id.toString(),
    normalizedValue: conflict.normalizedValue,
    candidateCategoryIds: conflict.candidateCategoryIds.map((id) => id.toString()),
    candidateCategoryNames: conflict.candidateCategoryNames,
    conflictStatus: conflict.conflictStatus,
    reviewStatus: conflict.reviewStatus,
    createdAt: conflict.createdAt,
    updatedAt: conflict.updatedAt,
  };
}

/**
 * GET /api/admin/categories/conflicts
 * Lists alias conflicts for Admin review.
 */
export const getCategoryAliasConflicts: RequestHandler = async (req, res) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : 'pending';
    const filter: Record<string, unknown> = {};

    if (status === 'pending' || status === 'resolved') {
      filter['conflictStatus'] = status;
    }

    const conflicts = (await CategoryAliasConflict.find(filter)
      .sort({ createdAt: -1 })
      .lean()) as ConflictLean[];

    res.json({ conflicts: conflicts.map(mapConflict) });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

/**
 * PATCH /api/admin/categories/conflicts/:id/resolve
 * Assigns the disputed alias to the selected category.
 */
export const resolveCategoryAliasConflict: RequestHandler = async (req, res) => {
  const conflictId = parseObjectId(req.params.id);
  const categoryId = parseObjectId(req.body?.categoryId);

  if (!conflictId) {
    res.status(400).json({ message: 'Invalid conflict id' });
    return;
  }

  if (!categoryId) {
    res.status(400).json({ message: 'A winning categoryId is required' });
    return;
  }

  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    const conflict = (await CategoryAliasConflict.findById(conflictId).session(
      session,
    )) as mongoose.HydratedDocument<ICategoryAliasConflict> | null;

    if (!conflict) {
      res.status(404).json({ message: 'Conflict not found' });
      return;
    }

    if (conflict.conflictStatus === 'resolved') {
      res.status(409).json({ message: 'Conflict is already resolved' });
      return;
    }

    const category = (await Category.findById(categoryId).session(
      session,
    )) as CategoryDocument | null;

    if (!category) {
      res.status(400).json({ message: 'Winning category not found' });
      return;
    }

    const candidateIds = conflict.candidateCategoryIds.map((id) => id.toString());

    if (!candidateIds.includes(categoryId.toString())) {
      res.status(400).json({ message: 'Winning category is not a conflict candidate' });
      return;
    }

    await CategoryAlias.deleteMany(
      {
        alias: conflict.normalizedValue,
        categoryId: { $ne: categoryId },
      },
      { session },
    );

    const aliasType =
      normalizeCategoryValue(category.name) === conflict.normalizedValue ? 'current' : 'legacy';

    await CategoryAlias.updateOne(
      { alias: conflict.normalizedValue },
      { $set: { categoryId, type: aliasType } },
      { upsert: true, session },
    );

    conflict.conflictStatus = 'resolved';
    conflict.reviewStatus = 'reviewed';
    await conflict.save({ session });

    await session.commitTransaction();

    res.json({ conflict: mapConflict(conflict) });
  } catch {
    await abortIfActive(session);
    res.status(500).json({ message: 'Server error' });
  } finally {
    session.endSession();
  }
};

/**
 * PATCH /api/admin/categories/conflicts/:id/dismiss
 * Marks a conflict as reviewed without assigning the disputed alias.
 */
export const dismissCategoryAliasConflict: RequestHandler = async (req, res) => {
  const conflictId = parseObjectId(req.params.id);

  if (!conflictId) {
    res.status(400).json({ message: 'Invalid conflict id' });
    return;
  }

  try {
    const conflict = (await CategoryAliasConflict.findByIdAndUpdate(
      conflictId,
      { $set: { conflictStatus: 'resolved', reviewStatus: 'reviewed' } },
      { new: true },
    ).lean()) as ConflictLean | null;

    if (!conflict) {
      res.status(404).json({ message: 'Conflict not found' });
      return;
    }

    res.json({ conflict: mapConflict(conflict) });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};
