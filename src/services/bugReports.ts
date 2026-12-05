/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * bugReports.ts - Serviço Firebase Firestore (/bug_reports) para envio e leitura do Fórum de Bugs (Patch 5.2 - Etapa A.5).
 */

import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
  isFirebaseConfigured,
} from '../config/firebase';
import { APP_VERSION, AuthSession } from './auth';

export type BugReportCategory =
  | 'combat'
  | 'inventory'
  | 'dungeon'
  | 'overworld'
  | 'save'
  | 'ui'
  | 'other';

export interface BugReportEntry {
  reportId: string;
  authorUid: string;
  authorName: string;
  category: BugReportCategory;
  title: string;
  description: string;
  clientVersion: string;
  status: 'open';
  isPublic: true;
  createdAtMs: number;
}

export interface SubmitBugReportInput {
  category: BugReportCategory;
  title: string;
  description: string;
}

const VALID_CATEGORIES: ReadonlySet<BugReportCategory> = new Set([
  'combat',
  'inventory',
  'dungeon',
  'overworld',
  'save',
  'ui',
  'other',
]);

function generateReportId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const inv = String(Math.max(0, 9999999999999 - Date.now())).padStart(13, '0');
  return `bug_${inv}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export async function submitBugReport(
  session: AuthSession,
  input: SubmitBugReportInput
): Promise<BugReportEntry> {
  if (!isFirebaseConfigured || !db || !auth) {
    throw new Error('Firebase não está configurado neste ambiente.');
  }
  if (session.mode !== 'firebase' || !auth.currentUser) {
    throw new Error(
      'Faça login com uma conta Google ou e-mail para enviar relatos ao fórum.'
    );
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Sem conexão com a internet para enviar o relato.');
  }

  const authorUid = auth.currentUser.uid;
  const authorName = (
    session.displayName ||
    auth.currentUser.displayName ||
    'Aventureiro'
  )
    .trim()
    .slice(0, 48);
  const category: BugReportCategory = VALID_CATEGORIES.has(input.category)
    ? input.category
    : 'other';
  const title = input.title.trim().slice(0, 100);
  const description = input.description.trim().slice(0, 2000);

  if (title.length < 3) {
    throw new Error('O título do bug deve ter pelo menos 3 caracteres.');
  }
  if (description.length < 10) {
    throw new Error(
      'Descreva o problema com pelo menos 10 caracteres para ajudar na investigação.'
    );
  }

  const reportId = generateReportId();
  const payload = {
    reportId,
    authorUid,
    authorName: authorName.length > 0 ? authorName : 'Aventureiro',
    category,
    title,
    description,
    clientVersion: APP_VERSION.slice(0, 32),
    status: 'open' as const,
    isPublic: true as const,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'bug_reports', reportId), payload);
    return {
      reportId,
      authorUid,
      authorName: payload.authorName,
      category,
      title,
      description,
      clientVersion: payload.clientVersion,
      status: 'open',
      isPublic: true,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `bug_reports/${reportId}`);
  }
}

export async function fetchRecentBugReports(): Promise<BugReportEntry[]> {
  if (!isFirebaseConfigured || !db) {
    return [];
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return [];
  }

  try {
    // IDs usam timestamp invertido (bug_${inv}_${rand}) para que a ordem padrão ascendente com limit(50) retorne os relatos mais recentes sem exigir índice composto
    const q = query(
      collection(db, 'bug_reports'),
      where('isPublic', '==', true),
      limit(50)
    );
    const snap = await getDocs(q);
    const items: BugReportEntry[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (!data) return;
      const rawTs = data.createdAt as Timestamp | undefined;
      const createdAtMs =
        rawTs && typeof rawTs.toMillis === 'function'
          ? rawTs.toMillis()
          : Date.now();
      items.push({
        reportId: String(data.reportId || docSnap.id),
        authorUid: String(data.authorUid || ''),
        authorName: String(data.authorName || 'Aventureiro'),
        category: VALID_CATEGORIES.has(data.category)
          ? (data.category as BugReportCategory)
          : 'other',
        title: String(data.title || ''),
        description: String(data.description || ''),
        clientVersion: String(data.clientVersion || APP_VERSION),
        status: 'open',
        isPublic: true,
        createdAtMs,
      });
    });

    items.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'bug_reports');
  }
}
