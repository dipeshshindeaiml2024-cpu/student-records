import { useEffect, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { fetchStudentById } from '../lib/api.ts';
import type { StudentRecord } from '../types/student.ts';

interface JsonRecordModalProps {
  student: StudentRecord | null;
  onClose: () => void;
}

export function JsonRecordModal({ student, onClose }: JsonRecordModalProps) {
  const [payload, setPayload] = useState<string>('');
  const [httpStatus, setHttpStatus] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!student) return;
    let active = true;
    setLoading(true);
    setError(null);
    setCopied(false);

    fetchStudentById(student.id)
      .then((res) => {
        if (!active) return;
        setHttpStatus(res.status);
        setPayload(JSON.stringify(res.data, null, 2));
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load JSON payload.');
        setPayload(JSON.stringify(student, null, 2));
        setHttpStatus(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [student]);

  useEffect(() => {
    if (!student) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [student, onClose]);

  if (!student) return null;

  async function handleCopy() {
    if (!payload) return;
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="json-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <h2 id="json-modal-title" className="truncate text-base font-semibold text-slate-900">
              JSON Document — {student.rollNumber}
            </h2>
            <p className="truncate font-mono text-xs text-slate-500">
              GET /api/students/{student.id}
              {httpStatus ? ` · HTTP ${httpStatus}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 py-5">
          {error && (
            <p className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {error}
            </p>
          )}
          <div className="overflow-auto rounded-md border border-slate-200 bg-slate-950 p-4 text-xs leading-relaxed text-slate-100 max-h-[380px]">
            {loading ? (
              <p className="font-mono text-slate-400">Fetching live record...</p>
            ) : (
              <pre className="font-mono">{payload}</pre>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            onClick={() => void handleCopy()}
            disabled={!payload}
            className="inline-flex min-h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy JSON
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-10 items-center rounded-md bg-[#B25648] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#9A463A] whitespace-nowrap shrink-0"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
