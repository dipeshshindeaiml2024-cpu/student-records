import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { StudentRecord } from '../types/student.ts';

interface DeleteConfirmModalProps {
  student: StudentRecord | null;
  onClose: () => void;
  onConfirm: (student: StudentRecord) => Promise<void>;
}

export function DeleteConfirmModal({
  student,
  onClose,
  onConfirm,
}: DeleteConfirmModalProps) {
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!student) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [student, deleting, onClose]);

  if (!student) return null;

  async function handleConfirm() {
    if (!student) return;
    setDeleting(true);
    try {
      await onConfirm(student);
      onClose();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="delete-modal-title" className="text-base font-semibold text-slate-900">
            Delete Student Record
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 px-6 py-5">
          <p className="text-sm text-slate-600">
            Are you sure you want to permanently remove this record from the database?
          </p>
          <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
            <div className="font-semibold text-slate-900">{student.fullName}</div>
            <div className="mt-1 font-mono text-slate-600">
              {student.rollNumber} · {student.department} · Sem {student.semester}
            </div>
          </div>
          <p className="text-xs text-slate-500">
            This action executes <code className="font-mono text-slate-700">DELETE /api/students/{student.id}</code> and cannot be undone.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="inline-flex min-h-10 items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={deleting}
            className="inline-flex min-h-10 items-center rounded-md bg-red-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {deleting ? 'Deleting...' : 'Delete Record'}
          </button>
        </div>
      </div>
    </div>
  );
}
