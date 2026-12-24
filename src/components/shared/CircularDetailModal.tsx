import { X } from 'lucide-react';
import { formatShortDate } from '../../lib/dates';
import type { Circular } from '../../types/unitel';
import { StatusPill } from './StatusPill';

interface CircularDetailModalProps {
  circular: Circular | null;
  onClose: () => void;
}

export function CircularDetailModal({ circular, onClose }: CircularDetailModalProps) {
  if (!circular) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="circular-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[360px] rounded-[20px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <StatusPill status={circular.tag} />
            <h3
              id="circular-modal-title"
              className="text-[18px] font-bold leading-snug text-[#0F172A] dark:text-slate-100"
            >
              {circular.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close circular"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1.5 text-[12.5px] font-medium text-slate-500 dark:text-slate-400">
          {circular.subtitle}
        </p>

        <div className="mt-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3.5 text-[13.5px] leading-relaxed text-slate-700 dark:text-slate-200">
          {circular.body}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <span className="text-[12px] text-slate-400 dark:text-slate-500 tabular-nums">
            {circular.authorName} ({circular.authorRole}) • {formatShortDate(circular.date)}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#0F172A] dark:bg-indigo-600 px-4 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-indigo-500 shrink-0 cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
