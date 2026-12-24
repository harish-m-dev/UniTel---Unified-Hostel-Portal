import { useState } from 'react';
import { ShieldAlert, UserCheck, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { BlockName, StudentRequest } from '../../types/unitel';
import { BLOCK_OPTIONS, BLOOD_GROUP_OPTIONS } from '../../types/unitel';
import { ALLOWED_EMAIL_DOMAIN } from '../../lib/firebase';
import { ThemeToggle } from '../shared/ThemeToggle';
import { UniTelLogo } from '../shared/UniTelLogo';

interface StudentAccessRequestViewProps {
  user: User;
  pendingRequest: StudentRequest | null;
  onRequestAccess: (draft: {
    email: string;
    name: string;
    registerNo: string;
    deptAndSec: string;
    age: number;
    bloodGroup: string;
    address: string;
    block: BlockName;
    room: string;
    phone: string;
    parentName: string;
    parentPhone: string;
  }) => Promise<StudentRequest>;
  onCancelRequest: () => Promise<void>;
  onSignOut: () => void;
}

export function StudentAccessRequestView({
  user,
  pendingRequest,
  onRequestAccess,
  onCancelRequest,
  onSignOut,
}: StudentAccessRequestViewProps) {
  const [name, setName] = useState(user.displayName ?? '');
  const [registerNo, setRegisterNo] = useState('');
  const [deptAndSec, setDeptAndSec] = useState('');
  const [age, setAge] = useState('19');
  const [bloodGroup, setBloodGroup] = useState<string>('O+');
  const [block, setBlock] = useState<BlockName>('A1');
  const [room, setRoom] = useState('');
  const [phone, setPhone] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [address, setAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !registerNo.trim() || !deptAndSec.trim() || !room.trim() || !phone.trim() || !parentPhone.trim()) {
      setError('Please fill in all required fields.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onRequestAccess({
        email: user.email ?? '',
        name: name.trim(),
        registerNo: registerNo.trim(),
        deptAndSec: deptAndSec.trim(),
        age: Number(age) || 19,
        bloodGroup,
        address: address.trim() || 'Hostel Resident',
        block,
        room: room.trim(),
        phone: phone.trim(),
        parentName: parentName.trim() || 'Guardian',
        parentPhone: parentPhone.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit access request.');
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] dark:bg-[#090D16] px-4 py-10">
      <div className="fixed right-4 top-4 z-20 sm:right-6 sm:top-6">
        <ThemeToggle variant="compact" />
      </div>

      <div className="w-full max-w-[520px] rounded-[20px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-[0_14px_40px_-20px_rgba(15,23,42,0.14)] dark:shadow-[0_18px_45px_-20px_rgba(0,0,0,0.65)]">
        <div className="flex flex-col items-center text-center">
          <UniTelLogo size="lg" showText />
          <h1 className="mt-5 text-[21px] font-bold tracking-[-0.02em] text-[#0F172A] dark:text-slate-100">
            Student Hostel Access
          </h1>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-500 dark:text-slate-400">
            Signed in as{' '}
            <span className="font-semibold text-[#0F172A] dark:text-slate-100">
              {user.email}
            </span>
          </p>
        </div>

        {pendingRequest ? (
          <div className="mt-6 space-y-5 rounded-[16px] border border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/30 p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300">
              <UserCheck className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-slate-100">
                Access Request Pending
              </h2>
              <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-300">
                Your hostel access request has been sent to Resident Tutors and Management. Once approved, you will be automatically enrolled and logged into UniTel.
              </p>
            </div>
            <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/40 bg-white dark:bg-slate-900 p-4 text-left text-[13px] space-y-1.5">
              <p className="font-semibold text-[#0F172A] dark:text-slate-100">
                {pendingRequest.name} ({pendingRequest.registerNo})
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                {pendingRequest.deptAndSec} · Block {pendingRequest.block}-{pendingRequest.room}
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                Requested on {pendingRequest.requestedOn}
              </p>
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={() => void onCancelRequest()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 py-2.5 text-[13px] font-semibold text-[#BE123C] dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
              >
                <X className="h-4 w-4" />
                <span>Cancel request &amp; submit new details</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2.5 text-[13px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="rounded-[14px] border border-indigo-100 dark:border-indigo-500/30 bg-[#EEF2FF]/40 dark:bg-indigo-950/25 p-3.5 text-[13px] text-slate-600 dark:text-slate-300">
              Your email is not on the active roster yet. Provide your student bio details below to request instant access from Resident Tutors and Management.
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-[12px] font-semibold text-slate-700 dark:text-slate-300">
                  Full Name <span className="text-[#BE123C]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Arun Kumar S"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-[13.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[12px] font-semibold text-slate-700 dark:text-slate-300">
                  Register Number <span className="text-[#BE123C]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={registerNo}
                  onChange={(e) => setRegisterNo(e.target.value)}
                  placeholder="e.g. 717823Z104"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-[13.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-[12px] font-semibold text-slate-700 dark:text-slate-300">
                  Department &amp; Section <span className="text-[#BE123C]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={deptAndSec}
                  onChange={(e) => setDeptAndSec(e.target.value)}
                  placeholder="e.g. B.Tech IT - A"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-[13.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[12px] font-semibold text-slate-700 dark:text-slate-300">
                  Age
                </label>
                <input
                  type="number"
                  min={16}
                  max={30}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-[13.5px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label className="block text-[12px] font-semibold text-slate-700 dark:text-slate-300">
                  Blood Group
                </label>
                <select
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-[13.5px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 cursor-pointer"
                >
                  {BLOOD_GROUP_OPTIONS.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[12px] font-semibold text-slate-700 dark:text-slate-300">
                  Hostel Block <span className="text-[#BE123C]">*</span>
                </label>
                <select
                  value={block}
                  onChange={(e) => setBlock(e.target.value as BlockName)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-[13.5px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 cursor-pointer"
                >
                  {BLOCK_OPTIONS.map((b) => (
                    <option key={b} value={b}>
                      Block {b}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[12px] font-semibold text-slate-700 dark:text-slate-300">
                  Room No <span className="text-[#BE123C]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="e.g. 204"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-[13.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-[12px] font-semibold text-slate-700 dark:text-slate-300">
                  Student Phone <span className="text-[#BE123C]">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 9840123456"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-[13.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[12px] font-semibold text-slate-700 dark:text-slate-300">
                  Parent Phone <span className="text-[#BE123C]">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value)}
                  placeholder="e.g. 9840987654"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-[13.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-[12px] font-semibold text-slate-700 dark:text-slate-300">
                  Parent / Guardian Name
                </label>
                <input
                  type="text"
                  value={parentName}
                  onChange={(e) => setParentName(e.target.value)}
                  placeholder="e.g. Suresh Kumar"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-[13.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[12px] font-semibold text-slate-700 dark:text-slate-300">
                  Permanent Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. Coimbatore, Tamil Nadu"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-[13.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                />
              </div>
            </div>

            {error && (
              <p className="rounded-xl border border-rose-100 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/50 px-3.5 py-2.5 text-center text-[12px] font-medium text-[#BE123C] dark:text-rose-300">
                {error}
              </p>
            )}

            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F172A] dark:bg-indigo-600 py-3 text-[13.5px] font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-indigo-500 disabled:opacity-60 cursor-pointer"
              >
                <span>{submitting ? 'Submitting request...' : 'Request hostel access'}</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="mt-2.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2.5 text-[13px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </form>
        )}

        <p className="mt-5 text-center text-[11.5px] text-slate-400 dark:text-slate-500">
          Restricted to verified PSG iTech institutional email addresses.
        </p>
      </div>
    </div>
  );
}
