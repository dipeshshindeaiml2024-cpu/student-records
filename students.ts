import express, { type Request, type Response } from 'express';
import { SAMPLE_STUDENTS } from '../data/sampleStudents.ts';
import {
  StoreError,
  bulkImportStudents,
  createStudent,
  deleteStudent,
  getAllFilteredStudents,
  getStudentById,
  getStudentStats,
  listStudents,
  updateStudent,
} from '../store/studentStore.ts';
import {
  buildStudentsCsv,
  formatZodErrors,
  getSingleQueryString,
  importPayloadSchema,
  parseSortField,
  parseSortOrder,
  studentInputSchema,
} from '../utils/validation.ts';

const router = express.Router();

function handleError(res: Response, err: unknown, fallbackCode: string): void {
  if (err instanceof StoreError) {
    res.status(err.status).json({
      error: err.code,
      message: err.message,
      ...(err.code === 'DUPLICATE_ROLL_NUMBER'
        ? { details: { rollNumber: err.message } }
        : {}),
    });
    return;
  }

  const message = err instanceof Error ? err.message : 'An unexpected server error occurred.';
  res.status(500).json({
    error: fallbackCode,
    message,
  });
}

// Read-only sample seed data for JSON inspection / viva demonstration
router.get('/sample', (_req: Request, res: Response) => {
  res.status(200).json({
    source: 'sample-seed',
    count: SAMPLE_STUDENTS.length,
    description:
      'Sample Indian engineering student records matching the Student validation schema.',
    records: SAMPLE_STUDENTS,
  });
});

// Dashboard summary & department breakdown
router.get('/stats', async (_req: Request, res: Response) => {
  try {
    const stats = await getStudentStats();
    res.status(200).json(stats);
  } catch (err) {
    handleError(res, err, 'STATS_FETCH_FAILED');
  }
});

// Export filtered or all student records as JSON or CSV
router.get('/export', async (req: Request, res: Response) => {
  try {
    const format = getSingleQueryString(req.query.format).toLowerCase() === 'csv' ? 'csv' : 'json';
    const records = await getAllFilteredStudents({
      search: getSingleQueryString(req.query.search).slice(0, 80),
      department: getSingleQueryString(req.query.department) || 'All',
      status: getSingleQueryString(req.query.status) || 'All',
      sortBy: parseSortField(req.query.sortBy),
      sortOrder: parseSortOrder(req.query.sortOrder),
    });

    if (format === 'csv') {
      const csv = buildStudentsCsv(records);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="students-${new Date().toISOString().slice(0, 10)}.csv"`,
      );
      res.status(200).send(csv);
      return;
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="students-${new Date().toISOString().slice(0, 10)}.json"`,
    );
    res.status(200).send(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          count: records.length,
          students: records,
        },
        null,
        2,
      ),
    );
  } catch (err) {
    handleError(res, err, 'EXPORT_FAILED');
  }
});

// Bulk JSON import with strict per-record Zod validation
router.post('/import', async (req: Request, res: Response) => {
  const parsed = importPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'INVALID_IMPORT_PAYLOAD',
      message: 'Please provide a JSON object with a non-empty "records" array.',
      details: formatZodErrors(parsed.error),
    });
    return;
  }

  try {
    const validatedItems = parsed.data.records.map((rawItem, index) => {
      const check = studentInputSchema.safeParse(rawItem);
      if (!check.success) {
        const firstIssue = check.error.issues[0];
        const maybeRoll =
          typeof rawItem === 'object' && rawItem !== null && 'rollNumber' in rawItem
            ? String((rawItem as { rollNumber?: unknown }).rollNumber ?? '')
            : undefined;
        return {
          index,
          rollNumber: maybeRoll || undefined,
          error: firstIssue
            ? `${firstIssue.path.join('.') || 'record'}: ${firstIssue.message}`
            : 'Invalid student record.',
        };
      }
      return { index, input: check.data };
    });

    const result = await bulkImportStudents(validatedItems, parsed.data.mode);
    const statusCode = result.inserted > 0 || result.updated > 0 ? 200 : 400;
    res.status(statusCode).json(result);
  } catch (err) {
    handleError(res, err, 'IMPORT_FAILED');
  }
});

// GET /api/students?search=&department=&status=&sortBy=&sortOrder=&page=&limit=
router.get('/', async (req: Request, res: Response) => {
  try {
    const parsedPage = Number.parseInt(getSingleQueryString(req.query.page), 10);
    const parsedLimit = Number.parseInt(getSingleQueryString(req.query.limit), 10);
    const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
    const limit =
      Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 100) : 10;

    const response = await listStudents({
      search: getSingleQueryString(req.query.search).slice(0, 80),
      department: getSingleQueryString(req.query.department) || 'All',
      status: getSingleQueryString(req.query.status) || 'All',
      sortBy: parseSortField(req.query.sortBy),
      sortOrder: parseSortOrder(req.query.sortOrder),
      page,
      limit,
    });

    res.status(200).json(response);
  } catch (err) {
    handleError(res, err, 'STUDENTS_FETCH_FAILED');
  }
});

// GET /api/students/:id
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const student = await getStudentById(String(req.params.id ?? ''));
    res.status(200).json(student);
  } catch (err) {
    handleError(res, err, 'STUDENT_FETCH_FAILED');
  }
});

// POST /api/students
router.post('/', async (req: Request, res: Response) => {
  const parsed = studentInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Please correct the highlighted fields and try again.',
      details: formatZodErrors(parsed.error),
    });
    return;
  }

  try {
    const created = await createStudent(parsed.data);
    res.status(201).json(created);
  } catch (err) {
    handleError(res, err, 'STUDENT_CREATE_FAILED');
  }
});

// PUT /api/students/:id
router.put('/:id', async (req: Request, res: Response) => {
  const parsed = studentInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Please correct the highlighted fields and try again.',
      details: formatZodErrors(parsed.error),
    });
    return;
  }

  try {
    const updated = await updateStudent(String(req.params.id ?? ''), parsed.data);
    res.status(200).json(updated);
  } catch (err) {
    handleError(res, err, 'STUDENT_UPDATE_FAILED');
  }
});

// DELETE /api/students/:id
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const deleted = await deleteStudent(String(req.params.id ?? ''));
    res.status(200).json({
      deleted: true,
      id: deleted.id,
      rollNumber: deleted.rollNumber,
      message: `Deleted record for ${deleted.fullName} (${deleted.rollNumber}).`,
    });
  } catch (err) {
    handleError(res, err, 'STUDENT_DELETE_FAILED');
  }
});

export default router;
