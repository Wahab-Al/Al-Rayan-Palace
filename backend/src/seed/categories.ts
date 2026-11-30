import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';

import connectDB from '../config/db.js';
import config from '../config/env.js';
import Category, { type ICategory } from '../models/category.js';
import { reserveCategoryAliases } from '../services/category-alias.service.js';
import { recordConflict } from '../services/category-alias-conflict.service.js';

type CategoryNode = {
  name: string;
  children?: string[];
};

const initialTaxonomy: CategoryNode[] = [
  { name: 'غرف نوم', children: ['خزائن', 'سراير', 'غرف أطفال', 'تسريحة'] },
  { name: 'كراسي', children: ['كنب كلاسيكي', 'كراسي مفردة', 'كراسي مجالس', 'كراسي خارجية'] },
  { name: 'أبواب', children: ['أبواب خشبية', 'أبواب PVC'] },
  { name: 'ستائر', children: ['ريفي', 'أمريكي', 'فينتج', 'أنواع أخرى'] },
  { name: 'باركيه أرضيات' },
  { name: 'ورق جدران' },
  { name: 'جبس بورد', children: ['أسقف جبس', 'بانوهات'] },
  { name: 'ديكور جدار تلفاز - TV Unit' },
  { name: 'طاولات طعام' },
  { name: 'خيم' },
  { name: 'رخام' },
  { name: 'فيديوهات' },
  { name: 'تصميمنا' },
];

interface SeedResult {
  created: number;
  skipped: number;
  conflicts: Array<{ name: string; reason: string }>;
}

function slugify(name: string): string {
  return name
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\u0600-\u06ff-]/g, '');
}

async function uniqueSlug(baseSlug: string): Promise<string> {
  const fallback = baseSlug || `category-${Date.now().toString(36)}`;
  let slug = fallback;
  let counter = 1;

  while (await Category.exists({ slug })) {
    slug = `${fallback}-${counter}`;
    counter += 1;
  }

  return slug;
}

async function ensureAliases(
  category: { _id: mongoose.Types.ObjectId; name: string; legacyCategoryValues: string[] },
  result: SeedResult,
): Promise<void> {
  const aliasResult = await reserveCategoryAliases(
    category._id,
    category.name,
    category.legacyCategoryValues ?? [],
    null,
  );

  for (const conflict of aliasResult.conflicts) {
    if (!conflict.conflict) {
      continue;
    }

    await recordConflict(
      conflict.conflict.normalizedValue,
      conflict.conflict.candidateCategoryIds,
      conflict.conflict.candidateCategoryNames,
    );

    result.conflicts.push({
      name: category.name,
      reason: `Alias conflict for "${conflict.conflict.normalizedValue}" during seed`,
    });
  }
}

async function ensureCategory(
  name: string,
  parentId: mongoose.Types.ObjectId | null,
  sortOrder: number,
  dryRun: boolean,
  result: SeedResult,
): Promise<mongoose.HydratedDocument<ICategory> | null> {
  const baseSlug = slugify(name);

  let category = await Category.findOne({
    slug: baseSlug,
    parentId,
  });

  if (category) {
    result.skipped += 1;

    if (!dryRun) {
      await ensureAliases(category, result);
    }

    return category;
  }

  if (dryRun) {
    result.created += 1;
    return null;
  }

  category = new Category({
    name,
    slug: await uniqueSlug(baseSlug),
    parentId,
    sortOrder,
    isActive: true,
    archived: false,
    iconKey: 'default-category',
    legacyCategoryValues: [],
    lifecycleVersion: 0,
  });

  await category.save();
  await ensureAliases(category, result);
  result.created += 1;

  return category;
}

async function seed(dryRun = false): Promise<SeedResult> {
  const result: SeedResult = { created: 0, skipped: 0, conflicts: [] };

  await connectDB(config.MONGO_URI);

  for (let mainIndex = 0; mainIndex < initialTaxonomy.length; mainIndex += 1) {
    const node = initialTaxonomy[mainIndex];

    if (!node) {
      continue;
    }

    const mainCategory = await ensureCategory(node.name, null, mainIndex, dryRun, result);

    if (!node.children || !mainCategory) {
      continue;
    }

    for (let childIndex = 0; childIndex < node.children.length; childIndex += 1) {
      const childName = node.children[childIndex];

      if (!childName) {
        continue;
      }

      await ensureCategory(childName, mainCategory._id, childIndex, dryRun, result);
    }
  }

  if (dryRun) {
    console.log('********** Dry-run category seed completed **********');
    console.log(`Would create: ${result.created} categories`);
    console.log(`Would skip: ${result.skipped} categories`);
  } else {
    console.log('********** Category seed completed **********');
    console.log(`Created: ${result.created} categories`);
    console.log(`Skipped: ${result.skipped} categories`);
  }

  console.log(`Conflicts: ${result.conflicts.length}`);

  for (const conflict of result.conflicts) {
    console.log(`  Conflict: ${conflict.name} - ${conflict.reason}`);
  }

  await mongoose.disconnect();
  return result;
}

const dryRun = process.argv.includes('--dry-run');

seed(dryRun)
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Category seed error', error);
    process.exit(1);
  });
