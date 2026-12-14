import { openDB, type DBSchema } from 'idb';
import type { AttendanceStatus } from '@anlm/shared';

export interface QueuedAttendanceRecord {
  clientUuid: string;
  eventId: string;
  eventTitle?: string;
  officialId?: string;
  childId?: string;
  status: AttendanceStatus;
  checkInAt: string;
  notes?: string;
  queuedAt: string;
}

interface AttendanceQueueDb extends DBSchema {
  'attendance-queue': { key: string; value: QueuedAttendanceRecord };
}

function getDb() {
  return openDB<AttendanceQueueDb>('anlm-attendance', 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('attendance-queue')) {
        db.createObjectStore('attendance-queue', { keyPath: 'clientUuid' });
      }
    },
  });
}

export async function listQueuedAttendance(): Promise<QueuedAttendanceRecord[]> {
  const db = await getDb();
  const rows = await db.getAll('attendance-queue');
  return rows.sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));
}

export async function enqueueAttendance(record: QueuedAttendanceRecord): Promise<void> {
  const db = await getDb();
  await db.put('attendance-queue', record);
}

export async function removeQueuedAttendance(clientUuids: string[]): Promise<void> {
  if (clientUuids.length === 0) return;
  const db = await getDb();
  const tx = db.transaction('attendance-queue', 'readwrite');
  await Promise.all(clientUuids.map((uuid) => tx.store.delete(uuid)));
  await tx.done;
}

export async function hasQueuedEntry(
  eventId: string,
  officialId: string | undefined,
  childId: string | undefined,
): Promise<boolean> {
  const rows = await listQueuedAttendance();
  return rows.some(
    (row) =>
      row.eventId === eventId &&
      ((childId && row.childId === childId) ||
        (officialId && row.officialId?.toUpperCase() === officialId.toUpperCase())),
  );
}
