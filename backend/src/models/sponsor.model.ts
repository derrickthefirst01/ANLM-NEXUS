import { Schema, model, type Types } from 'mongoose';
import { SPONSOR_STATUSES, SPONSOR_TYPES, type SponsorStatus, type SponsorType } from '@anlm/shared';

export interface SponsorLean {
  _id: Types.ObjectId;
  organization: Types.ObjectId;
  branch: Types.ObjectId;
  name: string;
  type: SponsorType;
  status: SponsorStatus;
  contactPerson?: string | null;
  email?: string | null;
  phone?: string | null;
  country: string;
  city?: string | null;
  address?: string | null;
  notes?: string | null;
  createdBy?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const sponsorSchema = new Schema<SponsorLean>(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    branch: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 150 },
    type: { type: String, enum: SPONSOR_TYPES, required: true, default: 'individual' },
    status: { type: String, enum: SPONSOR_STATUSES, default: 'active', index: true },
    contactPerson: { type: String, trim: true, default: null },
    email: { type: String, trim: true, lowercase: true, default: null },
    phone: { type: String, trim: true, default: null },
    country: { type: String, trim: true, default: 'Rwanda' },
    city: { type: String, trim: true, default: null },
    address: { type: String, trim: true, default: null },
    notes: { type: String, trim: true, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

sponsorSchema.index({ organization: 1, branch: 1, name: 1 });
sponsorSchema.index({ organization: 1, branch: 1, status: 1 });

export const SponsorModel = model<SponsorLean>('Sponsor', sponsorSchema);
