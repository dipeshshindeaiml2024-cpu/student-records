import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  DEPARTMENTS,
  type DepartmentStat,
  type HealthResponse,
  type ImportResultResponse,
  type PaginatedStudentsResponse,
  type SortField,
  type SortOrder,
  type StudentInput,
  type StudentRecord,
  type StudentStatsResponse,
} from '../../src/types/student.ts';
import { SAMPLE_STUDENTS } from '../data/sampleStudents.ts';

interface StoreFileShape {
  version: number;
  updatedAt: string;
  students: StudentRecord[];
}

export class StoreError extends Error {
  public readonly code: 'DUPLICATE_ROLL_NUMBER' | 'NOT_FOUND' | 'INVALID_ID';
  public readonly status: number;

  constructor(
    code: 'DUPLICATE_ROLL_NUMBER' | 'NOT_FOUND' | 'INVALID_ID',
    message: string,
    status: number,
  ) {
    super(message);
    this.name = 'StoreError';
    this.code = code;
    this.status = status;
  }
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'students.json');
const ID_PATTERN = /^[A-Za-z0-9\-_]{3,64}$/;

let cache: StudentRecord[] | null = null;
let initPromise: Promise<void> | null = null;
let writeQueue: Promise<void> = Promise.resolve();
let tempCounter = 0;

function makeRecord(input: StudentInput, existing?: StudentRecord): StudentRecord {
  const now = new Date().toISOString();
  return {
    id: existing?.id ?? crypto.randomUUID(),
    rollNumber: input.rollNumber.trim().toUpperCase(),
    fullName: input.fullName.trim(),
    email: input.email.trim().toLowerCase(),
    department: input.department,
    semester: input.semester,
    cgpa: Number(input.cgpa.toFixed(2)),
    attendance: Number(input.attendance.toFixed(1)),
    status: input.status,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
}

async function persistAtomically(records: StudentRecord[]): Promise<void> {
  await fs.promises.mkdir(DATA_DIR, { recursive: true });
  const payload: StoreFileShape = {
    version: 1,
    updatedAt: new Date().toISOString(),
    students: records,
  };
  const tempPath = path.join(
    DATA_DIR,
    `students.json.tmp.${process.pid}.${++tempCounter}`,
  );
  await fs.promises.writeFile(tempPath, JSON.stringify(payload, null, 2), 'utf-8');
  await fs.promises.rename(tempPath, DATA_FILE);
}

function enqueueWrite(records: StudentRecord[]): Promise<void> {
  const snapshot = records.map((item) => ({ ...item }));
  const next = writeQueue.then(() => persistAtomically(snapshot));
  // Keep queue chain alive even if an individual write fails.
  writeQueue = next.catch(() => {});
  return next;
}

export async function initializeStore(): Promise<void> {
  if (cache !== null) {
    return;
  }
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    await fs.promises.mkdir(DATA_DIR, { recursive: true });

    if (fs.existsSync(DATA_FILE)) {
      const raw = await fs.promises.readFile(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<StoreFileShape> | StudentRecord[];
      if (Array.isArray(parsed)) {
        cache = parsed;
      } else if (parsed && Array.isArray(parsed.students)) {
        cache = parsed.students;
      } else {
        cache = [];
      }
      return;
    }

    // First boot: initialize persistent JSON database with sample college records.
    const now = new Date().toISOString();
    cache = SAMPLE_STUDENTS.map((item, idx) => ({
      id: `stu-${String(idx + 1).padStart(3, '0')}`,
      ...item,
      rollNumber: item.rollNumber.toUpperCase(),
      email: item.email.toLowerCase(),
      cgpa: Number(item.cgpa.toFixed(2)),
      attendance: Number(item.attendance.toFixed(1)),
      createdAt: new Date(Date.now() - (SAMPLE_STUDENTS.length - idx) * 3600_000).toISOString(),
      updatedAt: now,
    }));
    await persistAtomically(cache);
  })();

  try {
    await initPromise;
  } finally {
    initPromise = null;
  }
}

async function getRecordsRef(): Promise<StudentRecord[]> {
  await initializeStore();
  return cache ?? [];
}

export function getStoreHealth(): HealthResponse['database'] {
  const ready = cache !== null;
  return {
    status: ready ? 'connected' : 'connecting',
    connected: ready,
    configured: true,
    name: 'data/students.json',
    message: ready
      ? `Local JSON database ready (${cache?.length ?? 0} records stored in data/students.json).`
      : 'Initializing local JSON database...',
  };
}

export function isValidStudentId(id: string): boolean {
  return ID_PATTERN.test(id);
}

function compareValues(a: StudentRecord, b: StudentRecord, sortBy: SortField): number {
  switch (sortBy) {
    case 'semester':
    case 'cgpa':
    case 'attendance':
      return a[sortBy] - b[sortBy];
    case 'createdAt':
    case 'updatedAt':
      return String(a[sortBy] ?? '').localeCompare(String(b[sortBy] ?? ''));
    default:
      return String(a[sortBy]).localeCompare(String(b[sortBy]), undefined, {
        sensitivity: 'base',
      });
  }
}

export function filterAndSortRecords(
  records: StudentRecord[],
  options: {
    search?: string;
    department?: string;
    status?: string;
    sortBy: SortField;
    sortOrder: SortOrder;
  },
): StudentRecord[] {
  const term = options.search?.trim().toLowerCase() ?? '';
  const dept = options.department && options.department !== 'All' ? options.department : '';
  const status = options.status && options.status !== 'All' ? options.status : '';

  const filtered = records.filter((record) => {
    if (dept && record.department !== dept) return false;
    if (status && record.status !== status) return false;
    if (term) {
      const hay = `${record.rollNumber} ${record.fullName} ${record.email} ${record.department}`.toLowerCase();
      if (!hay.includes(term)) return false;
    }
    return true;
  });

  const multiplier = options.sortOrder === 'asc' ? 1 : -1;
  return filtered.sort((a, b) => {
    const primary = compareValues(a, b, options.sortBy);
    if (primary !== 0) return primary * multiplier;
    return a.rollNumber.localeCompare(b.rollNumber);
  });
}

export async function listStudents(options: {
  search?: string;
  department?: string;
  status?: string;
  sortBy: SortField;
  sortOrder: SortOrder;
  page: number;
  limit: number;
}): Promise<PaginatedStudentsResponse> {
  const records = await getRecordsRef();
  const sorted = filterAndSortRecords(records, options);
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / options.limit));
  const safePage = Math.min(Math.max(1, options.page), totalPages);
  const offset = (safePage - 1) * options.limit;
  const pageData = sorted.slice(offset, offset + options.limit);

  return {
    data: pageData,
    pagination: {
      page: safePage,
      limit: options.limit,
      total,
      totalPages,
      hasNext: safePage < totalPages,
      hasPrev: safePage > 1,
    },
    filters: {
      search: options.search ?? '',
      department: options.department || 'All',
      status: options.status || 'All',
      sortBy: options.sortBy,
      sortOrder: options.sortOrder,
    },
  };
}

export async function getAllFilteredStudents(options: {
  search?: string;
  department?: string;
  status?: string;
  sortBy: SortField;
  sortOrder: SortOrder;
}): Promise<StudentRecord[]> {
  const records = await getRecordsRef();
  return filterAndSortRecords(records, options);
}

export async function getStudentById(id: string): Promise<StudentRecord> {
  if (!isValidStudentId(id)) {
    throw new StoreError('INVALID_ID', 'The provided student ID format is invalid.', 400);
  }
  const records = await getRecordsRef();
  const found = records.find((r) => r.id === id);
  if (!found) {
    throw new StoreError('NOT_FOUND', 'Student record not found.', 404);
  }
  return { ...found };
}

export async function createStudent(input: StudentInput): Promise<StudentRecord> {
  const records = await getRecordsRef();
  const normalizedRoll = input.rollNumber.trim().toUpperCase();
  if (records.some((r) => r.rollNumber === normalizedRoll)) {
    throw new StoreError(
      'DUPLICATE_ROLL_NUMBER',
      `A student with roll number ${normalizedRoll} already exists.`,
      409,
    );
  }

  const created = makeRecord(input);
  const updated = [created, ...records];
  cache = updated;
  await enqueueWrite(updated);
  return { ...created };
}

export async function updateStudent(
  id: string,
  input: StudentInput,
): Promise<StudentRecord> {
  if (!isValidStudentId(id)) {
    throw new StoreError('INVALID_ID', 'The provided student ID format is invalid.', 400);
  }
  const records = await getRecordsRef();
  const index = records.findIndex((r) => r.id === id);
  if (index === -1) {
    throw new StoreError('NOT_FOUND', 'Student record not found.', 404);
  }

  const normalizedRoll = input.rollNumber.trim().toUpperCase();
  if (records.some((r) => r.rollNumber === normalizedRoll && r.id !== id)) {
    throw new StoreError(
      'DUPLICATE_ROLL_NUMBER',
      `Another student already uses roll number ${normalizedRoll}.`,
      409,
    );
  }

  const saved = makeRecord(input, records[index]);
  const next = [...records];
  next[index] = saved;
  cache = next;
  await enqueueWrite(next);
  return { ...saved };
}

export async function deleteStudent(id: string): Promise<StudentRecord> {
  if (!isValidStudentId(id)) {
    throw new StoreError('INVALID_ID', 'The provided student ID format is invalid.', 400);
  }
  const records = await getRecordsRef();
  const target = records.find((r) => r.id === id);
  if (!target) {
    throw new StoreError('NOT_FOUND', 'Student record not found.', 404);
  }

  const next = records.filter((r) => r.id !== id);
  cache = next;
  await enqueueWrite(next);
  return { ...target };
}

export async function getStudentStats(): Promise<StudentStatsResponse> {
  const records = await getRecordsRef();
  const totalStudents = records.length;

  let cgpaSum = 0;
  let attendanceSum = 0;
  let activeCount = 0;
  let graduatedCount = 0;
  let onLeaveCount = 0;
  let lowAttendanceCount = 0;

  const deptTotals = new Map<
    string,
    {
      count: number;
      cgpaSum: number;
      attendanceSum: number;
      activeCount: number;
      graduatedCount: number;
      onLeaveCount: number;
    }
  >();

  for (const record of records) {
    cgpaSum += record.cgpa;
    attendanceSum += record.attendance;
    if (record.status === 'Active') activeCount += 1;
    else if (record.status === 'Graduated') graduatedCount += 1;
    else if (record.status === 'On Leave') onLeaveCount += 1;
    if (record.attendance < 75) lowAttendanceCount += 1;

    const bucket = deptTotals.get(record.department) ?? {
      count: 0,
      cgpaSum: 0,
      attendanceSum: 0,
      activeCount: 0,
      graduatedCount: 0,
      onLeaveCount: 0,
    };
    bucket.count += 1;
    bucket.cgpaSum += record.cgpa;
    bucket.attendanceSum += record.attendance;
    if (record.status === 'Active') bucket.activeCount += 1;
    else if (record.status === 'Graduated') bucket.graduatedCount += 1;
    else if (record.status === 'On Leave') bucket.onLeaveCount += 1;
    deptTotals.set(record.department, bucket);
  }

  const departments: DepartmentStat[] = DEPARTMENTS.map((dept) => {
    const b = deptTotals.get(dept);
    if (!b || b.count === 0) {
      return {
        department: dept,
        count: 0,
        avgCgpa: 0,
        avgAttendance: 0,
        activeCount: 0,
        graduatedCount: 0,
        onLeaveCount: 0,
      };
    }
    return {
      department: dept,
      count: b.count,
      avgCgpa: Number((b.cgpaSum / b.count).toFixed(2)),
      avgAttendance: Number((b.attendanceSum / b.count).toFixed(1)),
      activeCount: b.activeCount,
      graduatedCount: b.graduatedCount,
      onLeaveCount: b.onLeaveCount,
    };
  }).sort((a, b) => b.count - a.count || a.department.localeCompare(b.department));

  return {
    summary: {
      totalStudents,
      avgCgpa: totalStudents > 0 ? Number((cgpaSum / totalStudents).toFixed(2)) : 0,
      avgAttendance:
        totalStudents > 0 ? Number((attendanceSum / totalStudents).toFixed(1)) : 0,
      activeCount,
      graduatedCount,
      onLeaveCount,
      lowAttendanceCount,
    },
    departments,
  };
}

export async function bulkImportStudents(
  validatedItems: Array<{ index: number; input?: StudentInput; rollNumber?: string; error?: string }>,
  mode: 'skip' | 'upsert',
): Promise<ImportResultResponse> {
  const records = [...(await getRecordsRef())];
  const byRoll = new Map<string, number>();
  records.forEach((rec, idx) => byRoll.set(rec.rollNumber, idx));

  const result: ImportResultResponse = {
    inserted: 0,
    updated: 0,
    skipped: 0,
    failed: 0,
    errors: [],
  };

  for (const item of validatedItems) {
    if (item.error || !item.input) {
      result.failed += 1;
      result.errors.push({
        index: item.index,
        rollNumber: item.rollNumber,
        message: item.error ?? 'Invalid student record.',
      });
      continue;
    }

    const roll = item.input.rollNumber.trim().toUpperCase();
    const existingIndex = byRoll.get(roll);

    if (existingIndex !== undefined) {
      if (mode === 'upsert') {
        const updatedRecord = makeRecord(item.input, records[existingIndex]);
        records[existingIndex] = updatedRecord;
        result.updated += 1;
      } else {
        result.skipped += 1;
      }
    } else {
      const created = makeRecord(item.input);
      byRoll.set(roll, records.length);
      records.push(created);
      result.inserted += 1;
    }
  }

  if (result.inserted > 0 || result.updated > 0) {
    cache = records;
    await enqueueWrite(records);
  }

  return result;
}

export async function seedSampleRecords(): Promise<{
  inserted: number;
  updated: number;
  total: number;
}> {
  const result = await bulkImportStudents(
    SAMPLE_STUDENTS.map((input, index) => ({ index, input })),
    'upsert',
  );
  const current = await getRecordsRef();
  return {
    inserted: result.inserted,
    updated: result.updated,
    total: current.length,
  };
}
