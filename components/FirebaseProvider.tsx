'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  testConnection,
  ensureUserProfile,
  computeLicenseMetrics,
  isUserAdmin,
  handleFirestoreError,
  OperationType,
  FirestoreUserProfile,
  ComputedLicenseMetrics,
} from '@/lib/firebase';

interface FirebaseContextValue {
  user: User | null;
  profile: FirestoreUserProfile | null;
  licenseMetrics: ComputedLicenseMetrics;
  isAdmin: boolean;
  authReady: boolean;
  firestoreConnected: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutGoogle: () => Promise<void>;
  clearAuthError: () => void;
}

const FirebaseContext = createContext<FirebaseContextValue | undefined>(undefined);

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<FirestoreUserProfile | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [firestoreConnected, setFirestoreConnected] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    testConnection().then((ok) => {
      if (active) setFirestoreConnected(ok);
    });

    const unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
      if (!active) return;
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setProfile(null);
      } else if (firebaseUser.email && typeof window !== 'undefined') {
        localStorage.setItem('gasplan_user_identifier', firebaseUser.email);
      }
    });

    return () => {
      active = false;
      unsubscribeAuth();
    };
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;

    let active = true;
    let unsubscribeSnapshot: (() => void) | null = null;
    const userPath = `users/${user.uid}`;

    ensureUserProfile(user)
      .then((initialProfile) => {
        if (!active) return;
        setProfile(initialProfile);

        unsubscribeSnapshot = onSnapshot(
          doc(db, 'users', user.uid),
          (snap) => {
            if (!active) return;
            if (snap.exists()) {
              setProfile(snap.data() as FirestoreUserProfile);
            }
          },
          (error) => {
            handleFirestoreError(error, OperationType.GET, userPath);
          }
        );
      })
      .catch((err: unknown) => {
        if (!active) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('Quota exceeded')) {
          setAuthError(
            'Cuota diaria gratuita de Firestore excedida. Se restablecerá mañana (plan Spark / Enterprise).'
          );
        } else {
          setAuthError('No se pudo sincronizar el perfil en Firestore: ' + msg);
        }
      });

    return () => {
      active = false;
      if (unsubscribeSnapshot) unsubscribeSnapshot();
    };
  }, [authReady, user]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      const message = err instanceof Error ? err.message : 'Error al iniciar sesión con Google.';
      setAuthError(message);
    }
  }, []);

  const signOutGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signOut(auth);
      setProfile(null);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error al cerrar sesión.';
      setAuthError(message);
    }
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const licenseMetrics = computeLicenseMetrics(profile);
  const adminFlag = isUserAdmin(user, profile);

  return (
    <FirebaseContext.Provider
      value={{
        user,
        profile,
        licenseMetrics,
        isAdmin: adminFlag,
        authReady,
        firestoreConnected,
        authError,
        signInWithGoogle,
        signOutGoogle,
        clearAuthError,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase debe utilizarse dentro de FirebaseProvider.');
  }
  return ctx;
}
