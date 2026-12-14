import { Schema, model, type Types } from 'mongoose';
import {
  REPORT_SUBMISSION_STATUSES,
  REPORT_TYPES,
  type ReportSubmissionStatus,
  type ReportType,
} from '@anlm/shared';

export interface ReportHistoryLean {
  status: ReportSubmissionStatus;
  actorName: string;
  at: Date;
  note?: string | null;
}

export interface ReportSubmissionLean {
  _id: Types.ObjectId;
  organization: Types.ObjectId;
  branch?: Types.ObjectId | null;
  type: ReportType;
  title: string;
  status: ReportSubmissionStatus;
  params: Record<string, unknown>;
  requestedBy: Types.ObjectId;
  requestedByName?: string | null;
  submittedAt?: Date | null;
  reviewedBy?: Types.ObjectId | null;
  reviewedByName?: string | null;
  reviewedAt?: Date | null;
  reviewNote?: string | null;
  history: ReportHistoryLean[];
  createdAt?: Date;
  updatedAt?: Date;
}

const historySchema = new Schema<ReportHistoryLean>(
  {
    status: { type: String, enum: REPORT_SUBMISSION_STATUSES, required: true },
    actorName: { type: String, required: true, trim: true, maxlength: 120 },
    at: { type: Date, required: true },
    note: { type: String, trim: true, default: null, maxlength: 1000 },
  },
  { _id: false },
);

const reportSubmissionSchema = new Schema<ReportSubmissionLean>(
  {
    organization: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    branch: { type: Schema.Types.ObjectId, ref: 'Branch', default: null },
    type: { type: String, enum: REPORT_TYPES, required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    status: {
      type: String,
      enum: REPORT_SUBMISSION_STATUSES,
      default: 'submitted',
      required: true,
    },
    params: { type: Schema.Types.Mixed, default: {} },
    requestedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    requestedByName: { type: String, trim: true, default: null, maxlength: 120 },
    submittedAt: { type: Date, default: null },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedByName: { type: String, trim: true, default: null, maxlength: 120 },
    reviewedAt: { type: Date, default: null },
    reviewNote: { type: String, trim: true, default: null, maxlength: 1000 },
    history: { type: [historySchema], default: [] },
  },
  { timestamps: true },
);

reportSubmissionSchema.index({ organization: 1, status: 1, createdAt: -1 });
reportSubmissionSchema.index({ organization: 1, requestedBy: 1, createdAt: -1 });
reportSubmissionSchema.index({ organization: 1, branch: 1, status: 1 });

export const ReportSubmissionModel = model<ReportSubmissionLean>(
  'ReportSubmission',
  reportSubmissionSchema,
);
