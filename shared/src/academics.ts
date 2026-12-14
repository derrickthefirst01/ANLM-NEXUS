import { z } from 'zod';

export const ACADEMIC_TERMS = ['term1', 'term2', 'term3', 'annual'] as const;
export type AcademicTerm = (typeof ACADEMIC_TERMS)[number];

export const ACADEMIC_TERM_LABELS: Record<AcademicTerm, string> = {
  term1: 'Term 1',
  term2: 'Term 2',
  term3: 'Term 3',
  annual: 'Annual',
};

export const academicYearSchema = z
  .string()
  .trim()
  .regex(/^(19|20)\d{2}$/, 'Academic year must be a four-digit year like 2026');

const optionalText = (max: number) => z.string().trim().max(max).optional();

export const academicSubjectSchema = z.object({
  name: z.string().trim().min(1, 'Subject name is required').max(60, 'Subject name is too long'),
  marks: z.coerce.number().min(0, 'Marks cannot be negative').max(1000, 'Marks are too high'),
  outOf: z.coerce.number().min(1, 'Total marks must be at least 1').max(1000, 'Total marks are too high'),
});
export type AcademicSubjectInput = z.infer<typeof academicSubjectSchema>;

export const academicRecordInputSchema = z
  .object({
    childId: z.string().trim().min(1, 'Select a child').max(64),
    schoolId: z.string().trim().min(1, 'Select a school').max(64),
    academicYear: academicYearSchema,
    term: z.enum(ACADEMIC_TERMS, { errorMap: () => ({ message: 'Select the academic term' }) }),
    className: z
      .string()
      .trim()
      .min(1, 'Class is required')
      .max(40, 'Class name is too long'),
    subjects: z
      .array(academicSubjectSchema)
      .min(1, 'Add at least one subject')
      .max(20, 'Record at most 20 subjects'),
    teacherComment: optionalText(2000),
  })
  .refine(
    (data) => {
      const names = data.subjects.map((subject) => subject.name.trim().toLowerCase());
      return new Set(names).size === names.length;
    },
    { message: 'Each subject can only appear once', path: ['subjects'] },
  )
  .refine((data) => data.subjects.every((subject) => subject.marks <= subject.outOf), {
    message: 'Marks cannot exceed the subject total',
    path: ['subjects'],
  });
export type AcademicRecordInput = z.infer<typeof academicRecordInputSchema>;

export const academicRecordUpdateSchema = z
  .object({
    schoolId: z.string().trim().min(1).max(64),
    academicYear: academicYearSchema,
    term: z.enum(ACADEMIC_TERMS),
    className: z.string().trim().min(1).max(40),
    subjects: z.array(academicSubjectSchema).min(1).max(20),
    teacherComment: optionalText(2000),
  })
  .partial();
export type AcademicRecordUpdateInput = z.infer<typeof academicRecordUpdateSchema>;

export const missingAcademicQuerySchema = z.object({
  academicYear: academicYearSchema,
  term: z.enum(ACADEMIC_TERMS),
  schoolId: z.string().trim().max(64).optional(),
  className: z.string().trim().max(40).optional(),
});

export interface AcademicSubjectDto {
  name: string;
  marks: number;
  outOf: number;
  percent: number;
  grade: string;
}

export interface AcademicChildSummary {
  id: string;
  officialId: string;
  firstName: string;
  lastName: string;
  status: string;
  isArchived: boolean;
}

export interface AcademicRecordDto {
  id: string;
  child: AcademicChildSummary;
  school: { id: string; name: string; code: string };
  academicYear: string;
  term: AcademicTerm;
  className: string;
  subjects: AcademicSubjectDto[];
  average: number;
  grade: string;
  teacherComment?: string;
  recordedByName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GradingScaleEntryDto {
  min: number;
  grade: string;
  remark: string;
}

export interface MissingAcademicRecordDto {
  child: AcademicChildSummary;
  school?: { id: string; name: string };
  className?: string;
  academicYear: string;
  term: AcademicTerm;
}
