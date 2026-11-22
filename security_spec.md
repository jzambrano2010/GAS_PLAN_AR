# GasPlan AR — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Default Deny & Verified Identity**: Every path outside `/users`, `/licenseCodes`, and `/admins` is denied (`allow read, write: if false`). Every write requires `request.auth != null && request.auth.token.email_verified == true`.
2. **PII Isolation (`/users/{userId}`)**: User profiles store `email` and `cuitOrMatricula`. Only the owning UID (`request.auth.uid == userId`) or a verified Admin may `get` a profile. Blanket `list` is forbidden for non-admins.
3. **No Self-Assigned Privileges**: A professional creating `/users/{uid}` MUST set `role == 'profesional'`, `licenseStatus == 'trial'`, `licenseCode == ''`, and `trialStartedAt == request.time`. They can never escalate `role` to `'admin'` or backdate/reset `trialStartedAt`.
4. **Atomic Commercial License Redemption**: A professional can only transition `licenseStatus` to `'active'` by atomically redeeming an existing `available` document in `/licenseCodes/{codeId}` inside a single `writeBatch` (`getAfter` verifies mutual consistency between `/users/{uid}` and `/licenseCodes/{codeId}`).
5. **Terminal State Locking**: Once a `/licenseCodes/{codeId}` document reaches `'redeemed'` or `'revoked'`, non-admins can never modify or reuse it.
6. **Temporal Integrity & Path Hardening**: Every `createdAt`, `trialStartedAt`, `updatedAt`, `licenseActivatedAt`, and `redeemedAt` timestamp MUST equal `request.time`. All document IDs are validated with `^[a-zA-Z0-9_\-]+$` and bounded to `<= 128` characters.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Privilege Escalation on Create**: Non-admin creates `/users/userA` with `{ role: "admin" }`. → `PERMISSION_DENIED`.
2. **Self-Granted Active License on Create**: Non-admin creates `/users/userA` with `{ licenseStatus: "active", licenseCode: "LIC-PRO-FAKE01-2026" }`. → `PERMISSION_DENIED`.
3. **Shadow / Ghost Field Injection**: User updates `/users/userA` adding `{ isVerified: true }` alongside `displayName`. → `PERMISSION_DENIED`.
4. **Trial Timestamp Backdating / Reset**: User updates `/users/userA` attempting to overwrite `trialStartedAt` to `request.time` to get infinite free trials. → `PERMISSION_DENIED`.
5. **Client-Forged Timestamp**: User creates `/users/userA` with a client-supplied past timestamp instead of `serverTimestamp()` (`request.time`). → `PERMISSION_DENIED`.
6. **PII Cross-User Read**: Authenticated `userB` attempts `get(/users/userA)`. → `PERMISSION_DENIED`.
7. **Unauthorized Collection Scraping**: Authenticated non-admin `userB` attempts `list(/users)` or `list(/licenseCodes)`. → `PERMISSION_DENIED`.
8. **Email Spoofing Attack**: Request with `auth.token.email == "zambrano.julio@gmail.com"` but `email_verified: false` attempts to create `/licenseCodes/LIC-PRO-SPOOF1-2026`. → `PERMISSION_DENIED`.
9. **Non-Atomic License Forgery**: `userA` updates `/users/userA` setting `licenseStatus: "active"` and `licenseCode: "LIC-PRO-VALID1-2026"` WITHOUT updating `/licenseCodes/LIC-PRO-VALID1-2026` in the same batch. → `PERMISSION_DENIED`.
10. **Terminal State Reuse Attack**: `userB` attempts to redeem `/licenseCodes/LIC-PRO-USED01-2026` whose existing `status` is already `"redeemed"`. → `PERMISSION_DENIED`.
11. **Value Poisoning & Oversized String DoS**: `userA` updates whitelisted key `displayName` with a 500-character string or numeric type `12345`. → `PERMISSION_DENIED`.
12. **ID Poisoning Attack**: `userA` attempts to write to `/users/../../../admin$poison` or a 200-character document ID. → `PERMISSION_DENIED`.
