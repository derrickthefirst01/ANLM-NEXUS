import { Schema, model, type Types } from 'mongoose';

export interface SystemSettingLean {
  _id: Types.ObjectId;
  organization: Types.ObjectId;
  key: string;
  value: unknown;
  updatedBy?: Types.ObjectId | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const systemSettingSchema = new Schema<SystemSettingLean>(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    key: { type: String, required: true, trim: true, maxlength: 100 },
    value: { type: Schema.Types.Mixed, required: false, default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

systemSettingSchema.index({ organization: 1, key: 1 }, { unique: true });

export const SystemSettingModel = model<SystemSettingLean>(
  'SystemSetting',
  systemSettingSchema,
);
