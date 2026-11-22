'use client';

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, User } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  writeBatch,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;
export const BOOTSTRAPPED_ADMIN_EMAIL = 'zambrano.julio@gmail.com';

// Blueprint-synchronized validation constants (matching firebase-blueprint.json & firestore.rules)
export const MAX_DISPLAY_NAME_LENGTH = 120;
export const MAX_CUIT_MATRICULA_LENGTH = 80;
export const MAX_LICENSE_CODE_LENGTH = 64;
export const LICENSE_CODE_PATTERN = /^LIC-PRO-[A-Z0-9-]{4,32}$/;
export const VALID_ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validate Connection to Firestore on client boot
let connectionChecked = false;
export async function testConnection(): Promise<boolean> {
  if (typeof window === 'undefined') return true;
  if (connectionChecked) return true;
  connectionChecked = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied on default-deny test doc confirms server reachability
    return true;
  }
}

export interface FirestoreUserProfile {
  uid: string;
  email: string;
  displayName: string;
  cuitOrMatricula: string;
  role: 'profesional' | 'admin';
  licenseStatus: 'trial' | 'active' | 'expired';
  licenseCode: string;
  trialStartedAt?: Timestamp | null;
  licenseActivatedAt?: Timestamp | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ComputedLicenseMetrics {
  licenseActive: boolean;
  licenseDaysLeft: number;
  trialDaysLeft: number;
  isExpired: boolean;
  licenseCode: string;
  source: 'firestore' | 'server';
  message: string;
}

export function computeLicenseMetrics(profile: FirestoreUserProfile | null): ComputedLicenseMetrics {
  if (!profile) {
    return {
      licenseActive: false,
      licenseDaysLeft: 0,
      trialDaysLeft: 15,
      isExpired: false,
      licenseCode: '',
      source: 'server',
      message: 'Iniciá sesión con Google para sincronizar tu prueba de 15 días o licencia en Firebase Firestore.',
    };
  }

  const nowMs = Date.now();
  const msPerDay = 1000 * 60 * 60 * 24;

  const trialStartMs = profile.trialStartedAt?.toMillis?.() ?? nowMs;
  const trialElapsedDays = Math.max(0, Math.floor((nowMs - trialStartMs) / msPerDay));
  const trialDaysLeft = Math.max(0, 15 - trialElapsedDays);

  let licenseActive = false;
  let licenseDaysLeft = 0;

  if (profile.licenseStatus === 'active' && profile.licenseCode) {
    const activatedMs = profile.licenseActivatedAt?.toMillis?.() ?? nowMs;
    const licenseElapsedDays = Math.max(0, Math.floor((nowMs - activatedMs) / msPerDay));
    licenseDaysLeft = Math.max(0, 60 - licenseElapsedDays);
    licenseActive = licenseDaysLeft > 0;
  }

  const isExpired = !licenseActive && trialDaysLeft <= 0;

  return {
    licenseActive,
    licenseDaysLeft,
    trialDaysLeft,
    isExpired,
    licenseCode: profile.licenseCode || '',
    source: 'firestore',
    message: licenseActive
      ? `Licencia Comercial activa en Firebase Firestore (${licenseDaysLeft} días restantes · ${profile.licenseCode}).`
      : isExpired
      ? 'El período gratuito de 15 días finalizó en Firebase Firestore. Activá un código comercial para continuar.'
      : `Período de evaluación activo en Firebase Firestore: restan ${trialDaysLeft} día(s).`,
  };
}

export function isUserAdmin(user: User | null, profile: FirestoreUserProfile | null): boolean {
  if (!user || !user.emailVerified) return false;
  return user.email === BOOTSTRAPPED_ADMIN_EMAIL || profile?.role === 'admin';
}

export async function ensureUserProfile(user: User): Promise<FirestoreUserProfile> {
  const path = `users/${user.uid}`;
  if (!VALID_ID_PATTERN.test(user.uid)) {
    throw new Error('Identificador de usuario inválido.');
  }

  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as FirestoreUserProfile;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const savedLocalCuit =
    typeof window !== 'undefined'
      ? (localStorage.getItem('gasplan_user_identifier') || '').trim().slice(0, MAX_CUIT_MATRICULA_LENGTH)
      : '';

  const safeDisplayName = (user.displayName || 'Profesional GasPlan')
    .trim()
    .slice(0, MAX_DISPLAY_NAME_LENGTH);
  const safeEmail = (user.email || '').trim().slice(0, 200);

  const newDoc = {
    uid: user.uid,
    email: safeEmail,
    displayName: safeDisplayName,
    cuitOrMatricula: savedLocalCuit && savedLocalCuit !== safeEmail ? savedLocalCuit : '',
    role: 'profesional' as const,
    licenseStatus: 'trial' as const,
    licenseCode: '',
    trialStartedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(userRef, newDoc);
    const createdSnap = await getDoc(userRef);
    return (createdSnap.data() as FirestoreUserProfile) ?? {
      ...newDoc,
      trialStartedAt: Timestamp.now(),
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfileMetadata(
  uid: string,
  displayName: string,
  cuitOrMatricula: string
): Promise<void> {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  const safeDisplayName = displayName.trim().slice(0, MAX_DISPLAY_NAME_LENGTH) || 'Profesional GasPlan';
  const safeCuit = cuitOrMatricula.trim().slice(0, MAX_CUIT_MATRICULA_LENGTH);

  try {
    await updateDoc(userRef, {
      displayName: safeDisplayName,
      cuitOrMatricula: safeCuit,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function generateFirestoreLicenseCode(adminUid: string): Promise<string> {
  const randomBytes = new Uint8Array(4);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(randomBytes);
  } else {
    for (let i = 0; i < randomBytes.length; i++) {
      randomBytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const token = Array.from(randomBytes)
    .map((b) => b.toString(36).toUpperCase().padStart(2, '0'))
    .join('')
    .slice(0, 6);
  const year = new Date().getFullYear();
  const code = `LIC-PRO-${token}-${year}`;
  const path = `licenseCodes/${code}`;

  try {
    await setDoc(doc(db, 'licenseCodes', code), {
      code,
      status: 'available',
      durationDays: 60,
      createdBy: adminUid,
      redeemedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return code;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function redeemFirestoreLicenseCode(
  uid: string,
  rawCode: string
): Promise<{ ok: boolean; message: string }> {
  const cleanCode = rawCode.trim().toUpperCase().slice(0, MAX_LICENSE_CODE_LENGTH);
  if (!LICENSE_CODE_PATTERN.test(cleanCode)) {
    return {
      ok: false,
      message: 'Formato de código inválido. Debe respetar el patrón LIC-PRO-XXXXXX-2026.',
    };
  }

  const codePath = `licenseCodes/${cleanCode}`;
  const codeRef = doc(db, 'licenseCodes', cleanCode);

  let codeSnap;
  try {
    codeSnap = await getDoc(codeRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, codePath);
  }

  if (!codeSnap.exists()) {
    return {
      ok: false,
      message: 'El código ingresado no existe en Firebase Firestore. Verificalo con el Administrador.',
    };
  }

  const codeData = codeSnap.data();
  if (codeData.status !== 'available') {
    return {
      ok: false,
      message:
        codeData.status === 'redeemed'
          ? 'Este código ya fue utilizado previamente.'
          : 'Este código fue revocado por el Administrador.',
    };
  }

  const userRef = doc(db, 'users', uid);
  const batch = writeBatch(db);
  batch.update(codeRef, {
    status: 'redeemed',
    redeemedBy: uid,
    redeemedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(userRef, {
    licenseStatus: 'active',
    licenseCode: cleanCode,
    licenseActivatedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return {
      ok: true,
      message: `Licencia Comercial ${cleanCode} activada por 60 días en Firebase Firestore.`,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${codePath} + users/${uid}`);
  }
}
