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
  Submitted: 'bg-slate-100 text-slate-600',
  'Parent approval': 'bg-[#FFEDD5] text-[#9A3412]',
  'Tutor review': 'bg-[#FEF3C7] text-[#92400E]',
  Warden: 'bg-[#E0E7FF] text-[#3730A3]',
  Approved: 'bg-[#D1FAE5] text-[#065F46]',
  Declined: 'bg-[#FEE2E2] text-[#991B1B]',
  // Repair statuses
  Open: 'bg-[#FEE2E2] text-[#BE123C]',
  Scheduled: 'bg-[#FEF3C7] text-[#92400E]',
  'Awaiting OTP': 'bg-[#DBEAFE] text-[#1E40AF]',
  Resolved: 'bg-[#D1FAE5] text-[#065F46]',
  // Mess token statuses
  Used: 'bg-slate-100 text-slate-500',
  Available: 'bg-[#D1FAE5] text-[#065F46]',
  Upcoming: 'bg-[#DBEAFE] text-[#1E40AF]',
  Paused: 'bg-[#FEF3C7] text-[#92400E]',
  // Circular tags
  Pinned: 'bg-[#EEF2FF] text-[#3730A3]',
  New: 'bg-[#DBEAFE] text-[#1D4ED8]',
  Fixed: 'bg-[#D1FAE5] text-[#047857]',
  Outage: 'bg-[#FEE2E2] text-[#BE123C]',
  Info: 'bg-slate-100 text-slate-600',
  // Misc
  Draft: 'bg-slate-100 text-slate-600',
  Neutral: 'bg-slate-100 text-slate-700',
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
