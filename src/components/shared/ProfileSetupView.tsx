import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { deriveCollegeIdFromEmail } from '../../lib/dates';
import type { ProfileDraft } from '../../hooks/useUniTelFirestore';
import type { BlockName, Role } from '../../types/unitel';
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
  const [role, setRole] = useState<Role>(isAdmin ? initialRole : 'student');
  const [block, setBlock] = useState<BlockName>('Block A');
  const [floor, setFloor] = useState(1);
  const [room, setRoom] = useState('');
  const [department, setDepartment] = useState('');
  const [year, setYear] = useState(1);
  const [phone, setPhone] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isStaffSetup = isAdmin && role !== 'student';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!collegeId.trim()) {
      setError('Please enter your College ID / Roll number.');
      return;
    }
    if (!room.trim() && !isStaffSetup) {
      setError('Please enter your hostel room number.');
      return;
    }
    if (!department.trim()) {
      setError('Please enter your department.');
      return;
    }
    if (!isStaffSetup && (!parentName.trim() || !parentPhone.trim())) {
      setError(
        'Please enter your parent / guardian name and WhatsApp / SMS number for leave approvals.',
      );
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        collegeId: collegeId.trim(),
        role: isAdmin ? role : 'student',
        block,
        floor: Number(floor) || 0,
        room: room.trim() || 'Office',
        department: department.trim(),
        year: isStaffSetup ? 0 : Number(year) || 1,
        phone: phone.trim(),
        parentName: isStaffSetup ? '' : parentName.trim(),
        parentPhone: isStaffSetup ? '' : parentPhone.trim(),
      });
    } catch {
      setError('Could not save your profile. Please check your details and try again.');
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[#F8FAFC] px-4 py-8">
      <div className="w-full max-w-[500px] rounded-[20px] border border-slate-200/90 bg-white p-6 sm:p-8 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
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
          Complete your hostel profile
        </h1>
        <p className="mt-1 text-[13px] text-slate-500">
          Signed in as <span className="font-semibold text-[#0F172A]">{email}</span>.
          These real details are saved to your UniTel account.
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
              <span className="text-[12px] font-semibold text-[#0F172A]">
                College ID / Roll No.
              </span>
              <input
                type="text"
                required
                maxLength={32}
                value={collegeId}
                onChange={(e) => setCollegeId(e.target.value)}
                placeholder="e.g., 26Z163"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-[13px] uppercase outline-none focus:border-[#3730A3]"
              />
            </label>
          </div>

          {isAdmin && (
            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A]">
                Account role (Admin bootstrap)
              </span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as Role)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[13px] outline-none focus:border-[#3730A3]"
              >
                <option value="supervisor">Hostel Supervisor</option>
                <option value="tutor">Resident Tutor</option>
                <option value="student">Student</option>
              </select>
            </label>
          )}

          <div className="grid grid-cols-3 gap-2.5">
            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A]">Block</span>
              <select
                value={block}
                onChange={(e) => setBlock(e.target.value as BlockName)}
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2.5 text-[13px] outline-none focus:border-[#3730A3]"
              >
                <option value="Block A">Block A</option>
                <option value="Block B">Block B</option>
                <option value="Block C">Block C</option>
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
              <span className="text-[12px] font-semibold text-[#0F172A]">
                {isStaffSetup ? 'Office' : 'Room'}
              </span>
              <input
                type="text"
                required={!isStaffSetup}
                maxLength={20}
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder={isStaffSetup ? 'Office' : 'e.g., B-204'}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-[13px] outline-none focus:border-[#3730A3]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_110px]">
            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A]">Department</span>
              <input
                type="text"
                required
                maxLength={80}
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g., Computer Science"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-[13px] outline-none focus:border-[#3730A3]"
              />
            </label>
            {!isStaffSetup && (
              <label className="block space-y-1">
                <span className="text-[12px] font-semibold text-[#0F172A]">Year</span>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-[13px] outline-none focus:border-[#3730A3] tabular-nums"
                />
              </label>
            )}
          </div>

          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A]">
              Phone number
            </span>
            <input
              type="tel"
              maxLength={24}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Optional"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-[13px] outline-none focus:border-[#3730A3] tabular-nums"
            />
          </label>

          {!isStaffSetup && (
            <div className="space-y-2.5 rounded-[14px] border border-indigo-100 bg-[#EEF2FF]/45 p-3.5">
              <div>
                <p className="text-[12.5px] font-bold text-[#0F172A]">
                  Parent / guardian details
                </p>
                <p className="text-[11.5px] text-slate-500">
                  Required for students. Used to send SMS / WhatsApp leave approval requests.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-[12px] font-semibold text-[#0F172A]">
                    Parent / guardian name
                  </span>
                  <input
                    type="text"
                    required={!isStaffSetup}
                    maxLength={80}
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    placeholder="e.g., Mr. Kumar"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none focus:border-[#3730A3]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[12px] font-semibold text-[#0F172A]">
                    SMS / WhatsApp number
                  </span>
                  <input
                    type="tel"
                    required={!isStaffSetup}
                    maxLength={24}
                    value={parentPhone}
                    onChange={(e) => setParentPhone(e.target.value)}
                    placeholder="e.g., +91 98765 43210"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] outline-none focus:border-[#3730A3] tabular-nums"
                  />
                </label>
              </div>
            </div>
          )}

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
