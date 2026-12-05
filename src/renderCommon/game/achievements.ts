/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * achievements.ts - Sistema de Conquistas (Etapa D.2).
 * Rastreia marcos de O Poço, Slimes de Loot, Bosses, Sobrevivência, Nível e Riqueza.
 */

import type { MobInstance } from './mobs';

export type AchievementId =
  | 'first_step_well'
  | 'floor_10'
  | 'floor_50'
  | 'floor_100'
  | 'first_slime'
  | 'slime_hunter_5'
  | 'first_boss'
  | 'boss_slayer_5'
  | 'survivor_7_days'
  | 'survivor_30_days'
  | 'level_10'
  | 'wealthy_merchant';

export const VALID_ACHIEVEMENT_IDS: AchievementId[] = [
  'first_step_well',
  'floor_10',
  'floor_50',
  'floor_100',
  'first_slime',
  'slime_hunter_5',
  'first_boss',
  'boss_slayer_5',
  'survivor_7_days',
  'survivor_30_days',
  'level_10',
  'wealthy_merchant',
];

export interface AchievementDef {
  id: AchievementId;
  titleKey: string;
  descKey: string;
  icon: string;
  category: 'well' | 'combat' | 'survival' | 'wealth';
  target: number;
  points: number;
}

export const ACHIEVEMENT_CATALOG: AchievementDef[] = [
  {
    id: 'first_step_well',
    titleKey: 'achievements.items.first_step_well.title',
    descKey: 'achievements.items.first_step_well.desc',
    icon: '🕳️',
    category: 'well',
    target: 1,
    points: 50,
  },
  {
    id: 'floor_10',
    titleKey: 'achievements.items.floor_10.title',
    descKey: 'achievements.items.floor_10.desc',
    icon: '🗝️',
    category: 'well',
    target: 10,
    points: 150,
  },
  {
    id: 'floor_50',
    titleKey: 'achievements.items.floor_50.title',
    descKey: 'achievements.items.floor_50.desc',
    icon: '🔱',
    category: 'well',
    target: 50,
    points: 400,
  },
  {
    id: 'floor_100',
    titleKey: 'achievements.items.floor_100.title',
    descKey: 'achievements.items.floor_100.desc',
    icon: '👑',
    category: 'well',
    target: 100,
    points: 1000,
  },
  {
    id: 'first_slime',
    titleKey: 'achievements.items.first_slime.title',
    descKey: 'achievements.items.first_slime.desc',
    icon: '🟢',
    category: 'combat',
    target: 1,
    points: 75,
  },
  {
    id: 'slime_hunter_5',
    titleKey: 'achievements.items.slime_hunter_5.title',
    descKey: 'achievements.items.slime_hunter_5.desc',
    icon: '🧪',
    category: 'combat',
    target: 5,
    points: 250,
  },
  {
    id: 'first_boss',
    titleKey: 'achievements.items.first_boss.title',
    descKey: 'achievements.items.first_boss.desc',
    icon: '⚔️',
    category: 'combat',
    target: 1,
    points: 200,
  },
  {
    id: 'boss_slayer_5',
    titleKey: 'achievements.items.boss_slayer_5.title',
    descKey: 'achievements.items.boss_slayer_5.desc',
    icon: '💀',
    category: 'combat',
    target: 5,
    points: 600,
  },
  {
    id: 'survivor_7_days',
    titleKey: 'achievements.items.survivor_7_days.title',
    descKey: 'achievements.items.survivor_7_days.desc',
    icon: '🔥',
    category: 'survival',
    target: 7,
    points: 120,
  },
  {
    id: 'survivor_30_days',
    titleKey: 'achievements.items.survivor_30_days.title',
    descKey: 'achievements.items.survivor_30_days.desc',
    icon: '🛡️',
    category: 'survival',
    target: 30,
    points: 450,
  },
  {
    id: 'level_10',
    titleKey: 'achievements.items.level_10.title',
    descKey: 'achievements.items.level_10.desc',
    icon: '⭐',
    category: 'survival',
    target: 10,
    points: 200,
  },
  {
    id: 'wealthy_merchant',
    titleKey: 'achievements.items.wealthy_merchant.title',
    descKey: 'achievements.items.wealthy_merchant.desc',
    icon: '🪙',
    category: 'wealth',
    target: 10000,
    points: 300,
  },
];

export interface AchievementStats {
  maxWellFloor: number;
  lootSlimesKilled: number;
  bossesKilled: number;
  mobsKilled: number;
  questsCompleted: number;
}

export interface AchievementSaveData {
  unlockedIds: AchievementId[];
  unlockedAt: Record<string, string>;
  stats: AchievementStats;
}

export interface AchievementMetricsSnapshot {
  level: number;
  daysSurvived: number;
  dungeonFloor: number;
  moneyCopper: number;
}

export interface AchievementEntrySnapshot {
  def: AchievementDef;
  unlocked: boolean;
  unlockedAt: string | null;
  currentValue: number;
}

export interface AchievementSnapshot {
  unlockedIds: AchievementId[];
  unlockedCount: number;
  totalCount: number;
  stats: AchievementStats;
  entries: AchievementEntrySnapshot[];
}

export class AchievementManager {
  public unlockedIds: Set<AchievementId> = new Set();
  public unlockedAt: Record<string, string> = {};
  public stats: AchievementStats = {
    maxWellFloor: 0,
    lootSlimesKilled: 0,
    bossesKilled: 0,
    mobsKilled: 0,
    questsCompleted: 0,
  };

  public recordWellFloor(floor: number): void {
    if (floor > this.stats.maxWellFloor) {
      this.stats.maxWellFloor = Math.min(100, Math.max(0, Math.floor(floor)));
    }
  }

  public recordMobKilled(mob: MobInstance): void {
    this.stats.mobsKilled += 1;
    if (mob.isLootSlime || mob.mobId === 'loot_slime') {
      this.stats.lootSlimesKilled += 1;
    }
  }

  public recordBossKilled(): void {
    this.stats.bossesKilled += 1;
  }

  public recordQuestCompleted(): void {
    this.stats.questsCompleted += 1;
  }

  public getProgressForAchievement(
    id: AchievementId,
    metrics: AchievementMetricsSnapshot
  ): number {
    const bestFloor = Math.max(this.stats.maxWellFloor, metrics.dungeonFloor);
    switch (id) {
      case 'first_step_well':
      case 'floor_10':
      case 'floor_50':
      case 'floor_100':
        return bestFloor;
      case 'first_slime':
      case 'slime_hunter_5':
        return this.stats.lootSlimesKilled;
      case 'first_boss':
      case 'boss_slayer_5':
        return this.stats.bossesKilled;
      case 'survivor_7_days':
      case 'survivor_30_days':
        return metrics.daysSurvived;
      case 'level_10':
        return metrics.level;
      case 'wealthy_merchant':
        return metrics.moneyCopper;
      default:
        return 0;
    }
  }

  public evaluate(metrics: AchievementMetricsSnapshot): AchievementDef[] {
    if (metrics.dungeonFloor > this.stats.maxWellFloor) {
      this.stats.maxWellFloor = Math.min(100, metrics.dungeonFloor);
    }

    const newlyUnlocked: AchievementDef[] = [];
    const nowIso = new Date().toISOString();

    for (const def of ACHIEVEMENT_CATALOG) {
      if (this.unlockedIds.has(def.id)) continue;
      const val = this.getProgressForAchievement(def.id, metrics);
      if (val >= def.target) {
        this.unlockedIds.add(def.id);
        this.unlockedAt[def.id] = nowIso;
        newlyUnlocked.push(def);
      }
    }

    return newlyUnlocked;
  }

  public toSnapshot(metrics: AchievementMetricsSnapshot): AchievementSnapshot {
    return {
      unlockedIds: Array.from(this.unlockedIds),
      unlockedCount: this.unlockedIds.size,
      totalCount: ACHIEVEMENT_CATALOG.length,
      stats: { ...this.stats },
      entries: ACHIEVEMENT_CATALOG.map((def) => ({
        def,
        unlocked: this.unlockedIds.has(def.id),
        unlockedAt: this.unlockedAt[def.id] || null,
        currentValue: Math.min(def.target, this.getProgressForAchievement(def.id, metrics)),
      })),
    };
  }

  public serialize(): AchievementSaveData {
    return {
      unlockedIds: Array.from(this.unlockedIds),
      unlockedAt: { ...this.unlockedAt },
      stats: { ...this.stats },
    };
  }

  public deserialize(data?: Partial<AchievementSaveData> | null): void {
    this.unlockedIds.clear();
    this.unlockedAt = {};
    this.stats = {
      maxWellFloor: 0,
      lootSlimesKilled: 0,
      bossesKilled: 0,
      mobsKilled: 0,
      questsCompleted: 0,
    };
    if (!data) return;

    if (Array.isArray(data.unlockedIds)) {
      for (const id of data.unlockedIds) {
        if (VALID_ACHIEVEMENT_IDS.includes(id as AchievementId)) {
          this.unlockedIds.add(id as AchievementId);
        }
      }
    }
    if (data.unlockedAt && typeof data.unlockedAt === 'object') {
      for (const [k, v] of Object.entries(data.unlockedAt)) {
        if (VALID_ACHIEVEMENT_IDS.includes(k as AchievementId) && typeof v === 'string') {
          this.unlockedAt[k] = v;
        }
      }
    }
    if (data.stats && typeof data.stats === 'object') {
      this.stats = {
        maxWellFloor: Math.max(0, Math.min(100, Math.floor(Number(data.stats.maxWellFloor) || 0))),
        lootSlimesKilled: Math.max(0, Math.floor(Number(data.stats.lootSlimesKilled) || 0)),
        bossesKilled: Math.max(0, Math.floor(Number(data.stats.bossesKilled) || 0)),
        mobsKilled: Math.max(0, Math.floor(Number(data.stats.mobsKilled) || 0)),
        questsCompleted: Math.max(0, Math.floor(Number(data.stats.questsCompleted) || 0)),
      };
    }
  }
}
