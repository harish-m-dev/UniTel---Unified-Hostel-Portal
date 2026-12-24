import { X } from 'lucide-react';
import type { MessToken, UserProfile } from '../../types/unitel';
import { QrCodeSvg } from './QrCodeSvg';
import { StatusPill } from './StatusPill';

interface OfflineWalletModalProps {
  open: boolean;
  student: UserProfile;
  tokens: MessToken[];
  onClose: () => void;
  onOpenMess: () => void;
}

export function OfflineWalletModal({
  open,
  student,
  tokens,
  onClose,
  onOpenMess,
}: OfflineWalletModalProps) {
  if (!open) return null;

  const activeToken = tokens.find((t) => t.status === 'Available') ?? tokens[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wallet-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[360px] rounded-[20px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <h3 id="wallet-modal-title" className="text-[18px] font-bold text-[#0F172A] dark:text-slate-100">
            Offline QR Wallet
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close offline QR wallet"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-col items-center rounded-2xl border border-slate-100 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950/70 p-5 text-center">
          <QrCodeSvg code={activeToken.tokenCode} size={132} />
          <p className="mt-3 text-[15px] font-bold text-[#0F172A] dark:text-slate-100">
            {activeToken.meal} token
          </p>
          <p className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
            {activeToken.timing}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <StatusPill status={activeToken.status} />
            <span className="font-mono text-[11px] font-semibold text-[#3730A3] dark:text-indigo-400">
              {activeToken.tokenCode}
            </span>
          </div>
        </div>

        <div className="mt-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-800/50 p-3 text-[12.5px]">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-slate-400">Resident</span>
            <span className="font-semibold text-[#0F172A] dark:text-slate-100">{student.name}</span>
          </div>
          <div className="mt-1.5 flex items-center justify-between">
            <span className="text-slate-500 dark:text-slate-400">Hostel ID</span>
            <span className="font-semibold text-[#0F172A] dark:text-slate-100 tabular-nums">
              {student.collegeId} • {student.room}
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2.5 text-[13px] font-semibold text-[#0F172A] dark:text-slate-100 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenMess();
            }}
            className="rounded-xl bg-[#0F172A] dark:bg-indigo-600 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-indigo-500 cursor-pointer"
          >
            Open Mess
          </button>
        </div>
      </div>
    </div>
  );
}
