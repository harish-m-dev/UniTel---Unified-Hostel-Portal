import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarArrowUp,
  ChevronDown,
  Download,
  List,
  LogOut,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type { EnrolledStudentDraft } from '../../hooks/useUniTelFirestore';
import { downloadCsv } from '../../lib/csv';
import { formatDateRange, formatShortDate } from '../../lib/dates';
import {
  buildLeaveParentMessage,
  getSmsUrl,
  getWhatsAppUrl,
} from '../../lib/parentAlerts';
import {
  BLOCK_OPTIONS,
  BLOOD_GROUP_OPTIONS,
  type BlockName,
  type Circular,
  type EnrolledStudent,
  type LeaveRequest,
  type LeaveStage,
  type RepairIssue,
  type RepairStatus,
  type Role,
  type StaffInvite,
  type StudentRequest,
  type Technician,
  type TutorSection,
  type UserProfile,
} from '../../types/unitel';
import { ConfirmDeleteModal } from '../shared/ConfirmDeleteModal';
import { DetailModal } from '../shared/DetailModal';
import {
  MobileBottomNav,
  MobileTopHeader,
  type NavItemConfig,
} from '../shared/MobileNavChrome';
import { PostCircularModal } from '../shared/PostCircularModal';
import { StatusPill } from '../shared/StatusPill';
import { ThemeToggle } from '../shared/ThemeToggle';
import { UniTelLogo } from '../shared/UniTelLogo';
import { EnrollStudentModal } from './EnrollStudentModal';

interface ResidentTutorViewProps {
  profile: UserProfile;
  users: UserProfile[];
  enrolledStudents: EnrolledStudent[];
  technicians: Technician[];
  leaveRequests: LeaveRequest[];
  repairs: RepairIssue[];
  circulars: Circular[];
  onEnrollStudent: (draft: EnrolledStudentDraft) => Promise<EnrolledStudent>;
  onUpdateEnrolledStudent: (
    studentKey: string,
    updates: Partial<Omit<EnrolledStudentDraft, 'email'>>,
  ) => Promise<void>;
  onDeleteEnrolledStudent: (studentKey: string) => Promise<void>;
  onMarkParentNotified: (leaveId: string) => Promise<void>;
  onUpdateLeaveStage: (
    leaveId: string,
    stage: LeaveStage,
    tutorNote?: string,
  ) => Promise<void>;
  onDeleteLeaveRequest: (leaveId: string) => Promise<void>;
  onUpdateRepairIssue: (
    repairId: string,
    updates: { status: RepairStatus; visitWindow: string; technician: string },
  ) => Promise<void>;
  onDeleteRepairIssue: (repairId: string) => Promise<void>;
  onAddCircular: (
    payload: Omit<Circular, 'id' | 'date' | 'authorUid' | 'authorName' | 'authorRole'>,
  ) => Promise<Circular>;
  onDeleteCircular: (circularId: string) => Promise<void>;
  studentRequests: StudentRequest[];
  onApproveStudentRequest: (requestId: string) => Promise<void>;
  onDeclineStudentRequest: (requestId: string) => Promise<void>;
  onSwitchPortal?: (role: Role) => void;
  onOpenProfile: () => void;
  onSignOut: () => void;
  onToast: (message: string, tone?: 'default' | 'error') => void;
}

const TUTOR_NAV_ITEMS: readonly NavItemConfig<TutorSection>[] = [
  { id: 'leave', label: 'Leave requests', mobileLabel: 'Leaves', icon: CalendarArrowUp },
  { id: 'students', label: 'Students', mobileLabel: 'Students', icon: Users },
  { id: 'complaints', label: 'Open complaints', mobileLabel: 'Issues', icon: List },
  { id: 'circulars', label: 'Circulars & alerts', mobileLabel: 'Notices', icon: Megaphone },
];

const LEAVE_FILTER_OPTIONS = [
  'Pending',
  'All',
  'Submitted',
  'Parent approval',
  'Tutor review',
  'Warden',
  'Approved',
  'Declined',
] as const;

export function ResidentTutorView({
  profile,
  users,
  enrolledStudents,
  technicians,
  leaveRequests,
  repairs,
  circulars,
  onEnrollStudent,
  onUpdateEnrolledStudent,
  onDeleteEnrolledStudent,
  onMarkParentNotified,
  onUpdateLeaveStage,
  onDeleteLeaveRequest,
  onUpdateRepairIssue,
  onDeleteRepairIssue,
  onAddCircular,
  onDeleteCircular,
  studentRequests,
  onApproveStudentRequest,
  onDeclineStudentRequest,
  onSwitchPortal,
  onOpenProfile,
  onSignOut,
  onToast,
}: ResidentTutorViewProps) {
  const [section, setSection] = useState<TutorSection>('leave');
  const [statusFilter, setStatusFilter] =
    useState<(typeof LEAVE_FILTER_OPTIONS)[number]>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedLeaveId, setSelectedLeaveId] = useState<string>('');
  const [selectedComplaintId, setSelectedComplaintId] = useState<string>('');
  const [noteInput, setNoteInput] = useState('');
  const [selectedTech, setSelectedTech] = useState('');
  const [showNoticeModal, setShowNoticeModal] = useState(false);
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [detailKind, setDetailKind] = useState<'leave' | 'complaint' | 'student' | null>(
    null,
  );
  const [pendingDelete, setPendingDelete] = useState<{
    kind: 'student' | 'leave' | 'complaint' | 'circular';
    id: string;
    title: string;
    description: string;
  } | null>(null);
  const [deletingItem, setDeletingItem] = useState(false);
  const [savingBio, setSavingBio] = useState(false);

  // Selected enrolled student bio editor state
  const [stuName, setStuName] = useState('');
  const [stuRegNo, setStuRegNo] = useState('');
  const [stuDeptSec, setStuDeptSec] = useState('');
  const [stuAge, setStuAge] = useState('19');
  const [stuBlood, setStuBlood] = useState('O+');
  const [stuBlock, setStuBlock] = useState<BlockName>('A1');
  const [stuRoom, setStuRoom] = useState('');
  const [stuAddress, setStuAddress] = useState('');
  const [stuPhone, setStuPhone] = useState('');
  const [stuParentName, setStuParentName] = useState('');
  const [stuParentPhone, setStuParentPhone] = useState('');

  const userByUid = useMemo(() => new Map(users.map((u) => [u.uid, u])), [users]);
  const signedInEmails = useMemo(
    () => new Set(users.map((u) => u.email.toLowerCase())),
    [users],
  );

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return enrolledStudents;
    return enrolledStudents.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.registerNo.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.deptAndSec.toLowerCase().includes(q) ||
        `${s.block} ${s.room}`.toLowerCase().includes(q),
    );
  }, [enrolledStudents, studentSearch]);

  const activeStudent =
    filteredStudents.find((s) => s.id === selectedStudentId) ??
    filteredStudents[0] ??
    null;

  useEffect(() => {
    if (activeStudent) {
      setStuName(activeStudent.name);
      setStuRegNo(activeStudent.registerNo);
      setStuDeptSec(activeStudent.deptAndSec);
      setStuAge(String(activeStudent.age));
      setStuBlood(activeStudent.bloodGroup);
      setStuBlock(activeStudent.block);
      setStuRoom(activeStudent.room);
      setStuAddress(activeStudent.address);
      setStuPhone(activeStudent.phone);
      setStuParentName(activeStudent.parentName);
      setStuParentPhone(activeStudent.parentPhone);
    }
  }, [activeStudent?.id]);

  const filteredLeaves = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leaveRequests.filter((r) => {
      if (statusFilter === 'Pending') {
        if (
          r.stage !== 'Submitted' &&
          r.stage !== 'Parent approval' &&
          r.stage !== 'Tutor review' &&
          r.stage !== 'Warden'
        ) {
          return false;
        }
      } else if (statusFilter !== 'All' && r.stage !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.studentId.toLowerCase().includes(q) ||
        r.studentName.toLowerCase().includes(q) ||
        r.destination.toLowerCase().includes(q)
      );
    });
  }, [leaveRequests, statusFilter, searchQuery]);

  const activeLeave =
    filteredLeaves.find((r) => r.id === selectedLeaveId) ??
    filteredLeaves[0] ??
    null;

  useEffect(() => {
    setNoteInput(activeLeave?.tutorNote ?? '');
  }, [activeLeave?.id, activeLeave?.tutorNote]);

  const activeLeaveUser = activeLeave ? userByUid.get(activeLeave.studentUid) : undefined;

  const visibleComplaints =
    section === 'complaints'
      ? repairs
      : repairs.filter((r) => r.status !== 'Resolved').slice(0, 5);

  const activeComplaint =
    repairs.find((r) => r.id === selectedComplaintId) ?? repairs[0] ?? null;

  useEffect(() => {
    setSelectedTech(
      activeComplaint?.technician ??
        (technicians[0] ? `${technicians[0].name} (${technicians[0].specialty})` : 'Unassigned'),
    );
  }, [activeComplaint?.id, activeComplaint?.technician, technicians]);

  const pendingLeaveCount = leaveRequests.filter(
    (l) =>
      l.stage === 'Submitted' ||
      l.stage === 'Parent approval' ||
      l.stage === 'Tutor review' ||
      l.stage === 'Warden',
  ).length;
  const openComplaintCount = repairs.filter((r) => r.status !== 'Resolved').length;
  const activeOutages = circulars.filter((c) => c.isOutage);

  const activeParentPhone = (
    activeLeave?.parentPhone ||
    activeLeaveUser?.parentPhone ||
    ''
  ).trim();
  const activeParentName = (
    activeLeave?.parentName ||
    activeLeaveUser?.parentName ||
    ''
  ).trim();
  const activeParentMessage = activeLeave
    ? buildLeaveParentMessage(
        {
          ...activeLeave,
          parentName: activeParentName || undefined,
        },
        activeLeave.stage === 'Approved'
          ? 'approved'
          : activeLeave.stage === 'Declined'
            ? 'declined'
            : 'request',
      )
    : '';

  const handleApprove = async () => {
    if (!activeLeave) return;
    try {
      if (activeLeave.stage === 'Submitted') {
        await onUpdateLeaveStage(activeLeave.id, 'Parent approval', noteInput);
        onToast(`${activeLeave.id} moved to Parent approval.`);
      } else if (activeLeave.stage === 'Parent approval') {
        await onUpdateLeaveStage(
          activeLeave.id,
          'Tutor review',
          noteInput || `Parent approval confirmed by ${profile.name}.`,
        );
        onToast(`${activeLeave.id} parent approval confirmed.`);
      } else if (activeLeave.stage === 'Tutor review') {
        await onUpdateLeaveStage(
          activeLeave.id,
          'Warden',
          noteInput || `Recommended by ${profile.name}.`,
        );
        onToast(`${activeLeave.id} forwarded to Warden.`);
      } else {
        await onUpdateLeaveStage(
          activeLeave.id,
          'Approved',
          noteInput || `Approved by ${profile.name}.`,
        );
        onToast(`${activeLeave.id} approved.`);
      }
    } catch {
      onToast('Could not update leave request. Please try again.', 'error');
    }
  };

  const handleDecline = async () => {
    if (!activeLeave) return;
    try {
      await onUpdateLeaveStage(
        activeLeave.id,
        'Declined',
        noteInput || `Declined by ${profile.name}.`,
      );
      onToast(`${activeLeave.id} declined.`);
    } catch {
      onToast('Could not decline leave request. Please try again.', 'error');
    }
  };

  const handleReopen = async () => {
    if (!activeLeave) return;
    try {
      await onUpdateLeaveStage(activeLeave.id, 'Tutor review', noteInput);
      onToast(`${activeLeave.id} reopened for review.`);
    } catch {
      onToast('Could not reopen leave request. Please try again.', 'error');
    }
  };

  const handleScheduleComplaint = async () => {
    if (!activeComplaint) return;
    try {
      await onUpdateRepairIssue(activeComplaint.id, {
        status: 'Scheduled',
        technician: selectedTech || 'Unassigned',
        visitWindow: 'Scheduled by tutor',
      });
      onToast(`${activeComplaint.id} marked Scheduled.`);
    } catch {
      onToast('Could not update complaint status. Please try again.', 'error');
    }
  };

  const handleMarkAwaitingOtp = async () => {
    if (!activeComplaint) return;
    try {
      await onUpdateRepairIssue(activeComplaint.id, {
        status: 'Awaiting OTP',
        technician: activeComplaint.technician ?? 'Unassigned',
        visitWindow: activeComplaint.visitWindow ?? 'Today',
      });
      onToast(`${activeComplaint.id} marked Awaiting OTP.`);
    } catch {
      onToast('Could not update complaint status. Please try again.', 'error');
    }
  };

  const requestDeleteCircular = (circular: Circular) => {
    setPendingDelete({
      kind: 'circular',
      id: circular.id,
      title: circular.title,
      description: `Delete the notice "${circular.title}"? It will be removed from student home screens immediately.`,
    });
  };

  const handleSaveStudentBio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStudent || savingBio) return;
    setSavingBio(true);
    try {
      await onUpdateEnrolledStudent(activeStudent.id, {
        name: stuName.trim() || activeStudent.name,
        registerNo: stuRegNo.trim() || activeStudent.registerNo,
        deptAndSec: stuDeptSec.trim() || activeStudent.deptAndSec,
        age: Number(stuAge) || activeStudent.age,
        bloodGroup: stuBlood,
        block: stuBlock,
        room: stuRoom.trim() || activeStudent.room,
        address: stuAddress.trim() || activeStudent.address,
        phone: stuPhone.trim(),
        parentName: stuParentName.trim() || activeStudent.parentName,
        parentPhone: stuParentPhone.trim() || activeStudent.parentPhone,
      });
      onToast(`Updated bio for ${stuName.trim() || activeStudent.name}.`);
      setDetailKind(null);
    } catch (err) {
      const msg =
        err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : 'Could not update student bio. Please try again.';
      onToast(msg, 'error');
    } finally {
      setSavingBio(false);
    }
  };

  const handleExecuteDelete = async () => {
    if (!pendingDelete) return;
    setDeletingItem(true);
    try {
      if (pendingDelete.kind === 'student') {
        await onDeleteEnrolledStudent(pendingDelete.id);
        if (selectedStudentId === pendingDelete.id) {
          setSelectedStudentId('');
          setDetailKind(null);
        }
        onToast(`Deleted ${pendingDelete.title} and revoked portal access.`);
      } else if (pendingDelete.kind === 'leave') {
        await onDeleteLeaveRequest(pendingDelete.id);
        if (selectedLeaveId === pendingDelete.id) {
          setSelectedLeaveId('');
          setDetailKind(null);
        }
        onToast(`Deleted leave request ${pendingDelete.id}.`);
      } else if (pendingDelete.kind === 'complaint') {
        await onDeleteRepairIssue(pendingDelete.id);
        if (selectedComplaintId === pendingDelete.id) {
          setSelectedComplaintId('');
          setDetailKind(null);
        }
        onToast(`Deleted issue ${pendingDelete.id}.`);
      } else {
        await onDeleteCircular(pendingDelete.id);
        onToast(`Deleted circular "${pendingDelete.title}".`);
      }
      setPendingDelete(null);
    } catch {
      onToast('Could not delete item. Please try again.', 'error');
    } finally {
      setDeletingItem(false);
    }
  };

  const approveButtonLabel =
    activeLeave?.stage === 'Submitted'
      ? 'Send to parent'
      : activeLeave?.stage === 'Parent approval'
        ? 'Parent approved'
        : activeLeave?.stage === 'Tutor review'
          ? 'Approve'
          : 'Final approve';

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#F8FAFC] dark:bg-[#090D16] lg:flex-row">
      <MobileTopHeader
        onOpenProfile={onOpenProfile}
        onSignOut={onSignOut}
      />

      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 lg:sticky lg:top-0 lg:h-screen">
        <div className="flex h-[72px] shrink-0 items-center border-b border-slate-200/80 dark:border-slate-800 px-5">
          <UniTelLogo size="md" showText />
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
          <p className="mb-2 px-2.5 text-[11px] font-semibold tracking-[0.08em] text-slate-400 dark:text-slate-500">
            WORKSPACE
          </p>
          <nav
            aria-label="Resident tutor workspace"
            className="flex flex-col gap-1"
          >
            {TUTOR_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setDetailKind(null);
                  }}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#EEF2FF] dark:bg-indigo-500/15 font-semibold text-[#3730A3] dark:text-indigo-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-[#0F172A] dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.9} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 p-4 space-y-3">
          <ThemeToggle variant="segmented" />
          <button
            type="button"
            onClick={onOpenProfile}
            className="w-full rounded-xl p-2 -mx-2 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer"
          >
            <p className="truncate text-[13px] font-semibold text-[#0F172A] dark:text-slate-100">
              {profile.name}
            </p>
            <p className="mt-0.5 text-[11.5px] text-slate-500 dark:text-slate-400">
              Resident Tutor
            </p>
            <p className="mt-0.5 truncate text-[11px] text-slate-400 dark:text-slate-500">
              {profile.email}
            </p>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2 text-[12.5px] font-semibold text-slate-700 dark:text-slate-200 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/70 hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3.5 sm:px-7 lg:h-[72px] lg:flex-nowrap lg:py-0">
          <div>
            <h1 className="text-[19px] sm:text-[22px] font-bold tracking-[-0.02em] text-[#0F172A] dark:text-slate-100">
              Resident tutor
            </h1>
            <p className="text-[12px] font-medium text-slate-500 dark:text-slate-400 lg:hidden">
              {profile.name}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowEnrollModal(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-[#3730A3]/25 dark:border-indigo-500/40 bg-[#EEF2FF] dark:bg-indigo-500/15 px-3 sm:px-3.5 py-2 text-[12.5px] font-semibold text-[#3730A3] dark:text-indigo-300 transition-colors hover:bg-indigo-100 dark:hover:bg-indigo-500/25 cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" strokeWidth={2.2} />
              <span>Add student</span>
            </button>
            <button
              type="button"
              onClick={() => setShowNoticeModal(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-[#0F172A] dark:bg-indigo-600 px-3 sm:px-3.5 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-indigo-500 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.4} />
              <span>Issue circular</span>
            </button>
          </div>
        </div>

        {/* Summary KPI strip */}
        <div className="grid grid-cols-2 gap-3 px-4 pt-5 sm:grid-cols-4 sm:px-7">
          {[
            { label: 'Enrolled students', value: enrolledStudents.length },
            { label: 'Pending leaves', value: pendingLeaveCount },
            { label: 'Open complaints', value: openComplaintCount },
            { label: 'Active outages', value: activeOutages.length },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none"
            >
              <p className="text-[12px] font-medium text-slate-500 dark:text-slate-400">
                {stat.label}
              </p>
              <p className="mt-1 text-[22px] font-bold tracking-[-0.02em] text-[#0F172A] dark:text-slate-100 tabular-nums">
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        <main className="flex-1 p-4 pb-24 sm:p-7 lg:pb-7">
          <div className="min-w-0 space-y-6">
            {section === 'leave' && (
              <section className="overflow-hidden rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
                <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-5">
                  <h2 className="text-[17px] font-bold tracking-[-0.01em] text-[#0F172A] dark:text-slate-100">
                    Leave requests
                  </h2>
                  <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                    <label className="relative block w-full sm:w-44">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 py-2 pl-8 pr-2.5 text-[12.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                      />
                    </label>
                    <div className="relative w-full sm:w-auto">
                      <select
                        aria-label="Filter leave requests by status"
                        value={statusFilter}
                        onChange={(e) =>
                          setStatusFilter(
                            e.target.value as (typeof LEAVE_FILTER_OPTIONS)[number],
                          )
                        }
                        className="w-full appearance-none rounded-xl border border-indigo-200 dark:border-indigo-500/40 bg-white dark:bg-slate-900 py-2 pl-3 pr-8 text-[12.5px] font-semibold text-[#3730A3] dark:text-indigo-300 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 cursor-pointer sm:w-auto"
                      >
                        {LEAVE_FILTER_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            Status: {opt}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#3730A3] dark:text-indigo-300" />
                    </div>
                  </div>
                </div>

                {/* Mobile card list (zero horizontal scroll) */}
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800 md:hidden">
                  {filteredLeaves.length === 0 ? (
                    <p className="px-4 py-8 text-center text-[13px] text-slate-500 dark:text-slate-400">
                      No leave requests yet.
                    </p>
                  ) : (
                    filteredLeaves.map((req) => {
                      const selected = activeLeave?.id === req.id && detailKind === 'leave';
                      return (
                        <div
                          key={req.id}
                          onClick={() => {
                            setSelectedLeaveId(req.id);
                            setDetailKind('leave');
                          }}
                          className={`flex items-start justify-between gap-3 px-4 py-3.5 cursor-pointer transition-colors ${
                            selected
                              ? 'bg-[#EEF2FF]/75 dark:bg-indigo-500/15'
                              : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-[14px] font-semibold text-[#0F172A] dark:text-slate-100">
                                {req.studentName}
                              </p>
                              <StatusPill status={req.stage} />
                            </div>
                            <p className="text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
                              {req.id} · {req.studentId}
                            </p>
                            <p className="text-[12.5px] text-slate-600 dark:text-slate-300 tabular-nums">
                              {formatDateRange(req.fromDate, req.returnDate)} · {req.destination}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Delete leave ${req.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setPendingDelete({
                                kind: 'leave',
                                id: req.id,
                                title: `Leave request ${req.id}`,
                                description: `Permanently delete ${req.studentName}'s leave request (${formatDateRange(req.fromDate, req.returnDate)})?`,
                              });
                            }}
                            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 dark:text-slate-500 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Desktop table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full min-w-[540px] border-collapse text-left">
                    <thead>
                      <tr className="border-y border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                        <th className="px-5 py-2.5">Request</th>
                        <th className="px-4 py-2.5">Student</th>
                        <th className="px-4 py-2.5">Leave dates</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-5 py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13.5px]">
                      {filteredLeaves.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-5 py-8 text-center text-[13px] text-slate-500 dark:text-slate-400"
                          >
                            No leave requests yet.
                          </td>
                        </tr>
                      ) : (
                        filteredLeaves.map((req) => {
                          const selected = activeLeave?.id === req.id;
                          return (
                            <tr
                              key={req.id}
                              onClick={() => {
                                setSelectedLeaveId(req.id);
                                setDetailKind('leave');
                              }}
                              className={`cursor-pointer transition-colors ${
                                selected && detailKind === 'leave'
                                  ? 'bg-[#EEF2FF]/75 dark:bg-indigo-500/15'
                                  : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/50'
                              }`}
                            >
                              <td className="px-5 py-3.5 font-semibold text-[#0F172A] dark:text-slate-100 tabular-nums">
                                {req.id}
                              </td>
                              <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                                {req.studentName}{' '}
                                <span className="text-slate-400 dark:text-slate-500">
                                  ({req.studentId})
                                </span>
                              </td>
                              <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300 tabular-nums">
                                {formatDateRange(req.fromDate, req.returnDate)}
                              </td>
                              <td className="px-4 py-3.5">
                                <StatusPill status={req.stage} />
                              </td>
                              <td
                                className="px-5 py-3.5 text-right whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  aria-label={`Delete leave ${req.id}`}
                                  onClick={() =>
                                    setPendingDelete({
                                      kind: 'leave',
                                      id: req.id,
                                      title: `Leave request ${req.id}`,
                                      description: `Permanently delete ${req.studentName}'s leave request (${formatDateRange(req.fromDate, req.returnDate)})?`,
                                    })
                                  }
                                  className="rounded-lg p-1.5 text-slate-400 dark:text-slate-500 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {(section === 'leave' || section === 'complaints') && (
              <section className="overflow-hidden rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
                <div className="flex items-center justify-between gap-3 px-5 py-4">
                  <h2 className="text-[17px] font-bold tracking-[-0.01em] text-[#0F172A] dark:text-slate-100">
                    Open complaints
                  </h2>
                  <span className="text-[12px] font-medium text-slate-400 dark:text-slate-500 tabular-nums">
                    {visibleComplaints.length} shown
                  </span>
                </div>

                {/* Mobile card list (zero horizontal scroll) */}
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800 md:hidden">
                  {visibleComplaints.length === 0 ? (
                    <p className="px-4 py-8 text-center text-[13px] text-slate-500 dark:text-slate-400">
                      No open complaints right now.
                    </p>
                  ) : (
                    visibleComplaints.map((issue) => {
                      const selected =
                        section === 'complaints' &&
                        activeComplaint?.id === issue.id &&
                        detailKind === 'complaint';
                      return (
                        <div
                          key={issue.id}
                          onClick={() => {
                            setSelectedComplaintId(issue.id);
                            setDetailKind('complaint');
                          }}
                          className={`flex items-start justify-between gap-3 px-4 py-3.5 cursor-pointer transition-colors ${
                            selected
                              ? 'bg-[#EEF2FF]/75 dark:bg-indigo-500/15'
                              : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-[14px] font-semibold text-[#0F172A] dark:text-slate-100">
                                {issue.title}
                              </p>
                              <StatusPill status={issue.status} />
                            </div>
                            <p className="text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
                              {issue.id} · {issue.location}
                            </p>
                            <p className="text-[12px] text-slate-600 dark:text-slate-300 tabular-nums">
                              {issue.visitWindow
                                ? issue.visitWindow
                                : issue.isShared
                                  ? `${issue.upvotes} upvote${issue.upvotes === 1 ? '' : 's'}`
                                  : issue.nextStep}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Delete issue ${issue.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setPendingDelete({
                                kind: 'complaint',
                                id: issue.id,
                                title: `Issue ${issue.id}`,
                                description: `Permanently delete "${issue.title}" (${issue.location})?`,
                              });
                            }}
                            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 dark:text-slate-500 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Desktop table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full min-w-[540px] border-collapse text-left">
                    <thead>
                      <tr className="border-y border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                        <th className="px-5 py-2.5">Issue</th>
                        <th className="px-4 py-2.5">Location</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5">Follow-up</th>
                        <th className="px-5 py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13.5px]">
                      {visibleComplaints.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-5 py-8 text-center text-[13px] text-slate-500 dark:text-slate-400"
                          >
                            No open complaints right now.
                          </td>
                        </tr>
                      ) : (
                        visibleComplaints.map((issue) => {
                          const selected =
                            section === 'complaints' &&
                            activeComplaint?.id === issue.id;
                          return (
                            <tr
                              key={issue.id}
                              onClick={() => {
                                setSelectedComplaintId(issue.id);
                                setDetailKind('complaint');
                              }}
                              className={`cursor-pointer transition-colors ${
                                selected && detailKind === 'complaint'
                                  ? 'bg-[#EEF2FF]/75 dark:bg-indigo-500/15'
                                  : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/50'
                              }`}
                            >
                              <td className="px-5 py-3.5 font-semibold text-[#0F172A] dark:text-slate-100">
                                {issue.id} • {issue.title}
                              </td>
                              <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                                {issue.location}
                              </td>
                              <td className="px-4 py-3.5">
                                <StatusPill status={issue.status} />
                              </td>
                              <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300 tabular-nums">
                                {issue.visitWindow
                                  ? issue.visitWindow
                                  : issue.isShared
                                    ? `${issue.upvotes} upvote${issue.upvotes === 1 ? '' : 's'}`
                                    : issue.nextStep}
                              </td>
                              <td
                                className="px-5 py-3.5 text-right whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  aria-label={`Delete issue ${issue.id}`}
                                  onClick={() =>
                                    setPendingDelete({
                                      kind: 'complaint',
                                      id: issue.id,
                                      title: `Issue ${issue.id}`,
                                      description: `Permanently delete "${issue.title}" (${issue.location})?`,
                                    })
                                  }
                                  className="rounded-lg p-1.5 text-slate-400 dark:text-slate-500 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {section === 'students' && (
              <div className="space-y-6">
                {studentRequests.length > 0 && (
                  <div className="rounded-[16px] border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/25 p-5">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h3 className="text-[15px] font-bold text-[#0F172A] dark:text-slate-100 flex items-center gap-2">
                        <span>Pending Student Access Requests</span>
                        <span className="rounded-full bg-amber-200 dark:bg-amber-900 px-2 py-0.5 text-[11px] font-bold text-amber-900 dark:text-amber-200">
                          {studentRequests.length}
                        </span>
                      </h3>
                    </div>
                    <div className="space-y-3">
                      {studentRequests.map((req) => (
                        <div key={req.id} className="rounded-xl border border-amber-200/80 dark:border-amber-900/40 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <p className="font-bold text-[14px] text-[#0F172A] dark:text-slate-100">
                                {req.name} ({req.registerNo})
                              </p>
                              <span className="rounded-md bg-indigo-50 dark:bg-indigo-950 px-2 py-0.5 text-[11.5px] font-semibold text-[#3730A3] dark:text-indigo-300">
                                Block {req.block}-{req.room}
                              </span>
                            </div>
                            <p className="text-[12.5px] text-slate-600 dark:text-slate-300">
                              {req.deptAndSec} · Age {req.age} · Blood: <span className="font-semibold text-[#BE123C]">{req.bloodGroup}</span> · Phone: {req.phone}
                            </p>
                            <p className="text-[12px] text-slate-500 dark:text-slate-400">
                              Parent: {req.parentName} ({req.parentPhone}) · Requested on {req.requestedOn}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await onApproveStudentRequest(req.id);
                                  onToast(`Accepted and enrolled ${req.name}.`);
                                } catch {
                                  onToast('Could not accept student request.', 'error');
                                }
                              }}
                              className="rounded-xl bg-[#0F172A] dark:bg-indigo-600 px-3.5 py-2 text-[12.5px] font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500 cursor-pointer"
                            >
                              Accept &amp; Enroll
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await onDeclineStudentRequest(req.id);
                                  onToast(`Declined request for ${req.name}.`);
                                } catch {
                                  onToast('Could not decline request.', 'error');
                                }
                              }}
                              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-[12.5px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <section className="overflow-hidden rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
                <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-5">
                  <div>
                    <h2 className="text-[17px] font-bold tracking-[-0.01em] text-[#0F172A] dark:text-slate-100">
                      Enrolled students
                    </h2>
                    <p className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400">
                      Only students enrolled here can sign in through the Student portal.
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                    <label className="relative block w-full sm:w-48">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                      <input
                        type="text"
                        value={studentSearch}
                        onChange={(e) => setStudentSearch(e.target.value)}
                        placeholder="Search students..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 py-2 pl-8 pr-2.5 text-[12.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                      />
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          downloadCsv(
                            'unitel-students-roster.csv',
                            [
                              'Name',
                              'Register No',
                              'Email',
                              'Dept & Sec',
                              'Age',
                              'Blood Group',
                              'Block',
                              'Room',
                              'Phone',
                              'Parent Name',
                              'Parent Phone',
                              'Address',
                              'Enrolled By',
                              'Enrolled On',
                            ],
                            filteredStudents.map((s) => [
                              s.name,
                              s.registerNo,
                              s.email,
                              s.deptAndSec,
                              s.age,
                              s.bloodGroup,
                              s.block,
                              s.room,
                              s.phone,
                              s.parentName,
                              s.parentPhone,
                              s.address,
                              s.enrolledByName,
                              s.enrolledOn,
                            ]),
                          );
                          onToast('Student roster exported as CSV.');
                        }}
                        className="inline-flex min-h-[38px] flex-1 sm:flex-initial items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-[12px] font-semibold text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700/70 whitespace-nowrap cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>CSV</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowEnrollModal(true)}
                        className="inline-flex min-h-[38px] flex-1 sm:flex-initial items-center justify-center gap-1 rounded-xl bg-[#0F172A] dark:bg-indigo-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500 whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Enroll</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Mobile card list (zero horizontal scroll) */}
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800 md:hidden">
                  {filteredStudents.length === 0 ? (
                    <p className="px-4 py-10 text-center text-[13px] text-slate-500 dark:text-slate-400">
                      No students enrolled yet. Tap <strong>Add student</strong> to enroll a resident.
                    </p>
                  ) : (
                    filteredStudents.map((stu) => {
                      const selected =
                        detailKind === 'student' && activeStudent?.id === stu.id;
                      const signedIn = signedInEmails.has(stu.email.toLowerCase());
                      return (
                        <div
                          key={stu.id}
                          onClick={() => {
                            setSelectedStudentId(stu.id);
                            setDetailKind('student');
                          }}
                          className={`flex items-start justify-between gap-3 px-4 py-3.5 cursor-pointer transition-colors ${
                            selected
                              ? 'bg-[#EEF2FF]/75 dark:bg-indigo-500/15'
                              : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-[14px] font-semibold text-[#0F172A] dark:text-slate-100">
                                {stu.name}
                              </p>
                              <StatusPill
                                status={signedIn ? 'Approved' : 'Upcoming'}
                                label={signedIn ? 'Active' : 'Enrolled'}
                              />
                            </div>
                            <p className="truncate text-[12px] text-slate-500 dark:text-slate-400">
                              {stu.email}
                            </p>
                            <p className="text-[12px] text-slate-600 dark:text-slate-300 tabular-nums">
                              {stu.registerNo} · {stu.deptAndSec} · {stu.block}/{stu.room} ·{' '}
                              <span className="font-semibold text-[#BE123C] dark:text-rose-400">
                                {stu.bloodGroup}
                              </span>
                            </p>
                          </div>
                          <div
                            className="flex shrink-0 items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedStudentId(stu.id);
                                setDetailKind('student');
                              }}
                              className="inline-flex min-h-[38px] items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-[12px] font-semibold text-[#3730A3] dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/20 cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${stu.name}`}
                              onClick={() =>
                                setPendingDelete({
                                  kind: 'student',
                                  id: stu.id,
                                  title: stu.name,
                                  description: `Delete ${stu.name} (${stu.registerNo}) from the roster? Their student portal login will be revoked immediately until re-enrolled.`,
                                })
                              }
                              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 dark:text-slate-500 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Desktop table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full min-w-[600px] border-collapse text-left">
                    <thead>
                      <tr className="border-y border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                        <th className="px-5 py-2.5">Student</th>
                        <th className="px-4 py-2.5">Register No.</th>
                        <th className="px-4 py-2.5">Dept &amp; Sec</th>
                        <th className="px-4 py-2.5">Block / Room</th>
                        <th className="px-4 py-2.5">Blood</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-5 py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13px]">
                      {filteredStudents.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="px-5 py-10 text-center text-[13px] text-slate-500 dark:text-slate-400"
                          >
                            No students enrolled yet. Click <strong>Add student</strong> to enroll a resident.
                          </td>
                        </tr>
                      ) : (
                        filteredStudents.map((stu) => {
                          const selected =
                            detailKind === 'student' && activeStudent?.id === stu.id;
                          const signedIn = signedInEmails.has(stu.email.toLowerCase());
                          return (
                            <tr
                              key={stu.id}
                              onClick={() => {
                                setSelectedStudentId(stu.id);
                                setDetailKind('student');
                              }}
                              className={`cursor-pointer transition-colors ${
                                selected
                                  ? 'bg-[#EEF2FF]/75 dark:bg-indigo-500/15'
                                  : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/50'
                              }`}
                            >
                              <td className="px-5 py-3">
                                <p className="font-semibold text-[#0F172A] dark:text-slate-100">
                                  {stu.name}
                                </p>
                                <p className="text-[11.5px] text-slate-400 dark:text-slate-500">
                                  {stu.email}
                                </p>
                              </td>
                              <td className="px-4 py-3 font-medium text-slate-700 dark:text-slate-200 tabular-nums">
                                {stu.registerNo}
                              </td>
                              <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                                {stu.deptAndSec}
                              </td>
                              <td className="px-4 py-3 text-slate-600 dark:text-slate-300 tabular-nums">
                                {stu.block} / {stu.room}
                              </td>
                              <td className="px-4 py-3 font-semibold text-[#BE123C] dark:text-rose-400">
                                {stu.bloodGroup}
                              </td>
                              <td className="px-4 py-3">
                                <StatusPill
                                  status={signedIn ? 'Approved' : 'Upcoming'}
                                  label={signedIn ? 'Active' : 'Enrolled'}
                                />
                              </td>
                              <td
                                className="px-5 py-3 text-right whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedStudentId(stu.id);
                                      setDetailKind('student');
                                    }}
                                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-[12px] font-semibold text-[#3730A3] dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/20 cursor-pointer"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Delete ${stu.name}`}
                                    onClick={() =>
                                      setPendingDelete({
                                        kind: 'student',
                                        id: stu.id,
                                        title: stu.name,
                                        description: `Delete ${stu.name} (${stu.registerNo}) from the roster? Their student portal login will be revoked immediately until re-enrolled.`,
                                      })
                                    }
                                    className="rounded-lg p-1.5 text-slate-400 dark:text-slate-500 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
                </div>
              )}

            {section === 'circulars' && (
              <section className="overflow-hidden rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
                <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
                  <div>
                    <h2 className="text-[17px] font-bold tracking-[-0.01em] text-[#0F172A] dark:text-slate-100">
                      Circulars, alerts &amp; outages
                    </h2>
                    <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-slate-400">
                      Notices issued here appear live on every student&apos;s home screen.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNoticeModal(true)}
                    className="text-[13px] font-semibold text-[#3730A3] dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    + New notice
                  </button>
                </div>

                {circulars.length === 0 ? (
                  <p className="border-t border-slate-100 dark:border-slate-800 px-5 py-8 text-center text-[13px] text-slate-500 dark:text-slate-400">
                    No circulars published yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                    {circulars.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-start justify-between gap-4 px-5 py-4"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-[14px] font-semibold text-[#0F172A] dark:text-slate-100">
                              {c.title}
                            </p>
                            <StatusPill status={c.tag} />
                          </div>
                          <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
                            {c.subtitle} • {c.authorName} • {formatShortDate(c.date)}
                          </p>
                          <p className="text-[12.5px] leading-relaxed text-slate-600 dark:text-slate-300">
                            {c.body}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label={`Delete ${c.title}`}
                          onClick={() => requestDeleteCircular(c)}
                          className="shrink-0 rounded-lg p-2 text-slate-400 dark:text-slate-500 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
            {section === 'circulars' && activeOutages.length > 0 && (
              <section className="rounded-[16px] border border-rose-200/80 dark:border-rose-900/60 bg-[#FFF1F2]/70 dark:bg-rose-950/35 p-4">
                <div className="mb-2.5 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-[#BE123C] dark:text-rose-400" />
                  <h3 className="text-[13.5px] font-bold text-[#9F1239] dark:text-rose-300">
                    Active outages ({activeOutages.length})
                  </h3>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {activeOutages.map((o) => (
                    <div
                      key={o.id}
                      className="rounded-xl border border-rose-100 dark:border-rose-800/60 bg-white/90 dark:bg-slate-900/90 px-3 py-2"
                    >
                      <p className="text-[13px] font-semibold text-[#0F172A] dark:text-slate-100">
                        {o.title}
                      </p>
                      <p className="mt-0.5 text-[11.5px] font-medium text-[#BE123C] dark:text-rose-400">
                        {o.outageWindow || o.subtitle}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </main>
      </div>

      {/* Student Bio & Delete Pop-up */}
      <DetailModal
        open={detailKind === 'student' && Boolean(activeStudent)}
        onClose={() => setDetailKind(null)}
        title={activeStudent?.name}
        subtitle={activeStudent?.email}
        maxWidthClass="max-w-[520px]"
      >
        {activeStudent && (
          <form onSubmit={handleSaveStudentBio} className="space-y-3">

            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
                Name
              </span>
              <input
                type="text"
                value={stuName}
                onChange={(e) => setStuName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
              />
            </label>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
                  Register No.
                </span>
                <input
                  type="text"
                  value={stuRegNo}
                  onChange={(e) => setStuRegNo(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 uppercase outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
                  Dept &amp; Sec
                </span>
                <input
                  type="text"
                  value={stuDeptSec}
                  onChange={(e) => setStuDeptSec(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <label className="block space-y-1">
                <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
                  Age
                </span>
                <input
                  type="number"
                  min={10}
                  max={99}
                  value={stuAge}
                  onChange={(e) => setStuAge(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
                  Blood
                </span>
                <select
                  value={stuBlood}
                  onChange={(e) => setStuBlood(e.target.value)}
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
                <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
                  Block
                </span>
                <select
                  value={stuBlock}
                  onChange={(e) => setStuBlock(e.target.value as BlockName)}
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
                <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
                  Room
                </span>
                <input
                  type="text"
                  value={stuRoom}
                  onChange={(e) => setStuRoom(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
                Address
              </span>
              <input
                type="text"
                value={stuAddress}
                onChange={(e) => setStuAddress(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
                Student phone
              </span>
              <input
                type="tel"
                value={stuPhone}
                onChange={(e) => setStuPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
              />
            </label>

            <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-indigo-100/70 dark:border-indigo-500/20 bg-indigo-50/50 dark:bg-indigo-950/35 p-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-200">
                  Parent name
                </span>
                <input
                  type="text"
                  value={stuParentName}
                  onChange={(e) => setStuParentName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[12.5px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-200">
                  Parent SMS / WhatsApp
                </span>
                <input
                  type="tel"
                  value={stuParentPhone}
                  onChange={(e) => setStuParentPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[12.5px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
                />
              </label>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 dark:border-slate-800 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() =>
                  setPendingDelete({
                    kind: 'student',
                    id: activeStudent.id,
                    title: activeStudent.name,
                    description: `Delete ${activeStudent.name} (${activeStudent.registerNo}) from the roster? Their student portal login will be revoked immediately until re-enrolled.`,
                  })
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/40 px-4 py-2 text-[13px] font-semibold text-[#BE123C] dark:text-rose-400 hover:bg-rose-100/70 dark:hover:bg-rose-950/70 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                Delete student
              </button>
              <button
                type="submit"
                disabled={savingBio}
                className="rounded-xl bg-[#0F172A] dark:bg-indigo-600 px-5 py-2.5 text-[13px] font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {savingBio ? 'Saving...' : 'Save student bio'}
              </button>
            </div>
          </form>
        )}
      </DetailModal>

      {/* Leave Request Review Pop-up */}
      <DetailModal
        open={detailKind === 'leave' && Boolean(activeLeave)}
        onClose={() => setDetailKind(null)}
        title={activeLeave ? `Request ${activeLeave.id}` : undefined}
        headerRight={activeLeave ? <StatusPill status={activeLeave.stage} /> : undefined}
      >
        {activeLeave && (
          <div>
            <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-[13.5px]">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Student ID</dt>
                <dd className="font-semibold text-[#0F172A] dark:text-slate-100 tabular-nums">
                  {activeLeave.studentId}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Resident</dt>
                <dd className="text-right font-semibold text-[#0F172A] dark:text-slate-100">
                  {activeLeave.studentName} ({activeLeave.studentRoom})
                </dd>
              </div>
              {(activeParentName || activeParentPhone) && (
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">Parent</dt>
                  <dd className="text-right font-semibold text-[#0F172A] dark:text-slate-100">
                    {activeParentName && <span>{activeParentName}</span>}
                    {activeParentPhone && (
                      <span className="block text-[12px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                        {activeParentPhone}
                      </span>
                    )}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Parent consent</dt>
                <dd className="text-right text-[12.5px] font-semibold">
                  {activeLeave.parentApproved ||
                  activeLeave.stage === 'Tutor review' ||
                  activeLeave.stage === 'Warden' ||
                  activeLeave.stage === 'Approved' ? (
                    <span className="text-[#065F46] dark:text-emerald-400">Confirmed</span>
                  ) : activeLeave.parentNotifiedAt ? (
                    <span className="text-[#9A3412] dark:text-amber-300">
                      Awaiting reply
                    </span>
                  ) : (
                    <span className="text-slate-500 dark:text-slate-400">Pending</span>
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Leave dates</dt>
                <dd className="font-semibold text-[#0F172A] dark:text-slate-100 tabular-nums">
                  {formatDateRange(activeLeave.fromDate, activeLeave.returnDate)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Destination</dt>
                <dd className="text-right font-semibold text-[#0F172A] dark:text-slate-100">
                  {activeLeave.destination}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Reason</dt>
                <dd className="text-right font-semibold text-[#0F172A] dark:text-slate-100">
                  {activeLeave.reason}
                </dd>
              </div>
            </dl>

            {activeParentPhone && (
              <div className="my-3 rounded-[14px] border border-orange-200/80 dark:border-orange-800/50 bg-orange-50/55 dark:bg-orange-950/30 p-3">
                <p className="text-[11.5px] font-semibold text-[#0F172A] dark:text-orange-100">
                  Notify parent via SMS / WhatsApp
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <a
                    href={getWhatsAppUrl(activeParentPhone, activeParentMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      void onMarkParentNotified(activeLeave.id);
                      onToast('Opening WhatsApp message for parent.');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] dark:bg-emerald-600 px-2.5 py-2 text-[11.5px] font-semibold text-white hover:bg-[#15803D] dark:hover:bg-emerald-500"
                  >
                    <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>WhatsApp</span>
                  </a>
                  <a
                    href={getSmsUrl(activeParentPhone, activeParentMessage)}
                    onClick={() => {
                      void onMarkParentNotified(activeLeave.id);
                      onToast('Opening SMS message for parent.');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] dark:bg-indigo-600 px-2.5 py-2 text-[11.5px] font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500"
                  >
                    <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                    <span>SMS</span>
                  </a>
                </div>
              </div>
            )}

            <label className="mt-2 block space-y-1.5">
              <span className="text-[12px] font-semibold text-slate-600 dark:text-slate-300">
                Tutor note (optional)
              </span>
              <input
                type="text"
                maxLength={280}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Add endorsement or remark..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[12.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
              />
            </label>

            {activeLeave.stage === 'Approved' || activeLeave.stage === 'Declined' ? (
              <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 dark:border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={handleReopen}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2.5 text-[13px] font-semibold text-[#0F172A] dark:text-slate-100 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
                >
                  Reopen for review
                </button>
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-slate-100 dark:border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={handleDecline}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2.5 text-[13.5px] font-semibold text-[#0F172A] dark:text-slate-100 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
                >
                  Decline
                </button>
                <button
                  type="button"
                  onClick={handleApprove}
                  className="rounded-xl bg-[#0F172A] dark:bg-indigo-600 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-indigo-500 cursor-pointer"
                >
                  {approveButtonLabel}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() =>
                setPendingDelete({
                  kind: 'leave',
                  id: activeLeave.id,
                  title: `Leave request ${activeLeave.id}`,
                  description: `Permanently delete ${activeLeave.studentName}'s leave request (${formatDateRange(activeLeave.fromDate, activeLeave.returnDate)})?`,
                })
              }
              className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/35 py-2 text-[12.5px] font-semibold text-[#BE123C] dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete leave request
            </button>
          </div>
        )}
      </DetailModal>

      {/* Complaint Issue Pop-up */}
      <DetailModal
        open={detailKind === 'complaint' && Boolean(activeComplaint)}
        onClose={() => setDetailKind(null)}
        title={activeComplaint ? `Issue ${activeComplaint.id}` : undefined}
        headerRight={
          activeComplaint ? <StatusPill status={activeComplaint.status} /> : undefined
        }
      >
        {activeComplaint && (
          <div>
            <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-[13.5px]">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Fault</dt>
                <dd className="font-semibold text-[#0F172A] dark:text-slate-100">
                  {activeComplaint.title}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Location</dt>
                <dd className="font-semibold text-[#0F172A] dark:text-slate-100">
                  {activeComplaint.location}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Reported by</dt>
                <dd className="font-semibold text-[#0F172A] dark:text-slate-100">
                  {activeComplaint.reportedByName}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Technician</dt>
                <dd className="font-semibold text-[#0F172A] dark:text-slate-100">
                  {activeComplaint.technician ?? 'Unassigned'}
                </dd>
              </div>
            </dl>

            <p className="mt-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3 text-[12.5px] leading-relaxed text-slate-600 dark:text-slate-300">
              {activeComplaint.description}
            </p>

            {activeComplaint.status === 'Open' && (
              <div className="mt-4 space-y-2.5">
                <label className="block space-y-1">
                  <span className="text-[12px] font-semibold text-slate-600 dark:text-slate-300">
                    Assign technician
                  </span>
                  <select
                    value={selectedTech}
                    onChange={(e) => setSelectedTech(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                  >
                    <option value="Unassigned">Unassigned</option>
                    {technicians.map((t) => {
                      const label = `${t.name} (${t.specialty})`;
                      return (
                        <option key={t.id} value={label}>
                          {label}
                        </option>
                      );
                    })}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={handleScheduleComplaint}
                  className="w-full rounded-xl bg-[#0F172A] dark:bg-indigo-600 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-indigo-500 cursor-pointer"
                >
                  Mark Scheduled
                </button>
              </div>
            )}

            {activeComplaint.status === 'Scheduled' && (
              <button
                type="button"
                onClick={handleMarkAwaitingOtp}
                className="mt-4 w-full rounded-xl bg-[#0F172A] dark:bg-indigo-600 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-indigo-500 cursor-pointer"
              >
                Mark Awaiting OTP
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                setPendingDelete({
                  kind: 'complaint',
                  id: activeComplaint.id,
                  title: `Issue ${activeComplaint.id}`,
                  description: `Permanently delete "${activeComplaint.title}" (${activeComplaint.location})?`,
                })
              }
              className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/35 py-2 text-[12.5px] font-semibold text-[#BE123C] dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete complaint
            </button>
          </div>
        )}
      </DetailModal>

      <ConfirmDeleteModal
        open={Boolean(pendingDelete)}
        title={pendingDelete ? `Delete ${pendingDelete.title}?` : 'Confirm delete'}
        description={pendingDelete?.description ?? ''}
        loading={deletingItem}
        onCancel={() => {
          if (!deletingItem) setPendingDelete(null);
        }}
        onConfirm={handleExecuteDelete}
      />

      <PostCircularModal
        open={showNoticeModal}
        issuerLabel={profile.name}
        onClose={() => setShowNoticeModal(false)}
        onPublish={onAddCircular}
        onPublished={(created) => {
          onToast(
            created.isOutage
              ? `Outage alert "${created.title}" published.`
              : `Circular "${created.title}" published.`,
          );
        }}
      />
      <EnrollStudentModal
        open={showEnrollModal}
        onClose={() => setShowEnrollModal(false)}
        onEnroll={onEnrollStudent}
        onEnrolled={(stu) => {
          setSelectedStudentId(stu.id);
          setSection('students');
          onToast(`Enrolled ${stu.name} (${stu.registerNo}).`);
        }}
      />

      <MobileBottomNav
        ariaLabel="Resident tutor navigation"
        items={TUTOR_NAV_ITEMS}
        activeId={section}
        onSelect={(next) => {
          setSection(next);
          setDetailKind(null);
        }}
      />
    </div>
  );
}
