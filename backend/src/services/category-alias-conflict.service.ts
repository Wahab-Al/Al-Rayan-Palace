import { Types } from 'mongoose';
import CategoryAliasConflict from '../models/category-alias-conflict.js';

export interface ConflictRecord {
  normalizedValue: string;
  candidateCategoryIds: Types.ObjectId[];
  candidateCategoryNames: string[];
}

/**
 * Records a persistent conflict when seed/bootstrap discovers a collision.
 * Does not silently reserve the value for one category.
 */
export async function recordConflict(
  normalizedValue: string,
  candidateCategoryIds: Types.ObjectId[],
  candidateCategoryNames: string[],
): Promise<void> {
  await CategoryAliasConflict.findOneAndUpdate(
    { normalizedValue },
    {
      $set: {
        candidateCategoryIds,
        candidateCategoryNames,
        conflictStatus: 'pending',
        reviewStatus: 'unreviewed',
      },
    },
    { upsert: true, new: true },
  );
}

/**
 * Lists pending conflicts for Admin review.
 */
export async function listPendingConflicts(): Promise<any[]> {
  return CategoryAliasConflict.find({
    conflictStatus: 'pending',
    reviewStatus: 'unreviewed',
  }).lean();
}

/**
 * Marks a conflict as reviewed by Admin.
 */
export async function markConflictReviewed(normalizedValue: string): Promise<void> {
  await CategoryAliasConflict.findOneAndUpdate(
    { normalizedValue },
    { $set: { reviewStatus: 'reviewed' } },
  );
}

/**
 * Resolves a conflict (Admin decision).
 */
export async function resolveConflict(
  normalizedValue: string,
  winningCategoryId: Types.ObjectId,
): Promise<void> {
  await CategoryAliasConflict.findOneAndUpdate(
    { normalizedValue },
    {
      $set: {
        conflictStatus: 'resolved',
        reviewStatus: 'reviewed',
      },
    },
  );

  // Reserve the alias for the winning category
  const { reserveAlias } = await import('./category-alias.service.js');
  await reserveAlias(winningCategoryId, normalizedValue, 'current', null);
}
