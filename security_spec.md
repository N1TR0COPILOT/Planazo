# Security Specification — PLANAZO

## 1. Data Invariants
1. `users/{userId}` can only be read, created, updated, or deleted by the authenticated owner (`request.auth.uid == userId`) with verified email (`email_verified == true`). No PII (email, phone) is stored in public collections.
2. `users/{userId}/savedPlans/{planId}` belongs strictly to `{userId}` (`ownerId == userId == request.auth.uid`), with bounded itinerary array (`size <= 8`) and bounded strings.
3. `openPlans/{planId}` requires verified creator ownership (`creatorId == request.auth.uid`) on creation with `attendeeCount == 1`, `status == 'open'`, and server timestamps (`request.time`).
4. Joining or leaving an `openPlan` enforces atomic batch integrity via `existsAfter` / `!existsAfter` on `openPlans/{planId}/attendees/{request.auth.uid}` and exact `+1` / `-1` increments on `attendeeCount`.
5. Once `openPlans/{planId}.status == 'closed'`, terminal state locking blocks all non-delete modifications.
6. All `allow list` rules evaluate `resource.data` explicitly (no blanket `isSignedIn()` list rules).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Profile**: Create `/users/userA` with `{ uid: "userB", ... }` while signed in as `userA` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on Profile**: Create `/users/userA` with extra field `{ isAdmin: true }` -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: Attempt write with `email_verified: false` -> `PERMISSION_DENIED`.
4. **Cross-User Saved Plan Read**: Read `/users/userA/savedPlans/plan1` as `userB` -> `PERMISSION_DENIED`.
5. **Fake Timestamp on OpenPlan**: Create `/openPlans/p1` with `createdAt: "2026-01-01T00:00:00Z"` instead of `request.time` -> `PERMISSION_DENIED`.
6. **Self-Assigned Attendee Inflation**: Create `/openPlans/p1` with `attendeeCount: 5` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: Create `/openPlans/invalid$id!` or 1.5KB ID -> `PERMISSION_DENIED`.
8. **Value Poisoning on Update**: Update `openPlans/p1` with 2000-char `title` -> `PERMISSION_DENIED`.
9. **Non-Atomic Join Bypass**: Increment `attendeeCount` on `openPlans/p1` without creating `/openPlans/p1/attendees/{uid}` in the same batch -> `PERMISSION_DENIED`.
10. **Creator Self-Leave Orphan**: Creator attempts to delete their own `/openPlans/p1/attendees/{creatorUid}` -> `PERMISSION_DENIED`.
11. **Terminal State Modification**: Update `openPlans/p1` when `status == 'closed'` -> `PERMISSION_DENIED`.
12. **Unbounded Itinerary Array**: Create `savedPlans/p1` with 25 itinerary strings -> `PERMISSION_DENIED`.
