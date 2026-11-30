import { Schema, model, Types } from 'mongoose';

export interface ICategoryAliasConflict {
  _id: Types.ObjectId;
  normalizedValue: string;
  candidateCategoryIds: Types.ObjectId[];
  candidateCategoryNames: string[];
  conflictStatus: 'pending' | 'resolved';
  reviewStatus: 'unreviewed' | 'reviewed';
  createdAt?: Date;
  updatedAt?: Date;
}

const CategoryAliasConflictSchema = new Schema<ICategoryAliasConflict>(
  {
    normalizedValue: { type: String, required: true },
    candidateCategoryIds: [{ type: Schema.Types.ObjectId, ref: 'Category' }],
    candidateCategoryNames: [{ type: String, required: true }],
    conflictStatus: { type: String, enum: ['pending', 'resolved'], default: 'pending' },
    reviewStatus: { type: String, enum: ['unreviewed', 'reviewed'], default: 'unreviewed' },
  },
  { timestamps: true },
);

CategoryAliasConflictSchema.index({ normalizedValue: 1 });
CategoryAliasConflictSchema.index({ conflictStatus: 1, reviewStatus: 1 });

export default model<ICategoryAliasConflict>('CategoryAliasConflict', CategoryAliasConflictSchema);
