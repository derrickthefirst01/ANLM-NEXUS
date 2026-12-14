import { Schema, model, type Types } from 'mongoose';
import { ACADEMIC_TERMS, type AcademicTerm } from '@anlm/shared';

export interface AcademicSubjectLean {
  name: string;
  marks: number;
  outOf: number;
  percent: number;
  grade: string;
}

export interface AcademicRecordLean {
  _id: Types.ObjectId;
  organization: Types.ObjectId;
  branch: Types.ObjectId;
  child: Types.ObjectId;
  school: Types.ObjectId;
  academicYear: string;
  term: AcademicTerm;
  className: string;
  subjects: AcademicSubjectLean[];
  average: number;
  grade: string;
  teacherComment?: string | null;
  recordedBy?: Types.ObjectId | null;
  recordedByName?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const subjectSchema = new Schema<AcademicSubjectLean>(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    marks: { type: Number, required: true, min: 0, max: 1000 },
    outOf: { type: Number, required: true, min: 1, max: 1000 },
    percent: { type: Number, required: true, min: 0, max: 100 },
    grade: { type: String, required: true, trim: true, maxlength: 10 },
  },
  { _id: false },
);

const academicRecordSchema = new Schema<AcademicRecordLean>(
  {
    organization: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    branch: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    child: { type: Schema.Types.ObjectId, ref: 'Child', required: true },
    school: { type: Schema.Types.ObjectId, ref: 'School', required: true },
    academicYear: { type: String, required: true, trim: true, maxlength: 4 },
    term: { type: String, enum: ACADEMIC_TERMS, required: true },
    className: { type: String, required: true, trim: true, maxlength: 40 },
    subjects: { type: [subjectSchema], default: [] },
    average: { type: Number, required: true, min: 0, max: 100 },
    grade: { type: String, required: true, trim: true, maxlength: 10 },
    teacherComment: { type: String, trim: true, default: null, maxlength: 2000 },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    recordedByName: { type: String, trim: true, default: null, maxlength: 120 },
  },
  { timestamps: true },
);

academicRecordSchema.index({ child: 1, academicYear: 1, term: 1 }, { unique: true });
academicRecordSchema.index({ organization: 1, school: 1, academicYear: 1, term: 1 });
academicRecordSchema.index({ organization: 1, branch: 1, academicYear: 1, term: 1 });
academicRecordSchema.index({ organization: 1, child: 1, createdAt: -1 });

export const AcademicRecordModel = model<AcademicRecordLean>(
  'AcademicRecord',
  academicRecordSchema,
);
