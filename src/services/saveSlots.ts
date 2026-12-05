/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * saveSlots.ts - Gerenciador de 3 Slots de Save por conta (Etapa B.1 & B.4).
 * Suporta persistência local (LocalStorage) e sincronização com Firestore (/users/{uid}/saveSlots/{slotId})
 * com fallback automático offline.
 */

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  db,
  isFirebaseConfigured,
  OperationType,
  handleFirestoreError,
} from '../config/firebase';
import type { AuthSession } from './auth';
import {
  publishLeaderboardEntry,
  syncAchievementsToCloud,
} from './leaderboard';
import {
  CharacterAppearance,
  DEFAULT_CHARACTER_APPEARANCE,
  cloneCharacterAppearance,
} from '../renderCommon/game/characterAppearance';
import {
  CURRENT_SAVE_VERSION,
  DEFAULT_STORAGE_KEY,
  GameSaveData,
  SaveManager,
} from '../renderCommon/game/saveManager';
import { WORLD_CONFIG, createRandomWorldSeeds } from '../renderCommon/game/data/worldConfig';
import { Player } from '../renderCommon/game/player';
import { walletToCopper } from '../renderCommon/game/data/economy';
import { WellDungeonManager, getWellInMacroCell } from '../renderCommon/world/wellDungeon';

export type SaveSlotId = 'slot_1' | 'slot_2' | 'slot_3';
export const SAVE_SLOT_IDS: SaveSlotId[] = ['slot_1', 'slot_2', 'slot_3'];

export interface SaveSlotSummary {
  level: number;
  daysSurvived: number;
  dungeonFloor: number;
  exactDepth?: number;
  maxCheckpointFloor: number;
  moneyCopper: number;
}

export interface SaveSlotInfo {
  slotId: SaveSlotId;
  isEmpty: boolean;
  characterName: string;
  appearance: CharacterAppearance;
  summary: SaveSlotSummary;
  updatedAt: string;
  source: 'local' | 'cloud' | 'empty';
}

export interface SaveConflictInfo {
  slotId: SaveSlotId;
  characterName: string;
  localSavedAt: string;
  cloudSavedAt: string;
  localSummary: SaveSlotSummary;
  cloudSummary: SaveSlotSummary;
  cloudPayload: GameSaveData;
}

export interface CloudSyncResult {
  synced: boolean;
  offlineSkipped: boolean;
  syncedAtIso: string;
  error?: string;
}

export function getSlotStorageKey(uid: string, slotId: SaveSlotId): string {
  const safeUid = (uid || 'guest_local').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `tibia_survival_slot_v8_${safeUid}_${slotId}`;
}

function getLegacyV7SlotStorageKey(uid: string, slotId: SaveSlotId): string {
  const safeUid = (uid || 'guest_local').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `tibia_survival_slot_v7_${safeUid}_${slotId}`;
}

function getSlotMetaStorageKey(uid: string, slotId: SaveSlotId): string {
  return `${getSlotStorageKey(uid, slotId)}_meta`;
}

function extractSummaryFromSave(save: GameSaveData): SaveSlotSummary {
  const level = Math.max(1, Math.min(999, Math.round(save.player?.survival?.level ?? 1)));
  const totalTimeSec = save.world?.totalTimeSec ?? save.world?.worldTimeSec ?? 60;
  const daysSurvived = Math.max(1, Math.floor(totalTimeSec / WORLD_CONFIG.cycleDurationSec) + 1);
  const dungeonFloor = Math.max(0, Math.min(100, Math.round(save.player?.dungeonFloor ?? 0)));
  const rawExact =
    typeof save.player?.exactDepth === 'number'
      ? save.player.exactDepth
      : dungeonFloor;
  const exactDepth = Math.max(0, Math.min(101, Math.round(rawExact * 10) / 10));
  const maxCheckpointFloor = Math.max(
    0,
    Math.min(100, Math.round((save.wellDungeon as any)?.maxCheckpointFloor ?? dungeonFloor))
  );
  const walletCopper = save.player?.wallet ? walletToCopper(save.player.wallet) : 0;
  const bankCopper = save.player?.bankBalanceCopper ?? 0;
  const moneyCopper = Math.max(0, Math.min(1000000000, Math.round(walletCopper + bankCopper)));

  return {
    level,
    daysSurvived,
    dungeonFloor,
    exactDepth,
    maxCheckpointFloor,
    moneyCopper,
  };
}

export function computeSaveChecksum(save: GameSaveData): string {
  const sum = extractSummaryFromSave(save);
  const playtime = Math.floor(Number(save.player?.playtimeSec ?? 0) || 0);
  const structs = Array.isArray(save.structures) ? save.structures.length : 0;
  const achCount = Array.isArray(save.achievements?.unlockedIds)
    ? save.achievements!.unlockedIds.length
    : 0;
  return `${sum.level}|${sum.daysSurvived}|${sum.dungeonFloor}|${sum.maxCheckpointFloor}|${sum.moneyCopper}|${playtime}|${structs}|${achCount}`;
}

function sanitizeForFirestore(val: unknown): any {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : 0;
  }
  if (typeof val === 'string' || typeof val === 'boolean') return val;
  if (Array.isArray(val)) {
    return val.map((item) => sanitizeForFirestore(item));
  }
  if (typeof val === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = sanitizeForFirestore(v);
      }
    }
    return out;
  }
  return null;
}

function purgeLegacyTopDownSlots(uid: string): void {
  if (typeof localStorage === 'undefined') return;
  SaveManager.purgeOldTopDownSaves();
  for (const id of SAVE_SLOT_IDS) {
    const v7Key = getLegacyV7SlotStorageKey(uid, id);
    if (localStorage.getItem(v7Key)) {
      localStorage.removeItem(v7Key);
      localStorage.removeItem(`${v7Key}_meta`);
    }
  }
}

function maybeMigrateLegacyDefaultSaveToSlot1(uid: string): void {
  if (typeof localStorage === 'undefined') return;
  purgeLegacyTopDownSlots(uid);
  const slot1Key = getSlotStorageKey(uid, 'slot_1');
  if (localStorage.getItem(slot1Key)) return;

  const anySlotOccupied = SAVE_SLOT_IDS.some(
    (id) => localStorage.getItem(getSlotStorageKey(uid, id)) !== null
  );
  if (anySlotOccupied) return;

  const legacyRaw = localStorage.getItem(DEFAULT_STORAGE_KEY);
  if (!legacyRaw) return;
  try {
    const parsed = JSON.parse(legacyRaw) as GameSaveData;
    if (parsed && parsed.version === CURRENT_SAVE_VERSION && parsed.player) {
      localStorage.setItem(slot1Key, legacyRaw);
    }
  } catch {
    // Ignore malformed legacy payload
  }
}

function readLocalSlotInfo(uid: string, slotId: SaveSlotId): SaveSlotInfo | null {
  if (typeof localStorage === 'undefined') return null;
  const storageKey = getSlotStorageKey(uid, slotId);
  const raw = localStorage.getItem(storageKey);

  if (raw) {
    try {
      const save = JSON.parse(raw) as GameSaveData;
      if (save && save.version === CURRENT_SAVE_VERSION && save.player) {
        return {
          slotId,
          isEmpty: false,
          characterName: (save.player.name || 'Aventureiro').slice(0, 32),
          appearance: cloneCharacterAppearance(save.player.appearance),
          summary: extractSummaryFromSave(save),
          updatedAt: save.savedAt || new Date().toISOString(),
          source: 'local',
        };
      }
    } catch {
      // Fallback to meta
    }
  }

  const metaRaw = localStorage.getItem(getSlotMetaStorageKey(uid, slotId));
  if (metaRaw) {
    try {
      const meta = JSON.parse(metaRaw);
      if (meta && meta.characterName) {
        return {
          slotId,
          isEmpty: false,
          characterName: String(meta.characterName).slice(0, 32),
          appearance: cloneCharacterAppearance(meta.appearance),
          summary: {
            level: Number(meta.summary?.level) || 1,
            daysSurvived: Number(meta.summary?.daysSurvived) || 1,
            dungeonFloor: Number(meta.summary?.dungeonFloor) || 0,
            maxCheckpointFloor: Number(meta.summary?.maxCheckpointFloor) || 0,
            moneyCopper: Number(meta.summary?.moneyCopper) || 0,
          },
          updatedAt: meta.updatedAt || new Date().toISOString(),
          source: 'cloud',
        };
      }
    } catch {
      // Ignore
    }
  }

  return null;
}

export async function listSaveSlots(session: AuthSession): Promise<SaveSlotInfo[]> {
  maybeMigrateLegacyDefaultSaveToSlot1(session.uid);

  const slotsMap = new Map<SaveSlotId, SaveSlotInfo>();
  for (const slotId of SAVE_SLOT_IDS) {
    const localInfo = readLocalSlotInfo(session.uid, slotId);
    if (localInfo) {
      slotsMap.set(slotId, localInfo);
    } else {
      slotsMap.set(slotId, {
        slotId,
        isEmpty: true,
        characterName: '',
        appearance: { ...DEFAULT_CHARACTER_APPEARANCE },
        summary: {
          level: 1,
          daysSurvived: 1,
          dungeonFloor: 0,
          maxCheckpointFloor: 0,
          moneyCopper: 0,
        },
        updatedAt: '',
        source: 'empty',
      });
    }
  }

  // Merge cloud metadata if online & Firebase authenticated
  if (
    session.mode === 'firebase' &&
    isFirebaseConfigured &&
    db &&
    (typeof navigator === 'undefined' || navigator.onLine)
  ) {
    const colPath = `users/${session.uid}/saveSlots`;
    try {
      const snap = await getDocs(collection(db, 'users', session.uid, 'saveSlots'));
      snap.forEach((docSnap) => {
        const slotId = docSnap.id as SaveSlotId;
        if (!SAVE_SLOT_IDS.includes(slotId)) return;
        const data = docSnap.data();
        const existing = slotsMap.get(slotId);
        const cloudUpdatedAt =
          typeof data?.updatedAt?.toDate === 'function'
            ? data.updatedAt.toDate().toISOString()
            : new Date().toISOString();

        const cloudInfo: SaveSlotInfo = {
          slotId,
          isEmpty: false,
          characterName: String(data.characterName || 'Aventureiro').slice(0, 32),
          appearance: cloneCharacterAppearance(data.appearance),
          summary: {
            level: Number(data.summary?.level) || 1,
            daysSurvived: Number(data.summary?.daysSurvived) || 1,
            dungeonFloor: Number(data.summary?.dungeonFloor) || 0,
            maxCheckpointFloor: Number(data.summary?.maxCheckpointFloor) || 0,
            moneyCopper: Number(data.summary?.moneyCopper) || 0,
          },
          updatedAt: cloudUpdatedAt,
          source: 'cloud',
        };

        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(
            getSlotMetaStorageKey(session.uid, slotId),
            JSON.stringify(cloudInfo)
          );
        }

        if (!existing || existing.isEmpty) {
          slotsMap.set(slotId, cloudInfo);
        } else {
          // Local save exists; ensure appearance from local or cloud stays coherent
          slotsMap.set(slotId, existing);
        }
      });
    } catch (err: any) {
      if (err?.message?.includes('Missing or insufficient permissions')) {
        handleFirestoreError(err, OperationType.LIST, colPath);
      }
      console.warn('[SaveSlots] Falha ao ler slots da nuvem, usando cache local:', err);
    }
  }

  return SAVE_SLOT_IDS.map((id) => slotsMap.get(id)!);
}

async function writeSlotMetadataToCloud(
  session: AuthSession,
  slotId: SaveSlotId,
  characterName: string,
  appearance: CharacterAppearance,
  summary: SaveSlotSummary
): Promise<void> {
  if (
    session.mode !== 'firebase' ||
    !isFirebaseConfigured ||
    !db ||
    (typeof navigator !== 'undefined' && !navigator.onLine)
  ) {
    return;
  }

  const cleanName = characterName.trim().slice(0, 32) || 'Aventureiro';
  const cleanApp = cloneCharacterAppearance(appearance);
  const path = `users/${session.uid}/saveSlots/${slotId}`;

  try {
    await setDoc(doc(db, 'users', session.uid, 'saveSlots', slotId), {
      slotId,
      ownerUid: session.uid,
      characterName: cleanName,
      appearance: cleanApp,
      summary: {
        level: Math.max(1, Math.min(999, Math.round(summary.level))),
        daysSurvived: Math.max(1, Math.min(1000000, Math.round(summary.daysSurvived))),
        dungeonFloor: Math.max(0, Math.min(100, Math.round(summary.dungeonFloor))),
        maxCheckpointFloor: Math.max(0, Math.min(100, Math.round(summary.maxCheckpointFloor))),
        moneyCopper: Math.max(0, Math.min(1000000000, Math.round(summary.moneyCopper))),
      },
      updatedAt: serverTimestamp(),
    });
  } catch (err: any) {
    if (err?.message?.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    console.warn('[SaveSlots] Aviso ao sincronizar slot na nuvem (fallback local mantido):', err);
  }
}

async function writeFullCloudSavePayload(
  session: AuthSession,
  slotId: SaveSlotId,
  payload: GameSaveData
): Promise<boolean> {
  if (
    session.mode !== 'firebase' ||
    !isFirebaseConfigured ||
    !db ||
    (typeof navigator !== 'undefined' && !navigator.onLine)
  ) {
    return false;
  }

  const path = `users/${session.uid}/saveSlots/${slotId}/cloudData/latest`;
  const summary = extractSummaryFromSave(payload);
  const cloudSummary = {
    level: Math.max(1, Math.min(999, Math.round(summary.level))),
    daysSurvived: Math.max(1, Math.min(1000000, Math.round(summary.daysSurvived))),
    dungeonFloor: Math.max(0, Math.min(100, Math.round(summary.dungeonFloor))),
    maxCheckpointFloor: Math.max(0, Math.min(100, Math.round(summary.maxCheckpointFloor))),
    moneyCopper: Math.max(0, Math.min(1000000000, Math.round(summary.moneyCopper))),
  };
  const checksum = computeSaveChecksum(payload);
  const savedAtIso = (payload.savedAt || new Date().toISOString()).slice(0, 48);
  const sanitizedPayload = sanitizeForFirestore(payload);

  try {
    await setDoc(doc(db, 'users', session.uid, 'saveSlots', slotId, 'cloudData', 'latest'), {
      slotId,
      ownerUid: session.uid,
      checksum: checksum.slice(0, 64),
      savedAtIso,
      summary: cloudSummary,
      payload: sanitizedPayload,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err: any) {
    if (err?.message?.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    console.warn('[CloudSave] Falha ao gravar save completo na nuvem (fallback local mantido):', err);
    return false;
  }
}

export async function createCharacterInSlot(
  session: AuthSession,
  slotId: SaveSlotId,
  characterName: string,
  appearance: CharacterAppearance
): Promise<SaveSlotInfo> {
  const cleanName = characterName.trim().slice(0, 32) || 'Aventureiro';
  const cleanApp = cloneCharacterAppearance(appearance);
  const storageKey = getSlotStorageKey(session.uid, slotId);

  SaveManager.setActiveStorageKey(storageKey);

  // Patch 5.1 Etapa E.4 + Fase 5: Cada Novo Jogo gera seeds aleatórias únicas via Date.now() + Math.random()
  const lateralSeeds = createRandomWorldSeeds();
  const tempWellDungeon = new WellDungeonManager(lateralSeeds);
  const starterWell = getWellInMacroCell(0, 0, lateralSeeds.seed_bioma);
  tempWellDungeon.buildDescentStairs(starterWell.id, 0);
  tempWellDungeon.unlockTeleport(starterWell.id, 1);
  tempWellDungeon.recordReachedFloor(starterWell.id, 1);
  const starterLayout = tempWellDungeon.getFloorLayout(starterWell.id, 1);

  const newPlayer = new Player({
    name: cleanName,
    appearance: cleanApp,
    tileX: starterLayout.entryX,
    tileY: starterLayout.entryY,
    depthX: starterLayout.entryX,
    depthY: starterLayout.entryY,
    exactDepth: 1.0,
    activeWellId: starterWell.id,
    dungeonFloor: 1,
    overworldReturnPos: { x: starterWell.spawnExitX, y: starterWell.spawnExitY, z: 0 },
    rimCheckpointPos: { x: starterWell.spawnExitX, y: starterWell.spawnExitY, z: 0 },
    facing: 'right',
  });

  const initialSave: GameSaveData = {
    version: CURRENT_SAVE_VERSION,
    format: 'lateral_5_1',
    renderMode:
      typeof localStorage !== 'undefined' && localStorage.getItem('renderMode') === '2d'
        ? '2d'
        : '2.5d',
    savedAt: new Date().toISOString(),
    world: {
      seeds: lateralSeeds,
      worldTimeSec: 60,
      totalTimeSec: 60,
    },
    player: newPlayer.toSaveData(),
    wellDungeon: tempWellDungeon.serialize(),
    structures: [],
    crops: [],
  };

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(storageKey, JSON.stringify(initialSave));
  }

  const summary = extractSummaryFromSave(initialSave);
  const info: SaveSlotInfo = {
    slotId,
    isEmpty: false,
    characterName: cleanName,
    appearance: cleanApp,
    summary,
    updatedAt: initialSave.savedAt,
    source: 'local',
  };

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(getSlotMetaStorageKey(session.uid, slotId), JSON.stringify(info));
  }

  await writeSlotMetadataToCloud(session, slotId, cleanName, cleanApp, summary);
  await writeFullCloudSavePayload(session, slotId, initialSave);
  return info;
}

export async function checkSlotCloudConflict(
  session: AuthSession,
  slot: SaveSlotInfo
): Promise<
  | { status: 'ok' }
  | { status: 'conflict'; conflict: SaveConflictInfo }
> {
  if (
    session.mode !== 'firebase' ||
    !isFirebaseConfigured ||
    !db ||
    (typeof navigator !== 'undefined' && !navigator.onLine)
  ) {
    return { status: 'ok' };
  }

  const storageKey = getSlotStorageKey(session.uid, slot.slotId);
  const localRaw = typeof localStorage !== 'undefined' ? localStorage.getItem(storageKey) : null;
  let localSave: GameSaveData | null = null;
  if (localRaw) {
    try {
      const parsed = JSON.parse(localRaw) as GameSaveData;
      if (parsed && parsed.version === CURRENT_SAVE_VERSION && parsed.player) {
        localSave = parsed;
      }
    } catch {
      localSave = null;
    }
  }

  const cloudPath = `users/${session.uid}/saveSlots/${slot.slotId}/cloudData/latest`;
  try {
    const snap = await getDoc(doc(db, 'users', session.uid, 'saveSlots', slot.slotId, 'cloudData', 'latest'));
    if (!snap.exists()) {
      return { status: 'ok' };
    }
    const cloudDoc = snap.data();
    const cloudPayload = cloudDoc?.payload as GameSaveData | undefined;
    if (!cloudPayload || cloudPayload.version !== CURRENT_SAVE_VERSION || !cloudPayload.player) {
      return { status: 'ok' };
    }

    const cloudSavedAt =
      typeof cloudDoc.savedAtIso === 'string'
        ? cloudDoc.savedAtIso
        : typeof cloudDoc.updatedAt?.toDate === 'function'
        ? cloudDoc.updatedAt.toDate().toISOString()
        : new Date().toISOString();

    if (!localSave) {
      // Nenhum save local neste navegador: baixa automaticamente da nuvem
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(storageKey, JSON.stringify(cloudPayload));
      }
      return { status: 'ok' };
    }

    const localChecksum = computeSaveChecksum(localSave);
    const cloudChecksum = String(cloudDoc.checksum || computeSaveChecksum(cloudPayload));
    if (localChecksum === cloudChecksum) {
      return { status: 'ok' };
    }

    const localMs = Date.parse(localSave.savedAt || '') || 0;
    const cloudMs = Date.parse(cloudSavedAt) || 0;
    if (Math.abs(localMs - cloudMs) <= 5000) {
      return { status: 'ok' };
    }

    return {
      status: 'conflict',
      conflict: {
        slotId: slot.slotId,
        characterName: (localSave.player?.name || slot.characterName || 'Aventureiro').slice(0, 32),
        localSavedAt: localSave.savedAt || new Date().toISOString(),
        cloudSavedAt,
        localSummary: extractSummaryFromSave(localSave),
        cloudSummary: extractSummaryFromSave(cloudPayload),
        cloudPayload,
      },
    };
  } catch (err: any) {
    if (err?.message?.includes('Missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.GET, cloudPath);
    }
    console.warn('[CloudSave] Não foi possível verificar conflito na nuvem, usando save local:', err);
    return { status: 'ok' };
  }
}

export async function resolveSlotConflict(
  session: AuthSession,
  conflict: SaveConflictInfo,
  choice: 'local' | 'cloud'
): Promise<void> {
  const storageKey = getSlotStorageKey(session.uid, conflict.slotId);
  if (choice === 'cloud') {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(storageKey, JSON.stringify(conflict.cloudPayload));
      const meta: SaveSlotInfo = {
        slotId: conflict.slotId,
        isEmpty: false,
        characterName: (conflict.cloudPayload.player?.name || conflict.characterName).slice(0, 32),
        appearance: cloneCharacterAppearance(conflict.cloudPayload.player?.appearance),
        summary: conflict.cloudSummary,
        updatedAt: conflict.cloudSavedAt,
        source: 'cloud',
      };
      localStorage.setItem(getSlotMetaStorageKey(session.uid, conflict.slotId), JSON.stringify(meta));
    }
    return;
  }

  // choice === 'local': sobrescreve nuvem com save local
  if (typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      try {
        const localSave = JSON.parse(raw) as GameSaveData;
        await syncFullSessionToCloud(session, conflict.slotId, localSave);
      } catch {
        // Ignore
      }
    }
  }
}

export interface ActivateSaveSlotResult {
  ok: boolean;
  error?: string;
}

export function activateSaveSlot(
  session: AuthSession,
  slot: SaveSlotInfo
): ActivateSaveSlotResult {
  const storageKey = getSlotStorageKey(session.uid, slot.slotId);
  const hasLocalSave =
    typeof localStorage !== 'undefined' && Boolean(localStorage.getItem(storageKey));

  if (!hasLocalSave && !slot.isEmpty && slot.source === 'cloud') {
    return {
      ok: false,
      error:
        'Aviso: o save completo deste slot na nuvem não pôde ser baixado localmente. Verifique sua conexão e tente novamente para evitar sobrescrever seu progresso.',
    };
  }

  SaveManager.setActiveStorageKey(storageKey);

  if (typeof localStorage !== 'undefined' && !hasLocalSave && !slot.isEmpty) {
    const lateralSeeds = createRandomWorldSeeds();
    const tempWellDungeon = new WellDungeonManager(lateralSeeds);
    const starterWell = getWellInMacroCell(0, 0, lateralSeeds.seed_bioma);
    tempWellDungeon.buildDescentStairs(starterWell.id, 0);
    tempWellDungeon.unlockTeleport(starterWell.id, 1);
    tempWellDungeon.recordReachedFloor(starterWell.id, 1);
    const starterLayout = tempWellDungeon.getFloorLayout(starterWell.id, 1);

    const hydratedPlayer = new Player({
      name: slot.characterName || 'Aventureiro',
      appearance: cloneCharacterAppearance(slot.appearance),
      tileX: starterLayout.entryX,
      tileY: starterLayout.entryY,
      depthX: starterLayout.entryX,
      depthY: starterLayout.entryY,
      exactDepth: 1.0,
      activeWellId: starterWell.id,
      dungeonFloor: 1,
      overworldReturnPos: { x: starterWell.spawnExitX, y: starterWell.spawnExitY, z: 0 },
      rimCheckpointPos: { x: starterWell.spawnExitX, y: starterWell.spawnExitY, z: 0 },
      facing: 'right',
    });
    const hydratedSave: GameSaveData = {
      version: CURRENT_SAVE_VERSION,
      format: 'lateral_5_1',
      renderMode:
        localStorage.getItem('renderMode') === '2d' ? '2d' : '2.5d',
      savedAt: new Date().toISOString(),
      world: {
        seeds: lateralSeeds,
        worldTimeSec: 60,
        totalTimeSec: 60,
      },
      player: hydratedPlayer.toSaveData(),
      wellDungeon: tempWellDungeon.serialize(),
      structures: [],
      crops: [],
    };
    localStorage.setItem(storageKey, JSON.stringify(hydratedSave));
  }

  return { ok: true };
}

function updateLocalSlotMeta(
  session: AuthSession,
  slotId: SaveSlotId,
  payload: GameSaveData
): { characterName: string; appearance: CharacterAppearance; summary: SaveSlotSummary } {
  const characterName = (payload.player?.name || 'Aventureiro').slice(0, 32);
  const appearance = cloneCharacterAppearance(payload.player?.appearance);
  const summary = extractSummaryFromSave(payload);

  if (typeof localStorage !== 'undefined') {
    const meta: SaveSlotInfo = {
      slotId,
      isEmpty: false,
      characterName,
      appearance,
      summary,
      updatedAt: payload.savedAt || new Date().toISOString(),
      source: 'local',
    };
    localStorage.setItem(getSlotMetaStorageKey(session.uid, slotId), JSON.stringify(meta));
  }
  return { characterName, appearance, summary };
}

export async function syncSlotAfterSave(
  session: AuthSession,
  slotId: SaveSlotId,
  payload: GameSaveData
): Promise<void> {
  // Sempre atualiza meta e ranking cache local instantaneamente sem martelar Firestore a cada item coletado
  updateLocalSlotMeta(session, slotId, payload);
}

export async function syncFullSessionToCloud(
  session: AuthSession,
  slotId: SaveSlotId,
  payload?: GameSaveData | null
): Promise<CloudSyncResult> {
  const nowIso = new Date().toISOString();
  let resolvedPayload = payload ?? null;

  if (!resolvedPayload && typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(getSlotStorageKey(session.uid, slotId));
    if (raw) {
      try {
        resolvedPayload = JSON.parse(raw) as GameSaveData;
      } catch {
        resolvedPayload = null;
      }
    }
  }

  if (!resolvedPayload || !resolvedPayload.player) {
    return { synced: false, offlineSkipped: true, syncedAtIso: nowIso };
  }

  const { characterName, appearance, summary } = updateLocalSlotMeta(session, slotId, resolvedPayload);

  // Sempre atualiza o cache local de ranking
  await publishLeaderboardEntry(session, slotId, resolvedPayload);

  if (
    session.mode !== 'firebase' ||
    !isFirebaseConfigured ||
    !db ||
    (typeof navigator !== 'undefined' && !navigator.onLine)
  ) {
    return { synced: false, offlineSkipped: true, syncedAtIso: nowIso };
  }

  try {
    await writeSlotMetadataToCloud(session, slotId, characterName, appearance, summary);
    const okPayload = await writeFullCloudSavePayload(session, slotId, resolvedPayload);
    if (resolvedPayload.achievements?.unlockedIds?.length) {
      await syncAchievementsToCloud(
        session,
        resolvedPayload.achievements.unlockedIds,
        resolvedPayload.achievements.unlockedAt
      );
    }
    return {
      synced: okPayload,
      offlineSkipped: false,
      syncedAtIso: nowIso,
    };
  } catch (err: any) {
    return {
      synced: false,
      offlineSkipped: false,
      syncedAtIso: nowIso,
      error: err?.message || 'Sync error',
    };
  }
}

export async function deleteSaveSlot(session: AuthSession, slotId: SaveSlotId): Promise<void> {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(getSlotStorageKey(session.uid, slotId));
    localStorage.removeItem(getSlotMetaStorageKey(session.uid, slotId));
  }

  if (
    session.mode === 'firebase' &&
    isFirebaseConfigured &&
    db &&
    (typeof navigator === 'undefined' || navigator.onLine)
  ) {
    const path = `users/${session.uid}/saveSlots/${slotId}`;
    try {
      await deleteDoc(doc(db, 'users', session.uid, 'saveSlots', slotId, 'cloudData', 'latest')).catch(() => {});
      await deleteDoc(doc(db, 'users', session.uid, 'saveSlots', slotId));
    } catch (err: any) {
      if (err?.message?.includes('Missing or insufficient permissions')) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      console.warn('[SaveSlots] Aviso ao excluir slot na nuvem:', err);
    }
  }
}
