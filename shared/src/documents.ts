import { z } from 'zod';

export const DOCUMENT_CATEGORIES = [
  'academic_report',
  'school_letter',
  'medical_record',
  'other',
] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  academic_report: 'Academic report',
  school_letter: 'School letter',
  medical_record: 'Medical record',
  other: 'Other document',
};

export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;
export const DOCUMENT_ALLOWED_MIME = ['application/pdf', 'image/jpeg', 'image/png'] as const;

export const documentUploadSchema = z.object({
  childId: z.string().trim().min(1, 'Select a child').max(64),
  category: z.enum(DOCUMENT_CATEGORIES, {
    errorMap: () => ({ message: 'Select a document category' }),
  }),
  title: z.string().trim().min(2, 'Document title is required').max(120, 'Title is too long'),
  academicRecordId: z.string().trim().max(64).optional(),
});
export type DocumentUploadInput = z.infer<typeof documentUploadSchema>;

export interface DocumentChildSummary {
  id: string;
  officialId: string;
  firstName: string;
  lastName: string;
}

export interface DocumentDto {
  id: string;
  child: DocumentChildSummary;
  category: DocumentCategory;
  title: string;
  originalName: string;
  mimeType: string;
  size: number;
  uploadedByName?: string;
  createdAt: string;
}
