# Security Specification — ResortCare CMMS

## 1. Data Invariants
1. Every document in `/equipment`, `/maintenanceTasks`, `/alerts`, `/costRecords`, and `/appSettings` must carry an `ownerId` matching `request.auth.uid` on creation and remaining immutable on update.
2. All writes and authenticated reads require `request.auth != null && request.auth.token.email_verified == true`.
3. `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on both create and update.
4. No arbitrary shadow fields are permitted: creates verify `hasAll(...) && hasOnly(...)`; updates verify `isValid[Entity](incoming())` and explicit `affectedKeys().hasOnly(...)` per action.
5. `list` queries are strictly constrained to `resource.data.ownerId == request.auth.uid || isAdmin()`.
6. Every `string` field enforces explicit `.size()` bounds matching `firebase-blueprint.json`.
7. Document ID path variables are checked via `isValidId()` (`^[a-zA-Z0-9_\\-]+$`, max 128 chars) on single-document operations (`get`, `create`, `update`, `delete`).
8. Cost amounts, budgets, and maintenance intervals are strictly non-negative bounded numbers.
9. Terminal state locking: once an alert reaches `status == 'resolved'`, non-admin users cannot re-open or alter it; once a maintenance task reaches `status == 'completed'`, non-admin users cannot revert it without admin privileges.

## 2. "Dirty Dozen" Adversarial Payloads
1. Unauthenticated read/list on `/equipment` -> `PERMISSION_DENIED`.
2. Verified user creating `/equipment` with `ownerId` set to another user's UID -> `PERMISSION_DENIED`.
3. Verified user adding shadow field `{ isAdmin: true }` during `/equipment` create -> `PERMISSION_DENIED`.
4. Spoofed unverified admin email (`email: 'hoaiphuong.eng@gmail.com'`, `email_verified: false`) attempting list -> `PERMISSION_DENIED`.
5. Non-owner reading/deleting another user's `/costRecords/{id}` -> `PERMISSION_DENIED`.
6. Client sending forged `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> `PERMISSION_DENIED`.
7. Injecting a 2,000-character document ID into `/equipment/{badId}` -> `PERMISSION_DENIED`.
8. Updating `/equipment/{id}` to overwrite immutable `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
9. Creating `/costRecords` with negative `amount: -500000` -> `PERMISSION_DENIED`.
10. Re-opening a resolved alert (`status: 'resolved' -> 'open'`) as a non-admin -> `PERMISSION_DENIED`.
11. Value poisoning: updating `title` of `/maintenanceTasks/{id}` with a boolean or 5,000-char string -> `PERMISSION_DENIED`.
12. Accessing `/appSettings/{otherUserId}` where `userId != request.auth.uid` -> `PERMISSION_DENIED`.
