# SIK Safaris Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Admin Authority**: Only verified bootstrapped owner emails (`kasuleismail01@gmail.com`, `kintuimransakho91@gmail.com`, `artdirectorjames@gmail.com`) or users explicitly registered by a bootstrapped owner in `/admins/{uid}` (`email_verified == true`) have admin privileges.
2. **PII Isolation**:
   - `/clients/{clientId}`, `/coOwners/{coOwnerId}`, `/bookings/{bookingId}`, `/payments/{paymentId}`, `/tickets/{ticketId}`, `/inquiries/{inquiryId}`, `/chatMessages/{messageId}`, `/organizers/{orgId}`, `/organizerInvites/{inviteDocId}`, `/scannerDevices/{deviceId}`, and `/partners/{partnerId}` are NEVER publicly readable and NEVER allow blanket `isSignedIn()` reads.
   - Public catalog collections (`/incomingEvents/{eventId}`, `/packages/{packageId}`, `/organizerOffers/{offerId}`, `/reviews/{reviewId}`, `/siteConfig/{configId}`, `/publicInvites/{code}`, `/publicPasses/{passId}`) contain NO traveler email, phone, WhatsApp, or secret tokens.
   - Event likes containing client contact details live in `/incomingEvents/{eventId}/likes/{likeId}` and require both parent document existence (Master Gate) and owner/admin access.
3. **Identity Integrity & Anti-Privilege Escalation**:
   - Clients cannot set `isLocked: true` or forge another user's `uid` or `email`.
   - Clients cannot modify `createdAt` or `email` after account creation.
   - Co-owners cannot escalate `isPrimary` or overwrite another owner's document.
   - Trip organisers cannot modify `status`, `commissionRatePct`, `violations`, or `inviteCode` on their own document.
4. **Path & Volumetric Safety**:
   - Every document ID matches `^[a-zA-Z0-9_\-]+$` (max 128 chars).
   - Every string field has explicit `.size()` upper bounds to stay well below Firestore's 1MB document limit and prevent resource exhaustion.
5. **Temporal Integrity**:
   - Every document enforces `createdAt == request.time` on create, immutable `createdAt == existing().createdAt` on update, and `updatedAt == request.time` on both create and update.

## 2. Dirty Dozen Adversarial Payloads (Must All Fail with PERMISSION_DENIED)
1. **Shadow Field Injection on Client Create**: Client sends `clients/{id}` with valid fields plus `isAdmin: true`. Rejected by `keys().hasOnly(...)`.
2. **Spoofed UID on Client Create**: Signed-in user A sends `clients/{id}` with `uid: "other_user_uid"`. Rejected by `incoming().uid == request.auth.uid`.
3. **Unverified Email Admin Spoof**: Token has `email: "kasuleismail01@gmail.com"` with `email_verified: false`. Rejected by `request.auth.token.email_verified == true`.
4. **Blanket Client List Scraping**: Client calls `list` on `/clients` without `where('uid', '==', auth.uid)`. Rejected by `allow list: if isAdmin() || (isVerifiedUser() && resource.data.uid == request.auth.uid)`.
5. **Client Privilege Escalation via Admin Doc**: Client tries to write `/admins/{myUid}`. Rejected (`isBootstrappedAdmin()` only).
6. **Oversized Document ID Poisoning**: Request writes `/incomingEvents/<2000-char-id>`. Rejected by `isValidId()`.
7. **Update-Gap Type Poisoning**: Client updates `/clients/{id}` setting `name: 12345` or 5000-char string. Rejected because `isValidClient(incoming())` wraps `allow update`.
8. **Immortal Timestamp Tampering**: Update attempts to change `createdAt` or forge `updatedAt` in `/bookings/{id}`. Rejected by `incoming().createdAt == existing().createdAt && incoming().updatedAt == request.time`.
9. **Terminal State Bypass on Payment**: Payer attempts to update `/payments/{id}` from `completed` or `pending_verification` to `completed` directly. Rejected (only `isAdmin()` can update payment verification status).
10. **Orphaned Event Like Subcollection Write**: User creates `/incomingEvents/nonexistent/likes/like_1`. Rejected by Master Gate `exists(/databases/$(database)/documents/incomingEvents/$(eventId))`.
11. **Public Event Contact PII Injection**: Unauthenticated or non-admin client creates `/incomingEvents/{id}` directly. Rejected (`isAdmin()` or approved matching organizer only).
12. **Organizer Self-Approval / Commission Tamper**: Organizer updates `/organizers/{id}` changing `status: "approved"` or `commissionRatePct: 0`. Rejected by action-based `affectedKeys().hasOnly(...)`.
