import { Schema, model, Types } from 'mongoose';

export interface ICategoryAlias {
  _id: Types.ObjectId;
  alias: string;
  categoryId: Types.ObjectId;
  type: 'current' | 'legacy';
  createdAt?: Date;
  updatedAt?: Date;
}

const CategoryAliasSchema = new Schema<ICategoryAlias>(
  {
    alias: { type: String, required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    type: { type: String, enum: ['current', 'legacy'], required: true },
  },
  { timestamps: true },
);

CategoryAliasSchema.index({ alias: 1 }, { unique: true });
CategoryAliasSchema.index({ categoryId: 1 });

export default model<ICategoryAlias>('CategoryAlias', CategoryAliasSchema);
