import { useCallback, useEffect, useState } from 'react';
import {
  createDemoState,
  DEMO_STORAGE_KEY,
  DEMO_STUDENT_UID,
  DEMO_SUPERVISOR_UID,
  DEMO_TUTOR_UID,
  type DemoState,
} from '../data/demoState';
import { DAYS_OF_WEEK, emailToDocId, isoFromToday } from '../lib/dates';
import type {
  Circular,
  DayMessMenu,
  EnrolledStudent,
  LeaveRequest,
  LeaveStage,
  MealTokenStatus,
  MealType,
  RepairCategory,
  RepairIssue,
  RepairStatus,
  Role,
  Technician,
  UserProfile,
} from '../types/unitel';
import type { EnrolledStudentDraft, ProfileDraft } from './useUniTelFirestore';

function loadDemoState(): DemoState {
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return createDemoState();
    const parsed = JSON.parse(raw) as Partial<DemoState>;
    if (
      !Array.isArray(parsed.users) ||
      !Array.isArray(parsed.enrolledStudents) ||
      !Array.isArray(parsed.repairs) ||
      !Array.isArray(parsed.leaveRequests) ||
      !Array.isArray(parsed.messTokens) ||
      !Array.isArray(parsed.weeklyMenu) ||
      !Array.isArray(parsed.circulars) ||
      !Array.isArray(parsed.technicians)
    ) {
      return createDemoState();
    }
    return parsed as DemoState;
  } catch {
    return createDemoState();
  }
}

function makeShortCode(prefix: string): string {
  const ts = Date.now().toString(36).toUpperCase().slice(-3);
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

function roleToDemoUid(role: Role): string {
  if (role === 'tutor') return DEMO_TUTOR_UID;
  if (role === 'supervisor') return DEMO_SUPERVISOR_UID;
  return DEMO_STUDENT_UID;
}

export function useDemoStore(role: Role) {
  const [state, setState] = useState<DemoState>(loadDemoState);

  useEffect(() => {
    try {
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues in demo mode.
    }
  }, [state]);

  const activeUid = roleToDemoUid(role);
  const profile =
    state.users.find((u) => u.uid === activeUid) ??
    state.users.find((u) => u.role === role) ??
    state.users[0];

  const resetDemo = useCallback(() => {
    const fresh = createDemoState();
    setState(fresh);
    try {
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore storage errors.
    }
  }, []);

  const updateMyProfile = useCallback(
    async (updates: Partial<ProfileDraft>) => {
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => {
          if (u.uid !== profile.uid) return u;
          return {
            ...u,
            name: updates.name !== undefined ? updates.name.trim() : u.name,
            collegeId:
              updates.collegeId !== undefined
                ? updates.collegeId.trim().toUpperCase()
                : u.collegeId,
            block: updates.block ?? u.block,
            floor: updates.floor ?? u.floor,
            room: updates.room !== undefined ? updates.room.trim() : u.room,
            department:
              updates.department !== undefined
                ? updates.department.trim()
                : u.department,
            year: updates.year ?? u.year,
            phone: updates.phone !== undefined ? updates.phone.trim() : u.phone,
            parentName:
              updates.parentName !== undefined
                ? updates.parentName.trim()
                : u.parentName,
            parentPhone:
              updates.parentPhone !== undefined
                ? updates.parentPhone.trim()
                : u.parentPhone,
          };
        }),
      }));
    },
    [profile.uid],
  );

  const updateUserRecord = useCallback(
    async (
      targetUid: string,
      updates: Partial<Omit<UserProfile, 'uid' | 'email' | 'messAutoPauseEnabled'>>,
    ) => {
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.uid === targetUid ? { ...u, ...updates } : u)),
      }));
    },
    [],
  );

  const deleteUserRecord = useCallback(async (targetUid: string) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.filter((u) => u.uid !== targetUid),
    }));
  }, []);

  const enrollStudent = useCallback(
    async (draft: EnrolledStudentDraft): Promise<EnrolledStudent> => {
      const normalizedEmail = draft.email.trim().toLowerCase();
      const created: EnrolledStudent = {
        id: emailToDocId(normalizedEmail),
        email: normalizedEmail,
        name: draft.name.trim(),
        registerNo: draft.registerNo.trim().toUpperCase(),
        deptAndSec: draft.deptAndSec.trim(),
        age: Math.min(99, Math.max(10, Number(draft.age) || 18)),
        bloodGroup: draft.bloodGroup.trim(),
        address: draft.address.trim(),
        block: draft.block,
        room: draft.room.trim(),
        phone: draft.phone.trim(),
        parentName: draft.parentName.trim(),
        parentPhone: draft.parentPhone.trim(),
        enrolledByUid: profile.uid,
        enrolledByName: profile.name,
        enrolledOn: isoFromToday(0),
      };
      setState((prev) => ({
        ...prev,
        enrolledStudents: [
          created,
          ...prev.enrolledStudents.filter((s) => s.id !== created.id),
        ].sort((a, b) => a.name.localeCompare(b.name)),
      }));
      return created;
    },
    [profile.uid, profile.name],
  );

  const updateEnrolledStudent = useCallback(
    async (
      studentKey: string,
      updates: Partial<Omit<EnrolledStudentDraft, 'email'>>,
    ) => {
      setState((prev) => {
        const target = prev.enrolledStudents.find((s) => s.id === studentKey);
        if (!target) return prev;
        const nextEnrolled: EnrolledStudent = {
          ...target,
          ...updates,
          registerNo:
            updates.registerNo !== undefined
              ? updates.registerNo.trim().toUpperCase()
              : target.registerNo,
        };
        return {
          ...prev,
          enrolledStudents: prev.enrolledStudents.map((s) =>
            s.id === studentKey ? nextEnrolled : s,
          ),
          users: prev.users.map((u) => {
            if (u.email.toLowerCase() !== target.email.toLowerCase()) return u;
            return {
              ...u,
              name: nextEnrolled.name,
              collegeId: nextEnrolled.registerNo,
              registerNo: nextEnrolled.registerNo,
              deptAndSec: nextEnrolled.deptAndSec,
              department: nextEnrolled.deptAndSec,
              age: nextEnrolled.age,
              bloodGroup: nextEnrolled.bloodGroup,
              address: nextEnrolled.address,
              block: nextEnrolled.block,
              room: nextEnrolled.room,
              phone: nextEnrolled.phone,
              parentName: nextEnrolled.parentName,
              parentPhone: nextEnrolled.parentPhone,
            };
          }),
        };
      });
    },
    [],
  );

  const deleteEnrolledStudent = useCallback(async (studentKey: string) => {
    setState((prev) => ({
      ...prev,
      enrolledStudents: prev.enrolledStudents.filter((s) => s.id !== studentKey),
    }));
  }, []);

  const addTechnician = useCallback(
    async (payload: Omit<Technician, 'id'>): Promise<Technician> => {
      const created: Technician = {
        id: makeShortCode('TECH'),
        name: payload.name.trim(),
        specialty: payload.specialty.trim() || 'General maintenance',
        phone: payload.phone.trim(),
      };
      setState((prev) => ({
        ...prev,
        technicians: [...prev.technicians, created].sort((a, b) =>
          a.name.localeCompare(b.name),
        ),
      }));
      return created;
    },
    [],
  );

  const deleteTechnician = useCallback(async (techId: string) => {
    setState((prev) => ({
      ...prev,
      technicians: prev.technicians.filter((t) => t.id !== techId),
    }));
  }, []);

  const toggleAutoPause = useCallback(async () => {
    const today = isoFromToday(0);
    setState((prev) => {
      const student = prev.users.find((u) => u.uid === DEMO_STUDENT_UID);
      if (!student) return prev;
      const nextEnabled = !student.messAutoPauseEnabled;
      const hasApprovedLeaveToday = prev.leaveRequests.some(
        (l) =>
          l.studentUid === DEMO_STUDENT_UID &&
          l.stage === 'Approved' &&
          l.fromDate <= today &&
          l.returnDate >= today,
      );
      return {
        ...prev,
        users: prev.users.map((u) =>
          u.uid === DEMO_STUDENT_UID ? { ...u, messAutoPauseEnabled: nextEnabled } : u,
        ),
        messTokens: prev.messTokens.map((t) => {
          if (!nextEnabled && t.status === 'Paused') {
            return { ...t, status: defaultMealStatusForTime(t.meal) };
          }
          if (nextEnabled && hasApprovedLeaveToday && t.status !== 'Used') {
            return { ...t, status: 'Paused' };
          }
          return t;
        }),
      };
    });
  }, []);

  const redeemMessToken = useCallback(async (meal: MealType) => {
    setState((prev) => ({
      ...prev,
      messTokens: prev.messTokens.map((t) =>
        t.meal === meal ? { ...t, status: 'Used' } : t,
      ),
    }));
  }, []);

  const togglePauseMessToken = useCallback(async (meal: MealType) => {
    setState((prev) => ({
      ...prev,
      messTokens: prev.messTokens.map((t) => {
        if (t.meal !== meal || t.status === 'Used') return t;
        return {
          ...t,
          status: t.status === 'Paused' ? defaultMealStatusForTime(meal) : 'Paused',
        };
      }),
    }));
  }, []);

  const resetMyMessTokens = useCallback(async () => {
    setState((prev) => ({
      ...prev,
      messTokens: prev.messTokens.map((t) => ({
        ...t,
        status: defaultMealStatusForTime(t.meal),
      })),
    }));
  }, []);

  const updateDayMenu = useCallback(
    async (
      day: DayMessMenu['day'],
      meals: Pick<DayMessMenu, 'breakfast' | 'lunch' | 'snacks' | 'dinner'>,
    ) => {
      const fullName = DAYS_OF_WEEK.find((d) => d.day === day)?.fullName ?? day;
      setState((prev) => {
        const exists = prev.weeklyMenu.some((m) => m.day === day);
        const updated: DayMessMenu = { day, fullName, ...meals };
        return {
          ...prev,
          weeklyMenu: exists
            ? prev.weeklyMenu.map((m) => (m.day === day ? updated : m))
            : [...prev.weeklyMenu, updated],
        };
      });
    },
    [],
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
      const created: LeaveRequest = {
        id: makeShortCode('LR'),
        studentUid: profile.uid,
        studentId: profile.collegeId,
        studentName: profile.name,
        studentRoom: profile.room,
        fromDate: payload.fromDate,
        returnDate: payload.returnDate,
        departureTime: payload.departureTime,
        returnTime: payload.returnTime,
        destination: payload.destination.trim(),
        reason: payload.reason.trim(),
        stage: 'Parent approval',
        submittedOn: isoFromToday(0),
        parentName: profile.parentName,
        parentPhone: profile.parentPhone,
        parentApproved: false,
      };
      setState((prev) => ({
        ...prev,
        leaveRequests: [created, ...prev.leaveRequests],
      }));
      return created;
    },
    [profile],
  );

  const withdrawLeaveRequest = useCallback(async (leaveId: string) => {
    setState((prev) => ({
      ...prev,
      leaveRequests: prev.leaveRequests.filter((l) => l.id !== leaveId),
    }));
  }, []);

  const markParentNotified = useCallback(async (leaveId: string) => {
    const now = new Date();
    const stamp = `${isoFromToday(0)} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setState((prev) => ({
      ...prev,
      leaveRequests: prev.leaveRequests.map((l) =>
        l.id === leaveId ? { ...l, parentNotifiedAt: stamp } : l,
      ),
    }));
  }, []);

  const updateLeaveStage = useCallback(
    async (leaveId: string, stage: LeaveStage, tutorNote?: string) => {
      const today = isoFromToday(0);
      setState((prev) => {
        const target = prev.leaveRequests.find((l) => l.id === leaveId);
        const shouldPause =
          Boolean(target) &&
          target?.studentUid === DEMO_STUDENT_UID &&
          stage === 'Approved' &&
          target.fromDate <= today &&
          target.returnDate >= today;
        return {
          ...prev,
          leaveRequests: prev.leaveRequests.map((l) =>
            l.id === leaveId
              ? {
                  ...l,
                  stage,
                  parentApproved:
                    l.stage === 'Parent approval' &&
                    (stage === 'Tutor review' ||
                      stage === 'Warden' ||
                      stage === 'Approved')
                      ? true
                      : stage === 'Parent approval'
                        ? false
                        : l.parentApproved,
                  tutorNote:
                    tutorNote !== undefined && tutorNote.trim()
                      ? tutorNote.trim()
                      : l.tutorNote,
                }
              : l,
          ),
          messTokens: shouldPause
            ? prev.messTokens.map((t) =>
                t.status === 'Upcoming' ? { ...t, status: 'Paused' } : t,
              )
            : prev.messTokens,
        };
      });
    },
    [],
  );

  const submitRepairFault = useCallback(
    async (payload: {
      category: RepairCategory;
      description: string;
      isShared?: boolean;
      location?: string;
      title?: string;
    }): Promise<RepairIssue> => {
      const isShared = Boolean(payload.isShared);
      const created: RepairIssue = {
        id: makeShortCode('IR'),
        title: (payload.title || payload.category).trim(),
        category: payload.category,
        block: profile.block,
        location: (
          payload.location ||
          (isShared ? `${profile.block} common area` : `Room ${profile.room}`)
        ).trim(),
        reportedByUid: profile.uid,
        reportedById: profile.collegeId,
        reportedByName: profile.name,
        isShared,
        upvotes: isShared ? 1 : 0,
        upvotedBy: isShared ? [profile.uid] : [],
        status: 'Open',
        nextStep: 'Assign technician',
        otpCode: generateOtp(),
        createdOn: isoFromToday(0),
        description: (
          payload.description || `${payload.category} fault reported by ${profile.name}.`
        ).trim(),
      };
      setState((prev) => ({
        ...prev,
        repairs: [created, ...prev.repairs],
      }));
      return created;
    },
    [profile],
  );

  const toggleRepairUpvote = useCallback(
    async (repairId: string) => {
      setState((prev) => ({
        ...prev,
        repairs: prev.repairs.map((r) => {
          if (r.id !== repairId || !r.isShared || r.status === 'Resolved') return r;
          const already = r.upvotedBy.includes(profile.uid);
          const upvotedBy = already
            ? r.upvotedBy.filter((id) => id !== profile.uid)
            : [...r.upvotedBy, profile.uid];
          return {
            ...r,
            upvotedBy,
            upvotes: upvotedBy.length,
          };
        }),
      }));
    },
    [profile.uid],
  );

  const verifyRepairOtp = useCallback(
    async (
      repairId: string,
      enteredCode: string,
    ): Promise<{ ok: boolean; message: string }> => {
      const target = state.repairs.find((r) => r.id === repairId);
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
      setState((prev) => ({
        ...prev,
        repairs: prev.repairs.map((r) =>
          r.id === repairId ? { ...r, status: 'Resolved', nextStep: 'Closed' } : r,
        ),
      }));
      return { ok: true, message: `${repairId} verified and marked Resolved.` };
    },
    [state.repairs],
  );

  const updateRepairIssue = useCallback(
    async (
      repairId: string,
      updates: { status: RepairStatus; visitWindow: string; technician: string },
    ) => {
      const tech =
        updates.technician && updates.technician !== 'Unassigned'
          ? updates.technician.trim()
          : undefined;
      setState((prev) => ({
        ...prev,
        repairs: prev.repairs.map((r) => {
          if (r.id !== repairId) return r;
          return {
            ...r,
            status: updates.status,
            technician: tech ?? r.technician,
            visitWindow: updates.visitWindow.trim() || r.visitWindow,
            nextStep: nextStepForStatus(updates.status, tech),
            otpCode:
              !r.otpCode &&
              (updates.status === 'Awaiting OTP' || updates.status === 'Scheduled')
                ? generateOtp()
                : r.otpCode,
          };
        }),
      }));
    },
    [],
  );

  const addCircular = useCallback(
    async (
      payload: Omit<Circular, 'id' | 'date' | 'authorUid' | 'authorName' | 'authorRole'>,
    ): Promise<Circular> => {
      const authorRoleLabel =
        profile.role === 'supervisor'
          ? 'Hostel Supervisor'
          : profile.role === 'tutor'
            ? 'Resident Tutor'
            : 'Student';
      const created: Circular = {
        ...payload,
        id: makeShortCode('CIR'),
        date: isoFromToday(0),
        authorUid: profile.uid,
        authorName: profile.name,
        authorRole: authorRoleLabel,
      };
      setState((prev) => ({
        ...prev,
        circulars: [created, ...prev.circulars],
      }));
      return created;
    },
    [profile],
  );

  const deleteCircular = useCallback(async (circularId: string) => {
    setState((prev) => ({
      ...prev,
      circulars: prev.circulars.filter((c) => c.id !== circularId),
    }));
  }, []);

  return {
    profile,
    users: state.users,
    enrolledStudents: state.enrolledStudents,
    technicians: state.technicians,
    leaveRequests: state.leaveRequests,
    repairs: state.repairs,
    messTokens: state.messTokens,
    weeklyMenu: state.weeklyMenu,
    circulars: state.circulars,
    resetDemo,
    updateMyProfile,
    updateUserRecord,
    deleteUserRecord,
    enrollStudent,
    updateEnrolledStudent,
    deleteEnrolledStudent,
    addTechnician,
    deleteTechnician,
    toggleAutoPause,
    redeemMessToken,
    togglePauseMessToken,
    resetMyMessTokens,
    updateDayMenu,
    submitLeaveRequest,
    withdrawLeaveRequest,
    markParentNotified,
    updateLeaveStage,
    submitRepairFault,
    toggleRepairUpvote,
    verifyRepairOtp,
    updateRepairIssue,
    addCircular,
    deleteCircular,
  };
}
