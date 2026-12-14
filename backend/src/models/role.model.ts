import { Schema, model, type Types } from 'mongoose';
import { isPermission, ROLE_SCOPES, type Permission, type RoleScope } from '@anlm/shared';

export interface RoleLean {
  _id: Types.ObjectId;
  organization: Types.ObjectId;
  key: string;
  name: string;
  description: string;
  scope: RoleScope;
  permissions: Permission[];
  isSystem: boolean;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

const roleSchema = new Schema<RoleLean>(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    key: { type: String, required: true, trim: true, maxlength: 64 },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, default: '', maxlength: 500 },
    scope: { type: String, enum: ROLE_SCOPES, required: true },
    permissions: {
      type: [String],
      default: [],
      validate: {
        validator: (values: string[]) => values.every((value) => isPermission(value)),
        message: 'Role contains an unknown permission',
      },
    },
    isSystem: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

roleSchema.index({ organization: 1, key: 1 }, { unique: true });

export const RoleModel = model<RoleLean>('Role', roleSchema);
