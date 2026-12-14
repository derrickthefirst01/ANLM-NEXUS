import { Schema, model, type Types } from 'mongoose';
import { EVENT_STATUSES, EVENT_TYPES, type EventStatus, type EventType } from '@anlm/shared';

export interface EventLean {
  _id: Types.ObjectId;
  organization: Types.ObjectId;
  branch: Types.ObjectId;
  title: string;
  type: EventType;
  date: Date;
  startTime?: string | null;
  endTime?: string | null;
  location?: string | null;
  notes?: string | null;
  status: EventStatus;
  createdBy?: Types.ObjectId | null;
  createdByName?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const eventSchema = new Schema<EventLean>(
  {
    organization: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    branch: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    type: { type: String, enum: EVENT_TYPES, required: true },
    date: { type: Date, required: true },
    startTime: { type: String, trim: true, default: null, maxlength: 5 },
    endTime: { type: String, trim: true, default: null, maxlength: 5 },
    location: { type: String, trim: true, default: null, maxlength: 160 },
    notes: { type: String, trim: true, default: null, maxlength: 2000 },
    status: { type: String, enum: EVENT_STATUSES, default: 'scheduled', required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    createdByName: { type: String, trim: true, default: null, maxlength: 120 },
  },
  { timestamps: true },
);

eventSchema.index({ organization: 1, branch: 1, date: -1 });
eventSchema.index({ organization: 1, date: -1, type: 1 });

export const EventModel = model<EventLean>('Event', eventSchema);
