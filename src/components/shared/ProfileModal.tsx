import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { ProfileDraft } from '../../hooks/useUniTelFirestore';
import type { BlockName, UserProfile } from '../../types/unitel';

interface ProfileModalProps {
  open: boolean;
  profile: UserProfile;
  onClose: () => void;
  onSave: (updates: Partial<ProfileDraft>) => Promise<void>;
  onSaved: () => void;
}

export function ProfileModal({
  open,
  profile,
  onClose,
  onSave,
  onSaved,
}: ProfileModalProps) {
  const [name, setName] = useState(profile.name);
  const [collegeId, setCollegeId] = useState(profile.collegeId);
  const [block, setBlock] = useState<BlockName>(profile.block);
  const [floor, setFloor] = useState(profile.floor);
  const [room, setRoom] = useState(profile.room);
  const [department, setDepartment] = useState(profile.department);
  const [year, setYear] = useState(profile.year);
  const [phone, setPhone] = useState(profile.phone);
  const [parentName, setParentName] = useState(profile.parentName ?? '');
  const [parentPhone, setParentPhone] = useState(profile.parentPhone);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isStudent = profile.role === 'student';

  useEffect(() => {
    if (open) {
      setName(profile.name);
      setCollegeId(profile.collegeId);
      setBlock(profile.block);
      setFloor(profile.floor);
      setRoom(profile.room);
      setDepartment(profile.department);
      setYear(profile.year);
      setPhone(profile.phone);
      setParentName(profile.parentName ?? '');
      setParentPhone(profile.parentPhone);
      setError(null);
    }
  }, [open, profile]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !collegeId.trim() || !room.trim() || !department.trim()) {
      setError('Name, College ID, Room, and Department are required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        collegeId: collegeId.trim(),
        block,
        floor: Number(floor) || 0,
        room: room.trim(),
        department: department.trim(),
        year: Number(year) || 0,
        phone: phone.trim(),
        parentName: isStudent ? parentName.trim() : profile.parentName ?? '',
        parentPhone: isStudent ? parentPhone.trim() : profile.parentPhone,
      });
      onSaved();
      onClose();
    } catch {
      setError('Could not update profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-profile-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] space-y-3.5 rounded-[20px] border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 id="edit-profile-title" className="text-[18px] font-bold text-[#0F172A]">
              My profile
            </h3>
            <p className="text-[12px] text-slate-500">{profile.email}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A]">Name</span>
            <input
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[13px] outline-none focus:border-[#3730A3]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A]">College ID</span>
            <input
              type="text"
              required
              maxLength={32}
              value={collegeId}
              onChange={(e) => setCollegeId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[13px] uppercase outline-none focus:border-[#3730A3]"
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A]">Block</span>
            <select
              value={block}
              onChange={(e) => setBlock(e.target.value as BlockName)}
              className="w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-[12.5px] outline-none focus:border-[#3730A3]"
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
              className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-[12.5px] outline-none focus:border-[#3730A3] tabular-nums"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A]">Room</span>
            <input
              type="text"
              required
              maxLength={20}
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-[12.5px] outline-none focus:border-[#3730A3]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_90px]">
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A]">Department</span>
            <input
              type="text"
              required
              maxLength={80}
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[13px] outline-none focus:border-[#3730A3]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A]">Year</span>
            <input
              type="number"
              min={0}
              max={6}
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[13px] outline-none focus:border-[#3730A3] tabular-nums"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-[12px] font-semibold text-[#0F172A]">Phone</span>
          <input
            type="tel"
            maxLength={24}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-[12.5px] outline-none focus:border-[#3730A3] tabular-nums"
          />
        </label>

        {isStudent && (
          <div className="grid grid-cols-1 gap-2.5 rounded-[14px] border border-indigo-100 bg-[#EEF2FF]/45 p-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A]">
                Parent / guardian name
              </span>
              <input
                type="text"
                maxLength={80}
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
                placeholder="Parent name"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[12.5px] outline-none focus:border-[#3730A3]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A]">
                Parent SMS / WhatsApp
              </span>
              <input
                type="tel"
                maxLength={24}
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[12.5px] outline-none focus:border-[#3730A3] tabular-nums"
              />
            </label>
          </div>
        )}

        {error && (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-[12px] font-medium text-[#BE123C]">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-[13px] font-semibold text-[#0F172A] hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#0F172A] px-4 py-2 text-[13px] font-semibold text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
