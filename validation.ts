import { z } from 'zod';
import {
  DEPARTMENTS,
  ENROLLMENT_STATUSES,
  type SortField,
  type SortOrder,
  type StudentRecord,
} from '../../src/types/student.ts';

export const studentInputSchema = z.object({
  rollNumber: z
    .string()
    .trim()
    .min(3, 'Roll number must be at least 3 characters.')
    .max(32, 'Roll number cannot exceed 32 characters.')
    .regex(
      /^[A-Za-z0-9\-_/]+$/,
      'Roll number may only contain letters, numbers, hyphens, underscores, or slashes.',
    )
    .transform((val) => val.toUpperCase()),
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(100, 'Full name cannot exceed 100 characters.'),
  email: z
    .string()
    .trim()
    .email('Enter a valid email address.')
    .max(120, 'Email cannot exceed 120 characters.')
    .transform((val) => val.toLowerCase()),
  department: z.enum(DEPARTMENTS, {
    message: `Department must be one of: ${DEPARTMENTS.join(', ')}.`,
  }),
  semester: z.coerce
    .number()
    .int('Semester must be a whole number.')
    .min(1, 'Semester must be between 1 and 8.')
    .max(8, 'Semester must be between 1 and 8.'),
  cgpa: z.coerce
    .number()
    .finite('CGPA must be a valid number.')
    .min(0, 'CGPA must be between 0.0 and 10.0.')
    .max(10, 'CGPA must be between 0.0 and 10.0.')
    .transform((val) => Math.round(val * 100) / 100),
  attendance: z.coerce
    .number()
    .finite('Attendance must be a valid number.')
    .min(0, 'Attendance must be between 0 and 100.')
    .max(100, 'Attendance must be between 0 and 100.')
    .transform((val) => Math.round(val * 10) / 10),
  status: z.enum(ENROLLMENT_STATUSES, {
    message: `Status must be one of: ${ENROLLMENT_STATUSES.join(', ')}.`,
  }),
});

export const importPayloadSchema = z.object({
  mode: z.enum(['skip', 'upsert']).default('skip'),
  records: z
    .array(z.unknown())
    .min(1, 'Provide at least one student record to import.')
    .max(500, 'You can import up to 500 records per batch.'),
});

export const ALLOWED_SORT_FIELDS: readonly SortField[] = [
  'rollNumber',
  'fullName',
  'department',
  'semester',
  'cgpa',
  'attendance',
  'status',
  'createdAt',
  'updatedAt',
];

export function parseSortField(value: unknown): SortField {
  if (typeof value === 'string' && ALLOWED_SORT_FIELDS.includes(value as SortField)) {
    return value as SortField;
  }
  return 'createdAt';
}

export function parseSortOrder(value: unknown): SortOrder {
  return value === 'asc' ? 'asc' : 'desc';
}

export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function getSingleQueryString(value: unknown): string {
  if (typeof value === 'string') {
    return value.trim();
  }
  return '';
}

export function formatZodErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'body';
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  // Guard against spreadsheet formula injection when CSV is opened in Excel/Sheets.
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function buildStudentsCsv(records: StudentRecord[]): string {
  const headers = [
    'rollNumber',
    'fullName',
    'email',
    'department',
    'semester',
    'cgpa',
    'attendance',
    'status',
  ];
  const rows = records.map((record) =>
    [
      record.rollNumber,
      record.fullName,
      record.email,
      record.department,
      record.semester,
      record.cgpa.toFixed(2),
      record.attendance.toFixed(1),
      record.status,
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  return [headers.join(','), ...rows].join('\r\n');
}
