import { Schema, model, type Types } from 'mongoose';
import { GUARDIAN_RELATIONSHIPS, type GuardianRelationship } from '@anlm/shared';

export interface GuardianLean {
  _id: Types.ObjectId;
  organization: Types.ObjectId;
  branch: Types.ObjectId;
  child: Types.ObjectId;
  name: string;
  relationship: GuardianRelationship;
  phone: string;
  altPhone?: string | null;
  email?: string | null;
  nationalId?: string | null;
  occupation?: string | null;
  address?: string | null;
  isPrimary: boolean;
  notes?: string | null;
  createdBy?: Types.ObjectId | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const guardianSchema = new Schema<GuardianLean>(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    branch: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    child: { type: Schema.Types.ObjectId, ref: 'Child', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    relationship: { type: String, enum: GUARDIAN_RELATIONSHIPS, required: true },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    altPhone: { type: String, trim: true, default: null, maxlength: 30 },
    email: { type: String, trim: true, lowercase: true, default: null, maxlength: 254 },
    nationalId: { type: String, trim: true, default: null, maxlength: 20 },
    occupation: { type: String, trim: true, default: null, maxlength: 120 },
    address: { type: String, trim: true, default: null, maxlength: 200 },
    isPrimary: { type: Boolean, default: false },
    notes: { type: String, trim: true, default: null, maxlength: 1000 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

guardianSchema.index({ child: 1, isPrimary: -1, createdAt: 1 });
guardianSchema.index({ organization: 1, name: 1 });
guardianSchema.index({ organization: 1, phone: 1 });

export const GuardianModel = model<GuardianLean>('Guardian', guardianSchema);
