import type { ReactNode } from 'react';
import { CalendarArrowUp, Home, LogOut, UserCircle, Utensils, Wrench } from 'lucide-react';
import type { StudentTab, UserProfile } from '../../types/unitel';
import { UniTelLogo } from '../shared/UniTelLogo';

interface StudentAppShellProps {
  activeTab: StudentTab;
  onTabChange: (tab: StudentTab) => void;
  student: UserProfile;
  onOpenProfile: () => void;
  onSignOut: () => void;
  notice?: { message: string; tone?: 'default' | 'error' } | null;
  children: ReactNode;
}

const TABS: { id: StudentTab; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'leave', label: 'Leave', icon: CalendarArrowUp },
  { id: 'mess', label: 'Mess', icon: Utensils },
  { id: 'repairs', label: 'Repairs', icon: Wrench },
];

export function StudentAppShell({
  activeTab,
  onTabChange,
  student,
  onOpenProfile,
  onSignOut,
  notice,
  children,
}: StudentAppShellProps) {
  return (
    <div className="flex min-h-screen w-full flex-col bg-[#F8FAFC] dark:bg-[#090D16] lg:flex-row">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 lg:sticky lg:top-0 lg:h-screen">
        <div className="flex h-[68px] items-center border-b border-slate-100 dark:border-slate-800 px-5">
          <UniTelLogo size="md" showText />
        </div>

        <div className="flex flex-1 flex-col p-4">
          <p className="mb-2 px-2.5 text-[11px] font-semibold tracking-[0.08em] text-slate-400 dark:text-slate-500">
            STUDENT PORTAL
          </p>
          <nav aria-label="Student sidebar" className="flex flex-col gap-1">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#EEF2FF] dark:bg-indigo-500/15 font-semibold text-[#3730A3] dark:text-indigo-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-[#0F172A] dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={active ? 2.2 : 1.9} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 p-4 space-y-3">
          <button
            type="button"
            onClick={onOpenProfile}
            className="w-full rounded-xl p-2 -m-2 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer"
          >
            <p className="truncate text-[13px] font-semibold text-[#0F172A] dark:text-slate-100">
              {student.name}
            </p>
            <p className="truncate text-[11.5px] text-slate-500 dark:text-slate-400 tabular-nums">
              {student.collegeId} • Room {student.room}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-slate-400 dark:text-slate-500">{student.email}</p>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-[12.5px] font-semibold text-slate-700 dark:text-slate-200 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main fluid workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact mobile top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-4 backdrop-blur-sm lg:hidden">
          <UniTelLogo size="sm" showText />
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenProfile}
              aria-label="Edit profile"
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
            >
              <UserCircle className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[12px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1080px] flex-1 px-4 pb-24 pt-4 sm:px-6 sm:pt-6 lg:px-8 lg:pb-10 lg:pt-8">
          {children}
        </main>

        {/* Non-blocking inline toast */}
        {notice && (
          <div
            role="status"
            className="pointer-events-none fixed inset-x-4 bottom-[76px] z-40 flex justify-center lg:bottom-6"
          >
            <div
              className={`rounded-xl px-4 py-2.5 text-[12.5px] font-medium text-white shadow-lg ${
                notice.tone === 'error'
                  ? 'bg-[#BE123C] dark:bg-rose-700'
                  : 'bg-[#0F172A] dark:bg-slate-800 dark:border dark:border-slate-700'
              }`}
            >
              {notice.message}
            </div>
          </div>
        )}

        {/* Responsive bottom navigation for mobile & tablet only */}
        <nav
          aria-label="Student navigation"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-2 py-2 backdrop-blur-sm lg:hidden"
        >
          <div className="mx-auto grid max-w-md grid-cols-4 items-center">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className="flex flex-col items-center justify-center gap-1 py-0.5 cursor-pointer group"
                >
                  <span
                    className={`flex h-8 w-12 items-center justify-center rounded-xl transition-colors ${
                      active
                        ? 'bg-[#EEF2FF] dark:bg-indigo-500/15 text-[#3730A3] dark:text-indigo-300'
                        : 'text-slate-500 dark:text-slate-400 group-hover:bg-slate-50 dark:group-hover:bg-slate-800/70 group-hover:text-slate-700 dark:group-hover:text-slate-200'
                    }`}
                  >
                    <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.2 : 1.9} />
                  </span>
                  <span
                    className={`text-[11px] leading-none ${
                      active ? 'font-semibold text-[#3730A3] dark:text-indigo-300' : 'font-medium text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
