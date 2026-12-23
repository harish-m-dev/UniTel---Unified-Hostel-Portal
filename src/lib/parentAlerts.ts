import { formatShortDate } from './dates';
import type { LeaveRequest } from '../types/unitel';

/** Strip formatting and normalize 10-digit Indian mobile numbers for wa.me links. */
export function normalizePhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

/** Clean a phone number for sms: URIs while preserving a leading +. */
export function normalizePhoneForSms(phone: string): string {
  const trimmed = phone.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  return hasPlus ? `+${digits}` : digits;
}

export function buildLeaveParentMessage(
  leave: Pick<
    LeaveRequest,
    | 'id'
    | 'studentName'
    | 'studentId'
    | 'studentRoom'
    | 'fromDate'
    | 'returnDate'
    | 'departureTime'
    | 'returnTime'
    | 'destination'
    | 'reason'
    | 'parentName'
  >,
  mode: 'request' | 'approved' | 'declined' = 'request',
): string {
  const greeting = leave.parentName?.trim()
    ? `Dear ${leave.parentName.trim()},`
    : 'Dear Parent/Guardian,';
  const dates = `${formatShortDate(leave.fromDate)} (${leave.departureTime}) to ${formatShortDate(leave.returnDate)} (${leave.returnTime})`;

  if (mode === 'approved') {
    return `${greeting} Hostel leave request ${leave.id} for ${leave.studentName} (${leave.studentId}, Room ${leave.studentRoom}) to ${leave.destination} from ${dates} has been APPROVED. Reason: ${leave.reason}. - UniTel Hostel Office`;
  }
  if (mode === 'declined') {
    return `${greeting} Hostel leave request ${leave.id} for ${leave.studentName} (${leave.studentId}, Room ${leave.studentRoom}) from ${dates} was NOT approved. Please contact the Resident Tutor for details. - UniTel Hostel Office`;
  }
  return `${greeting} ${leave.studentName} (${leave.studentId}, Room ${leave.studentRoom}) has requested hostel leave ${leave.id}.\nDestination: ${leave.destination}\nDates: ${dates}\nReason: ${leave.reason}\nPlease reply APPROVE ${leave.id} or DECLINE ${leave.id} to confirm parental consent. - UniTel Hostel`;
}

export function getWhatsAppUrl(phone: string, message: string): string {
  const waNumber = normalizePhoneForWhatsApp(phone);
  return `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
}

export function getSmsUrl(phone: string, message: string): string {
  const smsNumber = normalizePhoneForSms(phone);
  return `sms:${smsNumber}?body=${encodeURIComponent(message)}`;
}
