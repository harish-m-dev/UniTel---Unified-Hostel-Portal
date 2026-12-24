import { useState } from 'react';
import { Check, ChevronDown, MessageCircle, MessageSquare, X } from 'lucide-react';
import { formatShortDate, isoFromToday } from '../../lib/dates';
import {
  buildLeaveParentMessage,
  getSmsUrl,
  getWhatsAppUrl,
} from '../../lib/parentAlerts';
import type { LeaveRequest, UserProfile } from '../../types/unitel';
import { ConfirmDeleteModal } from '../shared/ConfirmDeleteModal';
import { StatusPill } from '../shared/StatusPill';

interface StudentLeaveViewProps {
  leaveRequests: LeaveRequest[];
  student: UserProfile;
  onOpenWallet: () => void;
  onOpenProfile: () => void;
  onSubmitLeave: (payload: {
    fromDate: string;
    returnDate: string;
    departureTime: string;
    returnTime: string;
    destination: string;
    reason: string;
  }) => Promise<LeaveRequest>;
  onWithdrawLeave: (leaveId: string) => Promise<void>;
  onMarkParentNotified: (leaveId: string) => Promise<void>;
  onToast: (message: string, tone?: 'default' | 'error') => void;
}

const STEP_LABELS = ['Submitted', 'Parent', 'Tutor', 'Warden', 'Approved'] as const;

function getStepIndex(stage: LeaveRequest['stage']): number {
  switch (stage) {
    case 'Submitted':
      return 0;
    case 'Parent approval':
      return 1;
    case 'Tutor review':
      return 2;
    case 'Warden':
      return 3;
    case 'Approved':
      return 4;
    default:
      return 2;
  }
}

export function StudentLeaveView({
  leaveRequests,
  student,
  onOpenWallet,
  onOpenProfile,
  onSubmitLeave,
  onWithdrawLeave,
  onMarkParentNotified,
  onToast,
}: StudentLeaveViewProps) {
  const myRequests = leaveRequests.filter((req) => req.studentUid === student.uid);
  const [selectedRequestId, setSelectedRequestId] = useState<string>(
    myRequests[0]?.id ?? '',
  );
  const [pendingWithdrawId, setPendingWithdrawId] = useState<string | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const [fromDate, setFromDate] = useState<string>(isoFromToday(2));
  const [returnDate, setReturnDate] = useState<string>(isoFromToday(4));
  const [departureTime, setDepartureTime] = useState<string>('17:30');
  const [returnTime, setReturnTime] = useState<string>('19:00');
  const [destination, setDestination] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const trackedRequest =
    myRequests.find((r) => r.id === selectedRequestId) ?? myRequests[0] ?? null;

  const activeStep = trackedRequest ? getStepIndex(trackedRequest.stage) : 0;

  const parentPhone = (trackedRequest?.parentPhone || student.parentPhone || '').trim();
  const parentName = (trackedRequest?.parentName || student.parentName || '').trim();
  const parentMode =
    trackedRequest?.stage === 'Approved'
      ? 'approved'
      : trackedRequest?.stage === 'Declined'
        ? 'declined'
        : 'request';
  const parentMessage = trackedRequest
    ? buildLeaveParentMessage(
        {
          ...trackedRequest,
          parentName: parentName || undefined,
        },
        parentMode,
      )
    : '';

  const handleReuseLastLeave = () => {
    const previous =
      myRequests.find((r) => r.stage === 'Approved') ?? myRequests[0] ?? null;
    if (!previous) {
      onToast('No previous leave found to reuse.');
      return;
    }
    setFromDate(isoFromToday(3));
    setReturnDate(isoFromToday(5));
    setDepartureTime(previous.departureTime);
    setReturnTime(previous.returnTime);
    setDestination(previous.destination);
    setReason(previous.reason);
    setError(null);
    onToast(`Filled details from ${previous.id}.`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destination.trim()) {
      setError('Please enter a destination.');
      return;
    }
    if (!reason) {
      setError('Please select a reason for leave.');
      return;
    }
    if (returnDate < fromDate) {
      setError('Return date cannot be earlier than departure date.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const created = await onSubmitLeave({
        fromDate,
        returnDate,
        departureTime,
        returnTime,
        destination,
        reason,
      });
      setSelectedRequestId(created.id);
      setDestination('');
      setReason('');
      onToast(`Submitted ${created.id}. Send WhatsApp/SMS for parent approval.`);
    } catch {
      setError('Could not save leave request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleParentAlertClick = async (channel: 'WhatsApp' | 'SMS') => {
    if (!trackedRequest) return;
    try {
      await onMarkParentNotified(trackedRequest.id);
      onToast(`Opening ${channel} message for ${parentName || 'parent'}.`);
    } catch {
      onToast(`Opening ${channel} message.`);
    }
  };

  const canWithdraw =
    trackedRequest &&
    (trackedRequest.stage === 'Submitted' ||
      trackedRequest.stage === 'Parent approval' ||
      trackedRequest.stage === 'Tutor review');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[24px] sm:text-[28px] font-bold tracking-[-0.02em] text-[#0F172A] dark:text-slate-100 leading-none">
          Leave
        </h1>
        <button
          type="button"
          onClick={onOpenWallet}
          className="whitespace-nowrap shrink-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-[12.5px] font-semibold text-[#0F172A] dark:text-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
        >
          Offline QR Wallet
        </button>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <section className="rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#0F172A] dark:text-slate-100">
              New request
            </h2>
            <button
              type="button"
              onClick={handleReuseLastLeave}
              className="rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-200 transition-colors hover:bg-slate-200/80 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reuse last leave
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1.5">
                <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">From</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => {
                    setFromDate(e.target.value);
                    if (e.target.value > returnDate) setReturnDate(e.target.value);
                    setError(null);
                  }}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-slate-700 dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Return</span>
                <input
                  type="date"
                  value={returnDate}
                  onChange={(e) => {
                    setReturnDate(e.target.value);
                    setError(null);
                  }}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-slate-700 dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1.5">
                <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Departure</span>
                <input
                  type="time"
                  value={departureTime}
                  onChange={(e) => setDepartureTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-slate-700 dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Return</span>
                <input
                  type="time"
                  value={returnTime}
                  onChange={(e) => setReturnTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-slate-700 dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
                />
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Destination</span>
              <input
                type="text"
                maxLength={120}
                value={destination}
                onChange={(e) => {
                  setDestination(e.target.value);
                  setError(null);
                }}
                placeholder="Enter destination"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Reason</span>
              <div className="relative">
                <select
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setError(null);
                  }}
                  className="w-full appearance-none rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 pr-9 text-[13px] text-slate-700 dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                >
                  <option value="">Select reason</option>
                  <option value="Family function">Family function</option>
                  <option value="Weekend home visit">Weekend home visit</option>
                  <option value="Medical checkup">Medical checkup</option>
                  <option value="Academic / internship">Academic / internship</option>
                  <option value="Personal">Personal</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </div>
            </label>

            {error && (
              <p className="rounded-xl bg-rose-50 dark:bg-rose-950/50 dark:border dark:border-rose-900/60 px-3 py-2 text-[12px] font-medium text-[#BE123C] dark:text-rose-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#0F172A] dark:bg-indigo-600 py-3 text-[13.5px] font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-indigo-500 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit request'}
            </button>
          </form>
        </section>

        <section className="rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#0F172A] dark:text-slate-100">
              Approval tracker
            </h2>
            <StatusPill
              status={trackedRequest ? trackedRequest.stage : 'Draft'}
              label={trackedRequest ? trackedRequest.stage : 'DRAFT'}
            />
          </div>

          {myRequests.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {myRequests.map((req) => {
                const active = trackedRequest?.id === req.id;
                return (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => setSelectedRequestId(req.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EEF2FF] dark:bg-indigo-500/20 text-[#3730A3] dark:text-indigo-300'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {req.id} • {formatShortDate(req.fromDate)}
                  </button>
                );
              })}
            </div>
          )}

          {trackedRequest ? (
            <>
              <div className="relative mt-6">
                <div
                  className="absolute left-[10%] right-[10%] top-[13px] h-[2px] bg-slate-100 dark:bg-slate-800"
                  aria-hidden="true"
                />
                <div className="relative grid grid-cols-5 gap-1">
                  {STEP_LABELS.map((label, index) => {
                    const isDeclined = trackedRequest.stage === 'Declined';
                    const completed =
                      trackedRequest.stage === 'Approved'
                        ? true
                        : !isDeclined &&
                          (index < activeStep ||
                            (index === 1 && Boolean(trackedRequest.parentApproved)));
                    const current =
                      trackedRequest.stage !== 'Approved' && index === activeStep;
                    const declinedStep = isDeclined && index === 2;
                    const sublabel =
                      index === 0
                        ? formatShortDate(trackedRequest.submittedOn)
                        : declinedStep
                          ? 'Declined'
                          : current
                            ? 'Current'
                            : completed
                              ? 'Done'
                              : index === 4
                                ? '—'
                                : 'Pending';

                    return (
                      <div key={label} className="flex flex-col items-center text-center">
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold transition-colors ${
                            declinedStep
                              ? 'bg-rose-100 dark:bg-rose-950/80 text-[#BE123C] dark:text-rose-300'
                              : current
                                ? 'bg-[#3730A3] dark:bg-indigo-500 text-white'
                                : completed
                                  ? 'bg-[#EEF2FF] dark:bg-indigo-500/20 text-[#3730A3] dark:text-indigo-300'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {declinedStep ? (
                            <X className="h-3.5 w-3.5" strokeWidth={2.5} />
                          ) : completed ? (
                            <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                          ) : (
                            index + 1
                          )}
                        </span>
                        <span
                          className={`mt-2 text-[10.5px] font-semibold leading-tight ${
                            declinedStep
                              ? 'text-[#BE123C] dark:text-rose-400'
                              : current
                                ? 'text-[#3730A3] dark:text-indigo-300'
                                : 'text-[#0F172A] dark:text-slate-200'
                          }`}
                        >
                          {label}
                        </span>
                        <span className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-500 tabular-nums">
                          {sublabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Parent SMS / WhatsApp approval card */}
              <div className="mt-5 rounded-[14px] border border-orange-200/80 dark:border-orange-800/50 bg-orange-50/55 dark:bg-orange-950/30 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-bold text-[#0F172A] dark:text-slate-100">
                      Parent approval alert
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-slate-600 dark:text-slate-300">
                      {parentPhone ? (
                        <>
                          {parentName ? `${parentName} • ` : ''}
                          <span className="font-semibold tabular-nums">{parentPhone}</span>
                        </>
                      ) : (
                        'Add a parent SMS / WhatsApp number in your profile.'
                      )}
                    </p>
                  </div>
                  {trackedRequest.parentNotifiedAt && (
                    <span className="shrink-0 rounded-full bg-white dark:bg-orange-950/80 px-2 py-0.5 text-[10px] font-semibold text-orange-700 dark:text-orange-300 ring-1 ring-orange-200 dark:ring-orange-800/70 tabular-nums">
                      Sent
                    </span>
                  )}
                </div>

                {parentPhone ? (
                  <>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <a
                        href={getWhatsAppUrl(parentPhone, parentMessage)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => void handleParentAlertClick('WhatsApp')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] dark:bg-emerald-600 px-3 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#15803D] dark:hover:bg-emerald-500"
                      >
                        <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>WhatsApp parent</span>
                      </a>
                      <a
                        href={getSmsUrl(parentPhone, parentMessage)}
                        onClick={() => void handleParentAlertClick('SMS')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] dark:bg-indigo-600 px-3 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-indigo-500"
                      >
                        <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                        <span>Send SMS</span>
                      </a>
                    </div>
                    <p className="mt-2 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      {trackedRequest.stage === 'Parent approval'
                        ? 'Your Resident Tutor moves this request forward once parent consent is confirmed.'
                        : trackedRequest.parentNotifiedAt
                          ? `Last alert opened ${trackedRequest.parentNotifiedAt}.`
                          : 'Opens a pre-filled message with your leave details.'}
                    </p>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenProfile}
                    className="mt-2.5 text-[12px] font-semibold text-[#3730A3] dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    Add parental details in profile
                  </button>
                )}
              </div>

              <div className="mt-4 space-y-2 border-t border-slate-100 dark:border-slate-800 pt-4 text-[13px]">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">Destination</span>
                  <span className="font-semibold text-[#0F172A] dark:text-slate-100 text-right">
                    {trackedRequest.destination}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">Reason</span>
                  <span className="font-semibold text-[#0F172A] dark:text-slate-100 text-right">
                    {trackedRequest.reason}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">Dates</span>
                  <span className="font-semibold text-[#0F172A] dark:text-slate-100 tabular-nums">
                    {formatShortDate(trackedRequest.fromDate)} –{' '}
                    {formatShortDate(trackedRequest.returnDate)}
                  </span>
                </div>
              </div>

              {trackedRequest.tutorNote && (
                <p className="mt-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-[12px] text-slate-600 dark:text-slate-300">
                  Note: {trackedRequest.tutorNote}
                </p>
              )}

              {canWithdraw && (
                <div className="mt-4 flex justify-end border-t border-slate-100 dark:border-slate-800 pt-3">
                  <button
                    type="button"
                    onClick={() => setPendingWithdrawId(trackedRequest.id)}
                    className="text-[12.5px] font-semibold text-[#BE123C] dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    Withdraw request
                  </button>
                </div>
              )}
            </>
          ) : (
            <p className="mt-5 text-center text-[13px] text-slate-500 dark:text-slate-400">
              No leave requests yet. Submit one to track approval steps.
            </p>
          )}
        </section>
      </div>

      <ConfirmDeleteModal
        open={Boolean(pendingWithdrawId)}
        title="Withdraw leave request?"
        description={
          pendingWithdrawId
            ? `This will permanently delete leave request ${pendingWithdrawId}. This action cannot be undone.`
            : ''
        }
        confirmLabel="Withdraw request"
        loading={withdrawing}
        onCancel={() => {
          if (!withdrawing) setPendingWithdrawId(null);
        }}
        onConfirm={async () => {
          if (!pendingWithdrawId) return;
          setWithdrawing(true);
          try {
            await onWithdrawLeave(pendingWithdrawId);
            onToast(`Withdrew leave request ${pendingWithdrawId}.`);
            setPendingWithdrawId(null);
          } catch {
            onToast('Could not withdraw leave request.', 'error');
          } finally {
            setWithdrawing(false);
          }
        }}
      />
    </div>
  );
}
