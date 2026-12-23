export type Role = 'student' | 'tutor' | 'supervisor';

export type StudentTab = 'home' | 'leave' | 'mess' | 'repairs';

export type TutorSection = 'leave' | 'complaints' | 'circulars';

export type SupervisorSection = 'issues' | 'records' | 'mess' | 'circulars' | 'team';

export type BlockName = 'Block A' | 'Block B' | 'Block C';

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

export interface UserProfile {
  uid: string;
  email: string;
  collegeId: string;
  name: string;
  role: Role;
  block: BlockName;
  floor: number;
  room: string;
  department: string;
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
