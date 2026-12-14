import { fileTypeFromBuffer } from 'file-type';
import { and, desc, eq } from 'drizzle-orm';
import {
  DOCUMENT_ALLOWED_MIME,
  DOCUMENT_MAX_BYTES,
  type DocumentDto,
  type DocumentUploadInput,
} from '@anlm/shared';
import type { AuthContext } from '../middleware/authenticate';
import { getDb, newId } from '../db/client';
import {
  academicRecords,
  documents,
  type ChildRow,
  type DocumentRow,
} from '../db/schema';
import { AppError } from '../utils/app-error';
import { toDocumentDto } from '../utils/dto';
import { isRecordId } from '../utils/ids';
import { saveLocalFile } from '../utils/storage';
import { recordAudit } from './audit.service';
import { findChildOr404 } from './child.service';

const EXTENSIONS: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
};

export async function uploadDocument(
  auth: AuthContext,
  input: DocumentUploadInput,
  file: Express.Multer.File | undefined,
): Promise<DocumentDto> {
  if (!file || file.size === 0) {
    throw AppError.badRequest('Attach a PDF or image file');
  }
  if (file.size > DOCUMENT_MAX_BYTES) {
    throw AppError.badRequest('The file is larger than 10 MB');
  }

  const child = await findChildOr404(auth, input.childId);

  const detected = await fileTypeFromBuffer(file.buffer);
  const extension = detected ? EXTENSIONS[detected.mime] : undefined;
  if (!detected || !extension || !(DOCUMENT_ALLOWED_MIME as readonly string[]).includes(detected.mime)) {
    throw AppError.badRequest('Only PDF, JPEG or PNG files are supported');
  }

  let academicRecordId: string | null = null;
  if (input.academicRecordId) {
    if (!isRecordId(input.academicRecordId)) {
      throw AppError.badRequest('Selected academic record is invalid');
    }
    const recordRows = await getDb()
      .select()
      .from(academicRecords)
      .where(
        and(
          eq(academicRecords.id, input.academicRecordId),
          eq(academicRecords.childId, child.id),
          eq(academicRecords.organizationId, auth.organizationId),
        ),
      )
      .limit(1);
    const record = recordRows[0];
    if (!record) throw AppError.badRequest('Selected academic record was not found for this child');
    academicRecordId = record.id;
  }

  const { storedName } = await saveLocalFile(
    file.buffer,
    {
      organizationId: auth.organizationId,
      branchId: child.branchId,
      childId: child.id,
    },
    extension,
  );

  const rows = await getDb()
    .insert(documents)
    .values({
      id: newId(),
      organizationId: auth.organizationId,
      branchId: child.branchId,
      childId: child.id,
      academicRecordId,
      category: input.category,
      title: input.title,
      originalName: sanitizeName(file.originalname),
      storedName,
      mimeType: detected.mime,
      size: file.size,
      storage: 'local',
      uploadedBy: auth.userId,
      uploadedByName: auth.name,
    })
    .returning();

  const document = rows[0];
  if (!document) throw new Error('Could not save document');

  await recordAudit({
    organizationId: auth.organizationId,
    actor: { id: auth.userId, name: auth.name, email: auth.email },
    action: 'document.uploaded',
    entityType: 'document',
    entityId: document.id,
    branchId: child.branchId,
    metadata: {
      childId: child.id,
      category: document.category,
      mimeType: document.mimeType,
      size: document.size,
    },
  });

  return toDocumentDto(document, child);
}

function sanitizeName(name: string): string {
  return name.replace(/[\\/]/g, '_').slice(0, 255);
}

export async function listChildDocuments(
  auth: AuthContext,
  childId: string,
): Promise<DocumentDto[]> {
  const child = await findChildOr404(auth, childId);
  const rows = await getDb()
    .select()
    .from(documents)
    .where(
      and(
        eq(documents.organizationId, auth.organizationId),
        eq(documents.childId, child.id),
      ),
    )
    .orderBy(desc(documents.createdAt));
  return rows.map((document) => toDocumentDto(document, child));
}

export async function loadDocumentForDownload(
  auth: AuthContext,
  documentId: string,
): Promise<{ document: DocumentRow; child: ChildRow }> {
  if (!isRecordId(documentId)) throw AppError.notFound('Document not found');
  const rows = await getDb()
    .select()
    .from(documents)
    .where(and(eq(documents.id, documentId), eq(documents.organizationId, auth.organizationId)))
    .limit(1);
  const document = rows[0];
  if (!document) throw AppError.notFound('Document not found');
  const child = await findChildOr404(auth, document.childId);
  return { document, child };
}
