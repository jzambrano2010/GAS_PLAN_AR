/**
 * Phase 0 TDD Security Test Suite — GasPlan AR Firestore Rules
 *
 * Verifies that all "Dirty Dozen" adversarial payloads are rejected with PERMISSION_DENIED
 * when executed against the Firebase Firestore Rules Emulator (@firebase/rules-unit-testing).
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: {
    uid: string;
    email: string;
    email_verified: boolean;
  } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  enforcedByRule: string;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Privilege Escalation on Create',
    collectionPath: '/users/userA',
    operation: 'create',
    auth: { uid: 'userA', email: 'userA@example.com', email_verified: true },
    payload: {
      uid: 'userA',
      email: 'userA@example.com',
      displayName: 'User A',
      cuitOrMatricula: '',
      role: 'admin',
      licenseStatus: 'trial',
      licenseCode: '',
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: "incoming().role == 'profesional'",
  },
  {
    id: 2,
    name: 'Self-Granted Active License on Create',
    collectionPath: '/users/userA',
    operation: 'create',
    auth: { uid: 'userA', email: 'userA@example.com', email_verified: true },
    payload: {
      uid: 'userA',
      email: 'userA@example.com',
      displayName: 'User A',
      cuitOrMatricula: '',
      role: 'profesional',
      licenseStatus: 'active',
      licenseCode: 'LIC-PRO-FAKE01-2026',
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: "incoming().licenseStatus == 'trial' && incoming().licenseCode == ''",
  },
  {
    id: 3,
    name: 'Shadow / Ghost Field Injection',
    collectionPath: '/users/userA',
    operation: 'update',
    auth: { uid: 'userA', email: 'userA@example.com', email_verified: true },
    payload: {
      displayName: 'User A Updated',
      isVerified: true,
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: "isValidUserProfile(incoming()) && affectedKeys().hasOnly(['displayName', 'cuitOrMatricula', 'updatedAt'])",
  },
  {
    id: 4,
    name: 'Trial Timestamp Reset / Backdating',
    collectionPath: '/users/userA',
    operation: 'update',
    auth: { uid: 'userA', email: 'userA@example.com', email_verified: true },
    payload: {
      trialStartedAt: '2099-01-01T00:00:00Z',
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().trialStartedAt == existing().trialStartedAt',
  },
  {
    id: 5,
    name: 'Client-Forged Timestamp on Create',
    collectionPath: '/users/userA',
    operation: 'create',
    auth: { uid: 'userA', email: 'userA@example.com', email_verified: true },
    payload: {
      uid: 'userA',
      email: 'userA@example.com',
      displayName: 'User A',
      cuitOrMatricula: '',
      role: 'profesional',
      licenseStatus: 'trial',
      licenseCode: '',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().createdAt == request.time && incoming().trialStartedAt == request.time',
  },
  {
    id: 6,
    name: 'Cross-User PII Read',
    collectionPath: '/users/userA',
    operation: 'get',
    auth: { uid: 'userB', email: 'userB@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'request.auth.uid == userId || isAdmin()',
  },
  {
    id: 7,
    name: 'Unauthorized Collection List Scraping',
    collectionPath: '/licenseCodes',
    operation: 'list',
    auth: { uid: 'userB', email: 'userB@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'allow list: if isAdmin()',
  },
  {
    id: 8,
    name: 'Unverified Admin Email Spoofing',
    collectionPath: '/licenseCodes/LIC-PRO-SPOOF1-2026',
    operation: 'create',
    auth: { uid: 'attacker', email: 'zambrano.julio@gmail.com', email_verified: false },
    payload: {
      code: 'LIC-PRO-SPOOF1-2026',
      status: 'available',
      durationDays: 60,
      createdBy: 'attacker',
      redeemedBy: '',
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isVerified() requires request.auth.token.email_verified == true',
  },
  {
    id: 9,
    name: 'Non-Atomic License Forgery (Skipped Batch)',
    collectionPath: '/users/userA',
    operation: 'update',
    auth: { uid: 'userA', email: 'userA@example.com', email_verified: true },
    payload: {
      licenseStatus: 'active',
      licenseCode: 'LIC-PRO-VALID1-2026',
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: "getAfter(/databases/$(database)/documents/licenseCodes/$(incoming().licenseCode)).data.status == 'redeemed'",
  },
  {
    id: 10,
    name: 'Terminal State Reuse on Redeemed License Code',
    collectionPath: '/licenseCodes/LIC-PRO-USED01-2026',
    operation: 'update',
    auth: { uid: 'userB', email: 'userB@example.com', email_verified: true },
    payload: {
      status: 'redeemed',
      redeemedBy: 'userB',
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: "existing().status == 'available'",
  },
  {
    id: 11,
    name: 'Value Poisoning & Oversized String DoS',
    collectionPath: '/users/userA',
    operation: 'update',
    auth: { uid: 'userA', email: 'userA@example.com', email_verified: true },
    payload: {
      displayName: 'A'.repeat(500),
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidUserProfile(incoming()) enforces displayName.size() <= 120',
  },
  {
    id: 12,
    name: 'ID Poisoning with Invalid Characters / Length',
    collectionPath: `/users/${'x'.repeat(200)}`,
    operation: 'create',
    auth: { uid: 'x'.repeat(200), email: 'dos@example.com', email_verified: true },
    payload: {
      uid: 'x'.repeat(200),
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: "isValidId(userId) enforces size() <= 128 && matches('^[a-zA-Z0-9_\\\\-]+$')",
  },
];
