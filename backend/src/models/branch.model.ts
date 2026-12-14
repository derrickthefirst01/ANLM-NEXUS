import { Schema, model, type Types } from 'mongoose';

export interface BranchLean {
  _id: Types.ObjectId;
  organization: Types.ObjectId;
  name: string;
  code: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  isActive: boolean;
  timezone: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const branchSchema = new Schema<BranchLean>(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 150 },
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 20 },
    address: { type: String, trim: true, default: null },
    phone: { type: String, trim: true, default: null },
    email: { type: String, trim: true, lowercase: true, default: null },
    isActive: { type: Boolean, default: true },
    timezone: { type: String, trim: true, default: 'Africa/Kigali' },
  },
  { timestamps: true },
);

branchSchema.index({ organization: 1, code: 1 }, { unique: true });
branchSchema.index({ organization: 1, name: 1 });

export const BranchModel = model<BranchLean>('Branch', branchSchema);
