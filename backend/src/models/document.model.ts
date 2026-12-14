import { Schema, model, type Types } from 'mongoose';
import { DOCUMENT_CATEGORIES, type DocumentCategory } from '@anlm/shared';

export interface DocumentLean {
  _id: Types.ObjectId;
  organization: Types.ObjectId;
  branch: Types.ObjectId;
  child: Types.ObjectId;
  academicRecord?: Types.ObjectId | null;
  category: DocumentCategory;
  title: string;
  originalName: string;
  storedName: string;
  mimeType: string;
  size: number;
  storage: 'local';
  uploadedBy?: Types.ObjectId | null;
  uploadedByName?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const documentSchema = new Schema<DocumentLean>(
  {
    organization: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    branch: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    child: { type: Schema.Types.ObjectId, ref: 'Child', required: true },
    academicRecord: { type: Schema.Types.ObjectId, ref: 'AcademicRecord', default: null },
    category: { type: String, enum: DOCUMENT_CATEGORIES, required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    originalName: { type: String, required: true, trim: true, maxlength: 255 },
    storedName: { type: String, required: true, trim: true, maxlength: 255 },
    mimeType: { type: String, required: true, trim: true, maxlength: 100 },
    size: { type: Number, required: true, min: 0 },
    storage: { type: String, enum: ['local'], default: 'local', required: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    uploadedByName: { type: String, trim: true, default: null, maxlength: 120 },
  },
  { timestamps: true },
);

documentSchema.index({ organization: 1, child: 1, createdAt: -1 });

export const DocumentModel = model<DocumentLean>('Document', documentSchema);
