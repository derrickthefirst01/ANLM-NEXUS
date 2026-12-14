import type { DocumentDto, DocumentUploadInput } from '@anlm/shared';
import { api } from '@/lib/api';
import { saveBlob } from '@/lib/download';

export interface DocumentUploadForm extends DocumentUploadInput {
  file: File;
}

export async function fetchChildDocuments(childId: string): Promise<DocumentDto[]> {
  const result = await api.get<{ documents: DocumentDto[] }>(`/documents/child/${childId}`);
  return result.documents;
}

export async function uploadDocument(input: DocumentUploadForm): Promise<DocumentDto> {
  const form = new FormData();
  form.set('childId', input.childId);
  form.set('category', input.category);
  form.set('title', input.title);
  if (input.academicRecordId) form.set('academicRecordId', input.academicRecordId);
  form.set('file', input.file);
  const result = await api.post<{ document: DocumentDto }>('/documents', form);
  return result.document;
}

export async function downloadDocument(document: DocumentDto): Promise<void> {
  const file = await api.getFile(`/documents/${document.id}/download`);
  saveBlob(file.blob, file.fileName ?? document.originalName);
}
