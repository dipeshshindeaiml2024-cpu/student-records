import { AlertTriangle, RefreshCw, FileJson } from 'lucide-react';
import type { HealthResponse } from '../types/student.ts';

interface DatabaseBannerProps {
  health: HealthResponse['database'];
  retrying: boolean;
  onRetry: () => void;
  onOpenJsonStudio: () => void;
}

export function DatabaseBanner({
  health,
  retrying,
  onRetry,
  onOpenJsonStudio,
}: DatabaseBannerProps) {
  if (health.connected) {
    return null;
  }

  const title =
    health.status === 'connecting'
      ? 'Initializing student database'
      : 'Student database unavailable';

  return (
    <section
      role="alert"
      className="rounded-lg border border-amber-200 bg-amber-50/70 px-5 py-4 text-slate-900"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <AlertTriangle
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
            <p className="max-w-3xl text-sm leading-relaxed text-slate-700">
              {health.message}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRetry}
            disabled={retrying}
            className="inline-flex min-h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${retrying ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {retrying ? 'Checking...' : 'Retry Connection'}
          </button>
          <button
            type="button"
            onClick={onOpenJsonStudio}
            className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[#B25648] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#9A463A] whitespace-nowrap shrink-0"
          >
            <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
            Sample JSON
          </button>
        </div>
      </div>
    </section>
  );
}
