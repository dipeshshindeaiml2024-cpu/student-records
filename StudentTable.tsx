import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  EnrollmentStatus,
  PaginatedStudentsResponse,
  SortField,
  SortOrder,
  StudentRecord,
} from '../types/student.ts';

interface StudentTableProps {
  records: StudentRecord[];
  pagination: PaginatedStudentsResponse['pagination'];
  sortBy: SortField;
  sortOrder: SortOrder;
  loading: boolean;
  dbConnected: boolean;
  hasActiveFilters: boolean;
  onSort: (field: SortField) => void;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
  onEdit: (student: StudentRecord) => void;
  onDelete: (student: StudentRecord) => void;
  onViewJson: (student: StudentRecord) => void;
  onClearFilters: () => void;
  onAddStudent: () => void;
}

const STATUS_COLOR: Record<EnrollmentStatus, string> = {
  Active: 'text-emerald-700',
  Graduated: 'text-blue-700',
  'On Leave': 'text-amber-700',
};

function SortHeader({
  label,
  field,
  activeField,
  activeOrder,
  align = 'left',
  onSort,
}: {
  label: string;
  field: SortField;
  activeField: SortField;
  activeOrder: SortOrder;
  align?: 'left' | 'right';
  onSort: (field: SortField) => void;
}) {
  const isActive = activeField === field;
  const Icon = !isActive ? ArrowUpDown : activeOrder === 'asc' ? ArrowUp : ArrowDown;

  return (
    <th
      scope="col"
      className={`px-4 py-3 text-xs font-medium text-slate-500 whitespace-nowrap ${
        align === 'right' ? 'text-right' : 'text-left'
      }`}
    >
      <button
        type="button"
        onClick={() => onSort(field)}
        className={`inline-flex items-center gap-1.5 transition-colors hover:text-slate-900 whitespace-nowrap ${
          isActive ? 'text-slate-900 font-semibold' : ''
        } ${align === 'right' ? 'flex-row-reverse' : ''}`}
      >
        <span>{label}</span>
        <Icon className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-[#9A463A]' : 'text-slate-400'}`} aria-hidden="true" />
      </button>
    </th>
  );
}

export function StudentTable({
  records,
  pagination,
  sortBy,
  sortOrder,
  loading,
  dbConnected,
  hasActiveFilters,
  onSort,
  onPageChange,
  onLimitChange,
  onEdit,
  onDelete,
  onViewJson,
  onClearFilters,
  onAddStudent,
}: StudentTableProps) {
  const startIndex = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endIndex = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[880px] border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70">
              <SortHeader
                label="Roll No."
                field="rollNumber"
                activeField={sortBy}
                activeOrder={sortOrder}
                onSort={onSort}
              />
              <SortHeader
                label="Student"
                field="fullName"
                activeField={sortBy}
                activeOrder={sortOrder}
                onSort={onSort}
              />
              <SortHeader
                label="Department"
                field="department"
                activeField={sortBy}
                activeOrder={sortOrder}
                onSort={onSort}
              />
              <SortHeader
                label="Sem"
                field="semester"
                activeField={sortBy}
                activeOrder={sortOrder}
                align="right"
                onSort={onSort}
              />
              <SortHeader
                label="CGPA"
                field="cgpa"
                activeField={sortBy}
                activeOrder={sortOrder}
                align="right"
                onSort={onSort}
              />
              <SortHeader
                label="Attendance"
                field="attendance"
                activeField={sortBy}
                activeOrder={sortOrder}
                align="right"
                onSort={onSort}
              />
              <SortHeader
                label="Status"
                field="status"
                activeField={sortBy}
                activeOrder={sortOrder}
                onSort={onSort}
              />
              <th
                scope="col"
                className="px-4 py-3 text-right text-xs font-medium text-slate-500 whitespace-nowrap"
              >
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/80 text-sm">
            {loading ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <tr key={idx} className="h-[52px]">
                  <td className="px-4 py-3">
                    <div className="h-4 w-28 animate-pulse rounded bg-slate-100" />
                  </td>
                  <td className="px-4 py-3">
                    <div className="space-y-1.5">
                      <div className="h-4 w-36 animate-pulse rounded bg-slate-100" />
                      <div className="h-3 w-44 animate-pulse rounded bg-slate-100" />
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="h-4 w-16 animate-pulse rounded bg-slate-100" />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="ml-auto h-4 w-6 animate-pulse rounded bg-slate-100" />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="ml-auto h-4 w-10 animate-pulse rounded bg-slate-100" />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="ml-auto h-4 w-14 animate-pulse rounded bg-slate-100" />
                  </td>
                  <td className="px-4 py-3">
                    <div className="h-4 w-16 animate-pulse rounded bg-slate-100" />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="ml-auto h-4 w-20 animate-pulse rounded bg-slate-100" />
                  </td>
                </tr>
              ))
            ) : !dbConnected ? (
              <tr>
                <td colSpan={8} className="px-6 py-16 text-center">
                  <p className="text-sm font-medium text-slate-900">
                    Waiting for student database
                  </p>
                  <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">
                    Restart the server or click Check Connection to initialize{' '}
                    <code className="font-mono text-slate-700">data/students.json</code>.
                  </p>
                </td>
              </tr>
            ) : records.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-6 py-16 text-center">
                  <p className="text-sm font-medium text-slate-900">
                    {hasActiveFilters ? 'No matching student records' : 'No student records yet'}
                  </p>
                  <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">
                    {hasActiveFilters
                      ? 'Adjust your search query or department and status filters to view records.'
                      : 'Add your first student record or run npm run seed from VS Code to load 18 sample records.'}
                  </p>
                  <div className="mt-5 flex items-center justify-center gap-2">
                    {hasActiveFilters ? (
                      <button
                        type="button"
                        onClick={onClearFilters}
                        className="inline-flex min-h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                      >
                        Reset Filters
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onAddStudent}
                        className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[#B25648] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#9A463A] whitespace-nowrap shrink-0"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Add First Student
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              records.map((student) => {
                const lowAttendance = student.attendance < 75;
                return (
                  <tr
                    key={student.id}
                    className="transition-colors hover:bg-slate-50/80"
                  >
                    <td className="px-4 py-3 font-mono text-[13px] font-medium text-slate-800 whitespace-nowrap tabular-nums">
                      {student.rollNumber}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900 whitespace-nowrap">
                        {student.fullName}
                      </div>
                      <div className="text-xs text-slate-500 whitespace-nowrap">
                        {student.email}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[13px] text-slate-700 whitespace-nowrap">
                      {student.department}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[13px] text-slate-700 tabular-nums whitespace-nowrap">
                      {student.semester}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[13px] font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {student.cgpa.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <span
                        className={`font-mono text-[13px] tabular-nums ${
                          lowAttendance ? 'font-medium text-amber-700' : 'text-slate-700'
                        }`}
                      >
                        {student.attendance.toFixed(1)}%
                      </span>
                      {lowAttendance && (
                        <span className="ml-1.5 text-[11px] font-medium text-amber-700">
                          Low
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`text-[13px] font-medium ${STATUS_COLOR[student.status]}`}>
                        {student.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onViewJson(student)}
                          aria-label={`View JSON for ${student.fullName}`}
                          title="Inspect JSON"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Code2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEdit(student)}
                          aria-label={`Edit ${student.fullName}`}
                          title="Edit record"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#9A463A]"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(student)}
                          aria-label={`Delete ${student.fullName}`}
                          title="Delete record"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50/40 px-4 py-3 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <span className="tabular-nums">
            Showing <strong className="font-medium text-slate-900">{startIndex}</strong>–
            <strong className="font-medium text-slate-900">{endIndex}</strong> of{' '}
            <strong className="font-medium text-slate-900">{pagination.total}</strong> records
          </span>
          <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
            ·
          </span>
          <label className="inline-flex items-center gap-2">
            <span>Rows</span>
            <select
              value={pagination.limit}
              onChange={(e) => onLimitChange(Number(e.target.value))}
              aria-label="Rows per page"
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </label>
        </div>

        <div className="flex items-center gap-2">
          <span className="mr-1 tabular-nums text-slate-500">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={!pagination.hasPrev || loading || !dbConnected}
            onClick={() => onPageChange(pagination.page - 1)}
            aria-label="Previous page"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={!pagination.hasNext || loading || !dbConnected}
            onClick={() => onPageChange(pagination.page + 1)}
            aria-label="Next page"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
