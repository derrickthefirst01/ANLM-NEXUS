import { Schema, model, type Types } from 'mongoose';
import { EMPLOYMENT_TYPES, WORKER_STATUSES, type EmploymentType, type WorkerStatus } from '@anlm/shared';

export interface WorkerLean {
  _id: Types.ObjectId;
  organization: Types.ObjectId;
  branch: Types.ObjectId;
  employeeCode: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  email?: string | null;
  jobTitle: string;
  employmentType: EmploymentType;
  status: WorkerStatus;
  startDate?: Date | null;
  notes?: string | null;
  user?: Types.ObjectId | null;
  createdBy?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const workerSchema = new Schema<WorkerLean>(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    branch: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    employeeCode: { type: String, required: true, trim: true, uppercase: true, maxlength: 30 },
    firstName: { type: String, required: true, trim: true, maxlength: 80 },
    lastName: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, trim: true, default: null },
    email: { type: String, trim: true, lowercase: true, default: null },
    jobTitle: { type: String, required: true, trim: true, maxlength: 120 },
    employmentType: { type: String, enum: EMPLOYMENT_TYPES, default: 'full_time' },
    status: { type: String, enum: WORKER_STATUSES, default: 'active', index: true },
    startDate: { type: Date, default: null },
    notes: { type: String, trim: true, default: null },
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

workerSchema.index({ organization: 1, employeeCode: 1 }, { unique: true });
workerSchema.index({ organization: 1, branch: 1, status: 1 });
workerSchema.index(
  { user: 1 },
  { unique: true, partialFilterExpression: { user: { $type: 'objectId' } } },
);

export const WorkerModel = model<WorkerLean>('Worker', workerSchema);
