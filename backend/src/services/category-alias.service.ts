import { Types, type ClientSession } from 'mongoose';
import CategoryAlias from '../models/categoryAlias.js';
import Category from '../models/category.js';
import CategoryAliasConflict from '../models/category-alias-conflict.js';
import { normalizeCategoryValue } from './normalization.service.js';

export interface AliasReservationResult {
  success: boolean;
  categoryId: Types.ObjectId;
  alias: string;
  type: 'current' | 'legacy';
  conflict?: {
    normalizedValue: string;
    candidateCategoryIds: Types.ObjectId[];
    candidateCategoryNames: string[];
  };
}

/**
 * Reserves an alias for a category within a session.
 * If the alias is already taken by another category, returns a conflict.
 */
export async function reserveAlias(
  categoryId: Types.ObjectId,
  name: string,
  type: 'current' | 'legacy',
  session: ClientSession | null,
): Promise<AliasReservationResult> {
  const normalized = normalizeCategoryValue(name);

  const existing = await CategoryAlias.findOne({ alias: normalized }).session(session);

  if (existing && existing.categoryId.toString() !== categoryId.toString()) {
    const existingCategory = await Category.findById(existing.categoryId).session(session);
    return {
      success: false,
      categoryId,
      alias: normalized,
      type,
      conflict: {
        normalizedValue: normalized,
        candidateCategoryIds: [existing.categoryId, categoryId],
        candidateCategoryNames: [existingCategory?.name ?? 'Unknown', 'New Category'],
      },
    };
  }

  await CategoryAlias.updateOne(
    { alias: normalized, categoryId },
    { $set: { type } },
    { upsert: true, ...(session ? { session } : {}) },
  );

  return {
    success: true,
    categoryId,
    alias: normalized,
    type,
  };
}

/**
 * Reserves aliases for a category: current name and legacy values.
 * Removes stale aliases owned by this category that are no longer desired.
 * Used atomically inside transactions for create and edit.
 */
export async function reserveCategoryAliases(
  categoryId: Types.ObjectId,
  currentName: string,
  legacyValues: string[],
  session: ClientSession | null,
): Promise<{ success: boolean; conflicts: AliasReservationResult[] }> {
  const conflicts: AliasReservationResult[] = [];
  const desiredAliases = new Set<string>();

  const currentNormalized = normalizeCategoryValue(currentName);
  desiredAliases.add(currentNormalized);

  // Reserve current name
  const currentResult = await reserveAlias(categoryId, currentName, 'current', session);
  if (!currentResult.success && currentResult.conflict) {
    conflicts.push(currentResult);
  }

  // Reserve legacy values
  for (const legacy of legacyValues) {
    const normalized = normalizeCategoryValue(legacy);
    if (desiredAliases.has(normalized)) continue; // dedupe, skip current name
    desiredAliases.add(normalized);
    const legacyResult = await reserveAlias(categoryId, legacy, 'legacy', session);
    if (!legacyResult.success && legacyResult.conflict) {
      conflicts.push(legacyResult);
    }
  }

  // Remove stale aliases owned by this category only when reservation succeeded.
  if (conflicts.length === 0) {
    await CategoryAlias.deleteMany(
      { categoryId, alias: { $nin: Array.from(desiredAliases) } },
      { ...(session ? { session } : {}) },
    );
  }

  return {
    success: conflicts.length === 0,
    conflicts,
  };
}

/**
 * Removes all aliases owned by a category.
 * Used when a category is permanently deleted.
 */
export async function clearCategoryAliases(
  categoryId: Types.ObjectId,
  session: ClientSession | null,
): Promise<void> {
  await CategoryAlias.deleteMany({ categoryId }, { ...(session ? { session } : {}) });
}
