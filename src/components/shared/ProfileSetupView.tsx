import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { deriveCollegeIdFromEmail } from '../../lib/dates';
import type { ProfileDraft } from '../../hooks/useUniTelFirestore';
import type { Role } from '../../types/unitel';
import { ThemeToggle } from './ThemeToggle';
import { UniTelLogo } from './UniTelLogo';

interface ProfileSetupViewProps {
  email: string;
  displayName?: string | null;
  isAdmin: boolean;
  initialRole: Role;
  onSave: (draft: ProfileDraft) => Promise<unknown>;
  onSignOut: () => void;
}

export function ProfileSetupView({
  email,
  displayName,
  isAdmin,
  initialRole,
  onSave,
  onSignOut,
}: ProfileSetupViewProps) {
  const [name, setName] = useState(displayName?.trim() || '');
  const [collegeId, setCollegeId] = useState(deriveCollegeIdFromEmail(email));
  const [role, setRole] = useState<Role>(
    isAdmin
      ? 'management'
      : initialRole === 'student' || initialRole === 'management'
        ? 'supervisor'
        : initialRole,
  );
  const [department, setDepartment] = useState('Hostel Administration');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !collegeId.trim() || !department.trim()) {
      setError('Please enter your name, staff ID, and department.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        collegeId: collegeId.trim(),
        role,
        block: 'A1',
        floor: 0,
        room: 'Office',
        department: department.trim(),
        year: 0,
        phone: phone.trim(),
        parentName: '',
        parentPhone: '',
      });
    } catch {
      setError('Could not save your staff profile. Please try again.');
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[#F8FAFC] dark:bg-[#090D16] px-4 py-8">
      <div className="w-full max-w-[460px] rounded-[20px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-[0_8px_30px_rgba(15,23,42,0.06)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.6)]">
        <div className="flex items-center justify-between gap-3">
          <UniTelLogo size="md" showText />
          <div className="flex items-center gap-2">
            <ThemeToggle variant="compact" />
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-[12px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>

        <h1 className="mt-6 text-[22px] font-bold tracking-[-0.02em] text-[#0F172A] dark:text-slate-100">
          {isAdmin ? 'Set up management profile' : 'Set up admin staff profile'}
        </h1>
        <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
          Signed in as <span className="font-semibold text-[#0F172A] dark:text-slate-100">{email}</span>.
          {isAdmin
            ? ' Manage students, staff, reports, and portal operations.'
            : ' Student accounts are enrolled directly by Resident Tutors.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Full name</span>
              <input
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13px] text-[#0F172A] dark:text-slate-100 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Staff ID</span>
              <input
                type="text"
                required
                maxLength={32}
                value={collegeId}
                onChange={(e) => setCollegeId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13px] text-[#0F172A] dark:text-slate-100 uppercase outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Primary role</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
            >
              {isAdmin && <option value="management">Management (Admin)</option>}
              <option value="supervisor">Hostel Supervisor</option>
              <option value="tutor">Resident Tutor</option>
            </select>
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Department</span>
              <input
                type="text"
                required
                maxLength={80}
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Phone</span>
              <input
                type="tel"
                maxLength={24}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Optional"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13px] text-[#0F172A] dark:text-slate-100 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
              />
            </label>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 dark:bg-rose-950/50 dark:border dark:border-rose-900/60 px-3 py-2 text-[12px] font-medium text-[#BE123C] dark:text-rose-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[#0F172A] dark:bg-indigo-600 py-3 text-[13.5px] font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-indigo-500 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving profile...' : 'Save & continue'}
          </button>
        </form>
      </div>
    </div>
  );
}
