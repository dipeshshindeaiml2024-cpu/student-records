import type { StudentStatsResponse } from '../types/student.ts';

interface StatsOverviewProps {
  stats: StudentStatsResponse | null;
  loading: boolean;
  dbConnected: boolean;
}

export function StatsOverview({ stats, loading, dbConnected }: StatsOverviewProps) {
  const summary = stats?.summary;
  const populatedDepartments = stats
    ? stats.departments.filter((d) => d.count > 0).length
    : 0;

  const cards = [
    {
      label: 'Total Students',
      value: dbConnected && summary ? String(summary.totalStudents) : '—',
      detail:
        dbConnected && summary
          ? `${summary.activeCount} active · ${summary.graduatedCount} graduated · ${summary.onLeaveCount} on leave`
          : 'Loading live student count',
    },
    {
      label: 'Average CGPA',
      value:
        dbConnected && summary && summary.totalStudents > 0
          ? summary.avgCgpa.toFixed(2)
          : '—',
      detail:
        dbConnected && summary && summary.totalStudents > 0
          ? '10.0 grading scale across all cohorts'
          : 'Calculated from stored student records',
    },
    {
      label: 'Average Attendance',
      value:
        dbConnected && summary && summary.totalStudents > 0
          ? `${summary.avgAttendance.toFixed(1)}%`
          : '—',
      detail:
        dbConnected && summary
          ? summary.lowAttendanceCount > 0
            ? `${summary.lowAttendanceCount} student${summary.lowAttendanceCount === 1 ? '' : 's'} below 75% threshold`
            : 'All enrolled students above 75% threshold'
          : 'Minimum academic threshold 75%',
    },
    {
      label: 'Departments',
      value: dbConnected && stats ? String(populatedDepartments) : '—',
      detail:
        dbConnected && stats
          ? stats.departments
              .filter((d) => d.count > 0)
              .slice(0, 3)
              .map((d) => `${d.department} ${d.count}`)
              .join(' · ') || 'No department records yet'
          : 'CSE · IT · ECE · Mechanical · Civil',
    },
  ];

  return (
    <section
      aria-label="Dashboard Summary"
      className="grid grid-cols-1 overflow-hidden rounded-lg border border-slate-200 bg-white sm:grid-cols-2 lg:grid-cols-4"
    >
      {cards.map((card, index) => (
        <div
          key={card.label}
          className={`flex flex-col justify-between gap-2 px-5 py-4 ${
            index > 0 ? 'border-t border-slate-200 sm:border-t-0' : ''
          } ${
            index % 2 === 1 ? 'sm:border-l sm:border-slate-200' : ''
          } ${index >= 2 ? 'sm:border-t sm:border-slate-200 lg:border-t-0' : ''} ${
            index > 0 ? 'lg:border-l lg:border-slate-200' : ''
          }`}
        >
          <span className="text-xs font-medium text-slate-500">{card.label}</span>
          {loading ? (
            <div className="space-y-2 py-0.5">
              <div className="h-8 w-20 animate-pulse rounded bg-slate-100" />
              <div className="h-3.5 w-36 animate-pulse rounded bg-slate-100" />
            </div>
          ) : (
            <>
              <div className="font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {card.value}
              </div>
              <p className="truncate text-xs text-slate-500" title={card.detail}>
                {card.detail}
              </p>
            </>
          )}
        </div>
      ))}
    </section>
  );
}
