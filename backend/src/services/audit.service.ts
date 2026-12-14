import { logger } from '../config/logger';
import { getDb, newId } from '../db/client';
import { auditLogs } from '../db/schema';

export interface AuditEvent {
  organizationId?: string | null;
  actor?: {
    id: string;
    name?: string | null;
    email?: string | null;
  } | null;
  actorName?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType?: string;
  entityId?: string;
  branchId?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  reason?: string | null;
  metadata?: Record<string, unknown> | null;
}

/**
 * Append-only audit trail. There are intentionally no update/delete paths for
 * audit records anywhere in the application.
 */
export async function recordAudit(event: AuditEvent): Promise<void> {
  try {
    await getDb()
      .insert(auditLogs)
      .values({
        id: newId(),
        organizationId: event.organizationId ?? null,
        actorId: event.actor?.id ?? null,
        actorName: event.actor?.name ?? event.actorName ?? null,
        actorEmail: event.actor?.email ?? event.actorEmail ?? null,
        action: event.action,
        entityType: event.entityType ?? null,
        entityId: event.entityId != null ? String(event.entityId) : null,
        branchId: event.branchId ?? null,
        ip: event.ip ?? null,
        userAgent: event.userAgent ?? null,
        reason: event.reason ?? null,
        metadata: event.metadata ?? null,
      });
  } catch (err) {
    logger.error({ err }, 'Failed to record audit event');
  }
}
