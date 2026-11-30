import { Router } from 'express';
import type { QueryFilter } from 'mongoose';

import { getPublicProduct } from '../controller/public-product.controller.js';
import Product, { type IProduct } from '../models/product.js';
import { parseBoundedQueryInteger } from '../utils/pagination.js';
import {
  buildCategoryTreeProductFilter,
  buildUnclassifiedProductFilter,
  loadActiveCategoryContext,
  withProductSearch,
} from '../services/category-query.service.js';

const router = Router();

type PublicProduct = {
  _id: { toString(): string };
  title: string;
  description?: string;
  category: string;
  categoryId?: { toString(): string } | null;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  mediaPublicId?: string;
  gallery?: { url: string; publicId: string }[];
  featured: boolean;
  createdAt?: Date;
  updatedAt?: Date;
};

function mapPublicProduct(product: PublicProduct, categoryName?: string) {
  return {
    id: product._id.toString(),
    title: product.title,
    ...(product.description ? { description: product.description } : {}),
    category: categoryName ?? product.category,
    ...(product.categoryId ? { categoryId: product.categoryId.toString() } : {}),
    mediaUrl: product.mediaUrl,
    mediaType: product.mediaType,
    ...(product.mediaPublicId ? { mediaPublicId: product.mediaPublicId } : {}),
    ...(product.mediaType === 'image'
      ? {
          images: product.gallery?.length
            ? product.gallery.map((image) => image.url)
            : [product.mediaUrl],
        }
      : {}),
    featured: product.featured,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

function combineFilters(filters: QueryFilter<IProduct>[]): QueryFilter<IProduct> {
  if (filters.length === 0) {
    return {};
  }

  return filters.length === 1 ? filters[0]! : { $and: filters };
}

router.get('/', async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store');

    const categoryValue = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const categoryIdValue =
      typeof req.query.categoryId === 'string' ? req.query.categoryId.trim() : '';
    const featured = typeof req.query.featured === 'string' ? req.query.featured : 'all';

    const page = parseBoundedQueryInteger(req.query.page, 1, 10_000);
    const limit = parseBoundedQueryInteger(req.query.limit, 12, 12);

    if (page === null || limit === null) {
      res.status(400).json({ message: 'Invalid pagination parameters' });
      return;
    }

    const context = await loadActiveCategoryContext();
    const categoryNameById = new Map(
      context.categories.map((category) => [category._id.toString(), category.name]),
    );

    const filters: QueryFilter<IProduct>[] = [];

    if (categoryIdValue || (categoryValue && categoryValue !== 'all')) {
      const lookup = categoryIdValue || categoryValue;
      const category = context.categories.find(
        (candidate) =>
          candidate.slug === lookup ||
          candidate._id.toString() === lookup ||
          candidate.name === lookup,
      );

      if (!category) {
        // Preserve the legacy free-text category contract for callers that
        // still send a raw product category rather than a taxonomy slug.
        if (!categoryIdValue && categoryValue !== 'all') {
          filters.push({ category: categoryValue });
        } else {
          res.status(404).json({ message: 'Category not found' });
          return;
        }
      } else {
        const children = category.parentId
          ? []
          : context.categories.filter(
              (candidate) => candidate.parentId?.toString() === category._id.toString(),
            );

        filters.push(buildCategoryTreeProductFilter(category, children, context));
      }
    }

    if (featured === 'true') {
      filters.push({ featured: true });
    }

    const filter = combineFilters(filters);

    const total = await Product.countDocuments(filter).maxTimeMS(5000);

    const items = await Product.find(filter)
      .sort({
        featured: -1,
        createdAt: -1,
        _id: 1,
      })
      .maxTimeMS(5000)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    const [previewData] = await Product.aggregate<{
      categoryPreviews: Array<{ name: string; mediaUrl: string; mediaType: 'image' | 'video' }>;
      allPreview: { mediaUrl: string; mediaType: 'image' | 'video' }[];
    }>([
      { $sort: { featured: -1, createdAt: -1 } },
      {
        $facet: {
          categoryPreviews: [
            {
              $group: {
                _id: '$category',
                mediaUrl: { $first: '$mediaUrl' },
                mediaType: { $first: '$mediaType' },
              },
            },
            { $sort: { _id: 1 } },
            { $project: { _id: 0, name: '$_id', mediaUrl: 1, mediaType: 1 } },
          ],
          allPreview: [{ $limit: 1 }, { $project: { _id: 0, mediaUrl: 1, mediaType: 1 } }],
        },
      },
    ]);

    const categoryPreviews = previewData?.categoryPreviews ?? [];
    const categories = categoryPreviews.map((preview) => preview.name);
    const allPreview = previewData?.allPreview[0] ?? null;

    res.json({
      items: items.map((product) =>
        mapPublicProduct(
          product,
          product.categoryId ? categoryNameById.get(product.categoryId.toString()) : undefined,
        ),
      ),

      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),

      categories: categories.sort(),
      categoryPreviews,
      allPreview: allPreview
        ? {
            mediaUrl: allPreview.mediaUrl,
            mediaType: allPreview.mediaType,
          }
        : null,
    });
  } catch {
    res.status(500).json({
      message: 'Server error',
    });
  }
});

router.get('/unclassified', async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store');

    const page = parseBoundedQueryInteger(req.query.page, 1, 10_000);
    const limit = parseBoundedQueryInteger(req.query.limit, 12, 12);

    if (page === null || limit === null) {
      res.status(400).json({ message: 'Invalid pagination parameters' });
      return;
    }

    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const context = await loadActiveCategoryContext();
    const filter = withProductSearch(buildUnclassifiedProductFilter(context), search);

    const total = await Product.countDocuments(filter).maxTimeMS(5000);
    const items = await Product.find(filter)
      .sort({ featured: -1, createdAt: -1, _id: 1 })
      .maxTimeMS(5000)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    res.json({
      items: items.map((product) => mapPublicProduct(product)),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/:id', getPublicProduct);

export default router;
