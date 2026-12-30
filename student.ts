export const DEPARTMENTS = [
  'CSE',
  'IT',
  'ECE',
  'Mechanical',
  'Civil',
  'Electrical',
  'AI & ML',
] as const;

export const ENROLLMENT_STATUSES = [
  'Active',
  'Graduated',
  'On Leave',
] as const;

export type Department = (typeof DEPARTMENTS)[number];
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

export interface StudentRecord {
  id: string;
  rollNumber: string;
  fullName: string;
  email: string;
  department: Department;
  semester: number;
  cgpa: number;
  attendance: number;
  status: EnrollmentStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface StudentInput {
  rollNumber: string;
  fullName: string;
  email: string;
  department: Department;
  semester: number;
  cgpa: number;
  attendance: number;
  status: EnrollmentStatus;
}

export interface PaginatedStudentsResponse {
  data: StudentRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
  filters: {
    search: string;
    department: string;
    status: string;
    sortBy: SortField;
    sortOrder: SortOrder;
  };
}

export type SortField =
  | 'rollNumber'
  | 'fullName'
  | 'department'
  | 'semester'
  | 'cgpa'
  | 'attendance'
  | 'status'
  | 'createdAt'
  | 'updatedAt';

export type SortOrder = 'asc' | 'desc';

export interface DepartmentStat {
  department: string;
  count: number;
  avgCgpa: number;
  avgAttendance: number;
  activeCount: number;
  graduatedCount: number;
  onLeaveCount: number;
}

export interface StudentStatsResponse {
  summary: {
    totalStudents: number;
    avgCgpa: number;
    avgAttendance: number;
    activeCount: number;
    graduatedCount: number;
    onLeaveCount: number;
    lowAttendanceCount: number;
  };
  departments: DepartmentStat[];
}

export type DatabaseStatusState =
  | 'connected'
  | 'connecting'
  | 'not_configured'
  | 'disconnected'
  | 'error';

export interface HealthResponse {
  ok: boolean;
  service: string;
  timestamp: string;
  database: {
    status: DatabaseStatusState;
    connected: boolean;
    configured: boolean;
    name: string | null;
    message: string;
  };
}

export interface ImportResultResponse {
  inserted: number;
  updated: number;
  skipped: number;
  failed: number;
  errors: Array<{
    index: number;
    rollNumber?: string;
    message: string;
  }>;
}
