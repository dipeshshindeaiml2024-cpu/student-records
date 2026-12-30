import type {
  HealthResponse,
  ImportResultResponse,
  PaginatedStudentsResponse,
  SortField,
  SortOrder,
  StudentInput,
  StudentRecord,
  StudentStatsResponse,
} from '../types/student.ts';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, string>;

  constructor(
    status: number,
    message: string,
    code = 'API_ERROR',
    details?: Record<string, string>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<{ status: number; data: T }> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const obj = typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
    throw new ApiError(
      response.status,
      typeof obj.message === 'string'
        ? obj.message
        : `Request failed with HTTP ${response.status}`,
      typeof obj.error === 'string' ? obj.error : 'API_ERROR',
      typeof obj.details === 'object' && obj.details !== null
        ? (obj.details as Record<string, string>)
        : undefined,
    );
  }

  return { status: response.status, data: parsed as T };
}

export async function fetchHealth(retry = false): Promise<{ status: number; data: HealthResponse }> {
  const url = retry ? '/api/health?retry=true' : '/api/health';
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  const data = (await response.json()) as HealthResponse;
  return { status: response.status, data };
}

export interface ListStudentsParams {
  search?: string;
  department?: string;
  status?: string;
  sortBy?: SortField;
  sortOrder?: SortOrder;
  page?: number;
  limit?: number;
}

export function buildStudentsQuery(params: ListStudentsParams): string {
  const sp = new URLSearchParams();
  if (params.search?.trim()) sp.set('search', params.search.trim());
  if (params.department && params.department !== 'All') sp.set('department', params.department);
  if (params.status && params.status !== 'All') sp.set('status', params.status);
  if (params.sortBy) sp.set('sortBy', params.sortBy);
  if (params.sortOrder) sp.set('sortOrder', params.sortOrder);
  if (params.page) sp.set('page', String(params.page));
  if (params.limit) sp.set('limit', String(params.limit));
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export async function fetchStudents(
  params: ListStudentsParams,
): Promise<{ status: number; data: PaginatedStudentsResponse }> {
  return requestJson<PaginatedStudentsResponse>(`/api/students${buildStudentsQuery(params)}`);
}

export async function fetchStudentById(
  id: string,
): Promise<{ status: number; data: StudentRecord }> {
  return requestJson<StudentRecord>(`/api/students/${encodeURIComponent(id)}`);
}

export async function createStudent(
  payload: StudentInput,
): Promise<{ status: number; data: StudentRecord }> {
  return requestJson<StudentRecord>('/api/students', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateStudent(
  id: string,
  payload: StudentInput,
): Promise<{ status: number; data: StudentRecord }> {
  return requestJson<StudentRecord>(`/api/students/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteStudent(
  id: string,
): Promise<{ status: number; data: { deleted: boolean; id: string; rollNumber: string; message: string } }> {
  return requestJson(`/api/students/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function fetchStats(): Promise<{ status: number; data: StudentStatsResponse }> {
  return requestJson<StudentStatsResponse>('/api/students/stats');
}

export async function fetchSampleStudents(): Promise<{
  status: number;
  data: { source: string; count: number; description: string; records: StudentInput[] };
}> {
  return requestJson('/api/students/sample');
}

export async function importStudents(
  records: unknown[],
  mode: 'skip' | 'upsert',
): Promise<{ status: number; data: ImportResultResponse }> {
  const response = await fetch('/api/students/import', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ mode, records }),
  });

  const data = (await response.json()) as ImportResultResponse & { message?: string; error?: string };

  if (response.status >= 500 || response.status === 503) {
    throw new ApiError(
      response.status,
      data.message || 'Database is unavailable for importing records.',
      data.error || 'IMPORT_UNAVAILABLE',
    );
  }

  return { status: response.status, data };
}

export async function downloadExportFile(
  format: 'json' | 'csv',
  params: Pick<ListStudentsParams, 'search' | 'department' | 'status' | 'sortBy' | 'sortOrder'> = {},
): Promise<void> {
  const qs = buildStudentsQuery(params);
  const separator = qs ? '&' : '?';
  const url = `/api/students/export${qs}${separator}format=${format}`;
  const response = await fetch(url);
  if (!response.ok) {
    let message = `Export failed with HTTP ${response.status}`;
    try {
      const errJson = (await response.json()) as { message?: string };
      if (errJson.message) message = errJson.message;
    } catch {
      // ignore parse failure
    }
    throw new ApiError(response.status, message);
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `students-${new Date().toISOString().slice(0, 10)}.${format}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}
