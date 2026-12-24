import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { RotateCcw, ShieldAlert, X } from 'lucide-react';
import { AuthGate } from './components/shared/AuthGate';
import { CircularDetailModal } from './components/shared/CircularDetailModal';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { OfflineWalletModal } from './components/shared/OfflineWalletModal';
import { ProfileModal } from './components/shared/ProfileModal';
import { ProfileSetupView } from './components/shared/ProfileSetupView';
import { UniTelLogo } from './components/shared/UniTelLogo';
import { HostelSupervisorView } from './components/staff/HostelSupervisorView';
import { ManagementView } from './components/staff/ManagementView';
import { ResidentTutorView } from './components/staff/ResidentTutorView';
import { StudentAppShell } from './components/student/StudentAppShell';
import { StudentHomeView } from './components/student/StudentHomeView';
import { StudentLeaveView } from './components/student/StudentLeaveView';
import { StudentMessView } from './components/student/StudentMessView';
import { StudentRepairsView } from './components/student/StudentRepairsView';
import { useDemoStore } from './hooks/useDemoStore';
import {
  useUniTelFirestore,
  type EnrolledStudentDraft,
  type ProfileDraft,
  type StaffInviteDraft,
} from './hooks/useUniTelFirestore';
import { isoFromToday } from './lib/dates';
import { ALLOWED_EMAIL_DOMAIN, auth, isAllowedEmail } from './lib/firebase';
import type {
  AuditLog,
  Circular,
  DayMessMenu,
  EnrolledStudent,
  LeaveRequest,
  LeaveStage,
  MealType,
  MessToken,
  RepairCategory,
  RepairIssue,
  RepairStatus,
  Role,
  StaffInvite,
  StudentTab,
  Technician,
  UserProfile,
} from './types/unitel';

const ROLE_STORAGE_KEY = 'unitel_portal_role';
const DEMO_ACTIVE_SESSION_KEY = 'unitel_demo_active';

function readStoredRole(): Role {
  try {
    const saved = window.localStorage.getItem(ROLE_STORAGE_KEY);
    if (saved === 'student' || saved === 'tutor' || saved === 'supervisor') {
      return saved;
    }
  } catch {
    // Ignore storage access errors.
  }
  return 'student';
}

function readStoredDemoActive(): boolean {
  try {
    return window.sessionStorage.getItem(DEMO_ACTIVE_SESSION_KEY) === 'true';
  } catch {
    return false;
  }
}

type ToastState = {
  message: string;
  tone?: 'default' | 'error';
};

function canAccessPortal(
  requested: Role,
  actualRole: Role,
  isAdmin: boolean,
): boolean {
  if (isAdmin) return true;
  if (requested === 'management') return false;
  if (requested === 'student') return true;
  if (requested === 'tutor') return actualRole === 'tutor' || actualRole === 'supervisor';
  return actualRole === 'supervisor';
}

interface PortalViewData {
  profile: UserProfile;
  isAdmin?: boolean;
  clearDatabase?: () => Promise<number>;
  users: UserProfile[];
  enrolledStudents: EnrolledStudent[];
  staffInvites: StaffInvite[];
  auditLogs: AuditLog[];
  technicians: Technician[];
  leaveRequests: LeaveRequest[];
  repairs: RepairIssue[];
  messTokens: MessToken[];
  weeklyMenu: DayMessMenu[];
  circulars: Circular[];
  updateMyProfile: (updates: Partial<ProfileDraft>) => Promise<void>;
  updateUserRecord: (
    targetUid: string,
    updates: Partial<Omit<UserProfile, 'uid' | 'email' | 'messAutoPauseEnabled'>>,
  ) => Promise<void>;
  deleteUserRecord: (targetUid: string) => Promise<void>;
  enrollStudent: (draft: EnrolledStudentDraft) => Promise<EnrolledStudent>;
  updateEnrolledStudent: (
    studentKey: string,
    updates: Partial<Omit<EnrolledStudentDraft, 'email'>>,
  ) => Promise<void>;
  deleteEnrolledStudent: (studentKey: string) => Promise<void>;
  inviteStaffMember: (draft: StaffInviteDraft) => Promise<StaffInvite>;
  deleteStaffInvite: (staffKey: string) => Promise<void>;
  addTechnician: (payload: Omit<Technician, 'id'>) => Promise<Technician>;
  deleteTechnician: (techId: string) => Promise<void>;
  toggleAutoPause: () => Promise<void>;
  redeemMessToken: (meal: MealType) => Promise<void>;
  togglePauseMessToken: (meal: MealType) => Promise<void>;
  resetMyMessTokens: () => Promise<void>;
  updateDayMenu: (
    day: DayMessMenu['day'],
    meals: Pick<DayMessMenu, 'breakfast' | 'lunch' | 'snacks' | 'dinner'>,
  ) => Promise<void>;
  submitLeaveRequest: (payload: {
    fromDate: string;
    returnDate: string;
    departureTime: string;
    returnTime: string;
    destination: string;
    reason: string;
  }) => Promise<LeaveRequest>;
  withdrawLeaveRequest: (leaveId: string) => Promise<void>;
  deleteLeaveRequest: (leaveId: string) => Promise<void>;
  markParentNotified: (leaveId: string) => Promise<void>;
  updateLeaveStage: (
    leaveId: string,
    stage: LeaveStage,
    tutorNote?: string,
  ) => Promise<void>;
  submitRepairFault: (payload: {
    category: RepairCategory;
    description: string;
    isShared?: boolean;
    location?: string;
    title?: string;
  }) => Promise<RepairIssue>;
  toggleRepairUpvote: (repairId: string) => Promise<void>;
  verifyRepairOtp: (
    repairId: string,
    code: string,
  ) => Promise<{ ok: boolean; message: string }>;
  updateRepairIssue: (
    repairId: string,
    updates: { status: RepairStatus; visitWindow: string; technician: string },
  ) => Promise<void>;
  deleteRepairIssue: (repairId: string) => Promise<void>;
  addCircular: (
    payload: Omit<Circular, 'id' | 'date' | 'authorUid' | 'authorName' | 'authorRole'>,
  ) => Promise<Circular>;
  deleteCircular: (circularId: string) => Promise<void>;
}

function useToast() {
  const [notice, setNotice] = useState<ToastState | null>(null);
  const timerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (message: string, tone: 'default' | 'error' = 'default') => {
      setNotice({ message, tone });
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setNotice(null);
      }, 2800);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  return { notice, showToast };
}

function PortalShell({
  selectedRole,
  data,
  onChangePortal,
  isDemoMode = false,
  onSignOut,
  notice,
  showToast,
}: {
  selectedRole: Role;
  data: PortalViewData;
  onChangePortal: (role: Role) => void;
  isDemoMode?: boolean;
  onSignOut: () => void;
  notice: ToastState | null;
  showToast: (message: string, tone?: 'default' | 'error') => void;
}) {
  const [studentTab, setStudentTab] = useState<StudentTab>('home');
  const [walletOpen, setWalletOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [selectedCircular, setSelectedCircular] = useState<Circular | null>(null);

  const { profile } = data;
  const canSwitchPortals = Boolean(data.isAdmin);
  const showLiveMgmtBar =
    !isDemoMode && canSwitchPortals && selectedRole !== 'management';
  const today = isoFromToday(0);
  const activeLeave = data.leaveRequests.find(
    (l) =>
      l.studentUid === profile.uid &&
      (l.stage === 'Approved' ||
        l.stage === 'Tutor review' ||
        l.stage === 'Parent approval' ||
        l.stage === 'Warden' ||
        l.stage === 'Submitted') &&
      l.returnDate >= today,
  );

  return (
    <div className="min-h-full bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-slate-100">
      {showLiveMgmtBar && (
        <div className="hidden lg:flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-[#0F172A] dark:bg-slate-950 px-6 py-2 text-white">
          <div className="flex items-center gap-2 text-[12px]">
            <span className="rounded-md bg-white/15 px-2 py-0.5 font-semibold">
              Management
            </span>
            <span className="text-slate-300">
              Viewing {selectedRole} portal
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'management', label: 'Management Console' },
                { id: 'student', label: 'Student' },
                { id: 'tutor', label: 'Tutor' },
                { id: 'supervisor', label: 'Supervisor' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangePortal(item.id)}
                className={`rounded-lg px-2.5 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  selectedRole === item.id
                    ? 'bg-white text-[#0F172A]'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {selectedRole === 'student' && (
        <StudentAppShell
          activeTab={studentTab}
          onTabChange={setStudentTab}
          student={profile}
          onOpenProfile={() => setProfileOpen(true)}
          onSignOut={onSignOut}
          onSwitchPortal={canSwitchPortals ? onChangePortal : undefined}
          notice={notice}
        >
          {studentTab === 'home' && (
            <StudentHomeView
              student={profile}
              circulars={data.circulars}
              onNavigate={setStudentTab}
              onOpenWallet={() => setWalletOpen(true)}
              onSelectCircular={setSelectedCircular}
            />
          )}
          {studentTab === 'leave' && (
            <StudentLeaveView
              leaveRequests={data.leaveRequests}
              student={profile}
              onOpenWallet={() => setWalletOpen(true)}
              onOpenProfile={() => setProfileOpen(true)}
              onSubmitLeave={data.submitLeaveRequest}
              onWithdrawLeave={data.withdrawLeaveRequest}
              onMarkParentNotified={data.markParentNotified}
              onToast={showToast}
            />
          )}
          {studentTab === 'mess' && (
            <StudentMessView
              tokens={data.messTokens}
              weeklyMenu={data.weeklyMenu}
              autoPauseEnabled={profile.messAutoPauseEnabled}
              onToggleAutoPause={data.toggleAutoPause}
              onRedeemToken={data.redeemMessToken}
              onTogglePauseToken={data.togglePauseMessToken}
              activeLeave={activeLeave}
              circulars={data.circulars}
              onSelectCircular={setSelectedCircular}
              onToast={showToast}
            />
          )}
          {studentTab === 'repairs' && (
            <StudentRepairsView
              repairs={data.repairs}
              currentUid={profile.uid}
              onSubmitFault={data.submitRepairFault}
              onToggleUpvote={data.toggleRepairUpvote}
              onVerifyOtp={data.verifyRepairOtp}
              onToast={showToast}
            />
          )}
        </StudentAppShell>
      )}

      {selectedRole === 'tutor' && (
        <>
          <ResidentTutorView
            profile={profile}
            users={data.users}
            enrolledStudents={data.enrolledStudents}
            technicians={data.technicians}
            leaveRequests={data.leaveRequests}
            repairs={data.repairs}
            circulars={data.circulars}
            onEnrollStudent={data.enrollStudent}
            onUpdateEnrolledStudent={data.updateEnrolledStudent}
            onDeleteEnrolledStudent={data.deleteEnrolledStudent}
            onMarkParentNotified={data.markParentNotified}
            onUpdateLeaveStage={data.updateLeaveStage}
            onDeleteLeaveRequest={data.deleteLeaveRequest}
            onUpdateRepairIssue={data.updateRepairIssue}
            onDeleteRepairIssue={data.deleteRepairIssue}
            onAddCircular={data.addCircular}
            onDeleteCircular={data.deleteCircular}
            onSwitchPortal={canSwitchPortals ? onChangePortal : undefined}
            onOpenProfile={() => setProfileOpen(true)}
            onSignOut={onSignOut}
            onToast={showToast}
          />
          {notice && (
            <div
              role="status"
              className={`pointer-events-none fixed bottom-20 lg:bottom-6 left-1/2 z-50 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl px-4 py-2.5 text-center text-[13px] font-medium text-white shadow-lg ${
                notice.tone === 'error' ? 'bg-[#BE123C] dark:bg-rose-700' : 'bg-[#0F172A] dark:bg-slate-800 dark:border dark:border-slate-700'
              }`}
            >
              {notice.message}
            </div>
          )}
        </>
      )}

      {selectedRole === 'supervisor' && (
        <>
          <HostelSupervisorView
            profile={profile}
            users={data.users}
            staffInvites={data.staffInvites}
            technicians={data.technicians}
            leaveRequests={data.leaveRequests}
            repairs={data.repairs}
            weeklyMenu={data.weeklyMenu}
            circulars={data.circulars}
            onUpdateRepairIssue={data.updateRepairIssue}
            onDeleteRepairIssue={data.deleteRepairIssue}
            onDeleteLeaveRequest={data.deleteLeaveRequest}
            onUpdateUserRecord={data.updateUserRecord}
            onDeleteUserRecord={data.deleteUserRecord}
            onInviteStaffMember={data.inviteStaffMember}
            onDeleteStaffInvite={data.deleteStaffInvite}
            onAddTechnician={data.addTechnician}
            onDeleteTechnician={data.deleteTechnician}
            onUpdateDayMenu={data.updateDayMenu}
            onAddCircular={data.addCircular}
            onDeleteCircular={data.deleteCircular}
            onSwitchPortal={canSwitchPortals ? onChangePortal : undefined}
            onOpenProfile={() => setProfileOpen(true)}
            onSignOut={onSignOut}
            onToast={showToast}
          />
          {notice && (
            <div
              role="status"
              className={`pointer-events-none fixed bottom-20 lg:bottom-6 left-1/2 z-50 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl px-4 py-2.5 text-center text-[13px] font-medium text-white shadow-lg ${
                notice.tone === 'error' ? 'bg-[#BE123C] dark:bg-rose-700' : 'bg-[#0F172A] dark:bg-slate-800 dark:border dark:border-slate-700'
              }`}
            >
              {notice.message}
            </div>
          )}
        </>
      )}

      {selectedRole === 'management' && canSwitchPortals && (
        <>
          <ManagementView
            profile={profile}
            users={data.users}
            enrolledStudents={data.enrolledStudents}
            staffInvites={data.staffInvites}
            auditLogs={data.auditLogs}
            technicians={data.technicians}
            leaveRequests={data.leaveRequests}
            repairs={data.repairs}
            weeklyMenu={data.weeklyMenu}
            circulars={data.circulars}
            onEnrollStudent={data.enrollStudent}
            onUpdateEnrolledStudent={data.updateEnrolledStudent}
            onDeleteEnrolledStudent={data.deleteEnrolledStudent}
            onInviteStaffMember={data.inviteStaffMember}
            onDeleteStaffInvite={data.deleteStaffInvite}
            onUpdateUserRecord={data.updateUserRecord}
            onDeleteUserRecord={data.deleteUserRecord}
            onAddTechnician={data.addTechnician}
            onDeleteTechnician={data.deleteTechnician}
            onUpdateLeaveStage={data.updateLeaveStage}
            onDeleteLeaveRequest={data.deleteLeaveRequest}
            onUpdateRepairIssue={data.updateRepairIssue}
            onDeleteRepairIssue={data.deleteRepairIssue}
            onUpdateDayMenu={data.updateDayMenu}
            onAddCircular={data.addCircular}
            onDeleteCircular={data.deleteCircular}
            onSwitchPortal={canSwitchPortals ? onChangePortal : undefined}
            onOpenProfile={() => setProfileOpen(true)}
            onSignOut={onSignOut}
            onToast={showToast}
          />
          {notice && (
            <div
              role="status"
              className={`pointer-events-none fixed bottom-20 lg:bottom-6 left-1/2 z-50 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl px-4 py-2.5 text-center text-[13px] font-medium text-white shadow-lg ${
                notice.tone === 'error' ? 'bg-[#BE123C] dark:bg-rose-700' : 'bg-[#0F172A] dark:bg-slate-800 dark:border dark:border-slate-700'
              }`}
            >
              {notice.message}
            </div>
          )}
        </>
      )}

      {selectedRole === 'student' && data.messTokens.length > 0 && (
        <OfflineWalletModal
          open={walletOpen}
          student={profile}
          tokens={data.messTokens}
          onClose={() => setWalletOpen(false)}
          onOpenMess={() => setStudentTab('mess')}
        />
      )}
      <ProfileModal
        open={profileOpen}
        profile={profile}
        isAdmin={data.isAdmin}
        activePortal={selectedRole}
        onSwitchPortal={canSwitchPortals ? onChangePortal : undefined}
        onClose={() => setProfileOpen(false)}
        onSave={data.updateMyProfile}
        onSaved={() => showToast('Profile updated.')}
        onClearDatabase={data.clearDatabase}
        onDatabaseCleared={(count) =>
          showToast(
            count > 0
              ? `Database cleared (${count} record${count === 1 ? '' : 's'} removed).`
              : 'Database is already empty.',
          )
        }
      />
      <CircularDetailModal
        circular={selectedCircular}
        onClose={() => setSelectedCircular(null)}
      />
    </div>
  );
}

function UniTelWorkspace({
  user,
  selectedRole,
  onChangePortal,
}: {
  user: User;
  selectedRole: Role;
  onChangePortal: (role: Role) => void;
}) {
  const db = useUniTelFirestore(user.uid, user.email);
  const { notice, showToast } = useToast();
  const [adminPortal, setAdminPortal] = useState<Role>('management');

  const handleSignOut = async () => {
    await signOut(auth);
  };

  if (db.profileLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F8FAFC] dark:bg-[#090D16] p-4">
        <UniTelLogo size="lg" showText />
        <p className="text-[13.5px] font-medium text-slate-500 dark:text-slate-400">
          Loading your hostel account...
        </p>
      </div>
    );
  }

  if (db.enrollmentMissing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] dark:bg-[#090D16] p-4">
        <div className="w-full max-w-[440px] rounded-[20px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-[20px] font-bold text-[#0F172A] dark:text-slate-100">
            Not enrolled yet
          </h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-300">
            Your email (<span className="font-semibold text-[#0F172A] dark:text-slate-100">{user.email}</span>)
            has not been added to the hostel roster yet. Students must be enrolled by a{' '}
            <span className="font-semibold">Resident Tutor</span>, and staff must be added
            under <span className="font-semibold">Users &amp; Techs</span> by the Hostel
            Supervisor.
          </p>
          <button
            type="button"
            onClick={() => void db.recheckEnrollment()}
            className="mt-6 w-full rounded-xl bg-[#0F172A] dark:bg-indigo-600 py-3 text-[13.5px] font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-indigo-500 cursor-pointer"
          >
            Check enrollment again
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="mt-2.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2.5 text-[13px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  if (db.needsProfile || !db.profile) {
    return (
      <ProfileSetupView
        email={user.email ?? ''}
        displayName={user.displayName}
        isAdmin={db.isAdmin}
        initialRole={db.isAdmin ? 'management' : selectedRole}
        onSave={db.createProfile}
        onSignOut={handleSignOut}
      />
    );
  }

  const effectiveRole: Role = db.isAdmin ? adminPortal : selectedRole;

  if (!canAccessPortal(effectiveRole, db.profile.role, db.isAdmin)) {
    const fallbackRole: Role =
      db.profile.role === 'supervisor' || db.profile.role === 'tutor'
        ? db.profile.role
        : 'student';
    const fallbackLabel =
      fallbackRole === 'supervisor'
        ? 'Open Hostel Supervisor portal'
        : fallbackRole === 'tutor'
          ? 'Open Resident Tutor portal'
          : 'Open Student portal';
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] dark:bg-[#090D16] p-4">
        <div className="w-full max-w-[440px] rounded-[20px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-[#BE123C] dark:text-rose-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-[20px] font-bold text-[#0F172A] dark:text-slate-100">
            Staff access required
          </h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-300">
            Your account (<span className="font-semibold text-[#0F172A] dark:text-slate-100">{db.profile.email}</span>) is
            currently registered as{' '}
            <span className="font-semibold capitalize">{db.profile.role}</span>. Ask
            your Hostel Supervisor to assign staff access.
          </p>
          <button
            type="button"
            onClick={() => onChangePortal(fallbackRole)}
            className="mt-6 w-full rounded-xl bg-[#0F172A] dark:bg-indigo-600 py-3 text-[13.5px] font-semibold text-white transition-colors hover:bg-slate-800 dark:hover:bg-indigo-500 cursor-pointer"
          >
            {fallbackLabel}
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="mt-2.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2.5 text-[13px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <PortalShell
      selectedRole={effectiveRole}
      data={{ ...db, profile: db.profile }}
      onChangePortal={db.isAdmin ? setAdminPortal : onChangePortal}
      onSignOut={handleSignOut}
      notice={notice}
      showToast={showToast}
    />
  );
}

const DEMO_PORTAL_TABS: { id: Role; label: string; shortLabel: string }[] = [
  { id: 'student', label: 'Student', shortLabel: 'Student' },
  { id: 'tutor', label: 'Resident Tutor', shortLabel: 'Tutor' },
  { id: 'supervisor', label: 'Hostel Supervisor', shortLabel: 'Supervisor' },
];

function DemoWorkspace({
  selectedRole,
  onChangePortal,
  onExitDemo,
}: {
  selectedRole: Role;
  onChangePortal: (role: Role) => void;
  onExitDemo: () => void;
}) {
  const demo = useDemoStore(selectedRole);
  const { notice, showToast } = useToast();

  const handleReset = () => {
    demo.resetDemo();
    showToast('Demo data reset to initial showcase values.');
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#F8FAFC] dark:bg-[#090D16]">
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-indigo-700/30 dark:border-indigo-500/20 bg-[#3730A3] dark:bg-indigo-950 px-3 text-white sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex shrink-0 items-center rounded-md bg-white/15 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white">
            DEMO
          </span>
          <span className="hidden truncate text-[12px] font-medium text-indigo-100 md:inline">
            Sample local data • Changes do not affect live records
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-indigo-950/35 p-0.5">
          {DEMO_PORTAL_TABS.map((tab) => {
            const active = selectedRole === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangePortal(tab.id)}
                className={`rounded-md px-2.5 py-1 text-[11.5px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#3730A3] shadow-xs'
                    : 'text-indigo-100 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="hidden sm:inline">{tab.label}</span>
                <span className="sm:hidden">{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded-lg bg-white/12 px-2.5 py-1 text-[11.5px] font-semibold text-white transition-colors hover:bg-white/22 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span className="hidden sm:inline">Reset</span>
          </button>
          <button
            type="button"
            onClick={onExitDemo}
            className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-slate-900 px-2.5 py-1 text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-100 transition-colors hover:bg-indigo-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-3 w-3" />
            <span className="hidden sm:inline">Exit demo</span>
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto [&_aside]:lg:h-[calc(100vh-44px)] [&_aside]:lg:top-0">
        <PortalShell
          selectedRole={selectedRole}
          data={demo}
          onChangePortal={onChangePortal}
          isDemoMode
          onSignOut={onExitDemo}
          notice={notice}
          showToast={showToast}
        />
      </div>
    </div>
  );
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<Role>(readStoredRole);
  const [demoActive, setDemoActive] = useState<boolean>(readStoredDemoActive);
  const [authError, setAuthError] = useState<string | null>(null);

  const handleSelectRole = useCallback((nextRole: Role) => {
    setRole(nextRole);
    try {
      window.localStorage.setItem(ROLE_STORAGE_KEY, nextRole);
    } catch {
      // Ignore storage access errors.
    }
  }, []);

  const handleEnterDemo = useCallback(() => {
    setAuthError(null);
    setDemoActive(true);
    try {
      window.sessionStorage.setItem(DEMO_ACTIVE_SESSION_KEY, 'true');
    } catch {
      // Ignore storage errors.
    }
  }, []);

  const handleExitDemo = useCallback(() => {
    setDemoActive(false);
    try {
      window.sessionStorage.removeItem(DEMO_ACTIVE_SESSION_KEY);
    } catch {
      // Ignore storage errors.
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      if (nextUser && !isAllowedEmail(nextUser.email)) {
        void signOut(auth);
        setUser(null);
        setAuthError(
          `Only ${ALLOWED_EMAIL_DOMAIN} Google accounts are permitted to access UniTel.`,
        );
        setAuthReady(true);
        return;
      }
      if (nextUser) {
        setAuthError(null);
        setDemoActive(false);
        try {
          window.sessionStorage.removeItem(DEMO_ACTIVE_SESSION_KEY);
        } catch {
          // Ignore storage errors.
        }
      }
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] dark:bg-[#090D16]">
        <UniTelLogo size="lg" showText />
      </div>
    );
  }

  return (
    <ErrorBoundary>
      {user ? (
        <UniTelWorkspace
          user={user}
          selectedRole={role}
          onChangePortal={handleSelectRole}
        />
      ) : demoActive ? (
        <DemoWorkspace
          selectedRole={role}
          onChangePortal={handleSelectRole}
          onExitDemo={handleExitDemo}
        />
      ) : (
        <AuthGate
          selectedRole={role}
          onSelectRole={handleSelectRole}
          onEnterDemo={handleEnterDemo}
          externalError={authError}
          onClearExternalError={() => setAuthError(null)}
        />
      )}
    </ErrorBoundary>
  );
}
