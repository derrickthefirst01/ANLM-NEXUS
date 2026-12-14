import { Schema, model, type Types } from 'mongoose';
import { CHILD_SEXES, CHILD_STATUSES, type ChildSex, type ChildStatus } from '@anlm/shared';

export interface ChildLean {
  _id: Types.ObjectId;
  organization: Types.ObjectId;
  branch: Types.ObjectId;
  school?: Types.ObjectId | null;
  className?: string | null;
  academicYear?: string | null;
  officialId: string;
  firstName: string;
  lastName: string;
  otherNames?: string | null;
  sex: ChildSex;
  dateOfBirth: Date;
  estimatedBirthDate: boolean;
  status: ChildStatus;
  registrationDate: Date;
  district?: string | null;
  sector?: string | null;
  cell?: string | null;
  village?: string | null;
  address?: string | null;
  healthNotes?: string | null;
  notes?: string | null;
  isArchived: boolean;
  archivedAt?: Date | null;
  archivedBy?: Types.ObjectId | null;
  createdBy?: Types.ObjectId | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const childSchema = new Schema<ChildLean>(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    branch: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    school: { type: Schema.Types.ObjectId, ref: 'School', default: null },
    className: { type: String, trim: true, default: null, maxlength: 40 },
    academicYear: { type: String, trim: true, default: null, maxlength: 4 },
    officialId: { type: String, required: true, trim: true, uppercase: true, maxlength: 30 },
    firstName: { type: String, required: true, trim: true, maxlength: 80 },
    lastName: { type: String, required: true, trim: true, maxlength: 80 },
    otherNames: { type: String, trim: true, default: null, maxlength: 120 },
    sex: { type: String, enum: CHILD_SEXES, required: true },
    dateOfBirth: { type: Date, required: true },
    estimatedBirthDate: { type: Boolean, default: false },
    status: { type: String, enum: CHILD_STATUSES, default: 'active', required: true },
    registrationDate: { type: Date, default: () => new Date() },
    district: { type: String, trim: true, default: null, maxlength: 80 },
    sector: { type: String, trim: true, default: null, maxlength: 80 },
    cell: { type: String, trim: true, default: null, maxlength: 80 },
    village: { type: String, trim: true, default: null, maxlength: 80 },
    address: { type: String, trim: true, default: null, maxlength: 200 },
    healthNotes: { type: String, trim: true, default: null, maxlength: 2000 },
    notes: { type: String, trim: true, default: null, maxlength: 2000 },
    isArchived: { type: Boolean, default: false, index: true },
    archivedAt: { type: Date, default: null },
    archivedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

childSchema.index({ organization: 1, officialId: 1 }, { unique: true });
childSchema.index({ organization: 1, branch: 1, isArchived: 1, status: 1 });
childSchema.index({ organization: 1, lastName: 1, firstName: 1 });

export const ChildModel = model<ChildLean>('Child', childSchema);
