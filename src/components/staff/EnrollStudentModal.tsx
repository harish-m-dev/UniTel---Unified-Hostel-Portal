import { useState } from 'react';
import { X } from 'lucide-react';
import type { EnrolledStudentDraft } from '../../hooks/useUniTelFirestore';
import { ALLOWED_EMAIL_DOMAIN, isAllowedEmail } from '../../lib/firebase';
import {
  BLOCK_OPTIONS,
  BLOOD_GROUP_OPTIONS,
  type BlockName,
  type EnrolledStudent,
} from '../../types/unitel';

interface EnrollStudentModalProps {
  open: boolean;
  onClose: () => void;
  onEnroll: (draft: EnrolledStudentDraft) => Promise<EnrolledStudent>;
  onEnrolled: (student: EnrolledStudent) => void;
}

export function EnrollStudentModal({
  open,
  onClose,
  onEnroll,
  onEnrolled,
}: EnrollStudentModalProps) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [registerNo, setRegisterNo] = useState('');
  const [deptAndSec, setDeptAndSec] = useState('');
  const [age, setAge] = useState('19');
  const [bloodGroup, setBloodGroup] = useState<string>('O+');
  const [block, setBlock] = useState<BlockName>('A1');
  const [room, setRoom] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const resetForm = () => {
    setEmail('');
    setName('');
    setRegisterNo('');
    setDeptAndSec('');
    setAge('19');
    setBloodGroup('O+');
    setBlock('A1');
    setRoom('');
    setAddress('');
    setPhone('');
    setParentName('');
    setParentPhone('');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!isAllowedEmail(cleanEmail)) {
      setError(`Student email must end with ${ALLOWED_EMAIL_DOMAIN}.`);
      return;
    }
    if (
      !name.trim() ||
      !registerNo.trim() ||
      !deptAndSec.trim() ||
      !room.trim() ||
      !address.trim() ||
      !parentName.trim() ||
      !parentPhone.trim()
    ) {
      setError('Please fill in all required student bio and parent details.');
      return;
    }
    const parsedAge = Number(age);
    if (!Number.isFinite(parsedAge) || parsedAge < 10 || parsedAge > 99) {
      setError('Please enter a valid age between 10 and 99.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const created = await onEnroll({
        email: cleanEmail,
        name: name.trim(),
        registerNo: registerNo.trim(),
        deptAndSec: deptAndSec.trim(),
        age: parsedAge,
        bloodGroup,
        address: address.trim(),
        block,
        room: room.trim(),
        phone: phone.trim(),
        parentName: parentName.trim(),
        parentPhone: parentPhone.trim(),
      });
      resetForm();
      onEnrolled(created);
      onClose();
    } catch {
      setError('Could not enroll student. Check permissions and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/40 dark:bg-black/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="enroll-student-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="my-auto w-full max-w-[560px] space-y-3.5 rounded-[20px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h3 id="enroll-student-title" className="text-[18px] font-bold text-[#0F172A] dark:text-slate-100">
              Add student to roster
            </h3>
            <p className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400">
              Only enrolled {ALLOWED_EMAIL_DOMAIN} students can sign in to the Student portal.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add student dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
              Student email ({ALLOWED_EMAIL_DOMAIN})
            </span>
            <input
              type="email"
              required
              maxLength={160}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={`26z101${ALLOWED_EMAIL_DOMAIN}`}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Full name</span>
            <input
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Student full name"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Register No.</span>
            <input
              type="text"
              required
              maxLength={32}
              value={registerNo}
              onChange={(e) => setRegisterNo(e.target.value)}
              placeholder="e.g., 715524104042"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 dark:placeholder:text-slate-500 uppercase outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Dept &amp; Sec</span>
            <input
              type="text"
              required
              maxLength={80}
              value={deptAndSec}
              onChange={(e) => setDeptAndSec(e.target.value)}
              placeholder="e.g., CSE - A"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Age</span>
            <input
              type="number"
              required
              min={10}
              max={99}
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Blood group</span>
            <select
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-2.5 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
            >
              {BLOOD_GROUP_OPTIONS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Block No.</span>
            <select
              value={block}
              onChange={(e) => setBlock(e.target.value as BlockName)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-2.5 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
            >
              {BLOCK_OPTIONS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Room No.</span>
            <input
              type="text"
              required
              maxLength={20}
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="e.g., 204"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_170px]">
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Home address</span>
            <input
              type="text"
              required
              maxLength={300}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Door No., Street, City, PIN"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Student phone</span>
            <input
              type="tel"
              maxLength={24}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Optional"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-2.5 rounded-[14px] border border-indigo-100 dark:border-indigo-500/30 bg-[#EEF2FF]/45 dark:bg-indigo-950/35 p-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
              Parent / guardian name
            </span>
            <input
              type="text"
              required
              maxLength={80}
              value={parentName}
              onChange={(e) => setParentName(e.target.value)}
              placeholder="e.g., Mr. Kumar"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
              Parent SMS / WhatsApp No.
            </span>
            <input
              type="tel"
              required
              maxLength={24}
              value={parentPhone}
              onChange={(e) => setParentPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
            />
          </label>
        </div>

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
            disabled={saving}
            className="rounded-xl bg-[#0F172A] dark:bg-indigo-600 px-4 py-2 text-[13px] font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Enrolling...' : 'Enroll student'}
          </button>
        </div>
      </form>
    </div>
  );
}
