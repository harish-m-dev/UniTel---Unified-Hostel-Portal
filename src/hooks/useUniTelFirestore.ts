import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DAYS_OF_WEEK, emailToDocId, isoFromToday } from '../lib/dates';
import { db, handleFirestoreError, isAdminEmail, OperationType } from '../lib/firebase';
import type {
  AuditCategory,
  AuditLog,
  BlockName,
  Circular,
  DayMessMenu,
  EnrolledStudent,
  LeaveRequest,
  LeaveStage,
  MealTokenStatus,
  MealType,
  MessToken,
  RepairCategory,
  RepairIssue,
  RepairStatus,
  Role,
  StaffInvite,
  StudentRequest,
  Technician,
  UserProfile,
} from '../types/unitel';

const MEAL_ORDER: Record<MealType, number> = { Breakfast: 0, Lunch: 1, Dinner: 2 };
const MEAL_TIMINGS: Record<MealType, string> = {
  Breakfast: '7:30 am – 9:00 am',
  Lunch: '12:30 pm – 2:00 pm',
  Dinner: '7:30 pm – 9:00 pm',
};
const DAY_ORDER: Record<DayMessMenu['day'], number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
};

function sanitize(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function sanitizeId(value: string, maxLen = 32): string {
  return sanitize(value, maxLen)
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .toUpperCase();
}

function makeShortCode(prefix: string): string {
  const ts = Date.now().toString(36).toUpperCase().slice(-4);
  const rand = Math.floor(Math.random() * 1296)
    .toString(36)
    .toUpperCase()
    .padStart(2, '0');
  return `${prefix}-${ts}${rand}`;
}

function defaultMealStatusForTime(meal: MealType): MealTokenStatus {
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  if (meal === 'Breakfast') return mins < 9 * 60 + 30 ? 'Available' : 'Upcoming';
  if (meal === 'Lunch') return mins < 14 * 60 + 30 ? 'Available' : 'Upcoming';
  return mins < 21 * 60 + 30 ? 'Available' : 'Upcoming';
}

function nextStepForStatus(status: RepairStatus, technician?: string): string {
  switch (status) {
    case 'Open':
      return technician && technician !== 'Unassigned'
        ? 'Schedule visit'
        : 'Assign technician';
    case 'Scheduled':
      return 'Technician visit';
    case 'Awaiting OTP':
      return 'Student confirmation';
    case 'Resolved':
      return 'Closed';
  }
}

function generateOtp(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as Partial<T>;
}

export interface ProfileDraft {
  name: string;
  collegeId: string;
  role?: Role;
  block: BlockName;
  floor: number;
  room: string;
  department: string;
  year: number;
  phone: string;
  parentName?: string;
  parentPhone: string;
}

export interface EnrolledStudentDraft {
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
}

export interface StaffInviteDraft {
  email: string;
  name: string;
  staffId: string;
  role: 'tutor' | 'supervisor';
  department: string;
  phone: string;
}

export interface UniTelDbResult {
  profile: UserProfile | null;
  profileLoading: boolean;
  needsProfile: boolean;
  enrollmentMissing: boolean;
  recheckEnrollment: () => Promise<void>;
  isAdmin: boolean;
  isStaffUser: boolean;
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
  createProfile: (draft: ProfileDraft) => Promise<UserProfile>;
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
  deleteLeaveRequest: (leaveId: string) => Promise<void>;
  addCircular: (
    payload: Omit<Circular, 'id' | 'date' | 'authorUid' | 'authorName' | 'authorRole'>,
  ) => Promise<Circular>;
  deleteCircular: (circularId: string) => Promise<void>;
  studentRequests: StudentRequest[];
  pendingStudentRequest: StudentRequest | null;
  submitStudentAccessRequest: (draft: EnrolledStudentDraft) => Promise<StudentRequest>;
  cancelStudentAccessRequest: () => Promise<void>;
  approveStudentRequest: (requestId: string) => Promise<void>;
  declineStudentRequest: (requestId: string) => Promise<void>;
  clearDatabase: () => Promise<number>;
}

export function useUniTelFirestore(
  uid: string | null,
  email: string | null,
): UniTelDbResult {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [enrollmentChecked, setEnrollmentChecked] = useState(false);
  const [enrollmentMissing, setEnrollmentMissing] = useState(false);
  const [studentEnrollmentVerified, setStudentEnrollmentVerified] = useState(false);
  const [enrollmentAttempt, setEnrollmentAttempt] = useState(0);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [enrolledStudents, setEnrolledStudents] = useState<EnrolledStudent[]>([]);
  const [staffInvites, setStaffInvites] = useState<StaffInvite[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [myRepairs, setMyRepairs] = useState<RepairIssue[]>([]);
  const [sharedRepairs, setSharedRepairs] = useState<RepairIssue[]>([]);
  const [staffRepairs, setStaffRepairs] = useState<RepairIssue[]>([]);
  const [messTokens, setMessTokens] = useState<MessToken[]>([]);
  const [weeklyMenu, setWeeklyMenu] = useState<DayMessMenu[]>([]);
  const [circulars, setCirculars] = useState<Circular[]>([]);
  const [studentRequests, setStudentRequests] = useState<StudentRequest[]>([]);
  const [pendingStudentRequest, setPendingStudentRequest] = useState<StudentRequest | null>(null);

  const isAdmin = isAdminEmail(email);
  const effectiveProfile =
    profile && profile.role === 'student' && !isAdmin && !studentEnrollmentVerified
      ? null
      : profile;
  const isManagementUser = isAdmin || effectiveProfile?.role === 'management';
  const isStaffUser =
    isManagementUser ||
    effectiveProfile?.role === 'tutor' ||
    effectiveProfile?.role === 'supervisor';
  const isSupervisorUser =
    isManagementUser || effectiveProfile?.role === 'supervisor';

  const recordAuditLog = useCallback(
    async (entry: {
      category: AuditCategory;
      action: string;
      summary: string;
      targetLabel?: string;
    }) => {
      if (!uid || !email) return;
      const actor = effectiveProfile ?? profile;
      const actorRole: Role = actor?.role ?? (isAdmin ? 'management' : 'student');
      const actorName = sanitize(actor?.name || email.split('@')[0] || 'User', 80);
      const actorEmail = sanitize(email.trim().toLowerCase(), 160);
      const id = makeShortCode('LOG');
      const now = new Date();
      const date = isoFromToday(0);
      const timestampLabel = `${date} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const docData = stripUndefined({
        id,
        actorUid: uid,
        actorName,
        actorEmail,
        actorRole,
        category: entry.category,
        action: sanitize(entry.action, 64),
        summary: sanitize(entry.summary, 240),
        targetLabel: entry.targetLabel ? sanitize(entry.targetLabel, 120) : undefined,
        date,
        timestampLabel,
        createdAt: serverTimestamp(),
      });
      try {
        await setDoc(doc(db, `auditLogs/${id}`), docData);
      } catch (err) {
        console.error('Could not record audit log:', err);
      }
    },
    [uid, email, effectiveProfile, profile, isAdmin],
  );

  // 1. Subscribe to current user's profile doc
  useEffect(() => {
    if (!uid) {
      setProfile(null);
      setProfileLoaded(false);
      setEnrollmentChecked(false);
      setEnrollmentMissing(false);
      setStudentEnrollmentVerified(false);
      return;
    }
    setProfileLoaded(false);
    const path = `users/${uid}`;
    const unsub = onSnapshot(
      doc(db, path),
      (snap) => {
        if (!snap.exists()) {
          setProfile(null);
          setStudentEnrollmentVerified(false);
        } else {
          const data = snap.data() as UserProfile;
          setProfile(data);
          if (isAdmin || data.role !== 'student') {
            setEnrollmentMissing(false);
            setEnrollmentChecked(true);
            setStudentEnrollmentVerified(true);
          } else {
            // Re-verify student enrollment via live listener below
            setEnrollmentChecked(false);
          }
        }
        setProfileLoaded(true);
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, path);
      },
    );
    return unsub;
  }, [uid, isAdmin]);

  // 1c. Live check: student accounts MUST exist in enrolledStudents to stay signed in
  useEffect(() => {
    if (!uid || !email || !profileLoaded || isAdmin) return;
    if (!profile || profile.role !== 'student') return;

    const studentKey = emailToDocId(email);
    const enrolledPath = `enrolledStudents/${studentKey}`;
    const unsub = onSnapshot(
      doc(db, enrolledPath),
      (snap) => {
        if (snap.exists()) {
          setStudentEnrollmentVerified(true);
          setEnrollmentMissing(false);
        } else {
          // Student was removed from the roster — revoke portal access immediately
          setStudentEnrollmentVerified(false);
          setEnrollmentMissing(true);
        }
        setEnrollmentChecked(true);
      },
      (err) => {
        console.error('Could not verify live student enrollment:', err);
        setStudentEnrollmentVerified(false);
        setEnrollmentMissing(true);
        setEnrollmentChecked(true);
      },
    );
    return unsub;
  }, [uid, email, profileLoaded, profile?.role, isAdmin, enrollmentAttempt]);

  useEffect(() => {
    if (!uid || !email || !enrollmentMissing || isAdmin) {
      setPendingStudentRequest(null);
      return;
    }
    const reqKey = emailToDocId(email);
    const unsub = onSnapshot(
      doc(db, `studentRequests/${reqKey}`),
      (snap) => {
        if (snap.exists()) {
          setPendingStudentRequest(snap.data() as StudentRequest);
        } else {
          setPendingStudentRequest(null);
        }
      },
      (err) => console.error('Could not load student access request:', err),
    );
    return unsub;
  }, [uid, email, enrollmentMissing, isAdmin]);

  // 1b. Admin account maintenance: ensure 26z163@psgitech.ac.in is never listed as a student
  // and auto-upgrade any legacy student/supervisor/tutor role doc to 'management'.
  useEffect(() => {
    if (!uid || !email || !profileLoaded || !isAdmin) return;
    let cancelled = false;
    const studentKey = emailToDocId(email);

    void (async () => {
      try {
        const enrolledRef = doc(db, `enrolledStudents/${studentKey}`);
        const enrolledSnap = await getDoc(enrolledRef);
        if (!cancelled && enrolledSnap.exists()) {
          await deleteDoc(enrolledRef);
        }
      } catch (err) {
        console.error('Could not remove admin from enrolledStudents:', err);
      }

      if (!cancelled && profile && profile.role !== 'management') {
        try {
          const userRef = doc(db, `users/${uid}`);
          const userSnap = await getDoc(userRef);
          if (cancelled || !userSnap.exists()) return;
          const existingData = userSnap.data() as Record<string, unknown>;
          const normalizedEmail = email.trim().toLowerCase();
          const rawBlock = String(existingData.block ?? '');
          const cleanBlock: BlockName =
            rawBlock === 'A1' || rawBlock === 'A2' || rawBlock === 'A3' || rawBlock === 'B1'
              ? rawBlock
              : 'A1';
          const fallbackId =
            sanitizeId(normalizedEmail.split('@')[0] || '', 32) ||
            uid.slice(0, 10).toUpperCase();
          const cleanCollegeId =
            sanitizeId(String(existingData.collegeId ?? ''), 32) || fallbackId;
          const cleanName =
            sanitize(String(existingData.name ?? ''), 80) ||
            sanitize(normalizedEmail.split('@')[0] || 'Management Admin', 80);
          const cleanRoom = sanitize(String(existingData.room ?? ''), 20) || 'Office';
          const cleanDept =
            sanitize(String(existingData.department ?? ''), 80) ||
            'Hostel Administration';
          const cleanPhone = sanitize(String(existingData.phone ?? ''), 24);
          const rawFloor = Number(existingData.floor);
          const cleanFloor = Number.isFinite(rawFloor)
            ? Math.min(10, Math.max(0, rawFloor))
            : 0;

          await setDoc(userRef, {
            uid,
            email: normalizedEmail,
            collegeId: cleanCollegeId,
            name: cleanName,
            role: 'management',
            block: cleanBlock,
            floor: cleanFloor,
            room: cleanRoom,
            department: cleanDept,
            year: 0,
            phone: cleanPhone,
            parentName: '',
            parentPhone: '',
            messAutoPauseEnabled: false,
            createdAt: existingData.createdAt ?? serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          console.error('Could not upgrade admin profile role to management:', err);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [uid, email, profileLoaded, isAdmin, profile?.role]);

  // 1d. If a non-admin signed in with no profile yet, auto-create from staffInvites or enrolledStudents
  useEffect(() => {
    if (!uid || !email || !profileLoaded || profile !== null) return;
    if (isAdmin) {
      setEnrollmentChecked(true);
      setEnrollmentMissing(false);
      return;
    }

    let cancelled = false;
    let unsubEnrolled: (() => void) | null = null;
    setEnrollmentChecked(false);
    setEnrollmentMissing(false);

    (async () => {
      const normalizedEmail = email.trim().toLowerCase();
      const accountKey = emailToDocId(normalizedEmail);
      const staffInvitePath = `staffInvites/${accountKey}`;
      const enrolledPath = `enrolledStudents/${accountKey}`;
      try {
        // 1) Check pre-authorized staff (Resident Tutor / Hostel Supervisor) first
        let staffSnap = null;
        try {
          staffSnap = await getDoc(doc(db, staffInvitePath));
        } catch {
          staffSnap = null;
        }
        if (cancelled) return;
        if (staffSnap && staffSnap.exists()) {
          const invite = staffSnap.data() as StaffInvite;
          const cleanStaffId =
            sanitizeId(invite.staffId, 32) || uid.slice(0, 10).toUpperCase();
          const createdStaff: UserProfile = {
            uid,
            email: normalizedEmail,
            collegeId: cleanStaffId,
            name: sanitize(invite.name, 80),
            role: invite.role,
            block: 'A1',
            floor: 0,
            room: 'Office',
            department: sanitize(invite.department, 80) || 'Hostel Administration',
            year: 0,
            phone: sanitize(invite.phone, 24),
            parentName: '',
            parentPhone: '',
            messAutoPauseEnabled: false,
          };
          await setDoc(
            doc(db, `users/${uid}`),
            stripUndefined({
              ...createdStaff,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            }),
          );
          if (!cancelled) {
            setProfile(createdStaff);
            setStudentEnrollmentVerified(true);
            setEnrollmentMissing(false);
            setEnrollmentChecked(true);
          }
          return;
        }

        // 2) Otherwise check Resident Tutor's enrolledStudents roster live
        unsubEnrolled = onSnapshot(doc(db, enrolledPath), async (snap) => {
          if (cancelled) return;
          if (!snap.exists()) {
            setEnrollmentMissing(true);
            setEnrollmentChecked(true);
            return;
          }
          const enrolled = snap.data() as EnrolledStudent;
          const cleanReg =
            sanitizeId(enrolled.registerNo, 32) || uid.slice(0, 10).toUpperCase();
          const created: UserProfile = {
            uid,
            email: normalizedEmail,
            collegeId: cleanReg,
            registerNo: cleanReg,
            name: sanitize(enrolled.name, 80),
            role: 'student',
            block: enrolled.block,
            floor: Math.min(
              10,
              Math.max(
                0,
                Number.parseInt(enrolled.room, 10) >= 100
                  ? Math.floor(Number.parseInt(enrolled.room, 10) / 100)
                  : 0,
              ),
            ),
            room: sanitize(enrolled.room, 20),
            department: sanitize(enrolled.deptAndSec, 80),
            deptAndSec: sanitize(enrolled.deptAndSec, 80),
            age: Math.min(99, Math.max(10, Number(enrolled.age) || 18)),
            bloodGroup: sanitize(enrolled.bloodGroup, 8),
            address: sanitize(enrolled.address, 300),
            year: 0,
            phone: sanitize(enrolled.phone, 24),
            parentName: sanitize(enrolled.parentName, 80),
            parentPhone: sanitize(enrolled.parentPhone, 24),
            messAutoPauseEnabled: true,
          };
          try {
            await setDoc(
              doc(db, `users/${uid}`),
              stripUndefined({
                ...created,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              }),
            );
            if (!cancelled) {
              setProfile(created);
              setStudentEnrollmentVerified(true);
              setEnrollmentMissing(false);
              setEnrollmentChecked(true);
            }
          } catch (err) {
            console.error('Could not auto-create user profile from enrolled roster:', err);
          }
        });
      } catch (err) {
        console.error('Could not verify account enrollment:', err);
        if (!cancelled) {
          setEnrollmentMissing(true);
          setEnrollmentChecked(true);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (unsubEnrolled) unsubEnrolled();
    };
  }, [uid, email, profileLoaded, profile, isAdmin, enrollmentAttempt]);

  const recheckEnrollment = useCallback(async () => {
    setEnrollmentAttempt((n) => n + 1);
  }, []);

  // 2. Subscribe to shared collections once effective profile exists (or admin)
  useEffect(() => {
    if (!uid || (!effectiveProfile && !isAdmin)) {
      setCirculars([]);
      setWeeklyMenu([]);
      setTechnicians([]);
      setMessTokens([]);
      return;
    }

    const unsubCirculars = onSnapshot(
      query(collection(db, 'circulars'), limit(100)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as Circular)
          .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
        setCirculars(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'circulars'),
    );

    const unsubMenu = onSnapshot(
      query(collection(db, 'menu'), limit(10)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as DayMessMenu)
          .sort((a, b) => (DAY_ORDER[a.day] ?? 9) - (DAY_ORDER[b.day] ?? 9));
        setWeeklyMenu(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'menu'),
    );

    const unsubTechs = onSnapshot(
      query(collection(db, 'technicians'), limit(50)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as Technician)
          .sort((a, b) => a.name.localeCompare(b.name));
        setTechnicians(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'technicians'),
    );

    // Student daily mess tokens (own tokens for today)
    const today = isoFromToday(0);
    const unsubTokens =
      effectiveProfile?.role === 'student'
        ? onSnapshot(
            query(
              collection(db, 'messTokens'),
              where('studentUid', '==', uid),
              where('date', '==', today),
              limit(10),
            ),
            (snap) => {
              const list = snap.docs
                .map((d) => d.data() as MessToken)
                .sort((a, b) => (MEAL_ORDER[a.meal] ?? 9) - (MEAL_ORDER[b.meal] ?? 9));
              setMessTokens(list);
            },
            (err) => handleFirestoreError(err, OperationType.LIST, 'messTokens'),
          )
        : () => {};

    if (effectiveProfile?.role !== 'student') {
      setMessTokens([]);
    }

    return () => {
      unsubCirculars();
      unsubMenu();
      unsubTechs();
      unsubTokens();
    };
  }, [uid, effectiveProfile, isAdmin]);

  // 3. Role-aware subscriptions for leaves, repairs, staff invites, audit logs, and directory
  useEffect(() => {
    if (!uid || (!effectiveProfile && !isAdmin)) {
      setUsers([]);
      setEnrolledStudents([]);
      setStaffInvites([]);
      setAuditLogs([]);
      setLeaveRequests([]);
      setMyRepairs([]);
      setSharedRepairs([]);
      setStaffRepairs([]);
      return;
    }

    const cleanups: (() => void)[] = [];

    if (isStaffUser) {
      cleanups.push(
        onSnapshot(
          query(collection(db, 'users'), limit(300)),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as UserProfile)
              .sort((a, b) => a.name.localeCompare(b.name));
            setUsers(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'users'),
        ),
      );

      cleanups.push(
        onSnapshot(
          query(collection(db, 'enrolledStudents'), limit(500)),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as EnrolledStudent)
              .filter((s) => !isAdminEmail(s.email))
              .sort((a, b) => a.name.localeCompare(b.name));
            setEnrolledStudents(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'enrolledStudents'),
        ),
      );

      cleanups.push(
        onSnapshot(
          query(collection(db, 'leaves'), limit(200)),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as LeaveRequest)
              .sort(
                (a, b) =>
                  b.submittedOn.localeCompare(a.submittedOn) || b.id.localeCompare(a.id),
              );
            setLeaveRequests(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'leaves'),
        ),
      );

      cleanups.push(
        onSnapshot(
          query(collection(db, 'repairs'), limit(200)),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as RepairIssue)
              .sort(
                (a, b) =>
                  b.createdOn.localeCompare(a.createdOn) || b.id.localeCompare(a.id),
              );
            setStaffRepairs(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'repairs'),
        ),
      );
      if (isSupervisorUser) {
        cleanups.push(
          onSnapshot(
            query(collection(db, 'staffInvites'), limit(200)),
            (snap) => {
              const list = snap.docs
                .map((d) => d.data() as StaffInvite)
                .sort((a, b) => a.name.localeCompare(b.name));
              setStaffInvites(list);
            },
            (err) => handleFirestoreError(err, OperationType.LIST, 'staffInvites'),
          ),
        );
      } else {
        setStaffInvites([]);
      }
      if (isStaffUser) {
        cleanups.push(
          onSnapshot(
            query(collection(db, 'studentRequests'), limit(200)),
            (snap) => {
              const list = snap.docs
                .map((d) => d.data() as StudentRequest)
                .sort((a, b) => b.requestedOn.localeCompare(a.requestedOn) || a.name.localeCompare(b.name));
              setStudentRequests(list);
            },
            (err) => handleFirestoreError(err, OperationType.LIST, 'studentRequests'),
          ),
        );
      } else {
        setStudentRequests([]);
      }
      if (isManagementUser) {
        cleanups.push(
          onSnapshot(
            query(collection(db, 'auditLogs'), limit(250)),
            (snap) => {
              const list = snap.docs
                .map((d) => d.data() as AuditLog)
                .sort(
                  (a, b) =>
                    b.timestampLabel.localeCompare(a.timestampLabel) ||
                    b.id.localeCompare(a.id),
                );
              setAuditLogs(list);
            },
            (err) => handleFirestoreError(err, OperationType.LIST, 'auditLogs'),
          ),
        );
      } else {
        setAuditLogs([]);
      }
    } else {
      setUsers([]);
      setEnrolledStudents([]);
      setStaffInvites([]);
      setAuditLogs([]);
      setStaffRepairs([]);

      cleanups.push(
        onSnapshot(
          query(collection(db, 'leaves'), where('studentUid', '==', uid), limit(100)),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as LeaveRequest)
              .sort(
                (a, b) =>
                  b.submittedOn.localeCompare(a.submittedOn) || b.id.localeCompare(a.id),
              );
            setLeaveRequests(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'leaves'),
        ),
      );

      cleanups.push(
        onSnapshot(
          query(
            collection(db, 'repairs'),
            where('reportedByUid', '==', uid),
            limit(100),
          ),
          (snap) => {
            setMyRepairs(snap.docs.map((d) => d.data() as RepairIssue));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'repairs'),
        ),
      );

      cleanups.push(
        onSnapshot(
          query(collection(db, 'repairs'), where('isShared', '==', true), limit(100)),
          (snap) => {
            setSharedRepairs(snap.docs.map((d) => d.data() as RepairIssue));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'repairs'),
        ),
      );
    }

    return () => {
      for (const unsub of cleanups) unsub();
    };
  }, [uid, effectiveProfile, isAdmin, isManagementUser, isStaffUser, isSupervisorUser]);

  // 4. Lazily ensure today's 3 real meal tokens exist for signed-in students only
  useEffect(() => {
    if (!uid || !effectiveProfile || effectiveProfile.role !== 'student') return;
    const today = isoFromToday(0);
    const hasAllToday = (['Breakfast', 'Lunch', 'Dinner'] as MealType[]).every((m) =>
      messTokens.some((t) => t.meal === m && t.date === today),
    );
    if (hasAllToday) return;

    const todayKey = `${uid}_${today}`;
    const storageFlag = `unitel_tokens_init_${todayKey}`;
    // Prevent tight write loops while initial snapshot arrives
    if (sessionStorage.getItem(storageFlag) === 'done') return;

    let cancelled = false;
    (async () => {
      try {
        const existingSnap = await getDocs(
          query(
            collection(db, 'messTokens'),
            where('studentUid', '==', uid),
            where('date', '==', today),
            limit(10),
          ),
        );
        if (cancelled) return;
        const existingMeals = new Set(
          existingSnap.docs.map((d) => (d.data() as MessToken).meal),
        );
        const missingMeals = (['Breakfast', 'Lunch', 'Dinner'] as MealType[]).filter(
          (m) => !existingMeals.has(m),
        );
        if (missingMeals.length === 0) {
          sessionStorage.setItem(storageFlag, 'done');
          return;
        }
        const activeApprovedLeaveToday = leaveRequests.some(
          (l) =>
            l.studentUid === uid &&
            l.stage === 'Approved' &&
            l.fromDate <= today &&
            l.returnDate >= today,
        );
        const batch = writeBatch(db);
        for (const meal of missingMeals) {
          const id = `${uid}_${today}_${meal}`;
          const mealShort =
            meal === 'Breakfast' ? 'BF' : meal === 'Lunch' ? 'LN' : 'DN';
          const status: MealTokenStatus =
            effectiveProfile.messAutoPauseEnabled && activeApprovedLeaveToday
              ? 'Paused'
              : defaultMealStatusForTime(meal);
          batch.set(doc(db, `messTokens/${id}`), {
            id,
            studentUid: uid,
            date: today,
            meal,
            timing: MEAL_TIMINGS[meal],
            status,
            tokenCode: `UT-${mealShort}-${effectiveProfile.collegeId.slice(0, 8)}-${today.replace(/-/g, '').slice(-4)}`,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        sessionStorage.setItem(storageFlag, 'done');
      } catch (err) {
        console.error('Could not initialize daily mess tokens:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [uid, effectiveProfile, messTokens, leaveRequests]);

  const repairs = useMemo(() => {
    if (isStaffUser) return staffRepairs;
    const byId = new Map<string, RepairIssue>();
    for (const r of sharedRepairs) byId.set(r.id, r);
    for (const r of myRepairs) byId.set(r.id, r);
    return Array.from(byId.values()).sort(
      (a, b) => b.createdOn.localeCompare(a.createdOn) || b.id.localeCompare(a.id),
    );
  }, [isStaffUser, staffRepairs, sharedRepairs, myRepairs]);

  const createProfile = useCallback(
    async (draft: ProfileDraft): Promise<UserProfile> => {
      if (!uid || !email) throw new Error('Not signed in.');
      const assignedRole: Role = isAdmin && draft.role ? draft.role : 'student';
      const cleanId =
        sanitize(draft.collegeId, 32).replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase() ||
        uid.slice(0, 10).toUpperCase();
      const created: UserProfile = {
        uid,
        email: email.trim().toLowerCase(),
        collegeId: cleanId,
        name: sanitize(draft.name, 80),
        role: assignedRole,
        block: draft.block,
        floor: Math.min(10, Math.max(0, Number(draft.floor) || 0)),
        room: sanitize(draft.room, 20),
        department: sanitize(draft.department, 80),
        year: Math.min(6, Math.max(0, Number(draft.year) || 0)),
        phone: sanitize(draft.phone, 24),
        parentName: assignedRole === 'student' ? sanitize(draft.parentName ?? '', 80) : '',
        parentPhone: assignedRole === 'student' ? sanitize(draft.parentPhone, 24) : '',
        messAutoPauseEnabled: assignedRole === 'student',
      };
      const path = `users/${uid}`;
      try {
        await setDoc(
          doc(db, path),
          stripUndefined({
            ...created,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        );
        return created;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid, email, isAdmin],
  );

  const updateMyProfile = useCallback(
    async (updates: Partial<ProfileDraft>) => {
      if (!uid) return;
      const path = `users/${uid}`;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.name !== undefined) payload.name = sanitize(updates.name, 80);
      if (updates.collegeId !== undefined) {
        const cleanCollegeId = sanitizeId(updates.collegeId, 32);
        if (!cleanCollegeId) {
          throw new Error('ID must contain letters or numbers.');
        }
        payload.collegeId = cleanCollegeId;
      }
      if (updates.block !== undefined) payload.block = updates.block;
      if (updates.floor !== undefined) {
        payload.floor = Math.min(10, Math.max(0, Number(updates.floor) || 0));
      }
      if (updates.room !== undefined) payload.room = sanitize(updates.room, 20);
      if (updates.department !== undefined) {
        payload.department = sanitize(updates.department, 80);
      }
      if (updates.year !== undefined) {
        payload.year = Math.min(6, Math.max(0, Number(updates.year) || 0));
      }
      if (updates.phone !== undefined) payload.phone = sanitize(updates.phone, 24);
      if (updates.parentName !== undefined) {
        payload.parentName = sanitize(updates.parentName, 80);
      }
      if (updates.parentPhone !== undefined) {
        payload.parentPhone = sanitize(updates.parentPhone, 24);
      }
      try {
        await updateDoc(doc(db, path), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid],
  );

  const updateUserRecord = useCallback(
    async (
      targetUid: string,
      updates: Partial<Omit<UserProfile, 'uid' | 'email' | 'messAutoPauseEnabled'>>,
    ) => {
      const path = `users/${targetUid}`;
      const targetUser = users.find((u) => u.uid === targetUid);
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      const enrolledSync: Record<string, unknown> = { updatedAt: serverTimestamp() };

      if (updates.name !== undefined) {
        const val = sanitize(updates.name, 80);
        if (val) {
          payload.name = val;
          enrolledSync.name = val;
        }
      }
      if (updates.collegeId !== undefined) {
        const cleanCollegeId = sanitizeId(updates.collegeId, 32);
        if (cleanCollegeId) {
          payload.collegeId = cleanCollegeId;
        }
      }
      if (updates.registerNo !== undefined) {
        const cleanReg = sanitizeId(updates.registerNo, 32);
        if (cleanReg) {
          payload.registerNo = cleanReg;
          payload.collegeId = cleanReg;
          enrolledSync.registerNo = cleanReg;
        }
      }
      if (updates.role !== undefined) {
        payload.role = updates.role;
        if (updates.role !== 'student') {
          payload.messAutoPauseEnabled = false;
        } else {
          payload.messAutoPauseEnabled = true;
        }
      }
      if (updates.block !== undefined) {
        payload.block = updates.block;
        enrolledSync.block = updates.block;
      }
      if (updates.floor !== undefined) {
        payload.floor = Math.min(10, Math.max(0, Number(updates.floor) || 0));
      }
      if (updates.room !== undefined) {
        const val = sanitize(updates.room, 20);
        if (val) {
          payload.room = val;
          enrolledSync.room = val;
        }
      }
      if (updates.department !== undefined) {
        const val = sanitize(updates.department, 80);
        if (val) {
          payload.department = val;
        }
      }
      if (updates.deptAndSec !== undefined) {
        const ds = sanitize(updates.deptAndSec, 80);
        if (ds) {
          payload.deptAndSec = ds;
          payload.department = ds;
          enrolledSync.deptAndSec = ds;
        }
      }
      if (updates.age !== undefined) {
        const val = Math.min(99, Math.max(10, Number(updates.age) || 18));
        payload.age = val;
        enrolledSync.age = val;
      }
      if (updates.bloodGroup !== undefined) {
        const val = sanitize(updates.bloodGroup, 8);
        if (val) {
          payload.bloodGroup = val;
          enrolledSync.bloodGroup = val;
        }
      }
      if (updates.address !== undefined) {
        const val = sanitize(updates.address, 300);
        if (val) {
          payload.address = val;
          enrolledSync.address = val;
        }
      }
      if (updates.year !== undefined) {
        payload.year = Math.min(6, Math.max(0, Number(updates.year) || 0));
      }
      if (updates.phone !== undefined) {
        const val = sanitize(updates.phone, 24);
        payload.phone = val;
        enrolledSync.phone = val;
      }
      if (updates.parentName !== undefined) {
        const val = sanitize(updates.parentName, 80);
        if (val) {
          payload.parentName = val;
          enrolledSync.parentName = val;
        }
      }
      if (updates.parentPhone !== undefined) {
        const val = sanitize(updates.parentPhone, 24);
        if (val) {
          payload.parentPhone = val;
          enrolledSync.parentPhone = val;
        }
      }

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, path), payload);

        if (targetUser) {
          const emailKey = emailToDocId(targetUser.email);
          const nextRole = updates.role ?? targetUser.role;

          if (nextRole === 'student') {
            const existingEnrolled = enrolledStudents.find((s) => s.id === emailKey);
            if (existingEnrolled) {
              if (Object.keys(enrolledSync).length > 1) {
                batch.update(doc(db, `enrolledStudents/${emailKey}`), enrolledSync);
              }
            } else if (uid && profile) {
              const fallbackReg =
                (payload.registerNo as string | undefined) ||
                sanitizeId(targetUser.registerNo || targetUser.collegeId, 32) ||
                targetUser.uid.slice(0, 10).toUpperCase();
              batch.set(doc(db, `enrolledStudents/${emailKey}`), {
                id: emailKey,
                email: targetUser.email.trim().toLowerCase(),
                name: (payload.name as string | undefined) || targetUser.name,
                registerNo: fallbackReg,
                deptAndSec:
                  (payload.deptAndSec as string | undefined) ||
                  targetUser.deptAndSec ||
                  targetUser.department ||
                  'General',
                age: (payload.age as number | undefined) || targetUser.age || 18,
                bloodGroup:
                  (payload.bloodGroup as string | undefined) ||
                  targetUser.bloodGroup ||
                  'O+',
                address:
                  (payload.address as string | undefined) ||
                  targetUser.address ||
                  'Hostel Resident',
                block: (payload.block as BlockName | undefined) || targetUser.block || 'A1',
                room: (payload.room as string | undefined) || targetUser.room || '101',
                phone: (payload.phone as string | undefined) ?? targetUser.phone ?? '',
                parentName:
                  (payload.parentName as string | undefined) ||
                  targetUser.parentName ||
                  'Guardian',
                parentPhone:
                  (payload.parentPhone as string | undefined) ||
                  targetUser.parentPhone ||
                  'Not provided',
                enrolledByUid: uid,
                enrolledByName: profile.name,
                enrolledOn: isoFromToday(0),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
            if (staffInvites.some((s) => s.id === emailKey)) {
              batch.delete(doc(db, `staffInvites/${emailKey}`));
            }
          } else {
            // Promoted/updated to tutor or supervisor — remove any stale student roster entry
            if (enrolledStudents.some((s) => s.id === emailKey)) {
              batch.delete(doc(db, `enrolledStudents/${emailKey}`));
            }
          }
        }

        await batch.commit();
        void recordAuditLog({
          category: 'directory',
          action: updates.role ? 'Updated account & role' : 'Updated account record',
          summary: `Updated ${targetUser?.name || targetUid}${updates.role ? ` (role: ${updates.role})` : ''}.`,
          targetLabel: targetUser?.email || targetUid,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [users, enrolledStudents, staffInvites, uid, profile, recordAuditLog],
  );

  const deleteUserRecord = useCallback(
    async (targetUid: string) => {
      const path = `users/${targetUid}`;
      try {
        let targetUser = users.find((u) => u.uid === targetUid);
        if (!targetUser) {
          const snap = await getDoc(doc(db, path));
          if (snap.exists()) {
            targetUser = snap.data() as UserProfile;
          }
        }
        const batch = writeBatch(db);
        batch.delete(doc(db, path));
        if (targetUser) {
          const emailKey = emailToDocId(targetUser.email);
          if (targetUser.role === 'student') {
            batch.delete(doc(db, `enrolledStudents/${emailKey}`));
          } else if (staffInvites.some((s) => s.id === emailKey)) {
            batch.delete(doc(db, `staffInvites/${emailKey}`));
          }
        }
        await batch.commit();
        void recordAuditLog({
          category: 'directory',
          action: 'Deleted user account',
          summary: `Removed ${targetUser?.name || targetUid} (${targetUser?.role || 'user'}) from UniTel.`,
          targetLabel: targetUser?.email || targetUid,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [users, staffInvites, recordAuditLog],
  );

  const enrollStudent = useCallback(
    async (draft: EnrolledStudentDraft): Promise<EnrolledStudent> => {
      if (!uid || !effectiveProfile) throw new Error('Not signed in.');
      const normalizedEmail = draft.email.trim().toLowerCase();
      if (isAdminEmail(normalizedEmail)) {
        throw new Error('The Management account cannot be enrolled as a student.');
      }
      const id = emailToDocId(normalizedEmail);
      const cleanReg = sanitizeId(draft.registerNo, 32);
      if (!cleanReg) {
        throw new Error('Register number must contain letters or numbers.');
      }
      const created: EnrolledStudent = {
        id,
        email: normalizedEmail,
        name: sanitize(draft.name, 80),
        registerNo: cleanReg,
        deptAndSec: sanitize(draft.deptAndSec, 80),
        age: Math.min(99, Math.max(10, Number(draft.age) || 18)),
        bloodGroup: sanitize(draft.bloodGroup, 8),
        address: sanitize(draft.address, 300),
        block: draft.block,
        room: sanitize(draft.room, 20),
        phone: sanitize(draft.phone, 24),
        parentName: sanitize(draft.parentName, 80),
        parentPhone: sanitize(draft.parentPhone, 24),
        enrolledByUid: uid,
        enrolledByName: effectiveProfile.name,
        enrolledOn: isoFromToday(0),
      };
      const path = `enrolledStudents/${id}`;
      try {
        await setDoc(doc(db, path), {
          ...created,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        void recordAuditLog({
          category: 'directory',
          action: 'Enrolled student',
          summary: `Enrolled ${created.name} (${created.registerNo}) in ${created.block}-${created.room}.`,
          targetLabel: created.email,
        });
        return created;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid, effectiveProfile, recordAuditLog],
  );

  const submitStudentAccessRequest = useCallback(
    async (draft: {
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
    }): Promise<StudentRequest> => {
      if (!uid || !email) throw new Error('Not signed in.');
      const normalizedEmail = email.trim().toLowerCase();
      if (isAdminEmail(normalizedEmail)) {
        throw new Error('Management account cannot request student access.');
      }
      const id = emailToDocId(normalizedEmail);
      const cleanReg = sanitizeId(draft.registerNo, 32);
      if (!cleanReg) {
        throw new Error('Register number must contain letters or numbers.');
      }
      const requestPayload: StudentRequest = {
        id,
        uid,
        email: normalizedEmail,
        name: sanitize(draft.name, 80),
        registerNo: cleanReg,
        deptAndSec: sanitize(draft.deptAndSec, 80),
        age: Math.min(99, Math.max(10, Number(draft.age) || 18)),
        bloodGroup: sanitize(draft.bloodGroup, 8),
        address: sanitize(draft.address, 300),
        block: draft.block,
        room: sanitize(draft.room, 20),
        phone: sanitize(draft.phone, 24),
        parentName: sanitize(draft.parentName, 80),
        parentPhone: sanitize(draft.parentPhone, 24),
        requestedOn: isoFromToday(0),
        status: 'pending',
      };
      const path = `studentRequests/${id}`;
      try {
        await setDoc(doc(db, path), {
          ...requestPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setPendingStudentRequest(requestPayload);
        return requestPayload;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid, email],
  );

  const cancelStudentAccessRequest = useCallback(async () => {
    if (!uid || !email) return;
    const id = emailToDocId(email);
    const path = `studentRequests/${id}`;
    try {
      await deleteDoc(doc(db, path));
      setPendingStudentRequest(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }, [uid, email]);

  const approveStudentRequest = useCallback(
    async (requestId: string) => {
      if (!uid || !effectiveProfile) throw new Error('Not signed in.');
      const req = studentRequests.find((r) => r.id === requestId);
      if (!req) throw new Error('Student request not found.');

      const batch = writeBatch(db);
      const enrolledData: EnrolledStudent = {
        id: req.id,
        email: req.email,
        name: req.name,
        registerNo: req.registerNo,
        deptAndSec: req.deptAndSec,
        age: req.age,
        bloodGroup: req.bloodGroup,
        address: req.address,
        block: req.block,
        room: req.room,
        phone: req.phone,
        parentName: req.parentName,
        parentPhone: req.parentPhone,
        enrolledByUid: uid,
        enrolledByName: effectiveProfile.name,
        enrolledOn: isoFromToday(0),
      };
      batch.set(doc(db, `enrolledStudents/${req.id}`), {
        ...enrolledData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.delete(doc(db, `studentRequests/${req.id}`));

      await batch.commit();
      void recordAuditLog({
        category: 'directory',
        action: 'Accepted student access request',
        summary: `Accepted and enrolled student ${req.name} (${req.registerNo}) in ${req.block}-${req.room}.`,
        targetLabel: req.email,
      });
    },
    [uid, effectiveProfile, studentRequests, recordAuditLog],
  );

  const declineStudentRequest = useCallback(
    async (requestId: string) => {
      const req = studentRequests.find((r) => r.id === requestId);
      if (!req) return;
      const path = `studentRequests/${requestId}`;
      try {
        await deleteDoc(doc(db, path));
        void recordAuditLog({
          category: 'directory',
          action: 'Declined student access request',
          summary: `Declined student access request for ${req.name} (${req.email}).`,
          targetLabel: req.email,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [studentRequests, recordAuditLog],
  );

  const updateEnrolledStudent = useCallback(
    async (
      studentKey: string,
      updates: Partial<Omit<EnrolledStudentDraft, 'email'>>,
    ) => {
      const target = enrolledStudents.find(
        (s) => s.id === studentKey || emailToDocId(s.email) === studentKey,
      );
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      const userSyncPayload: Record<string, unknown> = { updatedAt: serverTimestamp() };

      if (updates.name !== undefined) {
        const val = sanitize(updates.name, 80);
        payload.name = val;
        userSyncPayload.name = val;
      }
      if (updates.registerNo !== undefined) {
        const val = sanitizeId(updates.registerNo, 64);
        if (val) {
          payload.registerNo = val;
          userSyncPayload.registerNo = val;
          userSyncPayload.collegeId = val;
        }
      }
      if (updates.deptAndSec !== undefined) {
        const val = sanitize(updates.deptAndSec, 80);
        payload.deptAndSec = val;
        userSyncPayload.deptAndSec = val;
        userSyncPayload.department = val;
      }
      if (updates.age !== undefined) {
        const val = Math.min(99, Math.max(10, Number(updates.age) || 18));
        payload.age = val;
        userSyncPayload.age = val;
      }
      if (updates.bloodGroup !== undefined) {
        const val = sanitize(updates.bloodGroup, 8);
        payload.bloodGroup = val;
        userSyncPayload.bloodGroup = val;
      }
      if (updates.address !== undefined) {
        const val = sanitize(updates.address, 300);
        payload.address = val;
        userSyncPayload.address = val;
      }
      if (updates.block !== undefined) {
        payload.block = updates.block;
        userSyncPayload.block = updates.block;
      }
      if (updates.room !== undefined) {
        const val = sanitize(updates.room, 20);
        payload.room = val;
        userSyncPayload.room = val;
      }
      if (updates.phone !== undefined) {
        const val = sanitize(updates.phone, 24);
        payload.phone = val;
        userSyncPayload.phone = val;
      }
      if (updates.parentName !== undefined) {
        const val = sanitize(updates.parentName, 80);
        payload.parentName = val;
        userSyncPayload.parentName = val;
      }
      if (updates.parentPhone !== undefined) {
        const val = sanitize(updates.parentPhone, 24);
        payload.parentPhone = val;
        userSyncPayload.parentPhone = val;
      }

      const path = `enrolledStudents/${studentKey}`;
      try {
        // 1. Primary roster update in Firestore
        await updateDoc(doc(db, path), payload);

        // 2. Non-blocking user profile sync if the student has signed in before
        if (target) {
          const matchingUser = users.find(
            (u) => u.email.toLowerCase() === target.email.toLowerCase(),
          );
          if (matchingUser) {
            try {
              await updateDoc(doc(db, `users/${matchingUser.uid}`), userSyncPayload);
            } catch (syncErr) {
              console.warn('Student user account profile sync skipped or non-fatal:', syncErr);
            }
          }
        }

        void recordAuditLog({
          category: 'directory',
          action: 'Updated student bio',
          summary: `Updated roster record for ${target?.name || studentKey}.`,
          targetLabel: target?.email || studentKey,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [enrolledStudents, users, recordAuditLog],
  );

  const deleteEnrolledStudent = useCallback(
    async (studentKey: string) => {
      const path = `enrolledStudents/${studentKey}`;
      try {
        const targetRecord = enrolledStudents.find((s) => s.id === studentKey);
        let targetEmail = targetRecord?.email;
        if (!targetEmail) {
          const snap = await getDoc(doc(db, path));
          if (snap.exists()) {
            targetEmail = (snap.data() as EnrolledStudent).email;
          }
        }
        const batch = writeBatch(db);
        batch.delete(doc(db, path));
        if (targetEmail) {
          const normalized = targetEmail.trim().toLowerCase();
          const matchingUsers = users.filter(
            (u) =>
              u.role === 'student' &&
              u.email.trim().toLowerCase() === normalized &&
              u.uid !== uid,
          );
          for (const u of matchingUsers) {
            batch.delete(doc(db, `users/${u.uid}`));
          }
        }
        await batch.commit();
        void recordAuditLog({
          category: 'directory',
          action: 'Removed enrolled student',
          summary: `Removed ${targetRecord?.name || targetEmail || studentKey} from student roster.`,
          targetLabel: targetEmail || studentKey,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [enrolledStudents, users, uid, recordAuditLog],
  );

  const inviteStaffMember = useCallback(
    async (draft: StaffInviteDraft): Promise<StaffInvite> => {
      if (!uid || !effectiveProfile) throw new Error('Not signed in.');
      const normalizedEmail = draft.email.trim().toLowerCase();
      const id = emailToDocId(normalizedEmail);
      const cleanStaffId = sanitizeId(draft.staffId, 32);
      if (!cleanStaffId) {
        throw new Error('Staff ID must contain letters or numbers.');
      }
      const created: StaffInvite = {
        id,
        email: normalizedEmail,
        name: sanitize(draft.name, 80),
        staffId: cleanStaffId,
        role: draft.role,
        department: sanitize(draft.department, 80) || 'Hostel Administration',
        phone: sanitize(draft.phone, 24),
        invitedByUid: uid,
        invitedByName: effectiveProfile.name,
        invitedOn: isoFromToday(0),
      };
      const path = `staffInvites/${id}`;
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, path), {
          ...created,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        // If this user already has a profile doc, update their role & staff details immediately too
        const existingUser = users.find(
          (u) => u.email.trim().toLowerCase() === normalizedEmail,
        );
        if (existingUser && existingUser.uid !== uid) {
          batch.update(doc(db, `users/${existingUser.uid}`), {
            role: created.role,
            name: created.name,
            collegeId: created.staffId,
            department: created.department,
            phone: created.phone,
            messAutoPauseEnabled: false,
            updatedAt: serverTimestamp(),
          });
          if (enrolledStudents.some((s) => s.id === id)) {
            batch.delete(doc(db, `enrolledStudents/${id}`));
          }
        }
        await batch.commit();
        void recordAuditLog({
          category: 'directory',
          action: 'Authorized staff member',
          summary: `Authorized ${created.name} (${created.staffId}) as ${created.role === 'tutor' ? 'Resident Tutor' : 'Hostel Supervisor'}.`,
          targetLabel: created.email,
        });
        return created;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid, effectiveProfile, users, enrolledStudents, recordAuditLog],
  );

  const deleteStaffInvite = useCallback(
    async (staffKey: string) => {
      const path = `staffInvites/${staffKey}`;
      const existing = staffInvites.find((s) => s.id === staffKey);
      try {
        await deleteDoc(doc(db, path));
        void recordAuditLog({
          category: 'directory',
          action: 'Revoked staff invite',
          summary: `Removed staff authorization for ${existing?.name || staffKey}.`,
          targetLabel: existing?.email || staffKey,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [staffInvites, recordAuditLog],
  );

  const addTechnician = useCallback(
    async (payload: Omit<Technician, 'id'>): Promise<Technician> => {
      const id = makeShortCode('TECH');
      const created: Technician = {
        id,
        name: sanitize(payload.name, 80),
        specialty: sanitize(payload.specialty, 60) || 'General maintenance',
        phone: sanitize(payload.phone, 24),
      };
      const path = `technicians/${id}`;
      try {
        await setDoc(doc(db, path), {
          ...created,
          updatedAt: serverTimestamp(),
        });
        void recordAuditLog({
          category: 'repairs',
          action: 'Added technician',
          summary: `Added technician ${created.name} (${created.specialty}).`,
          targetLabel: created.id,
        });
        return created;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [recordAuditLog],
  );

  const deleteTechnician = useCallback(
    async (techId: string) => {
      const path = `technicians/${techId}`;
      const target = technicians.find((t) => t.id === techId);
      try {
        await deleteDoc(doc(db, path));
        void recordAuditLog({
          category: 'repairs',
          action: 'Removed technician',
          summary: `Removed technician ${target?.name || techId}.`,
          targetLabel: techId,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [technicians, recordAuditLog],
  );

  const toggleAutoPause = useCallback(async () => {
    if (!uid || !profile) return;
    const nextEnabled = !profile.messAutoPauseEnabled;
    const today = isoFromToday(0);
    const hasApprovedLeaveToday = leaveRequests.some(
      (l) =>
        l.studentUid === uid &&
        l.stage === 'Approved' &&
        l.fromDate <= today &&
        l.returnDate >= today,
    );
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, `users/${uid}`), {
        messAutoPauseEnabled: nextEnabled,
        updatedAt: serverTimestamp(),
      });
      for (const t of messTokens) {
        if (!nextEnabled && t.status === 'Paused') {
          batch.update(doc(db, `messTokens/${t.id}`), {
            status: defaultMealStatusForTime(t.meal),
            updatedAt: serverTimestamp(),
          });
        } else if (nextEnabled && hasApprovedLeaveToday && t.status !== 'Used') {
          batch.update(doc(db, `messTokens/${t.id}`), {
            status: 'Paused',
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      void recordAuditLog({
        category: 'mess',
        action: nextEnabled ? 'Enabled mess auto-pause' : 'Disabled mess auto-pause',
        summary: `Set leave-day mess auto-pause to ${nextEnabled ? 'ON' : 'OFF'}.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  }, [uid, profile, leaveRequests, messTokens, recordAuditLog]);

  const redeemMessToken = useCallback(
    async (meal: MealType) => {
      const target = messTokens.find((t) => t.meal === meal);
      if (!target) return;
      const path = `messTokens/${target.id}`;
      try {
        await updateDoc(doc(db, path), {
          status: 'Used',
          updatedAt: serverTimestamp(),
        });
        void recordAuditLog({
          category: 'mess',
          action: `Redeemed ${meal} token`,
          summary: `Redeemed ${meal} mess QR token (${target.tokenCode}).`,
          targetLabel: target.tokenCode,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [messTokens, recordAuditLog],
  );

  const togglePauseMessToken = useCallback(
    async (meal: MealType) => {
      const target = messTokens.find((t) => t.meal === meal);
      if (!target || target.status === 'Used') return;
      const nextStatus: MealTokenStatus =
        target.status === 'Paused' ? defaultMealStatusForTime(meal) : 'Paused';
      const path = `messTokens/${target.id}`;
      try {
        await updateDoc(doc(db, path), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        void recordAuditLog({
          category: 'mess',
          action: nextStatus === 'Paused' ? `Paused ${meal}` : `Resumed ${meal}`,
          summary: `${nextStatus === 'Paused' ? 'Paused' : 'Resumed'} ${meal} meal token.`,
          targetLabel: target.tokenCode,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [messTokens, recordAuditLog],
  );

  const resetMyMessTokens = useCallback(async () => {
    if (messTokens.length === 0) return;
    try {
      const batch = writeBatch(db);
      for (const t of messTokens) {
        batch.update(doc(db, `messTokens/${t.id}`), {
          status: defaultMealStatusForTime(t.meal),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'messTokens');
    }
  }, [messTokens]);

  const updateDayMenu = useCallback(
    async (
      day: DayMessMenu['day'],
      meals: Pick<DayMessMenu, 'breakfast' | 'lunch' | 'snacks' | 'dinner'>,
    ) => {
      const path = `menu/${day}`;
      const fullName =
        DAYS_OF_WEEK.find((d) => d.day === day)?.fullName ?? day;
      const cleanList = (items: string[]) =>
        items.map((x) => sanitize(x, 60)).filter(Boolean).slice(0, 12);
      try {
        await setDoc(doc(db, path), {
          day,
          fullName,
          breakfast: cleanList(meals.breakfast),
          lunch: cleanList(meals.lunch),
          snacks: cleanList(meals.snacks),
          dinner: cleanList(meals.dinner),
          updatedAt: serverTimestamp(),
        });
        void recordAuditLog({
          category: 'mess',
          action: 'Updated mess menu',
          summary: `Updated ${fullName} mess menu.`,
          targetLabel: day,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [recordAuditLog],
  );

  const submitLeaveRequest = useCallback(
    async (payload: {
      fromDate: string;
      returnDate: string;
      departureTime: string;
      returnTime: string;
      destination: string;
      reason: string;
    }): Promise<LeaveRequest> => {
      if (!uid || !effectiveProfile) throw new Error('Complete your profile first.');
      if (payload.returnDate < payload.fromDate) {
        throw new Error('Return date cannot be earlier than departure date.');
      }
      const id = makeShortCode('LR');
      const created: LeaveRequest = {
        id,
        studentUid: uid,
        studentId: effectiveProfile.collegeId,
        studentName: effectiveProfile.name,
        studentRoom: effectiveProfile.room,
        fromDate: payload.fromDate,
        returnDate: payload.returnDate,
        departureTime: sanitize(payload.departureTime, 10),
        returnTime: sanitize(payload.returnTime, 10),
        destination: sanitize(payload.destination, 120),
        reason: sanitize(payload.reason, 160),
        stage: 'Parent approval',
        submittedOn: isoFromToday(0),
        parentName: effectiveProfile.parentName
          ? sanitize(effectiveProfile.parentName, 80)
          : undefined,
        parentPhone: effectiveProfile.parentPhone
          ? sanitize(effectiveProfile.parentPhone, 24)
          : undefined,
        parentApproved: false,
      };
      const path = `leaves/${id}`;
      try {
        await setDoc(
          doc(db, path),
          stripUndefined({
            ...created,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        );
        void recordAuditLog({
          category: 'leave',
          action: 'Submitted leave',
          summary: `Requested leave to ${created.destination} (${created.fromDate} → ${created.returnDate}).`,
          targetLabel: created.id,
        });
        return created;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid, effectiveProfile, recordAuditLog],
  );

  const withdrawLeaveRequest = useCallback(
    async (leaveId: string) => {
      const path = `leaves/${leaveId}`;
      const target = leaveRequests.find((l) => l.id === leaveId);
      try {
        await deleteDoc(doc(db, path));
        void recordAuditLog({
          category: 'leave',
          action: 'Removed leave request',
          summary: `Removed leave ${leaveId}${target ? ` for ${target.studentName}` : ''}.`,
          targetLabel: leaveId,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [leaveRequests, recordAuditLog],
  );

  const deleteLeaveRequest = withdrawLeaveRequest;

  const deleteRepairIssue = useCallback(
    async (repairId: string) => {
      const path = `repairs/${repairId}`;
      const target = repairs.find((r) => r.id === repairId);
      try {
        await deleteDoc(doc(db, path));
        void recordAuditLog({
          category: 'repairs',
          action: 'Deleted repair ticket',
          summary: `Deleted repair ${repairId}${target ? ` (${target.title})` : ''}.`,
          targetLabel: repairId,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [repairs, recordAuditLog],
  );

  const markParentNotified = useCallback(
    async (leaveId: string) => {
      const path = `leaves/${leaveId}`;
      const target = leaveRequests.find((l) => l.id === leaveId);
      const now = new Date();
      const stamp = `${isoFromToday(0)} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      try {
        await updateDoc(doc(db, path), {
          parentNotifiedAt: stamp,
          updatedAt: serverTimestamp(),
        });
        void recordAuditLog({
          category: 'leave',
          action: 'Parent notified',
          summary: `Sent parent SMS/WhatsApp notification for ${target?.studentName || leaveId}.`,
          targetLabel: leaveId,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [leaveRequests, recordAuditLog],
  );

  const updateLeaveStage = useCallback(
    async (leaveId: string, stage: LeaveStage, tutorNote?: string) => {
      const path = `leaves/${leaveId}`;
      const target = leaveRequests.find((l) => l.id === leaveId);
      const today = isoFromToday(0);
      try {
        const batch = writeBatch(db);
        const updatePayload: Record<string, unknown> = {
          stage,
          updatedAt: serverTimestamp(),
        };
        if (
          target?.stage === 'Parent approval' &&
          (stage === 'Tutor review' || stage === 'Warden' || stage === 'Approved')
        ) {
          updatePayload.parentApproved = true;
        }
        if (stage === 'Parent approval') {
          updatePayload.parentApproved = false;
        }
        if (tutorNote !== undefined) {
          updatePayload.tutorNote = sanitize(tutorNote, 280);
        }
        batch.update(doc(db, path), updatePayload);

        if (
          target &&
          stage === 'Approved' &&
          target.fromDate <= today &&
          target.returnDate >= today
        ) {
          const studentRecord = users.find((u) => u.uid === target.studentUid);
          const autoPauseOn = studentRecord ? studentRecord.messAutoPauseEnabled : true;
          if (autoPauseOn) {
            const tokenSnap = await getDocs(
              query(
                collection(db, 'messTokens'),
                where('studentUid', '==', target.studentUid),
                where('date', '==', today),
                limit(10),
              ),
            );
            for (const d of tokenSnap.docs) {
              const tok = d.data() as MessToken;
              if (tok.status === 'Upcoming' || tok.status === 'Available') {
                batch.update(d.ref, {
                  status: 'Paused',
                  updatedAt: serverTimestamp(),
                });
              }
            }
          }
        }
        await batch.commit();
        void recordAuditLog({
          category: 'leave',
          action: `Leave → ${stage}`,
          summary: `Moved leave ${leaveId} (${target?.studentName || 'Student'}) to ${stage}.`,
          targetLabel: leaveId,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [leaveRequests, users, recordAuditLog],
  );

  const submitRepairFault = useCallback(
    async (payload: {
      category: RepairCategory;
      description: string;
      isShared?: boolean;
      location?: string;
      title?: string;
    }): Promise<RepairIssue> => {
      if (!uid || !profile) throw new Error('Complete your profile first.');
      const id = makeShortCode('IR');
      const isShared = Boolean(payload.isShared);
      const created: RepairIssue = {
        id,
        title: sanitize(payload.title || payload.category, 80),
        category: payload.category,
        block: profile.block,
        location: sanitize(
          payload.location ||
            (isShared ? `${profile.block} common area` : `Room ${profile.room}`),
          80,
        ),
        reportedByUid: uid,
        reportedById: profile.collegeId,
        reportedByName: profile.name,
        isShared,
        upvotes: isShared ? 1 : 0,
        upvotedBy: isShared ? [uid] : [],
        status: 'Open',
        nextStep: 'Assign technician',
        otpCode: generateOtp(),
        createdOn: isoFromToday(0),
        description: sanitize(
          payload.description || `${payload.category} fault reported by ${profile.name}.`,
          400,
        ),
      };
      const path = `repairs/${id}`;
      try {
        await setDoc(doc(db, path), {
          ...created,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        void recordAuditLog({
          category: 'repairs',
          action: 'Reported repair',
          summary: `Reported ${created.title} at ${created.location}.`,
          targetLabel: created.id,
        });
        return created;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid, profile, recordAuditLog],
  );

  const toggleRepairUpvote = useCallback(
    async (repairId: string) => {
      if (!uid) return;
      const target = repairs.find((r) => r.id === repairId);
      if (!target || !target.isShared || target.status === 'Resolved') return;
      const already = target.upvotedBy.includes(uid);
      const nextCount = Math.max(0, target.upvotedBy.length + (already ? -1 : 1));
      const path = `repairs/${repairId}`;
      try {
        await updateDoc(doc(db, path), {
          upvotedBy: already ? arrayRemove(uid) : arrayUnion(uid),
          upvotes: nextCount,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, repairs],
  );

  const verifyRepairOtp = useCallback(
    async (
      repairId: string,
      enteredCode: string,
    ): Promise<{ ok: boolean; message: string }> => {
      if (!uid) return { ok: false, message: 'Not signed in.' };
      const target = repairs.find((r) => r.id === repairId);
      if (!target) return { ok: false, message: 'Repair ticket not found.' };
      if (target.status === 'Resolved') {
        return { ok: false, message: 'This ticket is already resolved.' };
      }
      if (!target.otpCode) {
        return { ok: false, message: 'No closure OTP generated for this ticket yet.' };
      }
      if (enteredCode.trim() !== target.otpCode) {
        return { ok: false, message: 'Incorrect OTP code. Please check and retry.' };
      }
      const path = `repairs/${repairId}`;
      try {
        await updateDoc(doc(db, path), {
          status: 'Resolved',
          nextStep: 'Closed',
          updatedAt: serverTimestamp(),
        });
        void recordAuditLog({
          category: 'repairs',
          action: 'Resolved repair (OTP)',
          summary: `Confirmed OTP closure for ${repairId} (${target.title}).`,
          targetLabel: repairId,
        });
        return { ok: true, message: `${repairId} verified and marked Resolved.` };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, repairs, recordAuditLog],
  );

  const updateRepairIssue = useCallback(
    async (
      repairId: string,
      updates: { status: RepairStatus; visitWindow: string; technician: string },
    ) => {
      const target = repairs.find((r) => r.id === repairId);
      if (!target) return;
      const tech =
        updates.technician && updates.technician !== 'Unassigned'
          ? sanitize(updates.technician, 80)
          : undefined;
      const payload: Record<string, unknown> = {
        status: updates.status,
        nextStep: nextStepForStatus(updates.status, tech),
        updatedAt: serverTimestamp(),
      };
      if (tech) payload.technician = tech;
      if (updates.visitWindow.trim()) {
        payload.visitWindow = sanitize(updates.visitWindow, 80);
      }
      if (
        !target.otpCode &&
        (updates.status === 'Awaiting OTP' || updates.status === 'Scheduled')
      ) {
        payload.otpCode = generateOtp();
      }
      const path = `repairs/${repairId}`;
      try {
        await updateDoc(doc(db, path), payload);
        void recordAuditLog({
          category: 'repairs',
          action: `Repair → ${updates.status}`,
          summary: `Updated ${repairId} (${target.title}) to ${updates.status}${tech ? ` • ${tech}` : ''}.`,
          targetLabel: repairId,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [repairs, recordAuditLog],
  );

  const addCircular = useCallback(
    async (
      payload: Omit<Circular, 'id' | 'date' | 'authorUid' | 'authorName' | 'authorRole'>,
    ): Promise<Circular> => {
      if (!uid || !profile) throw new Error('Complete your profile first.');
      const id = makeShortCode('CIR');
      const authorRoleLabel =
        profile.role === 'management'
          ? 'Management'
          : profile.role === 'supervisor'
            ? 'Hostel Supervisor'
            : profile.role === 'tutor'
              ? 'Resident Tutor'
              : 'Admin';
      const created: Circular = {
        ...payload,
        id,
        title: sanitize(payload.title, 100),
        subtitle: sanitize(payload.subtitle, 120),
        body: sanitize(payload.body, 600),
        outageWindow: payload.outageWindow
          ? sanitize(payload.outageWindow, 80)
          : undefined,
        date: isoFromToday(0),
        authorUid: uid,
        authorName: profile.name,
        authorRole: authorRoleLabel,
      };
      const path = `circulars/${id}`;
      try {
        await setDoc(
          doc(db, path),
          stripUndefined({
            ...created,
            createdAt: serverTimestamp(),
          }),
        );
        void recordAuditLog({
          category: 'circulars',
          action: created.isOutage ? 'Published outage alert' : 'Published circular',
          summary: `Published "${created.title}" (${created.tag}).`,
          targetLabel: created.id,
        });
        return created;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid, profile, recordAuditLog],
  );

  const deleteCircular = useCallback(
    async (circularId: string) => {
      const path = `circulars/${circularId}`;
      const existing = circulars.find((c) => c.id === circularId);
      try {
        await deleteDoc(doc(db, path));
        void recordAuditLog({
          category: 'circulars',
          action: 'Deleted circular',
          summary: `Removed circular "${existing?.title || circularId}".`,
          targetLabel: circularId,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [circulars, recordAuditLog],
  );

  const clearDatabase = useCallback(async (): Promise<number> => {
    if (!isAdmin || !uid) {
      throw new Error('Only the admin account can clear the database.');
    }
    const collectionsToClear = [
      'enrolledStudents',
      'staffInvites',
      'studentRequests',
      'leaves',
      'repairs',
      'messTokens',
      'menu',
      'circulars',
      'technicians',
      'auditLogs',
      'users',
    ] as const;
    let totalDeleted = 0;

    for (const colName of collectionsToClear) {
      // Delete in bounded batches until empty (keeping the current admin's /users/{uid} doc)
      while (true) {
        let snap;
        try {
          snap = await getDocs(query(collection(db, colName), limit(300)));
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, colName);
          return totalDeleted;
        }
        const docsToDelete =
          colName === 'users'
            ? snap.docs.filter((d) => d.id !== uid)
            : snap.docs;

        if (docsToDelete.length === 0) break;

        const batch = writeBatch(db);
        for (const d of docsToDelete) {
          batch.delete(d.ref);
        }
        try {
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, colName);
          return totalDeleted;
        }
        totalDeleted += docsToDelete.length;

        if (snap.docs.length < 300) break;
      }
    }

    // Clear cached daily mess token init flags so fresh sessions start clean
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith('unitel_tokens_init_')) {
        sessionStorage.removeItem(key);
      }
    }

    return totalDeleted;
  }, [isAdmin, uid]);

  return {
    profile: effectiveProfile,
    profileLoading:
      uid !== null &&
      (!profileLoaded ||
        (profile === null && !enrollmentChecked) ||
        (profile !== null &&
          profile.role === 'student' &&
          !isAdmin &&
          !enrollmentChecked)),
    needsProfile: uid !== null && profileLoaded && profile === null && isAdmin,
    enrollmentMissing:
      uid !== null &&
      profileLoaded &&
      !isAdmin &&
      enrollmentChecked &&
      enrollmentMissing,
    recheckEnrollment,
    isAdmin,
    isStaffUser,
    users,
    enrolledStudents,
    staffInvites,
    auditLogs,
    technicians,
    leaveRequests,
    repairs,
    messTokens,
    weeklyMenu,
    circulars,
    studentRequests,
    pendingStudentRequest,
    createProfile,
    updateMyProfile,
    updateUserRecord,
    deleteUserRecord,
    enrollStudent,
    updateEnrolledStudent,
    deleteEnrolledStudent,
    inviteStaffMember,
    deleteStaffInvite,
    addTechnician,
    deleteTechnician,
    toggleAutoPause,
    redeemMessToken,
    togglePauseMessToken,
    resetMyMessTokens,
    updateDayMenu,
    submitLeaveRequest,
    withdrawLeaveRequest,
    deleteLeaveRequest,
    markParentNotified,
    updateLeaveStage,
    submitRepairFault,
    toggleRepairUpvote,
    verifyRepairOtp,
    updateRepairIssue,
    deleteRepairIssue,
    addCircular,
    deleteCircular,
    submitStudentAccessRequest,
    cancelStudentAccessRequest,
    approveStudentRequest,
    declineStudentRequest,
    clearDatabase,
  };
}
