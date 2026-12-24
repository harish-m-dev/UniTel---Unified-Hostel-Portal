import { useState } from 'react';
import { Coffee, FileText, Moon, Sun } from 'lucide-react';
import { DAYS_OF_WEEK, formatShortDate, getTodayDayKey } from '../../lib/dates';
import type {
  Circular,
  DayMessMenu,
  LeaveRequest,
  MealType,
  MessToken,
} from '../../types/unitel';
import { QrCodeSvg } from '../shared/QrCodeSvg';
import { StatusPill } from '../shared/StatusPill';

interface StudentMessViewProps {
  tokens: MessToken[];
  weeklyMenu: DayMessMenu[];
  autoPauseEnabled: boolean;
  onToggleAutoPause: () => Promise<void>;
  onRedeemToken: (meal: MealType) => Promise<void>;
  onTogglePauseToken: (meal: MealType) => Promise<void>;
  activeLeave?: LeaveRequest;
  circulars: Circular[];
  onSelectCircular: (circular: Circular) => void;
  onToast: (message: string, tone?: 'default' | 'error') => void;
}

function MealIcon({ meal }: { meal: MealType }) {
  if (meal === 'Breakfast') {
    return <Coffee className="h-[18px] w-[18px] text-[#3730A3] dark:text-indigo-300" strokeWidth={1.9} />;
  }
  if (meal === 'Lunch') {
    return <Sun className="h-[18px] w-[18px] text-[#3730A3] dark:text-indigo-300" strokeWidth={1.9} />;
  }
  return <Moon className="h-[18px] w-[18px] text-[#3730A3] dark:text-indigo-300" strokeWidth={1.9} />;
}

export function StudentMessView({
  tokens,
  weeklyMenu,
  autoPauseEnabled,
  onToggleAutoPause,
  onRedeemToken,
  onTogglePauseToken,
  activeLeave,
  circulars,
  onSelectCircular,
  onToast,
}: StudentMessViewProps) {
  const [selectedDay, setSelectedDay] = useState<DayMessMenu['day']>(getTodayDayKey);
  const [selectedMeal, setSelectedMeal] = useState<MealType>(
    tokens.find((t) => t.status === 'Available')?.meal ?? 'Lunch',
  );

  const selectedDayInfo =
    DAYS_OF_WEEK.find((d) => d.day === selectedDay) ?? DAYS_OF_WEEK[0];
  const currentMenu = weeklyMenu.find((m) => m.day === selectedDay) ?? null;
  const featuredToken =
    tokens.find((t) => t.meal === selectedMeal) ??
    tokens.find((t) => t.status === 'Available') ??
    tokens[0];
  const messNotice = circulars.find((c) => c.icon === 'utensils') ?? null;

  return (
    <div className="space-y-6">
      <h1 className="text-[24px] sm:text-[28px] font-bold tracking-[-0.02em] text-[#0F172A] dark:text-slate-100 leading-none">
        Mess
      </h1>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        {/* Left column: tokens + QR + auto-pause */}
        <div className="space-y-5">
          <section className="space-y-2.5">
            <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#0F172A] dark:text-slate-100">
              Mess Tokens
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              {tokens.length === 0 ? (
                <p className="p-5 text-center text-[13px] text-slate-500 dark:text-slate-400">
                  Preparing today&apos;s meal tokens...
                </p>
              ) : (
                tokens.map((token) => {
                  const active = featuredToken?.meal === token.meal;
                return (
                  <button
                    key={token.meal}
                    type="button"
                    onClick={() => setSelectedMeal(token.meal)}
                    className={`flex w-full items-center gap-3 p-4 text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EEF2FF]/55 dark:bg-indigo-500/15'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] dark:bg-indigo-500/15">
                      <MealIcon meal={token.meal} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-semibold text-[#0F172A] dark:text-slate-100">
                        {token.meal}
                      </p>
                      <p className="text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {token.timing}
                      </p>
                    </div>
                    <StatusPill status={token.status} />
                  </button>
                );
              })
              )}
            </div>
          </section>

          {featuredToken && (
            <section className="rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="mb-3.5 flex items-center justify-between gap-2">
                <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#0F172A] dark:text-slate-100">
                  Offline meal QR
                </h2>
                <StatusPill status={featuredToken.status} />
              </div>
              <div className="flex items-center gap-4">
                <QrCodeSvg code={featuredToken.tokenCode} size={86} />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-[15px] font-bold text-[#0F172A] dark:text-slate-100">
                    {featuredToken.meal} token
                  </p>
                  <p className="text-[12.5px] text-slate-500 dark:text-slate-400">Saved for offline use</p>
                  <p className="text-[12.5px] text-slate-500 dark:text-slate-400">Show at the mess counter</p>
                  <p className="pt-0.5 font-mono text-[11.5px] font-medium text-[#3730A3] dark:text-indigo-400">
                    {featuredToken.tokenCode}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-slate-100 dark:border-slate-800 pt-3.5">
                {featuredToken.status === 'Available' && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await onRedeemToken(featuredToken.meal);
                        onToast(`${featuredToken.meal} token redeemed.`);
                      } catch {
                        onToast('Could not redeem meal token.', 'error');
                      }
                    }}
                    className="flex-1 rounded-xl bg-[#0F172A] dark:bg-indigo-600 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-indigo-500 cursor-pointer"
                  >
                    Scan &amp; redeem
                  </button>
                )}
                {(featuredToken.status === 'Available' ||
                  featuredToken.status === 'Upcoming' ||
                  featuredToken.status === 'Paused') && (
                  <button
                    type="button"
                    onClick={async () => {
                      const wasPaused = featuredToken.status === 'Paused';
                      try {
                        await onTogglePauseToken(featuredToken.meal);
                        onToast(
                          wasPaused
                            ? `${featuredToken.meal} token resumed.`
                            : `${featuredToken.meal} token paused.`,
                        );
                      } catch {
                        onToast('Could not update meal token.', 'error');
                      }
                    }}
                    className={`rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-[13px] font-semibold text-[#0F172A] dark:text-slate-100 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer ${
                      featuredToken.status !== 'Available' ? 'flex-1' : ''
                    }`}
                  >
                    {featuredToken.status === 'Paused' ? 'Resume meal' : 'Pause meal'}
                  </button>
                )}
                {featuredToken.status === 'Used' && (
                  <p className="w-full text-center text-[12.5px] font-medium text-slate-500 dark:text-slate-400">
                    Already redeemed at the mess counter today.
                  </p>
                )}
              </div>
            </section>
          )}

          <section className="flex items-center justify-between gap-3 rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="min-w-0">
              <p className="text-[14px] font-bold text-[#0F172A] dark:text-slate-100">
                Leave-linked auto-pause
              </p>
              <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                {activeLeave
                  ? `${formatShortDate(activeLeave.fromDate)} to ${formatShortDate(activeLeave.returnDate)} (${activeLeave.id})`
                  : 'No upcoming leave linked'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoPauseEnabled}
              aria-label="Toggle leave-linked auto-pause"
              onClick={async () => {
                try {
                  await onToggleAutoPause();
                  onToast(
                    autoPauseEnabled
                      ? 'Leave-linked auto-pause turned off.'
                      : 'Leave-linked auto-pause enabled.',
                  );
                } catch {
                  onToast('Could not update auto-pause setting.', 'error');
                }
              }}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                autoPauseEnabled ? 'bg-[#3730A3] dark:bg-indigo-600' : 'bg-slate-200 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                  autoPauseEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </section>
        </div>

        {/* Right column: Weekly menu + Notices */}
        <div className="space-y-5">
          <section className="rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="mb-3.5 flex items-baseline justify-between">
              <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#0F172A] dark:text-slate-100">
                Weekly menu
              </h2>
              <span className="text-[12px] font-medium text-slate-400 dark:text-slate-500">
                {selectedDayInfo.fullName}
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              {DAYS_OF_WEEK.map((item) => {
                const active = item.day === selectedDay;
                return (
                  <button
                    key={item.day}
                    type="button"
                    onClick={() => setSelectedDay(item.day)}
                    className={`min-h-[40px] rounded-lg py-1.5 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-slate-900 text-[#3730A3] dark:text-indigo-300 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                    }`}
                  >
                    {item.day.slice(0, 2)}
                  </button>
                );
              })}
            </div>

            {currentMenu ? (
              <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800/80 text-[13px]">
                {[
                  { label: 'Breakfast', items: currentMenu.breakfast },
                  { label: 'Lunch', items: currentMenu.lunch },
                  { label: 'Snacks', items: currentMenu.snacks },
                  { label: 'Dinner', items: currentMenu.dinner },
                ].map((slot) => (
                  <div key={slot.label} className="py-3 first:pt-1 last:pb-0">
                    <p className="text-[11.5px] font-semibold text-[#3730A3] dark:text-indigo-400">
                      {slot.label}
                    </p>
                    <p className="mt-0.5 leading-relaxed text-slate-700 dark:text-slate-200">
                      {slot.items.length > 0 ? slot.items.join(' · ') : 'Not listed'}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-5 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 text-center text-[13px] text-slate-500 dark:text-slate-400">
                No menu published for {selectedDayInfo.fullName} yet.
              </p>
            )}
          </section>

          {messNotice && (
            <section className="space-y-2.5">
              <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#0F172A] dark:text-slate-100">
                Notices
              </h2>
              <button
                type="button"
                onClick={() => onSelectCircular(messNotice)}
                className="flex w-full items-center gap-3 rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-indigo-200 dark:hover:border-indigo-500/40 cursor-pointer"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] dark:bg-indigo-500/15">
                  <FileText className="h-[18px] w-[18px] text-[#3730A3] dark:text-indigo-300" strokeWidth={1.9} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold text-[#0F172A] dark:text-slate-100">
                    {messNotice.title}
                  </p>
                  <p className="mt-0.5 truncate text-[12px] text-slate-500 dark:text-slate-400">
                    {messNotice.subtitle}
                  </p>
                </div>
                <StatusPill status={messNotice.tag} />
              </button>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
