/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * skills.ts - Habilidades Ativas (1..6) e Manuais de Aprendizado.
 */

import { Player } from './player';
import { ITEMS } from './data/itemData';
import { SoundManager } from './audio';
import type { GameEngine } from './engine';
import type { SkillTreeBonuses } from './skillTree8x8';
import type { ElementType } from './elements';

export interface ActiveSkillDefinition {
  id: string;
  keyNumber: number;
  name: string;
  description: string;
  icon: string;
  costText: string;
  staminaCost?: number;
  mpCost?: number;
  cooldownSec: number;
  unlockedByDefault: boolean;
  manualItemId?: string;
  element?: ElementType;
}

export interface ActiveSkillSnapshot {
  id: string;
  slotIndex: number; // 0..5
  keyNumber: number; // 1..6
  name: string;
  description: string;
  icon: string;
  costText: string;
  remainingCd: number;
  isUnlocked: boolean;
  isEquipped: boolean;
}

export interface BossSkillLoadoutItem {
  id: string;
  name: string;
  description: string;
  icon: string;
  costText: string;
  cooldownSec: number;
  isUnlocked: boolean;
  equippedSlot: number | null; // 0..5 ou null
}

// C.4: Skills ativas antigas removidas do kit inicial — agora caem exclusivamente de Bosses (1 skill por boss) e podem ser equipadas nos slots 1..6
export const ACTIVE_SKILLS: ActiveSkillDefinition[] = [
  {
    id: 'power_strike',
    keyNumber: 1,
    name: 'Golpe Devastador',
    description: 'Ataque corpo-a-corpo pesado de Terra (dispara Cristalização ou Estilhaço 2.0x em congelados).',
    icon: '⚔️',
    costText: '15 ST',
    staminaCost: 15,
    cooldownSec: 5,
    unlockedByDefault: false,
    manualItemId: 'skill_manual_power_strike',
    element: 'earth',
  },
  {
    id: 'shield_wall',
    keyNumber: 2,
    name: 'Muralha de Escudo',
    description: 'Postura defensiva por 6 segundos que reduz dano sofrido em 65%. (Drop de Boss)',
    icon: '🛡️',
    costText: '8 MP',
    mpCost: 8,
    cooldownSec: 14,
    unlockedByDefault: false,
    manualItemId: 'skill_manual_shield_wall',
  },
  {
    id: 'quick_snipe',
    keyNumber: 3,
    name: 'Disparo Rápido',
    description: 'Ataque à distância preciso (até 7 tiles) em qualquer alvo visível. (Drop de Boss)',
    icon: '🏹',
    costText: '12 ST',
    staminaCost: 12,
    cooldownSec: 4,
    unlockedByDefault: false,
    manualItemId: 'skill_manual_quick_snipe',
  },
  {
    id: 'first_aid',
    keyNumber: 4,
    name: 'Primeiros Socorros',
    description: 'Recupera vida instantaneamente usando concentração e ervas. (Drop de Boss)',
    icon: '💚',
    costText: '10 MP',
    mpCost: 10,
    cooldownSec: 10,
    unlockedByDefault: false,
    manualItemId: 'skill_manual_first_aid',
  },
  {
    id: 'fireball',
    keyNumber: 5,
    name: 'Bola de Fogo',
    description: 'Projétil de Fogo em área (Queimadura, Vaporização, Derretimento, Sobrecarga, Combustão Tóxica).',
    icon: '🔥',
    costText: '15 MP',
    mpCost: 15,
    cooldownSec: 6,
    unlockedByDefault: false,
    manualItemId: 'skill_manual_fireball',
    element: 'fire',
  },
  {
    id: 'ice_shard',
    keyNumber: 6,
    name: 'Estilhaço Glacial',
    description: 'Lança de Gelo até 7 tiles (desacelera e dispara Congelamento, Derretimento ou Supercondutor).',
    icon: '❄️',
    costText: '12 MP',
    mpCost: 12,
    cooldownSec: 5,
    unlockedByDefault: false,
    manualItemId: 'skill_manual_ice_shard',
    element: 'ice',
  },
  {
    id: 'poison_dart',
    keyNumber: 7,
    name: 'Dardo Peçonhento',
    description: 'Disparo tóxico de Veneno (acumula até 5x; reage com Fogo em Combustão Tóxica e Água em Contágio).',
    icon: '☠️',
    costText: '10 ST',
    staminaCost: 10,
    cooldownSec: 4,
    unlockedByDefault: false,
    manualItemId: 'skill_manual_poison_dart',
    element: 'poison',
  },
  {
    id: 'lightning_storm',
    keyNumber: 8,
    name: 'Relâmpago Tempestuoso',
    description: 'Conjuração de Raio até 7 tiles (Eletrificado em 3 mobs, Sobrecarga ou Supercondutor).',
    icon: '⚡',
    costText: '16 MP',
    mpCost: 16,
    cooldownSec: 6,
    unlockedByDefault: false,
    manualItemId: 'skill_manual_lightning',
    element: 'lightning',
  },
  {
    id: 'gale_wave',
    keyNumber: 9,
    name: 'Vendaval Renovador',
    description: 'Recupera +35 Estamina e libera rajada de Ar em 3 tiles (dispara Redemoinho espalhando elementos).',
    icon: '🌪️',
    costText: '10 MP',
    mpCost: 10,
    cooldownSec: 8,
    unlockedByDefault: false,
    manualItemId: 'skill_manual_second_wind',
    element: 'air',
  },
  {
    id: 'tidal_pulse',
    keyNumber: 10,
    name: 'Pulso Abissal',
    description: 'Onda de Água até 6 tiles que aplica aura Molhado para combos de Congelamento, Raio e Fogo.',
    icon: '💧',
    costText: '12 MP',
    mpCost: 12,
    cooldownSec: 5,
    unlockedByDefault: false,
    manualItemId: 'skill_manual_arcane_spark',
    element: 'water',
  },
];

const EXTRA_MANUAL_EFFECTS: Record<string, { unlockSkillId: string; name: string }> = {};

export interface SerializedSkillState {
  unlockedIds: string[];
  equippedSlots: (string | null)[];
}

export class SkillManager {
  public unlockedIds: Set<string> = new Set();
  public equippedSlots: (string | null)[] = new Array(6).fill(null);
  private cooldownUntil: Map<string, number> = new Map();
  private shieldWallUntilSec: number = -999;

  constructor() {
    // Patch 3.0 C.4: Começa com 0 skills ativas desbloqueadas; elas caem exclusivamente de Bosses.
  }

  public isShieldWallActive(nowSec: number): boolean {
    return nowSec < this.shieldWallUntilSec;
  }

  public getSkillAtSlot(slotIndex: number): string | null {
    if (slotIndex < 0 || slotIndex >= 6) return null;
    return this.equippedSlots[slotIndex] || null;
  }

  public equipSkillToSlot(skillId: string, slotIndex: number): { success: boolean; message: string } {
    if (slotIndex < 0 || slotIndex >= 6) {
      return { success: false, message: 'Slot de skill inválido (use 1 a 6).' };
    }
    if (!this.unlockedIds.has(skillId)) {
      return { success: false, message: 'Esta habilidade ainda não foi obtida de um Boss.' };
    }
    const def = ACTIVE_SKILLS.find((s) => s.id === skillId);
    if (!def) return { success: false, message: 'Habilidade desconhecida.' };

    // Remove de outro slot caso já esteja equipada para evitar duplicidade
    for (let i = 0; i < 6; i++) {
      if (this.equippedSlots[i] === skillId) {
        this.equippedSlots[i] = null;
      }
    }
    this.equippedSlots[slotIndex] = skillId;
    return {
      success: true,
      message: `${def.icon} ${def.name} equipada no Slot [${slotIndex + 1}]!`,
    };
  }

  public unequipSkillSlot(slotIndex: number): boolean {
    if (slotIndex < 0 || slotIndex >= 6) return false;
    if (!this.equippedSlots[slotIndex]) return false;
    this.equippedSlots[slotIndex] = null;
    return true;
  }

  public learnSkillManual(itemId: string, player: Player, engine: GameEngine): { success: boolean; message: string } {
    const matchedSkill = ACTIVE_SKILLS.find((s) => s.manualItemId === itemId);
    const extra = EXTRA_MANUAL_EFFECTS[itemId];
    const targetSkillId = matchedSkill?.id || extra?.unlockSkillId;

    if (!targetSkillId) {
      return { success: false, message: 'Este item não é um manual de habilidade de Boss válido.' };
    }

    const def = ITEMS[itemId];
    const already = this.unlockedIds.has(targetSkillId);
    this.unlockedIds.add(targetSkillId);
    player.removeItem(itemId, 1);

    if (already) {
      player.survival.addXp(45);
      player.progression.addCombatSkillUse('magic', 28);
      SoundManager.playLevelUp();
      engine.combatManager.addFloatingText(player.renderX + 0.5, player.renderY - 0.3, '+MAESTRIA!', '#a855f7', engine.worldTimeSec);
      return {
        success: true,
        message: `📖 Você absorveu ${def?.name || itemId} e aprimorou sua maestria (+45 XP)!`,
      };
    }

    // Equipa automaticamente no primeiro slot vazio disponível (1..6)
    let autoSlot = -1;
    if (!this.equippedSlots.includes(targetSkillId)) {
      const emptyIdx = this.equippedSlots.findIndex((s) => !s);
      if (emptyIdx >= 0) {
        this.equippedSlots[emptyIdx] = targetSkillId;
        autoSlot = emptyIdx + 1;
      }
    }

    SoundManager.playLevelUp();
    engine.combatManager.addFloatingText(player.renderX + 0.5, player.renderY - 0.3, 'SKILL DE BOSS!', '#facc15', engine.worldTimeSec);
    return {
      success: true,
      message: `👑 Skill de Boss desbloqueada: ${matchedSkill?.name || extra?.name || targetSkillId}!${
        autoSlot > 0 ? ` (Equipada automaticamente no Slot [${autoSlot}])` : ' (Equipe na Árvore 8x8 -> Loadout de Skills)'
      }`,
    };
  }

  public castSkill(
    skillId: string,
    player: Player,
    engine: GameEngine,
    bonuses?: SkillTreeBonuses
  ): { success: boolean; message: string } {
    const def = ACTIVE_SKILLS.find((s) => s.id === skillId);
    if (!def) return { success: false, message: 'Habilidade desconhecida.' };

    if (!this.unlockedIds.has(def.id)) {
      return { success: false, message: `${def.name} ainda bloqueada. Derrote Bosses para obter Skills Ativas!` };
    }

    const cdMult = bonuses ? Math.max(0.55, 1 - bonuses.cooldownReduction) : 1;
    const effectiveCd = Math.max(1.2, def.cooldownSec * cdMult);

    const nowSec = engine.combatManager.combatNowSec;
    const readyAt = this.cooldownUntil.get(def.id) ?? -999;
    if (readyAt > nowSec && readyAt - nowSec <= def.cooldownSec + 1) {
      const rem = Math.ceil(readyAt - nowSec);
      return { success: false, message: `${def.name} em recarga (${rem}s).` };
    }

    if (def.staminaCost && player.survival.stamina < def.staminaCost) {
      return { success: false, message: `Estamina insuficiente para ${def.name} (${def.staminaCost} ST).` };
    }
    if (def.mpCost && player.survival.mp < def.mpCost) {
      return { success: false, message: `Mana insuficiente para ${def.name} (${def.mpCost} MP).` };
    }

    if (def.staminaCost) player.survival.consumeStamina(def.staminaCost);
    if (def.mpCost) player.survival.mp = Math.max(0, player.survival.mp - def.mpCost);
    this.cooldownUntil.set(def.id, nowSec + effectiveCd);

    const dmgMult = bonuses?.skillDamageMult ?? 1;
    const draftBonuses = player.progression?.draftBonuses;
    const critChance = (bonuses?.critChanceBonus ?? 0) + (draftBonuses?.critChanceBonus ?? 0);
    const rollCrit = () => (critChance > 0 && Math.random() < critChance ? 1.75 : 1.0);

    const findTargetOrNearest = (maxRange: number) => {
      const playerFloor = player.buildingFloor ?? 0;
      const pWellId = player.activeWellId ?? null;
      const pDFloor = player.dungeonFloor ?? 0;
      if (engine.combatManager.targetMobUid) {
        const tm = engine.mobManager.mobs.get(engine.combatManager.targetMobUid);
        if (
          tm &&
          tm.z === player.z &&
          (tm.buildingFloor ?? 0) === playerFloor &&
          (tm.wellId ?? null) === pWellId &&
          (tm.dungeonFloor ?? 0) === pDFloor
        ) {
          const d = Math.hypot(tm.tileX - player.tileX, tm.tileY - player.tileY);
          if (d <= maxRange) return tm;
        }
      }
      let best: any = null;
      let bestDist = maxRange + 1;
      for (const m of engine.mobManager.mobs.values()) {
        if (
          m.z !== player.z ||
          (m.buildingFloor ?? 0) !== playerFloor ||
          (m.wellId ?? null) !== pWellId ||
          (m.dungeonFloor ?? 0) !== pDFloor
        ) {
          continue;
        }
        const d = Math.hypot(m.tileX - player.tileX, m.tileY - player.tileY);
        if (d <= maxRange && d < bestDist) {
          bestDist = d;
          best = m;
        }
      }
      return best;
    };

    const damageMob = (
      mob: any,
      dmg: number,
      color: string,
      isCrit: boolean = false,
      element?: ElementType
    ) => {
      const flatDraftAtk = draftBonuses?.flatAttackBonus ?? 0;
      const baseWithDraft = dmg + flatDraftAtk;
      const shredPct = (mob.defenseDebuffUntilSec ?? 0) > nowSec ? 0.4 : 0;
      let finalDmg = shredPct > 0 ? Math.max(1, Math.round(baseWithDraft * 1.15)) : baseWithDraft;
      if (element) {
        const res = engine.combatManager.applyElementalHit(
          mob,
          element,
          finalDmg,
          player,
          engine.mobManager,
          nowSec,
          (msg, t) => engine.addLog(msg, t),
          bonuses,
          engine.world
        );
        finalDmg = res.finalDamage;
      } else if ((mob.frozenUntilSec ?? 0) > nowSec) {
        finalDmg = Math.round(finalDmg * 1.35);
        mob.frozenUntilSec = 0;
        engine.combatManager.addFloatingText(mob.renderX + 0.5, mob.renderY - 0.55, '🧊 ESTILHAÇOU!', '#67e8f9', nowSec);
      }
      if (mob.def.id === 'training_dummy') {
        mob.currentHp = Math.max(1, mob.currentHp - finalDmg);
      } else {
        mob.currentHp -= finalDmg;
      }
      mob.hitFlashUntilSec = nowSec + 0.11;
      mob.isAggro = true;
      engine.combatManager.setTarget(mob.uid);
      engine.combatManager.registerCombatCombo(nowSec);
      engine.combatManager.applyLifesteal(player, finalDmg, nowSec);
      if (isCrit) {
        SoundManager.playCritHit();
        engine.combatManager.spawnSparks(mob.renderX + 0.5, mob.renderY + 0.4, '#facc15', 9, nowSec);
        engine.combatManager.onCombatJuice?.({ kind: 'crit', intensity: 6.2, hitstopSec: 0.045, color: '#facc15' });
      } else {
        engine.combatManager.spawnSparks(mob.renderX + 0.5, mob.renderY + 0.4, color, 5, nowSec);
        engine.combatManager.onCombatJuice?.({ kind: 'hit', intensity: 2.8, hitstopSec: 0.02, color });
      }
      engine.combatManager.addFloatingText(
        mob.renderX + 0.5,
        mob.renderY - 0.3,
        isCrit ? `CRIT -${finalDmg}!` : `-${finalDmg}`,
        isCrit ? '#facc15' : color,
        nowSec
      );
      if (mob.currentHp <= 0 && mob.def.id !== 'training_dummy') {
        engine.combatManager.handleMobDeath(mob, player, engine.mobManager, nowSec, (msg, t) => engine.addLog(msg, t), bonuses);
      }
    };

    if (def.id === 'shield_wall') {
      this.shieldWallUntilSec = nowSec + 6;
      SoundManager.playClick();
      engine.combatManager.addFloatingText(player.renderX + 0.5, player.renderY - 0.3, '🛡️ MURALHA!', '#38bdf8', nowSec);
      return { success: true, message: '🛡️ Muralha de Escudo ativada por 6 segundos (-65% de dano).' };
    }

    if (def.id === 'first_aid') {
      const baseHeal = 22 + Math.floor(player.progression.stats.intelligence * 1.2 + player.progression.stats.survival * 0.8);
      const healAmount = Math.round(baseHeal * dmgMult);
      player.survival.heal(healAmount);
      SoundManager.playConsume();
      engine.combatManager.addFloatingText(player.renderX + 0.5, player.renderY - 0.3, `+${healAmount} HP`, '#10b981', nowSec);
      return { success: true, message: `💚 Primeiros Socorros restaurou ${healAmount} HP.` };
    }

    if (def.id === 'power_strike') {
      const target = findTargetOrNearest(1.8);
      if (!target) {
        this.cooldownUntil.delete(def.id);
        return { success: false, message: 'Nenhum inimigo ao alcance corpo-a-corpo para Golpe Devastador.' };
      }
      const critMult = rollCrit();
      const dmg = Math.round((14 + player.progression.stats.strength * 1.6) * dmgMult * critMult);
      player.progression.addCombatSkillUse('sword', 18);
      SoundManager.playHit();
      engine.combatManager.addProjectile('slash', player.renderX, player.renderY, target.renderX, target.renderY, player.z, '#facc15', nowSec, 0.26);
      damageMob(target, dmg, '#facc15', critMult > 1, 'earth');
      return { success: true, message: `⚔️ Golpe Devastador (Terra) atingiu ${target.def.name} causando ${dmg} de dano!` };
    }

    if (def.id === 'quick_snipe' || def.id === 'ice_shard') {
      const inWell = (player.dungeonFloor ?? 0) > 0 && !!player.activeWellId;
      const target = findTargetOrNearest(7.5);
      if (!target && !inWell) {
        this.cooldownUntil.delete(def.id);
        return { success: false, message: `Nenhum alvo em alcance (7 tiles) para ${def.name}.` };
      }
      const isIce = def.id === 'ice_shard';
      const critMult = rollCrit();
      const base = isIce
        ? 18 + player.progression.stats.intelligence * 1.8
        : 12 + player.progression.stats.dexterity * 1.5;
      const dmg = Math.round(base * dmgMult * critMult);
      player.progression.addCombatSkillUse(isIce ? 'magic' : 'distance', 18);
      SoundManager.playHit();

      if (inWell && player.activeWellId) {
        const sx = player.renderX + 0.5;
        const sy = player.renderY + 0.45;
        const tx = target ? target.renderX + 0.5 : sx + (player.facing === 'left' ? -5.5 : 5.5);
        const ty = target ? target.renderY + 0.5 : sy - 0.8;
        const g = 12.0;
        const flightT = Math.max(0.24, Math.min(0.68, Math.hypot(tx - sx, ty - sy) / 10.5));
        engine.combatManager.addGravityProjectile({
          kind: isIce ? 'ice_shard' : 'arrow',
          x: sx,
          y: sy,
          vx: (tx - sx) / flightT,
          vy: (ty - sy) / flightT - 0.5 * g * flightT,
          gravity: g,
          z: player.z,
          color: isIce ? '#38bdf8' : '#fde047',
          nowSec,
          durationSec: 2.0,
          fromMob: false,
          damage: dmg,
          hitRadius: 0.65,
          wellId: player.activeWellId,
          dungeonFloor: player.dungeonFloor,
          element: isIce ? 'ice' : undefined,
        });
        return {
          success: true,
          message: target
            ? `${def.icon} ${def.name} disparado em arco contra ${target.def.name}!`
            : `${def.icon} ${def.name} disparado lateralmente!`,
        };
      }

      const trace = engine.combatManager.traceOverworldProjectile(
        engine.world,
        player.renderX,
        player.renderY,
        target!.renderX,
        target!.renderY,
        player.z
      );
      engine.combatManager.addProjectile(
        isIce ? 'ice_shard' : 'arrow',
        player.renderX,
        player.renderY,
        trace.endX,
        trace.endY,
        player.z,
        isIce ? '#38bdf8' : '#fde047',
        nowSec,
        0.34
      );
      if (trace.blocked) {
        engine.combatManager.addFloatingText(trace.endX + 0.5, trace.endY - 0.2, 'BLOQUEADO!', '#94a3b8', nowSec);
        return { success: true, message: `${def.icon} ${def.name} bateu em um obstáculo no caminho!` };
      }
      damageMob(target!, dmg, isIce ? '#38bdf8' : '#fde047', critMult > 1, isIce ? 'ice' : undefined);
      return { success: true, message: `${def.icon} ${def.name} acertou ${target!.def.name} (${dmg} dano)!` };
    }

    if (def.id === 'fireball') {
      const inWell = (player.dungeonFloor ?? 0) > 0 && !!player.activeWellId;
      const target = findTargetOrNearest(7.5);
      const critMult = rollCrit();
      const dmg = Math.round((22 + player.progression.stats.intelligence * 2.0) * dmgMult * critMult);

      if (inWell && player.activeWellId) {
        const sx = player.renderX + 0.5;
        const sy = player.renderY + 0.45;
        const tx = target ? target.renderX + 0.5 : sx + (player.facing === 'left' ? -4.8 : 4.8);
        const ty = target ? target.renderY + 0.5 : sy - 0.6;
        const g = 13.5;
        const flightT = Math.max(0.28, Math.min(0.75, Math.hypot(tx - sx, ty - sy) / 9.2));
        engine.combatManager.addGravityProjectile({
          kind: 'fireball',
          x: sx,
          y: sy,
          vx: (tx - sx) / flightT,
          vy: (ty - sy) / flightT - 0.5 * g * flightT,
          gravity: g,
          z: player.z,
          color: '#f97316',
          nowSec,
          durationSec: 2.2,
          fromMob: false,
          damage: dmg,
          hitRadius: 0.68,
          aoeRadius: 2.3,
          wellId: player.activeWellId,
          dungeonFloor: player.dungeonFloor,
          element: 'fire',
        });
        player.progression.addCombatSkillUse('magic', 22);
        SoundManager.playThunder();
        return { success: true, message: `🔥 Bola de Fogo lançada em arco gravitacional!` };
      }

      const rawTx = target ? target.tileX : player.tileX + (player.facing === 'right' ? 2 : player.facing === 'left' ? -2 : 0);
      const rawTy = target ? target.tileY : player.tileY + (player.facing === 'down' ? 2 : player.facing === 'up' ? -2 : 0);
      const trace = engine.combatManager.traceOverworldProjectile(
        engine.world,
        player.renderX,
        player.renderY,
        rawTx,
        rawTy,
        player.z
      );
      const tx = Math.round(trace.endX);
      const ty = Math.round(trace.endY);

      engine.combatManager.addProjectile('fireball', player.renderX, player.renderY, trace.endX, trace.endY, player.z, '#f97316', nowSec, 0.4);

      if (player.z >= 0 && player.dungeonFloor === 0) {
        engine.ecosystemManager.igniteFireAt(tx, ty, engine.world, engine.totalTimeSec, (msg) => engine.addLog(msg, 'info'), 1);
      }

      let hits = 0;
      const pWellId = player.activeWellId ?? null;
      const pDFloor = player.dungeonFloor ?? 0;
      for (const m of Array.from(engine.mobManager.mobs.values())) {
        if (
          m.z !== player.z ||
          (m.buildingFloor ?? 0) !== (player.buildingFloor ?? 0) ||
          (m.wellId ?? null) !== pWellId ||
          (m.dungeonFloor ?? 0) !== pDFloor
        ) {
          continue;
        }
        if (Math.hypot(m.tileX - tx, m.tileY - ty) <= 2.2) {
          damageMob(m, dmg, '#ef4444', critMult > 1, 'fire');
          hits++;
        }
      }
      player.progression.addCombatSkillUse('magic', 22);
      SoundManager.playThunder();
      engine.combatManager.addFloatingText(tx + 0.5, ty - 0.2, trace.blocked ? '🔥 IMPACTO!' : '🔥 FOGO!', '#f97316', nowSec);
      return {
        success: true,
        message: hits > 0
          ? `🔥 Bola de Fogo explodiu em (${tx},${ty}) atingindo ${hits} criatura(s) (${dmg} dano)!`
          : trace.blocked
          ? `🔥 Bola de Fogo colidiu com a parede em (${tx},${ty})!`
          : `🔥 Bola de Fogo explodiu em (${tx},${ty})!`,
      };
    }

    if (def.id === 'poison_dart' || def.id === 'lightning_storm' || def.id === 'tidal_pulse') {
      const inWell = (player.dungeonFloor ?? 0) > 0 && !!player.activeWellId;
      const range = def.id === 'tidal_pulse' ? 6.5 : 7.5;
      const target = findTargetOrNearest(range);
      if (!target && !inWell) {
        this.cooldownUntil.delete(def.id);
        return { success: false, message: `Nenhum alvo em alcance para ${def.name}.` };
      }
      const critMult = rollCrit();
      const element: ElementType =
        def.id === 'poison_dart' ? 'poison' : def.id === 'lightning_storm' ? 'lightning' : 'water';
      const color =
        element === 'poison' ? '#84cc16' : element === 'lightning' ? '#c084fc' : '#38bdf8';
      const base =
        def.id === 'lightning_storm'
          ? 24 + player.progression.stats.intelligence * 2.0
          : def.id === 'tidal_pulse'
          ? 16 + player.progression.stats.intelligence * 1.6
          : 12 + player.progression.stats.dexterity * 1.4;
      const dmg = Math.round(base * dmgMult * critMult);
      player.progression.addCombatSkillUse(def.id === 'poison_dart' ? 'distance' : 'magic', 18);
      if (def.id === 'lightning_storm') SoundManager.playThunder();
      else SoundManager.playHit();

      if (inWell && player.activeWellId) {
        const sx = player.renderX + 0.5;
        const sy = player.renderY + 0.45;
        const tx = target ? target.renderX + 0.5 : sx + (player.facing === 'left' ? -5.5 : 5.5);
        const ty = target ? target.renderY + 0.5 : sy - 0.6;
        const g = 11.5;
        const flightT = Math.max(0.22, Math.min(0.65, Math.hypot(tx - sx, ty - sy) / 11.0));
        engine.combatManager.addGravityProjectile({
          kind: def.id === 'poison_dart' ? 'arrow' : 'spark',
          x: sx,
          y: sy,
          vx: (tx - sx) / flightT,
          vy: (ty - sy) / flightT - 0.5 * g * flightT,
          gravity: g,
          z: player.z,
          color,
          nowSec,
          durationSec: 2.0,
          fromMob: false,
          damage: dmg,
          hitRadius: 0.68,
          aoeRadius: def.id === 'tidal_pulse' ? 2.0 : undefined,
          wellId: player.activeWellId,
          dungeonFloor: player.dungeonFloor,
          element,
        });
        return { success: true, message: `${def.icon} ${def.name} disparado!` };
      }

      const trace = engine.combatManager.traceOverworldProjectile(
        engine.world,
        player.renderX,
        player.renderY,
        target!.renderX,
        target!.renderY,
        player.z
      );
      engine.combatManager.addProjectile(
        def.id === 'poison_dart' ? 'arrow' : 'spark',
        player.renderX,
        player.renderY,
        trace.endX,
        trace.endY,
        player.z,
        color,
        nowSec,
        0.3
      );
      if (trace.blocked) {
        engine.combatManager.addFloatingText(trace.endX + 0.5, trace.endY - 0.2, 'BLOQUEADO!', '#94a3b8', nowSec);
        return { success: true, message: `${def.icon} ${def.name} bateu em um obstáculo!` };
      }
      damageMob(target!, dmg, color, critMult > 1, element);
      return { success: true, message: `${def.icon} ${def.name} atingiu ${target!.def.name} (${dmg} dano)!` };
    }

    if (def.id === 'gale_wave') {
      player.survival.stamina = Math.min(player.survival.maxStamina, player.survival.stamina + 35);
      const critMult = rollCrit();
      const dmg = Math.round((14 + player.progression.stats.intelligence * 1.4) * dmgMult * critMult);
      const pWellId = player.activeWellId ?? null;
      const pDFloor = player.dungeonFloor ?? 0;
      let hits = 0;
      for (const m of Array.from(engine.mobManager.mobs.values())) {
        if (
          m.z !== player.z ||
          (m.buildingFloor ?? 0) !== (player.buildingFloor ?? 0) ||
          (m.wellId ?? null) !== pWellId ||
          (m.dungeonFloor ?? 0) !== pDFloor
        ) {
          continue;
        }
        if (Math.hypot(m.renderX - player.renderX, m.renderY - player.renderY) <= 3.2) {
          damageMob(m, dmg, '#2dd4bf', critMult > 1, 'air');
          hits++;
        }
      }
      player.progression.addCombatSkillUse('magic', 16);
      SoundManager.playClick();
      engine.combatManager.addFloatingText(player.renderX + 0.5, player.renderY - 0.35, '🌪️ +35 ST VENDAVAL!', '#2dd4bf', nowSec);
      return {
        success: true,
        message: hits > 0
          ? `🌪️ Vendaval Renovador restaurou +35 ST e atingiu ${hits} criatura(s) com Ar!`
          : `🌪️ Vendaval Renovador restaurou +35 Estamina!`,
      };
    }

    return { success: false, message: 'Habilidade não implementada.' };
  }

  public toSnapshot(nowSec: number): ActiveSkillSnapshot[] {
    const out: ActiveSkillSnapshot[] = [];
    for (let slotIndex = 0; slotIndex < 6; slotIndex++) {
      const equippedId = this.equippedSlots[slotIndex];
      const def = equippedId ? ACTIVE_SKILLS.find((s) => s.id === equippedId) : undefined;
      if (def && this.unlockedIds.has(def.id)) {
        const until = this.cooldownUntil.get(def.id) ?? -999;
        let rem = 0;
        if (until > nowSec && until - nowSec <= def.cooldownSec + 1) {
          rem = Math.ceil(until - nowSec);
        }
        out.push({
          id: def.id,
          slotIndex,
          keyNumber: slotIndex + 1,
          name: def.name,
          description: def.description,
          icon: def.icon,
          costText: def.costText,
          remainingCd: rem,
          isUnlocked: true,
          isEquipped: true,
        });
      } else {
        out.push({
          id: `empty_slot_${slotIndex + 1}`,
          slotIndex,
          keyNumber: slotIndex + 1,
          name: `Slot [${slotIndex + 1}] Vazio`,
          description: 'Derrote Bosses para dropar Skills Ativas e equipe neste slot.',
          icon: '🔒',
          costText: 'Boss Drop',
          remainingCd: 0,
          isUnlocked: false,
          isEquipped: false,
        });
      }
    }
    return out;
  }

  public getBossLoadoutSnapshot(): BossSkillLoadoutItem[] {
    return ACTIVE_SKILLS.map((def) => {
      const eqIdx = this.equippedSlots.indexOf(def.id);
      return {
        id: def.id,
        name: def.name,
        description: def.description,
        icon: def.icon,
        costText: def.costText,
        cooldownSec: def.cooldownSec,
        isUnlocked: this.unlockedIds.has(def.id),
        equippedSlot: eqIdx >= 0 ? eqIdx : null,
      };
    });
  }

  public serialize(): SerializedSkillState {
    return {
      unlockedIds: Array.from(this.unlockedIds),
      equippedSlots: [...this.equippedSlots],
    };
  }

  public deserialize(saved: string[] | SerializedSkillState) {
    this.unlockedIds.clear();
    this.equippedSlots = new Array(6).fill(null);

    if (Array.isArray(saved)) {
      for (const id of saved) {
        if (typeof id === 'string') {
          this.unlockedIds.add(id);
          const emptyIdx = this.equippedSlots.findIndex((s) => !s);
          if (emptyIdx >= 0) this.equippedSlots[emptyIdx] = id;
        }
      }
      return;
    }

    if (saved && typeof saved === 'object') {
      if (Array.isArray(saved.unlockedIds)) {
        for (const id of saved.unlockedIds) {
          if (typeof id === 'string') this.unlockedIds.add(id);
        }
      }
      if (Array.isArray(saved.equippedSlots)) {
        for (let i = 0; i < 6; i++) {
          const s = saved.equippedSlots[i];
          this.equippedSlots[i] = typeof s === 'string' && this.unlockedIds.has(s) ? s : null;
        }
      }
    }
  }
}
