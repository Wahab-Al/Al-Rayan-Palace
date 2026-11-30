import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { Types } from 'mongoose';

import Category from '../models/category.js';
import CategoryAlias from '../models/categoryAlias.js';
import CategoryAliasConflict from '../models/category-alias-conflict.js';
import { editCategory } from './category.controller.js';

type MockRes = {
  statusCode: number;
  body: unknown;
  status: (code: number) => MockRes;
  json: (body: unknown) => MockRes;
};

function mockRes(): MockRes {
  const res: MockRes = {
    statusCode: 200,
    body: undefined,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(body: unknown) {
      this.body = body;
      return this;
    },
  };
  return res;
}

function mockReq(
  params: Record<string, string>,
  body: unknown,
  headers: Record<string, string> = {},
) {
  return {
    params,
    body,
    get(name: string) {
      return headers[name.toLowerCase()];
    },
  } as never;
}

function objectId() {
  return new Types.ObjectId();
}

test('editCategory rejects invalid category id', async () => {
  const res = mockRes();
  await editCategory(mockReq({ id: 'bad-id' }, { name: 'x' }), res as never, () => undefined);
  assert.equal(res.statusCode, 400);
});

test('editCategory renames category, preserves slug, and updates legacy aliases', async () => {
  const id = objectId();
  const categoryDoc: any = {
    _id: id,
    name: 'Old Name',
    slug: 'old-name',
    parentId: null,
    iconKey: 'chair',
    image: { url: 'https://img.test/cat.jpg', publicId: 'p1' },
    legacyCategoryValues: ['قديم'],
    lifecycleVersion: 1,
    save: async () => categoryDoc,
  };

  const originalFindById = Category.findById;
  const originalFindByIdAndUpdate = Category.findByIdAndUpdate;
  const originalAliasFindOne = CategoryAlias.findOne;
  const originalAliasUpdateOne = CategoryAlias.updateOne;
  const originalAliasDeleteMany = CategoryAlias.deleteMany;
  const originalStartSession = mongoose.startSession;

  const session = {
    inTransaction: () => true,
    startTransaction() {},
    async commitTransaction() {},
    async abortTransaction() {},
    endSession() {},
  };

  (mongoose as any).startSession = async () => session;
  (Category as any).findById = () => ({ session: async () => categoryDoc });
  (Category as any).findByIdAndUpdate = async () => categoryDoc;
  (CategoryAlias as any).findOne = () => ({ session: async () => null });
  (CategoryAlias as any).updateOne = async () => ({ upsertedCount: 1 });
  (CategoryAlias as any).deleteMany = async () => ({ deletedCount: 0 });

  try {
    const res = mockRes();
    await editCategory(
      mockReq(
        { id: id.toString() },
        { name: 'New Name', iconKey: 'sofa', legacyCategoryValues: ['قديم', 'اقدم'] },
      ),
      res as never,
      () => undefined,
    );

    assert.equal(res.statusCode, 200);
    const body = res.body as any;
    assert.equal(body.category.name, 'New Name');
    assert.equal(body.category.slug, 'old-name'); // immutable
    assert.equal(body.category.iconKey, 'sofa');
    // Renaming should preserve previous name as legacy alias; explicitly provided legacy list is authoritative
    assert.ok(body.category.legacyCategoryValues.includes('Old Name'));
    assert.ok(body.category.legacyCategoryValues.includes('قديم'));
    assert.ok(body.category.legacyCategoryValues.includes('اقدم'));
    assert.equal(body.category.legacyCategoryValues.includes('New Name'), false);
  } finally {
    (Category as any).findById = originalFindById;
    (Category as any).findByIdAndUpdate = originalFindByIdAndUpdate;
    (CategoryAlias as any).findOne = originalAliasFindOne;
    (CategoryAlias as any).updateOne = originalAliasUpdateOne;
    (CategoryAlias as any).deleteMany = originalAliasDeleteMany;
    (mongoose as any).startSession = originalStartSession;
  }
});

test('editCategory replaces legacy aliases when explicitly provided and removes stale aliases', async () => {
  const id = objectId();
  const categoryDoc: any = {
    _id: id,
    name: 'Chairs',
    slug: 'chairs',
    parentId: null,
    iconKey: 'chair',
    legacyCategoryValues: ['Old Alias'],
    lifecycleVersion: 1,
    save: async () => categoryDoc,
  };

  const originalFindById = Category.findById;
  const originalFindByIdAndUpdate = Category.findByIdAndUpdate;
  const originalAliasFindOne = CategoryAlias.findOne;
  const originalAliasUpdateOne = CategoryAlias.updateOne;
  const originalAliasDeleteMany = CategoryAlias.deleteMany;
  const originalStartSession = mongoose.startSession;

  const deleteCalls: any[] = [];
  const session = {
    inTransaction: () => true,
    startTransaction() {},
    async commitTransaction() {},
    async abortTransaction() {},
    endSession() {},
  };

  (mongoose as any).startSession = async () => session;
  (Category as any).findById = () => ({ session: async () => categoryDoc });
  (Category as any).findByIdAndUpdate = async () => categoryDoc;
  (CategoryAlias as any).findOne = () => ({ session: async () => null });
  (CategoryAlias as any).updateOne = async () => ({ upsertedCount: 1 });
  (CategoryAlias as any).deleteMany = async (filter: any, opts: any) => {
    deleteCalls.push({ filter, opts });
    return { deletedCount: 1 };
  };

  try {
    const res = mockRes();
    await editCategory(
      mockReq({ id: id.toString() }, { name: 'Chairs', legacyCategoryValues: ['New Alias'] }),
      res as never,
      () => undefined,
    );

    assert.equal(res.statusCode, 200);
    const body = res.body as any;
    assert.deepEqual(body.category.legacyCategoryValues, ['New Alias']);
    assert.equal(deleteCalls.length, 1);
    assert.equal(deleteCalls[0].filter.categoryId.toString(), id.toString());
    assert.deepEqual(deleteCalls[0].filter.alias.$nin.sort(), ['chairs', 'new alias'].sort());
  } finally {
    (Category as any).findById = originalFindById;
    (Category as any).findByIdAndUpdate = originalFindByIdAndUpdate;
    (CategoryAlias as any).findOne = originalAliasFindOne;
    (CategoryAlias as any).updateOne = originalAliasUpdateOne;
    (CategoryAlias as any).deleteMany = originalAliasDeleteMany;
    (mongoose as any).startSession = originalStartSession;
  }
});

test('editCategory clears legacy aliases when empty array explicitly provided', async () => {
  const id = objectId();
  const categoryDoc: any = {
    _id: id,
    name: 'Chairs',
    slug: 'chairs',
    parentId: null,
    iconKey: 'chair',
    legacyCategoryValues: ['Old Alias'],
    lifecycleVersion: 1,
    save: async () => categoryDoc,
  };

  const originalFindById = Category.findById;
  const originalFindByIdAndUpdate = Category.findByIdAndUpdate;
  const originalAliasFindOne = CategoryAlias.findOne;
  const originalAliasUpdateOne = CategoryAlias.updateOne;
  const originalAliasDeleteMany = CategoryAlias.deleteMany;
  const originalStartSession = mongoose.startSession;

  const session = {
    inTransaction: () => true,
    startTransaction() {},
    async commitTransaction() {},
    async abortTransaction() {},
    endSession() {},
  };
  let deletedFilter: any;
  (mongoose as any).startSession = async () => session;
  (Category as any).findById = () => ({ session: async () => categoryDoc });
  (Category as any).findByIdAndUpdate = async () => categoryDoc;
  (CategoryAlias as any).findOne = () => ({ session: async () => null });
  (CategoryAlias as any).updateOne = async () => ({ upsertedCount: 1 });
  (CategoryAlias as any).deleteMany = async (filter: any) => {
    deletedFilter = filter;
    return { deletedCount: 1 };
  };

  try {
    const res = mockRes();
    await editCategory(
      mockReq({ id: id.toString() }, { name: 'Chairs', legacyCategoryValues: [] }),
      res as never,
      () => undefined,
    );

    assert.equal(res.statusCode, 200);
    assert.deepEqual((res.body as any).category.legacyCategoryValues, []);
    assert.deepEqual(deletedFilter.alias.$nin, ['chairs']);
  } finally {
    (Category as any).findById = originalFindById;
    (Category as any).findByIdAndUpdate = originalFindByIdAndUpdate;
    (CategoryAlias as any).findOne = originalAliasFindOne;
    (CategoryAlias as any).updateOne = originalAliasUpdateOne;
    (CategoryAlias as any).deleteMany = originalAliasDeleteMany;
    (mongoose as any).startSession = originalStartSession;
  }
});

test('editCategory returns 409 on alias conflict and aborts', async () => {
  const id = objectId();
  const otherId = objectId();
  const categoryDoc: any = {
    _id: id,
    name: 'Old',
    slug: 'old',
    parentId: null,
    iconKey: 'chair',
    legacyCategoryValues: [],
    lifecycleVersion: 1,
    save: async () => categoryDoc,
  };

  const originalFindById = Category.findById;
  const originalFindByIdAndUpdate = Category.findByIdAndUpdate;
  const originalAliasFindOne = CategoryAlias.findOne;
  const originalConflictUpdateOne = CategoryAliasConflict.updateOne;
  const originalStartSession = mongoose.startSession;

  let aborted = false;
  const session = {
    inTransaction: () => true,
    startTransaction() {},
    async commitTransaction() {},
    async abortTransaction() {
      aborted = true;
    },
    endSession() {},
  };

  (mongoose as any).startSession = async () => session;
  (Category as any).findById = (qid: any) => ({
    session: async () =>
      qid.toString() === id.toString() ? categoryDoc : { name: 'Other', _id: otherId },
  });
  (Category as any).findByIdAndUpdate = async () => categoryDoc;
  (CategoryAlias as any).findOne = () => ({ session: async () => ({ categoryId: otherId }) });
  (CategoryAliasConflict as any).updateOne = async () => ({});
  (CategoryAliasConflict as any).findOneAndUpdate = async () => ({});

  try {
    const res = mockRes();
    await editCategory(
      mockReq({ id: id.toString() }, { name: 'Other' }),
      res as never,
      () => undefined,
    );
    assert.equal(res.statusCode, 409);
    assert.equal(aborted, true);
    assert.equal((res.body as any).message, 'Alias conflict detected');
  } finally {
    (Category as any).findById = originalFindById;
    (Category as any).findByIdAndUpdate = originalFindByIdAndUpdate;
    (CategoryAlias as any).findOne = originalAliasFindOne;
    (CategoryAliasConflict as any).updateOne = originalConflictUpdateOne;
    (mongoose as any).startSession = originalStartSession;
  }
});
