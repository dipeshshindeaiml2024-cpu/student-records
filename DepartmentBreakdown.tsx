import { ArrowRight } from 'lucide-react';
import type { StudentStatsResponse } from '../types/student.ts';

interface DepartmentBreakdownProps {
  stats: StudentStatsResponse | null;
  loading: boolean;
  dbConnected: boolean;
  onSelectDepartment: (department: string) => void;
}

export function DepartmentBreakdown({
  stats,
  loading,
  dbConnected,
  onSelectDepartment,
}: DepartmentBreakdownProps) {
  if (!dbConnected) {
    return (
      <section className="rounded-lg border border-slate-200 bg-white px-6 py-16 text-center">
        <h2 className="text-base font-semibold text-slate-900">
          Department statistics are unavailable
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
          Wait for the local JSON database to finish initializing to view department headcounts, CGPA averages, and attendance rates.
        </p>
      </section>
    );
  }

  if (loading || !stats) {
    return (
      <section className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-200">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="flex items-center justify-between gap-6 px-6 py-5">
            <div className="space-y-2">
              <div className="h-4 w-32 animate-pulse rounded bg-slate-100" />
              <div className="h-3 w-48 animate-pulse rounded bg-slate-100" />
            </div>
            <div className="h-5 w-40 animate-pulse rounded bg-slate-100" />
          </div>
        ))}
      </section>
    );
  }

  const maxCount = Math.max(1, ...stats.departments.map((d) => d.count));
  const totalStudents = Math.max(1, stats.summary.totalStudents);

  return (
    <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="flex flex-col gap-1 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Department Overview</h2>
          <p className="text-xs text-slate-500">
            Enrollment counts, average CGPA, and attendance calculated from stored student records.
          </p>
        </div>
        <span className="font-mono text-xs text-slate-500 tabular-nums">
          {stats.summary.totalStudents} total students
        </span>
      </div>

      <div className="divide-y divide-slate-200">
        {stats.departments.map((dept) => {
          const sharePercent =
            stats.summary.totalStudents > 0
              ? ((dept.count / totalStudents) * 100).toFixed(1)
              : '0.0';
          const barWidth = dept.count > 0 ? Math.max(6, (dept.count / maxCount) * 100) : 0;

          return (
            <div
              key={dept.department}
              className="flex flex-col gap-4 px-6 py-4 transition-colors hover:bg-slate-50/70 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="min-w-[200px] space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">{dept.department}</h3>
                  <span className="text-xs text-slate-400" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono text-xs text-slate-600 tabular-nums">
                    {dept.count} {dept.count === 1 ? 'student' : 'students'} ({sharePercent}%)
                  </span>
                </div>
                <p className="text-xs text-slate-500 tabular-nums">
                  {dept.activeCount} active
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  {dept.graduatedCount} graduated
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  {dept.onLeaveCount} on leave
                </p>
              </div>

              <div className="flex-1 lg:max-w-xs">
                <div className="h-2 w-full overflow-hidden rounded-sm bg-slate-100">
                  <div
                    className="h-full bg-[#B25648] transition-all duration-300"
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 lg:justify-end">
                <div className="text-left lg:text-right">
                  <div className="text-[11px] text-slate-500">Avg CGPA</div>
                  <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {dept.count > 0 ? dept.avgCgpa.toFixed(2) : '—'}
                  </div>
                </div>
                <div className="text-left lg:text-right">
                  <div className="text-[11px] text-slate-500">Avg Attendance</div>
                  <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {dept.count > 0 ? `${dept.avgAttendance.toFixed(1)}%` : '—'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectDepartment(dept.department)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
                >
                  View Records
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
