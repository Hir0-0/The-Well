import { SoundManager } from './audio';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * combat.ts - Combate estilo Tibia com escala de atributos, treino de perícias com o uso
 * e proteção de equipamentos (armadura, elmo, escudo).
 */

import { Player } from './player';
import { MobManager, MobInstance, RANGED_CAVERN_MOB_IDS } from './mobs';
import { ITEMS } from './data/itemData';
import { TIBIA_WELL_BONUS_DROPS } from './data/tibiaData';
import { TileType } from './data/worldConfig';
import type { WorldManager } from './world';
import type { SkillTreeBonuses } from './skillTree8x8';
import {
  ElementType,
  ELEMENT_META,
  ELEMENTAL_AURA_DURATION_SEC,
  MAX_POISON_STACKS,
  BURN_DURATION_SEC,
  POISON_DURATION_SEC,
  DOT_TICK_INTERVAL_SEC,
  MAX_DOT_DAMAGE_PER_TICK,
  ElementalReactionResult,
  resolveElementalReaction,
  inferWeaponElement,
} from './elements';

export const MAX_COMMON_MOB_DROP = 6;
export const MAX_BOSS_MOB_DROP = 10;

export function rollCappedMobDrops(mob: MobInstance): Array<{ itemId: string; quantity: number }> {
  const drops: Array<{ itemId: string; quantity: number }> = [];
  const limiteMaximoDrop = mob.def.isBoss ? MAX_BOSS_MOB_DROP : MAX_COMMON_MOB_DROP;

  if (mob.isLootSlime && mob.droppedPayload && mob.droppedPayload.length > 0) {
    for (const item of mob.droppedPayload) {
      const safeQty = Math.max(1, Math.min(9999, Math.floor(Number(item.quantity) || 1)));
      drops.push({ itemId: item.itemId, quantity: safeQty });
    }
  }

  for (const drop of mob.def.drops) {
    if (Math.random() <= drop.chance) {
      const minQ = Math.max(1, Math.min(limiteMaximoDrop, Math.floor(drop.minQty || 1)));
      const maxQ = Math.max(minQ, Math.min(limiteMaximoDrop, Math.floor(drop.maxQty || minQ)));
      const valorCalculado = Math.floor(Math.random() * (maxQ - minQ + 1)) + minQ;
      const qty = Math.max(1, Math.min(valorCalculado, limiteMaximoDrop));
      drops.push({ itemId: drop.itemId, quantity: qty });
    }
  }

  // Registro de drops bônus clássicos do Tibia em criaturas derrotadas dentro de O Poço
  const dFloor = mob.dungeonFloor ?? 0;
  if (dFloor > 0 && !mob.isLootSlime && !mob.mobId.startsWith('tibia_') && mob.mobId !== 'cave_rat') {
    const tierKey = dFloor >= 71 ? 'deep' : dFloor >= 31 ? 'mid' : 'early';
    for (const drop of TIBIA_WELL_BONUS_DROPS[tierKey]) {
      if (Math.random() <= drop.chance) {
        const minQ = Math.max(1, Math.min(limiteMaximoDrop, Math.floor(drop.minQty || 1)));
        const maxQ = Math.max(minQ, Math.min(limiteMaximoDrop, Math.floor(drop.maxQty || minQ)));
        const qty = Math.floor(Math.random() * (maxQ - minQ + 1)) + minQ;
        drops.push({ itemId: drop.itemId, quantity: qty });
      }
    }
  }

  return drops;
}

export interface FloatingText {
  id: string;
  worldX: number;
  worldY: number;
  text: string;
  color: string;
  createdAt: number;
  lifeTimeSec: number;
}

export interface GroundLoot {
  id: string;
  tileX: number;
  tileY: number;
  z?: number;
  wellId?: string | null;
  dungeonFloor?: number;
  items: Array<{ itemId: string; quantity: number }>;
  createdAtSec: number;
  expiresAtSec: number;
  isPlayerCorpse: boolean;
  name: string;
}

export interface CombatProjectile {
  id: string;
  kind: 'arrow' | 'fireball' | 'ice_shard' | 'slash' | 'spark';
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  z: number;
  color: string;
  createdAt: number;
  durationSec: number;
  isGravityLateral?: boolean;
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  gravity?: number;
  fromMob?: boolean;
  damage?: number;
  hitRadius?: number;
  aoeRadius?: number;
  wellId?: string | null;
  dungeonFloor?: number;
  nearMissAwarded?: boolean;
  element?: ElementType;
}

export interface CombatSpark {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  createdAt: number;
  lifeTimeSec: number;
}

export interface CombatJuiceEvent {
  kind: 'hit' | 'crit' | 'reaction' | 'kill' | 'boss_kill' | 'player_hit';
  intensity: number;
  hitstopSec?: number;
  color?: string;
}

export class CombatManager {
  public targetMobUid: string | null = null;
  public combatNowSec: number = 0;
  private lastPlayerAttackSec: number = -999;
  private playerAttackIntervalSec: number = 1.9;

  public floatingTexts: FloatingText[] = [];
  public groundLoots: GroundLoot[] = [];
  public projectiles: CombatProjectile[] = [];
  public sparks: CombatSpark[] = [];
  private nextTextId: number = 1;
  private nextLootId: number = 1;
  private nextProjectileId: number = 1;
  private nextSparkId: number = 1;

  // Patch 5.3 Etapa 3: Contador de Combo de Combate (janela de 4.5s) e callbacks de Game Feel (Juice)
  public comboCount: number = 0;
  public comboExpiresAtSec: number = 0;

  public onMobKilled?: (mob: MobInstance) => void;
  public onBossKilled?: (mob: MobInstance) => void;
  public onBeforePlayerDamage?: (damage: number) => number;
  public onElementalReaction?: (reaction: ElementalReactionResult, mob: MobInstance) => void;
  public onCombatJuice?: (event: CombatJuiceEvent) => void;

  // Patch 5.3 Etapa 2: Escudo elemental gerado pela reação Cristalização (Terra)
  public playerElementalShieldHp: number = 0;
  public playerElementalShieldRemainingSec: number = 0;
  private isProcessingPlayerDeath: boolean = false;
  private lastPlayerDeathSec: number = -999;

  public setTarget(mobUid: string | null) {
    this.targetMobUid = mobUid;
  }

  public clearTransientVisuals(nowSec?: number) {
    this.projectiles.length = 0;
    this.sparks.length = 0;
    this.targetMobUid = null;
    if (nowSec === undefined) {
      this.floatingTexts.length = 0;
    } else {
      this.floatingTexts = this.floatingTexts.filter((ft) => Math.abs(nowSec - ft.createdAt) < 0.15);
    }
  }

  public spawnSparks(worldX: number, worldY: number, color: string, count: number, nowSec: number) {
    const stamp = this.combatNowSec > 0 ? this.combatNowSec : nowSec;
    const clamped = Math.max(1, Math.min(18, Math.round(count)));
    for (let i = 0; i < clamped; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.4 + Math.random() * 3.4;
      this.sparks.push({
        id: `spk_${this.nextSparkId++}`,
        x: worldX,
        y: worldY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.8,
        color,
        size: 2.2 + Math.random() * 2.6,
        createdAt: stamp,
        lifeTimeSec: 0.24 + Math.random() * 0.22,
      });
    }
    if (this.sparks.length > 60) {
      this.sparks.splice(0, this.sparks.length - 60);
    }
  }

  public registerCombatCombo(nowSec: number): number {
    const stamp = this.combatNowSec > 0 ? this.combatNowSec : nowSec;
    if (stamp > this.comboExpiresAtSec) {
      this.comboCount = 1;
    } else {
      this.comboCount = Math.min(99, this.comboCount + 1);
    }
    this.comboExpiresAtSec = stamp + 4.5;
    return this.comboCount;
  }

  public applyLifesteal(player: Player, damageDealt: number, nowSec: number) {
    const pct = player.progression?.draftBonuses?.lifestealPct ?? 0;
    if (pct <= 0 || damageDealt <= 0) return;
    const healAmt = Math.max(1, Math.round(damageDealt * pct));
    if (player.survival.hp < player.survival.maxHp) {
      player.survival.heal(healAmt);
      this.addFloatingText(player.renderX + 0.5, player.renderY - 0.45, `+${healAmt} 🩸`, '#f43f5e', nowSec);
    }
  }

  public addFloatingText(worldX: number, worldY: number, text: string, color: string, nowSec: number) {
    const stamp = this.combatNowSec > 0 ? this.combatNowSec : nowSec;
    this.floatingTexts.push({
      id: `txt_${this.nextTextId++}`,
      worldX,
      worldY,
      text,
      color,
      createdAt: stamp,
      lifeTimeSec: 1.2,
    });
  }

  public addProjectile(
    kind: CombatProjectile['kind'],
    startX: number,
    startY: number,
    targetX: number,
    targetY: number,
    z: number,
    color: string,
    nowSec: number,
    durationSec: number = 0.28
  ) {
    const stamp = this.combatNowSec > 0 ? this.combatNowSec : nowSec;
    this.projectiles.push({
      id: `proj_${this.nextProjectileId++}`,
      kind,
      startX,
      startY,
      targetX,
      targetY,
      z,
      color,
      createdAt: stamp,
      durationSec,
    });
  }

  public addGravityProjectile(params: {
    kind: CombatProjectile['kind'];
    x: number;
    y: number;
    vx: number;
    vy: number;
    gravity?: number;
    z: number;
    color: string;
    nowSec: number;
    durationSec?: number;
    fromMob: boolean;
    damage: number;
    hitRadius?: number;
    aoeRadius?: number;
    wellId: string | null;
    dungeonFloor: number;
    element?: ElementType;
  }) {
    const stamp = this.combatNowSec > 0 ? this.combatNowSec : params.nowSec;
    this.projectiles.push({
      id: `proj_${this.nextProjectileId++}`,
      kind: params.kind,
      startX: params.x,
      startY: params.y,
      targetX: params.x + params.vx,
      targetY: params.y + params.vy,
      z: params.z,
      color: params.color,
      createdAt: stamp,
      durationSec: params.durationSec ?? 2.4,
      isGravityLateral: true,
      x: params.x,
      y: params.y,
      vx: params.vx,
      vy: params.vy,
      gravity: params.gravity ?? 13.5,
      fromMob: params.fromMob,
      damage: params.damage,
      hitRadius: params.hitRadius ?? 0.58,
      aoeRadius: params.aoeRadius,
      wellId: params.wellId,
      dungeonFloor: params.dungeonFloor,
      nearMissAwarded: false,
      element: params.element,
    });
  }

  /**
   * Patch 5.2 (B.3): Raymarch de linha de visão no Overworld (X/Y) para impedir projéteis de atravessar paredes sólidas.
   */
  public traceOverworldProjectile(
    world: WorldManager,
    startX: number,
    startY: number,
    targetX: number,
    targetY: number,
    z: number
  ): { blocked: boolean; endX: number; endY: number } {
    const dx = targetX - startX;
    const dy = targetY - startY;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.25) return { blocked: false, endX: targetX, endY: targetY };
    const steps = Math.max(2, Math.ceil(dist / 0.2));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const sx = startX + dx * t;
      const sy = startY + dy * t;
      const tx = Math.floor(sx + 0.5);
      const ty = Math.floor(sy + 0.5);
      if (tx === Math.round(targetX) && ty === Math.round(targetY)) {
        return { blocked: false, endX: targetX, endY: targetY };
      }
      if (world.isSolid(tx, ty, z)) {
        return { blocked: true, endX: sx, endY: sy };
      }
    }
    return { blocked: false, endX: targetX, endY: targetY };
  }

  public update(
    dt: number,
    _nowSec: number,
    player: Player,
    mobManager: MobManager,
    onLog: (msg: string, type: 'combat' | 'info' | 'death' | 'harvest') => void,
    isNight: boolean = false,
    isShieldWallActive: boolean = false,
    world?: WorldManager,
    skillBonuses?: SkillTreeBonuses
  ) {
    this.combatNowSec += dt;
    const nowSec = this.combatNowSec;

    this.floatingTexts = this.floatingTexts.filter((t) => nowSec - t.createdAt < t.lifeTimeSec);
    this.projectiles = this.projectiles.filter((p) => nowSec - p.createdAt < p.durationSec);
    this.groundLoots = this.groundLoots.filter((l) => l.expiresAtSec <= 0 || nowSec < l.expiresAtSec);

    // Patch 5.3 Etapa 3: Atualiza partículas de faísca e expiração de combo
    if (this.comboCount > 0 && nowSec > this.comboExpiresAtSec) {
      this.comboCount = 0;
    }
    const sparkDt = Math.min(dt, 0.05);
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      if (nowSec - sp.createdAt >= sp.lifeTimeSec) {
        this.sparks.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * sparkDt;
      sp.y += sp.vy * sparkDt;
      sp.vy += 4.2 * sparkDt;
      sp.vx *= 0.94;
    }

    // Patch 5.3 Etapa 2: Tick seguro de DoTs (queimadura/veneno), Congelamento, Slow, Quebra de Defesa e aura de água
    this.tickElementalEffects(dt, player, mobManager, nowSec, onLog, world, skillBonuses);

    const playerFloor = player.buildingFloor ?? 0;
    const playerWellId = player.activeWellId ?? null;
    const playerDungeonFloor = player.dungeonFloor ?? 0;

    // Patch 5.2 (B.3): Integração física sub-stepped nos eixos X e Y com colisão em paredes sólidas e plataformas
    const safeDt = Math.min(dt, 0.05);
    const pCenterX = player.renderX + 0.5;
    const pCenterY = player.renderY + 0.55;
    const projRadius = 0.14;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      if (!proj.isGravityLateral || proj.x === undefined || proj.y === undefined || proj.vx === undefined || proj.vy === undefined) {
        continue;
      }

      if (proj.fromMob && ((proj.wellId ?? null) !== playerWellId || (proj.dungeonFloor ?? 0) !== playerDungeonFloor)) {
        this.projectiles.splice(i, 1);
        continue;
      }

      proj.vy += (proj.gravity ?? 13.5) * safeDt;
      const moveX = proj.vx * safeDt;
      const moveY = proj.vy * safeDt;
      const stepDist = Math.hypot(moveX, moveY);
      const subSteps = Math.max(1, Math.min(12, Math.ceil(stepDist / 0.12)));
      const stepDx = moveX / subSteps;
      const stepDy = moveY / subSteps;

      const hitR = proj.hitRadius ?? 0.58;
      const hasTerrain = !!(world && proj.wellId && (proj.dungeonFloor ?? 0) > 0);
      let destroyed = false;
      let px: number = proj.x;
      let py: number = proj.y;

      for (let s = 0; s < subSteps; s++) {
        // 1) Resolução física no eixo X
        const nextX: number = px + stepDx;
        if (hasTerrain) {
          const checkX = stepDx >= 0 ? nextX + projRadius : nextX - projRadius;
          const tileX = Math.floor(checkX);
          const topY = Math.floor(py - projRadius);
          const botY = Math.floor(py + projRadius);
          let hitWallX = false;
          for (let ty = topY; ty <= botY; ty++) {
            if (world!.wellDungeon.isSolidBlock(proj.wellId!, proj.dungeonFloor!, tileX, ty)) {
              hitWallX = true;
              break;
            }
          }
          if (hitWallX) {
            proj.x = px;
            proj.y = py;
            if (!proj.fromMob && proj.aoeRadius && proj.aoeRadius > 0) {
              this.detonatePlayerAoeProjectile(proj, player, mobManager, nowSec, onLog, skillBonuses, world);
            } else {
              this.addFloatingText(px, py - 0.15, '✦', proj.color, nowSec);
            }
            destroyed = true;
            break;
          }
        }
        px = nextX;
        proj.x = px;

        // 2) Resolução física no eixo Y (blocos sólidos + superfícies de plataformas One-Way)
        const prevY: number = py;
        const nextY: number = py + stepDy;
        if (hasTerrain) {
          const checkY = stepDy >= 0 ? nextY + projRadius : nextY - projRadius;
          const tileY = Math.floor(checkY);
          const leftX = Math.floor(px - projRadius);
          const rightX = Math.floor(px + projRadius);
          let hitSurfaceY = false;
          for (let tx = leftX; tx <= rightX; tx++) {
            if (world!.wellDungeon.isSolidBlock(proj.wellId!, proj.dungeonFloor!, tx, tileY)) {
              hitSurfaceY = true;
              break;
            }
            // Colide com plataformas One-Way quando o projétil cruza a face superior descendo
            if (
              stepDy > 0 &&
              prevY + projRadius <= tileY + 0.16 &&
              world!.wellDungeon.isOneWayPlatform(proj.wellId!, proj.dungeonFloor!, tx, tileY)
            ) {
              hitSurfaceY = true;
              break;
            }
          }
          if (hitSurfaceY) {
            proj.x = px;
            proj.y = py;
            if (!proj.fromMob && proj.aoeRadius && proj.aoeRadius > 0) {
              this.detonatePlayerAoeProjectile(proj, player, mobManager, nowSec, onLog, skillBonuses, world);
            } else {
              this.addFloatingText(px, py - 0.15, '✦', proj.color, nowSec);
            }
            destroyed = true;
            break;
          }
        }
        py = nextY;
        proj.y = py;

        // 3) Detecção de impacto com Jogador ou Mobs em cada sub-step (evita tunneling)
        if (proj.fromMob) {
          const dPlayer = Math.hypot(px - pCenterX, py - pCenterY);
          const playerInAirPocket =
            playerDungeonFloor > 0 &&
            !!playerWellId &&
            !!world?.wellDungeon.isNearAirPocket(playerWellId, playerDungeonFloor, player.tileX, player.tileY, 1);
          if (dPlayer <= hitR) {
            if (playerInAirPocket) {
              destroyed = true;
              break;
            }
            let totalDefense =
              Math.floor(player.progression.stats.vitality * 0.2) +
              (player.tempRunUpgrades?.bonusDefense || 0) +
              (player.progression.draftBonuses?.flatDefenseBonus || 0);
            if (player.equipment.helmet) totalDefense += ITEMS[player.equipment.helmet.itemId]?.defense || 0;
            if (player.equipment.armor) totalDefense += ITEMS[player.equipment.armor.itemId]?.defense || 0;
            if (player.equipment.shield) {
              totalDefense += ITEMS[player.equipment.shield.itemId]?.defense || 0;
              player.progression.addCombatSkillUse('shielding');
            }
            let finalDmg = Math.max(1, Math.round((proj.damage ?? 8) - totalDefense));
            if (isShieldWallActive) {
              finalDmg = Math.max(1, Math.round(finalDmg * 0.35));
            }
            if (this.onBeforePlayerDamage) {
              finalDmg = this.onBeforePlayerDamage(finalDmg);
            }
            finalDmg = this.absorbWithElementalShield(finalDmg, player, nowSec);
            const isDead = finalDmg > 0 ? player.survival.takeDamage(finalDmg) : false;
            SoundManager.playHit();
            if (finalDmg > 0) {
              this.addFloatingText(player.renderX + 0.5, player.renderY - 0.25, `-${finalDmg}`, '#ef4444', nowSec);
              this.spawnSparks(player.renderX + 0.5, player.renderY + 0.4, '#ef4444', 6, nowSec);
              this.onCombatJuice?.({
                kind: 'player_hit',
                intensity: Math.min(8.5, 3.5 + finalDmg * 0.14),
                hitstopSec: 0.025,
                color: '#ef4444',
              });
              onLog(`💥 Projétil abissal atingiu você (-${finalDmg} HP)!`, 'combat');
            }
            this.projectiles.splice(i, 1);
            if (isDead) {
              this.handlePlayerDeath(player, null, nowSec, onLog, world, mobManager);
              return;
            }
            destroyed = false; // Já removido acima
            break;
          } else if (!proj.nearMissAwarded && dPlayer <= 1.35) {
            proj.nearMissAwarded = true;
            this.addFloatingText(player.renderX + 0.5, player.renderY - 0.5, 'ESQUIVOU!', '#34d399', nowSec);
          }
        } else {
          let hitMob: MobInstance | null = null;
          for (const mob of mobManager.mobs.values()) {
            if (
              mob.isLootSlime ||
              (mob.wellId ?? null) !== (proj.wellId ?? null) ||
              (mob.dungeonFloor ?? 0) !== (proj.dungeonFloor ?? 0)
            ) {
              continue;
            }
            const dMob = Math.hypot(px - (mob.renderX + 0.5), py - (mob.renderY + 0.5));
            if (dMob <= hitR + 0.2) {
              hitMob = mob;
              break;
            }
          }
          if (hitMob) {
            if (proj.aoeRadius && proj.aoeRadius > 0) {
              this.detonatePlayerAoeProjectile(proj, player, mobManager, nowSec, onLog, skillBonuses, world);
            } else {
              const baseDmg = Math.max(1, Math.round(proj.damage ?? 10));
              const projEl: ElementType | null =
                proj.element ??
                (proj.kind === 'fireball' ? 'fire' : proj.kind === 'ice_shard' ? 'ice' : null);
              let finalHitDmg = baseDmg;
              if (projEl) {
                const elemRes = this.applyElementalHit(
                  hitMob,
                  projEl,
                  baseDmg,
                  player,
                  mobManager,
                  nowSec,
                  onLog,
                  skillBonuses,
                  world
                );
                finalHitDmg = elemRes.finalDamage;
              }
              hitMob.currentHp -= finalHitDmg;
              hitMob.hitFlashUntilSec = nowSec + 0.11;
              hitMob.isAggro = true;
              if (hitMob.currentHp > 0) {
                const projKnockForce = proj.kind === 'fireball' ? 1.8 : 1.0;
                const originX = proj.x - proj.vx * 0.12;
                const originY = proj.y - proj.vy * 0.12;
                this.applyKnockback(hitMob, originX, originY, projKnockForce, world);
              }
              this.setTarget(hitMob.uid);
              this.registerCombatCombo(nowSec);
              this.applyLifesteal(player, finalHitDmg, nowSec);
              SoundManager.playHit();
              this.spawnSparks(hitMob.renderX + 0.5, hitMob.renderY + 0.4, proj.color, 6, nowSec);
              this.onCombatJuice?.({ kind: 'hit', intensity: 2.8, hitstopSec: 0.02, color: proj.color });
              this.addFloatingText(hitMob.renderX + 0.5, hitMob.renderY - 0.3, `-${finalHitDmg}`, proj.color, nowSec);
              if (hitMob.currentHp <= 0) {
                this.handleMobDeath(hitMob, player, mobManager, nowSec, onLog, skillBonuses);
              }
            }
            destroyed = true;
            break;
          }
        }
      }

      if (destroyed) {
        this.projectiles.splice(i, 1);
      }
    }

    // Auto-ataque do jogador (apenas mesma dimensão e camada)
    if (this.targetMobUid) {
      const targetMob = mobManager.mobs.get(this.targetMobUid);
      if (
        !targetMob ||
        targetMob.z !== player.z ||
        (targetMob.buildingFloor ?? 0) !== playerFloor ||
        (targetMob.wellId ?? null) !== playerWellId ||
        (targetMob.dungeonFloor ?? 0) !== playerDungeonFloor
      ) {
        if (!targetMob) this.targetMobUid = null;
      } else {
        const dist = Math.hypot(player.tileX - targetMob.tileX, player.tileY - targetMob.tileY);
        if (dist <= 1.5) {
          // Patch 5.5 (TAREFA 12): Debuff de -35% de cadência quando o jogador está pendurado no ar
          const effectiveAttackIntervalSec = this.getEffectivePlayerAttackIntervalSec(player);
          if (nowSec - this.lastPlayerAttackSec >= effectiveAttackIntervalSec) {
            this.lastPlayerAttackSec = nowSec;
            this.executePlayerAttack(player, targetMob, mobManager, nowSec, onLog, skillBonuses, world);
          }
        }
      }
    }

    // Ataque dos mobs no jogador e Mecânicas Multi-Fase de Chefes (apenas mesma camada e dimensão)
    for (const [, mob] of mobManager.mobs.entries()) {
      const isDefendingParent = mob.behaviorState === 'defending' && mob.isAggro;
      if (
        (mob.def.damage[1] <= 0 && !isDefendingParent) ||
        mob.z !== player.z ||
        (mob.buildingFloor ?? 0) !== playerFloor ||
        (mob.wellId ?? null) !== playerWellId ||
        (mob.dungeonFloor ?? 0) !== playerDungeonFloor
      ) {
        continue;
      }

      if (mob.def.isBoss) {
        this.updateBossMechanics(mob, player, mobManager, nowSec, onLog, isShieldWallActive, world);
      }

      const playerInAirPocket =
        playerDungeonFloor > 0 &&
        !!playerWellId &&
        !!world?.wellDungeon.isNearAirPocket(playerWellId, playerDungeonFloor, player.tileX, player.tileY, 1);
      if (playerInAirPocket && !mob.def.isBoss) {
        mob.isAimingRanged = false;
        continue;
      }

      if ((mob.frozenUntilSec ?? 0) > nowSec) {
        mob.isAimingRanged = false;
        continue;
      }

      const dist = Math.hypot(player.renderX - mob.renderX, player.renderY - mob.renderY);
      if (dist <= 1.5) {
        mob.isAimingRanged = false;
        const atkInterval = isDefendingParent && mob.def.attackIntervalSec > 10 ? 2.1 : mob.def.attackIntervalSec;
        if (nowSec - mob.lastAttackSec >= atkInterval) {
          mob.lastAttackSec = nowSec;
          this.executeMobAttack(mob, player, nowSec, onLog, isNight, isShieldWallActive, mobManager, world);
        }
      } else if (
        playerDungeonFloor > 0 &&
        playerWellId &&
        !playerInAirPocket &&
        dist > 1.8 &&
        dist <= 7.6 &&
        (mob.def.isBoss || RANGED_CAVERN_MOB_IDS.has(mob.mobId))
      ) {
        const rangedInterval = mob.def.isBoss ? Math.max(1.8, mob.def.attackIntervalSec) : Math.max(2.6, mob.def.attackIntervalSec * 1.35);
        // C.1: Inimigo atirador para completamente de andar durante mira (~0.38s) + disparo + recuo
        if (mob.isAimingRanged) {
          mob.isMoving = false;
          mob.targetTileX = mob.tileX;
          mob.targetTileY = mob.tileY;
          mob.renderX = mob.tileX;
          mob.rangedAimDelaySec = (mob.rangedAimDelaySec ?? 0) - safeDt;
          if ((mob.rangedAimDelaySec ?? 0) <= 0) {
            mob.isAimingRanged = false;
            mob.lastAttackSec = nowSec;
            mob.rangedFreezeRemainingSec = 0.65;

            const sx = mob.renderX + 0.5;
            const sy = mob.renderY + 0.45;
            const dx = pCenterX - sx;
            const dy = pCenterY - sy;
            const g = 13.5;
            const flightT = Math.max(0.32, Math.min(0.85, Math.hypot(dx, dy) / 7.8));
            const vx = dx / flightT;
            const vy = dy / flightT - 0.5 * g * flightT;
            const baseDmg = Math.round((mob.def.damage[0] + mob.def.damage[1]) * 0.5 * (isNight ? 1.15 : 1));
            const kind: CombatProjectile['kind'] =
              mob.mobId.includes('frost') || mob.def.bossElement === 'frost'
                ? 'ice_shard'
                : mob.mobId.includes('magma') || mob.def.bossElement === 'fire'
                ? 'fireball'
                : 'spark';
            const color =
              mob.def.bossElement === 'poison'
                ? '#84cc16'
                : kind === 'ice_shard'
                ? '#38bdf8'
                : kind === 'fireball'
                ? '#f97316'
                : '#a855f7';

            const burstCount = mob.def.isBoss && (mob.bossPhase ?? 1) >= 2 ? 3 : 1;
            for (let b = 0; b < burstCount; b++) {
              const spread = burstCount === 1 ? 0 : (b - 1) * 1.35;
              this.addGravityProjectile({
                kind,
                x: sx,
                y: sy,
                vx: vx + spread,
                vy: vy - Math.abs(spread) * 0.4,
                gravity: g,
                z: player.z,
                color,
                nowSec,
                durationSec: 2.3,
                fromMob: true,
                damage: Math.max(4, burstCount > 1 ? Math.round(baseDmg * 0.78) : baseDmg),
                hitRadius: 0.52,
                wellId: playerWellId,
                dungeonFloor: playerDungeonFloor,
              });
            }
          }
        } else if (nowSec - mob.lastAttackSec >= rangedInterval) {
          mob.isAimingRanged = true;
          mob.rangedAimDelaySec = mob.def.isBoss ? 0.34 : 0.42;
          mob.rangedFreezeRemainingSec = 1.15;
          mob.isMoving = false;
          mob.targetTileX = mob.tileX;
          mob.targetTileY = mob.tileY;
          mob.renderX = mob.tileX;
          this.addFloatingText(mob.renderX + 0.5, mob.renderY - 0.35, '🎯 MIRANDO', '#fbbf24', nowSec);
        }
      } else {
        mob.isAimingRanged = false;
      }
    }

    this.checkLootPickup(player, nowSec, onLog);
  }

  private absorbWithElementalShield(damage: number, player: Player, nowSec: number): number {
    if (damage <= 0 || this.playerElementalShieldHp <= 0 || this.playerElementalShieldRemainingSec <= 0) {
      return damage;
    }
    const absorbed = Math.min(this.playerElementalShieldHp, damage);
    this.playerElementalShieldHp = Math.max(0, this.playerElementalShieldHp - absorbed);
    if (this.playerElementalShieldHp <= 0) {
      this.playerElementalShieldRemainingSec = 0;
    }
    if (absorbed > 0) {
      this.addFloatingText(
        player.renderX + 0.5,
        player.renderY - 0.55,
        `🛡️ -${absorbed} ESCUDO`,
        '#facc15',
        nowSec
      );
    }
    return Math.max(0, damage - absorbed);
  }

  /**
   * Patch 5.5 (TAREFA 12): Verifica se o jogador está pendurado/suspenso no ar (gancho, corda, parede ou salto no Poço).
   */
  public isPlayerSuspendedInAir(player: Player): boolean {
    if ((player.dungeonFloor ?? 0) <= 0) return false;
    return (
      player.isGrappleLatched ||
      player.isClimbingRope ||
      player.isClimbingWall ||
      !player.isGrounded
    );
  }

  /**
   * Patch 5.5 (TAREFA 12): Aplica debuff de -35% de cadência de ataque (0.65x velocidade) quando pendurado no ar.
   */
  public getEffectivePlayerAttackIntervalSec(player: Player): number {
    const aerialCadenceMultiplier = this.isPlayerSuspendedInAir(player) ? 0.65 : 1.0;
    return this.playerAttackIntervalSec / aerialCadenceMultiplier;
  }

  /**
   * Patch 5.5 (TAREFA 12): Aplica força de knockback direcional empurrando o mob para longe do golpe.
   */
  public applyKnockback(
    mob: MobInstance,
    fromX: number,
    fromY: number,
    force: number,
    world?: WorldManager
  ) {
    if (mob.def.id === 'training_dummy' || force <= 0) return;
    const inWell = !!(mob.wellId && (mob.dungeonFloor ?? 0) > 0);
    const maxSteps = mob.def.isBoss
      ? force >= 1.5 ? 1 : 0
      : Math.min(3, Math.max(1, Math.round(force)));
    const dx = mob.renderX - fromX;
    const dy = mob.renderY - fromY;
    const stepX =
      inWell
        ? dx === 0
          ? 1
          : Math.sign(dx)
        : dx === 0 && dy === 0
        ? 1
        : Math.abs(dx) >= Math.abs(dy)
        ? Math.sign(dx)
        : 0;
    const stepY = inWell ? 0 : stepX === 0 ? Math.sign(dy) || 1 : 0;

    let pushed = false;
    for (let s = 0; s < maxSteps; s++) {
      const nx = mob.tileX + stepX;
      const ny = mob.tileY + stepY;
      let canPush = true;
      if (world) {
        if (inWell && mob.wellId && mob.dungeonFloor) {
          canPush = !world.wellDungeon.isSolidBlock(mob.wellId, mob.dungeonFloor, nx, ny);
        } else {
          canPush = !world.isSolid(nx, ny, mob.z);
        }
      }
      if (!canPush) break;
      mob.tileX = nx;
      mob.tileY = ny;
      mob.renderX = nx;
      mob.renderY = ny;
      mob.startTileX = nx;
      mob.startTileY = ny;
      mob.targetTileX = nx;
      mob.targetTileY = ny;
      mob.isMoving = false;
      mob.moveProgress = 0;
      pushed = true;
    }

    if (inWell && pushed && !mob.def.isBoss) {
      // Impulso vertical leve de impacto no modo lateral 2.5D
      mob.vy = Math.min(mob.vy ?? 0, -Math.min(7.2, 2.6 + force * 1.65));
    }
  }

  /**
   * Patch 5.3 Etapa 2: Aplica aura elemental (7 elementos) e dispara as 10 reações elementais (+ Estilhaço).
   * Protegido contra loops infinitos: efeitos em área, correntes e DoTs NUNCA chamam applyElementalHit recursivamente.
   */
  public applyElementalHit(
    mob: MobInstance,
    element: ElementType,
    baseDamage: number,
    player: Player,
    mobManager: MobManager,
    nowSec: number,
    onLog: (msg: string, type: 'combat' | 'info' | 'death' | 'harvest') => void,
    skillBonuses?: SkillTreeBonuses,
    world?: WorldManager
  ): { finalDamage: number; reaction: ElementalReactionResult | null } {
    const safeBase = Math.max(1, Math.round(baseDamage));
    const existingAura =
      mob.elementalAura && nowSec < mob.elementalAura.expiresAtSec
        ? mob.elementalAura.element
        : null;
    const isFrozen = (mob.frozenUntilSec ?? 0) > nowSec;
    const currentPoisonStacks = mob.poisonStacks ?? 0;

    const reaction = resolveElementalReaction(
      existingAura,
      element,
      currentPoisonStacks,
      isFrozen
    );

    // Sem reação -> aplica/renova aura e efeito inato do elemento
    if (!reaction) {
      mob.elementalAura = {
        element,
        appliedAtSec: nowSec,
        expiresAtSec: nowSec + ELEMENTAL_AURA_DURATION_SEC,
      };
      if (element === 'fire') {
        mob.burnUntilSec = nowSec + BURN_DURATION_SEC;
        if (!mob.burnNextTickSec || mob.burnNextTickSec <= nowSec) {
          mob.burnNextTickSec = nowSec + DOT_TICK_INTERVAL_SEC;
        }
        mob.burnDamagePerTick = Math.max(
          3,
          Math.min(MAX_DOT_DAMAGE_PER_TICK, Math.round(safeBase * 0.16))
        );
      } else if (element === 'poison') {
        mob.poisonStacks = Math.min(MAX_POISON_STACKS, currentPoisonStacks + 1);
        mob.poisonUntilSec = nowSec + POISON_DURATION_SEC;
        if (!mob.poisonNextTickSec || mob.poisonNextTickSec <= nowSec) {
          mob.poisonNextTickSec = nowSec + DOT_TICK_INTERVAL_SEC;
        }
        mob.poisonDamagePerTick = Math.max(
          2,
          Math.min(MAX_DOT_DAMAGE_PER_TICK, Math.round(safeBase * 0.12))
        );
      } else if (element === 'ice') {
        mob.slowUntilSec = Math.max(mob.slowUntilSec ?? 0, nowSec + 2.5);
        mob.slowFactor = Math.min(mob.slowFactor ?? 1.0, 0.78);
      }
      return { finalDamage: safeBase, reaction: null };
    }

    // Consome a aura ao reagir (impede reação dupla instantânea)
    if (reaction.consumesAura) {
      mob.elementalAura = null;
    }
    if (reaction.isShatter) {
      mob.frozenUntilSec = 0;
    }
    if (reaction.consumePoisonStacks) {
      mob.poisonStacks = 0;
      mob.poisonUntilSec = 0;
      mob.poisonNextTickSec = 0;
    }

    const reactionMult = player.progression?.draftBonuses?.elementalReactionMult ?? 1.0;
    const finalDamage = Math.max(
      1,
      Math.round((safeBase * reaction.damageMultiplier + reaction.bonusDamage) * reactionMult)
    );

    SoundManager.playElementalReaction(reaction.id);
    this.spawnSparks(mob.renderX + 0.5, mob.renderY + 0.4, reaction.color, 10, nowSec);
    this.onCombatJuice?.({
      kind: 'reaction',
      intensity: reaction.isShatter ? 7.2 : 5.2,
      hitstopSec: reaction.isShatter ? 0.055 : 0.04,
      color: reaction.color,
    });

    this.addFloatingText(
      mob.renderX + 0.5,
      mob.renderY - 0.65,
      `${reaction.icon} ${reaction.name}!`,
      reaction.color,
      nowSec
    );
    onLog(
      `${reaction.icon} Reação Elemental [${reaction.namePt}] em ${mob.def.name}!`,
      'combat'
    );
    this.onElementalReaction?.(reaction, mob);

    // 1) Congelamento: 2.2s de imobilização em mob comum / Slow 50% em Boss
    if (reaction.freezeSecMob && reaction.freezeSecMob > 0) {
      if (mob.def.isBoss) {
        const slowPct = reaction.bossSlowPct ?? 0.5;
        mob.slowUntilSec = Math.max(mob.slowUntilSec ?? 0, nowSec + (reaction.bossSlowSec ?? 3.5));
        mob.slowFactor = Math.min(mob.slowFactor ?? 1.0, Math.max(0.35, 1 - slowPct));
        this.addFloatingText(mob.renderX + 0.5, mob.renderY - 0.9, '🧊 SLOW -50%', '#67e8f9', nowSec);
      } else {
        mob.frozenUntilSec = Math.max(mob.frozenUntilSec ?? 0, nowSec + reaction.freezeSecMob);
        mob.isMoving = false;
        mob.isAimingRanged = false;
      }
    }

    // 2) Supercondutor: -40% defesa por 6s
    if (reaction.defenseDebuffSec && reaction.defenseDebuffSec > 0) {
      mob.defenseDebuffUntilSec = Math.max(
        mob.defenseDebuffUntilSec ?? 0,
        nowSec + reaction.defenseDebuffSec
      );
    }

    // 3) Sobrecarga: Knockback seguro respeitando paredes
    if (reaction.knockbackTiles && reaction.knockbackTiles > 0) {
      this.applyKnockback(mob, player.tileX, player.tileY, reaction.knockbackTiles, world);
    }

    // 4) Cristalização: +15% MaxHP em escudo elemental temporário para o jogador
    if (reaction.shieldMaxHpPct && reaction.shieldMaxHpPct > 0) {
      const shieldGain = Math.max(12, Math.round(player.survival.maxHp * reaction.shieldMaxHpPct));
      const shieldCap = Math.max(30, Math.round(player.survival.maxHp * 0.5));
      this.playerElementalShieldHp = Math.min(shieldCap, this.playerElementalShieldHp + shieldGain);
      this.playerElementalShieldRemainingSec = Math.max(
        this.playerElementalShieldRemainingSec,
        reaction.shieldDurationSec ?? 10.0
      );
      this.addFloatingText(
        player.renderX + 0.5,
        player.renderY - 0.55,
        `🛡️ +${shieldGain} CRISTAL`,
        '#facc15',
        nowSec
      );
    }

    // 5) Efeitos em Área (Sobrecarga, Combustão Tóxica, Supercondutor, Contágio, Redemoinho) — NUNCA dispara reação recursiva
    const aoeRadius = reaction.aoeRadius ?? reaction.swirlRadius ?? reaction.spreadPoisonRadius ?? 0;
    if (aoeRadius > 0) {
      const aoeDmg = Math.max(1, Math.round(safeBase * (reaction.aoeDamageRatio ?? 0.6)));
      const spreadStacks = Math.max(1, currentPoisonStacks);
      for (const other of Array.from(mobManager.mobs.values())) {
        if (other.uid === mob.uid || other.isLootSlime) continue;
        if (
          other.z !== mob.z ||
          (other.buildingFloor ?? 0) !== (mob.buildingFloor ?? 0) ||
          (other.wellId ?? null) !== (mob.wellId ?? null) ||
          (other.dungeonFloor ?? 0) !== (mob.dungeonFloor ?? 0)
        ) {
          continue;
        }
        const dist = Math.hypot(other.renderX - mob.renderX, other.renderY - mob.renderY);
        if (dist <= aoeRadius) {
          if (other.def.id === 'training_dummy') {
            other.currentHp = Math.max(1, other.currentHp - aoeDmg);
          } else {
            other.currentHp -= aoeDmg;
          }
          other.hitFlashUntilSec = nowSec + 0.11;
          other.isAggro = true;
          this.addFloatingText(
            other.renderX + 0.5,
            other.renderY - 0.25,
            `${reaction.icon} -${aoeDmg}`,
            reaction.color,
            nowSec
          );

          if (reaction.knockbackTiles && reaction.knockbackTiles > 0) {
            this.applyKnockback(other, mob.tileX, mob.tileY, 1, world);
          }

          if (reaction.defenseDebuffSec && reaction.defenseDebuffSec > 0) {
            other.defenseDebuffUntilSec = Math.max(
              other.defenseDebuffUntilSec ?? 0,
              nowSec + reaction.defenseDebuffSec
            );
          }

          // Contágio: espalha veneno para mobs próximos
          if (reaction.spreadPoisonRadius) {
            other.poisonStacks = Math.min(
              MAX_POISON_STACKS,
              (other.poisonStacks ?? 0) + spreadStacks
            );
            other.poisonUntilSec = Math.max(other.poisonUntilSec ?? 0, nowSec + POISON_DURATION_SEC);
            if (!other.poisonNextTickSec || other.poisonNextTickSec <= nowSec) {
              other.poisonNextTickSec = nowSec + DOT_TICK_INTERVAL_SEC;
            }
            other.poisonDamagePerTick = Math.max(
              other.poisonDamagePerTick ?? 0,
              mob.poisonDamagePerTick ?? Math.max(3, Math.round(safeBase * 0.12))
            );
            if (!other.elementalAura || nowSec >= other.elementalAura.expiresAtSec) {
              other.elementalAura = {
                element: 'poison',
                appliedAtSec: nowSec,
                expiresAtSec: nowSec + ELEMENTAL_AURA_DURATION_SEC * 0.75,
              };
            }
          }

          // Redemoinho: espalha o elemento absorvido em 3 tiles sem disparar reação recursiva
          if (reaction.swirlSpreadElement) {
            if (!other.elementalAura || nowSec >= other.elementalAura.expiresAtSec) {
              other.elementalAura = {
                element: reaction.swirlSpreadElement,
                appliedAtSec: nowSec,
                expiresAtSec: nowSec + ELEMENTAL_AURA_DURATION_SEC * 0.75,
              };
            }
            if (reaction.swirlSpreadElement === 'poison') {
              other.poisonStacks = Math.min(MAX_POISON_STACKS, (other.poisonStacks ?? 0) + 1);
              other.poisonUntilSec = Math.max(other.poisonUntilSec ?? 0, nowSec + POISON_DURATION_SEC);
              if (!other.poisonNextTickSec || other.poisonNextTickSec <= nowSec) {
                other.poisonNextTickSec = nowSec + DOT_TICK_INTERVAL_SEC;
              }
              other.poisonDamagePerTick = Math.max(
                other.poisonDamagePerTick ?? 0,
                Math.max(3, Math.round(safeBase * 0.1))
              );
            } else if (reaction.swirlSpreadElement === 'fire') {
              other.burnUntilSec = Math.max(other.burnUntilSec ?? 0, nowSec + 3.0);
              if (!other.burnNextTickSec || other.burnNextTickSec <= nowSec) {
                other.burnNextTickSec = nowSec + DOT_TICK_INTERVAL_SEC;
              }
              other.burnDamagePerTick = Math.max(
                other.burnDamagePerTick ?? 0,
                Math.max(3, Math.round(safeBase * 0.14))
              );
            }
          }

          if (other.currentHp <= 0 && other.def.id !== 'training_dummy') {
            this.handleMobDeath(other, player, mobManager, nowSec, onLog, skillBonuses);
          }
        }
      }
    }

    // 6) Eletrificado: corrente elétrica salta para até 3 mobs próximos sem recursão
    if (reaction.chainTargets && reaction.chainRadius) {
      const candidates: Array<{ mob: MobInstance; dist: number }> = [];
      for (const other of mobManager.mobs.values()) {
        if (other.uid === mob.uid || other.isLootSlime) continue;
        if (
          other.z !== mob.z ||
          (other.buildingFloor ?? 0) !== (mob.buildingFloor ?? 0) ||
          (other.wellId ?? null) !== (mob.wellId ?? null) ||
          (other.dungeonFloor ?? 0) !== (mob.dungeonFloor ?? 0)
        ) {
          continue;
        }
        const dist = Math.hypot(other.renderX - mob.renderX, other.renderY - mob.renderY);
        if (dist <= reaction.chainRadius) {
          candidates.push({ mob: other, dist });
        }
      }
      candidates.sort((a, b) => a.dist - b.dist);
      const chainDmg = Math.max(1, Math.round(safeBase * (reaction.chainDamageRatio ?? 0.6)));
      let prevX = mob.renderX;
      let prevY = mob.renderY;
      for (let i = 0; i < Math.min(reaction.chainTargets, candidates.length); i++) {
        const target = candidates[i].mob;
        if (!mobManager.mobs.has(target.uid)) continue;
        if (target.def.id === 'training_dummy') {
          target.currentHp = Math.max(1, target.currentHp - chainDmg);
        } else {
          target.currentHp -= chainDmg;
        }
        target.hitFlashUntilSec = nowSec + 0.11;
        target.isAggro = true;
        this.addProjectile('spark', prevX, prevY, target.renderX, target.renderY, mob.z, '#c084fc', nowSec, 0.22);
        this.addFloatingText(target.renderX + 0.5, target.renderY - 0.25, `⚡ -${chainDmg}`, '#c084fc', nowSec);
        prevX = target.renderX;
        prevY = target.renderY;
        if (target.currentHp <= 0 && target.def.id !== 'training_dummy') {
          this.handleMobDeath(target, player, mobManager, nowSec, onLog, skillBonuses);
        }
      }
    }

    return { finalDamage, reaction };
  }

  /**
   * Atualiza temporizadores elementais, DoTs finitos (Queimadura/Veneno), Congelamento e aura de Água
   * em mobs pisando em água (world.wellDungeon.isWaterAt e água do Overworld).
   * REGRA ANTI-LOOP: máximo 1 tick por DoT por frame, sem jamais reaplicar aura ou chamar applyElementalHit.
   */
  private tickElementalEffects(
    dt: number,
    player: Player,
    mobManager: MobManager,
    nowSec: number,
    onLog: (msg: string, type: 'combat' | 'info' | 'death' | 'harvest') => void,
    world?: WorldManager,
    skillBonuses?: SkillTreeBonuses
  ) {
    const safeDt = Math.max(0, Math.min(0.1, dt));
    if (this.playerElementalShieldRemainingSec > 0) {
      this.playerElementalShieldRemainingSec = Math.max(0, this.playerElementalShieldRemainingSec - safeDt);
      if (this.playerElementalShieldRemainingSec <= 0) {
        this.playerElementalShieldHp = 0;
      }
    }

    const playerWellId = player.activeWellId ?? null;
    const playerDungeonFloor = player.dungeonFloor ?? 0;

    for (const mob of Array.from(mobManager.mobs.values())) {
      if (!mobManager.mobs.has(mob.uid)) continue;

      // 1) Aura de Água ambiental para mobs pisando em água (Poço ou Overworld)
      if (
        world &&
        (mob.wellId ?? null) === playerWellId &&
        (mob.dungeonFloor ?? 0) === playerDungeonFloor
      ) {
        let inWater = false;
        if (mob.wellId && (mob.dungeonFloor ?? 0) > 0) {
          const footX = Math.floor(mob.renderX + 0.5);
          const footY = Math.floor(mob.renderY + 0.85);
          inWater =
            world.wellDungeon.isWaterAt(mob.wellId, mob.dungeonFloor!, footX, footY) ||
            world.wellDungeon.isWaterAt(mob.wellId, mob.dungeonFloor!, mob.tileX, mob.tileY);
        } else if (!mob.wellId && (mob.dungeonFloor ?? 0) === 0) {
          const tile = world.getTile(mob.tileX, mob.tileY, mob.z);
          inWater =
            tile === TileType.WATER ||
            tile === TileType.DEEP_WATER ||
            tile === TileType.WATERFALL;
        }
        if (inWater && (!mob.elementalAura || mob.elementalAura.element === 'water' || nowSec >= mob.elementalAura.expiresAtSec)) {
          mob.elementalAura = {
            element: 'water',
            appliedAtSec: nowSec,
            expiresAtSec: nowSec + 6.0,
          };
        }
      }

      // 2) Expiração limpa de aura e debuffs
      if (mob.elementalAura && nowSec >= mob.elementalAura.expiresAtSec) {
        mob.elementalAura = null;
      }
      if ((mob.frozenUntilSec ?? 0) > 0 && nowSec >= (mob.frozenUntilSec ?? 0)) {
        mob.frozenUntilSec = 0;
      }
      if ((mob.slowUntilSec ?? 0) > 0 && nowSec >= (mob.slowUntilSec ?? 0)) {
        mob.slowUntilSec = 0;
        mob.slowFactor = 1.0;
      }
      if ((mob.defenseDebuffUntilSec ?? 0) > 0 && nowSec >= (mob.defenseDebuffUntilSec ?? 0)) {
        mob.defenseDebuffUntilSec = 0;
      }

      // 3) DoT de Queimadura (Fogo) — finito, 1 tick por segundo, nunca dispara reações
      if ((mob.burnUntilSec ?? 0) > 0) {
        if (nowSec >= mob.burnUntilSec!) {
          mob.burnUntilSec = 0;
          mob.burnNextTickSec = 0;
        } else if (nowSec >= (mob.burnNextTickSec ?? 0)) {
          mob.burnNextTickSec = nowSec + DOT_TICK_INTERVAL_SEC;
          const tickDmg = Math.max(2, Math.min(MAX_DOT_DAMAGE_PER_TICK, Math.round(mob.burnDamagePerTick ?? 6)));
          if (mob.def.id === 'training_dummy') {
            mob.currentHp = Math.max(1, mob.currentHp - tickDmg);
          } else {
            mob.currentHp -= tickDmg;
          }
          this.addFloatingText(mob.renderX + 0.5, mob.renderY - 0.35, `🔥 -${tickDmg}`, ELEMENT_META.fire.color, nowSec);
          if (mob.currentHp <= 0 && mob.def.id !== 'training_dummy') {
            this.handleMobDeath(mob, player, mobManager, nowSec, onLog, skillBonuses);
            continue;
          }
        }
      }

      // 4) DoT de Veneno (acúmulos 1..5) — finito, 1 tick por segundo, nunca dispara reações
      if ((mob.poisonStacks ?? 0) > 0 && (mob.poisonUntilSec ?? 0) > 0) {
        if (nowSec >= mob.poisonUntilSec!) {
          mob.poisonStacks = 0;
          mob.poisonUntilSec = 0;
          mob.poisonNextTickSec = 0;
        } else if (nowSec >= (mob.poisonNextTickSec ?? 0)) {
          mob.poisonNextTickSec = nowSec + DOT_TICK_INTERVAL_SEC;
          const stacks = Math.max(1, Math.min(MAX_POISON_STACKS, mob.poisonStacks ?? 1));
          const tickDmg = Math.max(
            2,
            Math.min(MAX_DOT_DAMAGE_PER_TICK, Math.round((mob.poisonDamagePerTick ?? 4) * stacks))
          );
          if (mob.def.id === 'training_dummy') {
            mob.currentHp = Math.max(1, mob.currentHp - tickDmg);
          } else {
            mob.currentHp -= tickDmg;
          }
          this.addFloatingText(
            mob.renderX + 0.5,
            mob.renderY - 0.48,
            `☠️ -${tickDmg}${stacks > 1 ? ` (x${stacks})` : ''}`,
            ELEMENT_META.poison.color,
            nowSec
          );
          if (mob.currentHp <= 0 && mob.def.id !== 'training_dummy') {
            this.handleMobDeath(mob, player, mobManager, nowSec, onLog, skillBonuses);
            continue;
          }
        }
      } else if ((mob.poisonStacks ?? 0) > 0 && (mob.poisonUntilSec ?? 0) <= 0) {
        mob.poisonStacks = 0;
      }
    }
  }

  private detonatePlayerAoeProjectile(
    proj: CombatProjectile,
    player: Player,
    mobManager: MobManager,
    nowSec: number,
    onLog: (msg: string, type: 'combat' | 'info' | 'death' | 'harvest') => void,
    skillBonuses?: SkillTreeBonuses,
    world?: WorldManager
  ) {
    const cx = proj.x ?? proj.targetX;
    const cy = proj.y ?? proj.targetY;
    const radius = proj.aoeRadius ?? 2.2;
    const dmg = Math.max(1, Math.round(proj.damage ?? 18));
    const projEl: ElementType | null =
      proj.element ??
      (proj.kind === 'fireball' ? 'fire' : proj.kind === 'ice_shard' ? 'ice' : null);
    SoundManager.playThunder();
    this.spawnSparks(cx, cy, proj.color || '#f97316', 12, nowSec);
    this.onCombatJuice?.({ kind: 'reaction', intensity: 5.5, hitstopSec: 0.035, color: proj.color || '#f97316' });
    this.addFloatingText(cx, cy - 0.3, '🔥 EXPLOSÃO!', '#f97316', nowSec);
    for (const m of Array.from(mobManager.mobs.values())) {
      if (!mobManager.mobs.has(m.uid)) continue;
      if ((m.wellId ?? null) !== (proj.wellId ?? null) || (m.dungeonFloor ?? 0) !== (proj.dungeonFloor ?? 0)) {
        continue;
      }
      if (Math.hypot(m.renderX + 0.5 - cx, m.renderY + 0.5 - cy) <= radius) {
        let hitDmg = dmg;
        if (projEl) {
          const elemRes = this.applyElementalHit(m, projEl, dmg, player, mobManager, nowSec, onLog, skillBonuses, world);
          hitDmg = elemRes.finalDamage;
        }
        if (m.def.id === 'training_dummy') {
          m.currentHp = Math.max(1, m.currentHp - hitDmg);
        } else {
          m.currentHp -= hitDmg;
        }
        m.hitFlashUntilSec = nowSec + 0.11;
        m.isAggro = true;
        this.setTarget(m.uid);
        this.registerCombatCombo(nowSec);
        this.applyLifesteal(player, hitDmg, nowSec);
        this.addFloatingText(m.renderX + 0.5, m.renderY - 0.3, `-${hitDmg}`, '#ef4444', nowSec);
        if (m.currentHp <= 0 && m.def.id !== 'training_dummy') {
          this.handleMobDeath(m, player, mobManager, nowSec, onLog, skillBonuses);
        }
      }
    }
  }

  // Gerencia transições de fase por HP%, habilidades únicas por elemento e ataques AoE telegrafados dos Chefes (C.6)
  private updateBossMechanics(
    mob: MobInstance,
    player: Player,
    mobManager: MobManager,
    nowSec: number,
    onLog: (msg: string, type: 'combat' | 'info' | 'death' | 'harvest') => void,
    isShieldWallActive: boolean,
    world?: WorldManager
  ) {
    const applyElementalArenaSkill = (triggerReason: 'phase' | 'periodic' | 'detonate', hitPlayerOnAoe: boolean) => {
      const wellId = mob.wellId;
      const dFloor = mob.dungeonFloor ?? 0;
      const el = mob.def.bossElement;
      const phase = mob.bossPhase || 1;
      const effectiveElement =
        el === 'cataclysm' ? (phase % 2 === 1 ? 'frost' : 'fire') : el;

      if (effectiveElement === 'frost') {
        if (world && wellId && dFloor > 0) {
          const frozen = world.wellDungeon.freezeArenaZone(wellId, dFloor, player.tileX, player.tileY, 5, 10);
          if (frozen > 0) {
            world.visualVersion++;
          }
        }
        this.addFloatingText(player.renderX + 0.5, player.renderY - 0.65, '❄ CHÃO CONGELADO!', '#38bdf8', nowSec);
        if (triggerReason !== 'detonate') {
          onLog(`❄️ ${mob.def.name} congelou o chão da arena — cuidado ao escorregar!`, 'combat');
        }
        if (wellId && dFloor > 0) {
          const baseDmg = Math.max(6, Math.round(mob.def.damage[0] * 0.72));
          for (const vxOff of [-2.4, 0, 2.4]) {
            this.addGravityProjectile({
              kind: 'ice_shard',
              x: mob.renderX + 0.5,
              y: mob.renderY + 0.3,
              vx: vxOff + (player.tileX > mob.tileX ? 1.5 : -1.5),
              vy: -6.2,
              gravity: 13.5,
              z: player.z,
              color: '#38bdf8',
              nowSec,
              durationSec: 2.2,
              fromMob: true,
              damage: baseDmg,
              hitRadius: 0.55,
              wellId,
              dungeonFloor: dFloor,
            });
          }
        }
        if (hitPlayerOnAoe) {
          player.survival.temperature = Math.max(-15, player.survival.temperature - 6);
        }
      } else if (effectiveElement === 'fire') {
        if (world && wellId && dFloor > 0) {
          let cracked = 0;
          for (let ox = -2; ox <= 2; ox++) {
            const tx = player.tileX + ox;
            const ty = Math.floor(player.renderY + 1.04);
            if (world.wellDungeon.triggerCrumble(wellId, dFloor, tx, ty, 0)) cracked++;
          }
          if (cracked > 0) world.visualVersion++;
          const baseDmg = Math.max(7, Math.round(mob.def.damage[0] * 0.8));
          for (const vxOff of [-3.2, 0, 3.2]) {
            this.addGravityProjectile({
              kind: 'fireball',
              x: mob.renderX + 0.5,
              y: mob.renderY + 0.25,
              vx: vxOff + (player.tileX > mob.tileX ? 1.8 : -1.8),
              vy: -7.0,
              gravity: 13.5,
              z: player.z,
              color: '#f97316',
              nowSec,
              durationSec: 2.3,
              fromMob: true,
              damage: baseDmg,
              hitRadius: 0.58,
              wellId,
              dungeonFloor: dFloor,
            });
          }
        }
        if (hitPlayerOnAoe) {
          player.survival.temperature = Math.min(45, player.survival.temperature + 8);
        }
        this.addFloatingText(player.renderX + 0.5, player.renderY - 0.65, '🔥 ERUPÇÃO DE MAGMA!', '#f97316', nowSec);
      } else if (effectiveElement === 'poison') {
        if (hitPlayerOnAoe || triggerReason === 'periodic') {
          player.survival.consumeStamina(18);
          this.addFloatingText(player.renderX + 0.5, player.renderY - 0.65, '🧪 NÉVOA CORROSIVA (-18 STA)', '#84cc16', nowSec);
        }
        if (wellId && dFloor > 0) {
          const dir = player.tileX >= mob.tileX ? 1 : -1;
          for (const spd of [2.6, 4.8]) {
            this.addGravityProjectile({
              kind: 'spark',
              x: mob.renderX + 0.5,
              y: mob.renderY + 0.4,
              vx: dir * spd,
              vy: -5.4,
              gravity: 13.5,
              z: player.z,
              color: '#84cc16',
              nowSec,
              durationSec: 2.1,
              fromMob: true,
              damage: Math.max(5, Math.round(mob.def.damage[0] * 0.68)),
              hitRadius: 0.54,
              wellId,
              dungeonFloor: dFloor,
            });
          }
        }
      } else if (effectiveElement === 'necrotic') {
        if (hitPlayerOnAoe) {
          player.survival.mp = Math.max(0, player.survival.mp - 12);
          mob.currentHp = Math.min(mob.def.maxHp, mob.currentHp + 25);
          this.addFloatingText(mob.renderX + 0.5, mob.renderY - 0.5, '+25 HP SIFÃO', '#c084fc', nowSec);
        } else if (triggerReason !== 'detonate') {
          // Teleporte sombrio para o lado oposto dentro da arena
          const offsetX = player.tileX > mob.tileX ? 4 : -4;
          const destX = player.tileX + offsetX;
          const destY = mob.tileY;
          const canBlink =
            wellId && dFloor > 0 && world
              ? world.wellDungeon.isWalkable(wellId, dFloor, destX, destY)
              : world ? !world.isSolid(destX, destY, mob.z) : true;
          if (canBlink) {
            mob.tileX = destX;
            mob.tileY = destY;
            mob.renderX = destX;
            mob.renderY = destY;
            mob.targetTileX = destX;
            mob.targetTileY = destY;
            mob.isMoving = false;
            this.addFloatingText(mob.renderX + 0.5, mob.renderY - 0.5, '🌑 PASSO SOMBRIO!', '#c084fc', nowSec);
          }
        }
      }
    };

    // 1. Detonar ataque AoE telegrafado quando expirar
    if (mob.telegraphStartWorldSec !== undefined && mob.telegraphDurationSec !== undefined) {
      const elapsed = Math.max(0, nowSec - mob.telegraphStartWorldSec);
      if (elapsed >= mob.telegraphDurationSec) {
        const tx = mob.telegraphX ?? mob.tileX;
        const ty = mob.telegraphY ?? mob.tileY;
        const radius = mob.telegraphRadius ?? mob.def.aoeRadius ?? 2.5;
        mob.telegraphStartWorldSec = undefined;
        mob.telegraphDurationSec = undefined;
        mob.telegraphUntilSec = undefined;

        const dist = Math.hypot(player.tileX - tx, player.tileY - ty);
        if (dist <= radius) {
          const mult = mob.def.isWorldBoss ? 1.45 : 1.25;
          const draftDefReduction = Math.round((player.progression.draftBonuses?.flatDefenseBonus || 0) * 0.5);
          let aoeDmg = Math.max(2, Math.round(mob.def.damage[1] * mult) - draftDefReduction);
          if (isShieldWallActive) {
            aoeDmg = Math.max(2, Math.round(aoeDmg * 0.35));
          }

          aoeDmg = this.absorbWithElementalShield(aoeDmg, player, nowSec);
          const isDead = aoeDmg > 0 ? player.survival.takeDamage(aoeDmg) : false;
          SoundManager.playHit();
          if (aoeDmg > 0) {
            this.addFloatingText(player.renderX + 0.5, player.renderY - 0.3, `💥 -${aoeDmg} AoE`, '#f97316', nowSec);
            this.spawnSparks(player.renderX + 0.5, player.renderY + 0.4, '#f97316', 10, nowSec);
            this.onCombatJuice?.({
              kind: 'player_hit',
              intensity: Math.min(10, 5.5 + aoeDmg * 0.14),
              hitstopSec: 0.045,
              color: '#f97316',
            });
            onLog(`💥 Golpe Elemental de ${mob.def.name} atingiu você (-${aoeDmg} HP)!`, 'combat');
          }

          applyElementalArenaSkill('detonate', true);

          if (isDead) {
            this.handlePlayerDeath(player, mob, nowSec, onLog, world, mobManager);
            return;
          }
        } else {
          this.addFloatingText(player.renderX + 0.5, player.renderY - 0.4, 'ESQUIVOU!', '#34d399', nowSec);
        }
      }
    }

    // 2. Transições de Fase por HP%
    const hpRatio = mob.currentHp / Math.max(1, mob.def.maxHp);
    const minionMap: Record<string, string> = {
      boss_crypt_lich: 'cave_skeleton',
      boss_frost_giant: 'wild_wolf',
      boss_sand_leviathan: 'desert_outlaw',
      boss_swamp_hydra: 'giant_spider',
      world_boss_ignis: 'corsair_renegade',
      boss_poco_verde: 'giant_spider',
      boss_poco_deserto: 'poco_dune_scarab',
      boss_poco_pantano: 'abyss_crawler',
      boss_poco_tundra: 'poco_frost_mite',
      boss_poco_cripta: 'poco_frost_wraith',
      boss_poco_vulcao: 'poco_magma_hound',
      boss_poco_cristal: 'poco_frost_mite',
      boss_poco_ruinas: 'poco_dune_stalker',
      boss_poco_rubi: 'poco_magma_hound',
      boss_poco_coracao: 'abyss_crawler',
    };
    const minionId = minionMap[mob.mobId] || 'cave_skeleton';
    const spawnMinionSafe = (ox: number, oy: number) => {
      let mx = mob.tileX + ox;
      let my = mob.tileY + oy;
      if (mob.wellId && (mob.dungeonFloor ?? 0) > 0 && world) {
        if (!world.wellDungeon.isWalkable(mob.wellId, mob.dungeonFloor!, mx, my)) {
          mx = mob.tileX;
          my = mob.tileY;
        }
      } else if (world && world.isSolid(mx, my, mob.z)) {
        mx = mob.tileX;
        my = mob.tileY;
      }
      mobManager.createMob(minionId, mx, my, mob.z, {
        wellId: mob.wellId ?? null,
        dungeonFloor: mob.dungeonFloor ?? 0,
        spawnBiomeId: mob.spawnBiomeId,
      });
    };

    const scheduleTelegraph = (durationSec: number) => {
      mob.lastSpecialSkillSec = nowSec;
      mob.telegraphStartWorldSec = nowSec;
      mob.telegraphDurationSec = durationSec;
      mob.telegraphUntilSec = nowSec + durationSec;
      mob.telegraphX = player.tileX;
      mob.telegraphY = player.tileY;
      mob.telegraphRadius = mob.def.aoeRadius || 2.5;
      mob.telegraphColor =
        mob.def.bossElement === 'frost'
          ? '#38bdf8'
          : mob.def.bossElement === 'poison'
          ? '#84cc16'
          : mob.def.bossElement === 'necrotic'
          ? '#a855f7'
          : '#ef4444';
      this.addFloatingText(player.tileX + 0.5, player.tileY - 0.4, '⚠ ÁREA ELEMENTAL!', '#fbbf24', nowSec);
    };

    if (mob.def.isWorldBoss) {
      if ((mob.bossPhase || 1) < 2 && hpRatio <= 0.75) {
        mob.bossPhase = 2;
        SoundManager.playPeriodTransition();
        spawnMinionSafe(1, 0);
        applyElementalArenaSkill('phase', false);
        onLog(`🐉 ${mob.def.name} entrou na FASE 2: Asas do Cataclismo!`, 'combat');
        this.addFloatingText(mob.renderX + 0.5, mob.renderY - 0.6, '★ FASE 2!', '#facc15', nowSec);
        scheduleTelegraph(1.5);
      }
      if ((mob.bossPhase || 1) < 3 && hpRatio <= 0.5) {
        mob.bossPhase = 3;
        SoundManager.playPeriodTransition();
        spawnMinionSafe(-1, 1);
        spawnMinionSafe(1, -1);
        applyElementalArenaSkill('phase', false);
        onLog(`🐉 ${mob.def.name} entrou na FASE 3: Tormenta Dracônica!`, 'combat');
        this.addFloatingText(mob.renderX + 0.5, mob.renderY - 0.6, '★★ FASE 3!', '#f97316', nowSec);
        scheduleTelegraph(1.4);
      }
      if ((mob.bossPhase || 1) < 4 && hpRatio <= 0.25) {
        mob.bossPhase = 4;
        mob.enraged = true;
        SoundManager.playPeriodTransition();
        spawnMinionSafe(0, 1);
        applyElementalArenaSkill('phase', false);
        onLog(`🔥 ${mob.def.name} entrou na FASE 4 FINAL (FÚRIA ANCESTRAL)!`, 'death');
        this.addFloatingText(mob.renderX + 0.5, mob.renderY - 0.6, '☠ FASE 4 FINAL!', '#ef4444', nowSec);
        scheduleTelegraph(1.3);
      }
    } else {
      if ((mob.bossPhase || 1) < 2 && hpRatio <= 0.65) {
        mob.bossPhase = 2;
        SoundManager.playPeriodTransition();
        spawnMinionSafe(1, 0);
        applyElementalArenaSkill('phase', false);
        onLog(`👑 ${mob.def.name} entrou na FASE 2 e ativou seu poder elemental!`, 'combat');
        this.addFloatingText(mob.renderX + 0.5, mob.renderY - 0.6, '★ FASE 2!', '#facc15', nowSec);
        scheduleTelegraph(1.5);
      }
      if ((mob.bossPhase || 1) < 3 && hpRatio <= 0.3) {
        mob.bossPhase = 3;
        mob.enraged = true;
        SoundManager.playPeriodTransition();
        spawnMinionSafe(-1, 0);
        spawnMinionSafe(0, 1);
        applyElementalArenaSkill('phase', false);
        onLog(`👑 ${mob.def.name} entrou na FASE 3 FINAL (ENFURECIDO)!`, 'death');
        this.addFloatingText(mob.renderX + 0.5, mob.renderY - 0.6, '☠ FASE 3 FINAL!', '#ef4444', nowSec);
        scheduleTelegraph(1.4);
      }
    }

    // 3. Disparo periódico de habilidade elemental de terreno + AoE telegrafado enquanto em combate
    if (mob.isAggro) {
      if (nowSec - (mob.lastTerrainSkillSec ?? -999) >= 6.4) {
        mob.lastTerrainSkillSec = nowSec;
        applyElementalArenaSkill('periodic', false);
      }
      if (mob.telegraphStartWorldSec === undefined) {
        const phase = mob.bossPhase || 1;
        const cooldown = phase >= 3 ? 4.2 : phase === 2 ? 5.6 : 7.5;
        const sinceLast = (nowSec - (mob.lastSpecialSkillSec || 0) + 480) % 480;
        if (sinceLast >= cooldown) {
          scheduleTelegraph(1.45);
        }
      }
    }
  }

  // Executa ataque do jogador com escalonamento de Força e Perícia de Espada/Machado
  private executePlayerAttack(
    player: Player,
    targetMob: MobInstance,
    mobManager: MobManager,
    nowSec: number,
    onLog: (msg: string, type: 'combat' | 'info' | 'death' | 'harvest') => void,
    skillBonuses?: SkillTreeBonuses,
    world?: WorldManager
  ) {
    player.survival.consumeStamina(3);

    const equippedWeapon = player.equipment.weapon || player.getEquippedItem();
    let minDmg = 2;
    let maxDmg = 5;
    let skillType = 'sword';

    if (equippedWeapon && ITEMS[equippedWeapon.itemId]?.damage) {
      const dmg = ITEMS[equippedWeapon.itemId].damage!;
      minDmg = dmg[0];
      maxDmg = dmg[1];
      if (ITEMS[equippedWeapon.itemId].toolType === 'axe' || equippedWeapon.itemId === 'battle_axe') {
        skillType = 'axe';
      }
    }

    // Treina a skill de combate pelo uso contínuo (estilo Tibia)
    const leveledSkill = player.progression.addCombatSkillUse(skillType);
    if (leveledSkill) {
      onLog(`Sua perícia em ${player.progression.combatSkills[skillType].name} subiu para o nível ${player.progression.combatSkills[skillType].level}!`, 'info');
    }

    // Escala de Dano: Base + Bônus de Força + Nível da Skill + Buff Temporário de Run + Matriz 8x8 + Draft Roguelike
    const draftBonuses = player.progression.draftBonuses;
    const strBonus = (player.progression.stats.strength - 10) * 0.8;
    const skillBonus = (player.progression.combatSkills[skillType]?.level || 10) * 0.4;
    const tempAtkBonus = (player.tempRunUpgrades?.bonusAttack || 0) + (draftBonuses?.flatAttackBonus || 0);
    const atkMult = skillBonuses?.attackDamageMult ?? 1;
    const totalCritChance = (skillBonuses?.critChanceBonus ?? 0) + (draftBonuses?.critChanceBonus ?? 0);
    const isCrit = totalCritChance > 0 && Math.random() < totalCritChance;
    const rawDmg = (Math.floor(Math.random() * (maxDmg - minDmg + 1)) + minDmg + strBonus + skillBonus + tempAtkBonus) * atkMult * (isCrit ? 1.75 : 1);
    const shredPct = (targetMob.defenseDebuffUntilSec ?? 0) > nowSec ? 0.4 : 0;
    const effectiveDefense = Math.round(targetMob.def.defense * (1 - shredPct));
    let finalDmg = Math.max(1, Math.round(rawDmg - effectiveDefense));

    const isHit = Math.random() > 0.1;
    if (!isHit) {
      this.addFloatingText(targetMob.renderX + 0.5, targetMob.renderY - 0.2, 'MISS', '#9ca3af', nowSec);
      onLog(`Você tentou atacar ${targetMob.def.name}, mas errou o golpe!`, 'combat');
      return;
    }

    // Afinidade elemental da arma equipada (inclui Estilhaço 2.0x se Terra + Congelado)
    const weaponElement = inferWeaponElement(equippedWeapon?.itemId);
    if (weaponElement) {
      const elemRes = this.applyElementalHit(
        targetMob,
        weaponElement,
        finalDmg,
        player,
        mobManager,
        nowSec,
        onLog,
        skillBonuses,
        world
      );
      finalDmg = elemRes.finalDamage;
    } else if ((targetMob.frozenUntilSec ?? 0) > nowSec) {
      // Golpe físico pesado em alvo Congelado também quebra o gelo (+35% dano)
      finalDmg = Math.round(finalDmg * 1.35);
      targetMob.frozenUntilSec = 0;
      this.addFloatingText(targetMob.renderX + 0.5, targetMob.renderY - 0.55, '🧊 ESTILHAÇOU!', '#67e8f9', nowSec);
    }

    targetMob.currentHp -= finalDmg;
    targetMob.hitFlashUntilSec = nowSec + 0.11;
    targetMob.isAggro = true;

    // Patch 5.5 (TAREFA 12): Força de knockback direcional ao aplicar dano corpo a corpo
    if (targetMob.currentHp > 0) {
      const baseKnockback =
        skillType === 'axe'
          ? 2.0
          : equippedWeapon && ITEMS[equippedWeapon.itemId]?.damage
          ? 1.25
          : 1.0;
      const knockbackForce = baseKnockback + (isCrit ? 0.75 : 0);
      this.applyKnockback(targetMob, player.renderX, player.renderY, knockbackForce, world);
    }

    this.registerCombatCombo(nowSec);
    this.applyLifesteal(player, finalDmg, nowSec);

    const slashColor = weaponElement ? ELEMENT_META[weaponElement].color : isCrit ? '#facc15' : '#fde047';
    if (isCrit) {
      SoundManager.playCritHit();
      this.spawnSparks(targetMob.renderX + 0.5, targetMob.renderY + 0.4, '#facc15', 10, nowSec);
      this.onCombatJuice?.({ kind: 'crit', intensity: 6.0, hitstopSec: 0.045, color: '#facc15' });
    } else {
      SoundManager.playHit();
      this.spawnSparks(targetMob.renderX + 0.5, targetMob.renderY + 0.4, slashColor, 5, nowSec);
      this.onCombatJuice?.({ kind: 'hit', intensity: 2.2, hitstopSec: 0.018, color: slashColor });
    }

    const ralliedCount = mobManager.rallyPack(targetMob);
    if (ralliedCount > 0) {
      this.addFloatingText(targetMob.renderX + 0.5, targetMob.renderY - 0.6, `🐺 BANDO (+${ralliedCount})!`, '#fbbf24', nowSec);
      onLog(`${targetMob.def.name} chamou ${ralliedCount} aliado(s) do bando para o combate!`, 'combat');
    }

    this.addProjectile('slash', player.renderX, player.renderY, targetMob.renderX, targetMob.renderY, player.z, slashColor, nowSec, 0.24);
    this.addFloatingText(targetMob.renderX + 0.5, targetMob.renderY - 0.2, isCrit ? `CRIT -${finalDmg}!` : `-${finalDmg}`, isCrit ? '#facc15' : weaponElement ? slashColor : '#ef4444', nowSec);
    onLog(`Você causou ${finalDmg} de dano${isCrit ? ' CRÍTICO' : ''} a ${targetMob.def.name}!`, 'combat');

    if (equippedWeapon && typeof equippedWeapon.currentDurability === 'number') {
      equippedWeapon.currentDurability -= 1;
      if (equippedWeapon.currentDurability <= 0) {
        onLog(`Sua ${ITEMS[equippedWeapon.itemId].name} quebrou!`, 'info');
      }
    }

    if (targetMob.currentHp <= 0) {
      this.handleMobDeath(targetMob, player, mobManager, nowSec, onLog, skillBonuses);
    }
  }

  // Executa ataque do mob aplicando a defesa de armadura/elmo/escudo + buffs de run
  private executeMobAttack(
    mob: MobInstance,
    player: Player,
    nowSec: number,
    onLog: (msg: string, type: 'combat' | 'info' | 'death' | 'harvest') => void,
    isNight: boolean = false,
    isShieldWallActive: boolean = false,
    mobManager?: MobManager,
    world?: WorldManager
  ) {
    let minDmg = mob.def.damage[0];
    let maxDmg = mob.def.damage[1];

    if (maxDmg <= 0 && mob.behaviorState === 'defending') {
      const guardBase = Math.max(4, Math.round(mob.def.maxHp * 0.14));
      minDmg = Math.max(3, guardBase - 2);
      maxDmg = guardBase + 1;
    }

    // Consequência do ciclo noturno: monstros atacam com +25% de ferocidade na escuridão
    if (isNight) {
      minDmg = Math.round(minDmg * 1.2);
      maxDmg = Math.round(maxDmg * 1.25);
    }

    // Bônus tático de matilha: +25% dano quando houver companheiro de bando perto do alvo
    if (mob.packId && mob.def.diet === 'carnivore' && mobManager) {
      let packmateNear = false;
      for (const mate of mobManager.mobs.values()) {
        if (mate.uid !== mob.uid && mate.packId === mob.packId && mate.z === mob.z) {
          if (Math.hypot(mate.tileX - player.tileX, mate.tileY - player.tileY) <= 3.5) {
            packmateNear = true;
            break;
          }
        }
      }
      if (packmateNear) {
        minDmg = Math.round(minDmg * 1.25);
        maxDmg = Math.round(maxDmg * 1.25);
      }
    }

    const rawDmg = Math.floor(Math.random() * (maxDmg - minDmg + 1)) + minDmg;

    // Calcular defesa total dos equipamentos + Vitalidade + Buff Temporário de Run + Draft
    let totalDefense =
      Math.floor(player.progression.stats.vitality * 0.2) +
      (player.tempRunUpgrades?.bonusDefense || 0) +
      (player.progression.draftBonuses?.flatDefenseBonus || 0);
    if (player.equipment.helmet) totalDefense += ITEMS[player.equipment.helmet.itemId]?.defense || 0;
    if (player.equipment.armor) totalDefense += ITEMS[player.equipment.armor.itemId]?.defense || 0;
    if (player.equipment.shield) {
      totalDefense += ITEMS[player.equipment.shield.itemId]?.defense || 0;
      // Treina skill de escudo ao bloquear
      player.progression.addCombatSkillUse('shielding');
    }

    let finalDmg = Math.max(1, rawDmg - totalDefense);

    // Habilidade ativa Muralha de Escudo ativa reduz 65% do dano restante
    if (isShieldWallActive) {
      finalDmg = Math.max(1, Math.round(finalDmg * 0.35));
      this.addFloatingText(player.renderX + 0.5, player.renderY - 0.4, 'ESCUDO -65%', '#38bdf8', nowSec);
    }
    if (this.onBeforePlayerDamage) {
      finalDmg = this.onBeforePlayerDamage(finalDmg);
    }
    finalDmg = this.absorbWithElementalShield(finalDmg, player, nowSec);

    const isDead = finalDmg > 0 ? player.survival.takeDamage(finalDmg) : false;
    SoundManager.playHit();
    this.addProjectile('spark', mob.renderX, mob.renderY, player.renderX, player.renderY, player.z, '#ef4444', nowSec, 0.22);
    if (finalDmg > 0) {
      this.addFloatingText(player.renderX + 0.5, player.renderY - 0.2, `-${finalDmg}`, '#dc2626', nowSec);
      this.spawnSparks(player.renderX + 0.5, player.renderY + 0.4, '#ef4444', 6, nowSec);
      this.onCombatJuice?.({
        kind: 'player_hit',
        intensity: Math.min(8.5, 3.2 + finalDmg * 0.14),
        hitstopSec: 0.025,
        color: '#ef4444',
      });
      onLog(`${mob.def.name} atingiu você causando ${finalDmg} de dano! (Bloqueou ${totalDefense})`, 'combat');
    }

    if (isDead) {
      this.handlePlayerDeath(player, mob, nowSec, onLog, world, mobManager);
    }
  }

  public spawnLootSlimeDrop(
    slime: MobInstance,
    killerName: string,
    onLog: (msg: string, type: 'combat' | 'info' | 'death' | 'harvest') => void
  ) {
    if ((slime as any)._deathProcessed) return;
    (slime as any)._deathProcessed = true;
    if (this.targetMobUid === slime.uid) {
      this.targetMobUid = null;
    }
    const items =
      slime.droppedPayload && slime.droppedPayload.length > 0
        ? slime.droppedPayload.map((it) => ({ ...it }))
        : [{ itemId: 'slime_goo', quantity: 1 }];
    const now = this.combatNowSec;
    this.groundLoots.push({
      id: `loot_${this.nextLootId++}`,
      tileX: slime.tileX,
      tileY: slime.tileY,
      z: slime.z,
      wellId: slime.wellId ?? null,
      dungeonFloor: slime.dungeonFloor ?? 0,
      items,
      createdAtSec: now,
      expiresAtSec: now + 1800,
      isPlayerCorpse: true,
      name: `Itens de ${slime.def.name} (abatido por ${killerName})`,
    });
    const locText = (slime.dungeonFloor ?? 0) > 0 ? `no Andar ${slime.dungeonFloor} do Poço` : 'no Overworld';
    onLog(`🟢 ${slime.def.name} foi morto por ${killerName} ${locText} e dropou seus itens no chão!`, 'info');
  }

  public handleMobDeath(
    mob: MobInstance,
    player: Player,
    mobManager: MobManager,
    nowSec: number,
    onLog: (msg: string, type: 'combat' | 'info' | 'death' | 'harvest') => void,
    skillBonuses?: SkillTreeBonuses
  ) {
    if ((mob as any)._deathProcessed || !mobManager.mobs.has(mob.uid)) {
      return;
    }
    (mob as any)._deathProcessed = true;

    this.spawnSparks(
      mob.renderX + 0.5,
      mob.renderY + 0.4,
      mob.def.isBoss ? '#facc15' : '#f97316',
      mob.def.isBoss ? 18 : 9,
      nowSec
    );
    this.onCombatJuice?.({
      kind: mob.def.isBoss ? 'boss_kill' : 'kill',
      intensity: mob.def.isBoss ? 11 : 4.5,
      hitstopSec: mob.def.isBoss ? 0.08 : 0.035,
      color: mob.def.isBoss ? '#facc15' : '#f97316',
    });

    onLog(`Você derrotou ${mob.def.name}! (+${mob.def.xp} XP)`, 'combat');
    const leveledUp = player.survival.addXp(mob.def.xp);
    if (leveledUp) {
      player.progression.onLevelUp();
      onLog(`★ LEVEL UP! Você alcançou o nível ${player.survival.level}! (+5 stats, +3 pontos 8x8)`, 'info');
    }

    if (skillBonuses && skillBonuses.extraCoinDropPct > 0 && !mob.isLootSlime) {
      const bonusCopper = Math.max(1, Math.round(Math.max(4, mob.def.xp * 0.25) * skillBonuses.extraCoinDropPct));
      player.addMoney(bonusCopper);
    }

    const dropsToSpawn = rollCappedMobDrops(mob);

    // C.4: Skills ativas caem EXCLUSIVAMENTE de Bosses (1 skill garantida por boss, sem drop em mobs comuns)
    if (mob.def.isBoss && !dropsToSpawn.some((d) => d.itemId.startsWith('skill_manual_'))) {
      const bossSkillPool = [
        'skill_manual_power_strike',
        'skill_manual_shield_wall',
        'skill_manual_quick_snipe',
        'skill_manual_first_aid',
        'skill_manual_fireball',
        'skill_manual_ice_shard',
      ];
      const chosenManual = bossSkillPool[Math.abs(mob.tileX + mob.tileY) % bossSkillPool.length];
      dropsToSpawn.push({ itemId: chosenManual, quantity: 1 });
    }
    if (mob.def.isBoss) {
      onLog(`👑 ${mob.def.name} dropou 1 Habilidade Ativa equipável nos espólios!`, 'info');
    }

    if (dropsToSpawn.length > 0) {
      const refNow = this.combatNowSec > 0 ? this.combatNowSec : nowSec;
      this.groundLoots.push({
        id: `loot_${this.nextLootId++}`,
        tileX: mob.tileX,
        tileY: mob.tileY,
        z: mob.z,
        wellId: mob.wellId ?? null,
        dungeonFloor: mob.dungeonFloor ?? 0,
        items: dropsToSpawn,
        createdAtSec: refNow,
        expiresAtSec: refNow + (mob.isLootSlime ? 1800 : 120),
        isPlayerCorpse: !!mob.isLootSlime,
        name: mob.isLootSlime ? `Tesouro recuperado de ${mob.def.name}` : `Espólios de ${mob.def.name}`,
      });
    }

    if (this.targetMobUid === mob.uid) {
      this.targetMobUid = null;
    }
    if (mob.def.isBoss && this.onBossKilled) {
      this.onBossKilled(mob);
    }
    if (this.onMobKilled) {
      this.onMobKilled(mob);
    }
    mobManager.removeMob(mob.uid);

    // Reforço ocasional de criatura clássica do Tibia no andar do Poço (sem alterar matemática de combate)
    if (
      mob.wellId &&
      (mob.dungeonFloor ?? 0) > 0 &&
      !mob.isLootSlime &&
      !mob.def.isBoss &&
      Math.random() < 0.15
    ) {
      const spawnedTibia = mobManager.spawnTibiaMobForWellFloor(
        mob.wellId,
        mob.dungeonFloor!,
        mob.spawnX ?? mob.tileX,
        mob.spawnY ?? mob.tileY,
        mob.z,
        mob.spawnBiomeId
      );
      if (spawnedTibia) {
        onLog(`⚠️ Um ${spawnedTibia.def.name} emergiu das sombras do Andar ${mob.dungeonFloor}!`, 'info');
      }
    }
  }

  public handlePlayerDeath(
    player: Player,
    killerMob: MobInstance | null,
    nowSec: number,
    onLog: (msg: string, type: 'combat' | 'info' | 'death' | 'harvest') => void,
    world?: WorldManager,
    mobManager?: MobManager,
    deathReason?: string
  ) {
    const deathClock = this.combatNowSec > 0 ? this.combatNowSec : nowSec;
    if (this.isProcessingPlayerDeath || Math.abs(deathClock - this.lastPlayerDeathSec) < 0.25) {
      return;
    }
    this.isProcessingPlayerDeath = true;
    this.lastPlayerDeathSec = deathClock;
    try {
      this.handlePlayerDeathInner(player, killerMob, nowSec, onLog, world, mobManager, deathReason);
    } finally {
      this.isProcessingPlayerDeath = false;
    }
  }

  private handlePlayerDeathInner(
    player: Player,
    killerMob: MobInstance | null,
    nowSec: number,
    onLog: (msg: string, type: 'combat' | 'info' | 'death' | 'harvest') => void,
    world?: WorldManager,
    mobManager?: MobManager,
    deathReason?: string
  ) {
    const diedByOxygen =
      (!!deathReason && (deathReason.toLowerCase().includes('o2') || deathReason.toLowerCase().includes('asfixia'))) ||
      player.survival.oxygen <= 0;
    const killerName = killerMob ? killerMob.def.name : deathReason || (diedByOxygen ? 'Asfixia (O2 zerado)' : 'condições extremas');
    const diedInWell = player.dungeonFloor > 0 && !!player.activeWellId;
    const diedWellId = player.activeWellId;
    const diedFloor = player.dungeonFloor;
    player.deathCount = (player.deathCount || 0) + 1;

    onLog(`VOCÊ MORREU derrotado por ${killerName}!`, 'death');

    const lostXp = Math.floor(player.survival.xp * 0.1);
    player.survival.xp = Math.max(0, player.survival.xp - lostXp);
    onLog(`Penalidade de morte: perdeu ${lostXp} pontos de XP.`, 'death');

    // B.1: Dropa 20% dos itens comuns + 1 item equipável aleatório para um Loot Slime no local exato (ou ilha mais próxima)
    const extracted = player.extractDeathLootPayload();
    const dropItems =
      extracted.items.length > 0
        ? extracted.items
        : [{ itemId: 'slime_goo', quantity: 1 }];

    let spawnX = player.tileX;
    let spawnY = player.tileY;
    if (diedInWell && diedWellId && world) {
      const landed = world.wellDungeon.findNearestWalkableTile(diedWellId, diedFloor, player.tileX, player.tileY);
      spawnX = landed.x;
      spawnY = landed.y;
    } else if (world && world.isSolid(spawnX, spawnY, player.z)) {
      let resolved = false;
      for (let r = 1; r <= 6 && !resolved; r++) {
        for (let dy = -r; dy <= r && !resolved; dy++) {
          for (let dx = -r; dx <= r && !resolved; dx++) {
            if (!world.isSolid(player.tileX + dx, player.tileY + dy, player.z)) {
              spawnX = player.tileX + dx;
              spawnY = player.tileY + dy;
              resolved = true;
            }
          }
        }
      }
    }

    if (mobManager) {
      mobManager.createLootSlime(
        spawnX,
        spawnY,
        player.z,
        diedInWell ? diedWellId : null,
        diedInWell ? diedFloor : 0,
        dropItems,
        player.name
      );
      const eqLabel = extracted.equipableDroppedItemId
        ? ITEMS[extracted.equipableDroppedItemId]?.name || extracted.equipableDroppedItemId
        : 'nenhum equipável';
      onLog(
        diedByOxygen
          ? `🫧🟣 O2 zerado! Loot Slime surgiu em (${spawnX},${spawnY}) guardando ${extracted.commonDroppedCount} itens comuns (20%) + ${eqLabel}!`
          : `🟣 Loot Slime surgiu em (${spawnX},${spawnY}) guardando ${extracted.commonDroppedCount} itens comuns (20%) + ${eqLabel}!`,
        'death'
      );
    } else {
      const refNow = this.combatNowSec > 0 ? this.combatNowSec : nowSec;
      this.groundLoots.push({
        id: `corpse_${this.nextLootId++}`,
        tileX: spawnX,
        tileY: spawnY,
        z: player.z,
        wellId: diedInWell ? diedWellId : null,
        dungeonFloor: diedInWell ? diedFloor : 0,
        items: dropItems,
        createdAtSec: refNow,
        expiresAtSec: refNow + 1800,
        isPlayerCorpse: true,
        name: `Lápide de ${player.name}`,
      });
    }

    // B.2: Se morreu dentro de O Poço, retorna ao Overworld; checkpoint máximo fica limitado ao múltiplo de 10 (ex: morreu no 53 -> máx 50)
    if (diedInWell && diedWellId) {
      world?.wellDungeon.recordReachedFloor(diedWellId, diedFloor);
      world?.wellDungeon.clearFloorTransientEffects();
      const maxCheckpointFloor = world
        ? world.wellDungeon.getMaxAllowedCheckpointFloor(diedWellId)
        : Math.floor(diedFloor / 10) * 10;
      const well = world?.wellDungeon.getWellById(diedWellId);
      const ret = player.overworldReturnPos || (well ? { x: well.spawnExitX, y: well.spawnExitY, z: 0 } : { x: 132, y: 50, z: 0 });
      player.activeWellId = null;
      player.dungeonFloor = 0;
      player.buildingFloor = 0;
      player.activeBuildingId = null;
      player.z = ret.z ?? 0;
      player.setPosition(ret.x, ret.y, ret.z ?? 0);
      world?.setDungeonContext(null, 0);
      if (world) world.visualVersion++;
      onLog(
        maxCheckpointFloor >= 10
          ? `🕳 Você retornou ao Overworld! Checkpoint máximo alcançável ao voltar: Andar ${maxCheckpointFloor} (morreu no Andar ${diedFloor}).`
          : `🕳 Você retornou ao Overworld! Alcance pelo menos o Andar 10 para liberar o primeiro Checkpoint.`,
        'info'
      );
    } else {
      // Respawn no Checkpoint da Vila da Borda (se marcado) ou praça central de Porto Seguro
      const cp = player.rimCheckpointPos || { x: 50, y: 52, z: 0 };
      player.z = cp.z ?? 0;
      player.setPosition(cp.x, cp.y, cp.z ?? 0);
    }
    player.facing = 'down';

    player.survival.hp = player.survival.maxHp;
    player.survival.hunger = Math.max(player.survival.hunger, 55);
    player.survival.stamina = player.survival.maxStamina;
    player.survival.oxygen = player.survival.maxOxygen;

    this.targetMobUid = null;
  }

  private checkLootPickup(
    player: Player,
    nowSec: number,
    onLog: (msg: string, type: 'combat' | 'info' | 'death' | 'harvest') => void
  ) {
    const playerWellId = player.activeWellId ?? null;
    const playerDungeonFloor = player.dungeonFloor ?? 0;

    for (let i = this.groundLoots.length - 1; i >= 0; i--) {
      const loot = this.groundLoots[i];
      if (
        (loot.z ?? 0) !== (player.z ?? 0) ||
        (loot.wellId ?? null) !== playerWellId ||
        (loot.dungeonFloor ?? 0) !== playerDungeonFloor
      ) {
        continue;
      }
      if (loot.tileX === player.tileX && loot.tileY === player.tileY) {
        const remainingItems: Array<{ itemId: string; quantity: number }> = [];
        let pickedAny = false;
        for (const item of loot.items) {
          const safeQty = Math.max(1, Math.min(9999, Math.floor(Number(item.quantity) || 1)));
          const added = player.addItem(item.itemId, safeQty);
          if (added) {
            pickedAny = true;
            const def = ITEMS[item.itemId];
            onLog(`Você pegou ${safeQty}x ${def ? def.name : item.itemId}!`, 'harvest');
          } else {
            remainingItems.push(item);
            onLog(`Inventário cheio! Não pôde recolher ${ITEMS[item.itemId]?.name || item.itemId}.`, 'info');
          }
        }
        loot.items = remainingItems;
        if (pickedAny) {
          this.addFloatingText(player.renderX + 0.5, player.renderY - 0.5, 'LOOT +', '#38bdf8', nowSec);
        }
        if (loot.items.length === 0) {
          this.groundLoots.splice(i, 1);
        }
      }
    }
  }
}
