export type Role = 'student' | 'tutor' | 'supervisor' | 'management';

export type StudentTab = 'home' | 'leave' | 'mess' | 'repairs';

export type TutorSection = 'leave' | 'students' | 'complaints' | 'circulars';

export type SupervisorSection = 'issues' | 'records' | 'mess' | 'circulars' | 'team';

export type ManagementSection =
  | 'overview'
  | 'activity'
  | 'people'
  | 'operations'
  | 'circulars';

export type AuditCategory =
  | 'directory'
  | 'leave'
  | 'repairs'
  | 'mess'
  | 'circulars'
  | 'system';

export interface AuditLog {
  id: string;
  actorUid: string;
  actorName: string;
  actorEmail: string;
  actorRole: Role;
  category: AuditCategory;
  action: string;
  summary: string;
  targetLabel?: string;
  date: string; // ISO yyyy-mm-dd
  timestampLabel: string; // e.g. 2026-12-23 09:27
}

export type BlockName = 'A1' | 'A2' | 'A3' | 'B1';

export const BLOCK_OPTIONS: BlockName[] = ['A1', 'A2', 'A3', 'B1'];

export const BLOOD_GROUP_OPTIONS = [
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
] as const;

export type LeaveStage =
  | 'Submitted'
  | 'Parent approval'
  | 'Tutor review'
  | 'Warden'
  | 'Approved'
  | 'Declined';

export type RepairCategory = 'Plumbing' | 'Electrical' | 'Carpentry' | 'Other';

export type RepairStatus = 'Open' | 'Scheduled' | 'Awaiting OTP' | 'Resolved';

export type MealType = 'Breakfast' | 'Lunch' | 'Dinner';

export type MealTokenStatus = 'Used' | 'Available' | 'Upcoming' | 'Paused';

export type CircularTag = 'Pinned' | 'New' | 'Fixed' | 'Outage' | 'Info';

export interface EnrolledStudent {
  id: string; // deterministic slug from lowercase email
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
  enrolledByUid: string;
  enrolledByName: string;
  enrolledOn: string; // ISO yyyy-mm-dd
}

export interface StaffInvite {
  id: string; // deterministic slug from lowercase email
  email: string;
  name: string;
  staffId: string;
  role: 'tutor' | 'supervisor';
  department: string;
  phone: string;
  invitedByUid: string;
  invitedByName: string;
  invitedOn: string; // ISO yyyy-mm-dd
}

export interface UserProfile {
  uid: string;
  email: string;
  collegeId: string; // registerNo for students, staff ID for staff
  registerNo?: string;
  name: string;
  role: Role;
  block: BlockName;
  floor: number;
  room: string;
  department: string; // deptAndSec for students
  deptAndSec?: string;
  age?: number;
  bloodGroup?: string;
  address?: string;
  year: number;
  phone: string;
  parentName?: string;
  parentPhone: string;
  messAutoPauseEnabled: boolean;
}

export interface Technician {
  id: string;
  name: string;
  specialty: string;
  phone: string;
}

export interface LeaveRequest {
  id: string;
  studentUid: string;
  studentId: string;
  studentName: string;
  studentRoom: string;
  fromDate: string; // ISO yyyy-mm-dd
  returnDate: string; // ISO yyyy-mm-dd
  departureTime: string; // HH:mm
  returnTime: string; // HH:mm
  destination: string;
  reason: string;
  stage: LeaveStage;
  submittedOn: string; // ISO yyyy-mm-dd
  parentName?: string;
  parentPhone?: string;
  parentNotifiedAt?: string; // ISO yyyy-mm-dd HH:mm
  parentApproved?: boolean;
  tutorNote?: string;
}

export interface RepairIssue {
  id: string;
  title: string;
  category: RepairCategory;
  block: BlockName;
  location: string;
  reportedByUid: string;
  reportedById: string;
  reportedByName: string;
  isShared: boolean;
  upvotes: number;
  upvotedBy: string[];
  status: RepairStatus;
  technician?: string;
  visitWindow?: string;
  nextStep: string;
  otpCode?: string;
  createdOn: string; // ISO yyyy-mm-dd
  description: string;
}

export interface MessToken {
  id: string;
  studentUid: string;
  date: string; // ISO yyyy-mm-dd
  meal: MealType;
  timing: string;
  status: MealTokenStatus;
  tokenCode: string;
}

export interface DayMessMenu {
  day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
  fullName: string;
  breakfast: string[];
  lunch: string[];
  snacks: string[];
  dinner: string[];
}

export interface Circular {
  id: string;
  title: string;
  subtitle: string;
  body: string;
  tag: CircularTag;
  icon: 'doc' | 'users' | 'utensils' | 'alert' | 'clock';
  date: string; // ISO yyyy-mm-dd
  isOutage?: boolean;
  outageWindow?: string;
  authorUid: string;
  authorName: string;
  authorRole: string;
}

export interface StudentRequest {
  id: string; // doc id from emailKey
  uid: string;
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
  requestedOn: string; // ISO yyyy-mm-dd
  status: 'pending' | 'approved' | 'declined';
}

