/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * auth.ts - Serviço de Autenticação (Firebase Auth + Guest Mode Offline-First)
 * e verificação de atualização de versão no Firestore (Patch 4.0 - Etapa A).
 */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  isFirebaseConfigured,
  OperationType,
  handleFirestoreError,
} from '../config/firebase';

export const APP_VERSION = '4.0.0';
const GUEST_STORAGE_KEY = 'tibia_survival_guest_session_v1';

export interface AuthSession {
  mode: 'firebase' | 'guest';
  uid: string;
  displayName: string;
  email: string | null;
  emailVerified: boolean;
  isOffline: boolean;
}

export interface VersionUpdateStatus {
  hasUpdate: boolean;
  currentVersion: string;
  latestVersion: string;
  releaseNotes?: string;
}

function mapFirebaseAuthError(err: any): string {
  const code = String(err?.code || '');
  switch (code) {
    case 'auth/email-already-in-use':
      return 'Este e-mail já está em uso por outra conta.';
    case 'auth/invalid-email':
      return 'O endereço de e-mail informado é inválido.';
    case 'auth/weak-password':
      return 'A senha deve ter pelo menos 6 caracteres.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'E-mail ou senha incorretos.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas seguidas. Aguarde alguns instantes.';
    case 'auth/popup-closed-by-user':
      return 'Login com Google cancelado antes da conclusão.';
    case 'auth/operation-not-allowed':
      return 'Login por E-mail/Senha ainda não foi ativado no Firebase Console (Authentication → Sign-in method). Use o Login Google ou o Modo Convidado.';
    case 'auth/network-request-failed':
      return 'Sem conexão com a internet. Tente o Modo Convidado (Offline).';
    default:
      return err?.message || 'Erro inesperado de autenticação.';
  }
}

const pendingProfileEnsures = new Map<string, Promise<void>>();

async function ensureUserProfileDocument(user: User, fallbackName?: string): Promise<void> {
  if (!db) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const existingPromise = pendingProfileEnsures.get(user.uid);
  if (existingPromise) {
    await existingPromise;
    if (!fallbackName) return;
  }

  const task = (async () => {
    const userPath = `users/${user.uid}`;
    const ref = doc(db, 'users', user.uid);
    const trimmedName = (user.displayName || fallbackName || user.email?.split('@')[0] || 'Aventureiro')
      .trim()
      .slice(0, 48);
    const safeDisplayName = trimmedName.length >= 2 ? trimmedName : 'Aventureiro';

    let snap;
    try {
      snap = await getDoc(ref);
    } catch (error: any) {
      if (error?.message?.includes('Missing or insufficient permissions')) {
        handleFirestoreError(error, OperationType.GET, userPath);
      }
      console.warn('[Auth] Aviso ao ler perfil no Firestore:', error);
      return;
    }

    try {
      if (!snap.exists()) {
        const payload: Record<string, any> = {
          uid: user.uid,
          displayName: safeDisplayName,
          role: 'player',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (user.email) {
          payload.email = user.email.slice(0, 160);
        }
        await setDoc(ref, payload);
      } else if (fallbackName && snap.data()?.displayName !== safeDisplayName) {
        await updateDoc(ref, {
          displayName: safeDisplayName,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error: any) {
      if (error?.message?.includes('Missing or insufficient permissions')) {
        handleFirestoreError(error, OperationType.WRITE, userPath);
      }
      console.warn('[Auth] Aviso ao sincronizar perfil no Firestore:', error);
    }
  })();

  pendingProfileEnsures.set(user.uid, task);
  try {
    await task;
  } finally {
    if (pendingProfileEnsures.get(user.uid) === task) {
      pendingProfileEnsures.delete(user.uid);
    }
  }
}

export function userToSession(user: User): AuthSession {
  return {
    mode: 'firebase',
    uid: user.uid,
    displayName: user.displayName || user.email?.split('@')[0] || 'Aventureiro',
    email: user.email,
    emailVerified: user.emailVerified,
    isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
  };
}

export function getGuestSession(): AuthSession | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.mode !== 'guest') return null;
    return {
      ...parsed,
      isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
    };
  } catch {
    return null;
  }
}

export function enterGuestMode(customName?: string): AuthSession {
  const cleanName = (customName || '').trim().slice(0, 32) || 'Viajante Convidado';
  const session: AuthSession = {
    mode: 'guest',
    uid: 'guest_local',
    displayName: cleanName,
    email: null,
    emailVerified: false,
    isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
  };
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(session));
  }
  return session;
}

export function clearGuestMode(): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(GUEST_STORAGE_KEY);
  }
}

export async function registerWithEmail(
  email: string,
  password: string,
  displayName: string
): Promise<AuthSession> {
  if (!isFirebaseConfigured || !auth) {
    throw new Error('Firebase não configurado. Use o Modo Convidado (Offline).');
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Sem conexão com a internet para criar conta.');
  }
  try {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const cleanName = displayName.trim().slice(0, 48) || email.split('@')[0] || 'Aventureiro';
    await updateProfile(cred.user, { displayName: cleanName });
    await ensureUserProfileDocument(cred.user, cleanName);
    clearGuestMode();
    return {
      ...userToSession(cred.user),
      displayName: cleanName,
    };
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function loginWithEmail(email: string, password: string): Promise<AuthSession> {
  if (!isFirebaseConfigured || !auth) {
    throw new Error('Firebase não configurado. Use o Modo Convidado (Offline).');
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Sem conexão com a internet. Use o Modo Convidado.');
  }
  try {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    await ensureUserProfileDocument(cred.user);
    clearGuestMode();
    return userToSession(cred.user);
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function loginWithGoogle(): Promise<AuthSession> {
  if (!isFirebaseConfigured || !auth || !googleProvider) {
    throw new Error('Firebase não configurado. Use o Modo Convidado (Offline).');
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Sem conexão com a internet. Use o Modo Convidado.');
  }
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    await ensureUserProfileDocument(cred.user);
    clearGuestMode();
    return userToSession(cred.user);
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function resetPassword(email: string): Promise<void> {
  if (!isFirebaseConfigured || !auth) {
    throw new Error('Firebase não configurado.');
  }
  try {
    await sendPasswordResetEmail(auth, email.trim());
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function logoutUser(): Promise<void> {
  clearGuestMode();
  if (auth?.currentUser) {
    await signOut(auth);
  }
}

export function subscribeAuthState(
  callback: (session: AuthSession | null) => void
): () => void {
  if (!isFirebaseConfigured || !auth) {
    callback(getGuestSession());
    return () => {};
  }
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      ensureUserProfileDocument(user).catch(() => {});
      callback(userToSession(user));
    } else {
      callback(getGuestSession());
    }
  });
}

function compareSemver(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export async function checkAppVersionUpdate(): Promise<VersionUpdateStatus> {
  const fallback: VersionUpdateStatus = {
    hasUpdate: false,
    currentVersion: APP_VERSION,
    latestVersion: APP_VERSION,
  };
  if (!isFirebaseConfigured || !db) return fallback;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return fallback;

  try {
    const snap = await getDoc(doc(db, 'app_meta', 'version'));
    if (!snap.exists()) return fallback;
    const data = snap.data();
    const latest = String(data?.latestVersion || APP_VERSION);
    return {
      hasUpdate: compareSemver(latest, APP_VERSION) > 0,
      currentVersion: APP_VERSION,
      latestVersion: latest,
      releaseNotes: typeof data?.releaseNotes === 'string' ? data.releaseNotes : undefined,
    };
  } catch {
    return fallback;
  }
}
