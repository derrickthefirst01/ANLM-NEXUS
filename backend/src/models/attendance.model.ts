import { Schema, model, type Types } from 'mongoose';
import {
  ATTENDANCE_METHODS,
  ATTENDANCE_STATUSES,
  type AttendanceMethod,
  type AttendanceStatus,
} from '@anlm/shared';

export interface AttendanceLean {
  _id: Types.ObjectId;
  organization: Types.ObjectId;
  branch: Types.ObjectId;
  event: Types.ObjectId;
  child: Types.ObjectId;
  status: AttendanceStatus;
  checkInAt: Date;
  recordedBy?: Types.ObjectId | null;
  recordedByName?: string | null;
  method: AttendanceMethod;
  clientUuid?: string | null;
  notes?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const attendanceSchema = new Schema<AttendanceLean>(
  {
    organization: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    branch: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    event: { type: Schema.Types.ObjectId, ref: 'Event', required: true },
    child: { type: Schema.Types.ObjectId, ref: 'Child', required: true },
    status: { type: String, enum: ATTENDANCE_STATUSES, required: true },
    checkInAt: { type: Date, default: () => new Date() },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    recordedByName: { type: String, trim: true, default: null, maxlength: 120 },
    method: { type: String, enum: ATTENDANCE_METHODS, default: 'id_lookup', required: true },
    clientUuid: { type: String, trim: true, maxlength: 64 },
    notes: { type: String, trim: true, default: null, maxlength: 500 },
  },
  { timestamps: true },
);

attendanceSchema.index({ event: 1, child: 1 }, { unique: true });
attendanceSchema.index(
  { organization: 1, clientUuid: 1 },
  { unique: true, partialFilterExpression: { clientUuid: { $type: 'string' } } },
);
attendanceSchema.index({ organization: 1, child: 1, checkInAt: -1 });
attendanceSchema.index({ organization: 1, event: 1, status: 1 });

export const AttendanceModel = model<AttendanceLean>('Attendance', attendanceSchema);
