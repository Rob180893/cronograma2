# Firestore Security Specification (Phase 0)

## Data Invariants
1. A `/users/{userId}` document may only be created, read, or updated by the verified Google-authenticated user whose `request.auth.uid == userId`.
2. Users cannot list `/users` (PII isolation: email addresses and settings are private to each owner).
3. A `/users/{userId}/schedules/{scheduleId}` document can only exist under an existing `/users/{userId}` parent document owned by `request.auth.uid`.
4. Document path variables (`userId`, `scheduleId`) and `id`/`ownerId` fields must match `^[a-zA-Z0-9_-]+$` and be `<= 128` characters.
5. `createdAt` must equal `request.time` on creation and remain immutable on update; `updatedAt` must equal `request.time` on creation and every update.
6. All `list` queries on `/users/{userId}/schedules` require `ownerId == request.auth.uid` and verified auth (`email_verified == true`).
7. Ghost/shadow fields, oversized arrays, and wrong types are strictly rejected via `hasAll`, `hasOnly`, and `affectedKeys().hasOnly`.

## Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write on `/users/uid1`.
2. Unverified email (`email_verified: false`) writing `/users/uid1`.
3. Cross-user read (`uid2` reading `/users/uid1` or `/users/uid1/schedules/sched1`).
4. Cross-user write (`uid2` creating `/users/uid1/schedules/sched1` with `ownerId: "uid2"`).
5. Identity spoofing (`uid1` creating `/users/uid1/schedules/sched1` with `ownerId: "uid2"`).
6. Shadow/ghost field injection (`isAdmin: true` or `role: "admin"`) on create/update.
7. Path/ID mismatch (`scheduleId = "abc"` with `id = "xyz"`).
8. Oversized ID poisoning (200-character `scheduleId` or non-matching regex `$bad!`).
9. Client-spoofed timestamps (`createdAt` or `updatedAt` not equal to `request.time`).
10. Immutable field tampering (`createdAt` or `ownerId` or `id` changed on `update`).
11. Value poisoning (`cards` is a string instead of list, or `title` > 120 chars, or `theme: "rainbow"`).
12. Orphaned subcollection write (creating `/users/uid1/schedules/sched1` without parent `/users/uid1` existing) or unbounded `list` query without `where('ownerId', '==', uid)`.
