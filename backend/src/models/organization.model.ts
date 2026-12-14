import { Schema, model, type Types } from 'mongoose';

export interface OrganizationLean {
  _id: Types.ObjectId;
  name: string;
  shortName: string;
  logoUrl?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  address?: string | null;
  country: string;
  timezone: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const organizationSchema = new Schema<OrganizationLean>(
  {
    name: { type: String, required: true, trim: true, maxlength: 200 },
    shortName: { type: String, required: true, trim: true, maxlength: 60 },
    logoUrl: { type: String, trim: true, default: null },
    email: { type: String, trim: true, lowercase: true, default: null },
    phone: { type: String, trim: true, default: null },
    website: { type: String, trim: true, default: null },
    address: { type: String, trim: true, default: null },
    country: { type: String, trim: true, default: 'Rwanda' },
    timezone: { type: String, trim: true, default: 'Africa/Kigali' },
  },
  { timestamps: true },
);

export const OrganizationModel = model<OrganizationLean>('Organization', organizationSchema);
