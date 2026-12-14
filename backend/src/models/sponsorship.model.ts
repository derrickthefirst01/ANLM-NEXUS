import { Schema, model, type Types } from 'mongoose';
import { SPONSORSHIP_STATUSES, type SponsorshipStatus } from '@anlm/shared';

export interface SponsorshipLean {
  _id: Types.ObjectId;
  organization: Types.ObjectId;
  branch: Types.ObjectId;
  sponsor: Types.ObjectId;
  child: Types.ObjectId;
  status: SponsorshipStatus;
  startDate: Date;
  endDate?: Date | null;
  reference?: string | null;
  notes?: string | null;
  endedReason?: string | null;
  endedBy?: Types.ObjectId | null;
  createdBy?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const sponsorshipSchema = new Schema<SponsorshipLean>(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    branch: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    sponsor: { type: Schema.Types.ObjectId, ref: 'Sponsor', required: true, index: true },
    child: { type: Schema.Types.ObjectId, ref: 'Child', required: true },
    status: { type: String, enum: SPONSORSHIP_STATUSES, default: 'active', index: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, default: null },
    reference: { type: String, trim: true, default: null },
    notes: { type: String, trim: true, default: null },
    endedReason: { type: String, trim: true, default: null },
    endedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

sponsorshipSchema.index({ organization: 1, status: 1, createdAt: -1 });
sponsorshipSchema.index({ organization: 1, sponsor: 1, status: 1 });
sponsorshipSchema.index({ organization: 1, branch: 1, status: 1 });
sponsorshipSchema.index(
  { child: 1 },
  { unique: true, partialFilterExpression: { status: 'active' } },
);
sponsorshipSchema.index(
  { organization: 1, reference: 1 },
  { unique: true, partialFilterExpression: { reference: { $type: 'string' } } },
);

export const SponsorshipModel = model<SponsorshipLean>('Sponsorship', sponsorshipSchema);
