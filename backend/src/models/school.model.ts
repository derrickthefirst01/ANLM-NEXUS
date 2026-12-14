import { Schema, model, type Types } from 'mongoose';
import { SCHOOL_TYPES, type SchoolType } from '@anlm/shared';

export interface SchoolLean {
  _id: Types.ObjectId;
  organization: Types.ObjectId;
  branch: Types.ObjectId;
  name: string;
  code: string;
  type: SchoolType;
  location?: string | null;
  sector?: string | null;
  phone?: string | null;
  email?: string | null;
  contactPerson?: string | null;
  notes?: string | null;
  isActive: boolean;
  createdBy?: Types.ObjectId | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const schoolSchema = new Schema<SchoolLean>(
  {
    organization: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    branch: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 20 },
    type: { type: String, enum: SCHOOL_TYPES, required: true },
    location: { type: String, trim: true, default: null, maxlength: 160 },
    sector: { type: String, trim: true, default: null, maxlength: 80 },
    phone: { type: String, trim: true, default: null, maxlength: 30 },
    email: { type: String, trim: true, lowercase: true, default: null, maxlength: 160 },
    contactPerson: { type: String, trim: true, default: null, maxlength: 120 },
    notes: { type: String, trim: true, default: null, maxlength: 1000 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

schoolSchema.index({ organization: 1, code: 1 }, { unique: true });
schoolSchema.index({ organization: 1, branch: 1, isActive: 1 });
schoolSchema.index({ organization: 1, name: 1 });

export const SchoolModel = model<SchoolLean>('School', schoolSchema);
