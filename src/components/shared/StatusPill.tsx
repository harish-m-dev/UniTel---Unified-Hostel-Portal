import type {
  CircularTag,
  LeaveStage,
  MealTokenStatus,
  RepairStatus,
} from '../../types/unitel';

type PillVariant =
  | LeaveStage
  | RepairStatus
  | MealTokenStatus
  | CircularTag
  | 'Draft'
  | 'Neutral';

const VARIANT_CLASSES: Record<PillVariant, string> = {
  // Leave stages
  Submitted: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:ring-1 dark:ring-slate-700/80',
  'Parent approval': 'bg-[#FFEDD5] text-[#9A3412] dark:bg-orange-950/60 dark:text-orange-300 dark:ring-1 dark:ring-orange-800/60',
  'Tutor review': 'bg-[#FEF3C7] text-[#92400E] dark:bg-amber-950/60 dark:text-amber-300 dark:ring-1 dark:ring-amber-800/60',
  Warden: 'bg-[#E0E7FF] text-[#3730A3] dark:bg-indigo-950/70 dark:text-indigo-300 dark:ring-1 dark:ring-indigo-700/60',
  Approved: 'bg-[#D1FAE5] text-[#065F46] dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-1 dark:ring-emerald-800/60',
  Declined: 'bg-[#FEE2E2] text-[#991B1B] dark:bg-rose-950/60 dark:text-rose-300 dark:ring-1 dark:ring-rose-800/60',
  // Repair statuses
  Open: 'bg-[#FEE2E2] text-[#BE123C] dark:bg-rose-950/60 dark:text-rose-300 dark:ring-1 dark:ring-rose-800/60',
  Scheduled: 'bg-[#FEF3C7] text-[#92400E] dark:bg-amber-950/60 dark:text-amber-300 dark:ring-1 dark:ring-amber-800/60',
  'Awaiting OTP': 'bg-[#DBEAFE] text-[#1E40AF] dark:bg-sky-950/60 dark:text-sky-300 dark:ring-1 dark:ring-sky-800/60',
  Resolved: 'bg-[#D1FAE5] text-[#065F46] dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-1 dark:ring-emerald-800/60',
  // Mess token statuses
  Used: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 dark:ring-1 dark:ring-slate-700/80',
  Available: 'bg-[#D1FAE5] text-[#065F46] dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-1 dark:ring-emerald-800/60',
  Upcoming: 'bg-[#DBEAFE] text-[#1E40AF] dark:bg-sky-950/60 dark:text-sky-300 dark:ring-1 dark:ring-sky-800/60',
  Paused: 'bg-[#FEF3C7] text-[#92400E] dark:bg-amber-950/60 dark:text-amber-300 dark:ring-1 dark:ring-amber-800/60',
  // Circular tags
  Pinned: 'bg-[#EEF2FF] text-[#3730A3] dark:bg-indigo-950/70 dark:text-indigo-300 dark:ring-1 dark:ring-indigo-700/60',
  New: 'bg-[#DBEAFE] text-[#1D4ED8] dark:bg-sky-950/60 dark:text-sky-300 dark:ring-1 dark:ring-sky-800/60',
  Fixed: 'bg-[#D1FAE5] text-[#047857] dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-1 dark:ring-emerald-800/60',
  Outage: 'bg-[#FEE2E2] text-[#BE123C] dark:bg-rose-950/60 dark:text-rose-300 dark:ring-1 dark:ring-rose-800/60',
  Info: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:ring-1 dark:ring-slate-700/80',
  // Misc
  Draft: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:ring-1 dark:ring-slate-700/80',
  Neutral: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:ring-1 dark:ring-slate-700/80',
};

interface StatusPillProps {
  status: PillVariant;
  label?: string;
  className?: string;
}

export function StatusPill({ status, label, className = '' }: StatusPillProps) {
  const tone = VARIANT_CLASSES[status] ?? VARIANT_CLASSES.Neutral;
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-tight whitespace-nowrap shrink-0 ${tone} ${className}`}
    >
      {label ?? status}
    </span>
  );
}
