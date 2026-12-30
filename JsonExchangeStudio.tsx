import { useEffect, useState, type ChangeEvent } from 'react';
import { Check, Copy, Download, Upload } from 'lucide-react';
import {
  ApiError,
  downloadExportFile,
  fetchSampleStudents,
  fetchStudents,
  importStudents,
} from '../lib/api.ts';
import type { ImportResultResponse } from '../types/student.ts';

interface JsonExchangeStudioProps {
  dbConnected: boolean;
  onImportSuccess: () => Promise<void>;
  onNotify: (message: string, kind?: 'success' | 'error') => void;
}

const CURL_EXAMPLES = [
  {
    title: 'Check server & database health',
    command: 'curl -i http://localhost:10000/api/health',
  },
  {
    title: 'Fetch filtered & paginated students',
    command:
      'curl "http://localhost:10000/api/students?department=CSE&status=Active&page=1&limit=5"',
  },
  {
    title: 'Create a student record (POST)',
    command: `curl -X POST http://localhost:10000/api/students \\
  -H "Content-Type: application/json" \\
  -d '{"rollNumber":"0822CS241099","fullName":"Riya Deshpande","email":"riya.deshpande@college.edu.in","department":"CSE","semester":4,"cgpa":9.12,"attendance":94.5,"status":"Active"}'`,
  },
  {
    title: 'Delete a student record (DELETE)',
    command: 'curl -X DELETE http://localhost:10000/api/students/<STUDENT_ID>',
  },
];

export function JsonExchangeStudio({
  dbConnected,
  onImportSuccess,
  onNotify,
}: JsonExchangeStudioProps) {
  const [sourceTab, setSourceTab] = useState<'live' | 'sample'>(
    dbConnected ? 'live' : 'sample',
  );
  const [previewJson, setPreviewJson] = useState<string>('');
  const [previewMeta, setPreviewMeta] = useState<{ endpoint: string; status: number } | null>(
    null,
  );
  const [loadingPreview, setLoadingPreview] = useState(false);

  const [importText, setImportText] = useState('');
  const [importMode, setImportMode] = useState<'skip' | 'upsert'>('skip');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{
    status: number;
    data: ImportResultResponse;
  } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    setSourceTab(dbConnected ? 'live' : 'sample');
  }, [dbConnected]);

  useEffect(() => {
    let active = true;
    setLoadingPreview(true);

    const load = async () => {
      try {
        if (sourceTab === 'sample') {
          const res = await fetchSampleStudents();
          if (!active) return;
          setPreviewMeta({ endpoint: 'GET /api/students/sample', status: res.status });
          setPreviewJson(JSON.stringify(res.data, null, 2));
        } else {
          const res = await fetchStudents({ page: 1, limit: 25, sortBy: 'rollNumber', sortOrder: 'asc' });
          if (!active) return;
          setPreviewMeta({ endpoint: 'GET /api/students?page=1&limit=25', status: res.status });
          setPreviewJson(JSON.stringify(res.data, null, 2));
        }
      } catch (err) {
        if (!active) return;
        const status = err instanceof ApiError ? err.status : 500;
        const message = err instanceof Error ? err.message : 'Request failed.';
        setPreviewMeta({
          endpoint: sourceTab === 'sample' ? 'GET /api/students/sample' : 'GET /api/students',
          status,
        });
        setPreviewJson(JSON.stringify({ error: true, status, message }, null, 2));
      } finally {
        if (active) setLoadingPreview(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [sourceTab, dbConnected]);

  async function handleCopyText(id: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onNotify('Clipboard access was blocked by the browser.', 'error');
    }
  }

  async function handleDownload(format: 'json' | 'csv') {
    if (!dbConnected && format === 'csv') {
      onNotify('Database is unavailable for CSV export.', 'error');
      return;
    }

    if (!dbConnected && format === 'json') {
      const blob = new Blob([previewJson], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'sample-students.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify('Downloaded sample seed JSON file.');
      return;
    }

    try {
      await downloadExportFile(format);
      onNotify(`Exported live student records as ${format.toUpperCase()}.`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to export records.',
        'error',
      );
    }
  }

  function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImportText(typeof reader.result === 'string' ? reader.result : '');
      setImportError(null);
      setImportResult(null);
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  async function handleLoadSampleIntoEditor() {
    try {
      const res = await fetchSampleStudents();
      setImportText(JSON.stringify(res.data.records, null, 2));
      setImportError(null);
      setImportResult(null);
    } catch {
      onNotify('Unable to load sample seed JSON.', 'error');
    }
  }

  async function handleRunImport() {
    setImportError(null);
    setImportResult(null);

    if (!dbConnected) {
      setImportError('Database is not ready yet. Please wait and retry.');
      return;
    }

    if (!importText.trim()) {
      setImportError('Paste a JSON array of student objects or upload a .json file first.');
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(importText);
    } catch {
      setImportError('Invalid JSON syntax. Check brackets, quotes, and trailing commas.');
      return;
    }

    let records: unknown[];
    if (Array.isArray(parsed)) {
      records = parsed;
    } else if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'students' in parsed &&
      Array.isArray((parsed as { students: unknown }).students)
    ) {
      records = (parsed as { students: unknown[] }).students;
    } else if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'records' in parsed &&
      Array.isArray((parsed as { records: unknown }).records)
    ) {
      records = (parsed as { records: unknown[] }).records;
    } else {
      setImportError(
        'Provide a JSON array `[...]`, or an object containing a `"students"` or `"records"` array.',
      );
      return;
    }

    setImporting(true);
    try {
      const response = await importStudents(records, importMode);
      setImportResult(response);
      if (response.data.inserted > 0 || response.data.updated > 0) {
        onNotify(
          `Import complete: ${response.data.inserted} inserted, ${response.data.updated} updated.`,
        );
        await onImportSuccess();
      } else {
        onNotify('No new records were imported. Review the validation summary.', 'error');
      }
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Unable to import JSON records.',
      );
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Live / Sample JSON Viewer & Export */}
        <section className="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white xl:col-span-7">
          <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">JSON Response Viewer</h2>
              <p className="text-xs text-slate-500">
                Inspect exact REST API JSON payloads for practical verification and export.
              </p>
            </div>
            <div className="inline-flex items-center gap-1 rounded-md bg-slate-100 p-1 self-start">
              <button
                type="button"
                onClick={() => setSourceTab('live')}
                className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  sourceTab === 'live'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Live API
              </button>
              <button
                type="button"
                onClick={() => setSourceTab('sample')}
                className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  sourceTab === 'sample'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sample Seed
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-5 py-2.5 text-xs">
            <span className="font-mono text-slate-700">
              {previewMeta ? `${previewMeta.endpoint} · HTTP ${previewMeta.status}` : 'Loading...'}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyText('preview', previewJson)}
                className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {copiedId === 'preview' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedId === 'preview' ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => void handleDownload('json')}
                className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {dbConnected ? 'Export JSON' : 'Download Sample'}
              </button>
              <button
                type="button"
                onClick={() => void handleDownload('csv')}
                disabled={!dbConnected}
                className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export CSV
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto bg-slate-950 p-5 text-xs leading-relaxed text-slate-100 max-h-[460px] min-h-[300px]">
            {loadingPreview ? (
              <p className="font-mono text-slate-400">Requesting JSON payload...</p>
            ) : (
              <pre className="font-mono">{previewJson}</pre>
            )}
          </div>
        </section>

        {/* Bulk JSON Import */}
        <section className="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white xl:col-span-5">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">Import JSON Records</h2>
            <p className="text-xs text-slate-500">
              Upload a `.json` file or paste an array of student objects to POST in bulk.
            </p>
          </div>

          <div className="flex flex-1 flex-col gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Upload JSON
                  <input
                    type="file"
                    accept="application/json,.json"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => void handleLoadSampleIntoEditor()}
                  className="inline-flex min-h-9 items-center rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  Load 18 Samples
                </button>
              </div>

              <select
                value={importMode}
                onChange={(e) => setImportMode(e.target.value as 'skip' | 'upsert')}
                aria-label="Duplicate roll number handling"
                className="min-h-9 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
              >
                <option value="skip">Skip duplicates</option>
                <option value="upsert">Update duplicates</option>
              </select>
            </div>

            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={`[\n  {\n    "rollNumber": "0822CS241099",\n    "fullName": "Riya Deshpande",\n    "email": "riya.deshpande@college.edu.in",\n    "department": "CSE",\n    "semester": 4,\n    "cgpa": 9.12,\n    "attendance": 94.5,\n    "status": "Active"\n  }\n]`}
              spellCheck={false}
              className="min-h-[220px] flex-1 resize-y rounded-md border border-slate-300 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#B25648] focus:bg-white focus:outline-none"
            />

            {importError && (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              >
                {importError}
              </div>
            )}

            {importResult && (
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs space-y-2">
                <div className="font-medium text-slate-900 tabular-nums">
                  HTTP {importResult.status} · {importResult.data.inserted} inserted ·{' '}
                  {importResult.data.updated} updated · {importResult.data.skipped} skipped ·{' '}
                  {importResult.data.failed} failed
                </div>
                {importResult.data.errors.length > 0 && (
                  <ul className="max-h-24 space-y-1 overflow-auto text-red-700 font-mono text-[11px]">
                    {importResult.data.errors.slice(0, 6).map((err, i) => (
                      <li key={i}>
                        Row {err.index + 1}
                        {err.rollNumber ? ` (${err.rollNumber})` : ''}: {err.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleRunImport()}
              disabled={importing || !dbConnected}
              className="inline-flex min-h-10 w-full items-center justify-center rounded-md bg-[#B25648] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#9A463A] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
            >
              {importing
                ? 'Importing records...'
                : dbConnected
                  ? 'Import Records'
                  : 'Database Unavailable'}
            </button>
          </div>
        </section>
      </div>

      {/* Viva cURL Reference */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">REST API Quick Reference</h2>
          <p className="text-xs text-slate-500">
            Copyable terminal commands targeting the local production server on http://localhost:10000.
          </p>
        </div>
        <div className="divide-y divide-slate-200">
          {CURL_EXAMPLES.map((item) => (
            <div
              key={item.title}
              className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-xs font-medium text-slate-800">{item.title}</div>
                <pre className="overflow-x-auto rounded bg-slate-50 px-3 py-2 font-mono text-[11px] leading-relaxed text-slate-700 border border-slate-200">
                  {item.command}
                </pre>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyText(item.title, item.command)}
                className="inline-flex min-h-8 items-center gap-1.5 self-start rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 sm:mt-5"
              >
                {copiedId === item.title ? (
                  <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedId === item.title ? 'Copied' : 'Copy'}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
