import { Schema, model, type Types } from 'mongoose';

export interface AuditLogLean {
  _id: Types.ObjectId;
  organization?: Types.ObjectId | null;
  actor?: Types.ObjectId | null;
  actorName?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  branch?: Types.ObjectId | null;
  ip?: string | null;
  userAgent?: string | null;
  reason?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt?: Date;
}

const auditLogSchema = new Schema<AuditLogLean>(
  {
    organization: { type: Schema.Types.ObjectId, ref: 'Organization', default: null, index: true },
    actor: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    actorName: { type: String, default: null, maxlength: 120 },
    actorEmail: { type: String, default: null, maxlength: 254 },
    action: { type: String, required: true, maxlength: 120 },
    entityType: { type: String, default: null, maxlength: 80 },
    entityId: { type: String, default: null, maxlength: 120 },
    branch: { type: Schema.Types.ObjectId, ref: 'Branch', default: null },
    ip: { type: String, default: null, maxlength: 100 },
    userAgent: { type: String, default: null, maxlength: 512 },
    reason: { type: String, default: null, maxlength: 500 },
    metadata: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ actor: 1, createdAt: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1 });
auditLogSchema.index({ action: 1, createdAt: -1 });

export const AuditLogModel = model<AuditLogLean>('AuditLog', auditLogSchema);
