/**
 * UniTel Firestore Security Rules — Dirty Dozen Payload Spec
 *
 * Run against the Firebase Emulator Suite (`@firebase/rules-unit-testing`)
 * to confirm every adversarial payload fails with PERMISSION_DENIED.
 */

export const DIRTY_DOZEN_CASES = [
  {
    name: '1. Unauthenticated write to leaves',
    auth: null,
    path: 'hostels/u1/leaves/LR-999',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Unverified email spoofing admin account',
    auth: { uid: 'attacker', email: '26z163@psgitech.ac.in', email_verified: false },
    path: 'hostels/victim/students/STU-1042',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Cross-tenant PII read on student phone numbers',
    auth: { uid: 'attacker', email: 'attacker@example.com', email_verified: true },
    path: 'hostels/victim/students/STU-1042',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Owner spoofing on leave create',
    auth: { uid: 'u1', email: 'u1@example.com', email_verified: true },
    path: 'hostels/u1/leaves/LR-201',
    payload: { ownerUid: 'victim' },
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Shadow ghost field injection on student create',
    auth: { uid: 'u1', email: 'u1@example.com', email_verified: true },
    path: 'hostels/u1/students/STU-9999',
    payload: { isAdmin: true },
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. ID poisoning with illegal characters',
    auth: { uid: 'u1', email: 'u1@example.com', email_verified: true },
    path: 'hostels/u1/repairs/bad$id;drop',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Client-forged timestamp on create',
    auth: { uid: 'u1', email: 'u1@example.com', email_verified: true },
    path: 'hostels/u1/leaves/LR-202',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Mutating immutable ownerUid on update',
    auth: { uid: 'u1', email: 'u1@example.com', email_verified: true },
    path: 'hostels/u1/leaves/LR-101',
    payload: { ownerUid: 'other' },
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Value poisoning on repair status/upvotes',
    auth: { uid: 'u1', email: 'u1@example.com', email_verified: true },
    path: 'hostels/u1/repairs/IR-000',
    payload: { upvotes: 'invalid', status: 'SuperApproved' },
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Orphaned leave referencing non-existent studentId',
    auth: { uid: 'u1', email: 'u1@example.com', email_verified: true },
    path: 'hostels/u1/leaves/LR-301',
    payload: { studentId: 'STU-MISSING' },
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Oversized array in mess menu update',
    auth: { uid: 'u1', email: 'u1@example.com', email_verified: true },
    path: 'hostels/u1/menu/Mon',
    payload: { breakfast: Array(15).fill('Idli') },
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Blanket list scraping on hostels without owner scope',
    auth: { uid: 'u1', email: 'u1@example.com', email_verified: true },
    path: 'hostels',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
] as const;
