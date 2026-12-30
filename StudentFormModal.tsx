import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { ApiError } from '../lib/api.ts';
import {
  DEPARTMENTS,
  ENROLLMENT_STATUSES,
  type Department,
  type EnrollmentStatus,
  type StudentInput,
  type StudentRecord,
} from '../types/student.ts';

interface StudentFormModalProps {
  open: boolean;
  editingStudent: StudentRecord | null;
  onClose: () => void;
  onSubmit: (payload: StudentInput, id?: string) => Promise<void>;
}

interface FormState {
  rollNumber: string;
  fullName: string;
  email: string;
  department: Department;
  semester: string;
  cgpa: string;
  attendance: string;
  status: EnrollmentStatus;
}

const INITIAL_FORM: FormState = {
  rollNumber: '',
  fullName: '',
  email: '',
  department: 'CSE',
  semester: '4',
  cgpa: '8.00',
  attendance: '85.0',
  status: 'Active',
};

export function StudentFormModal({
  open,
  editingStudent,
  onClose,
  onSubmit,
}: StudentFormModalProps) {
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingStudent) {
      setForm({
        rollNumber: editingStudent.rollNumber,
        fullName: editingStudent.fullName,
        email: editingStudent.email,
        department: editingStudent.department,
        semester: String(editingStudent.semester),
        cgpa: editingStudent.cgpa.toFixed(2),
        attendance: editingStudent.attendance.toFixed(1),
        status: editingStudent.status,
      });
    } else {
      setForm(INITIAL_FORM);
    }
    setFieldErrors({});
    setFormError(null);
  }, [open, editingStudent]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  function validate(): StudentInput | null {
    const errors: Record<string, string> = {};
    const roll = form.rollNumber.trim().toUpperCase();
    const name = form.fullName.trim();
    const email = form.email.trim().toLowerCase();
    const semester = Number(form.semester);
    const cgpa = Number(form.cgpa);
    const attendance = Number(form.attendance);

    if (roll.length < 3 || roll.length > 32 || !/^[A-Z0-9\-_/]+$/.test(roll)) {
      errors.rollNumber = 'Enter 3–32 alphanumeric characters (hyphens/slashes allowed).';
    }
    if (name.length < 2) {
      errors.fullName = 'Full name must be at least 2 characters.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = 'Enter a valid email address.';
    }
    if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
      errors.semester = 'Semester must be a whole number from 1 to 8.';
    }
    if (!Number.isFinite(cgpa) || cgpa < 0 || cgpa > 10) {
      errors.cgpa = 'CGPA must be between 0.00 and 10.00.';
    }
    if (!Number.isFinite(attendance) || attendance < 0 || attendance > 100) {
      errors.attendance = 'Attendance must be between 0 and 100%.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return null;
    }

    return {
      rollNumber: roll,
      fullName: name,
      email,
      department: form.department,
      semester,
      cgpa: Math.round(cgpa * 100) / 100,
      attendance: Math.round(attendance * 10) / 10,
      status: form.status,
    };
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const payload = validate();
    if (!payload) return;

    setSubmitting(true);
    try {
      await onSubmit(payload, editingStudent?.id);
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(`${err.message} (HTTP ${err.status})`);
        if (err.details) {
          setFieldErrors(err.details);
        }
      } else {
        setFormError(err instanceof Error ? err.message : 'Unable to save student record.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  const inputBase =
    'w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#B25648] focus:outline-none';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-form-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="w-full max-w-xl rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="student-form-title" className="text-base font-semibold text-slate-900">
              {editingStudent ? 'Edit Student Record' : 'Add Student Record'}
            </h2>
            <p className="text-xs text-slate-500">
              {editingStudent
                ? `PUT /api/students/${editingStudent.id}`
                : 'POST /api/students · Validated with Zod'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4 px-6 py-5">
          {formError && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="rollNumber" className="mb-1.5 block text-xs font-medium text-slate-700">
                Roll Number <span className="text-red-600">*</span>
              </label>
              <input
                id="rollNumber"
                type="text"
                value={form.rollNumber}
                onChange={(e) => setForm((f) => ({ ...f, rollNumber: e.target.value }))}
                placeholder="0822CS231001"
                className={`${inputBase} font-mono uppercase ${
                  fieldErrors.rollNumber ? 'border-red-400' : 'border-slate-300'
                }`}
              />
              {fieldErrors.rollNumber && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.rollNumber}</p>
              )}
            </div>

            <div>
              <label htmlFor="fullName" className="mb-1.5 block text-xs font-medium text-slate-700">
                Full Name <span className="text-red-600">*</span>
              </label>
              <input
                id="fullName"
                type="text"
                value={form.fullName}
                onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                placeholder="Aarav Sharma"
                className={`${inputBase} ${
                  fieldErrors.fullName ? 'border-red-400' : 'border-slate-300'
                }`}
              />
              {fieldErrors.fullName && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.fullName}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-slate-700">
              Email Address <span className="text-red-600">*</span>
            </label>
            <input
              id="email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="aarav.sharma@college.edu.in"
              className={`${inputBase} ${
                fieldErrors.email ? 'border-red-400' : 'border-slate-300'
              }`}
            />
            {fieldErrors.email && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="department" className="mb-1.5 block text-xs font-medium text-slate-700">
                Department / Course
              </label>
              <select
                id="department"
                value={form.department}
                onChange={(e) =>
                  setForm((f) => ({ ...f, department: e.target.value as Department }))
                }
                className={`${inputBase} border-slate-300`}
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="status" className="mb-1.5 block text-xs font-medium text-slate-700">
                Enrollment Status
              </label>
              <select
                id="status"
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value as EnrollmentStatus }))
                }
                className={`${inputBase} border-slate-300`}
              >
                {ENROLLMENT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="semester" className="mb-1.5 block text-xs font-medium text-slate-700">
                Semester (1–8)
              </label>
              <input
                id="semester"
                type="number"
                min={1}
                max={8}
                step={1}
                value={form.semester}
                onChange={(e) => setForm((f) => ({ ...f, semester: e.target.value }))}
                className={`${inputBase} font-mono tabular-nums ${
                  fieldErrors.semester ? 'border-red-400' : 'border-slate-300'
                }`}
              />
              {fieldErrors.semester && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.semester}</p>
              )}
            </div>

            <div>
              <label htmlFor="cgpa" className="mb-1.5 block text-xs font-medium text-slate-700">
                CGPA (0–10)
              </label>
              <input
                id="cgpa"
                type="number"
                min={0}
                max={10}
                step={0.01}
                value={form.cgpa}
                onChange={(e) => setForm((f) => ({ ...f, cgpa: e.target.value }))}
                className={`${inputBase} font-mono tabular-nums ${
                  fieldErrors.cgpa ? 'border-red-400' : 'border-slate-300'
                }`}
              />
              {fieldErrors.cgpa && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.cgpa}</p>
              )}
            </div>

            <div>
              <label htmlFor="attendance" className="mb-1.5 block text-xs font-medium text-slate-700">
                Attendance %
              </label>
              <input
                id="attendance"
                type="number"
                min={0}
                max={100}
                step={0.1}
                value={form.attendance}
                onChange={(e) => setForm((f) => ({ ...f, attendance: e.target.value }))}
                className={`${inputBase} font-mono tabular-nums ${
                  fieldErrors.attendance ? 'border-red-400' : 'border-slate-300'
                }`}
              />
              {fieldErrors.attendance && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.attendance}</p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="inline-flex min-h-10 items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-10 items-center rounded-md bg-[#B25648] px-5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#9A463A] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {submitting
                ? 'Saving...'
                : editingStudent
                  ? 'Save Changes'
                  : 'Create Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
