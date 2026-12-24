import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  ChevronDown,
  Download,
  LogOut,
  Megaphone,
  Plus,
  Search,
  Shield,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  EnrolledStudentDraft,
  StaffInviteDraft,
} from '../../hooks/useUniTelFirestore';
import { downloadCsv } from '../../lib/csv';
import {
  DAYS_OF_WEEK,
  formatDateRange,
  formatShortDate,
  isoFromToday,
} from '../../lib/dates';
import { ALLOWED_EMAIL_DOMAIN, isAdminEmail, isAllowedEmail } from '../../lib/firebase';
import {
  BLOCK_OPTIONS,
  BLOOD_GROUP_OPTIONS,
  type AuditCategory,
  type AuditLog,
  type BlockName,
  type Circular,
  type DayMessMenu,
  type EnrolledStudent,
  type LeaveRequest,
  type LeaveStage,
  type ManagementSection,
  type RepairIssue,
  type RepairStatus,
  type Role,
  type StaffInvite,
  type StudentRequest,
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
import { EnrollStudentModal } from './EnrollStudentModal';

interface ManagementViewProps {
  profile: UserProfile;
  users: UserProfile[];
  enrolledStudents: EnrolledStudent[];
  staffInvites: StaffInvite[];
  auditLogs: AuditLog[];
  technicians: Technician[];
  leaveRequests: LeaveRequest[];
  repairs: RepairIssue[];
  weeklyMenu: DayMessMenu[];
  circulars: Circular[];
  onEnrollStudent: (draft: EnrolledStudentDraft) => Promise<EnrolledStudent>;
  onUpdateEnrolledStudent: (
    studentKey: string,
    updates: Partial<Omit<EnrolledStudentDraft, 'email'>>,
  ) => Promise<void>;
  onDeleteEnrolledStudent: (studentKey: string) => Promise<void>;
  onInviteStaffMember: (draft: StaffInviteDraft) => Promise<StaffInvite>;
  onDeleteStaffInvite: (staffKey: string) => Promise<void>;
  onUpdateUserRecord: (
    targetUid: string,
    updates: Partial<Omit<UserProfile, 'uid' | 'email' | 'messAutoPauseEnabled'>>,
  ) => Promise<void>;
  onDeleteUserRecord: (targetUid: string) => Promise<void>;
  onAddTechnician: (payload: Omit<Technician, 'id'>) => Promise<Technician>;
  onDeleteTechnician: (techId: string) => Promise<void>;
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
  onUpdateDayMenu: (
    day: DayMessMenu['day'],
    meals: Pick<DayMessMenu, 'breakfast' | 'lunch' | 'snacks' | 'dinner'>,
  ) => Promise<void>;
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

type PendingDelete =
  | { kind: 'enrolledStudent'; id: string; label: string }
  | { kind: 'staffInvite'; id: string; label: string }
  | { kind: 'userAccount'; uid: string; role: Role; label: string }
  | { kind: 'tech'; id: string; label: string }
  | { kind: 'leave'; id: string; label: string }
  | { kind: 'issue'; id: string; label: string }
  | { kind: 'circular'; id: string; label: string };

type ModalTarget =
  | { kind: 'student'; id: string }
  | { kind: 'leave'; id: string }
  | { kind: 'issue'; id: string };

const MGMT_NAV_ITEMS: readonly NavItemConfig<ManagementSection>[] = [
  { id: 'overview', label: 'Reports & Overview', mobileLabel: 'Overview', icon: BarChart3 },
  { id: 'activity', label: 'Activity Log', mobileLabel: 'Activity', icon: Activity },
  { id: 'people', label: 'People & Access', mobileLabel: 'People', icon: Users },
  { id: 'operations', label: 'Operations', mobileLabel: 'Ops', icon: SlidersHorizontal },
  { id: 'circulars', label: 'Circulars', mobileLabel: 'Notices', icon: Megaphone },
];

const SECTION_META: Record<ManagementSection, { breadcrumb: string; subtitle: string }> = {
  overview: {
    breadcrumb: 'Reports & Overview',
    subtitle: 'Live occupancy, leave roll-call, maintenance load, and CSV exports',
  },
  activity: {
    breadcrumb: 'Activity Log',
    subtitle: 'Chronological audit trail across students, tutors, and supervisors',
  },
  people: {
    breadcrumb: 'People & Access',
    subtitle: 'Enroll students, authorize Resident Tutors & Supervisors, and manage technicians',
  },
  operations: {
    breadcrumb: 'Operations',
    subtitle: 'Review leave requests, dispatch repairs, and update weekly mess menus',
  },
  circulars: {
    breadcrumb: 'Circulars & Alerts',
    subtitle: 'Broadcast announcements and block outage alerts across campus',
  },
};

function roleDisplay(role: Role): string {
  switch (role) {
    case 'management':
      return 'Management';
    case 'supervisor':
      return 'Hostel Supervisor';
    case 'tutor':
      return 'Resident Tutor';
    default:
      return 'Student';
  }
}

function roleTextTone(role: Role): string {
  switch (role) {
    case 'management':
      return 'text-[#3730A3] dark:text-indigo-300';
    case 'supervisor':
      return 'text-[#0F766E] dark:text-teal-300';
    case 'tutor':
      return 'text-[#B45309] dark:text-amber-300';
    default:
      return 'text-slate-600 dark:text-slate-400';
  }
}

export function ManagementView({
  profile,
  users,
  enrolledStudents,
  staffInvites,
  auditLogs,
  technicians,
  leaveRequests,
  repairs,
  weeklyMenu,
  circulars,
  onEnrollStudent,
  onUpdateEnrolledStudent,
  onDeleteEnrolledStudent,
  onInviteStaffMember,
  onDeleteStaffInvite,
  onUpdateUserRecord,
  onDeleteUserRecord,
  onAddTechnician,
  onDeleteTechnician,
  onUpdateLeaveStage,
  onDeleteLeaveRequest,
  onUpdateRepairIssue,
  onDeleteRepairIssue,
  onUpdateDayMenu,
  onAddCircular,
  onDeleteCircular,
  studentRequests,
  onApproveStudentRequest,
  onDeclineStudentRequest,
  onSwitchPortal,
  onOpenProfile,
  onSignOut,
  onToast,
}: ManagementViewProps) {
  const [section, setSection] = useState<ManagementSection>('overview');
  const [peopleFilter, setPeopleFilter] = useState<'students' | 'staff' | 'techs'>(
    'students',
  );
  const [opsTab, setOpsTab] = useState<'leaves' | 'repairs' | 'mess'>('leaves');

  // Modals
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [circularModalOpen, setCircularModalOpen] = useState(false);
  const [modalTarget, setModalTarget] = useState<ModalTarget | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Filters
  const [studentBlockFilter, setStudentBlockFilter] = useState<'All' | BlockName>('All');
  const [studentSearch, setStudentSearch] = useState('');
  const [logRoleFilter, setLogRoleFilter] = useState<'All' | Role>('All');
  const [logCategoryFilter, setLogCategoryFilter] = useState<'All' | AuditCategory>('All');
  const [logDateFilter, setLogDateFilter] = useState<'all' | 'today' | 'week'>('all');
  const [logSearch, setLogSearch] = useState('');
  const [leaveFilter, setLeaveFilter] = useState<string>('All');
  const [leaveSearch, setLeaveSearch] = useState('');
  const [repairBlockFilter, setRepairBlockFilter] = useState<'All' | BlockName>('All');
  const [repairStatusFilter, setRepairStatusFilter] = useState<'All' | RepairStatus>('All');
  const [repairSearch, setRepairSearch] = useState('');

  // Staff authorization form
  const [staffEmail, setStaffEmail] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffId, setStaffId] = useState('');
  const [staffRole, setStaffRole] = useState<'tutor' | 'supervisor'>('tutor');
  const [staffDept, setStaffDept] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [savingStaff, setSavingStaff] = useState(false);

  // Technician form
  const [techName, setTechName] = useState('');
  const [techSpecialty, setTechSpecialty] = useState('');
  const [techPhone, setTechPhone] = useState('');

  // Student bio edit modal state
  const editingStudent =
    modalTarget?.kind === 'student'
      ? enrolledStudents.find((s) => s.id === modalTarget.id) ?? null
      : null;
  const [editName, setEditName] = useState('');
  const [editRegNo, setEditRegNo] = useState('');
  const [editDeptSec, setEditDeptSec] = useState('');
  const [editAge, setEditAge] = useState('19');
  const [editBlood, setEditBlood] = useState('O+');
  const [editBlock, setEditBlock] = useState<BlockName>('A1');
  const [editRoom, setEditRoom] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editParentName, setEditParentName] = useState('');
  const [editParentPhone, setEditParentPhone] = useState('');
  const [savingStudentEdit, setSavingStudentEdit] = useState(false);

  useEffect(() => {
    if (editingStudent) {
      setEditName(editingStudent.name);
      setEditRegNo(editingStudent.registerNo);
      setEditDeptSec(editingStudent.deptAndSec);
      setEditAge(String(editingStudent.age));
      setEditBlood(editingStudent.bloodGroup);
      setEditBlock(editingStudent.block);
      setEditRoom(editingStudent.room);
      setEditAddress(editingStudent.address);
      setEditPhone(editingStudent.phone);
      setEditParentName(editingStudent.parentName);
      setEditParentPhone(editingStudent.parentPhone);
    }
  }, [editingStudent?.id]);

  // Leave inspector modal state
  const activeLeave =
    modalTarget?.kind === 'leave'
      ? leaveRequests.find((l) => l.id === modalTarget.id) ?? null
      : null;
  const [leaveNote, setLeaveNote] = useState('');
  useEffect(() => {
    if (activeLeave) {
      setLeaveNote(activeLeave.tutorNote ?? '');
    }
  }, [activeLeave?.id]);

  // Repair inspector modal state
  const activeIssue =
    modalTarget?.kind === 'issue'
      ? repairs.find((r) => r.id === modalTarget.id) ?? null
      : null;
  const [issueStatus, setIssueStatus] = useState<RepairStatus>('Open');
  const [issueTech, setIssueTech] = useState('Unassigned');
  const [issueWindow, setIssueWindow] = useState('');
  useEffect(() => {
    if (activeIssue) {
      setIssueStatus(activeIssue.status);
      setIssueTech(activeIssue.technician ?? 'Unassigned');
      setIssueWindow(activeIssue.visitWindow ?? '');
    }
  }, [
    activeIssue?.id,
    activeIssue?.status,
    activeIssue?.technician,
    activeIssue?.visitWindow,
  ]);

  // Mess menu editor
  const [editDay, setEditDay] = useState<DayMessMenu['day']>('Mon');
  const currentMenuDay = weeklyMenu.find((m) => m.day === editDay) ?? null;
  const selectedDayInfo =
    DAYS_OF_WEEK.find((d) => d.day === editDay) ?? DAYS_OF_WEEK[0];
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

  const today = isoFromToday(0);
  const weekCutoff = isoFromToday(-7);

  // Roster & Analytics derivations (strictly excluding Management account from student counts)
  const cleanEnrolledStudents = useMemo(
    () => enrolledStudents.filter((s) => !isAdminEmail(s.email)),
    [enrolledStudents],
  );

  const signedInEmails = useMemo(
    () => new Set(users.map((u) => u.email.trim().toLowerCase())),
    [users],
  );

  const activeStudentsCount = useMemo(
    () =>
      cleanEnrolledStudents.filter((s) => signedInEmails.has(s.email.toLowerCase()))
        .length,
    [cleanEnrolledStudents, signedInEmails],
  );

  const awayTodayLeaves = useMemo(
    () =>
      leaveRequests.filter(
        (l) => l.stage === 'Approved' && l.fromDate <= today && l.returnDate >= today,
      ),
    [leaveRequests, today],
  );

  const pendingLeaveCount = useMemo(
    () =>
      leaveRequests.filter((l) => l.stage !== 'Approved' && l.stage !== 'Declined')
        .length,
    [leaveRequests],
  );

  const staffAccounts = useMemo(
    () => users.filter((u) => u.role === 'tutor' || u.role === 'supervisor'),
    [users],
  );

  const openRepairs = useMemo(
    () => repairs.filter((r) => r.status !== 'Resolved'),
    [repairs],
  );
  const resolvedRepairsCount = repairs.length - openRepairs.length;
  const repairResolutionRate =
    repairs.length > 0 ? Math.round((resolvedRepairsCount / repairs.length) * 100) : 0;

  const blockStats = useMemo(() => {
    return BLOCK_OPTIONS.map((block) => {
      const enrolled = cleanEnrolledStudents.filter((s) => s.block === block).length;
      const signedIn = cleanEnrolledStudents.filter(
        (s) => s.block === block && signedInEmails.has(s.email.toLowerCase()),
      ).length;
      const openTickets = openRepairs.filter((r) => r.block === block).length;
      return { block, enrolled, signedIn, openTickets };
    });
  }, [cleanEnrolledStudents, signedInEmails, openRepairs]);

  const maxBlockEnrolled = Math.max(1, ...blockStats.map((b) => b.enrolled));

  const leavePipelineStats = useMemo(() => {
    const stages: LeaveStage[] = [
      'Parent approval',
      'Tutor review',
      'Warden',
      'Approved',
      'Declined',
    ];
    return stages.map((stage) => ({
      stage,
      count: leaveRequests.filter((l) => l.stage === stage).length,
    }));
  }, [leaveRequests]);
  const maxLeaveStageCount = Math.max(1, ...leavePipelineStats.map((l) => l.count));

  const repairCategoryStats = useMemo(() => {
    const cats = ['Plumbing', 'Electrical', 'Carpentry', 'Other'] as const;
    return cats.map((cat) => {
      const total = repairs.filter((r) => r.category === cat).length;
      const open = repairs.filter(
        (r) => r.category === cat && r.status !== 'Resolved',
      ).length;
      return { category: cat, total, open };
    });
  }, [repairs]);
  const maxRepairCategoryCount = Math.max(1, ...repairCategoryStats.map((r) => r.total));

  const techOptions = useMemo(() => {
    const base = ['Unassigned'];
    for (const t of technicians) {
      base.push(`${t.name} (${t.specialty})`);
    }
    return base;
  }, [technicians]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return cleanEnrolledStudents.filter((s) => {
      if (studentBlockFilter !== 'All' && s.block !== studentBlockFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.registerNo.toLowerCase().includes(q) ||
        s.deptAndSec.toLowerCase().includes(q) ||
        s.room.toLowerCase().includes(q)
      );
    });
  }, [cleanEnrolledStudents, studentBlockFilter, studentSearch]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (logRoleFilter !== 'All' && log.actorRole !== logRoleFilter) return false;
      if (logCategoryFilter !== 'All' && log.category !== logCategoryFilter) return false;
      if (logDateFilter === 'today' && log.date !== today) return false;
      if (logDateFilter === 'week' && log.date < weekCutoff) return false;
      if (!q) return true;
      return (
        log.actorName.toLowerCase().includes(q) ||
        log.actorEmail.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        log.summary.toLowerCase().includes(q) ||
        (log.targetLabel ?? '').toLowerCase().includes(q)
      );
    });
  }, [
    auditLogs,
    logRoleFilter,
    logCategoryFilter,
    logDateFilter,
    logSearch,
    today,
    weekCutoff,
  ]);

  const filteredLeaves = useMemo(() => {
    const q = leaveSearch.trim().toLowerCase();
    return leaveRequests.filter((l) => {
      if (leaveFilter === 'Pending') {
        if (l.stage === 'Approved' || l.stage === 'Declined') return false;
      } else if (leaveFilter !== 'All' && l.stage !== leaveFilter) {
        return false;
      }
      if (!q) return true;
      return (
        l.id.toLowerCase().includes(q) ||
        l.studentName.toLowerCase().includes(q) ||
        l.studentId.toLowerCase().includes(q) ||
        l.destination.toLowerCase().includes(q)
      );
    });
  }, [leaveRequests, leaveFilter, leaveSearch]);

  const filteredRepairs = useMemo(() => {
    const q = repairSearch.trim().toLowerCase();
    return repairs.filter((r) => {
      if (repairBlockFilter !== 'All' && r.block !== repairBlockFilter) return false;
      if (repairStatusFilter !== 'All' && r.status !== repairStatusFilter) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q) ||
        r.reportedByName.toLowerCase().includes(q) ||
        (r.technician ?? '').toLowerCase().includes(q)
      );
    });
  }, [repairs, repairBlockFilter, repairStatusFilter, repairSearch]);

  // CSV Exports
  const exportStudentsCsv = () => {
    downloadCsv(
      `unitel-students-${today}.csv`,
      [
        'Register No',
        'Name',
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
        'Status',
        'Enrolled By',
        'Enrolled On',
      ],
      cleanEnrolledStudents.map((s) => [
        s.registerNo,
        s.name,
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
        signedInEmails.has(s.email.toLowerCase()) ? 'Active' : 'Pending login',
        s.enrolledByName,
        s.enrolledOn,
      ]),
    );
    onToast(`Exported ${cleanEnrolledStudents.length} student records.`);
  };

  const exportLeavesCsv = () => {
    downloadCsv(
      `unitel-leaves-${today}.csv`,
      [
        'Leave ID',
        'Student ID',
        'Student Name',
        'Room',
        'From Date',
        'Return Date',
        'Destination',
        'Reason',
        'Stage',
        'Parent Approved',
        'Parent Phone',
        'Tutor Note',
        'Submitted On',
      ],
      leaveRequests.map((l) => [
        l.id,
        l.studentId,
        l.studentName,
        l.studentRoom,
        l.fromDate,
        l.returnDate,
        l.destination,
        l.reason,
        l.stage,
        l.parentApproved ? 'Yes' : 'No',
        l.parentPhone ?? '',
        l.tutorNote ?? '',
        l.submittedOn,
      ]),
    );
    onToast(`Exported ${leaveRequests.length} leave requests.`);
  };

  const exportRepairsCsv = () => {
    downloadCsv(
      `unitel-repairs-${today}.csv`,
      [
        'Ticket ID',
        'Title',
        'Category',
        'Block',
        'Location',
        'Reported By',
        'Status',
        'Technician',
        'Visit Window',
        'Upvotes',
        'Created On',
      ],
      repairs.map((r) => [
        r.id,
        r.title,
        r.category,
        r.block,
        r.location,
        `${r.reportedByName} (${r.reportedById})`,
        r.status,
        r.technician ?? 'Unassigned',
        r.visitWindow ?? '',
        r.upvotes,
        r.createdOn,
      ]),
    );
    onToast(`Exported ${repairs.length} repair tickets.`);
  };

  const exportAuditLogsCsv = () => {
    downloadCsv(
      `unitel-activity-log-${today}.csv`,
      ['Log ID', 'Timestamp', 'Actor', 'Email', 'Role', 'Category', 'Action', 'Summary', 'Target'],
      filteredLogs.map((l) => [
        l.id,
        l.timestampLabel,
        l.actorName,
        l.actorEmail,
        roleDisplay(l.actorRole),
        l.category,
        l.action,
        l.summary,
        l.targetLabel ?? '',
      ]),
    );
    onToast(`Exported ${filteredLogs.length} activity records.`);
  };

  // Mutation handlers
  const handleInviteStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAllowedEmail(staffEmail)) {
      onToast(`Enter a valid ${ALLOWED_EMAIL_DOMAIN} email address.`, 'error');
      return;
    }
    if (isAdminEmail(staffEmail)) {
      onToast('Your Management account already holds full access.', 'error');
      return;
    }
    if (!staffName.trim() || !staffId.trim()) {
      onToast('Enter staff name and Staff ID.', 'error');
      return;
    }
    setSavingStaff(true);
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
      setStaffDept('');
      setStaffPhone('');
      onToast(`Authorized ${created.name} as ${roleDisplay(created.role)}.`);
    } catch (err) {
      const msg =
        err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : 'Could not authorize staff account.';
      onToast(msg, 'error');
    } finally {
      setSavingStaff(false);
    }
  };

  const handleAddTech = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!techName.trim() || !techSpecialty.trim()) {
      onToast('Enter technician name and specialty.', 'error');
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
      onToast('Could not add technician.', 'error');
    }
  };

  const handleSaveStudentEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    setSavingStudentEdit(true);
    try {
      await onUpdateEnrolledStudent(editingStudent.id, {
        name: editName.trim() || editingStudent.name,
        registerNo: editRegNo.trim() || editingStudent.registerNo,
        deptAndSec: editDeptSec.trim() || editingStudent.deptAndSec,
        age: Number(editAge) || editingStudent.age,
        bloodGroup: editBlood,
        block: editBlock,
        room: editRoom.trim() || editingStudent.room,
        address: editAddress.trim() || editingStudent.address,
        phone: editPhone.trim(),
        parentName: editParentName.trim() || editingStudent.parentName,
        parentPhone: editParentPhone.trim() || editingStudent.parentPhone,
      });
      onToast(`Updated ${editName.trim() || editingStudent.name}.`);
      setModalTarget(null);
    } catch (err) {
      const msg =
        err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : 'Could not update student bio.';
      onToast(msg, 'error');
    } finally {
      setSavingStudentEdit(false);
    }
  };

  const handleSaveIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeIssue) return;
    if (issueStatus === 'Resolved' && activeIssue.status !== 'Resolved') {
      onToast('Set status to Awaiting OTP so the student confirms closure.', 'error');
      return;
    }
    try {
      await onUpdateRepairIssue(activeIssue.id, {
        status: issueStatus,
        visitWindow: issueWindow,
        technician: issueTech,
      });
      onToast(`Saved ${activeIssue.id} (${issueStatus}).`);
      setModalTarget(null);
    } catch {
      onToast('Could not save repair update.', 'error');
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
      onToast('Could not save mess menu.', 'error');
    }
  };

  const handleExecuteDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      if (pendingDelete.kind === 'enrolledStudent') {
        await onDeleteEnrolledStudent(pendingDelete.id);
        if (modalTarget?.kind === 'student' && modalTarget.id === pendingDelete.id) {
          setModalTarget(null);
        }
        onToast(`Removed student ${pendingDelete.label}.`);
      } else if (pendingDelete.kind === 'staffInvite') {
        await onDeleteStaffInvite(pendingDelete.id);
        onToast(`Removed staff authorization for ${pendingDelete.label}.`);
      } else if (pendingDelete.kind === 'userAccount') {
        await onDeleteUserRecord(pendingDelete.uid);
        onToast(`Deleted account ${pendingDelete.label}.`);
      } else if (pendingDelete.kind === 'tech') {
        await onDeleteTechnician(pendingDelete.id);
        onToast(`Removed technician ${pendingDelete.label}.`);
      } else if (pendingDelete.kind === 'leave') {
        await onDeleteLeaveRequest(pendingDelete.id);
        if (modalTarget?.kind === 'leave' && modalTarget.id === pendingDelete.id) {
          setModalTarget(null);
        }
        onToast(`Deleted leave ${pendingDelete.id}.`);
      } else if (pendingDelete.kind === 'issue') {
        await onDeleteRepairIssue(pendingDelete.id);
        if (modalTarget?.kind === 'issue' && modalTarget.id === pendingDelete.id) {
          setModalTarget(null);
        }
        onToast(`Deleted repair ${pendingDelete.id}.`);
      } else if (pendingDelete.kind === 'circular') {
        await onDeleteCircular(pendingDelete.id);
        onToast(`Removed circular ${pendingDelete.label}.`);
      }
      setPendingDelete(null);
    } catch {
      onToast('Could not delete record. Please try again.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const activeSectionMeta = SECTION_META[section];
  const hasLogFilters =
    logRoleFilter !== 'All' ||
    logCategoryFilter !== 'All' ||
    logDateFilter !== 'all' ||
    Boolean(logSearch.trim());
  const hasStudentFilters =
    studentBlockFilter !== 'All' || Boolean(studentSearch.trim());
  const hasRepairFilters =
    repairBlockFilter !== 'All' ||
    repairStatusFilter !== 'All' ||
    Boolean(repairSearch.trim());

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#F8FAFC] dark:bg-[#090D16] lg:flex-row">
      {/* Mobile top bar */}
      <MobileTopHeader
        onOpenProfile={onOpenProfile}
        onSignOut={onSignOut}
      />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col border-r border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex h-[72px] shrink-0 items-center border-b border-slate-200/80 dark:border-slate-800 px-5">
          <UniTelLogo size="md" showText />
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-3.5">
          <p className="mb-2 px-2.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            Console
          </p>
          <nav
            aria-label="Management console navigation"
            className="flex flex-col gap-1"
          >
            {MGMT_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#EEF2FF] dark:bg-indigo-500/15 font-semibold text-[#3730A3] dark:text-indigo-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-[#0F172A] dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-[17px] w-[17px] shrink-0" strokeWidth={1.9} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {onSwitchPortal && (
            <div className="mt-4 border-t border-slate-100 dark:border-slate-800 pt-3.5">
              <p className="mb-1.5 px-2.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                Portal views
              </p>
              <div className="grid grid-cols-1 gap-0.5">
                {(
                  [
                    { id: 'supervisor', label: 'Hostel Supervisor' },
                    { id: 'tutor', label: 'Resident Tutor' },
                    { id: 'student', label: 'Student' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSwitchPortal(p.id)}
                    className="group flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12.5px] font-medium text-slate-600 dark:text-slate-400 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-[#0F172A] dark:hover:text-slate-100 cursor-pointer"
                  >
                    <span>{p.label}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500 opacity-0 transition-opacity group-hover:opacity-100" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-slate-100 dark:border-slate-800 px-4 py-3">
          <div className="mb-2.5">
            <ThemeToggle variant="segmented" />
          </div>
          <button
            type="button"
            onClick={onOpenProfile}
            className="-mx-2 w-full rounded-xl p-2 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer"
          >
            <div className="flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 shrink-0 text-[#3730A3] dark:text-indigo-400" />
              <p className="truncate text-[13px] font-semibold text-[#0F172A] dark:text-slate-100">
                {profile.name}
              </p>
            </div>
            <p className="mt-0.5 text-[11.5px] text-slate-500 dark:text-slate-400">Management Admin</p>
            <p className="mt-0.5 truncate text-[11px] text-slate-400 dark:text-slate-500">{profile.email}</p>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2 text-[12.5px] font-semibold text-slate-700 dark:text-slate-200 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/70 hover:text-[#0F172A] dark:hover:text-slate-100 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract: Breadcrumb trail left, 2 primary actions right */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3.5 sm:px-7 lg:h-[72px] lg:flex-nowrap lg:py-0">
          <div className="min-w-0">
            <h1 className="truncate text-[17px] font-bold tracking-[-0.02em] text-[#0F172A] dark:text-slate-100 sm:text-[20px]">
              <span className="font-medium text-slate-400 dark:text-slate-500">Management / </span>
              {activeSectionMeta.breadcrumb}
            </h1>
            <p className="mt-0.5 truncate text-[12px] text-slate-500 dark:text-slate-400">
              {activeSectionMeta.subtitle}
            </p>
          </div>
          <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
            <button
              type="button"
              onClick={() => setEnrollOpen(true)}
              className="inline-flex flex-1 sm:flex-initial min-h-[38px] items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-[12.5px] font-semibold text-[#0F172A] dark:text-slate-100 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/70 sm:px-3.5 sm:py-2 cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Add student</span>
            </button>
            <button
              type="button"
              onClick={() => setCircularModalOpen(true)}
              className="inline-flex flex-1 sm:flex-initial min-h-[38px] items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-[#0F172A] dark:bg-indigo-600 px-3 py-1.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-indigo-500 sm:px-3.5 sm:py-2 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.4} />
              <span>Post circular</span>
            </button>
          </div>
        </div>

        <main className="flex-1 p-4 pb-24 sm:p-7 lg:pb-7">
          {section === 'overview' && (
            <div className="space-y-6">
              {/* 4-Card KPI Strip */}
              <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                <button
                  type="button"
                  onClick={() => {
                    setSection('people');
                    setPeopleFilter('students');
                  }}
                  className="rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left transition-colors hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer"
                >
                  <p className="text-[12px] font-medium text-slate-500 dark:text-slate-400">
                    Enrolled students
                  </p>
                  <p className="mt-1.5 text-[24px] font-bold tracking-[-0.02em] text-[#0F172A] dark:text-slate-100 tabular-nums">
                    {cleanEnrolledStudents.length}
                  </p>
                  <p className="mt-1 text-[11.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {activeStudentsCount} signed in ·{' '}
                    {cleanEnrolledStudents.length > 0
                      ? Math.round(
                          (activeStudentsCount / cleanEnrolledStudents.length) * 100,
                        )
                      : 0}
                    % active
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSection('people');
                    setPeopleFilter('staff');
                  }}
                  className="rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left transition-colors hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer"
                >
                  <p className="text-[12px] font-medium text-slate-500 dark:text-slate-400">
                    Tutors &amp; Supervisors
                  </p>
                  <p className="mt-1.5 text-[24px] font-bold tracking-[-0.02em] text-[#0F172A] dark:text-slate-100 tabular-nums">
                    {staffAccounts.length}
                  </p>
                  <p className="mt-1 text-[11.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {staffInvites.length} authorized · {technicians.length} technicians
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSection('operations');
                    setOpsTab('leaves');
                  }}
                  className="rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left transition-colors hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer"
                >
                  <p className="text-[12px] font-medium text-slate-500 dark:text-slate-400">
                    Away on leave today
                  </p>
                  <p className="mt-1.5 text-[24px] font-bold tracking-[-0.02em] text-[#0F172A] dark:text-slate-100 tabular-nums">
                    {awayTodayLeaves.length}
                  </p>
                  <p className="mt-1 text-[11.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {pendingLeaveCount} awaiting review
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSection('operations');
                    setOpsTab('repairs');
                  }}
                  className="rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left transition-colors hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer"
                >
                  <p className="text-[12px] font-medium text-slate-500 dark:text-slate-400">Open repairs</p>
                  <p className="mt-1.5 text-[24px] font-bold tracking-[-0.02em] text-[#0F172A] dark:text-slate-100 tabular-nums">
                    {openRepairs.length}
                  </p>
                  <p className="mt-1 text-[11.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {repairResolutionRate}% resolved ({resolvedRepairsCount}/{repairs.length})
                  </p>
                </button>
              </div>

              {/* Quick Actions & CSV Report Exports */}
              <section className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                    Quick actions:
                  </span>
                  <button
                    type="button"
                    onClick={() => setEnrollOpen(true)}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-indigo-200 dark:border-indigo-500/35 bg-[#EEF2FF]/65 dark:bg-indigo-500/15 px-3 py-1.5 text-[12px] font-semibold text-[#3730A3] dark:text-indigo-300 hover:bg-[#EEF2FF] dark:hover:bg-indigo-500/25 cursor-pointer"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Enroll student</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSection('people');
                      setPeopleFilter('staff');
                    }}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-[12px] font-semibold text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>Add Tutor / Supervisor</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                    Export CSV:
                  </span>
                  <button
                    type="button"
                    onClick={exportStudentsCsv}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[12px] font-semibold text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Students</span>
                  </button>
                  <button
                    type="button"
                    onClick={exportLeavesCsv}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[12px] font-semibold text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Leaves</span>
                  </button>
                  <button
                    type="button"
                    onClick={exportRepairsCsv}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[12px] font-semibold text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Repairs</span>
                  </button>
                  <button
                    type="button"
                    onClick={exportAuditLogsCsv}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[12px] font-semibold text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Activity</span>
                  </button>
                </div>
              </section>

              {/* 2-Column Block Occupancy + Pipeline Reports */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-stretch">
                <section className="flex flex-col rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[16px] font-bold text-[#0F172A] dark:text-slate-100">
                      Block occupancy &amp; maintenance load
                    </h2>
                    <span className="text-[12px] font-medium text-slate-400 dark:text-slate-500 tabular-nums">
                      4 blocks
                    </span>
                  </div>
                  <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-slate-400">
                    Enrolled hostelers, active signed-in accounts, and open tickets per block.
                  </p>
                  <div className="mt-5 flex-1 space-y-4">
                    {blockStats.map((b) => {
                      const widthPct = Math.round((b.enrolled / maxBlockEnrolled) * 100);
                      return (
                        <div key={b.block} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-[13px]">
                            <span className="font-semibold text-[#0F172A] dark:text-slate-100">
                              Block {b.block}
                            </span>
                            <div className="flex items-center gap-2 text-[12px] text-slate-600 dark:text-slate-300 tabular-nums">
                              <span>
                                {b.enrolled} enrolled · {b.signedIn} active
                              </span>
                              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                                /
                              </span>
                              <span
                                className={
                                  b.openTickets > 0
                                    ? 'font-semibold text-[#D97706] dark:text-amber-400'
                                    : 'text-slate-400 dark:text-slate-500'
                                }
                              >
                                {b.openTickets} open
                              </span>
                            </div>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              className="h-full rounded-full bg-[#3730A3] dark:bg-indigo-500 transition-all"
                              style={{
                                width: `${b.enrolled > 0 ? Math.max(8, widthPct) : 0}%`,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="flex flex-col rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                  <h2 className="text-[16px] font-bold text-[#0F172A] dark:text-slate-100">
                    Leave pipeline &amp; repair breakdown
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-slate-400">
                    Current distribution across leave approval stages and repair categories.
                  </p>
                  <div className="mt-4 grid flex-1 grid-cols-1 gap-6 sm:grid-cols-2">
                    <div>
                      <p className="mb-2 text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                        Leave stages
                      </p>
                      <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
                        {leavePipelineStats.map((row) => (
                          <div key={row.stage} className="py-2">
                            <div className="flex items-center justify-between">
                              <dt className="text-slate-600 dark:text-slate-300">{row.stage}</dt>
                              <dd className="font-semibold text-[#0F172A] dark:text-slate-100 tabular-nums">
                                {row.count}
                              </dd>
                            </div>
                            <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                              <div
                                className="h-full rounded-full bg-[#3730A3]/75 dark:bg-indigo-400/80"
                                style={{
                                  width: `${row.count > 0 ? Math.max(6, Math.round((row.count / maxLeaveStageCount) * 100)) : 0}%`,
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </dl>
                    </div>
                    <div>
                      <p className="mb-2 text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                        Repairs by category
                      </p>
                      <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
                        {repairCategoryStats.map((row) => (
                          <div key={row.category} className="py-2">
                            <div className="flex items-center justify-between">
                              <dt className="text-slate-600 dark:text-slate-300">{row.category}</dt>
                              <dd className="font-semibold text-[#0F172A] dark:text-slate-100 tabular-nums">
                                {row.open} open / {row.total}
                              </dd>
                            </div>
                            <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                              <div
                                className="h-full rounded-full bg-slate-700 dark:bg-slate-400"
                                style={{
                                  width: `${row.total > 0 ? Math.max(6, Math.round((row.total / maxRepairCategoryCount) * 100)) : 0}%`,
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </dl>
                    </div>
                  </div>
                </section>
              </div>

              {/* Away Today + Recent Actions */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-stretch">
                <section className="overflow-hidden rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <div className="flex items-center justify-between px-5 py-4">
                    <div>
                      <h2 className="text-[16px] font-bold text-[#0F172A] dark:text-slate-100">
                        Students away on leave today
                      </h2>
                      <p className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400">
                        Approved outpasses active for {formatShortDate(today)}.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSection('operations');
                        setOpsTab('leaves');
                      }}
                      className="text-[12.5px] font-semibold text-[#3730A3] dark:text-indigo-400 hover:underline whitespace-nowrap cursor-pointer"
                    >
                      All leaves
                    </button>
                  </div>
                  {awayTodayLeaves.length === 0 ? (
                    <p className="border-t border-slate-100 dark:border-slate-800 px-5 py-8 text-center text-[13px] text-slate-500 dark:text-slate-400">
                      No students are away on approved leave today.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800">
                      {awayTodayLeaves.map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => setModalTarget({ kind: 'leave', id: l.id })}
                          className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left text-[13px] transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/50 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#0F172A] dark:text-slate-100">
                              {l.studentName} ·{' '}
                              <span className="font-normal text-slate-500 dark:text-slate-400">
                                Room {l.studentRoom}
                              </span>
                            </p>
                            <p className="text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
                              {l.destination} · Returns {formatShortDate(l.returnDate)}{' '}
                              {l.returnTime}
                            </p>
                          </div>
                          {l.parentPhone && (
                            <span className="shrink-0 text-[12px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                              {l.parentPhone}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                <section className="overflow-hidden rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <div className="flex items-center justify-between px-5 py-4">
                    <div>
                      <h2 className="text-[16px] font-bold text-[#0F172A] dark:text-slate-100">
                        Recent staff &amp; student actions
                      </h2>
                      <p className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400">
                        Live audit trail across all portals.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('activity')}
                      className="text-[12.5px] font-semibold text-[#3730A3] dark:text-indigo-400 hover:underline whitespace-nowrap cursor-pointer"
                    >
                      View full log
                    </button>
                  </div>
                  {auditLogs.length === 0 ? (
                    <p className="border-t border-slate-100 dark:border-slate-800 px-5 py-8 text-center text-[13px] text-slate-500 dark:text-slate-400">
                      Actions performed by tutors, supervisors, and students will appear here.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800">
                      {auditLogs.slice(0, 6).map((log) => (
                        <div key={log.id} className="px-5 py-3 text-[13px]">
                          <div className="flex items-center justify-between gap-2">
                            <p className="min-w-0 truncate font-semibold text-[#0F172A] dark:text-slate-100">
                              {log.actorName}{' '}
                              <span
                                className={`font-medium ${roleTextTone(log.actorRole)}`}
                              >
                                · {roleDisplay(log.actorRole)}
                              </span>{' '}
                              <span className="font-normal text-slate-500 dark:text-slate-400">
                                · {log.action}
                              </span>
                            </p>
                            <span className="shrink-0 text-[11.5px] text-slate-400 dark:text-slate-500 tabular-nums">
                              {log.timestampLabel}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[12px] text-slate-600 dark:text-slate-300">
                            {log.summary}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {section === 'activity' && (
            <section className="overflow-hidden rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div>
                  <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-slate-100">
                    Activity &amp; audit trail
                  </h2>
                  <p className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
                    Showing {filteredLogs.length} of {auditLogs.length} recorded actions
                  </p>
                </div>
                <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
                  <div className="relative">
                    <select
                      aria-label="Filter logs by timeframe"
                      value={logDateFilter}
                      onChange={(e) =>
                        setLogDateFilter(e.target.value as 'all' | 'today' | 'week')
                      }
                      className="w-full min-h-[40px] appearance-none rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 py-1.5 pl-3 pr-8 text-[12px] font-semibold text-slate-700 dark:text-slate-200 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 cursor-pointer"
                    >
                      <option value="all">Time: All</option>
                      <option value="today">Today</option>
                      <option value="week">Last 7 days</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                  </div>
                  <div className="relative">
                    <select
                      aria-label="Filter logs by role"
                      value={logRoleFilter}
                      onChange={(e) => setLogRoleFilter(e.target.value as 'All' | Role)}
                      className="w-full min-h-[40px] appearance-none rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 py-1.5 pl-3 pr-8 text-[12px] font-semibold text-slate-700 dark:text-slate-200 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 cursor-pointer"
                    >
                      <option value="All">Role: All</option>
                      <option value="tutor">Resident Tutor</option>
                      <option value="supervisor">Hostel Supervisor</option>
                      <option value="student">Student</option>
                      <option value="management">Management</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                  </div>
                  <div className="relative col-span-2 sm:col-span-1">
                    <select
                      aria-label="Filter logs by category"
                      value={logCategoryFilter}
                      onChange={(e) =>
                        setLogCategoryFilter(e.target.value as 'All' | AuditCategory)
                      }
                      className="w-full min-h-[40px] appearance-none rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 py-1.5 pl-3 pr-8 text-[12px] font-semibold text-slate-700 dark:text-slate-200 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 cursor-pointer"
                    >
                      <option value="All">Area: All</option>
                      <option value="directory">Directory</option>
                      <option value="leave">Leave</option>
                      <option value="repairs">Repairs</option>
                      <option value="mess">Mess</option>
                      <option value="circulars">Circulars</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                  </div>
                  <label className="relative col-span-2 block w-full sm:col-span-1 sm:w-44">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                    <input
                      type="text"
                      value={logSearch}
                      onChange={(e) => setLogSearch(e.target.value)}
                      placeholder="Filter activity..."
                      className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 py-1.5 pl-8 pr-3 text-[12.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                    />
                  </label>
                  {hasLogFilters && (
                    <button
                      type="button"
                      onClick={() => {
                        setLogRoleFilter('All');
                        setLogCategoryFilter('All');
                        setLogDateFilter('all');
                        setLogSearch('');
                      }}
                      className="min-h-[40px] rounded-xl px-2.5 py-1.5 text-[12px] font-semibold text-[#3730A3] dark:text-indigo-300 hover:bg-[#EEF2FF] dark:hover:bg-indigo-500/15 cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={exportAuditLogsCsv}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-[12px] font-semibold text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>CSV</span>
                  </button>
                </div>
              </div>

              {/* Mobile card list */}
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800 md:hidden">
                {filteredLogs.length === 0 ? (
                  <div className="px-4 py-10 text-center text-[13px] text-slate-500 dark:text-slate-400">
                    <p>No matching activity records found.</p>
                    {hasLogFilters && (
                      <button
                        type="button"
                        onClick={() => {
                          setLogRoleFilter('All');
                          setLogCategoryFilter('All');
                          setLogDateFilter('all');
                          setLogSearch('');
                        }}
                        className="mt-2 font-semibold text-[#3730A3] dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        Clear filters
                      </button>
                    )}
                  </div>
                ) : (
                  filteredLogs.map((log) => (
                    <div key={log.id} className="space-y-1.5 px-4 py-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[13.5px] font-semibold text-[#0F172A] dark:text-slate-100 leading-snug">
                          {log.action}
                        </p>
                        <span className="shrink-0 text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                          {log.timestampLabel}
                        </span>
                      </div>
                      <p className="text-[12.5px] text-slate-600 dark:text-slate-300">
                        {log.summary}
                      </p>
                      <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-[#0F172A] dark:text-slate-200">{log.actorName}</span>
                        {' · '}
                        <span className={`font-medium ${roleTextTone(log.actorRole)}`}>
                          {roleDisplay(log.actorRole)}
                        </span>
                        {' · '}
                        <span className="capitalize">{log.category}</span>
                        {log.targetLabel ? ` · Ref: ${log.targetLabel}` : ''}
                      </p>
                    </div>
                  ))
                )}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-left">
                  <thead>
                    <tr className="border-y border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                      <th className="px-5 py-2.5">Timestamp</th>
                      <th className="px-4 py-2.5">Actor</th>
                      <th className="px-4 py-2.5">Action</th>
                      <th className="px-5 py-2.5">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13px]">
                    {filteredLogs.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-5 py-10 text-center text-[13px] text-slate-500 dark:text-slate-400"
                        >
                          <p>No matching activity records found.</p>
                          {hasLogFilters && (
                            <button
                              type="button"
                              onClick={() => {
                                setLogRoleFilter('All');
                                setLogCategoryFilter('All');
                                setLogDateFilter('all');
                                setLogSearch('');
                              }}
                              className="mt-2 font-semibold text-[#3730A3] dark:text-indigo-400 hover:underline cursor-pointer"
                            >
                              Clear filters
                            </button>
                          )}
                        </td>
                      </tr>
                    ) : (
                      filteredLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                          <td className="px-5 py-2.5 text-[12px] text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                            {log.timestampLabel}
                          </td>
                          <td className="px-4 py-2.5">
                            <p className="font-semibold text-[#0F172A] dark:text-slate-100">{log.actorName}</p>
                            <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                              <span className={`font-medium ${roleTextTone(log.actorRole)}`}>
                                {roleDisplay(log.actorRole)}
                              </span>{' '}
                              · {log.actorEmail}
                            </p>
                          </td>
                          <td className="px-4 py-2.5 font-medium text-[#0F172A] dark:text-slate-100">
                            {log.action}
                            <span className="block text-[11.5px] font-normal capitalize text-slate-400 dark:text-slate-500">
                              {log.category}
                            </span>
                          </td>
                          <td className="px-5 py-2.5 text-slate-600 dark:text-slate-300">
                            {log.summary}
                            {log.targetLabel && (
                              <span className="block text-[11.5px] text-slate-400 dark:text-slate-500 tabular-nums">
                                Ref: {log.targetLabel}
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
          )}

          {section === 'people' && (
            <div className="space-y-5">
              <div className="grid w-full grid-cols-3 gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 sm:flex sm:w-fit sm:items-center">
                {(
                  [
                    {
                      id: 'students',
                      shortLabel: `Students (${cleanEnrolledStudents.length})`,
                      label: `Students (${cleanEnrolledStudents.length})`,
                    },
                    {
                      id: 'staff',
                      shortLabel: `Staff (${staffAccounts.length})`,
                      label: `Tutors & Supervisors (${staffAccounts.length})`,
                    },
                    {
                      id: 'techs',
                      shortLabel: `Techs (${technicians.length})`,
                      label: `Technicians (${technicians.length})`,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPeopleFilter(tab.id)}
                    className={`min-h-[40px] rounded-lg px-2 py-1.5 text-[12px] font-semibold whitespace-nowrap transition-colors sm:px-3.5 sm:text-[12.5px] cursor-pointer ${
                      peopleFilter === tab.id
                        ? 'bg-[#EEF2FF] dark:bg-indigo-500/15 text-[#3730A3] dark:text-indigo-300'
                        : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                    }`}
                  >
                    <span className="sm:hidden">{tab.shortLabel}</span>
                    <span className="hidden sm:inline">{tab.label}</span>
                  </button>
                ))}
              </div>

              {peopleFilter === 'students' && (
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

                  <section className="overflow-hidden rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
                    <div>
                      <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-slate-100">
                        Student hostel roster
                      </h2>
                      <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-slate-400">
                        Only students enrolled here can access the Student portal.
                      </p>
                    </div>
                    <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
                      <div className="relative col-span-2 sm:col-span-1">
                        <select
                          aria-label="Filter students by block"
                          value={studentBlockFilter}
                          onChange={(e) =>
                            setStudentBlockFilter(e.target.value as 'All' | BlockName)
                          }
                          className="w-full min-h-[40px] appearance-none rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 py-1.5 pl-3 pr-8 text-[12px] font-semibold text-slate-700 dark:text-slate-200 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 cursor-pointer"
                        >
                          <option value="All">Block: All</option>
                          {BLOCK_OPTIONS.map((b) => (
                            <option key={b} value={b}>
                              Block: {b}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                      </div>
                      <label className="relative col-span-2 block w-full sm:col-span-1 sm:w-48">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                        <input
                          type="text"
                          value={studentSearch}
                          onChange={(e) => setStudentSearch(e.target.value)}
                          placeholder="Search student..."
                          className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 py-1.5 pl-8 pr-3 text-[12.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={exportStudentsCsv}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-[12px] font-semibold text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>CSV</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEnrollOpen(true)}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#0F172A] dark:bg-indigo-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500 cursor-pointer"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        <span>Enroll</span>
                      </button>
                    </div>
                  </div>

                  {/* Mobile card list */}
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800 md:hidden">
                    {filteredStudents.length === 0 ? (
                      <div className="px-4 py-10 text-center text-[13px] text-slate-500 dark:text-slate-400">
                        {hasStudentFilters ? (
                          <>
                            <p>No students match the current filter.</p>
                            <button
                              type="button"
                              onClick={() => {
                                setStudentBlockFilter('All');
                                setStudentSearch('');
                              }}
                              className="mt-2 font-semibold text-[#3730A3] dark:text-indigo-400 hover:underline cursor-pointer"
                            >
                              Clear filters
                            </button>
                          </>
                        ) : (
                          <>
                            <p>No students enrolled yet.</p>
                            <button
                              type="button"
                              onClick={() => setEnrollOpen(true)}
                              className="mt-2 font-semibold text-[#3730A3] dark:text-indigo-400 hover:underline cursor-pointer"
                            >
                              + Enroll first student
                            </button>
                          </>
                        )}
                      </div>
                    ) : (
                      filteredStudents.map((s) => {
                        const active = signedInEmails.has(s.email.toLowerCase());
                        return (
                          <div key={s.id} className="space-y-2.5 px-4 py-3.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate text-[14px] font-semibold text-[#0F172A] dark:text-slate-100">
                                  {s.name}
                                </p>
                                <p className="truncate text-[12px] text-slate-500 dark:text-slate-400">
                                  {s.email}
                                </p>
                              </div>
                              <StatusPill
                                status={active ? 'Approved' : 'Scheduled'}
                                label={active ? 'Active' : 'Pending'}
                              />
                            </div>
                            <p className="text-[12.5px] text-slate-600 dark:text-slate-300 tabular-nums">
                              {s.registerNo} · {s.deptAndSec} · {s.block} Room {s.room}
                            </p>
                            {s.parentPhone && (
                              <p className="text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
                                Parent: {s.parentPhone}
                              </p>
                            )}
                            <div className="flex items-center justify-end gap-2 pt-0.5">
                              <button
                                type="button"
                                onClick={() => setModalTarget({ kind: 'student', id: s.id })}
                                className="inline-flex min-h-[38px] items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-1.5 text-[12.5px] font-semibold text-[#3730A3] dark:text-indigo-300 hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
                              >
                                Edit bio
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${s.name}`}
                                onClick={() =>
                                  setPendingDelete({
                                    kind: 'enrolledStudent',
                                    id: s.id,
                                    label: s.name,
                                  })
                                }
                                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full min-w-[680px] border-collapse text-left">
                      <thead>
                        <tr className="border-y border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                          <th className="px-5 py-2.5">Student &amp; email</th>
                          <th className="px-4 py-2.5">Reg No. &amp; Dept</th>
                          <th className="px-4 py-2.5">Block / Room</th>
                          <th className="px-4 py-2.5">Parent contact</th>
                          <th className="px-4 py-2.5">Status</th>
                          <th className="px-5 py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13px]">
                        {filteredStudents.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="px-5 py-10 text-center text-[13px] text-slate-500 dark:text-slate-400"
                            >
                              {hasStudentFilters ? (
                                <>
                                  <p>No students match the current filter.</p>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setStudentBlockFilter('All');
                                      setStudentSearch('');
                                    }}
                                    className="mt-2 font-semibold text-[#3730A3] dark:text-indigo-400 hover:underline cursor-pointer"
                                  >
                                    Clear filters
                                  </button>
                                </>
                              ) : (
                                <>
                                  <p>No students enrolled yet.</p>
                                  <button
                                    type="button"
                                    onClick={() => setEnrollOpen(true)}
                                    className="mt-2 font-semibold text-[#3730A3] dark:text-indigo-400 hover:underline cursor-pointer"
                                  >
                                    + Enroll first student
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        ) : (
                          filteredStudents.map((s) => {
                            const active = signedInEmails.has(s.email.toLowerCase());
                            return (
                              <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                                <td className="px-5 py-3">
                                  <p className="font-semibold text-[#0F172A] dark:text-slate-100">{s.name}</p>
                                  <p className="text-[12px] text-slate-500 dark:text-slate-400">{s.email}</p>
                                </td>
                                <td className="px-4 py-3 text-slate-600 dark:text-slate-300 tabular-nums">
                                  {s.registerNo} · {s.deptAndSec}
                                </td>
                                <td className="px-4 py-3 text-slate-600 dark:text-slate-300 tabular-nums">
                                  {s.block} · Room {s.room}
                                </td>
                                <td className="px-4 py-3 text-slate-500 dark:text-slate-400 tabular-nums">
                                  {s.parentPhone || '—'}
                                </td>
                                <td className="px-4 py-3">
                                  <StatusPill
                                    status={active ? 'Approved' : 'Scheduled'}
                                    label={active ? 'Active' : 'Pending login'}
                                  />
                                </td>
                                <td className="px-5 py-3 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setModalTarget({ kind: 'student', id: s.id })
                                      }
                                      className="text-[12.5px] font-semibold text-[#3730A3] dark:text-indigo-400 hover:underline cursor-pointer"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Delete ${s.name}`}
                                      onClick={() =>
                                        setPendingDelete({
                                          kind: 'enrolledStudent',
                                          id: s.id,
                                          label: s.name,
                                        })
                                      }
                                      className="inline-flex rounded-lg p-1.5 text-slate-400 dark:text-slate-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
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

              {peopleFilter === 'staff' && (
                <div className="space-y-6">
                  <section className="rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                    <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-slate-100">
                      Add Resident Tutor / Hostel Supervisor
                    </h2>
                    <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-slate-400">
                      Authorize any {ALLOWED_EMAIL_DOMAIN} email to sign into the Resident
                      Tutor or Hostel Supervisor portal, or update an existing user immediately.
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
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] uppercase text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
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
                        placeholder="Department (e.g., Block A2 / Hostel Admin)"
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
                          disabled={savingStaff}
                          className="rounded-xl bg-[#0F172A] dark:bg-indigo-600 px-4 py-2 text-[13px] font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500 whitespace-nowrap disabled:opacity-60 cursor-pointer"
                        >
                          {savingStaff ? 'Saving...' : 'Authorize'}
                        </button>
                      </div>
                    </form>

                    {staffInvites.length > 0 && (
                      <>
                        {/* Mobile card list */}
                        <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800 md:hidden">
                          {staffInvites.map((inv) => {
                            const active = signedInEmails.has(inv.email.toLowerCase());
                            return (
                              <div key={inv.id} className="space-y-2 py-3.5">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="truncate text-[14px] font-semibold text-[#0F172A] dark:text-slate-100">
                                      {inv.name}
                                    </p>
                                    <p className="truncate text-[12px] text-slate-500 dark:text-slate-400">
                                      {inv.email}
                                    </p>
                                  </div>
                                  <StatusPill
                                    status={active ? 'Approved' : 'Scheduled'}
                                    label={active ? 'Active' : 'Invited'}
                                  />
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-[12.5px] text-slate-600 dark:text-slate-300 tabular-nums">
                                    {inv.staffId} · {inv.department} · {roleDisplay(inv.role)}
                                  </p>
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
                                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>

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
                                const active = signedInEmails.has(inv.email.toLowerCase());
                                return (
                                  <tr key={inv.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                                    <td className="py-2.5 pr-4">
                                      <p className="font-semibold text-[#0F172A] dark:text-slate-100">{inv.name}</p>
                                      <p className="text-[12px] text-slate-500 dark:text-slate-400">{inv.email}</p>
                                    </td>
                                    <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300 tabular-nums">
                                      {inv.staffId} · {inv.department}
                                    </td>
                                    <td className="px-3 py-2.5 font-medium text-[#0F172A] dark:text-slate-100">
                                      {roleDisplay(inv.role)}
                                    </td>
                                    <td className="px-3 py-2.5">
                                      <StatusPill
                                        status={active ? 'Approved' : 'Scheduled'}
                                        label={active ? 'Active' : 'Invited'}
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
                                        className="inline-flex rounded-lg p-1.5 text-slate-400 dark:text-slate-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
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

                  <section className="overflow-hidden rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900">
                    <div className="px-4 py-4 sm:px-5">
                      <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-slate-100">
                        Signed-in accounts &amp; role permissions
                      </h2>
                      <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-slate-400">
                        Promote, demote, or remove active accounts across UniTel.
                      </p>
                    </div>

                    {/* Mobile card list */}
                    <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800 md:hidden">
                      {users.length === 0 ? (
                        <p className="px-4 py-8 text-center text-[13px] text-slate-500 dark:text-slate-400">
                          No signed-in accounts yet.
                        </p>
                      ) : (
                        users.map((u) => {
                          const isMgmtUser =
                            u.uid === profile.uid ||
                            u.role === 'management' ||
                            isAdminEmail(u.email);
                          return (
                            <div key={u.uid} className="space-y-2.5 px-4 py-3.5">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="truncate text-[14px] font-semibold text-[#0F172A] dark:text-slate-100">
                                    {u.name}
                                  </p>
                                  <p className="truncate text-[12px] text-slate-500 dark:text-slate-400">
                                    {u.email}
                                  </p>
                                </div>
                                {isMgmtUser && (
                                  <span className="shrink-0 text-[11.5px] font-semibold text-[#3730A3] dark:text-indigo-300">
                                    Protected
                                  </span>
                                )}
                              </div>
                              <p className="text-[12.5px] text-slate-600 dark:text-slate-300 tabular-nums">
                                {u.role === 'student' && !isMgmtUser
                                  ? `${u.collegeId} · ${u.block}-${u.room}`
                                  : `${u.collegeId} · ${u.department}`}
                              </p>
                              {isMgmtUser ? (
                                <p className="text-[12.5px] font-semibold text-[#3730A3] dark:text-indigo-300">
                                  Management (You)
                                </p>
                              ) : (
                                <div className="flex items-center gap-2 pt-0.5">
                                  <select
                                    aria-label={`Role for ${u.name}`}
                                    value={u.role}
                                    onChange={async (e) => {
                                      const nextRole = e.target.value as Role;
                                      try {
                                        await onUpdateUserRecord(u.uid, {
                                          role: nextRole,
                                        });
                                        onToast(
                                          `${u.name} updated to ${roleDisplay(nextRole)}.`,
                                        );
                                      } catch {
                                        onToast('Could not update role.', 'error');
                                      }
                                    }}
                                    className="min-h-[40px] flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-1.5 text-[12.5px] font-semibold text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 cursor-pointer"
                                  >
                                    <option value="student">Student</option>
                                    <option value="tutor">Resident Tutor</option>
                                    <option value="supervisor">Hostel Supervisor</option>
                                  </select>
                                  <button
                                    type="button"
                                    aria-label={`Delete account ${u.name}`}
                                    onClick={() =>
                                      setPendingDelete({
                                        kind: 'userAccount',
                                        uid: u.uid,
                                        role: u.role,
                                        label: u.name,
                                      })
                                    }
                                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>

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
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13px]">
                          {users.length === 0 ? (
                            <tr>
                              <td
                                colSpan={4}
                                className="px-5 py-8 text-center text-[13px] text-slate-500 dark:text-slate-400"
                              >
                                No signed-in accounts yet.
                              </td>
                            </tr>
                          ) : (
                            users.map((u) => {
                              const isMgmtUser =
                                u.uid === profile.uid ||
                                u.role === 'management' ||
                                isAdminEmail(u.email);
                              return (
                                <tr key={u.uid} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                                  <td className="px-5 py-3">
                                    <p className="font-semibold text-[#0F172A] dark:text-slate-100">{u.name}</p>
                                    <p className="text-[12px] text-slate-500 dark:text-slate-400">{u.email}</p>
                                  </td>
                                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300 tabular-nums">
                                    {u.role === 'student' && !isMgmtUser
                                      ? `${u.collegeId} · ${u.block}-${u.room}`
                                      : `${u.collegeId} · ${u.department}`}
                                  </td>
                                  <td className="px-4 py-3">
                                    {isMgmtUser ? (
                                      <span className="text-[12.5px] font-semibold text-[#3730A3] dark:text-indigo-300">
                                        Management (You)
                                      </span>
                                    ) : (
                                      <select
                                        aria-label={`Role for ${u.name}`}
                                        value={u.role}
                                        onChange={async (e) => {
                                          const nextRole = e.target.value as Role;
                                          try {
                                            await onUpdateUserRecord(u.uid, {
                                              role: nextRole,
                                            });
                                            onToast(
                                              `${u.name} updated to ${roleDisplay(nextRole)}.`,
                                            );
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
                                    )}
                                  </td>
                                  <td className="px-5 py-3 text-right">
                                    {!isMgmtUser ? (
                                      <button
                                        type="button"
                                        aria-label={`Delete account ${u.name}`}
                                        onClick={() =>
                                          setPendingDelete({
                                            kind: 'userAccount',
                                            uid: u.uid,
                                            role: u.role,
                                            label: u.name,
                                          })
                                        }
                                        className="inline-flex rounded-lg p-1.5 text-slate-400 dark:text-slate-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </button>
                                    ) : (
                                      <span className="text-[11.5px] font-medium text-slate-400 dark:text-slate-500">
                                        Protected
                                      </span>
                                    )}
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

              {peopleFilter === 'techs' && (
                <section className="rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                  <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-slate-100">
                    Maintenance technicians
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-slate-400">
                    Manage plumbers, electricians, and carpenters assigned to repair tickets.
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
                      placeholder="Specialty (e.g., Electrical)"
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
                  <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800">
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
                              {t.name} ·{' '}
                              <span className="font-normal text-slate-500 dark:text-slate-400">
                                {t.specialty}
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
              )}
            </div>
          )}

          {section === 'operations' && (
            <div className="space-y-5">
              <div className="grid w-full grid-cols-3 gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 sm:flex sm:w-fit sm:items-center">
                {(
                  [
                    {
                      id: 'leaves',
                      shortLabel: `Leaves (${leaveRequests.length})`,
                      label: `Leaves (${leaveRequests.length})`,
                    },
                    {
                      id: 'repairs',
                      shortLabel: `Repairs (${repairs.length})`,
                      label: `Repairs (${repairs.length})`,
                    },
                    {
                      id: 'mess',
                      shortLabel: 'Menu',
                      label: 'Weekly mess menu',
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setOpsTab(tab.id)}
                    className={`min-h-[40px] rounded-lg px-2 py-1.5 text-[12px] font-semibold whitespace-nowrap transition-colors sm:px-3.5 sm:text-[12.5px] cursor-pointer ${
                      opsTab === tab.id
                        ? 'bg-[#EEF2FF] dark:bg-indigo-500/15 text-[#3730A3] dark:text-indigo-300'
                        : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                    }`}
                  >
                    <span className="sm:hidden">{tab.shortLabel}</span>
                    <span className="hidden sm:inline">{tab.label}</span>
                  </button>
                ))}
              </div>

              {opsTab === 'leaves' && (
                <section className="overflow-hidden rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
                    <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-slate-100">
                      Leave requests register
                    </h2>
                    <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
                      <select
                        aria-label="Filter leaves by stage"
                        value={leaveFilter}
                        onChange={(e) => setLeaveFilter(e.target.value)}
                        className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-1.5 text-[12px] font-semibold text-slate-700 dark:text-slate-200 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 cursor-pointer"
                      >
                        <option value="All">Stage: All</option>
                        <option value="Pending">Pending only</option>
                        <option value="Parent approval">Parent approval</option>
                        <option value="Tutor review">Tutor review</option>
                        <option value="Warden">Warden</option>
                        <option value="Approved">Approved</option>
                        <option value="Declined">Declined</option>
                      </select>
                      <button
                        type="button"
                        onClick={exportLeavesCsv}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-[12px] font-semibold text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700/70 sm:order-last cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>CSV</span>
                      </button>
                      <label className="relative col-span-2 block w-full sm:col-span-1 sm:w-48">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                        <input
                          type="text"
                          value={leaveSearch}
                          onChange={(e) => setLeaveSearch(e.target.value)}
                          placeholder="Search leave..."
                          className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 py-1.5 pl-8 pr-3 text-[12.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Mobile card list */}
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800 md:hidden">
                    {filteredLeaves.length === 0 ? (
                      <div className="px-4 py-10 text-center text-[13px] text-slate-500 dark:text-slate-400">
                        <p>No matching leave requests.</p>
                        {(leaveFilter !== 'All' || leaveSearch.trim()) && (
                          <button
                            type="button"
                            onClick={() => {
                              setLeaveFilter('All');
                              setLeaveSearch('');
                            }}
                            className="mt-2 font-semibold text-[#3730A3] dark:text-indigo-400 hover:underline cursor-pointer"
                          >
                            Clear filters
                          </button>
                        )}
                      </div>
                    ) : (
                      filteredLeaves.map((l) => (
                        <div key={l.id} className="space-y-2.5 px-4 py-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-[14px] font-semibold text-[#0F172A] dark:text-slate-100">
                                {l.studentName}
                              </p>
                              <p className="text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
                                {l.id} · Room {l.studentRoom}
                              </p>
                            </div>
                            <StatusPill status={l.stage} />
                          </div>
                          <p className="text-[12.5px] text-slate-600 dark:text-slate-300 tabular-nums">
                            {formatDateRange(l.fromDate, l.returnDate)} · {l.destination}
                          </p>
                          <div className="flex items-center justify-end gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={() => setModalTarget({ kind: 'leave', id: l.id })}
                              className="inline-flex min-h-[38px] items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-1.5 text-[12.5px] font-semibold text-[#3730A3] dark:text-indigo-300 hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
                            >
                              Manage
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete leave ${l.id}`}
                              onClick={() =>
                                setPendingDelete({
                                  kind: 'leave',
                                  id: l.id,
                                  label: `${l.id} · ${l.studentName}`,
                                })
                              }
                              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full min-w-[640px] border-collapse text-left">
                      <thead>
                        <tr className="border-y border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                          <th className="px-5 py-2.5">Student</th>
                          <th className="px-4 py-2.5">Dates &amp; destination</th>
                          <th className="px-4 py-2.5">Stage</th>
                          <th className="px-5 py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13px]">
                        {filteredLeaves.length === 0 ? (
                          <tr>
                            <td
                              colSpan={4}
                              className="px-5 py-10 text-center text-[13px] text-slate-500 dark:text-slate-400"
                            >
                              <p>No matching leave requests.</p>
                              {(leaveFilter !== 'All' || leaveSearch.trim()) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setLeaveFilter('All');
                                    setLeaveSearch('');
                                  }}
                                  className="mt-2 font-semibold text-[#3730A3] dark:text-indigo-400 hover:underline cursor-pointer"
                                >
                                  Clear filters
                                </button>
                              )}
                            </td>
                          </tr>
                        ) : (
                          filteredLeaves.map((l) => (
                            <tr key={l.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                              <td className="px-5 py-3">
                                <p className="font-semibold text-[#0F172A] dark:text-slate-100">
                                  {l.studentName}
                                </p>
                                <p className="text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
                                  {l.id} · Room {l.studentRoom}
                                </p>
                              </td>
                              <td className="px-4 py-3 text-slate-600 dark:text-slate-300 tabular-nums">
                                {formatDateRange(l.fromDate, l.returnDate)} · {l.destination}
                              </td>
                              <td className="px-4 py-3">
                                <StatusPill status={l.stage} />
                              </td>
                              <td className="px-5 py-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setModalTarget({ kind: 'leave', id: l.id })
                                    }
                                    className="text-[12.5px] font-semibold text-[#3730A3] dark:text-indigo-400 hover:underline cursor-pointer"
                                  >
                                    Manage
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Delete leave ${l.id}`}
                                    onClick={() =>
                                      setPendingDelete({
                                        kind: 'leave',
                                        id: l.id,
                                        label: `${l.id} · ${l.studentName}`,
                                      })
                                    }
                                    className="inline-flex rounded-lg p-1.5 text-slate-400 dark:text-slate-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {opsTab === 'repairs' && (
                <section className="overflow-hidden rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
                    <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-slate-100">
                      Repair tickets ledger
                    </h2>
                    <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
                      <select
                        aria-label="Filter repairs by block"
                        value={repairBlockFilter}
                        onChange={(e) =>
                          setRepairBlockFilter(e.target.value as 'All' | BlockName)
                        }
                        className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-1.5 text-[12px] font-semibold text-slate-700 dark:text-slate-200 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 cursor-pointer"
                      >
                        <option value="All">Block: All</option>
                        {BLOCK_OPTIONS.map((b) => (
                          <option key={b} value={b}>
                            Block: {b}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Filter repairs by status"
                        value={repairStatusFilter}
                        onChange={(e) =>
                          setRepairStatusFilter(e.target.value as 'All' | RepairStatus)
                        }
                        className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-1.5 text-[12px] font-semibold text-slate-700 dark:text-slate-200 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 cursor-pointer"
                      >
                        <option value="All">Status: All</option>
                        <option value="Open">Open</option>
                        <option value="Scheduled">Scheduled</option>
                        <option value="Awaiting OTP">Awaiting OTP</option>
                        <option value="Resolved">Resolved</option>
                      </select>
                      <label className="relative col-span-2 block w-full sm:col-span-1 sm:w-44">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                        <input
                          type="text"
                          value={repairSearch}
                          onChange={(e) => setRepairSearch(e.target.value)}
                          placeholder="Search ticket..."
                          className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 py-1.5 pl-8 pr-3 text-[12.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={exportRepairsCsv}
                        className="col-span-2 inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-[12px] font-semibold text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700/70 sm:col-span-1 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>CSV</span>
                      </button>
                    </div>
                  </div>

                  {/* Mobile card list */}
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800 md:hidden">
                    {filteredRepairs.length === 0 ? (
                      <div className="px-4 py-10 text-center text-[13px] text-slate-500 dark:text-slate-400">
                        <p>No matching repair tickets.</p>
                        {hasRepairFilters && (
                          <button
                            type="button"
                            onClick={() => {
                              setRepairBlockFilter('All');
                              setRepairStatusFilter('All');
                              setRepairSearch('');
                            }}
                            className="mt-2 font-semibold text-[#3730A3] dark:text-indigo-400 hover:underline cursor-pointer"
                          >
                            Clear filters
                          </button>
                        )}
                      </div>
                    ) : (
                      filteredRepairs.map((issue) => (
                        <div key={issue.id} className="space-y-2.5 px-4 py-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[14px] font-semibold text-[#0F172A] dark:text-slate-100 leading-snug">
                                {issue.title}
                              </p>
                              <p className="text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
                                {issue.id} · {issue.location}
                              </p>
                            </div>
                            <StatusPill status={issue.status} />
                          </div>
                          <p className="text-[12.5px] text-slate-600 dark:text-slate-300">
                            {issue.reportedByName} ({issue.reportedById}) · Tech: {issue.technician || 'Unassigned'}
                          </p>
                          <div className="flex items-center justify-end gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={() => setModalTarget({ kind: 'issue', id: issue.id })}
                              className="inline-flex min-h-[38px] items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-1.5 text-[12.5px] font-semibold text-[#3730A3] dark:text-indigo-300 hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
                            >
                              Manage
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete issue ${issue.id}`}
                              onClick={() =>
                                setPendingDelete({
                                  kind: 'issue',
                                  id: issue.id,
                                  label: `${issue.id} · ${issue.title}`,
                                })
                              }
                              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full min-w-[640px] border-collapse text-left">
                      <thead>
                        <tr className="border-y border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                          <th className="px-5 py-2.5">Issue</th>
                          <th className="px-4 py-2.5">Location</th>
                          <th className="px-4 py-2.5">Status</th>
                          <th className="px-4 py-2.5">Technician</th>
                          <th className="px-5 py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[13px]">
                        {filteredRepairs.length === 0 ? (
                          <tr>
                            <td
                              colSpan={5}
                              className="px-5 py-10 text-center text-[13px] text-slate-500 dark:text-slate-400"
                            >
                              <p>No matching repair tickets.</p>
                              {hasRepairFilters && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRepairBlockFilter('All');
                                    setRepairStatusFilter('All');
                                    setRepairSearch('');
                                  }}
                                  className="mt-2 font-semibold text-[#3730A3] dark:text-indigo-400 hover:underline cursor-pointer"
                                >
                                  Clear filters
                                </button>
                              )}
                            </td>
                          </tr>
                        ) : (
                          filteredRepairs.map((issue) => (
                            <tr key={issue.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                              <td className="px-5 py-3">
                                <p className="font-semibold text-[#0F172A] dark:text-slate-100">
                                  {issue.id} · {issue.title}
                                </p>
                                <p className="text-[12px] text-slate-500 dark:text-slate-400">
                                  {issue.reportedByName} ({issue.reportedById})
                                </p>
                              </td>
                              <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{issue.location}</td>
                              <td className="px-4 py-3">
                                <StatusPill status={issue.status} />
                              </td>
                              <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                                {issue.technician || 'Unassigned'}
                              </td>
                              <td className="px-5 py-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setModalTarget({ kind: 'issue', id: issue.id })
                                    }
                                    className="text-[12.5px] font-semibold text-[#3730A3] dark:text-indigo-400 hover:underline cursor-pointer"
                                  >
                                    Manage
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Delete issue ${issue.id}`}
                                    onClick={() =>
                                      setPendingDelete({
                                        kind: 'issue',
                                        id: issue.id,
                                        label: `${issue.id} · ${issue.title}`,
                                      })
                                    }
                                    className="inline-flex rounded-lg p-1.5 text-slate-400 dark:text-slate-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {opsTab === 'mess' && (
                <section className="rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                  <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-slate-100">
                    Weekly mess menu editor
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-slate-400">
                    Separate items with commas. Saved menus sync live to students.
                  </p>
                  <div className="mt-4 grid grid-cols-7 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                    {DAYS_OF_WEEK.map((m) => (
                      <button
                        key={m.day}
                        type="button"
                        onClick={() => setEditDay(m.day)}
                        className={`min-h-[40px] rounded-lg py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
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
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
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
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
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
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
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
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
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
            </div>
          )}

          {section === 'circulars' && (
            <section className="overflow-hidden rounded-[16px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="flex items-center justify-between px-5 py-4">
                <div>
                  <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-slate-100">
                    Published circulars &amp; alerts ({circulars.length})
                  </h2>
                  <p className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400">
                    Notices published here appear immediately on student home feeds.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCircularModalOpen(true)}
                  className="text-[13px] font-semibold text-[#3730A3] dark:text-indigo-400 hover:underline whitespace-nowrap cursor-pointer"
                >
                  + New circular
                </button>
              </div>
              {circulars.length === 0 ? (
                <p className="border-t border-slate-100 dark:border-slate-800 px-5 py-10 text-center text-[13px] text-slate-500 dark:text-slate-400">
                  No circulars published yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800">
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
                          {c.subtitle} · {c.authorName} ({c.authorRole}) ·{' '}
                          {formatShortDate(c.date)}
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
                        className="rounded-lg p-2 text-slate-400 dark:text-slate-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-[#BE123C] dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </main>
      </div>

      {/* Modals */}
      <EnrollStudentModal
        open={enrollOpen}
        onClose={() => setEnrollOpen(false)}
        onEnroll={onEnrollStudent}
        onEnrolled={(student) => {
          onToast(`Enrolled ${student.name} (${student.registerNo}).`);
        }}
      />

      <PostCircularModal
        open={circularModalOpen}
        issuerLabel={profile.name}
        onClose={() => setCircularModalOpen(false)}
        onPublish={onAddCircular}
        onPublished={(created) => {
          onToast(
            created.isOutage
              ? `Outage alert "${created.title}" published.`
              : `Circular "${created.title}" published.`,
          );
        }}
      />

      {/* Student Edit Pop-up */}
      <DetailModal
        open={modalTarget?.kind === 'student' && Boolean(editingStudent)}
        onClose={() => setModalTarget(null)}
        title={editingStudent?.name}
        subtitle={
          editingStudent
            ? `${editingStudent.registerNo} · ${editingStudent.email}`
            : undefined
        }
        maxWidthClass="max-w-[520px]"
      >
        {editingStudent && (
          <form onSubmit={handleSaveStudentEdit} className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-200">Name</span>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-1.5 text-[12.5px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-200">
                  Register No.
                </span>
                <input
                  type="text"
                  required
                  value={editRegNo}
                  onChange={(e) => setEditRegNo(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-1.5 text-[12.5px] uppercase text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
                />
              </label>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <label className="block space-y-1">
                <span className="text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-200">
                  Dept &amp; Sec
                </span>
                <input
                  type="text"
                  required
                  value={editDeptSec}
                  onChange={(e) => setEditDeptSec(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-2.5 py-1.5 text-[12.5px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-200">Age</span>
                <input
                  type="number"
                  min={10}
                  max={99}
                  value={editAge}
                  onChange={(e) => setEditAge(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-2.5 py-1.5 text-[12.5px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-200">
                  Blood group
                </span>
                <select
                  value={editBlood}
                  onChange={(e) => setEditBlood(e.target.value)}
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
            <div className="grid grid-cols-3 gap-2">
              <label className="block space-y-1">
                <span className="text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-200">Block</span>
                <select
                  value={editBlock}
                  onChange={(e) => setEditBlock(e.target.value as BlockName)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-2 py-1.5 text-[12.5px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                >
                  {BLOCK_OPTIONS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-200">Room</span>
                <input
                  type="text"
                  required
                  value={editRoom}
                  onChange={(e) => setEditRoom(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-2.5 py-1.5 text-[12.5px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-200">Phone</span>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-2.5 py-1.5 text-[12.5px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-200">Address</span>
              <input
                type="text"
                required
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-2.5 py-1.5 text-[12.5px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
              />
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-200">
                  Parent name
                </span>
                <input
                  type="text"
                  required
                  value={editParentName}
                  onChange={(e) => setEditParentName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-2.5 py-1.5 text-[12.5px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-200">
                  Parent SMS / WhatsApp
                </span>
                <input
                  type="tel"
                  required
                  value={editParentPhone}
                  onChange={(e) => setEditParentPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-2.5 py-1.5 text-[12.5px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400 tabular-nums"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={savingStudentEdit}
              className="w-full rounded-xl bg-[#0F172A] dark:bg-indigo-600 py-2.5 text-[13px] font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500 disabled:opacity-60 cursor-pointer"
            >
              {savingStudentEdit ? 'Saving...' : 'Save bio changes'}
            </button>
          </form>
        )}
      </DetailModal>

      {/* Leave Action Pop-up */}
      <DetailModal
        open={modalTarget?.kind === 'leave' && Boolean(activeLeave)}
        onClose={() => setModalTarget(null)}
        title={activeLeave ? `Leave ${activeLeave.id}` : undefined}
        headerRight={activeLeave ? <StatusPill status={activeLeave.stage} /> : undefined}
      >
        {activeLeave && (
          <div className="space-y-4">
            <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
              <div className="flex justify-between py-2">
                <dt className="text-slate-500 dark:text-slate-400">Student</dt>
                <dd className="font-semibold text-[#0F172A] dark:text-slate-100">
                  {activeLeave.studentName} ({activeLeave.studentId})
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500 dark:text-slate-400">Dates</dt>
                <dd className="font-semibold text-[#0F172A] dark:text-slate-100 tabular-nums">
                  {formatDateRange(activeLeave.fromDate, activeLeave.returnDate)}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500 dark:text-slate-400">Destination</dt>
                <dd className="font-semibold text-[#0F172A] dark:text-slate-100">{activeLeave.destination}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500 dark:text-slate-400">Reason</dt>
                <dd className="font-semibold text-[#0F172A] dark:text-slate-100">{activeLeave.reason}</dd>
              </div>
            </dl>
            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
                Management / Tutor remark
              </span>
              <input
                type="text"
                value={leaveNote}
                onChange={(e) => setLeaveNote(e.target.value)}
                placeholder="Optional note..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
              />
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await onUpdateLeaveStage(activeLeave.id, 'Approved', leaveNote);
                    onToast(`Approved ${activeLeave.id}.`);
                    setModalTarget(null);
                  } catch {
                    onToast('Could not approve leave.', 'error');
                  }
                }}
                className="rounded-xl bg-[#0F172A] dark:bg-indigo-600 py-2.5 text-[13px] font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500 cursor-pointer"
              >
                Approve leave
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await onUpdateLeaveStage(activeLeave.id, 'Declined', leaveNote);
                    onToast(`Declined ${activeLeave.id}.`);
                    setModalTarget(null);
                  } catch {
                    onToast('Could not decline leave.', 'error');
                  }
                }}
                className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-rose-950/35 py-2.5 text-[13px] font-semibold text-[#BE123C] dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 cursor-pointer"
              >
                Decline
              </button>
            </div>
          </div>
        )}
      </DetailModal>

      {/* Repair Action Pop-up */}
      <DetailModal
        open={modalTarget?.kind === 'issue' && Boolean(activeIssue)}
        onClose={() => setModalTarget(null)}
        title={activeIssue ? `Repair ${activeIssue.id}` : undefined}
        headerRight={activeIssue ? <StatusPill status={activeIssue.status} /> : undefined}
      >
        {activeIssue && (
          <form onSubmit={handleSaveIssue} className="space-y-3.5">
            <p className="text-[13px] text-slate-600 dark:text-slate-300">
              {activeIssue.title} · {activeIssue.location}
            </p>
            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Technician</span>
              <select
                value={issueTech}
                onChange={(e) => setIssueTech(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
              >
                {techOptions.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Status</span>
              <select
                value={issueStatus}
                onChange={(e) => setIssueStatus(e.target.value as RepairStatus)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
              >
                <option value="Open">Open</option>
                <option value="Scheduled">Scheduled</option>
                <option value="Awaiting OTP">Awaiting OTP</option>
                <option value="Resolved">Resolved</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Visit window</span>
              <input
                type="text"
                value={issueWindow}
                onChange={(e) => setIssueWindow(e.target.value)}
                placeholder="Date / Time"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
              />
            </label>
            <button
              type="submit"
              className="w-full rounded-xl bg-[#0F172A] dark:bg-indigo-600 py-2.5 text-[13px] font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500 cursor-pointer"
            >
              Save update
            </button>
          </form>
        )}
      </DetailModal>

      <ConfirmDeleteModal
        open={Boolean(pendingDelete)}
        title={
          pendingDelete?.kind === 'enrolledStudent'
            ? 'Remove student enrollment?'
            : pendingDelete?.kind === 'staffInvite'
              ? 'Remove staff authorization?'
              : pendingDelete?.kind === 'userAccount'
                ? 'Delete user account?'
                : pendingDelete?.kind === 'tech'
                  ? 'Delete technician?'
                  : pendingDelete?.kind === 'leave'
                    ? 'Delete leave request?'
                    : pendingDelete?.kind === 'issue'
                      ? 'Delete repair issue?'
                      : 'Delete circular?'
        }
        description={
          pendingDelete
            ? `This will permanently delete "${pendingDelete.label}". This action cannot be undone.`
            : ''
        }
        confirmLabel="Confirm delete"
        loading={deleting}
        onCancel={() => {
          if (!deleting) setPendingDelete(null);
        }}
        onConfirm={handleExecuteDelete}
      />

      <MobileBottomNav
        ariaLabel="Management console navigation"
        items={MGMT_NAV_ITEMS}
        activeId={section}
        onSelect={setSection}
      />
    </div>
  );
}
