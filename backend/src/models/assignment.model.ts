import { Schema, model, type Types } from 'mongoose';
import { ASSIGNMENT_STATUSES, type AssignmentStatus } from '@anlm/shared';

export interface AssignmentLean {
  _id: Types.ObjectId;
  organization: Types.ObjectId;
  branch: Types.ObjectId;
  worker: Types.ObjectId;
  child: Types.ObjectId;
  status: AssignmentStatus;
  assignedAt: Date;
  assignedBy?: Types.ObjectId | null;
  assignedByName?: string | null;
  endedAt?: Date | null;
  endedBy?: Types.ObjectId | null;
  endedByName?: string | null;
  endedReason?: string | null;
  notes?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const assignmentSchema = new Schema<AssignmentLean>(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    branch: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    worker: { type: Schema.Types.ObjectId, ref: 'Worker', required: true, index: true },
    child: { type: Schema.Types.ObjectId, ref: 'Child', required: true, index: true },
    status: { type: String, enum: ASSIGNMENT_STATUSES, default: 'active', index: true },
    assignedAt: { type: Date, required: true, default: () => new Date() },
    assignedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    assignedByName: { type: String, trim: true, default: null },
    endedAt: { type: Date, default: null },
    endedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    endedByName: { type: String, trim: true, default: null },
    endedReason: { type: String, trim: true, default: null },
    notes: { type: String, trim: true, default: null },
  },
  { timestamps: true },
);

assignmentSchema.index(
  { worker: 1, child: 1 },
  { unique: true, partialFilterExpression: { status: 'active' } },
);
assignmentSchema.index({ organization: 1, child: 1, status: 1 });
assignmentSchema.index({ organization: 1, worker: 1, status: 1 });
assignmentSchema.index({ organization: 1, branch: 1, status: 1, assignedAt: -1 });

export const AssignmentModel = model<AssignmentLean>('Assignment', assignmentSchema);
