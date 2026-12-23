import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { deriveCollegeIdFromEmail } from '../../lib/dates';
import type { ProfileDraft } from '../../hooks/useUniTelFirestore';
import { BLOCK_OPTIONS, type BlockName, type Role } from '../../types/unitel';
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
  initialRole,
  onSave,
  onSignOut,
}: ProfileSetupViewProps) {
  const [name, setName] = useState(displayName?.trim() || '');
  const [collegeId, setCollegeId] = useState(deriveCollegeIdFromEmail(email));
  const [role, setRole] = useState<Role>(
    initialRole === 'student' ? 'supervisor' : initialRole,
  );
  const [block, setBlock] = useState<BlockName>('A1');
  const [floor, setFloor] = useState(0);
  const [room, setRoom] = useState('Office');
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
        block,
        floor: Number(floor) || 0,
        room: room.trim() || 'Office',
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
    <div className="flex min-h-screen w-full items-center justify-center bg-[#F8FAFC] px-4 py-8">
      <div className="w-full max-w-[460px] rounded-[20px] border border-slate-200/90 bg-white p-6 sm:p-8 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
        <div className="flex items-center justify-between gap-3">
          <UniTelLogo size="md" showText />
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[12px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        </div>

        <h1 className="mt-6 text-[22px] font-bold tracking-[-0.02em] text-[#0F172A]">
          Set up admin staff profile
        </h1>
        <p className="mt-1 text-[13px] text-slate-500">
          Signed in as <span className="font-semibold text-[#0F172A]">{email}</span>.
          Student accounts are enrolled directly by Resident Tutors.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A]">Full name</span>
              <input
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-[13px] outline-none focus:border-[#3730A3]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A]">Staff ID</span>
              <input
                type="text"
                required
                maxLength={32}
                value={collegeId}
                onChange={(e) => setCollegeId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-[13px] uppercase outline-none focus:border-[#3730A3]"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A]">Primary role</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[13px] outline-none focus:border-[#3730A3]"
            >
              <option value="supervisor">Hostel Supervisor</option>
              <option value="tutor">Resident Tutor</option>
            </select>
          </label>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A]">Block</span>
              <select
                value={block}
                onChange={(e) => setBlock(e.target.value as BlockName)}
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2.5 text-[13px] outline-none focus:border-[#3730A3]"
              >
                {BLOCK_OPTIONS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A]">Floor</span>
              <input
                type="number"
                min={0}
                max={10}
                value={floor}
                onChange={(e) => setFloor(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-[13px] outline-none focus:border-[#3730A3] tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A]">Office</span>
              <input
                type="text"
                maxLength={20}
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-[13px] outline-none focus:border-[#3730A3]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A]">Department</span>
              <input
                type="text"
                required
                maxLength={80}
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-[13px] outline-none focus:border-[#3730A3]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A]">Phone</span>
              <input
                type="tel"
                maxLength={24}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Optional"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-[13px] outline-none focus:border-[#3730A3] tabular-nums"
              />
            </label>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-medium text-[#BE123C]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[#0F172A] py-3 text-[13.5px] font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving profile...' : 'Save & continue'}
          </button>
        </form>
      </div>
    </div>
  );
}
