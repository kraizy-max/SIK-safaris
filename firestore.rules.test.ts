/**
 * Phase 0 Adversarial Security Spec Verification Harness ("Dirty Dozen")
 * Maps each invariant and attack vector in security_spec.md to firestore.rules enforcement.
 * Run structural linting via `npx eslint firestore.rules` and emulator unit suites if Firebase Emulator is active.
 */

export interface SecurityTestCase {
  id: string;
  title: string;
  collection: string;
  expected: 'PERMISSION_DENIED' | 'ALLOW';
  ruleClause: string;
}

export const DIRTY_DOZEN_SPECS: SecurityTestCase[] = [
  {
    id: 'DD-01',
    title: 'Shadow Field Injection on Client Create (extra isAdmin field)',
    collection: 'clients/{clientId}',
    expected: 'PERMISSION_DENIED',
    ruleClause: 'isValidClient: data.keys().hasOnly([...])',
  },
  {
    id: 'DD-02',
    title: 'Spoofed UID on Client Create (uid != request.auth.uid)',
    collection: 'clients/{clientId}',
    expected: 'PERMISSION_DENIED',
    ruleClause: 'incoming().uid == request.auth.uid',
  },
  {
    id: 'DD-03',
    title: 'Unverified Email Admin Spoof (email_verified == false)',
    collection: 'clients/{clientId}',
    expected: 'PERMISSION_DENIED',
    ruleClause: 'isVerifiedUser(): request.auth.token.email_verified == true',
  },
  {
    id: 'DD-04',
    title: 'Blanket Client List Scraping without uid filter',
    collection: 'clients',
    expected: 'PERMISSION_DENIED',
    ruleClause: 'allow list: if isAdmin() || (isVerifiedUser() && resource.data.uid == request.auth.uid)',
  },
  {
    id: 'DD-05',
    title: 'Non-bootstrapped Admin Privilege Escalation via /admins/{uid}',
    collection: 'admins/{userId}',
    expected: 'PERMISSION_DENIED',
    ruleClause: 'isBootstrappedAdmin() only',
  },
  {
    id: 'DD-06',
    title: 'Oversized Document ID Poisoning (>128 chars)',
    collection: 'incomingEvents/{eventId}',
    expected: 'PERMISSION_DENIED',
    ruleClause: "isValidId(): id.size() <= 128 && id.matches('^[a-zA-Z0-9_\\\\-]+$')",
  },
  {
    id: 'DD-07',
    title: 'Update-Gap Type Poisoning on Client Name',
    collection: 'clients/{clientId}',
    expected: 'PERMISSION_DENIED',
    ruleClause: 'allow update: isValidClient(incoming())',
  },
  {
    id: 'DD-08',
    title: 'Immortal Timestamp Tampering on Booking Update',
    collection: 'bookings/{bookingId}',
    expected: 'PERMISSION_DENIED',
    ruleClause: 'incoming().createdAt == existing().createdAt && incoming().updatedAt == request.time',
  },
  {
    id: 'DD-09',
    title: 'Terminal State Bypass on Payment Verification',
    collection: 'payments/{paymentId}',
    expected: 'PERMISSION_DENIED',
    ruleClause: 'allow create enforces status == pending_verification; allow update requires isAdmin()',
  },
  {
    id: 'DD-10',
    title: 'Orphaned Event Like Subcollection Write without existing parent',
    collection: 'incomingEvents/{eventId}/likes/{likeId}',
    expected: 'PERMISSION_DENIED',
    ruleClause: 'exists(/databases/$(database)/documents/incomingEvents/$(eventId))',
  },
  {
    id: 'DD-11',
    title: 'Unauthenticated/Traveler Public Event Injection',
    collection: 'incomingEvents/{eventId}',
    expected: 'PERMISSION_DENIED',
    ruleClause: 'isAdmin() || isApprovedOrganizerOwner(incoming().organizerId)',
  },
  {
    id: 'DD-12',
    title: 'Organiser Self-Approval or Commission Tamper',
    collection: 'organizers/{orgId}',
    expected: 'PERMISSION_DENIED',
    ruleClause: 'incoming().status == existing().status && incoming().commissionRatePct == existing().commissionRatePct',
  },
];
