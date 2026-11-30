import { Schema, model, Types } from 'mongoose';

export interface ICategory {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  parentId: Types.ObjectId | null;
  sortOrder: number;
  isActive: boolean;
  archived: boolean;
  iconKey: string;
  image?: { url: string; publicId: string };
  legacyCategoryValues: string[];
  lifecycleVersion: number;
  createdAt?: Date;
  updatedAt?: Date;
}

const CategorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true, maxlength: 80 },
    slug: { type: String, required: true },
    parentId: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    archived: { type: Boolean, default: false },
    iconKey: { type: String, required: true, default: 'default-category' },
    image: {
      url: { type: String },
      publicId: { type: String },
    },
    legacyCategoryValues: { type: [String], default: [] },
    lifecycleVersion: { type: Number, default: 0 },
  },
  { timestamps: true },
);

CategorySchema.index({ parentId: 1, sortOrder: 1 });
CategorySchema.index({ name: 1, parentId: 1 });
CategorySchema.index({ slug: 1 }, { unique: true });

export default model<ICategory>('Category', CategorySchema);
