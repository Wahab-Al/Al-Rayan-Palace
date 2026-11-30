import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';

import type { ICategory } from '../models/category.js';
import {
  buildCategoryProductFilter,
  buildCategoryTreeProductFilter,
  buildUnclassifiedProductFilter,
  withProductSearch,
  type ActiveCategoryContext,
} from './category-query.service.js';

function makeCategory(overrides: Partial<ICategory> = {}): ICategory {
  return {
    _id: new mongoose.Types.ObjectId(),
    name: 'غرف نوم',
    slug: 'غرف-نوم',
    parentId: null,
    sortOrder: 0,
    isActive: true,
    archived: false,
    iconKey: 'default-category',
    legacyCategoryValues: ['Bedrooms'],
    lifecycleVersion: 0,
    ...overrides,
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null) {
    throw new Error('Expected an object');
  }

  return value as Record<string, unknown>;
}

function asArray(value: unknown): unknown[] {
  if (!Array.isArray(value)) {
    throw new Error('Expected an array');
  }

  return value;
}

function makeContext(
  categories: ICategory[],
  aliasesByCategory: Map<string, string[]>,
  overrides: Partial<ActiveCategoryContext> = {},
): ActiveCategoryContext {
  return {
    categories,
    aliasesByCategory,
    activeAliasValues: [...aliasesByCategory.values()].flat(),
    activeLegacyRawValues: categories.flatMap((category) => [
      category.name,
      ...category.legacyCategoryValues,
    ]),
    conflictValues: [],
    ...overrides,
  };
}

test('category filters include canonical products and legacy alias matches', () => {
  const main = makeCategory();
  const context = makeContext([main], new Map([[main._id.toString(), ['bedrooms', 'غرف نوم']]]));

  const filter = buildCategoryProductFilter(main, context);
  const branches = asArray(filter.$or);

  assert.equal(branches.length, 2);
  assert.equal(asRecord(branches[0])['categoryId'], main._id);

  const legacyBranch = asRecord(branches[1]);
  const [unassigned, legacyMatch] = asArray(legacyBranch['$and']).map(asRecord);
  assert.ok(unassigned);
  assert.ok(legacyMatch);

  const aliasCondition = asRecord(asArray(legacyMatch['$or'])[0]);
  assert.deepEqual(aliasCondition['categoryNormalized'], {
    $in: ['bedrooms', 'غرف نوم'],
  });
});

test('pending conflicts are excluded from legacy raw matching', () => {
  const main = makeCategory();
  const context = makeContext([main], new Map(), {
    conflictValues: ['bedrooms'],
  });

  const serialized = JSON.stringify(buildCategoryProductFilter(main, context));

  assert.doesNotMatch(serialized, /Bedrooms/);
  assert.match(serialized, /غرف نوم/);
});

test('main-category filters include their children', () => {
  const main = makeCategory();
  const child = makeCategory({
    name: 'خزائن',
    slug: 'خزائن',
    parentId: main._id,
    legacyCategoryValues: [],
  });
  const context = makeContext([main, child], new Map());

  const filter = buildCategoryTreeProductFilter(main, [child], context);

  assert.equal(asArray(filter.$or).length, 2);
});

test('unclassified filters keep conflict values out of active alias matching', () => {
  const main = makeCategory();
  const context = makeContext([main], new Map([[main._id.toString(), ['bedrooms']]]), {
    conflictValues: ['disputed'],
  });

  const serialized = JSON.stringify(buildUnclassifiedProductFilter(context));

  assert.match(serialized, /disputed/);
  assert.match(serialized, /bedrooms/);
  assert.match(serialized, /categoryId/);
});

test('product search is bounded and escaped before becoming a RegExp', () => {
  const filter = withProductSearch({}, '  [.*]  ');
  const conditions = asArray(filter.$and);
  const searchCondition = asRecord(conditions[1]);
  const title = asRecord(asArray(searchCondition['$or'])[0])['title'];

  assert.ok(title instanceof RegExp);
  assert.equal(title.test('A literal [.*] in the title'), true);
  assert.equal(title.test('An unrelated title'), false);
});

test('blank product search returns the original filter', () => {
  const original = { featured: true };
  assert.equal(withProductSearch(original, '   '), original);
});
