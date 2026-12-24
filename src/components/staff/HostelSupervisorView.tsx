import { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  FileText,
  Info,
  LogOut,
  Megaphone,
  Plus,
  Search,
  Trash2,
  Users,
  Utensils,
  Wrench,
} from 'lucide-react';
import type { StaffInviteDraft } from '../../hooks/useUniTelFirestore';
import { DAYS_OF_WEEK, formatDateRange, formatShortDate } from '../../lib/dates';
import {
  ALLOWED_EMAIL_DOMAIN,
  isAdminEmail,
  isAllowedEmail,
} from '../../lib/firebase';
import {
  BLOCK_OPTIONS,
  BLOOD_GROUP_OPTIONS,
  type BlockName,
  type Circular,
  type DayMessMenu,
  type LeaveRequest,
  type RepairIssue,
  type RepairStatus,
  type Role,
  type StaffInvite,
  type SupervisorSection,
  type Technician,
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

interface HostelSupervisorViewProps {
  profile: UserProfile;
  users: UserProfile[];
  staffInvites: StaffInvite[];
  technicians: Technician[];
  leaveRequests: LeaveRequest[];
  repairs: RepairIssue[];
  weeklyMenu: DayMessMenu[];
  circulars: Circular[];
  onUpdateRepairIssue: (
    repairId: string,
    updates: { status: RepairStatus; visitWindow: string; technician: string },
  ) => Promise<void>;
  onDeleteRepairIssue: (repairId: string) => Promise<void>;
  onDeleteLeaveRequest: (leaveId: string) => Promise<void>;
  onUpdateUserRecord: (
    targetUid: string,
    updates: Partial<Omit<UserProfile, 'uid' | 'email' | 'messAutoPauseEnabled'>>,
  ) => Promise<void>;
  onDeleteUserRecord: (targetUid: string) => Promise<void>;
  onInviteStaffMember: (draft: StaffInviteDraft) => Promise<StaffInvite>;
  onDeleteStaffInvite: (staffKey: string) => Promise<void>;
  onAddTechnician: (payload: Omit<Technician, 'id'>) => Promise<Technician>;
  onDeleteTechnician: (techId: string) => Promise<void>;
  onUpdateDayMenu: (
    day: DayMessMenu['day'],
    meals: Pick<DayMessMenu, 'breakfast' | 'lunch' | 'snacks' | 'dinner'>,
  ) => Promise<void>;
  onAddCircular: (
    payload: Omit<Circular, 'id' | 'date' | 'authorUid' | 'authorName' | 'authorRole'>,
  ) => Promise<Circular>;
  onDeleteCircular: (circularId: string) => Promise<void>;
  onSwitchPortal?: (role: Role) => void;
  onOpenProfile: () => void;
  onSignOut: () => void;
  onToast: (message: string, tone?: 'default' | 'error') => void;
}

const SUPERVISOR_NAV_ITEMS: readonly NavItemConfig<SupervisorSection>[] = [
  { id: 'issues', label: 'Open issues', mobileLabel: 'Issues', icon: Wrench },
  { id: 'records', label: 'Records', mobileLabel: 'Records', icon: FileText },
  { id: 'mess', label: 'Mess menu', mobileLabel: 'Mess', icon: Utensils },
  { id: 'circulars', label: 'Circulars', mobileLabel: 'Notices', icon: Megaphone },
  { id: 'team', label: 'Users & Techs', mobileLabel: 'Team', icon: Users },
];

type UnifiedRecord = {
  id: string;
  key: string;
  type: 'Resident' | 'Leave' | 'Repair';
  detail: string;
  action: 'Edit' | 'View';
};

type InspectorMode =
  | { kind: 'issue' }
  | { kind: 'resident'; uid: string }
  | { kind: 'leave'; leaveId: string };

type PendingDelete =
  | { kind: 'issue'; id: string; title: string; label: string }
  | { kind: 'leave'; id: string; label: string }
  | { kind: 'resident'; uid: string; role: Role; label: string }
  | { kind: 'staffInvite'; id: string; label: string }
  | { kind: 'tech'; id: string; label: string }
  | { kind: 'circular'; id: string; label: string };

const BLOCK_FILTERS: ('All' | BlockName)[] = ['All', ...BLOCK_OPTIONS];
const STATUS_FILTERS: ('All' | RepairStatus)[] = [
  'All',
  'Open',
  'Scheduled',
  'Awaiting OTP',
  'Resolved',
];

export function HostelSupervisorView({
  profile,
  users,
  staffInvites,
  technicians,
  leaveRequests,
  repairs,
  weeklyMenu,
  circulars,
  onUpdateRepairIssue,
  onDeleteRepairIssue,
  onDeleteLeaveRequest,
  onUpdateUserRecord,
  onDeleteUserRecord,
  onInviteStaffMember,
  onDeleteStaffInvite,
  onAddTechnician,
  onDeleteTechnician,
  onUpdateDayMenu,
  onAddCircular,
  onDeleteCircular,
  onSwitchPortal,
  onOpenProfile,
  onSignOut,
  onToast,
}: HostelSupervisorViewProps) {
  const [section, setSection] = useState<SupervisorSection>('issues');
  const [blockFilter, setBlockFilter] = useState<'All' | BlockName>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | RepairStatus>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIssueId, setSelectedIssueId] = useState<string>('');
  const [recordTypeFilter, setRecordTypeFilter] = useState<
    'All' | UnifiedRecord['type']
  >('All');
  const [inspectorMode, setInspectorMode] = useState<InspectorMode | null>(null);
  const [otpWarning, setOtpWarning] = useState<string | null>(null);
  const [showNoticeModal, setShowNoticeModal] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [deletingItem, setDeletingItem] = useState(false);

  // Add staff authorization form
  const [staffEmail, setStaffEmail] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffId, setStaffId] = useState('');
  const [staffRole, setStaffRole] = useState<'tutor' | 'supervisor'>('tutor');
  const [staffDept, setStaffDept] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [invitingStaff, setInvitingStaff] = useState(false);

  // Add technician form
  const [techName, setTechName] = useState('');
  const [techSpecialty, setTechSpecialty] = useState('');
  const [techPhone, setTechPhone] = useState('');

  // Mess menu editor
  const [editDay, setEditDay] = useState<DayMessMenu['day']>('Mon');
  const selectedDayInfo =
    DAYS_OF_WEEK.find((d) => d.day === editDay) ?? DAYS_OF_WEEK[0];
  const currentMenuDay = weeklyMenu.find((m) => m.day === editDay) ?? null;
  const [breakfastText, setBreakfastText] = useState('');
  const [lunchText, setLunchText] = useState('');
  const [snacksText, setSnacksText] = useState('');
  const [dinnerText, setDinnerText] = useState('');

  useEffect(() => {
    setBreakfastText(currentMenuDay ? currentMenuDay.breakfast.join(', ') : '');
    setLunchText(currentMenuDay ? currentMenuDay.lunch.join(', ') : '');
    setSnacksText(currentMenuDay ? currentMenuDay.snacks.join(', ') : '');
    setDinnerText(currentMenuDay ? currentMenuDay.dinner.join(', ') : '');
  }, [
    editDay,
    currentMenuDay?.breakfast,
    currentMenuDay?.lunch,
    currentMenuDay?.snacks,
    currentMenuDay?.dinner,
  ]);

  const techOptions = useMemo(() => {
    const base = ['Unassigned'];
    for (const t of technicians) {
      base.push(`${t.name} (${t.specialty})`);
    }
    return base;
  }, [technicians]);

  const filteredIssues = useMemo(() => {
    return repairs.filter((issue) => {
      if (blockFilter !== 'All' && issue.block !== blockFilter) return false;
      if (statusFilter !== 'All' && issue.status !== statusFilter) return false;
      return true;
    });
  }, [repairs, blockFilter, statusFilter]);

  const activeIssue =
    filteredIssues.find((i) => i.id === selectedIssueId) ??
    filteredIssues[0] ??
    null;

  const [draftStatus, setDraftStatus] = useState<RepairStatus>('Open');
  const [draftWindow, setDraftWindow] = useState<string>('');
  const [draftTech, setDraftTech] = useState<string>('Unassigned');

  useEffect(() => {
    if (activeIssue) {
      setDraftStatus(activeIssue.status);
      setDraftWindow(activeIssue.visitWindow ?? '');
      setDraftTech(activeIssue.technician ?? 'Unassigned');
      setOtpWarning(null);
    }
  }, [
    activeIssue?.id,
    activeIssue?.status,
    activeIssue?.visitWindow,
    activeIssue?.technician,
  ]);

  const editingUser =
    inspectorMode?.kind === 'resident'
      ? users.find((u) => u.uid === inspectorMode.uid) ?? null
      : null;

  const [resName, setResName] = useState('');
  const [resRegNo, setResRegNo] = useState('');
  const [resDeptSec, setResDeptSec] = useState('');
  const [resAge, setResAge] = useState('19');
  const [resBlood, setResBlood] = useState('O+');
  const [resAddress, setResAddress] = useState('');
  const [resRole, setResRole] = useState<Role>('student');
  const [resBlock, setResBlock] = useState<BlockName>('A1');
  const [resFloor, setResFloor] = useState(1);
  const [resRoom, setResRoom] = useState('');
  const [resPhone, setResPhone] = useState('');
  const [resParentName, setResParentName] = useState('');
  const [resParentPhone, setResParentPhone] = useState('');

  useEffect(() => {
    if (editingUser) {
      setResName(editingUser.name);
      setResRegNo(editingUser.registerNo || editingUser.collegeId);
      setResDeptSec(editingUser.deptAndSec || editingUser.department);
      setResAge(editingUser.age ? String(editingUser.age) : '19');
      setResBlood(editingUser.bloodGroup || 'O+');
      setResAddress(editingUser.address || '');
      setResRole(editingUser.role);
      setResBlock(editingUser.block);
      setResFloor(editingUser.floor);
      setResRoom(editingUser.room);
      setResPhone(editingUser.phone);
      setResParentName(editingUser.parentName || '');
      setResParentPhone(editingUser.parentPhone || '');
    }
  }, [editingUser?.uid]);

  const viewingLeave =
    inspectorMode?.kind === 'leave'
      ? leaveRequests.find((l) => l.id === inspectorMode.leaveId) ?? null
      : null;

  const handleSelectIssue = (issue: RepairIssue) => {
    setSelectedIssueId(issue.id);
    setInspectorMode({ kind: 'issue' });
    setDraftStatus(issue.status);
    setDraftWindow(issue.visitWindow ?? '');
    setDraftTech(issue.technician ?? 'Unassigned');
    setOtpWarning(null);
  };

  const handleSaveIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeIssue) return;
    if (draftStatus === 'Resolved' && activeIssue.status !== 'Resolved') {
      setOtpWarning(
        'Student OTP required to resolve. Set status to "Awaiting OTP" and ask the resident to confirm.',
      );
      return;
    }
    setOtpWarning(null);
    try {
      await onUpdateRepairIssue(activeIssue.id, {
        status: draftStatus,
        visitWindow: draftWindow,
        technician: draftTech,
      });
      onToast(`Saved ${activeIssue.id} (${draftStatus}).`);
      setInspectorMode(null);
    } catch {
      onToast('Could not save issue update. Please try again.', 'error');
    }
  };

  const handleSaveResident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    try {
      if (resRole === 'student') {
        await onUpdateUserRecord(editingUser.uid, {
          name: resName.trim() || editingUser.name,
          registerNo: resRegNo.trim() || editingUser.collegeId,
          deptAndSec: resDeptSec.trim() || editingUser.department,
          age: Number(resAge) || 18,
          bloodGroup: resBlood,
          address: resAddress.trim(),
          role: resRole,
          block: resBlock,
          floor: Number(resFloor) || 0,
          room: resRoom.trim() || editingUser.room,
          phone: resPhone.trim(),
          parentName: resParentName.trim(),
          parentPhone: resParentPhone.trim(),
        });
      } else {
        await onUpdateUserRecord(editingUser.uid, {
          name: resName.trim() || editingUser.name,
          role: resRole,
          department: resDeptSec.trim() || editingUser.department,
          phone: resPhone.trim(),
        });
      }
      onToast(`Updated account ${editingUser.name}.`);
      setInspectorMode(null);
    } catch {
      onToast('Could not update account. Please try again.', 'error');
    }
  };

  const handleInviteStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAllowedEmail(staffEmail)) {
      onToast(`Enter a valid ${ALLOWED_EMAIL_DOMAIN} email address.`, 'error');
      return;
    }
    if (!staffName.trim() || !staffId.trim()) {
      onToast('Enter both staff name and Staff ID.', 'error');
      return;
    }
    setInvitingStaff(true);
    try {
      const created = await onInviteStaffMember({
        email: staffEmail.trim().toLowerCase(),
        name: staffName.trim(),
        staffId: staffId.trim(),
        role: staffRole,
        department: staffDept.trim() || 'Hostel Administration',
        phone: staffPhone.trim(),
      });
      setStaffEmail('');
      setStaffName('');
      setStaffId('');
      setStaffRole('tutor');
      setStaffDept('');
      setStaffPhone('');
      onToast(
        `Authorized ${created.name} as ${
          created.role === 'tutor' ? 'Resident Tutor' : 'Hostel Supervisor'
        }.`,
      );
    } catch (err) {
      const msg =
        err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : 'Could not authorize staff account. Please try again.';
      onToast(msg, 'error');
    } finally {
      setInvitingStaff(false);
    }
  };

  const handleAddTech = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!techName.trim() || !techSpecialty.trim()) {
      onToast('Enter both technician name and specialty.', 'error');
      return;
    }
    try {
      const created = await onAddTechnician({
        name: techName.trim(),
        specialty: techSpecialty.trim(),
        phone: techPhone.trim(),
      });
      setTechName('');
      setTechSpecialty('');
      setTechPhone('');
      onToast(`Added technician ${created.name}.`);
    } catch {
      onToast('Could not add technician. Please try again.', 'error');
    }
  };

  const handleSaveMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    const splitCsv = (s: string) =>
      s
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
    try {
      await onUpdateDayMenu(editDay, {
        breakfast: splitCsv(breakfastText),
        lunch: splitCsv(lunchText),
        snacks: splitCsv(snacksText),
        dinner: splitCsv(dinnerText),
      });
      onToast(`Saved ${selectedDayInfo.fullName} mess menu.`);
    } catch {
      onToast('Could not save mess menu. Please try again.', 'error');
    }
  };

  const handleExecuteDelete = async () => {
    if (!pendingDelete) return;
    setDeletingItem(true);
    try {
      if (pendingDelete.kind === 'issue') {
        await onDeleteRepairIssue(pendingDelete.id);
        if (inspectorMode?.kind === 'issue' && activeIssue?.id === pendingDelete.id) {
          setInspectorMode(null);
        }
        onToast(`Deleted issue ${pendingDelete.id}.`);
      } else if (pendingDelete.kind === 'leave') {
        await onDeleteLeaveRequest(pendingDelete.id);
        if (
          inspectorMode?.kind === 'leave' &&
          inspectorMode.leaveId === pendingDelete.id
        ) {
          setInspectorMode(null);
        }
        onToast(`Deleted leave request ${pendingDelete.id}.`);
      } else if (pendingDelete.kind === 'resident') {
        await onDeleteUserRecord(pendingDelete.uid);
        if (
          inspectorMode?.kind === 'resident' &&
          inspectorMode.uid === pendingDelete.uid
        ) {
          setInspectorMode(null);
        }
        onToast(`Removed account ${pendingDelete.label}.`);
      } else if (pendingDelete.kind === 'staffInvite') {
        await onDeleteStaffInvite(pendingDelete.id);
        onToast(`Removed authorization for ${pendingDelete.label}.`);
      } else if (pendingDelete.kind === 'tech') {
        await onDeleteTechnician(pendingDelete.id);
        onToast(`Removed ${pendingDelete.label}.`);
      } else if (pendingDelete.kind === 'circular') {
        await onDeleteCircular(pendingDelete.id);
        onToast(`Removed ${pendingDelete.label}.`);
      }
      setPendingDelete(null);
    } catch {
      onToast('Could not delete item. Please try again.', 'error');
    } finally {
      setDeletingItem(false);
    }
  };

  const visibleUsers = useMemo(
    () =>
      users.filter((u) => u.role !== 'management' && !isAdminEmail(u.email)),
    [users],
  );

  const unifiedRecords = useMemo<UnifiedRecord[]>(() => {
    const residentRows: UnifiedRecord[] = visibleUsers.map((u) => ({
      id: u.collegeId,
      key: `user-${u.uid}`,
      type: 'Resident',
      detail: `${u.name} • ${u.role} • ${u.block} / ${u.room}`,
      action: 'Edit',
    }));
    const leaveRows: UnifiedRecord[] = leaveRequests.map((l) => ({
      id: l.id,
      key: `leave-${l.id}`,
      type: 'Leave',
      detail: `${l.studentName} • ${l.stage} • ${l.destination}`,
      action: 'View',
    }));
    const repairRows: UnifiedRecord[] = repairs.map((r) => ({
      id: r.id,
      key: `repair-${r.id}`,
      type: 'Repair',
      detail: `${r.title} • ${r.status}`,
      action: 'View',
    }));
    return [...residentRows, ...leaveRows, ...repairRows];
  }, [visibleUsers, leaveRequests, repairs]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unifiedRecords.filter((rec) => {
      if (
        section === 'records' &&
        recordTypeFilter !== 'All' &&
        rec.type !== recordTypeFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        rec.id.toLowerCase().includes(q) ||
        rec.type.toLowerCase().includes(q) ||
        rec.detail.toLowerCase().includes(q)
      );
    });
  }, [unifiedRecords, searchQuery, section, recordTypeFilter]);

  const visibleRecords =
    section === 'issues' && !searchQuery.trim()
      ? filteredRecords.slice(0, 8)
      : filteredRecords;

  const openRepairCount = repairs.filter((r) => r.status !== 'Resolved').length;
  const pendingLeaveCount = leaveRequests.filter(
    (l) =>
      l.stage === 'Submitted' ||
      l.stage === 'Parent approval' ||
      l.stage === 'Tutor review' ||
      l.stage === 'Warden',
  ).length;
  const studentCount = users.filter((u) => u.role === 'student').length;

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
            aria-label="Hostel supervisor workspace"
            className="flex flex-col gap-1"
          >
            {SUPERVISOR_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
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
              Hostel Supervisor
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
              Hostel supervisor
            </h1>
            <p className="text-[12px] font-medium text-slate-500 dark:text-slate-400 lg:hidden">
              {profile.name}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNoticeModal(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-[#0F172A] dark:bg-indigo-600 px-3.5 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-indigo-500 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.4} />
            <span>Post circular</span>
          </button>
        </div>

        {/* Summary KPI strip */}
        <div className="grid grid-cols-2 gap-3 px-4 pt-5 sm:grid-cols-4 sm:px-7">
          {[
            { label: 'Open repairs', value: openRepairCount },
            { label: 'Pending leaves', value: pendingLeaveCount },
            { label: 'Registered students', value: studentCount },
            { label: 'Active circulars', value: circulars.length },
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
            {section === 'issues' && (
              <section className="overflow-hidden rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
                <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-5">
                  <h2 className="text-[17px] font-bold tracking-[-0.01em] text-[#0F172A] dark:text-slate-100">
                    Open issues
                  </h2>
                  <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                    <div className="relative">
                      <select
                        aria-label="Filter issues by block"
                        value={blockFilter}
                        onChange={(e) =>
                          setBlockFilter(e.target.value as 'All' | BlockName)
                        }
                        className="w-full appearance-none rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 pl-3 pr-8 text-[12.5px] font-semibold text-slate-700 dark:text-slate-200 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 cursor-pointer"
                      >
                        {BLOCK_FILTERS.map((b) => (
                          <option key={b} value={b}>
                            Block: {b}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                    </div>

                    <div className="relative">
                      <select
                        aria-label="Filter issues by status"
                        value={statusFilter}
                        onChange={(e) =>
                          setStatusFilter(e.target.value as 'All' | RepairStatus)
                        }
                        className="w-full appearance-none rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 pl-3 pr-8 text-[12.5px] font-semibold text-slate-700 dark:text-slate-200 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 cursor-pointer"
                      >
                        {STATUS_FILTERS.map((s) => (
                          <option key={s} value={s}>
                            Status: {s}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                    </div>
                  </div>
                </div>

                {/* Mobile card list (zero horizontal scroll) */}
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800 md:hidden">
                  {filteredIssues.length === 0 ? (
                    <p className="px-4 py-8 text-center text-[13px] text-slate-500 dark:text-slate-400">
                      No repair issues reported yet.
                    </p>
                  ) : (
                    filteredIssues.map((issue) => {
                      const selected =
                        inspectorMode?.kind === 'issue' && activeIssue?.id === issue.id;
                      return (
                        <div
                          key={issue.id}
                          onClick={() => handleSelectIssue(issue)}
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
                            <p className="text-[12px] text-slate-600 dark:text-slate-300">
                              {issue.nextStep}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Delete issue ${issue.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setPendingDelete({
                                kind: 'issue',
                                id: issue.id,
                                title: issue.title,
                                label: `${issue.id} • ${issue.title}`,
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
                  <table className="w-full min-w-[600px] border-collapse text-left">
                    <thead>
                      <tr className="border-y border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                        <th className="px-5 py-2.5">Issue</th>
                        <th className="px-4 py-2.5">Location</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5">Next step</th>
                        <th className="px-5 py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13.5px]">
                      {filteredIssues.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-5 py-8 text-center text-[13px] text-slate-500 dark:text-slate-400"
                          >
                            No repair issues reported yet.
                          </td>
                        </tr>
                      ) : (
                        filteredIssues.map((issue) => {
                          const selected =
                            inspectorMode?.kind === 'issue' &&
                            activeIssue?.id === issue.id;
                          return (
                            <tr
                              key={issue.id}
                              onClick={() => handleSelectIssue(issue)}
                              className={`cursor-pointer transition-colors ${
                                selected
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
                              <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                                {issue.nextStep}
                              </td>
                              <td
                                className="px-5 py-3.5 text-right"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  aria-label={`Delete issue ${issue.id}`}
                                  onClick={() =>
                                    setPendingDelete({
                                      kind: 'issue',
                                      id: issue.id,
                                      title: issue.title,
                                      label: `${issue.id} • ${issue.title}`,
                                    })
                                  }
                                  className="inline-flex rounded-lg p-1.5 text-slate-400 dark:text-slate-500 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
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

            {(section === 'issues' || section === 'records') && (
              <section className="overflow-hidden rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
                <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-5">
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                    <h2 className="text-[17px] font-bold tracking-[-0.01em] text-[#0F172A] dark:text-slate-100">
                      Records
                    </h2>
                    {section === 'records' && (
                      <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1 sm:inline-flex">
                        {(['All', 'Resident', 'Leave', 'Repair'] as const).map((type) => (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setRecordTypeFilter(type)}
                            className={`min-h-[34px] rounded-lg px-2.5 py-1 text-[11.5px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                              recordTypeFilter === type
                                ? 'bg-white dark:bg-slate-900 text-[#3730A3] dark:text-indigo-300 shadow-xs'
                                : 'text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                            }`}
                          >
                            {type}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <label className="relative block w-full sm:w-52">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Find record..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 py-2 pl-8 pr-3 text-[12.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                    />
                  </label>
                </div>

                {/* Mobile card list (zero horizontal scroll) */}
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800 md:hidden">
                  {visibleRecords.length === 0 ? (
                    <p className="px-4 py-8 text-center text-[13px] text-slate-500 dark:text-slate-400">
                      No matching records yet.
                    </p>
                  ) : (
                    visibleRecords.map((rec) => {
                      const matchUser =
                        rec.type === 'Resident'
                          ? users.find((u) => `user-${u.uid}` === rec.key) ?? null
                          : null;
                      const matchLeave =
                        rec.type === 'Leave'
                          ? leaveRequests.find((l) => l.id === rec.id) ?? null
                          : null;
                      const matchRepair =
                        rec.type === 'Repair'
                          ? repairs.find((r) => r.id === rec.id) ?? null
                          : null;
                      const canDelete =
                        rec.type === 'Resident'
                          ? Boolean(matchUser && matchUser.uid !== profile.uid)
                          : rec.type === 'Leave'
                            ? Boolean(matchLeave)
                            : Boolean(matchRepair);

                      return (
                        <div
                          key={rec.key}
                          className="flex items-start justify-between gap-3 px-4 py-3.5"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-[12px] font-semibold text-[#3730A3] dark:text-indigo-300 tabular-nums">
                              {rec.id} · {rec.type}
                            </p>
                            <p className="text-[13.5px] font-medium text-[#0F172A] dark:text-slate-100">
                              {rec.detail}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                if (matchRepair) {
                                  handleSelectIssue(matchRepair);
                                } else if (matchUser) {
                                  setInspectorMode({
                                    kind: 'resident',
                                    uid: matchUser.uid,
                                  });
                                } else if (matchLeave) {
                                  setInspectorMode({
                                    kind: 'leave',
                                    leaveId: matchLeave.id,
                                  });
                                }
                              }}
                              className="inline-flex min-h-[38px] items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-[12px] font-semibold text-[#3730A3] dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/20 cursor-pointer"
                            >
                              {rec.action}
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                aria-label={`Delete ${rec.type.toLowerCase()} ${rec.id}`}
                                onClick={() => {
                                  if (matchUser) {
                                    setPendingDelete({
                                      kind: 'resident',
                                      uid: matchUser.uid,
                                      role: matchUser.role,
                                      label: matchUser.name,
                                    });
                                  } else if (matchLeave) {
                                    setPendingDelete({
                                      kind: 'leave',
                                      id: matchLeave.id,
                                      label: `${matchLeave.id} • ${matchLeave.studentName}`,
                                    });
                                  } else if (matchRepair) {
                                    setPendingDelete({
                                      kind: 'issue',
                                      id: matchRepair.id,
                                      title: matchRepair.title,
                                      label: `${matchRepair.id} • ${matchRepair.title}`,
                                    });
                                  }
                                }}
                                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 dark:text-slate-500 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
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
                        <th className="px-5 py-2.5">Record</th>
                        <th className="px-4 py-2.5">Type</th>
                        <th className="px-4 py-2.5">Detail</th>
                        <th className="px-5 py-2.5">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13.5px]">
                      {visibleRecords.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="px-5 py-8 text-center text-[13px] text-slate-500 dark:text-slate-400"
                          >
                            No matching records yet.
                          </td>
                        </tr>
                      ) : (
                        visibleRecords.map((rec) => {
                          const matchUser =
                            rec.type === 'Resident'
                              ? users.find((u) => `user-${u.uid}` === rec.key) ?? null
                              : null;
                          const matchLeave =
                            rec.type === 'Leave'
                              ? leaveRequests.find((l) => l.id === rec.id) ?? null
                              : null;
                          const matchRepair =
                            rec.type === 'Repair'
                              ? repairs.find((r) => r.id === rec.id) ?? null
                              : null;
                          const canDelete =
                            rec.type === 'Resident'
                              ? Boolean(matchUser && matchUser.uid !== profile.uid)
                              : rec.type === 'Leave'
                                ? Boolean(matchLeave)
                                : Boolean(matchRepair);

                          return (
                            <tr
                              key={rec.key}
                              className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                            >
                              <td className="px-5 py-3.5 font-semibold text-[#0F172A] dark:text-slate-100 tabular-nums">
                                {rec.id}
                              </td>
                              <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                                {rec.type}
                              </td>
                              <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                                {rec.detail}
                              </td>
                              <td className="px-5 py-3.5">
                                <div className="flex items-center gap-3">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (matchRepair) {
                                        handleSelectIssue(matchRepair);
                                      } else if (matchUser) {
                                        setInspectorMode({
                                          kind: 'resident',
                                          uid: matchUser.uid,
                                        });
                                      } else if (matchLeave) {
                                        setInspectorMode({
                                          kind: 'leave',
                                          leaveId: matchLeave.id,
                                        });
                                      }
                                    }}
                                    className="text-[13px] font-semibold text-[#3730A3] dark:text-indigo-400 hover:underline cursor-pointer"
                                  >
                                    {rec.action}
                                  </button>
                                  {canDelete && (
                                    <button
                                      type="button"
                                      aria-label={`Delete ${rec.type.toLowerCase()} ${rec.id}`}
                                      onClick={() => {
                                        if (matchUser) {
                                          setPendingDelete({
                                            kind: 'resident',
                                            uid: matchUser.uid,
                                            role: matchUser.role,
                                            label: matchUser.name,
                                          });
                                        } else if (matchLeave) {
                                          setPendingDelete({
                                            kind: 'leave',
                                            id: matchLeave.id,
                                            label: `${matchLeave.id} • ${matchLeave.studentName}`,
                                          });
                                        } else if (matchRepair) {
                                          setPendingDelete({
                                            kind: 'issue',
                                            id: matchRepair.id,
                                            title: matchRepair.title,
                                            label: `${matchRepair.id} • ${matchRepair.title}`,
                                          });
                                        }
                                      }}
                                      className="inline-flex rounded-lg p-1.5 text-slate-400 dark:text-slate-500 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  )}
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
            )}

            {section === 'mess' && (
              <section className="rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
                <div>
                  <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-slate-100">
                    Weekly mess menu editor
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-slate-400">
                    Separate items with commas. Saved menus sync live to all students.
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-7 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                  {DAYS_OF_WEEK.map((m) => (
                    <button
                      key={m.day}
                      type="button"
                      onClick={() => setEditDay(m.day)}
                      className={`min-h-[40px] rounded-lg py-1.5 text-[11.5px] sm:text-[12px] font-semibold transition-colors cursor-pointer ${
                        editDay === m.day
                          ? 'bg-white dark:bg-slate-900 text-[#3730A3] dark:text-indigo-300 shadow-xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                      }`}
                    >
                      <span className="sm:hidden">{m.day.slice(0, 2)}</span>
                      <span className="hidden sm:inline">{m.day}</span>
                    </button>
                  ))}
                </div>

                <form onSubmit={handleSaveMenu} className="mt-4 space-y-3.5">
                  <label className="block space-y-1">
                    <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
                      Breakfast
                    </span>
                    <input
                      type="text"
                      value={breakfastText}
                      onChange={(e) => setBreakfastText(e.target.value)}
                      placeholder="e.g., Idli, Sambar, Coconut Chutney, Coffee"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
                      Lunch
                    </span>
                    <input
                      type="text"
                      value={lunchText}
                      onChange={(e) => setLunchText(e.target.value)}
                      placeholder="e.g., Rice, Sambar, Rasam, Poriyal, Curd"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
                      Snacks
                    </span>
                    <input
                      type="text"
                      value={snacksText}
                      onChange={(e) => setSnacksText(e.target.value)}
                      placeholder="e.g., Sundal, Tea"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
                      Dinner
                    </span>
                    <input
                      type="text"
                      value={dinnerText}
                      onChange={(e) => setDinnerText(e.target.value)}
                      placeholder="e.g., Dosa, Chutney, Chapathi, Kurma"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                    />
                  </label>
                  <button
                    type="submit"
                    className="rounded-xl bg-[#0F172A] dark:bg-indigo-600 px-5 py-2.5 text-[13px] font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500 cursor-pointer"
                  >
                    Save {selectedDayInfo.fullName} menu
                  </button>
                </form>
              </section>
            )}

            {section === 'circulars' && (
              <section className="overflow-hidden rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
                <div className="flex items-center justify-between px-5 py-4">
                  <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-slate-100">
                    Published circulars
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowNoticeModal(true)}
                    className="text-[13px] font-semibold text-[#3730A3] dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    + New circular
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
                          onClick={() =>
                            setPendingDelete({
                              kind: 'circular',
                              id: c.id,
                              label: c.title,
                            })
                          }
                          className="rounded-lg p-2 text-slate-400 dark:text-slate-500 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {section === 'team' && (
              <div className="space-y-6">
                <section className="rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
                  <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-slate-100">
                    Add Resident Tutor / Hostel Supervisor
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-slate-400">
                    Pre-authorize a <span className="font-medium">{ALLOWED_EMAIL_DOMAIN}</span>{' '}
                    email so they sign directly into their staff portal, or update an
                    existing member immediately.
                  </p>

                  <form
                    onSubmit={handleInviteStaff}
                    className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
                  >
                    <input
                      type="email"
                      required
                      value={staffEmail}
                      onChange={(e) => setStaffEmail(e.target.value)}
                      placeholder={`Staff email (*${ALLOWED_EMAIL_DOMAIN})`}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                    />
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={staffName}
                      onChange={(e) => setStaffName(e.target.value)}
                      placeholder="Full name"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                    />
                    <input
                      type="text"
                      required
                      maxLength={32}
                      value={staffId}
                      onChange={(e) => setStaffId(e.target.value)}
                      placeholder="Staff ID (e.g., RT-104)"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 uppercase outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
                    />
                    <div className="relative">
                      <select
                        aria-label="Staff role"
                        value={staffRole}
                        onChange={(e) =>
                          setStaffRole(e.target.value as 'tutor' | 'supervisor')
                        }
                        className="w-full appearance-none rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 pr-8 text-[13px] font-medium text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 cursor-pointer"
                      >
                        <option value="tutor">Resident Tutor</option>
                        <option value="supervisor">Hostel Supervisor</option>
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                    </div>
                    <input
                      type="text"
                      maxLength={80}
                      value={staffDept}
                      onChange={(e) => setStaffDept(e.target.value)}
                      placeholder="Department (e.g., Hostel Admin)"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                    />
                    <div className="flex gap-2">
                      <input
                        type="tel"
                        maxLength={24}
                        value={staffPhone}
                        onChange={(e) => setStaffPhone(e.target.value)}
                        placeholder="Phone (optional)"
                        className="min-w-0 flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
                      />
                      <button
                        type="submit"
                        disabled={invitingStaff}
                        className="rounded-xl bg-[#0F172A] dark:bg-indigo-600 px-4 py-2 text-[13px] font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500 whitespace-nowrap disabled:opacity-60 cursor-pointer"
                      >
                        {invitingStaff ? 'Saving...' : 'Authorize'}
                      </button>
                    </div>
                  </form>

                  {staffInvites.length > 0 && (
                    <>
                      {/* Mobile card list */}
                      <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800 md:hidden">
                        {staffInvites.map((inv) => {
                          const signedIn = users.some(
                            (u) =>
                              u.email.trim().toLowerCase() ===
                              inv.email.trim().toLowerCase(),
                          );
                          return (
                            <div
                              key={inv.id}
                              className="flex items-start justify-between gap-3 py-3.5"
                            >
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="truncate text-[14px] font-semibold text-[#0F172A] dark:text-slate-100">
                                    {inv.name}
                                  </p>
                                  <StatusPill
                                    status={signedIn ? 'Approved' : 'Scheduled'}
                                    label={signedIn ? 'Active' : 'Invited'}
                                  />
                                </div>
                                <p className="truncate text-[12px] text-slate-500 dark:text-slate-400">
                                  {inv.email}
                                </p>
                                <p className="text-[12px] text-slate-600 dark:text-slate-300 tabular-nums">
                                  {inv.staffId} · {inv.department} ·{' '}
                                  {inv.role === 'tutor'
                                    ? 'Resident Tutor'
                                    : 'Hostel Supervisor'}
                                </p>
                              </div>
                              <button
                                type="button"
                                aria-label={`Remove authorization for ${inv.name}`}
                                onClick={() =>
                                  setPendingDelete({
                                    kind: 'staffInvite',
                                    id: inv.id,
                                    label: inv.name,
                                  })
                                }
                                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 dark:text-slate-500 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          );
                        })}
                      </div>

                      {/* Desktop table */}
                      <div className="mt-4 hidden md:block overflow-x-auto border-t border-slate-100 dark:border-slate-800 pt-3">
                        <table className="w-full min-w-[540px] border-collapse text-left">
                          <thead>
                            <tr className="text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
                              <th className="py-2 pr-4">Staff member</th>
                              <th className="px-3 py-2">Staff ID &amp; Dept</th>
                              <th className="px-3 py-2">Role</th>
                              <th className="px-3 py-2">Status</th>
                              <th className="py-2 pl-3 text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13px]">
                            {staffInvites.map((inv) => {
                              const signedIn = users.some(
                                (u) =>
                                  u.email.trim().toLowerCase() ===
                                  inv.email.trim().toLowerCase(),
                              );
                              return (
                                <tr
                                  key={inv.id}
                                  className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                                >
                                  <td className="py-2.5 pr-4">
                                    <p className="font-semibold text-[#0F172A] dark:text-slate-100">
                                      {inv.name}
                                    </p>
                                    <p className="text-[12px] text-slate-500 dark:text-slate-400">
                                      {inv.email}
                                    </p>
                                  </td>
                                  <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300 tabular-nums">
                                    {inv.staffId} • {inv.department}
                                  </td>
                                  <td className="px-3 py-2.5 font-medium text-[#0F172A] dark:text-slate-200">
                                    {inv.role === 'tutor'
                                      ? 'Resident Tutor'
                                      : 'Hostel Supervisor'}
                                  </td>
                                  <td className="px-3 py-2.5">
                                    <StatusPill
                                      status={signedIn ? 'Approved' : 'Scheduled'}
                                      label={signedIn ? 'Active' : 'Invited'}
                                    />
                                  </td>
                                  <td className="py-2.5 pl-3 text-right">
                                    <button
                                      type="button"
                                      aria-label={`Remove authorization for ${inv.name}`}
                                      onClick={() =>
                                        setPendingDelete({
                                          kind: 'staffInvite',
                                          id: inv.id,
                                          label: inv.name,
                                        })
                                      }
                                      className="inline-flex rounded-lg p-1.5 text-slate-400 dark:text-slate-500 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </section>

                <section className="overflow-hidden rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
                  <div className="px-4 py-4 sm:px-5">
                    <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-slate-100">
                      Registered accounts &amp; roles
                    </h2>
                    <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-slate-400">
                      Promote signed-up `@psgitech.ac.in` accounts to Resident Tutor or
                      Hostel Supervisor.
                    </p>
                  </div>

                  {/* Mobile card list (zero horizontal scroll) */}
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800 md:hidden">
                    {visibleUsers.length === 0 ? (
                      <p className="px-4 py-8 text-center text-[13px] text-slate-500 dark:text-slate-400">
                        No registered users yet.
                      </p>
                    ) : (
                      visibleUsers.map((u) => (
                        <div key={u.uid} className="space-y-2.5 px-4 py-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-[14px] font-semibold text-[#0F172A] dark:text-slate-100">
                                {u.name}
                              </p>
                              <p className="truncate text-[12px] text-slate-500 dark:text-slate-400">
                                {u.email}
                              </p>
                              <p className="mt-0.5 text-[12px] text-slate-600 dark:text-slate-300 tabular-nums">
                                {u.role === 'student'
                                  ? `${u.collegeId} · ${u.block}-${u.room}`
                                  : `${u.collegeId} · ${u.department}`}
                              </p>
                            </div>
                            {u.uid !== profile.uid ? (
                              <button
                                type="button"
                                aria-label={`Delete account ${u.name}`}
                                onClick={() =>
                                  setPendingDelete({
                                    kind: 'resident',
                                    uid: u.uid,
                                    role: u.role,
                                    label: u.name,
                                  })
                                }
                                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 dark:text-slate-500 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            ) : (
                              <span className="text-[11.5px] font-medium text-slate-400 dark:text-slate-500">
                                You
                              </span>
                            )}
                          </div>
                          <select
                            aria-label={`Role for ${u.name}`}
                            value={u.role}
                            onChange={async (e) => {
                              const nextRole = e.target.value as Role;
                              try {
                                await onUpdateUserRecord(u.uid, { role: nextRole });
                                onToast(`${u.name} updated to ${nextRole}.`);
                              } catch {
                                onToast('Could not update role.', 'error');
                              }
                            }}
                            className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[12.5px] font-semibold text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 cursor-pointer"
                          >
                            <option value="student">Student</option>
                            <option value="tutor">Resident Tutor</option>
                            <option value="supervisor">Hostel Supervisor</option>
                          </select>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Desktop table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full min-w-[540px] border-collapse text-left">
                      <thead>
                        <tr className="border-y border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                          <th className="px-5 py-2.5">Name &amp; email</th>
                          <th className="px-4 py-2.5">ID / Unit</th>
                          <th className="px-4 py-2.5">Role</th>
                          <th className="px-5 py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13.5px]">
                        {visibleUsers.length === 0 ? (
                          <tr>
                            <td
                              colSpan={4}
                              className="px-5 py-8 text-center text-[13px] text-slate-500 dark:text-slate-400"
                            >
                              No registered users yet.
                            </td>
                          </tr>
                        ) : (
                          visibleUsers.map((u) => (
                            <tr
                              key={u.uid}
                              className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                            >
                              <td className="px-5 py-3">
                                <p className="font-semibold text-[#0F172A] dark:text-slate-100">
                                  {u.name}
                                </p>
                                <p className="text-[12px] text-slate-500 dark:text-slate-400">
                                  {u.email}
                                </p>
                              </td>
                              <td className="px-4 py-3 text-slate-600 dark:text-slate-300 tabular-nums">
                                {u.role === 'student'
                                  ? `${u.collegeId} • ${u.block}-${u.room}`
                                  : `${u.collegeId} • ${u.department}`}
                              </td>
                              <td className="px-4 py-3">
                                <select
                                  aria-label={`Role for ${u.name}`}
                                  value={u.role}
                                  onChange={async (e) => {
                                    const nextRole = e.target.value as Role;
                                    try {
                                      await onUpdateUserRecord(u.uid, { role: nextRole });
                                      onToast(`${u.name} updated to ${nextRole}.`);
                                    } catch {
                                      onToast('Could not update role.', 'error');
                                    }
                                  }}
                                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-2.5 py-1.5 text-[12.5px] font-semibold text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 cursor-pointer"
                                >
                                  <option value="student">Student</option>
                                  <option value="tutor">Resident Tutor</option>
                                  <option value="supervisor">Hostel Supervisor</option>
                                </select>
                              </td>
                              <td className="px-5 py-3 text-right">
                                {u.uid !== profile.uid ? (
                                  <button
                                    type="button"
                                    aria-label={`Delete account ${u.name}`}
                                    onClick={() =>
                                      setPendingDelete({
                                        kind: 'resident',
                                        uid: u.uid,
                                        role: u.role,
                                        label: u.name,
                                      })
                                    }
                                    className="inline-flex rounded-lg p-1.5 text-slate-400 dark:text-slate-500 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                ) : (
                                  <span className="text-[11.5px] font-medium text-slate-400 dark:text-slate-500">
                                    You
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
                  <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-slate-100">
                    Maintenance technicians
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-slate-400">
                    Add real hostel electricians, plumbers, or carpenters for ticket
                    assignment.
                  </p>

                  <form
                    onSubmit={handleAddTech}
                    className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_1fr_140px_auto]"
                  >
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={techName}
                      onChange={(e) => setTechName(e.target.value)}
                      placeholder="Full name"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                    />
                    <input
                      type="text"
                      required
                      maxLength={60}
                      value={techSpecialty}
                      onChange={(e) => setTechSpecialty(e.target.value)}
                      placeholder="Specialty (e.g., Plumbing)"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                    />
                    <input
                      type="tel"
                      maxLength={24}
                      value={techPhone}
                      onChange={(e) => setTechPhone(e.target.value)}
                      placeholder="Phone"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-[#0F172A] dark:bg-indigo-600 px-4 py-2 text-[13px] font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500 whitespace-nowrap cursor-pointer"
                    >
                      Add
                    </button>
                  </form>

                  <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                    {technicians.length === 0 ? (
                      <p className="py-5 text-center text-[13px] text-slate-500 dark:text-slate-400">
                        No technicians added yet.
                      </p>
                    ) : (
                      technicians.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between gap-3 py-3"
                        >
                          <div>
                            <p className="text-[13.5px] font-semibold text-[#0F172A] dark:text-slate-100">
                              {t.name}{' '}
                              <span className="font-normal text-slate-500 dark:text-slate-400">
                                • {t.specialty}
                              </span>
                            </p>
                            {t.phone && (
                              <p className="text-[12px] text-slate-400 dark:text-slate-500 tabular-nums">
                                {t.phone}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            aria-label={`Remove ${t.name}`}
                            onClick={() =>
                              setPendingDelete({
                                kind: 'tech',
                                id: t.id,
                                label: t.name,
                              })
                            }
                            className="rounded-lg p-2 text-slate-400 dark:text-slate-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Account / Resident Edit Pop-up */}
      <DetailModal
        open={inspectorMode?.kind === 'resident' && Boolean(editingUser)}
        onClose={() => setInspectorMode(null)}
        title={editingUser?.name}
        subtitle={editingUser ? `${editingUser.collegeId} • ${editingUser.email}` : undefined}
        maxWidthClass="max-w-[500px]"
      >
        {editingUser && (
          <form onSubmit={handleSaveResident} className="space-y-3.5">
            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
                Name
              </span>
              <input
                type="text"
                value={resName}
                onChange={(e) => setResName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
                Role
              </span>
              <select
                value={resRole}
                onChange={(e) => setResRole(e.target.value as Role)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
              >
                <option value="student">Student</option>
                <option value="tutor">Resident Tutor</option>
                <option value="supervisor">Hostel Supervisor</option>
              </select>
            </label>

            {resRole === 'student' ? (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
                      Block
                    </span>
                    <select
                      value={resBlock}
                      onChange={(e) => setResBlock(e.target.value as BlockName)}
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
                      value={resRoom}
                      onChange={(e) => setResRoom(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-200">
                      Register No.
                    </span>
                    <input
                      type="text"
                      value={resRegNo}
                      onChange={(e) => setResRegNo(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-2.5 py-1.5 text-[12.5px] text-[#0F172A] dark:text-slate-100 uppercase outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-200">
                      Dept &amp; Sec
                    </span>
                    <input
                      type="text"
                      value={resDeptSec}
                      onChange={(e) => setResDeptSec(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-2.5 py-1.5 text-[12.5px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-200">
                      Age
                    </span>
                    <input
                      type="number"
                      min={10}
                      max={99}
                      value={resAge}
                      onChange={(e) => setResAge(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-2.5 py-1.5 text-[12.5px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-200">
                      Blood group
                    </span>
                    <select
                      value={resBlood}
                      onChange={(e) => setResBlood(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-2 py-1.5 text-[12.5px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                    >
                      {BLOOD_GROUP_OPTIONS.map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className="text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-200">
                    Address
                  </span>
                  <input
                    type="text"
                    value={resAddress}
                    onChange={(e) => setResAddress(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-2.5 py-1.5 text-[12.5px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-indigo-100/70 dark:border-indigo-500/20 bg-indigo-50/50 dark:bg-indigo-950/35 p-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-[#0F172A] dark:text-slate-200">
                      Parent name
                    </span>
                    <input
                      type="text"
                      value={resParentName}
                      onChange={(e) => setResParentName(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[12px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-[#0F172A] dark:text-slate-200">
                      Parent phone
                    </span>
                    <input
                      type="tel"
                      value={resParentPhone}
                      onChange={(e) => setResParentPhone(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[12px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
                    />
                  </label>
                </div>
              </>
            ) : (
              <label className="block space-y-1">
                <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
                  Department
                </span>
                <input
                  type="text"
                  value={resDeptSec}
                  onChange={(e) => setResDeptSec(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                />
              </label>
            )}

            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
                Phone
              </span>
              <input
                type="text"
                value={resPhone}
                onChange={(e) => setResPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
              />
            </label>

            <button
              type="submit"
              className="w-full rounded-xl bg-[#0F172A] dark:bg-indigo-600 py-2.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-indigo-500 cursor-pointer"
            >
              Save account
            </button>

            {editingUser.uid !== profile.uid && (
              <button
                type="button"
                onClick={() =>
                  setPendingDelete({
                    kind: 'resident',
                    uid: editingUser.uid,
                    role: editingUser.role,
                    label: editingUser.name,
                  })
                }
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/35 py-2 text-[12.5px] font-semibold text-[#BE123C] dark:text-rose-400 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/60 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remove account</span>
              </button>
            )}
          </form>
        )}
      </DetailModal>

      {/* Leave Detail Pop-up */}
      <DetailModal
        open={inspectorMode?.kind === 'leave' && Boolean(viewingLeave)}
        onClose={() => setInspectorMode(null)}
        title={viewingLeave ? `Leave ${viewingLeave.id}` : undefined}
        headerRight={viewingLeave ? <StatusPill status={viewingLeave.stage} /> : undefined}
      >
        {viewingLeave && (
          <div>
            <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Student</dt>
                <dd className="text-right font-semibold text-[#0F172A] dark:text-slate-100">
                  {viewingLeave.studentName} ({viewingLeave.studentId})
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Dates</dt>
                <dd className="font-semibold text-[#0F172A] dark:text-slate-100 tabular-nums">
                  {formatDateRange(viewingLeave.fromDate, viewingLeave.returnDate)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Destination</dt>
                <dd className="text-right font-semibold text-[#0F172A] dark:text-slate-100">
                  {viewingLeave.destination}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Reason</dt>
                <dd className="text-right font-semibold text-[#0F172A] dark:text-slate-100">
                  {viewingLeave.reason}
                </dd>
              </div>
              {(viewingLeave.parentName || viewingLeave.parentPhone) && (
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">Parent</dt>
                  <dd className="text-right font-semibold text-[#0F172A] dark:text-slate-100">
                    {viewingLeave.parentName || 'Guardian'}
                    {viewingLeave.parentPhone && (
                      <span className="block text-[11.5px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                        {viewingLeave.parentPhone}
                      </span>
                    )}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Parent consent</dt>
                <dd className="text-right font-semibold">
                  {viewingLeave.parentApproved ||
                  viewingLeave.stage === 'Tutor review' ||
                  viewingLeave.stage === 'Warden' ||
                  viewingLeave.stage === 'Approved' ? (
                    <span className="text-[#065F46] dark:text-emerald-400">Confirmed</span>
                  ) : (
                    <span className="text-[#9A3412] dark:text-amber-300">Pending</span>
                  )}
                </dd>
              </div>
            </dl>
            {viewingLeave.tutorNote && (
              <p className="mt-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3 text-[12px] text-slate-600 dark:text-slate-300">
                {viewingLeave.tutorNote}
              </p>
            )}
            <button
              type="button"
              onClick={() =>
                setPendingDelete({
                  kind: 'leave',
                  id: viewingLeave.id,
                  label: `${viewingLeave.id} • ${viewingLeave.studentName}`,
                })
              }
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/35 py-2 text-[12.5px] font-semibold text-[#BE123C] dark:text-rose-400 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/60 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete leave request</span>
            </button>
          </div>
        )}
      </DetailModal>

      {/* Issue Edit Pop-up */}
      <DetailModal
        open={inspectorMode?.kind === 'issue' && Boolean(activeIssue)}
        onClose={() => setInspectorMode(null)}
        title={activeIssue ? `Issue ${activeIssue.id}` : undefined}
        headerRight={activeIssue ? <StatusPill status={activeIssue.status} /> : undefined}
      >
        {activeIssue && (
          <form onSubmit={handleSaveIssue} className="space-y-4">
            <div className="space-y-1">
              <p className="text-[12.5px] font-semibold text-[#0F172A] dark:text-slate-200">
                Fault
              </p>
              <p className="text-[13.5px] text-slate-600 dark:text-slate-300">
                {activeIssue.title} [{activeIssue.location}]
              </p>
              <p className="text-[12px] text-slate-400 dark:text-slate-500">
                Reported by {activeIssue.reportedByName} ({activeIssue.reportedById})
              </p>
            </div>

            <label className="block space-y-1.5">
              <span className="text-[12.5px] font-semibold text-[#0F172A] dark:text-slate-200">
                Technician
              </span>
              <div className="relative">
                <select
                  value={draftTech}
                  onChange={(e) => setDraftTech(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 pr-9 text-[13.5px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 cursor-pointer"
                >
                  {techOptions.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
              </div>
            </label>

            <label className="block space-y-1.5">
              <span className="text-[12.5px] font-semibold text-[#0F172A] dark:text-slate-200">
                Status
              </span>
              <div className="relative">
                <select
                  value={draftStatus}
                  onChange={(e) => {
                    setDraftStatus(e.target.value as RepairStatus);
                    setOtpWarning(null);
                  }}
                  className="w-full appearance-none rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 pr-9 text-[13.5px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 cursor-pointer"
                >
                  <option value="Open">Open</option>
                  <option value="Scheduled">Scheduled</option>
                  <option value="Awaiting OTP">Awaiting OTP</option>
                  <option value="Resolved">Resolved</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
              </div>
            </label>

            <label className="block space-y-1.5">
              <span className="text-[12.5px] font-semibold text-[#0F172A] dark:text-slate-200">
                Visit window
              </span>
              <input
                type="text"
                value={draftWindow}
                onChange={(e) => setDraftWindow(e.target.value)}
                placeholder="Date / Time"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
              />
            </label>

            <div className="flex items-start gap-2 rounded-xl border border-transparent dark:border-indigo-500/25 bg-[#EEF2FF] dark:bg-indigo-500/15 px-3 py-2.5 text-[12px] font-medium text-[#3730A3] dark:text-indigo-300">
              <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} />
              <span>
                Student OTP required to resolve
                {activeIssue.otpCode && activeIssue.status !== 'Resolved'
                  ? ` • Code: ${activeIssue.otpCode}`
                  : ''}
              </span>
            </div>

            {otpWarning && (
              <p className="rounded-xl border border-rose-200/70 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/45 px-3 py-2 text-[12px] font-medium text-[#BE123C] dark:text-rose-300">
                {otpWarning}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-[#0F172A] dark:bg-indigo-600 py-3 text-[13.5px] font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-indigo-500 cursor-pointer"
            >
              Save update
            </button>

            <button
              type="button"
              onClick={() =>
                setPendingDelete({
                  kind: 'issue',
                  id: activeIssue.id,
                  title: activeIssue.title,
                  label: `${activeIssue.id} • ${activeIssue.title}`,
                })
              }
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/35 py-2 text-[12.5px] font-semibold text-[#BE123C] dark:text-rose-400 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/60 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete issue</span>
            </button>
          </form>
        )}
      </DetailModal>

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

      <ConfirmDeleteModal
        open={Boolean(pendingDelete)}
        title={
          pendingDelete?.kind === 'issue'
            ? 'Delete repair issue?'
            : pendingDelete?.kind === 'leave'
              ? 'Delete leave request?'
              : pendingDelete?.kind === 'resident'
                ? pendingDelete.role === 'student'
                  ? 'Delete student account?'
                  : 'Delete user account?'
                : pendingDelete?.kind === 'staffInvite'
                  ? 'Remove staff authorization?'
                  : pendingDelete?.kind === 'tech'
                    ? 'Delete technician?'
                    : 'Delete circular?'
        }
        description={
          pendingDelete?.kind === 'resident' && pendingDelete.role === 'student'
            ? `This will permanently remove ${pendingDelete.label}'s account and hostel enrollment so they cannot log in until re-enrolled.`
            : pendingDelete?.kind === 'resident'
              ? `This will permanently remove ${pendingDelete.label}'s account from UniTel.`
              : pendingDelete?.kind === 'staffInvite'
                ? `This will remove pre-authorization for ${pendingDelete.label}. Signed-up staff accounts stay active until removed separately.`
                : pendingDelete
                  ? `This will permanently delete "${pendingDelete.label}". This action cannot be undone.`
                  : ''
        }
        confirmLabel={
          pendingDelete?.kind === 'resident'
            ? 'Delete account'
            : pendingDelete?.kind === 'staffInvite'
              ? 'Remove invite'
              : pendingDelete?.kind === 'tech'
                ? 'Delete technician'
                : pendingDelete?.kind === 'circular'
                  ? 'Delete circular'
                  : pendingDelete?.kind === 'leave'
                    ? 'Delete leave'
                    : 'Delete issue'
        }
        loading={deletingItem}
        onCancel={() => {
          if (!deletingItem) setPendingDelete(null);
        }}
        onConfirm={handleExecuteDelete}
      />

      <MobileBottomNav
        ariaLabel="Hostel supervisor navigation"
        items={SUPERVISOR_NAV_ITEMS}
        activeId={section}
        onSelect={setSection}
      />
    </div>
  );
}
