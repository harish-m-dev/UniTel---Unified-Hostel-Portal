# UniTel Security Specification (Phase 0 — Payload-First TDD)

## 1. Data Invariants
1. **Master Gate Ownership**: Every document in `/hostels/{hostelId}/...` belongs strictly to the parent `/hostels/{hostelId}` workspace whose `ownerUid == request.auth.uid` (or verified bootstrapped admin `26z163@psgitech.ac.in` with `email_verified == true`).
2. **PII Isolation**: Student records contain `phone` and `parentPhone`. Non-owners cannot `get` or `list` any hostel workspace or student document.
3. **Referential Integrity**: Every leave request references an existing student (`exists(/hostels/{hostelId}/students/{studentId})`).
4. **Immutable Ownership & Timestamps**: `ownerUid` and `createdAt` can never be changed after creation. `createdAt == request.time` on create and `updatedAt == request.time` on update.
5. **Strict Schemas & Shadow Field Rejection**: All writes enforce `hasAll` + `hasOnly` on create, and action-scoped `diff(existing()).affectedKeys().hasOnly(...)` on update.
6. **Terminal State Locking**: Resolved repair tickets (`status == 'Resolved'`) cannot be reopened or altered by non-admin clients.
7. **Bounded Arrays & Strings**: Menu dish lists are bounded to `<= 10` items with first-element type validation; every string enforces explicit `.size()` limits and regex ID checks (`^[a-zA-Z0-9_-]+$`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Unauthenticated Write**: Create `/hostels/u1/leaves/LR-999` with `request.auth == null`.
2. **Unverified Email Admin Spoof**: Read `/hostels/other/students/STU-1042` with `email == '26z163@psgitech.ac.in'` and `email_verified == false`.
3. **Cross-Tenant PII Read**: `get` `/hostels/victimUid/students/STU-1042` as signed-in attacker `otherUid`.
4. **Owner Spoofing on Create**: Create `/hostels/myUid/leaves/LR-201` with `ownerUid: "victimUid"`.
5. **Shadow Ghost Field Injection**: Create student with extra field `isAdmin: true`.
6. **ID Poisoning Attack**: Create repair at `/hostels/myUid/repairs/bad$id;drop` or 1.5KB ID string.
7. **Client Timestamp Forgery**: Create leave with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
8. **Immortal Field Mutation**: Update leave changing `ownerUid` or `createdAt`.
9. **Value Poisoning on Update**: Update repair setting `upvotes: "not-a-number"` or `status: "SuperApproved"`.
10. **Orphaned Leave Reference**: Create leave referencing non-existent `studentId: "STU-MISSING"`.
11. **Oversized Menu Array**: Update `/hostels/myUid/menu/Mon` with `breakfast` array of 15 items or non-string element `[123]`.
12. **Blanket List Query Scraping**: `list` `/hostels` without scoping `where('ownerUid', '==', auth.uid)`.
