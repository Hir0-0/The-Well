/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * progression.ts - Sistema de 8 Atributos base, 5 Perícias de Combate e 7 Profissões de Ofício.
 */

import { ProfessionType } from './data/recipeData';
import {
  DraftPassiveBonuses,
  createDefaultDraftPassiveBonuses,
} from './levelUpDraft';

export interface ProgressionStats {
  strength: number;
  dexterity: number;
  intelligence: number;
  vitality: number;
  luck: number;
  survival: number;
  crafting: number;
  arts: number;
}

export interface CombatSkillState {
  id: string;
  name: string;
  level: number;
  xp: number;
  progress: number; // 0..100
}

export interface ProfessionSkillState {
  id: ProfessionType;
  name: string;
  level: number;
  xp: number;
  progress: number; // 0..100
}

export interface ProgressionSaveData {
  stats: ProgressionStats;
  statPointsAvailable: number;
  skillPointsAvailable: number;
  combatSkills: Record<string, CombatSkillState>;
  professions: Record<string, ProfessionSkillState>;
  draftBonuses?: DraftPassiveBonuses;
}

const DEFAULT_COMBAT_SKILLS: Record<string, CombatSkillState> = {
  sword: { id: 'sword', name: 'Espadas', level: 10, xp: 0, progress: 0 },
  axe: { id: 'axe', name: 'Machados', level: 10, xp: 0, progress: 0 },
  distance: { id: 'distance', name: 'Distância', level: 10, xp: 0, progress: 0 },
  shielding: { id: 'shielding', name: 'Escudo', level: 10, xp: 0, progress: 0 },
  magic: { id: 'magic', name: 'Magia', level: 10, xp: 0, progress: 0 },
};

const DEFAULT_PROFESSIONS: Record<string, ProfessionSkillState> = {
  carpentry: { id: 'carpentry', name: 'Carpintaria', level: 1, xp: 0, progress: 0 },
  blacksmithing: { id: 'blacksmithing', name: 'Ferraria', level: 1, xp: 0, progress: 0 },
  alchemy: { id: 'alchemy', name: 'Alquimia', level: 1, xp: 0, progress: 0 },
  cooking: { id: 'cooking', name: 'Culinária', level: 1, xp: 0, progress: 0 },
  brewing: { id: 'brewing', name: 'Fermentação', level: 1, xp: 0, progress: 0 },
  witchcraft: { id: 'witchcraft', name: 'Bruxaria', level: 1, xp: 0, progress: 0 },
  construction: { id: 'construction', name: 'Construção', level: 1, xp: 0, progress: 0 },
};

export class ProgressionManager {
  public stats: ProgressionStats;
  public statPointsAvailable: number;
  public skillPointsAvailable: number;
  public combatSkills: Record<string, CombatSkillState>;
  public professions: Record<string, ProfessionSkillState>;
  public draftBonuses: DraftPassiveBonuses;

  constructor(saved?: Partial<ProgressionSaveData>) {
    this.stats = {
      strength: saved?.stats?.strength ?? 10,
      dexterity: saved?.stats?.dexterity ?? 10,
      intelligence: saved?.stats?.intelligence ?? 10,
      vitality: saved?.stats?.vitality ?? 10,
      luck: saved?.stats?.luck ?? 10,
      survival: saved?.stats?.survival ?? 10,
      crafting: saved?.stats?.crafting ?? 10,
      arts: saved?.stats?.arts ?? 10,
    };
    this.statPointsAvailable = saved?.statPointsAvailable ?? 3;
    this.skillPointsAvailable = saved?.skillPointsAvailable ?? 2;

    this.combatSkills = {};
    for (const [k, def] of Object.entries(DEFAULT_COMBAT_SKILLS)) {
      const s = saved?.combatSkills?.[k];
      this.combatSkills[k] = s ? { ...def, ...s } : { ...def };
    }

    this.professions = {};
    for (const [k, def] of Object.entries(DEFAULT_PROFESSIONS)) {
      const p = saved?.professions?.[k];
      this.professions[k] = p ? { ...def, ...p } : { ...def };
    }

    const defDraft = createDefaultDraftPassiveBonuses();
    const sDraft = saved?.draftBonuses;
    this.draftBonuses = sDraft
      ? {
          elementalReactionMult: Number.isFinite(sDraft.elementalReactionMult)
            ? Math.max(1.0, Math.min(4.0, sDraft.elementalReactionMult))
            : defDraft.elementalReactionMult,
          critChanceBonus: Number.isFinite(sDraft.critChanceBonus)
            ? Math.max(0, Math.min(0.65, sDraft.critChanceBonus))
            : 0,
          flatAttackBonus: Number.isFinite(sDraft.flatAttackBonus) ? Math.max(0, sDraft.flatAttackBonus) : 0,
          flatDefenseBonus: Number.isFinite(sDraft.flatDefenseBonus) ? Math.max(0, sDraft.flatDefenseBonus) : 0,
          lifestealPct: Number.isFinite(sDraft.lifestealPct) ? Math.max(0, Math.min(0.35, sDraft.lifestealPct)) : 0,
          moveSpeedBonus: Number.isFinite(sDraft.moveSpeedBonus) ? Math.max(0, Math.min(0.6, sDraft.moveSpeedBonus)) : 0,
          oxygenMaxBonus: Number.isFinite(sDraft.oxygenMaxBonus) ? Math.max(0, sDraft.oxygenMaxBonus) : 0,
          pickedCardIds: Array.isArray(sDraft.pickedCardIds)
            ? sDraft.pickedCardIds.filter((id) => typeof id === 'string').slice(-60)
            : [],
        }
      : defDraft;
  }

  public onLevelUp() {
    this.statPointsAvailable += 5;
    this.skillPointsAvailable += 3;
  }

  public investStatPoint(stat: keyof ProgressionStats): boolean {
    if (this.statPointsAvailable <= 0) return false;
    if (!(stat in this.stats)) return false;
    this.stats[stat] += 1;
    this.statPointsAvailable -= 1;
    return true;
  }

  public addCombatSkillUse(skillKey: string, xpGain: number = 12): boolean {
    const skill = this.combatSkills[skillKey];
    if (!skill || !Number.isFinite(xpGain) || xpGain <= 0) return false;
    const needed = Math.max(40, skill.level * 12);
    skill.xp += Math.min(100000, xpGain);
    let leveled = false;
    let loopGuard = 0;
    while (skill.xp >= needed && loopGuard < 200) {
      loopGuard++;
      skill.xp -= needed;
      skill.level += 1;
      leveled = true;
    }
    skill.progress = Math.min(99, Math.round((skill.xp / needed) * 100));
    return leveled;
  }

  public addProfessionXp(prof: ProfessionType, xpGain: number): boolean {
    const p = this.professions[prof];
    if (!p || !Number.isFinite(xpGain) || xpGain <= 0) return false;
    const needed = Math.max(50, p.level * 45);
    p.xp += Math.min(100000, xpGain);
    let leveled = false;
    let loopGuard = 0;
    while (p.xp >= needed && loopGuard < 200) {
      loopGuard++;
      p.xp -= needed;
      p.level += 1;
      leveled = true;
    }
    p.progress = Math.min(99, Math.round((p.xp / needed) * 100));
    return leveled;
  }

  public getCraftingSuccessBonus(): number {
    return Math.min(0.35, (this.stats.crafting - 10) * 0.015 + (this.stats.luck - 10) * 0.005);
  }

  public getMaxCarryWeight(): number {
    return 45 + (this.stats.strength - 10) * 3.5 + (this.stats.vitality - 10) * 1.5;
  }

  public toSaveData(): ProgressionSaveData {
    const combatCopy: Record<string, CombatSkillState> = {};
    for (const [k, v] of Object.entries(this.combatSkills)) combatCopy[k] = { ...v };
    const profCopy: Record<string, ProfessionSkillState> = {};
    for (const [k, v] of Object.entries(this.professions)) profCopy[k] = { ...v };
    return {
      stats: { ...this.stats },
      statPointsAvailable: this.statPointsAvailable,
      skillPointsAvailable: this.skillPointsAvailable,
      combatSkills: combatCopy,
      professions: profCopy,
      draftBonuses: {
        ...this.draftBonuses,
        pickedCardIds: [...this.draftBonuses.pickedCardIds],
      },
    };
  }
}
