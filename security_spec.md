# Security Specification: Al-Bayan Classroom (4-Meeting Platform)

## 1. Data Invariants
1. **User Identity Invariant**: Documents in `/users/{userId}` and its subcollections (`progress`, `saved_words`, `quiz_results`, `session_progress`) can only be accessed by the authenticated owner (`request.auth.uid == userId`).
2. **No Blanket Reads or User Scraping**: Unauthenticated users are strictly denied; authenticated users cannot `list` `/users` or `/classes` without owning the documents.
3. **Classroom Ownership Invariant**: Only the authenticated creator (`teacherUid == request.auth.uid`) can update, delete, or list their own `/classes/{classCode}` documents.
4. **Master Gate & Denormalized Teacher Sync**: Creating `/classes/{classCode}/members/{studentUid}` requires `exists(/classes/{classCode})` and strictly enforces `incoming().teacherUid == get(/classes/{classCode}).data.teacherUid` and `incoming().studentUid == request.auth.uid`.
5. **PII Isolation**: Class member documents never store student `email` or personal credentials—only `displayName`, `attendance`, `completedSteps`, `scores`, and `completedSessions`.
6. **Immutable Fields & Temporal Integrity**: `uid`/`createdAt` on users, `teacherUid`/`classCode`/`createdAt` on classrooms, and `studentUid`/`teacherUid`/`classCode`/`joinedAt` on class members are immutable. Classroom and member server timestamps strictly match `request.time`.
7. **Strict Validation Blueprints & Array Bounds**: Every entity enforces `keys().hasAll(...) && keys().hasOnly(...)`, string `.size()` limits, score range `0..100`, and `completedSteps` arrays bounded to `<= 4` items.

## 2. The "Dirty Dozen" Payloads (Must be REJECTED)
1. **Unauthenticated Classroom Read**: Anonymous read on `/classes/HAJ401` -> PERMISSION_DENIED.
2. **Cross-User Profile / Session Read**: Student A reading `/users/student_b/session_progress/p1` -> PERMISSION_DENIED.
3. **Class List Scraping**: Student or Teacher B listing `/classes` where `teacherUid != request.auth.uid` -> PERMISSION_DENIED.
4. **Classroom Spoofing on Create**: User `alice` creating `/classes/HAJ401` with `teacherUid: 'bob'` -> PERMISSION_DENIED.
5. **Overlength / Invalid ClassCode Injection**: Creating `/classes/junk_lowercase_or_1kb_id` -> PERMISSION_DENIED.
6. **Orphan Class Member Creation**: Student creating `/classes/NOEXIST/members/{uid}` for non-existent class -> PERMISSION_DENIED.
7. **TeacherUid Spoofing on Member Join**: Student joining `/classes/HAJ401` with `teacherUid: student.uid` -> PERMISSION_DENIED.
8. **Cross-Student Member Tampering**: Student A updating `/classes/HAJ401/members/student_b` -> PERMISSION_DENIED.
9. **Member List Scraping**: Non-owner teacher or fellow student running `list` on `/classes/HAJ401/members` without matching `teacherUid` or `studentUid` -> PERMISSION_DENIED.
10. **Shadow Field Injection**: Adding ghost field `{ isVerified: true }` on `/classes/HAJ401/members/{uid}` or `/users/{uid}` -> PERMISSION_DENIED.
11. **Score Poisoning**: Setting `scores.p1 = 999` or `-10` on `/classes/HAJ401/members/{uid}` -> PERMISSION_DENIED.
12. **Client Timestamp Tampering**: Creating `/classes/HAJ401` with a backdated `createdAt` not equal to `request.time` -> PERMISSION_DENIED.
13. **Base64 / Non-HTTPS MeetDoc URL Injection**: Creating `/classes/HAJ401/meet_docs/{docId}` with `photoUrl: 'data:image/png;base64,...'` or `javascript:alert(1)` -> PERMISSION_DENIED.
14. **Non-Teacher MeetDoc Write / Cross-Class Read**: Student or Observer creating `/classes/HAJ401/meet_docs/{docId}`, or non-member reading `meet_docs` -> PERMISSION_DENIED.

