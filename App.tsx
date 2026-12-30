import { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Database,
  Download,
  FileJson,
  GraduationCap,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { DatabaseBanner } from './components/DatabaseBanner.tsx';
import { DeleteConfirmModal } from './components/DeleteConfirmModal.tsx';
import { DepartmentBreakdown } from './components/DepartmentBreakdown.tsx';
import { JsonExchangeStudio } from './components/JsonExchangeStudio.tsx';
import { JsonRecordModal } from './components/JsonRecordModal.tsx';
import { StatsOverview } from './components/StatsOverview.tsx';
import { StudentFormModal } from './components/StudentFormModal.tsx';
import { StudentTable } from './components/StudentTable.tsx';
import {
  ApiError,
  createStudent,
  deleteStudent,
  downloadExportFile,
  fetchHealth,
  fetchStats,
  fetchStudents,
  updateStudent,
} from './lib/api.ts';
import {
  DEPARTMENTS,
  ENROLLMENT_STATUSES,
  type HealthResponse,
  type PaginatedStudentsResponse,
  type SortField,
  type SortOrder,
  type StudentInput,
  type StudentRecord,
  type StudentStatsResponse,
} from './types/student.ts';

type WorkspaceView = 'records' | 'departments' | 'json';

const DEFAULT_PAGINATION: PaginatedStudentsResponse['pagination'] = {
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 1,
  hasNext: false,
  hasPrev: false,
};

const NAV_ITEMS: Array<{
  id: WorkspaceView;
  label: string;
  icon: typeof Users;
}> = [
  { id: 'records', label: 'Records', icon: Users },
  { id: 'departments', label: 'Departments', icon: Building2 },
  { id: 'json', label: 'JSON & API', icon: FileJson },
];

export default function App() {
  const [view, setView] = useState<WorkspaceView>('records');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [health, setHealth] = useState<HealthResponse['database']>({
    status: 'connecting',
    connected: false,
    configured: false,
    name: null,
    message: 'Checking database status...',
  });
  const [checkingHealth, setCheckingHealth] = useState(true);

  const [records, setRecords] = useState<StudentRecord[]>([]);
  const [pagination, setPagination] = useState(DEFAULT_PAGINATION);
  const [stats, setStats] = useState<StudentStatsResponse | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingStats, setLoadingStats] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState<SortField>('createdAt');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudentRecord | null>(null);
  const [jsonTarget, setJsonTarget] = useState<StudentRecord | null>(null);

  const [toast, setToast] = useState<{
    message: string;
    kind: 'success' | 'error';
  } | null>(null);

  const notify = useCallback((message: string, kind: 'success' | 'error' = 'success') => {
    setToast({ message, kind });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Debounce live search input so keystrokes do not flood the REST API.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const checkDatabaseHealth = useCallback(async (retry = false) => {
    setCheckingHealth(true);
    try {
      const res = await fetchHealth(retry);
      setHealth(res.data.database);
      return res.data.database.connected;
    } catch {
      setHealth({
        status: 'error',
        connected: false,
        configured: false,
        name: null,
        message: 'Could not reach the Express backend API at /api/health.',
      });
      return false;
    } finally {
      setCheckingHealth(false);
    }
  }, []);

  const loadStats = useCallback(async () => {
    setLoadingStats(true);
    try {
      const res = await fetchStats();
      setStats(res.data);
    } catch {
      setStats(null);
    } finally {
      setLoadingStats(false);
    }
  }, []);

  const loadStudents = useCallback(async () => {
    setLoadingList(true);
    setListError(null);
    try {
      const res = await fetchStudents({
        search: searchQuery,
        department: departmentFilter,
        status: statusFilter,
        sortBy,
        sortOrder,
        page,
        limit,
      });
      setRecords(res.data.data);
      setPagination(res.data.pagination);
    } catch (err) {
      setRecords([]);
      setPagination(DEFAULT_PAGINATION);
      if (err instanceof ApiError && err.status === 503) {
        void checkDatabaseHealth(false);
      } else {
        setListError(err instanceof Error ? err.message : 'Unable to load student records.');
      }
    } finally {
      setLoadingList(false);
    }
  }, [searchQuery, departmentFilter, statusFilter, sortBy, sortOrder, page, limit, checkDatabaseHealth]);

  useEffect(() => {
    void checkDatabaseHealth(false);
  }, [checkDatabaseHealth]);

  useEffect(() => {
    if (!health.connected) {
      setRecords([]);
      setPagination(DEFAULT_PAGINATION);
      setStats(null);
      return;
    }
    void loadStats();
  }, [health.connected, loadStats]);

  useEffect(() => {
    if (!health.connected) return;
    void loadStudents();
  }, [health.connected, loadStudents]);

  async function handleRetryConnection() {
    const connected = await checkDatabaseHealth(true);
    if (connected) {
      notify('Database connected.');
      await Promise.all([loadStats(), loadStudents()]);
    } else {
      notify('Database is currently unavailable. Try checking the server logs.', 'error');
    }
  }

  function handleSort(field: SortField) {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder(field === 'cgpa' || field === 'attendance' ? 'desc' : 'asc');
    }
    setPage(1);
  }

  function handleClearFilters() {
    setSearchInput('');
    setSearchQuery('');
    setDepartmentFilter('All');
    setStatusFilter('All');
    setSortBy('createdAt');
    setSortOrder('desc');
    setPage(1);
  }

  function openAddModal() {
    if (!health.connected) {
      notify('Database is not ready yet. Please retry.', 'error');
      return;
    }
    setEditingStudent(null);
    setFormModalOpen(true);
  }

  function openEditModal(student: StudentRecord) {
    setEditingStudent(student);
    setFormModalOpen(true);
  }

  async function handleSaveStudent(payload: StudentInput, id?: string) {
    if (id) {
      await updateStudent(id, payload);
      notify(`Updated ${payload.fullName} (${payload.rollNumber}).`);
    } else {
      await createStudent(payload);
      notify(`Added ${payload.fullName} (${payload.rollNumber}).`);
    }
    await Promise.all([loadStudents(), loadStats()]);
  }

  async function handleDeleteStudent(student: StudentRecord) {
    try {
      await deleteStudent(student.id);
      notify(`Deleted ${student.fullName} (${student.rollNumber}).`);
      await Promise.all([loadStudents(), loadStats()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to delete record.', 'error');
    }
  }

  async function handleQuickExportJson() {
    if (!health.connected) {
      setView('json');
      return;
    }
    try {
      await downloadExportFile('json', {
        search: searchQuery,
        department: departmentFilter,
        status: statusFilter,
        sortBy,
        sortOrder,
      });
      notify('Downloaded filtered student records as JSON.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export failed.', 'error');
    }
  }

  const hasActiveFilters = Boolean(
    searchQuery || departmentFilter !== 'All' || statusFilter !== 'All',
  );

  const viewTitle =
    view === 'records'
      ? 'Records'
      : view === 'departments'
        ? 'Departments'
        : 'JSON & API';

  const dbStatusLabel = health.connected
    ? health.name || 'Connected'
    : health.status === 'connecting'
      ? 'Connecting...'
      : health.configured
        ? 'Unreachable'
        : 'URI not set';

  const dbStatusColor = health.connected
    ? 'text-emerald-700'
    : health.status === 'connecting'
      ? 'text-slate-600'
      : 'text-amber-700';

  return (
    <div className="min-h-screen bg-[#FBF4F2] text-slate-900 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/35 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-60 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#B25648] text-white">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="truncate font-semibold tracking-tight text-slate-900 whitespace-nowrap">
              Student Records
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Primary" className="flex-1 space-y-1 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setView(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex min-h-10 w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-100 text-[#9A463A]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${active ? 'text-[#9A463A]' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Database Status Footer */}
        <div className="border-t border-slate-200 px-4 py-4">
          <div className="flex items-start gap-2.5">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium text-slate-700">JSON Database</div>
              <div className={`truncate text-xs font-medium ${dbStatusColor}`}>
                {dbStatusLabel}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleRetryConnection()}
            disabled={checkingHealth}
            className="mt-3 inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${checkingHealth ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {checkingHealth ? 'Checking...' : 'Check Connection'}
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract: Breadcrumb on left, max 2 single-line actions on right */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="hidden text-slate-500 sm:inline whitespace-nowrap">
                Academic Registry
              </span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="truncate font-semibold text-slate-900 whitespace-nowrap">
                {viewTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleQuickExportJson()}
              className="hidden min-h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:inline-flex whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[#B25648] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#9A463A] whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Student
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          <DatabaseBanner
            health={health}
            retrying={checkingHealth}
            onRetry={() => void handleRetryConnection()}
            onOpenJsonStudio={() => setView('json')}
          />

          <StatsOverview
            stats={stats}
            loading={loadingStats && health.connected}
            dbConnected={health.connected}
          />

          {view === 'records' && (
            <section className="space-y-4">
              {/* Filter & Search Toolbar */}
              <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="relative flex-1 lg:max-w-sm">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Search roll no., name, or email..."
                    aria-label="Search student records"
                    className="min-h-10 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#B25648] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={departmentFilter}
                    onChange={(e) => {
                      setDepartmentFilter(e.target.value);
                      setPage(1);
                    }}
                    aria-label="Filter by department"
                    className="min-h-10 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800"
                  >
                    <option value="All">All Departments</option>
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>

                  <div
                    role="group"
                    aria-label="Filter by enrollment status"
                    className="inline-flex items-center gap-1 rounded-md bg-slate-100 p-1"
                  >
                    {['All', ...ENROLLMENT_STATUSES].map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => {
                          setStatusFilter(status);
                          setPage(1);
                        }}
                        className={`min-h-8 rounded px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          statusFilter === status
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>

                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="min-h-10 rounded-md px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {listError && (
                <div
                  role="alert"
                  className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
                >
                  {listError}
                </div>
              )}

              <StudentTable
                records={records}
                pagination={pagination}
                sortBy={sortBy}
                sortOrder={sortOrder}
                loading={loadingList && health.connected}
                dbConnected={health.connected}
                hasActiveFilters={hasActiveFilters}
                onSort={handleSort}
                onPageChange={setPage}
                onLimitChange={(nextLimit) => {
                  setLimit(nextLimit);
                  setPage(1);
                }}
                onEdit={openEditModal}
                onDelete={setDeleteTarget}
                onViewJson={setJsonTarget}
                onClearFilters={handleClearFilters}
                onAddStudent={openAddModal}
              />
            </section>
          )}

          {view === 'departments' && (
            <DepartmentBreakdown
              stats={stats}
              loading={loadingStats && health.connected}
              dbConnected={health.connected}
              onSelectDepartment={(dept) => {
                setDepartmentFilter(dept);
                setPage(1);
                setView('records');
              }}
            />
          )}

          {view === 'json' && (
            <JsonExchangeStudio
              dbConnected={health.connected}
              onImportSuccess={async () => {
                await Promise.all([loadStats(), loadStudents()]);
              }}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <StudentFormModal
        open={formModalOpen}
        editingStudent={editingStudent}
        onClose={() => setFormModalOpen(false)}
        onSubmit={handleSaveStudent}
      />

      <DeleteConfirmModal
        student={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteStudent}
      />

      <JsonRecordModal student={jsonTarget} onClose={() => setJsonTarget(null)} />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-3 rounded-md border px-4 py-3 text-xs font-medium shadow-lg ${
            toast.kind === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-slate-200 bg-slate-900 text-white'
          }`}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
