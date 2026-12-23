# COC 86 Security Specification (Payload-First TDD)

## 1. Data Invariants
1. Unauthenticated and pending visitors may ONLY read public institutional content (`siteConfig`, `notices`, `departedFriends`, `creativeWorks`).
2. `members`, `photoAlbums`, and `videoItems` are strictly locked to **approved members** (verified in `/approvedMembers/{uid}` or `/admins/{uid}`) or **admins** (bootstrapped Super Admin `coc86friends@gmail.com` with `email_verified == true`, or listed in `/admins/{uid}`). A user may always `get` their own `/members/{memberId}` where `ownerUid == request.auth.uid`.
3. Self-registrations in `/members/{memberId}` MUST enforce `approvalStatus == 'pending'`, `role == 'member'`, and `ownerUid == request.auth.uid`.
4. Only `super_admin` may create/update/delete `/admins/{uid}` to promote or revoke Assistant Admins.
5. `createdAt` and `ownerUid` are immutable on updates; `createdAt == request.time` on create and `updatedAt == request.time` on write.
6. Every document ID matches `^[a-zA-Z0-9_\-]+$` and every string enforces explicit `size()` limits.

## 2. The Dirty Dozen Blocked Payloads
1. Unverified spoofed email claiming `coc86friends@gmail.com` (`email_verified: false`). -> DENIED
2. Pending user creating `/members/abc` with `approvalStatus: 'approved'`. -> DENIED
3. Pending user creating `/members/abc` with `role: 'super_admin'`. -> DENIED
4. Member updating their own profile to set `role: 'assistant_admin'`. -> DENIED
5. Member updating their own profile to inject shadow field `isVerified: true`. -> DENIED
6. Unapproved user reading `/members` list (scraping phone numbers/WhatsApp). -> DENIED
7. Unapproved user reading `/photoAlbums` or `/videoItems`. -> DENIED
8. Regular member updating `/siteConfig/main` history or logo explanation. -> DENIED
9. Assistant Admin promoting another user in `/admins/{uid}`. -> DENIED
10. Attacker injecting a 500-char junk document ID in `/notices/{id}`. -> DENIED
11. Attacker setting forged past `createdAt` timestamp instead of `request.time`. -> DENIED
12. Attacker updating `/creativeWorks/{id}` with an invalid `category` or oversized `descriptionEn`. -> DENIED
