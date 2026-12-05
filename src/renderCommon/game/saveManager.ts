/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * saveManager.ts - Persistência LocalStorage e JSON Export/Import.
 * Patch 2.0 (Etapa 1.6): Novo formato v6 com worldPos 2.5D e renderMode.
 */

import type { Player, Direction, PlayerEquipment } from './player';
import type { WorldManager } from './world';
import type { WorldSeeds } from './data/worldConfig';
import type { InventoryItem } from './data/itemData';
import type { SurvivalState } from './survival';
import type { ProgressionSaveData } from './progression';
import type { PlacedStructure } from './building';
import type { CropState } from './farming';
import type { QuestState } from './quests';
import type { WalletState } from './data/economy';
import type { RenderMode } from '../renderConfig';
import type { CharacterAppearance } from './characterAppearance';
import type { AchievementSaveData } from './achievements';

export const CURRENT_SAVE_VERSION = 8;
export const DEFAULT_STORAGE_KEY = 'tibia_survival_rpg_save_v8_vertical';
const STORAGE_KEY = DEFAULT_STORAGE_KEY;
const LEGACY_BACKUP_KEY = 'tibia_survival_rpg_save_legacy_backup';
const OLD_STORAGE_KEYS = [
  'tibia_survival_rpg_save_v1',
  'tibia_survival_rpg_save_v2',
  'tibia_survival_rpg_save_v3',
  'tibia_survival_rpg_save_v4',
  'tibia_survival_rpg_save_v5',
  'tibia_survival_rpg_save_v6_25d',
  'tibia_survival_rpg_save_v7_poco',
];

export interface WorldPosSaveData {
  x: number;
  y: number;
  z: number;
  elevation: number;
  buildingFloor: number;
}

export interface PlayerSaveData {
  name?: string;
  appearance?: CharacterAppearance;
  playtimeSec?: number;
  deathCount?: number;
  tileX: number;
  tileY: number;
  depthX?: number;
  depthY?: number;
  exactDepth?: number;
  depthMeters?: number;
  z?: number;
  buildingFloor?: number;
  activeBuildingId?: string | null;
  activeWellId?: string | null;
  dungeonFloor?: number;
  overworldReturnPos?: { x: number; y: number; z: number } | null;
  worldPos?: WorldPosSaveData;
  facing: Direction;
  survival: SurvivalState;
  progression: ProgressionSaveData;
  inventory: (InventoryItem | null)[];
  equipment: PlayerEquipment;
  activeHotbarIndex: number;
  wallet?: WalletState;
  bankBalanceCopper?: number;
  rimCheckpointPos?: { x: number; y: number; z: number } | null;
  abyssUpgrades?: {
    oxygenTankTier: number;
    ropeTier: number;
    gripTier: number;
    grappleTier: number;
  };
  tempRunUpgrades?: {
    bonusAttack: number;
    bonusDefense: number;
    bonusMaxHp: number;
    bonusSpeed: number;
    labels: string[];
  };
}

export interface GameSaveData {
  version: number;
  format?: 'lateral_5_1';
  renderMode?: RenderMode;
  savedAt: string;
  world: {
    seeds: WorldSeeds;
    worldTimeSec: number;
    totalTimeSec?: number;
  };
  player: PlayerSaveData;
  structures: PlacedStructure[];
  crops: CropState[];
  quests?: QuestState[];
  merchants?: any[];
  factions?: any[];
  settlements?: any[];
  caravan?: any;
  map?: any;
  skills?: any;
  skillTree?: any;
  housing?: any;
  worldEvents?: any;
  tutorial?: any;
  weather?: any;
  ecosystem?: any;
  wellDungeon?: any;
  lootSlimes?: any[];
  groundLoots?: any[];
  mercenaries?: any[];
  achievements?: AchievementSaveData;
}

export class SaveManager {
  private static activeStorageKey: string = STORAGE_KEY;
  public static onAfterSave?: (payload: GameSaveData, storageKey: string) => void;

  public static setActiveStorageKey(key?: string) {
    SaveManager.activeStorageKey = key && key.trim() ? key : STORAGE_KEY;
  }

  public static getActiveStorageKey(): string {
    return SaveManager.activeStorageKey;
  }

  public static hasOutdatedSave(): boolean {
    if (typeof localStorage === 'undefined') return false;
    for (const key of OLD_STORAGE_KEYS) {
      if (localStorage.getItem(key) !== null) return true;
    }
    const cur = localStorage.getItem(STORAGE_KEY);
    if (cur) {
      try {
        const parsed = JSON.parse(cur);
        if (!parsed || parsed.version !== CURRENT_SAVE_VERSION) return true;
      } catch {
        return true;
      }
    }
    return false;
  }

  public static hasLegacyBackup(): boolean {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(LEGACY_BACKUP_KEY) !== null;
  }

  public static archiveOutdatedSaveAsLegacy(): boolean {
    if (typeof localStorage === 'undefined') return false;
    for (let i = OLD_STORAGE_KEYS.length - 1; i >= 0; i--) {
      const raw = localStorage.getItem(OLD_STORAGE_KEYS[i]);
      if (raw) {
        localStorage.setItem(LEGACY_BACKUP_KEY, raw);
        return true;
      }
    }
    return false;
  }

  public static exportLegacySaveJSON(): boolean {
    if (typeof localStorage === 'undefined') return false;
    const raw =
      localStorage.getItem(LEGACY_BACKUP_KEY) ||
      localStorage.getItem('tibia_survival_rpg_save_v6_25d');
    if (!raw) return false;
    const blob = new Blob([raw], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rpg-survival-legacy-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    return true;
  }

  public static clearOutdatedSave(saveAsLegacy: boolean = false) {
    if (typeof localStorage === 'undefined') return;
    if (saveAsLegacy) {
      SaveManager.archiveOutdatedSaveAsLegacy();
    } else {
      localStorage.removeItem(LEGACY_BACKUP_KEY);
    }
    for (const key of OLD_STORAGE_KEYS) {
      localStorage.removeItem(key);
    }
    const keysToDelete: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (
        k &&
        (k.startsWith('tibia_survival_slot_v7_') ||
          k.startsWith('tibia_survival_slot_v6_') ||
          k.startsWith('tibia_survival_rpg_save_v1') ||
          k.startsWith('tibia_survival_rpg_save_v2') ||
          k.startsWith('tibia_survival_rpg_save_v3') ||
          k.startsWith('tibia_survival_rpg_save_v4') ||
          k.startsWith('tibia_survival_rpg_save_v5') ||
          k.startsWith('tibia_survival_rpg_save_v6') ||
          k.startsWith('tibia_survival_rpg_save_v7'))
      ) {
        keysToDelete.push(k);
      }
    }
    for (const k of keysToDelete) {
      localStorage.removeItem(k);
    }
    const cur = localStorage.getItem(STORAGE_KEY);
    if (cur) {
      try {
        const parsed = JSON.parse(cur);
        if (!parsed || parsed.version !== CURRENT_SAVE_VERSION) {
          localStorage.removeItem(STORAGE_KEY);
        }
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
  }

  /**
   * Patch 5.1 Etapa E.4: Apaga automaticamente saves antigos do formato Top-Down (v1–v7)
   * e libera início imediato no novo formato lateral.
   */
  public static purgeOldTopDownSaves(): boolean {
    if (typeof localStorage === 'undefined') return false;
    let foundOld = SaveManager.hasOutdatedSave() || SaveManager.hasLegacyBackup();
    if (!foundOld) {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith('tibia_survival_slot_v7_') || k.startsWith('tibia_survival_slot_v6_'))) {
          foundOld = true;
          break;
        }
      }
    }
    if (!foundOld) return false;
    SaveManager.clearOutdatedSave(false);
    return true;
  }

  public static buildSaveData(
    player: Player,
    world: WorldManager,
    worldTimeSec: number,
    structures: PlacedStructure[],
    crops: CropState[],
    quests?: QuestState[],
    totalTimeSec?: number,
    merchants?: any[],
    factions?: any[],
    settlements?: any[],
    caravan?: any,
    map?: any,
    skills?: any,
    housing?: any,
    worldEvents?: any,
    tutorial?: any,
    weather?: any,
    ecosystem?: any,
    renderMode?: RenderMode,
    wellDungeon?: any,
    lootSlimes?: any[],
    groundLoots?: any[],
    skillTree?: any,
    achievements?: AchievementSaveData,
    mercenaries?: any[]
  ): GameSaveData {
    const storedMode =
      renderMode ||
      (typeof localStorage !== 'undefined' && localStorage.getItem('renderMode') === '2.5d' ? '2.5d' : '2d');

    return {
      version: CURRENT_SAVE_VERSION,
      format: 'lateral_5_1',
      renderMode: storedMode,
      savedAt: new Date().toISOString(),
      world: {
        seeds: { ...world.seeds },
        worldTimeSec,
        totalTimeSec: totalTimeSec ?? worldTimeSec,
      },
      player: player.toSaveData(),
      structures,
      crops,
      quests,
      merchants,
      factions,
      settlements,
      caravan,
      map,
      skills,
      skillTree,
      housing,
      worldEvents,
      tutorial,
      weather,
      ecosystem,
      wellDungeon,
      lootSlimes,
      groundLoots,
      mercenaries,
      achievements,
    };
  }

  public static save(
    player: Player,
    world: WorldManager,
    worldTimeSec: number,
    structures: PlacedStructure[],
    crops: CropState[],
    quests?: QuestState[],
    totalTimeSec?: number,
    merchants?: any[],
    factions?: any[],
    settlements?: any[],
    caravan?: any,
    map?: any,
    skills?: any,
    housing?: any,
    worldEvents?: any,
    tutorial?: any,
    weather?: any,
    ecosystem?: any,
    renderMode?: RenderMode,
    wellDungeon?: any,
    lootSlimes?: any[],
    groundLoots?: any[],
    skillTree?: any,
    achievements?: AchievementSaveData,
    mercenaries?: any[]
  ): boolean {
    if (typeof localStorage === 'undefined') return false;
    try {
      const payload = SaveManager.buildSaveData(
        player,
        world,
        worldTimeSec,
        structures,
        crops,
        quests,
        totalTimeSec,
        merchants,
        factions,
        settlements,
        caravan,
        map,
        skills,
        housing,
        worldEvents,
        tutorial,
        weather,
        ecosystem,
        renderMode,
        wellDungeon,
        lootSlimes,
        groundLoots,
        skillTree,
        achievements,
        mercenaries
      );
      localStorage.setItem(SaveManager.activeStorageKey, JSON.stringify(payload));
      SaveManager.onAfterSave?.(payload, SaveManager.activeStorageKey);
      return true;
    } catch {
      return false;
    }
  }

  public static load(): GameSaveData | null {
    if (typeof localStorage === 'undefined') return null;
    try {
      SaveManager.purgeOldTopDownSaves();
      const raw = localStorage.getItem(SaveManager.activeStorageKey);
      if (!raw) return null;
      const data = JSON.parse(raw) as GameSaveData;
      if (!data || data.version !== CURRENT_SAVE_VERSION) {
        localStorage.removeItem(SaveManager.activeStorageKey);
        return null;
      }
      return data;
    } catch {
      return null;
    }
  }

  public static clear() {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(SaveManager.activeStorageKey);
    SaveManager.clearOutdatedSave(false);
  }

  public static exportJSON(
    saveOrPlayer: GameSaveData | Player,
    world?: WorldManager,
    worldTimeSec?: number,
    structures?: PlacedStructure[],
    crops?: CropState[],
    quests?: QuestState[]
  ) {
    const data: GameSaveData =
      'version' in saveOrPlayer && 'player' in saveOrPlayer && 'world' in saveOrPlayer
        ? saveOrPlayer
        : SaveManager.buildSaveData(
            saveOrPlayer as Player,
            world!,
            worldTimeSec ?? 0,
            structures ?? [],
            crops ?? [],
            quests
          );
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tibia-survival-v8-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  public static importJSON(jsonText: string): GameSaveData | null {
    try {
      const parsed = JSON.parse(jsonText) as GameSaveData;
      if (!parsed || !parsed.player || !parsed.world) return null;
      if (parsed.version !== CURRENT_SAVE_VERSION) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }
}
