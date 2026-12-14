import { Schema, model, type Types } from 'mongoose';
import { isPermission, type Permission } from '@anlm/shared';

export interface UserLean {
  _id: Types.ObjectId;
  organization: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: Types.ObjectId;
  branchIds: Types.ObjectId[];
  isActive: boolean;
  mustChangePassword: boolean;
  permissionOverrides?: Permission[] | null;
  lastLoginAt?: Date | null;
  passwordChangedAt?: Date | null;
  avatarFileName?: string | null;
  createdBy?: Types.ObjectId | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const userSchema = new Schema<UserLean>(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true, unique: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: Schema.Types.ObjectId, ref: 'Role', required: true },
    branchIds: [{ type: Schema.Types.ObjectId, ref: 'Branch' }],
    isActive: { type: Boolean, default: true },
    mustChangePassword: { type: Boolean, default: false },
    permissionOverrides: {
      type: [String],
      default: undefined,
      validate: {
        validator: (values: string[] | null | undefined) =>
          values == null || values.every((value) => isPermission(value)),
        message: 'User contains an unknown permission override',
      },
    },
    lastLoginAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
    avatarFileName: { type: String, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

userSchema.index({ organization: 1, isActive: 1 });
userSchema.index({ role: 1 });
userSchema.index({ branchIds: 1 });

export const UserModel = model<UserLean>('User', userSchema);
