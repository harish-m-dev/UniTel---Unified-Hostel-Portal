import { useState } from 'react';
import { ArrowUp, ArrowUpDown, Droplet, Wrench, Zap } from 'lucide-react';
import type { RepairCategory, RepairIssue } from '../../types/unitel';
import { StatusPill } from '../shared/StatusPill';

interface StudentRepairsViewProps {
  repairs: RepairIssue[];
  currentUid: string;
  onSubmitFault: (payload: {
    category: RepairCategory;
    description: string;
    isShared?: boolean;
    location?: string;
    title?: string;
  }) => Promise<RepairIssue>;
  onToggleUpvote: (repairId: string) => Promise<void>;
  onVerifyOtp: (
    repairId: string,
    code: string,
  ) => Promise<{ ok: boolean; message: string }>;
  onToast: (message: string, tone?: 'default' | 'error') => void;
}

const REPORT_CATEGORIES = ['Plumbing', 'Electrical', 'Carpentry', 'Other'] as const;

function SharedIssueIcon({ issue }: { issue: RepairIssue }) {
  if (issue.category === 'Plumbing') {
    return <Droplet className="h-[18px] w-[18px] text-[#3730A3] dark:text-indigo-300" strokeWidth={1.9} />;
  }
  if (issue.title.toLowerCase().includes('lift')) {
    return <ArrowUpDown className="h-[18px] w-[18px] text-[#3730A3] dark:text-indigo-300" strokeWidth={1.9} />;
  }
  return <Zap className="h-[18px] w-[18px] text-[#3730A3] dark:text-indigo-300" strokeWidth={1.9} />;
}

export function StudentRepairsView({
  repairs,
  currentUid,
  onSubmitFault,
  onToggleUpvote,
  onVerifyOtp,
  onToast,
}: StudentRepairsViewProps) {
  const [selectedCategory, setSelectedCategory] =
    useState<(typeof REPORT_CATEGORIES)[number]>('Plumbing');
  const [isSharedReport, setIsSharedReport] = useState(false);
  const [locationInput, setLocationInput] = useState('');
  const [description, setDescription] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const myRepairs = repairs.filter(
    (r) => !r.isShared && r.reportedByUid === currentUid,
  );
  const [selectedRepairId, setSelectedRepairId] = useState<string>(
    myRepairs[0]?.id ?? '',
  );

  const sharedIssues = repairs.filter((r) => r.isShared);
  const myRepair =
    myRepairs.find((r) => r.id === selectedRepairId) ?? myRepairs[0] ?? null;

  const handleSubmitFault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      onToast('Please describe the issue briefly.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const created = await onSubmitFault({
        category: selectedCategory,
        description: description.trim(),
        isShared: isSharedReport,
        location: isSharedReport && locationInput.trim() ? locationInput.trim() : undefined,
        title: isSharedReport ? `${selectedCategory} (shared)` : selectedCategory,
      });
      if (!isSharedReport) {
        setSelectedRepairId(created.id);
      }
      setDescription('');
      setLocationInput('');
      setIsSharedReport(false);
      onToast(`Reported ${created.id}.`);
    } catch {
      onToast('Could not submit repair ticket. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myRepair) return;
    if (!otpInput.trim()) {
      setOtpError('Enter the 4-digit OTP code.');
      return;
    }
    try {
      const result = await onVerifyOtp(myRepair.id, otpInput);
      if (!result.ok) {
        setOtpError(result.message);
        return;
      }
      setOtpError(null);
      setOtpInput('');
      onToast(result.message);
    } catch {
      setOtpError('Could not verify OTP right now. Please try again.');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-[24px] sm:text-[28px] font-bold tracking-[-0.02em] text-[#0F172A] dark:text-slate-100 leading-none">
        Repairs
      </h1>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        {/* Left column: Report fault + Shared issues */}
        <div className="space-y-5">
          <section className="rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#0F172A] dark:text-slate-100">
                Report a fault
              </h2>
              <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                New ticket
              </span>
            </div>

            <form onSubmit={handleSubmitFault} className="space-y-3">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {REPORT_CATEGORIES.map((category) => {
                  const active = selectedCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setSelectedCategory(category)}
                      className={`rounded-xl border py-2 text-[12px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-[#3730A3] dark:border-indigo-500 bg-indigo-50/40 dark:bg-indigo-500/15 text-[#3730A3] dark:text-indigo-300'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-[12px] font-semibold">
                <button
                  type="button"
                  onClick={() => setIsSharedReport(false)}
                  className={`rounded-lg py-1.5 transition-colors cursor-pointer ${
                    !isSharedReport
                      ? 'bg-white dark:bg-slate-900 text-[#3730A3] dark:text-indigo-300 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                  }`}
                >
                  My room
                </button>
                <button
                  type="button"
                  onClick={() => setIsSharedReport(true)}
                  className={`rounded-lg py-1.5 transition-colors cursor-pointer ${
                    isSharedReport
                      ? 'bg-white dark:bg-slate-900 text-[#3730A3] dark:text-indigo-300 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                  }`}
                >
                  Shared area
                </button>
              </div>

              {isSharedReport && (
                <input
                  type="text"
                  maxLength={80}
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                  placeholder="Location (e.g., Floor 2 corridor)"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                />
              )}

              <input
                type="text"
                required
                maxLength={400}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  isSharedReport
                    ? 'Describe corridor / common issue'
                    : 'Describe the fault (e.g., leaking sink pipe)'
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
              />

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#0F172A] dark:bg-indigo-600 py-3 text-[13.5px] font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-indigo-500 disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Submit fault'}
              </button>
            </form>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#0F172A] dark:text-slate-100">
              Shared issues
            </h2>
            <div className="space-y-2.5">
              {sharedIssues.length === 0 ? (
                <div className="rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-center text-[13px] text-slate-500 dark:text-slate-400">
                  No shared issues reported right now.
                </div>
              ) : (
                sharedIssues.map((issue) => {
                  const upvotedByMe = issue.upvotedBy.includes(currentUid);
                  return (
                    <div
                      key={issue.id}
                      className="flex items-center gap-3 rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] dark:bg-indigo-500/15">
                        <SharedIssueIcon issue={issue} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-semibold text-[#0F172A] dark:text-slate-100">
                          {issue.title}
                        </p>
                        <p className="mt-0.5 truncate text-[12px] text-slate-500 dark:text-slate-400">
                          {issue.location} • {issue.status}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={issue.status === 'Resolved'}
                        onClick={async () => {
                          try {
                            await onToggleUpvote(issue.id);
                          } catch {
                            onToast('Could not update upvote.', 'error');
                          }
                        }}
                        className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition-colors tabular-nums disabled:opacity-50 cursor-pointer ${
                          upvotedByMe
                            ? 'bg-[#EEF2FF] dark:bg-indigo-500/20 text-[#3730A3] dark:text-indigo-300 ring-1 ring-[#3730A3]/25 dark:ring-indigo-400/40'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                        }`}
                      >
                        <ArrowUp className="h-3 w-3" strokeWidth={2.4} />
                        <span>
                          {upvotedByMe ? 'Upvoted' : 'Upvote'} • {issue.upvotes}
                        </span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>

        {/* Right column: Repair status + Closure OTP */}
        <div className="space-y-5">
          {myRepair ? (
            <>
              <section className="rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="mb-3.5 flex items-center justify-between gap-2">
                  <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#0F172A] dark:text-slate-100">
                    Repair status
                  </h2>
                  <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                    {myRepair.id}
                  </span>
                </div>

                {myRepairs.length > 1 && (
                  <div className="mb-3.5 flex flex-wrap items-center gap-1.5">
                    {myRepairs.map((r) => {
                      const active = r.id === myRepair.id;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            setSelectedRepairId(r.id);
                            setOtpError(null);
                            setOtpInput('');
                          }}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#EEF2FF] dark:bg-indigo-500/20 text-[#3730A3] dark:text-indigo-300'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
                          }`}
                        >
                          {r.id} • {r.title}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] dark:bg-indigo-500/15">
                    <Wrench className="h-[18px] w-[18px] text-[#3730A3] dark:text-indigo-300" strokeWidth={1.9} />
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[14.5px] font-semibold text-[#0F172A] dark:text-slate-100">
                        {myRepair.title}
                      </p>
                      <StatusPill status={myRepair.status} />
                    </div>
                    <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
                      Technician: {myRepair.technician ?? 'Unassigned'}
                    </p>
                    <p className="text-[12.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {myRepair.visitWindow ?? myRepair.nextStep}
                    </p>
                    <p className="pt-1 text-[12px] leading-relaxed text-slate-600 dark:text-slate-300">
                      {myRepair.description}
                    </p>
                  </div>
                </div>
              </section>

              <section className="rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#0F172A] dark:text-slate-100">
                    Closure OTP
                  </h2>
                  {myRepair.status !== 'Resolved' && myRepair.otpCode && (
                    <span className="text-[11.5px] font-medium text-slate-400 dark:text-slate-500 tabular-nums">
                      Code: <strong className="text-[#3730A3] dark:text-indigo-400">{myRepair.otpCode}</strong>
                    </span>
                  )}
                </div>

                {myRepair.status === 'Resolved' ? (
                  <div className="rounded-xl bg-[#D1FAE5]/60 dark:bg-emerald-950/60 dark:ring-1 dark:ring-emerald-800/60 px-3.5 py-2.5 text-[12.5px] font-semibold text-[#065F46] dark:text-emerald-300">
                    {myRepair.id} is resolved and verified by OTP.
                  </div>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-2.5">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpInput}
                        onChange={(e) => {
                          setOtpInput(e.target.value);
                          setOtpError(null);
                        }}
                        placeholder="Enter 4-digit code"
                        className="min-w-0 flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
                      />
                      <button
                        type="submit"
                        className="min-h-[42px] whitespace-nowrap shrink-0 rounded-xl bg-[#0F172A] dark:bg-indigo-600 px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-indigo-500 cursor-pointer"
                      >
                        Verify &amp; resolve
                      </button>
                    </div>
                    {otpError && (
                      <p className="text-[12px] font-medium text-[#BE123C] dark:text-rose-400">{otpError}</p>
                    )}
                  </form>
                )}
              </section>
            </>
          ) : (
            <div className="rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center text-[13px] text-slate-500 dark:text-slate-400">
              No personal room repairs reported yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
