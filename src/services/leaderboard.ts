/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * leaderboard.ts - Sistema de Leaderboards Globais, Temporadas (Seasons) e Conquistas em Nuvem (Etapa D.1 & D.2).
 * Offline-First: pula chamadas ao Firestore quando navigator.onLine === false e usa cache local.
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  db,
  isFirebaseConfigured,
  OperationType,
  handleFirestoreError,
} from '../config/firebase';
import type { AuthSession } from './auth';
import type { GameSaveData } from '../renderCommon/game/saveManager';
import {
  CharacterAppearance,
  DEFAULT_CHARACTER_APPEARANCE,
  cloneCharacterAppearance,
} from '../renderCommon/game/characterAppearance';
import { WORLD_CONFIG } from '../renderCommon/game/data/worldConfig';
import { walletToCopper } from '../renderCommon/game/data/economy';
import {
  AchievementId,
  VALID_ACHIEVEMENT_IDS,
} from '../renderCommon/game/achievements';
import type { SaveSlotId } from './saveSlots';

export type LeaderboardSortKey = 'score' | 'maxFloor' | 'daysSurvived';

export interface SeasonDefinition {
  id: string;
  title: string;
  subtitle: string;
  startAtMs: number;
  endAtMs: number;
  isActive: boolean;
}

export interface LeaderboardEntry {
  entryId: string;
  seasonId: string;
  ownerUid: string;
  slotId: SaveSlotId;
  displayName: string;
  characterName: string;
  appearance: CharacterAppearance;
  level: number;
  maxFloor: number;
  daysSurvived: number;
  bossesKilled: number;
  lootSlimesKilled: number;
  moneyCopper: number;
  playtimeSec: number;
  achievementsCount: number;
  score: number;
  isPublic: boolean;
  updatedAtIso: string;
}

const LEADERBOARD_CACHE_KEY = 'tibia_survival_leaderboard_cache_v1';
const SYNCED_ACHIEVEMENTS_CACHE_PREFIX = 'tibia_survival_synced_ach_v1_';

function buildMonthlySeason(date: Date, offsetMonths: number, isActive: boolean): SeasonDefinition {
  const ref = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offsetMonths, 1, 0, 0, 0, 0));
  const year = ref.getUTCFullYear();
  const monthIdx = ref.getUTCMonth();
  const monthStr = String(monthIdx + 1).padStart(2, '0');
  const nextMonth = new Date(Date.UTC(year, monthIdx + 1, 1, 0, 0, 0, 0));

  const seasonNames = [
    'Alvorada de Éter',
    'Brasas do Subsolo',
    'Equinócio Sombrio',
    'Maré de Rubi',
    'Vigília de Porto Seguro',
    'Solstício de Safira',
    'Forja Abissal',
    'Colheita Carmesim',
    'Sombra dos Guardiões',
    'Ecos da Fenda',
    'Coroa do Poço',
    'Inverno Eterno',
  ];

  return {
    id: `season_${year}_${monthStr}`,
    title: `${year}-${monthStr} · ${seasonNames[monthIdx % seasonNames.length]}`,
    subtitle: isActive ? 'Active Season' : 'Past Season',
    startAtMs: ref.getTime(),
    endAtMs: nextMonth.getTime(),
    isActive,
  };
}

export function getAvailableSeasons(now: Date = new Date()): SeasonDefinition[] {
  return [
    buildMonthlySeason(now, 0, true),
    buildMonthlySeason(now, -1, false),
    buildMonthlySeason(now, -2, false),
  ];
}

export function getCurrentSeason(now: Date = new Date()): SeasonDefinition {
  return buildMonthlySeason(now, 0, true);
}

export function formatSeasonCountdown(season: SeasonDefinition, nowMs: number = Date.now()): string {
  const diff = Math.max(0, season.endAtMs - nowMs);
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  return `${days}d ${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`;
}

export function calculateLeaderboardScore(metrics: {
  level: number;
  maxFloor: number;
  daysSurvived: number;
  bossesKilled: number;
  lootSlimesKilled: number;
  moneyCopper: number;
}): number {
  const raw =
    Math.max(1, metrics.level) * 400 +
    Math.max(0, metrics.maxFloor) * 600 +
    Math.max(1, metrics.daysSurvived) * 120 +
    Math.max(0, metrics.bossesKilled) * 1000 +
    Math.max(0, metrics.lootSlimesKilled) * 250 +
    Math.min(2000, Math.floor(Math.max(0, metrics.moneyCopper) / 100));

  return Math.max(0, Math.min(50000000, Math.round(raw)));
}

export function extractLeaderboardMetricsFromSave(save: GameSaveData) {
  const level = Math.max(1, Math.min(999, Math.round(save.player?.survival?.level ?? 1)));
  const totalTimeSec = save.world?.totalTimeSec ?? save.world?.worldTimeSec ?? 60;
  const daysSurvived = Math.max(1, Math.min(100000, Math.floor(totalTimeSec / WORLD_CONFIG.cycleDurationSec) + 1));
  const curFloor = Math.max(0, Math.min(100, Math.round(save.player?.dungeonFloor ?? 0)));
  const checkpointFloor = Math.max(0, Math.min(100, Math.round((save.wellDungeon as any)?.maxCheckpointFloor ?? 0)));
  const achMaxFloor = Math.max(0, Math.min(100, Math.round(save.achievements?.stats?.maxWellFloor ?? 0)));
  const maxFloor = Math.max(curFloor, checkpointFloor, achMaxFloor);
  const bossesKilled = Math.max(0, Math.min(100000, Math.round(save.achievements?.stats?.bossesKilled ?? 0)));
  const lootSlimesKilled = Math.max(0, Math.min(100000, Math.round(save.achievements?.stats?.lootSlimesKilled ?? 0)));
  const walletCopper = save.player?.wallet ? walletToCopper(save.player.wallet) : 0;
  const bankCopper = save.player?.bankBalanceCopper ?? 0;
  const moneyCopper = Math.max(0, Math.min(1000000000, Math.round(walletCopper + bankCopper)));
  const playtimeSec = Math.max(0, Math.min(100000000, Math.floor(Number(save.player?.playtimeSec ?? 0) || 0)));
  const achievementsCount = Array.isArray(save.achievements?.unlockedIds)
    ? Math.min(VALID_ACHIEVEMENT_IDS.length, save.achievements!.unlockedIds.length)
    : 0;

  const score = calculateLeaderboardScore({
    level,
    maxFloor,
    daysSurvived,
    bossesKilled,
    lootSlimesKilled,
    moneyCopper,
  });

  return {
    level,
    maxFloor,
    daysSurvived,
    bossesKilled,
    lootSlimesKilled,
    moneyCopper,
    playtimeSec,
    achievementsCount,
    score,
  };
}

function readCachedLeaderboard(): LeaderboardEntry[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LEADERBOARD_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCachedLeaderboard(entries: LeaderboardEntry[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(LEADERBOARD_CACHE_KEY, JSON.stringify(entries.slice(0, 150)));
  } catch {
    // Ignore quota overflow
  }
}

function upsertLocalLeaderboardCache(entry: LeaderboardEntry): void {
  const existing = readCachedLeaderboard().filter((e) => e.entryId !== entry.entryId);
  existing.push(entry);
  writeCachedLeaderboard(existing);
}

export async function publishLeaderboardEntry(
  session: AuthSession,
  slotId: SaveSlotId,
  save: GameSaveData
): Promise<LeaderboardEntry> {
  const season = getCurrentSeason();
  const metrics = extractLeaderboardMetricsFromSave(save);
  const safeOwnerUid = session.uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'guest_local';
  const entryId = `${season.id}__${safeOwnerUid}_${slotId}`;
  const characterName = (save.player?.name || 'Aventureiro').trim().slice(0, 32) || 'Aventureiro';
  const displayName = (session.displayName || characterName).trim().slice(0, 48) || 'Aventureiro';
  const appearance = cloneCharacterAppearance(save.player?.appearance);

  const localEntry: LeaderboardEntry = {
    entryId,
    seasonId: season.id,
    ownerUid: session.uid,
    slotId,
    displayName,
    characterName,
    appearance,
    ...metrics,
    isPublic: true,
    updatedAtIso: new Date().toISOString(),
  };

  upsertLocalLeaderboardCache(localEntry);

  if (
    session.mode !== 'firebase' ||
    !isFirebaseConfigured ||
    !db ||
    (typeof navigator !== 'undefined' && !navigator.onLine)
  ) {
    return localEntry;
  }

  const docPath = `leaderboards/${entryId}`;
  try {
    const ref = doc(db, 'leaderboards', entryId);
    let existingPlaytime = 0;
    try {
      const prevSnap = await getDoc(ref);
      if (prevSnap.exists()) {
        existingPlaytime = Math.max(0, Math.floor(Number(prevSnap.data()?.playtimeSec ?? 0) || 0));
      }
    } catch {
      // Proceed to write
    }

    const monotonicPlaytime = Math.max(existingPlaytime, metrics.playtimeSec);
    localEntry.playtimeSec = monotonicPlaytime;
    upsertLocalLeaderboardCache(localEntry);

    await setDoc(ref, {
      entryId,
      seasonId: season.id,
      ownerUid: session.uid,
      slotId,
      displayName,
      characterName,
      appearance,
      level: metrics.level,
      maxFloor: metrics.maxFloor,
      daysSurvived: metrics.daysSurvived,
      bossesKilled: metrics.bossesKilled,
      lootSlimesKilled: metrics.lootSlimesKilled,
      moneyCopper: metrics.moneyCopper,
      playtimeSec: monotonicPlaytime,
      achievementsCount: metrics.achievementsCount,
      score: metrics.score,
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err: any) {
    if (err?.message?.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
    console.warn('[Leaderboard] Falha ao enviar pontuação para o Firestore (cache local mantido):', err);
  }

  return localEntry;
}

export async function syncAchievementsToCloud(
  session: AuthSession,
  unlockedIds: AchievementId[],
  unlockedAtMap: Record<string, string> = {}
): Promise<void> {
  if (
    session.mode !== 'firebase' ||
    !isFirebaseConfigured ||
    !db ||
    unlockedIds.length === 0 ||
    (typeof navigator !== 'undefined' && !navigator.onLine)
  ) {
    return;
  }

  const cacheKey = `${SYNCED_ACHIEVEMENTS_CACHE_PREFIX}${session.uid}`;
  let syncedSet = new Set<string>();
  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(cacheKey);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) syncedSet = new Set(arr);
      }
    } catch {
      // ignore
    }
  }

  const pending = unlockedIds.filter(
    (id) => VALID_ACHIEVEMENT_IDS.includes(id) && !syncedSet.has(id)
  );
  if (pending.length === 0) return;

  for (const achId of pending) {
    const path = `users/${session.uid}/achievements/${achId}`;
    try {
      const ref = doc(db, 'users', session.uid, 'achievements', achId);
      const existing = await getDoc(ref);
      if (!existing.exists()) {
        await setDoc(ref, {
          achievementId: achId,
          ownerUid: session.uid,
          clientUnlockedAtIso: (unlockedAtMap[achId] || new Date().toISOString()).slice(0, 48),
          unlockedAt: serverTimestamp(),
        });
      }
      syncedSet.add(achId);
    } catch (err: any) {
      if (err?.message?.includes('Missing or insufficient permissions')) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
      console.warn('[Achievements] Falha ao sincronizar conquista:', achId, err);
    }
  }

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(cacheKey, JSON.stringify(Array.from(syncedSet)));
    } catch {
      // ignore
    }
  }
}

export async function fetchLeaderboardEntries(
  seasonId: string,
  sortBy: LeaderboardSortKey = 'score',
  maxEntries: number = 50
): Promise<{ entries: LeaderboardEntry[]; fromCache: boolean }> {
  const sortEntries = (list: LeaderboardEntry[]): LeaderboardEntry[] => {
    return [...list].sort((a, b) => {
      if (b[sortBy] !== a[sortBy]) return b[sortBy] - a[sortBy];
      if (b.score !== a.score) return b.score - a.score;
      return b.maxFloor - a.maxFloor;
    });
  };

  if (
    !isFirebaseConfigured ||
    !db ||
    (typeof navigator !== 'undefined' && !navigator.onLine)
  ) {
    const cached = readCachedLeaderboard().filter((e) => e.seasonId === seasonId);
    return {
      entries: sortEntries(cached).slice(0, maxEntries),
      fromCache: true,
    };
  }

  const colPath = 'leaderboards';
  try {
    let snap;
    try {
      const q = query(
        collection(db, 'leaderboards'),
        where('isPublic', '==', true),
        where('seasonId', '==', seasonId),
        limit(150)
      );
      snap = await getDocs(q);
    } catch (indexErr: any) {
      const errCode = String(indexErr?.code || '');
      const errMsg = String(indexErr?.message || '').toLowerCase();
      if (errCode === 'failed-precondition' || errMsg.includes('index')) {
        console.warn(
          '[Leaderboard] Índice composto ausente para seasonId; usando fallback por isPublic:',
          indexErr
        );
        const fallbackQ = query(
          collection(db, 'leaderboards'),
          where('isPublic', '==', true),
          limit(150)
        );
        snap = await getDocs(fallbackQ);
      } else {
        throw indexErr;
      }
    }
    const fetchedAll: LeaderboardEntry[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (!d || typeof d.seasonId !== 'string') return;
      const updatedAtIso =
        typeof d.updatedAt?.toDate === 'function'
          ? d.updatedAt.toDate().toISOString()
          : new Date().toISOString();

      fetchedAll.push({
        entryId: docSnap.id,
        seasonId: d.seasonId,
        ownerUid: String(d.ownerUid || ''),
        slotId: (d.slotId || 'slot_1') as SaveSlotId,
        displayName: String(d.displayName || 'Aventureiro').slice(0, 48),
        characterName: String(d.characterName || 'Aventureiro').slice(0, 32),
        appearance: d.appearance
          ? cloneCharacterAppearance(d.appearance)
          : { ...DEFAULT_CHARACTER_APPEARANCE },
        level: Number(d.level) || 1,
        maxFloor: Number(d.maxFloor) || 0,
        daysSurvived: Number(d.daysSurvived) || 1,
        bossesKilled: Number(d.bossesKilled) || 0,
        lootSlimesKilled: Number(d.lootSlimesKilled) || 0,
        moneyCopper: Number(d.moneyCopper) || 0,
        playtimeSec: Number(d.playtimeSec) || 0,
        achievementsCount: Number(d.achievementsCount) || 0,
        score: Number(d.score) || 0,
        isPublic: true,
        updatedAtIso,
      });
    });

    if (fetchedAll.length > 0) {
      // Merge fetched entries into cache
      const map = new Map<string, LeaderboardEntry>();
      for (const c of readCachedLeaderboard()) map.set(c.entryId, c);
      for (const f of fetchedAll) map.set(f.entryId, f);
      writeCachedLeaderboard(Array.from(map.values()));
    }

    const filtered = fetchedAll.filter((e) => e.seasonId === seasonId);
    return {
      entries: sortEntries(filtered).slice(0, maxEntries),
      fromCache: false,
    };
  } catch (err: any) {
    if (err?.message?.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
    console.warn('[Leaderboard] Falha ao buscar ranking no Firestore, usando cache:', err);
    const cached = readCachedLeaderboard().filter((e) => e.seasonId === seasonId);
    return {
      entries: sortEntries(cached).slice(0, maxEntries),
      fromCache: true,
    };
  }
}
