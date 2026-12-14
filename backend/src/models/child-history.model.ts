import { Schema, model, type Types } from 'mongoose';
import { CHILD_HISTORY_TYPES, type ChildHistoryType } from '@anlm/shared';

export interface ChildHistoryChangeLean {
  field: string;
  label: string;
  from?: string | null;
  to?: string | null;
}

export interface ChildHistoryLean {
  _id: Types.ObjectId;
  organization: Types.ObjectId;
  branch: Types.ObjectId;
  child: Types.ObjectId;
  type: ChildHistoryType;
  title: string;
  description?: string | null;
  reason?: string | null;
  changes: ChildHistoryChangeLean[];
  actor?: Types.ObjectId | null;
  actorName?: string | null;
  occurredAt: Date;
  createdAt?: Date;
}

const changeSchema = new Schema<ChildHistoryChangeLean>(
  {
    field: { type: String, required: true, maxlength: 80 },
    label: { type: String, required: true, maxlength: 120 },
    from: { type: String, default: null, maxlength: 300 },
    to: { type: String, default: null, maxlength: 300 },
  },
  { _id: false },
);

const childHistorySchema = new Schema<ChildHistoryLean>(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    branch: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    child: { type: Schema.Types.ObjectId, ref: 'Child', required: true, index: true },
    type: { type: String, enum: CHILD_HISTORY_TYPES, required: true },
    title: { type: String, required: true, maxlength: 160 },
    description: { type: String, default: null, maxlength: 1000 },
    reason: { type: String, default: null, maxlength: 500 },
    changes: { type: [changeSchema], default: [] },
    actor: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    actorName: { type: String, default: null, maxlength: 120 },
    occurredAt: { type: Date, default: () => new Date(), required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

childHistorySchema.index({ child: 1, occurredAt: -1 });

export const ChildHistoryModel = model<ChildHistoryLean>('ChildHistory', childHistorySchema);
