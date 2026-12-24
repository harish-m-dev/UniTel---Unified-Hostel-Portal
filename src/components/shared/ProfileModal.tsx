import { useEffect, useState } from 'react';
import { ShieldCheck, Trash2, X } from 'lucide-react';
import type { ProfileDraft } from '../../hooks/useUniTelFirestore';
import type { Role, UserProfile } from '../../types/unitel';

interface ProfileModalProps {
  open: boolean;
  profile: UserProfile;
  isAdmin?: boolean;
  activePortal?: Role;
  onSwitchPortal?: (role: Role) => void;
  onClose: () => void;
  onSave: (updates: Partial<ProfileDraft>) => Promise<void>;
  onSaved: () => void;
  onClearDatabase?: () => Promise<number>;
  onDatabaseCleared?: (deletedCount: number) => void;
}

export function ProfileModal({
  open,
  profile,
  isAdmin = false,
  activePortal,
  onSwitchPortal,
  onClose,
  onSave,
  onSaved,
  onClearDatabase,
  onDatabaseCleared,
}: ProfileModalProps) {
  const [name, setName] = useState(profile.name);
  const [collegeId, setCollegeId] = useState(profile.collegeId);
  const [department, setDepartment] = useState(profile.department);
  const [phone, setPhone] = useState(profile.phone);
  const [saving, setSaving] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isStudent = profile.role === 'student';

  useEffect(() => {
    if (open) {
      setName(profile.name);
      setCollegeId(profile.collegeId);
      setDepartment(profile.department);
      setPhone(profile.phone);
      setConfirmClear(false);
      setClearing(false);
      setError(null);
    }
  }, [open, profile]);

  if (!open) return null;

  if (isStudent) {
    const bioRows: { label: string; value: string; mono?: boolean }[] = [
      { label: 'Name', value: profile.name },
      { label: 'Register No.', value: profile.registerNo || profile.collegeId, mono: true },
      { label: 'Dept & Sec', value: profile.deptAndSec || profile.department },
      { label: 'Age', value: profile.age ? String(profile.age) : '—', mono: true },
      { label: 'Blood Group', value: profile.bloodGroup || '—' },
      { label: 'Block No.', value: profile.block },
      { label: 'Room No.', value: profile.room, mono: true },
      { label: 'Address', value: profile.address || '—' },
      { label: 'Phone', value: profile.phone || '—', mono: true },
      { label: 'Parent / Guardian', value: profile.parentName || '—' },
      { label: 'Parent SMS / WhatsApp', value: profile.parentPhone || '—', mono: true },
      { label: 'Email', value: profile.email },
    ];

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/70 p-4 backdrop-blur-[2px]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="student-bio-title"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-[460px] rounded-[20px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl"
        >
          <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3.5">
            <div>
              <h3 id="student-bio-title" className="text-[18px] font-bold text-[#0F172A] dark:text-slate-100">
                Student bio data
              </h3>
              <p className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400">
                Entered and verified by your Resident Tutor.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close bio dialog"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <dl className="mt-2 max-h-[60vh] divide-y divide-slate-100 dark:divide-slate-800/80 overflow-y-auto text-[13px]">
            {bioRows.map((row) => (
              <div
                key={row.label}
                className="flex items-start justify-between gap-4 py-2.5"
              >
                <dt className="shrink-0 text-slate-500 dark:text-slate-400">{row.label}</dt>
                <dd
                  className={`text-right font-semibold text-[#0F172A] dark:text-slate-100 ${
                    row.mono ? 'tabular-nums' : ''
                  }`}
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-4 flex items-center gap-2 rounded-xl border border-indigo-100 dark:border-indigo-500/30 bg-[#EEF2FF]/50 dark:bg-indigo-950/40 px-3 py-2.5 text-[11.5px] text-[#3730A3] dark:text-indigo-300">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>
              To correct any detail above, ask your Resident Tutor to update your hostel record.
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="mt-4 w-full rounded-xl bg-[#0F172A] dark:bg-indigo-600 py-2.5 text-[13px] font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !collegeId.trim() || !department.trim()) {
      setError('Name, Staff ID, and Department are required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        collegeId: collegeId.trim(),
        department: department.trim(),
        phone: phone.trim(),
      });
      onSaved();
      onClose();
    } catch {
      setError('Could not update profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleClearDatabase = async () => {
    if (!onClearDatabase) return;
    setClearing(true);
    setError(null);
    try {
      const deletedCount = await onClearDatabase();
      setConfirmClear(false);
      onDatabaseCleared?.(deletedCount);
      onClose();
    } catch {
      setError('Could not clear database. Check your admin access and try again.');
    } finally {
      setClearing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-profile-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] space-y-3.5 rounded-[20px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 id="edit-profile-title" className="text-[18px] font-bold text-[#0F172A] dark:text-slate-100">
              {isAdmin
                ? 'Management profile'
                : profile.role === 'supervisor'
                  ? 'Supervisor profile'
                  : 'Resident tutor profile'}
            </h3>
            <p className="text-[12px] text-slate-500 dark:text-slate-400">
              {profile.email}
              {isAdmin ? ' • Management Admin' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isAdmin && onSwitchPortal && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-3 lg:hidden">
            <p className="mb-2 text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
              Switch portal view
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'management', label: 'Management' },
                  { id: 'supervisor', label: 'Supervisor' },
                  { id: 'tutor', label: 'Resident Tutor' },
                  { id: 'student', label: 'Student' },
                ] as const
              ).map((opt) => {
                const current = activePortal === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onSwitchPortal(opt.id);
                      onClose();
                    }}
                    className={`min-h-[38px] rounded-lg px-2.5 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                      current
                        ? 'bg-[#3730A3] dark:bg-indigo-600 text-white'
                        : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Name</span>
            <input
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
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
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 uppercase outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Department</span>
          <input
            type="text"
            required
            maxLength={80}
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Phone</span>
          <input
            type="tel"
            maxLength={24}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[12.5px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
          />
        </label>

        {error && (
          <p className="rounded-xl bg-rose-50 dark:bg-rose-950/50 dark:border dark:border-rose-900/60 px-3 py-2 text-[12px] font-medium text-[#BE123C] dark:text-rose-300">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-[13px] font-semibold text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || clearing}
            className="rounded-xl bg-[#0F172A] dark:bg-indigo-600 px-4 py-2 text-[13px] font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>

        {isAdmin && onClearDatabase && (
          <div className="mt-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/35 p-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[12.5px] font-semibold text-[#9F1239] dark:text-rose-300">
                  Start fresh (Admin only)
                </p>
                <p className="mt-0.5 text-[11.5px] text-rose-800/80 dark:text-rose-300/80">
                  Deletes enrolled students, leaves, repairs, mess records, circulars, technicians, and other user profiles. Your admin account stays signed in.
                </p>
              </div>
            </div>
            {!confirmClear ? (
              <button
                type="button"
                disabled={saving || clearing}
                onClick={() => setConfirmClear(true)}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-[12px] font-semibold text-[#BE123C] dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 disabled:opacity-60 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear database
              </button>
            ) : (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={clearing}
                  onClick={handleClearDatabase}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#BE123C] dark:bg-rose-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-rose-800 dark:hover:bg-rose-500 disabled:opacity-60 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {clearing ? 'Clearing...' : 'Confirm reset'}
                </button>
                <button
                  type="button"
                  disabled={clearing}
                  onClick={() => setConfirmClear(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-[12px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
