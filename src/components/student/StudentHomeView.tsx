import {
  AlertTriangle,
  CalendarArrowUp,
  ChevronRight,
  Clock,
  FileText,
  Users,
  Utensils,
  Wrench,
} from 'lucide-react';
import { formatShortDate } from '../../lib/dates';
import type { Circular, StudentTab, UserProfile } from '../../types/unitel';
import { StatusPill } from '../shared/StatusPill';

interface StudentHomeViewProps {
  student: UserProfile;
  circulars: Circular[];
  onNavigate: (tab: StudentTab) => void;
  onOpenWallet: () => void;
  onSelectCircular: (circular: Circular) => void;
}

function CircularIcon({ icon }: { icon: Circular['icon'] }) {
  switch (icon) {
    case 'users':
      return <Users className="h-[18px] w-[18px] text-[#3730A3] dark:text-indigo-300" strokeWidth={1.9} />;
    case 'utensils':
      return <Utensils className="h-[18px] w-[18px] text-[#3730A3] dark:text-indigo-300" strokeWidth={1.9} />;
    case 'clock':
      return <Clock className="h-[18px] w-[18px] text-[#3730A3] dark:text-indigo-300" strokeWidth={1.9} />;
    case 'alert':
      return <AlertTriangle className="h-[18px] w-[18px] text-[#BE123C] dark:text-rose-400" strokeWidth={1.9} />;
    default:
      return <FileText className="h-[18px] w-[18px] text-[#3730A3] dark:text-indigo-300" strokeWidth={1.9} />;
  }
}

export function StudentHomeView({
  student,
  circulars,
  onNavigate,
  onOpenWallet,
  onSelectCircular,
}: StudentHomeViewProps) {
  const outages = circulars.filter((c) => c.isOutage);
  const regularCirculars = circulars.filter((c) => !c.isOutage);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-bold tracking-[-0.02em] text-[#0F172A] dark:text-slate-100 leading-tight">
            Welcome, {student.name}
          </h1>
          <p className="mt-1 text-[13px] font-medium text-slate-500 dark:text-slate-400">
            Reg No: {student.registerNo || student.collegeId} • Block {student.block} • Room{' '}
            {student.room}
            {student.deptAndSec ? ` • ${student.deptAndSec}` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenWallet}
          className="min-h-[42px] whitespace-nowrap shrink-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-[12.5px] font-semibold text-[#0F172A] dark:text-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
        >
          Offline QR Wallet
        </button>
      </div>

      {/* Active Outage Banners */}
      {outages.length > 0 && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {outages.map((outage) => (
            <button
              key={outage.id}
              type="button"
              onClick={() => onSelectCircular(outage)}
              className="flex w-full items-center gap-3.5 rounded-[16px] border border-rose-100 dark:border-rose-900/60 bg-[#FFF1F2] dark:bg-rose-950/35 p-4 text-left transition-colors hover:border-rose-200 dark:hover:border-rose-800/80 cursor-pointer"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-rose-950/80 shadow-[0_1px_2px_rgba(190,18,60,0.08)]">
                <AlertTriangle className="h-5 w-5 text-[#BE123C] dark:text-rose-400" strokeWidth={2} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11.5px] font-semibold text-[#BE123C] dark:text-rose-400">Active outage</p>
                <p className="mt-0.5 text-[14.5px] font-bold leading-snug text-[#0F172A] dark:text-slate-100">
                  {outage.title}
                </p>
                <p className="mt-0.5 text-[12px] font-medium text-[#BE123C]/90 dark:text-rose-300/90">
                  {outage.outageWindow ?? formatShortDate(outage.date)}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#BE123C]/60 dark:text-rose-400/70" />
            </button>
          ))}
        </div>
      )}

      {/* Quick actions */}
      <section className="space-y-3">
        <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#0F172A] dark:text-slate-100">
          Quick actions
        </h2>
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          <button
            type="button"
            onClick={() => onNavigate('leave')}
            className="flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-2 sm:gap-3.5 rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-3.5 sm:px-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all hover:border-indigo-200 dark:hover:border-indigo-500/40 hover:bg-indigo-50/20 dark:hover:bg-slate-800/70 cursor-pointer"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] dark:bg-indigo-500/15">
              <CalendarArrowUp className="h-[19px] w-[19px] text-[#3730A3] dark:text-indigo-300" strokeWidth={1.9} />
            </span>
            <span className="text-center sm:text-left">
              <span className="block text-[12.5px] sm:text-[13px] font-semibold text-[#0F172A] dark:text-slate-100">Leave</span>
              <span className="hidden sm:block text-[11.5px] text-slate-500 dark:text-slate-400">
                Apply &amp; track passes
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('mess')}
            className="flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-2 sm:gap-3.5 rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-3.5 sm:px-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all hover:border-indigo-200 dark:hover:border-indigo-500/40 hover:bg-indigo-50/20 dark:hover:bg-slate-800/70 cursor-pointer"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] dark:bg-indigo-500/15">
              <Utensils className="h-[19px] w-[19px] text-[#3730A3] dark:text-indigo-300" strokeWidth={1.9} />
            </span>
            <span className="text-center sm:text-left">
              <span className="block text-[12.5px] sm:text-[13px] font-semibold text-[#0F172A] dark:text-slate-100 whitespace-nowrap">
                <span className="sm:hidden">Mess</span>
                <span className="hidden sm:inline">Mess Tokens</span>
              </span>
              <span className="hidden sm:block text-[11.5px] text-slate-500 dark:text-slate-400">
                QR passes &amp; weekly menu
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('repairs')}
            className="flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-2 sm:gap-3.5 rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-3.5 sm:px-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all hover:border-indigo-200 dark:hover:border-indigo-500/40 hover:bg-indigo-50/20 dark:hover:bg-slate-800/70 cursor-pointer"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] dark:bg-indigo-500/15">
              <Wrench className="h-[19px] w-[19px] text-[#3730A3] dark:text-indigo-300" strokeWidth={1.9} />
            </span>
            <span className="text-center sm:text-left">
              <span className="block text-[12.5px] sm:text-[13px] font-semibold text-[#0F172A] dark:text-slate-100">Repairs</span>
              <span className="hidden sm:block text-[11.5px] text-slate-500 dark:text-slate-400">
                Report faults &amp; OTP
              </span>
            </span>
          </button>
        </div>
      </section>

      {/* Circulars */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#0F172A] dark:text-slate-100">
            Circulars
          </h2>
          <span className="text-[12px] font-medium text-slate-400 dark:text-slate-500 tabular-nums">
            {regularCirculars.length} updates
          </span>
        </div>

        {regularCirculars.length === 0 ? (
          <div className="rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center text-[13px] text-slate-500 dark:text-slate-400">
            No circulars posted yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {regularCirculars.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectCircular(item)}
                className="flex w-full items-center gap-3 rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-indigo-200 dark:hover:border-indigo-500/40 hover:bg-indigo-50/15 dark:hover:bg-slate-800/70 cursor-pointer"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] dark:bg-indigo-500/15">
                  <CircularIcon icon={item.icon} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold text-[#0F172A] dark:text-slate-100">
                    {item.title}
                  </p>
                  <p className="mt-0.5 truncate text-[12px] text-slate-500 dark:text-slate-400">
                    {item.subtitle}
                  </p>
                </div>
                <StatusPill status={item.tag} />
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
