import { useState } from 'react';
import { GraduationCap, Play, ShieldCheck, UserCheck } from 'lucide-react';
import { signInWithPopup, signOut } from 'firebase/auth';
import {
  ALLOWED_EMAIL_DOMAIN,
  auth,
  googleProvider,
  isAllowedEmail,
} from '../../lib/firebase';
import type { Role } from '../../types/unitel';
import { ThemeToggle } from './ThemeToggle';
import { UniTelLogo } from './UniTelLogo';

interface AuthGateProps {
  selectedRole: Role;
  onSelectRole: (role: Role) => void;
  onEnterDemo: () => void;
  externalError?: string | null;
  onClearExternalError?: () => void;
}

const PORTALS: {
  id: Role;
  label: string;
  subtitle: string;
  icon: typeof GraduationCap;
}[] = [
  {
    id: 'student',
    label: 'Student',
    subtitle: 'Leave requests, mess QR tokens, weekly menu & repairs',
    icon: GraduationCap,
  },
  {
    id: 'tutor',
    label: 'Resident Tutor',
    subtitle: 'Approve leaves, follow up complaints & issue circulars',
    icon: UserCheck,
  },
  {
    id: 'supervisor',
    label: 'Hostel Supervisor',
    subtitle: 'Manage repairs, resident records, mess menu & outages',
    icon: ShieldCheck,
  },
];

export function AuthGate({
  selectedRole,
  onSelectRole,
  onEnterDemo,
  externalError,
  onClearExternalError,
}: AuthGateProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const displayedError = error ?? externalError ?? null;

  const handleSignIn = async () => {
    setSigningIn(true);
    setError(null);
    onClearExternalError?.();
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (!isAllowedEmail(result.user.email)) {
        await signOut(auth);
        setError(
          `Only ${ALLOWED_EMAIL_DOMAIN} Google accounts are permitted to access UniTel.`,
        );
        setSigningIn(false);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setError('Could not complete Google sign-in. Please allow popups and try again.');
      }
      setSigningIn(false);
    }
  };

  const activePortal = PORTALS.find((p) => p.id === selectedRole) ?? PORTALS[0];

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] dark:bg-[#090D16] px-4 py-10">
      <div className="fixed right-4 top-4 z-20 sm:right-6 sm:top-6">
        <ThemeToggle variant="compact" />
      </div>
      <div className="w-full max-w-[440px] rounded-[20px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-[0_14px_40px_-20px_rgba(15,23,42,0.14)] dark:shadow-[0_18px_45px_-20px_rgba(0,0,0,0.65)]">
        <div className="flex flex-col items-center text-center">
          <UniTelLogo size="lg" showText />
          <h1 className="mt-5 text-[21px] font-bold tracking-[-0.02em] text-[#0F172A] dark:text-slate-100">
            Sign in to UniTel
          </h1>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-500 dark:text-slate-400">
            Choose your portal and continue with your{' '}
            <span className="font-semibold text-[#3730A3] dark:text-indigo-400">{ALLOWED_EMAIL_DOMAIN}</span>{' '}
            account.
          </p>
        </div>

        {/* Role selector determining which portal opens after login */}
        <div
          role="radiogroup"
          aria-label="Select portal"
          className="mt-6 space-y-2"
        >
          {PORTALS.map((portal) => {
            const Icon = portal.icon;
            const active = selectedRole === portal.id;
            return (
              <button
                key={portal.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  onSelectRole(portal.id);
                  setError(null);
                  onClearExternalError?.();
                }}
                className={`flex w-full items-center gap-3.5 rounded-[14px] border p-3.5 text-left transition-all cursor-pointer ${
                  active
                    ? 'border-[#3730A3] dark:border-indigo-500 bg-[#EEF2FF]/65 dark:bg-indigo-500/15 shadow-[0_1px_2px_rgba(55,48,163,0.08)]'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50/60 dark:hover:bg-slate-800/60'
                }`}
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                    active
                      ? 'bg-[#3730A3] dark:bg-indigo-500 text-white'
                      : 'bg-[#EEF2FF] dark:bg-indigo-500/15 text-[#3730A3] dark:text-indigo-300'
                  }`}
                >
                  <Icon className="h-[19px] w-[19px]" strokeWidth={1.9} />
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-[14px] font-semibold leading-tight ${
                      active ? 'text-[#3730A3] dark:text-indigo-300' : 'text-[#0F172A] dark:text-slate-100'
                    }`}
                  >
                    {portal.label}
                  </p>
                  <p className="mt-0.5 text-[12px] leading-snug text-slate-500 dark:text-slate-400">
                    {portal.subtitle}
                  </p>
                </div>
                <span
                  className={`h-4 w-4 shrink-0 rounded-full border-2 transition-colors ${
                    active
                      ? 'border-[#3730A3] dark:border-indigo-400 bg-[#3730A3] dark:bg-indigo-500 ring-2 ring-inset ring-white dark:ring-slate-900'
                      : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                  }`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleSignIn}
          disabled={signingIn}
          className="mt-6 inline-flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#0F172A] dark:bg-indigo-600 px-4 py-3 text-[13.5px] font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-indigo-500 disabled:opacity-60 cursor-pointer"
        >
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12Z"
            />
          </svg>
          <span>
            {signingIn
              ? 'Signing in...'
              : `Continue as ${activePortal.label}`}
          </span>
        </button>

        {displayedError && (
          <p className="mt-3.5 rounded-xl border border-rose-100 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/50 px-3.5 py-2.5 text-center text-[12px] font-medium text-[#BE123C] dark:text-rose-300">
            {displayedError}
          </p>
        )}

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400 dark:text-slate-500">
            or showcase
          </span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        </div>

        <div className="rounded-[14px] border border-indigo-100 dark:border-indigo-500/30 bg-[#EEF2FF]/55 dark:bg-indigo-950/35 p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-[#0F172A] dark:text-slate-100">
                Interactive demo
              </p>
              <p className="mt-0.5 text-[12px] leading-snug text-slate-600 dark:text-slate-300">
                Prefilled with sample students, leaves, repairs, mess menu, tokens, and circulars. Saved locally only.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onEnterDemo}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#3730A3]/25 dark:border-indigo-400/30 bg-white dark:bg-slate-900 px-4 py-2.5 text-[13px] font-semibold text-[#3730A3] dark:text-indigo-300 shadow-[0_1px_2px_rgba(55,48,163,0.06)] transition-colors hover:bg-indigo-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Open {activePortal.label} demo</span>
          </button>
        </div>

        <p className="mt-5 text-center text-[11.5px] text-slate-400 dark:text-slate-500">
          Live sign-in is restricted to verified PSG iTech institutional email addresses.
        </p>
      </div>
    </div>
  );
}
