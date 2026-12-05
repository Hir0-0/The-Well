/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * mercenaryManager.ts - Patch 5.1 Etapa D (D.5):
 * Mercenários contratáveis na Vila da Borda (Andar 0) e Porto Seguro que
 * acompanham o jogador tanto no Overworld quanto na exploração lateral 2.5D de O Poço.
 */

import { SoundManager } from './audio';
import { formatCurrency } from './data/economy';
import type { Player, Direction } from './player';
import type { WorldManager } from './world';
import type { MobManager, MobInstance } from './mobs';
import { CombatManager, rollCappedMobDrops } from './combat';

export type MercenaryRole = 'vanguard' | 'ranger' | 'arcanist';

export interface MercenaryDef {
  id: string;
  name: string;
  title: string;
  role: MercenaryRole;
  hireCostCopper: number;
  maxHp: number;
  attack: number;
  defense: number;
  attackRange: number;
  attackCooldownSec: number;
  moveSpeed: number;
  homeX: number;
  homeY: number;
  homeZ: number;
  settlementId: string;
  color: string;
  secondaryColor: string;
  hatKind: 'helmet' | 'hood' | 'wizard';
  weaponKind: 'sword' | 'spear' | 'staff';
  emitsCaveLight?: boolean;
  description: string;
}

export interface MercenaryState {
  def: MercenaryDef;
  hired: boolean;
  incapacitated: boolean;
  recoverTimerSec: number;
  hp: number;
  tileX: number;
  tileY: number;
  renderX: number;
  renderY: number;
  vx: number;
  vy: number;
  isGrounded: boolean;
  z: number;
  wellId: string | null;
  dungeonFloor: number;
  facing: Direction;
  isMoving: boolean;
  attackCooldownTimer: number;
  stuckTimerSec?: number;
  activeSpeech?: { text: string; expiresAtSec: number } | null;
}

export interface MercenarySnapshot {
  id: string;
  name: string;
  title: string;
  role: MercenaryRole;
  hireCostCopper: number;
  hired: boolean;
  incapacitated: boolean;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  attackRange: number;
  tileX: number;
  tileY: number;
  settlementId: string;
  emitsCaveLight: boolean;
  description: string;
  color: string;
  secondaryColor: string;
}

export interface MercenarySaveRecord {
  id: string;
  hired: boolean;
  incapacitated: boolean;
  recoverTimerSec: number;
  hp: number;
  tileX: number;
  tileY: number;
  z: number;
  wellId: string | null;
  dungeonFloor: number;
}

export const MAX_HIRED_MERCENARIES = 2;

export const MERCENARY_CATALOG: MercenaryDef[] = [
  {
    id: 'merc_vanguard',
    name: 'Varkas Escudo-de-Ferro',
    title: 'Vanguardista da Borda',
    role: 'vanguard',
    hireCostCopper: 120,
    maxHp: 150,
    attack: 14,
    defense: 6,
    attackRange: 1.8,
    attackCooldownSec: 1.25,
    moveSpeed: 5.4,
    homeX: 120,
    homeY: 51,
    homeZ: 0,
    settlementId: 'settlement_borda_poco',
    color: '#334155',
    secondaryColor: '#f59e0b',
    hatKind: 'helmet',
    weaponKind: 'sword',
    description: 'Tanque corpo-a-corpo experiente nas galerias superiores do Poço. Resiste a quedas e golpes pesados.',
  },
  {
    id: 'merc_ranger',
    name: 'Lyra Arco-de-Cobalto',
    title: 'Caçadora Abissal',
    role: 'ranger',
    hireCostCopper: 150,
    maxHp: 110,
    attack: 18,
    defense: 3,
    attackRange: 7.5,
    attackCooldownSec: 1.4,
    moveSpeed: 6.2,
    homeX: 121,
    homeY: 51,
    homeZ: 0,
    settlementId: 'settlement_borda_poco',
    color: '#1e3a8a',
    secondaryColor: '#38bdf8',
    hatKind: 'hood',
    weaponKind: 'spear',
    description: 'Atiradora ágil que dispara virotes parabólicos contra morcegos, aranhas e chefes de arena.',
  },
  {
    id: 'merc_arcanist',
    name: 'Ignis Véu-Solar',
    title: 'Piromante da Borda',
    role: 'arcanist',
    hireCostCopper: 180,
    maxHp: 95,
    attack: 22,
    defense: 2,
    attackRange: 7.0,
    attackCooldownSec: 1.65,
    moveSpeed: 5.7,
    homeX: 122,
    homeY: 51,
    homeZ: 0,
    settlementId: 'settlement_borda_poco',
    color: '#7c2d12',
    secondaryColor: '#fb923c',
    hatKind: 'wizard',
    weaponKind: 'staff',
    emitsCaveLight: true,
    description: 'Lança esferas flamejantes com física nas cavernas e carrega luz arcana própria dentro do Poço.',
  },
  {
    id: 'merc_sentinel',
    name: 'Darian Lança-Real',
    title: 'Sentinela de Porto Seguro',
    role: 'vanguard',
    hireCostCopper: 130,
    maxHp: 135,
    attack: 15,
    defense: 5,
    attackRange: 2.1,
    attackCooldownSec: 1.3,
    moveSpeed: 5.8,
    homeX: 46,
    homeY: 52,
    homeZ: 0,
    settlementId: 'settlement_porto_seguro',
    color: '#1e40af',
    secondaryColor: '#facc15',
    hatKind: 'helmet',
    weaponKind: 'spear',
    description: 'Guarda veterano de Porto Seguro pronto para escoltar caravanas e descer ao Poço.',
  },
];

export class MercenaryManager {
  public mercenaries: Map<string, MercenaryState> = new Map();

  constructor() {
    this.seedDefaults();
  }

  public seedDefaults() {
    this.mercenaries.clear();
    for (const def of MERCENARY_CATALOG) {
      this.mercenaries.set(def.id, {
        def,
        hired: false,
        incapacitated: false,
        recoverTimerSec: 0,
        hp: def.maxHp,
        tileX: def.homeX,
        tileY: def.homeY,
        renderX: def.homeX,
        renderY: def.homeY,
        vx: 0,
        vy: 0,
        isGrounded: true,
        z: def.homeZ,
        wellId: null,
        dungeonFloor: 0,
        facing: 'down',
        isMoving: false,
        attackCooldownTimer: 0,
        stuckTimerSec: 0,
        activeSpeech: null,
      });
    }
  }

  public getHiredList(): MercenaryState[] {
    const out: MercenaryState[] = [];
    for (const m of this.mercenaries.values()) {
      if (m.hired) out.push(m);
    }
    return out;
  }

  public getNearbyUnhiredMercenary(
    x: number,
    y: number,
    z: number,
    dungeonFloor: number,
    maxDist: number = 1.8
  ): MercenaryState | null {
    if (dungeonFloor > 0) return null;
    for (const m of this.mercenaries.values()) {
      if (m.hired || m.z !== z) continue;
      if (Math.hypot(x - m.tileX, y - m.tileY) <= maxDist) {
        return m;
      }
    }
    return null;
  }

  public getMercenaryAt(tileX: number, tileY: number, z: number, dungeonFloor: number): MercenaryState | null {
    for (const m of this.mercenaries.values()) {
      if (m.z !== z || m.dungeonFloor !== dungeonFloor) continue;
      if (Math.abs(m.tileX - tileX) <= 1 && Math.abs(m.tileY - tileY) <= 1) {
        return m;
      }
    }
    return null;
  }

  public hireMercenary(
    mercId: string,
    player: Player,
    nowSec: number
  ): { success: boolean; message: string } {
    const m = this.mercenaries.get(mercId);
    if (!m) return { success: false, message: 'Mercenário não encontrado.' };
    if (m.hired) return { success: false, message: `${m.def.name} já acompanha sua expedição!` };
    const hiredCount = this.getHiredList().length;
    if (hiredCount >= MAX_HIRED_MERCENARIES) {
      return {
        success: false,
        message: `Limite de ${MAX_HIRED_MERCENARIES} mercenários ativos atingido! Dispense um antes de contratar outro.`,
      };
    }
    if (!player.removeMoney(m.def.hireCostCopper)) {
      return {
        success: false,
        message: `Moedas insuficientes! ${m.def.name} cobra ${formatCurrency(m.def.hireCostCopper)}.`,
      };
    }

    m.hired = true;
    m.incapacitated = false;
    m.recoverTimerSec = 0;
    m.hp = m.def.maxHp;
    m.z = player.z;
    m.wellId = player.activeWellId ?? null;
    m.dungeonFloor = player.dungeonFloor ?? 0;
    m.tileX = player.tileX;
    m.tileY = player.tileY;
    m.renderX = player.renderX;
    m.renderY = player.renderY;
    m.vx = 0;
    m.vy = 0;
    m.activeSpeech = { text: 'Meu aço é seu até o fundo do Poço!', expiresAtSec: nowSec + 4 };
    SoundManager.playLevelUp();
    return {
      success: true,
      message: `⚔ ${m.def.name} (${m.def.title}) contratado por ${formatCurrency(m.def.hireCostCopper)}!`,
    };
  }

  public dismissMercenary(mercId: string): { success: boolean; message: string } {
    const m = this.mercenaries.get(mercId);
    if (!m || !m.hired) {
      return { success: false, message: 'Este mercenário não está no seu grupo.' };
    }
    m.hired = false;
    m.incapacitated = false;
    m.hp = m.def.maxHp;
    m.z = m.def.homeZ;
    m.wellId = null;
    m.dungeonFloor = 0;
    m.tileX = m.def.homeX;
    m.tileY = m.def.homeY;
    m.renderX = m.def.homeX;
    m.renderY = m.def.homeY;
    m.vx = 0;
    m.vy = 0;
    SoundManager.playClick();
    return {
      success: true,
      message: `${m.def.name} retornou ao posto em ${
        m.def.settlementId === 'settlement_porto_seguro' ? 'Porto Seguro' : 'Vila da Borda'
      }.`,
    };
  }

  public syncWithPlayerDimension(player: Player) {
    const hired = this.getHiredList();
    for (let i = 0; i < hired.length; i++) {
      const m = hired[i];
      const offsetX = i === 0 ? -1 : 1;
      m.z = player.z;
      m.wellId = player.activeWellId ?? null;
      m.dungeonFloor = player.dungeonFloor ?? 0;
      m.tileX = player.tileX + offsetX;
      m.tileY = player.tileY;
      m.renderX = player.renderX + offsetX;
      m.renderY = player.renderY;
      m.vx = 0;
      m.vy = 0;
    }
  }

  public healAllAtRest() {
    for (const m of this.mercenaries.values()) {
      m.hp = m.def.maxHp;
      m.incapacitated = false;
      m.recoverTimerSec = 0;
    }
  }

  public update(
    dt: number,
    player: Player,
    world: WorldManager,
    mobManager: MobManager,
    combatManager: CombatManager,
    nowSec: number,
    onLog: (msg: string, type: 'combat' | 'info' | 'death' | 'harvest') => void
  ) {
    const inWell = player.dungeonFloor > 0 && !!player.activeWellId;
    const hired = this.getHiredList();

    for (let idx = 0; idx < hired.length; idx++) {
      const m = hired[idx];

      if (m.activeSpeech && nowSec >= m.activeSpeech.expiresAtSec) {
        m.activeSpeech = null;
      }

      // Garante sincronia de dimensão se jogador mudou de andar/camada
      if (
        m.z !== player.z ||
        (m.wellId ?? null) !== (player.activeWellId ?? null) ||
        m.dungeonFloor !== player.dungeonFloor
      ) {
        const offX = idx === 0 ? -1 : 1;
        m.z = player.z;
        m.wellId = player.activeWellId ?? null;
        m.dungeonFloor = player.dungeonFloor;
        m.renderX = player.renderX + offX;
        m.renderY = player.renderY;
        m.tileX = Math.round(m.renderX);
        m.tileY = Math.round(m.renderY);
        m.vx = 0;
        m.vy = 0;
      }

      if (m.incapacitated) {
        m.isMoving = false;
        m.recoverTimerSec -= dt;
        if (m.recoverTimerSec <= 0) {
          m.incapacitated = false;
          m.hp = Math.round(m.def.maxHp * 0.45);
          m.renderX = player.renderX + (idx === 0 ? -1 : 1);
          m.renderY = player.renderY;
          m.tileX = Math.round(m.renderX);
          m.tileY = Math.round(m.renderY);
          onLog(`🩺 ${m.def.name} recuperou os sentidos e voltou à formação!`, 'info');
        }
        continue;
      }

      m.attackCooldownTimer = Math.max(0, m.attackCooldownTimer - dt);

      // Seleciona inimigo hostil próximo na mesma camada/sala
      let targetMob: MobInstance | null = null;
      let bestDist = m.def.attackRange + 3.2;
      for (const mob of mobManager.mobs.values()) {
        if (mob.currentHp <= 0 || mob.isLootSlime) continue;
        if (!mob.def.isAggressive && !mob.isAggro) continue;
        if (
          mob.z !== player.z ||
          (mob.wellId ?? null) !== (player.activeWellId ?? null) ||
          (mob.dungeonFloor ?? 0) !== player.dungeonFloor
        ) {
          continue;
        }
        const d = Math.hypot(mob.renderX - m.renderX, mob.renderY - m.renderY);
        if (d < bestDist) {
          bestDist = d;
          targetMob = mob;
        }
      }

      const followSlotX = player.renderX + (idx === 0 ? -1.4 : 1.4);
      const followSlotY = player.renderY + (inWell ? 0 : 1.0);

      if (inWell) {
        this.updateLateralPoço(dt, m, idx, player, world, targetMob);
      } else {
        this.updateOverworldFollow(dt, m, followSlotX, followSlotY, targetMob, player, world);
      }

      // Ataque automático ao alvo próximo
      if (targetMob && m.attackCooldownTimer <= 0) {
        const dist = Math.hypot(targetMob.renderX - m.renderX, targetMob.renderY - m.renderY);
        if (dist <= m.def.attackRange + 0.4) {
          m.attackCooldownTimer = m.def.attackCooldownSec;
          m.facing = targetMob.renderX < m.renderX ? 'left' : 'right';
          this.performMercenaryAttack(m, targetMob, mobManager, combatManager, player, nowSec, onLog);
        }
      }
    }
  }

  private findSafeOverworldSpotNear(
    world: WorldManager,
    anchorX: number,
    anchorY: number,
    z: number,
    prefX: number,
    prefY: number
  ): { x: number; y: number } {
    const candidates: Array<[number, number]> = [
      [Math.round(prefX), Math.round(prefY)],
      [Math.round(anchorX - 1), Math.round(anchorY)],
      [Math.round(anchorX + 1), Math.round(anchorY)],
      [Math.round(anchorX), Math.round(anchorY + 1)],
      [Math.round(anchorX), Math.round(anchorY - 1)],
      [Math.round(anchorX), Math.round(anchorY)],
    ];
    for (const [cx, cy] of candidates) {
      if (!world.isSolid(cx, cy, z)) {
        return { x: cx, y: cy };
      }
    }
    return { x: anchorX, y: anchorY };
  }

  private updateOverworldFollow(
    dt: number,
    m: MercenaryState,
    followSlotX: number,
    followSlotY: number,
    targetMob: MobInstance | null,
    player: Player,
    world: WorldManager
  ) {
    const safeDt = Math.min(dt, 0.05);
    const goalX = targetMob ? targetMob.renderX : followSlotX;
    const goalY = targetMob ? targetMob.renderY : followSlotY;
    const dx = goalX - m.renderX;
    const dy = goalY - m.renderY;
    const dist = Math.hypot(dx, dy);
    const stopDist = targetMob ? Math.max(0.8, m.def.attackRange * 0.72) : 0.65;
    const distToPlayer = Math.hypot(player.renderX - m.renderX, player.renderY - m.renderY);

    // Teleporte seguro se ficar >14 tiles distante ou preso em obstáculo
    if (distToPlayer > 14 || (m.stuckTimerSec ?? 0) > 2.4) {
      const safePos = this.findSafeOverworldSpotNear(
        world,
        player.renderX,
        player.renderY,
        m.z,
        followSlotX,
        followSlotY
      );
      m.renderX = safePos.x;
      m.renderY = safePos.y;
      m.tileX = Math.round(m.renderX);
      m.tileY = Math.round(m.renderY);
      m.stuckTimerSec = 0;
      m.isMoving = false;
      return;
    }

    const halfW = 0.28;
    const collidesOverworld = (rx: number, ry: number): boolean => {
      const minX = Math.floor(rx + 0.5 - halfW);
      const maxX = Math.floor(rx + 0.5 + halfW);
      const minY = Math.floor(ry + 0.5 - halfW);
      const maxY = Math.floor(ry + 0.5 + halfW);
      for (let ty = minY; ty <= maxY; ty++) {
        for (let tx = minX; tx <= maxX; tx++) {
          if (world.isSolid(tx, ty, m.z)) return true;
        }
      }
      return false;
    };

    if (dist > stopDist) {
      const step = Math.min(dist, m.def.moveSpeed * safeDt);
      const stepX = (dx / dist) * step;
      const stepY = (dy / dist) * step;
      const prevX = m.renderX;
      const prevY = m.renderY;

      if (!collidesOverworld(m.renderX + stepX, m.renderY)) {
        m.renderX += stepX;
      }
      if (!collidesOverworld(m.renderX, m.renderY + stepY)) {
        m.renderY += stepY;
      }

      const moved = Math.hypot(m.renderX - prevX, m.renderY - prevY);
      if (moved < step * 0.2 && distToPlayer > 3.0) {
        m.stuckTimerSec = (m.stuckTimerSec ?? 0) + safeDt;
      } else {
        m.stuckTimerSec = Math.max(0, (m.stuckTimerSec ?? 0) - safeDt * 2);
      }

      m.isMoving = moved > 0.002;
      if (Math.abs(dx) >= Math.abs(dy)) {
        m.facing = dx < 0 ? 'left' : 'right';
      } else {
        m.facing = dy < 0 ? 'up' : 'down';
      }
    } else {
      m.stuckTimerSec = 0;
      m.isMoving = false;
    }
    m.tileX = Math.round(m.renderX);
    m.tileY = Math.round(m.renderY);
  }

  private updateLateralPoço(
    dt: number,
    m: MercenaryState,
    idx: number,
    player: Player,
    world: WorldManager,
    targetMob: MobInstance | null
  ) {
    const safeDt = Math.min(dt, 0.05);
    const wellId = player.activeWellId;
    const dFloor = player.dungeonFloor;
    const halfW = 0.28;

    const isSolidBlock = (tx: number, ty: number): boolean =>
      !!wellId && world.wellDungeon.isSolidBlock(wellId, dFloor, tx, ty);
    const isOneWayAt = (tx: number, ty: number): boolean =>
      !!wellId && world.wellDungeon.isOneWayPlatform(wellId, dFloor, tx, ty);

    const collidesMercBox = (rx: number, ry: number): boolean => {
      const cx = rx + 0.5;
      const lCol = Math.floor(cx - halfW + 0.01);
      const rCol = Math.floor(cx + halfW - 0.01);
      const tRow = Math.floor(ry + 0.16);
      const bRow = Math.floor(ry + 0.94);
      for (let r = tRow; r <= bRow; r++) {
        for (let c = lCol; c <= rCol; c++) {
          if (isSolidBlock(c, r)) return true;
        }
      }
      return false;
    };

    const teleportNearPlayer = () => {
      const sidePref = idx === 0 ? -1.0 : 1.0;
      const offsets = [sidePref, -sidePref, 0];
      let chosenX = player.renderX;
      let chosenY = player.renderY;
      for (const off of offsets) {
        if (!collidesMercBox(player.renderX + off, player.renderY)) {
          chosenX = player.renderX + off;
          chosenY = player.renderY;
          break;
        }
      }
      m.renderX = chosenX;
      m.renderY = chosenY;
      m.vx = 0;
      m.vy = 0;
      m.stuckTimerSec = 0;
      m.tileX = Math.floor(m.renderX + 0.5);
      m.tileY = Math.floor(m.renderY + 0.92);
      m.isMoving = false;
    };

    const distToPlayer = Math.hypot(player.renderX - m.renderX, player.renderY - m.renderY);
    // Teleporte automático se ficar >14 tiles distante ou preso em obstáculo
    if (distToPlayer > 14 || (m.stuckTimerSec ?? 0) > 2.4) {
      teleportNearPlayer();
      return;
    }

    // Se por algum motivo nasceu dentro de parede sólida, reposiciona junto ao jogador
    if (collidesMercBox(m.renderX, m.renderY)) {
      teleportNearPlayer();
      return;
    }

    const goalX = targetMob
      ? targetMob.renderX +
        (m.renderX < targetMob.renderX
          ? -Math.max(0.8, m.def.attackRange * 0.65)
          : Math.max(0.8, m.def.attackRange * 0.65))
      : player.renderX + (idx === 0 ? -1.35 : 1.35);
    const goalY = targetMob ? targetMob.renderY : player.renderY;

    const dx = goalX - m.renderX;
    let moveDir = 0;
    if (Math.abs(dx) > 0.35) {
      moveDir = dx > 0 ? 1 : -1;
      m.facing = moveDir < 0 ? 'left' : 'right';
      m.isMoving = true;
    } else {
      m.isMoving = false;
    }

    m.vx = moveDir * m.def.moveSpeed;
    const prevX = m.renderX;
    const prevY = m.renderY;

    // Colisão AABB Horizontal (Eixo X) — nunca atravessa paredes sólidas
    const nextCenterX = m.renderX + 0.5 + m.vx * safeDt;
    const topRow = Math.floor(m.renderY + 0.16);
    const botRow = Math.floor(m.renderY + 0.94);
    let hitWall = false;

    if (m.vx > 0) {
      const rightCol = Math.floor(nextCenterX + halfW);
      for (let r = topRow; r <= botRow; r++) {
        if (isSolidBlock(rightCol, r)) {
          hitWall = true;
          break;
        }
      }
      if (hitWall) {
        m.renderX = rightCol - halfW - 0.5 - 0.001;
        m.vx = 0;
      } else {
        m.renderX = nextCenterX - 0.5;
      }
    } else if (m.vx < 0) {
      const leftCol = Math.floor(nextCenterX - halfW);
      for (let r = topRow; r <= botRow; r++) {
        if (isSolidBlock(leftCol, r)) {
          hitWall = true;
          break;
        }
      }
      if (hitWall) {
        m.renderX = leftCol + 1 + halfW - 0.5 + 0.001;
        m.vx = 0;
      } else {
        m.renderX = nextCenterX - 0.5;
      }
    }

    // Pulo automático em degraus, obstáculos de 1-2 tiles ou plataformas acima
    if (m.isGrounded && moveDir !== 0) {
      const aheadCol = Math.floor(m.renderX + 0.5 + moveDir * (halfW + 0.35));
      const footRow = Math.floor(m.renderY + 0.95);
      const stepBlocked = isSolidBlock(aheadCol, footRow) || hitWall;
      const gapAhead = !isSolidBlock(aheadCol, footRow + 1) && !isOneWayAt(aheadCol, footRow + 1);
      const targetHigher = goalY < m.renderY - 1.15 && Math.abs(dx) < 3.5;

      if (stepBlocked) {
        const twoTileStep = isSolidBlock(aheadCol, footRow - 1);
        const canClearOne = !isSolidBlock(aheadCol, footRow - 1);
        const canClearTwo = !isSolidBlock(aheadCol, footRow - 2);
        if (canClearOne) {
          m.vy = -10.8;
          m.isGrounded = false;
        } else if (twoTileStep && canClearTwo) {
          m.vy = -12.6;
          m.isGrounded = false;
        }
      } else if (gapAhead || targetHigher) {
        m.vy = -11.6;
        m.isGrounded = false;
      }
    }

    // Gravidade e Colisão AABB Vertical (Eixo Y) alinhada à grade do jogador
    m.vy = Math.min(18, m.vy + 26 * safeDt);
    const centerX = m.renderX + 0.5;
    const leftCol = Math.floor(centerX - halfW + 0.01);
    const rightCol = Math.floor(centerX + halfW - 0.01);
    const prevBottomY = m.renderY + 1.0;
    const nextY = m.renderY + m.vy * safeDt;

    if (m.vy >= 0) {
      const footRow = Math.floor(nextY + 1.0);
      let landed = false;
      for (let c = leftCol; c <= rightCol; c++) {
        if (isSolidBlock(c, footRow)) {
          landed = true;
          break;
        }
        if (isOneWayAt(c, footRow) && prevBottomY <= footRow + 0.24) {
          landed = true;
          break;
        }
      }
      if (landed) {
        m.renderY = footRow - 1.0;
        m.vy = 0;
        m.isGrounded = true;
      } else {
        m.renderY = nextY;
        m.isGrounded = false;
      }
    } else {
      const headRow = Math.floor(nextY + 0.15);
      let hitHead = false;
      for (let c = leftCol; c <= rightCol; c++) {
        if (isSolidBlock(c, headRow)) {
          hitHead = true;
          break;
        }
      }
      if (hitHead) {
        m.renderY = headRow + 1 - 0.15;
        m.vy = 0;
      } else {
        m.renderY = nextY;
      }
      m.isGrounded = false;
    }

    // Detecção de travamento quando o mercenário tenta alcançar o jogador mas fica bloqueado
    const movedDist = Math.hypot(m.renderX - prevX, m.renderY - prevY);
    if ((moveDir !== 0 || Math.abs(goalY - m.renderY) > 2.0) && distToPlayer > 3.5 && movedDist < 0.015) {
      m.stuckTimerSec = (m.stuckTimerSec ?? 0) + safeDt;
    } else {
      m.stuckTimerSec = Math.max(0, (m.stuckTimerSec ?? 0) - safeDt * 2);
    }

    m.tileX = Math.floor(m.renderX + 0.5);
    m.tileY = Math.floor(m.renderY + 0.92);
  }

  private performMercenaryAttack(
    m: MercenaryState,
    target: MobInstance,
    mobManager: MobManager,
    combatManager: CombatManager,
    player: Player,
    nowSec: number,
    onLog: (msg: string, type: 'combat' | 'info' | 'death' | 'harvest') => void
  ) {
    const inWell = player.dungeonFloor > 0 && !!player.activeWellId;
    const refNow = combatManager.combatNowSec > 0 ? combatManager.combatNowSec : nowSec;
    const dmg = Math.max(3, Math.round(m.def.attack * (0.9 + Math.random() * 0.25) - target.def.defense * 0.45));

    if (m.def.role === 'vanguard') {
      combatManager.addProjectile(
        'slash',
        m.renderX,
        m.renderY,
        target.renderX,
        target.renderY,
        m.z,
        m.def.secondaryColor,
        refNow,
        0.18
      );
      SoundManager.playHit();
      target.currentHp -= dmg;
      target.isAggro = true;
      combatManager.addFloatingText(target.renderX + 0.5, target.renderY - 0.35, `-${dmg}`, m.def.secondaryColor, refNow);
      if (target.currentHp <= 0) {
        this.handleMercenaryKill(m, target, player, mobManager, combatManager, nowSec, onLog);
      }
      return;
    }

    // Ranged / Arcanist: projétil físico com gravidade no Poço ou em arco no Overworld
    const kind = m.def.role === 'arcanist' ? 'fireball' : 'arrow';
    const color = m.def.role === 'arcanist' ? '#f97316' : '#38bdf8';

    if (inWell) {
      const dx = target.renderX - m.renderX;
      const dy = target.renderY - m.renderY;
      const dist = Math.max(0.5, Math.hypot(dx, dy));
      const speed = m.def.role === 'arcanist' ? 10.5 : 13.0;
      const flightTime = dist / speed;
      const grav = m.def.role === 'arcanist' ? 5.2 : 6.4;
      const vx = (dx / dist) * speed;
      const vy = dy / flightTime - 0.5 * grav * flightTime;
      combatManager.projectiles.push({
        id: `mproj_${Math.random().toString(36).slice(2, 9)}`,
        kind,
        startX: m.renderX + 0.5,
        startY: m.renderY + 0.35,
        targetX: target.renderX + 0.5,
        targetY: target.renderY + 0.4,
        z: m.z,
        color,
        createdAt: refNow,
        durationSec: Math.min(2.2, flightTime + 0.35),
        isGravityLateral: true,
        x: m.renderX + 0.5,
        y: m.renderY + 0.35,
        vx,
        vy,
        gravity: grav,
        fromMob: false,
        damage: dmg,
        hitRadius: 0.72,
        wellId: m.wellId,
        dungeonFloor: m.dungeonFloor,
      });
      SoundManager.playSkillCast(m.def.role === 'arcanist' ? 'magic' : 'snipe');
    } else {
      combatManager.addProjectile(kind, m.renderX, m.renderY, target.renderX, target.renderY, m.z, color, refNow, 0.25);
      SoundManager.playSkillCast(m.def.role === 'arcanist' ? 'magic' : 'snipe');
      target.currentHp -= dmg;
      target.isAggro = true;
      combatManager.addFloatingText(target.renderX + 0.5, target.renderY - 0.35, `-${dmg}`, color, refNow);
      if (target.currentHp <= 0) {
        this.handleMercenaryKill(m, target, player, mobManager, combatManager, nowSec, onLog);
      }
    }
  }

  private handleMercenaryKill(
    m: MercenaryState,
    target: MobInstance,
    player: Player,
    mobManager: MobManager,
    combatManager: CombatManager,
    nowSec: number,
    onLog: (msg: string, type: 'combat' | 'info' | 'death' | 'harvest') => void
  ) {
    if ((target as any)._deathProcessed || !mobManager.mobs.has(target.uid)) {
      return;
    }
    (target as any)._deathProcessed = true;
    target.currentHp = 0;
    const refNow = combatManager.combatNowSec > 0 ? combatManager.combatNowSec : nowSec;
    player.survival.addXp(Math.max(1, Math.round(target.def.xp * 0.8)));
    combatManager.addFloatingText(target.renderX + 0.5, target.renderY - 0.65, 'ABATIDO!', '#facc15', refNow);
    onLog(`⚔ ${m.def.name} abateu ${target.def.name}!`, 'combat');

    const drops = rollCappedMobDrops(target);
    if (drops.length > 0) {
      combatManager.groundLoots.push({
        id: `mloot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        tileX: target.tileX,
        tileY: target.tileY,
        z: target.z,
        wellId: target.wellId ?? null,
        dungeonFloor: target.dungeonFloor ?? 0,
        items: drops,
        createdAtSec: refNow,
        expiresAtSec: refNow + 120,
        isPlayerCorpse: false,
        name: `Espólios de ${target.def.name}`,
      });
    }
    if (combatManager.onMobKilled) combatManager.onMobKilled(target);
    if (target.def.isBoss && combatManager.onBossKilled) combatManager.onBossKilled(target);
    if (combatManager.targetMobUid === target.uid) combatManager.targetMobUid = null;
    mobManager.removeMob(target.uid);
  }

  public absorbMobHitOnParty(damage: number, player: Player, nowSec: number): number {
    // Vanguardistas contratados ativos absorvem parte de golpes corpo-a-corpo próximos
    const activeVanguard = this.getHiredList().find(
      (m) =>
        !m.incapacitated &&
        m.def.role === 'vanguard' &&
        Math.hypot(m.renderX - player.renderX, m.renderY - player.renderY) <= 3.2
    );
    if (!activeVanguard) return damage;

    const soaked = Math.max(1, Math.round(damage * 0.35));
    const mercDmg = Math.max(1, soaked - Math.floor(activeVanguard.def.defense * 0.4));
    activeVanguard.hp -= mercDmg;
    if (activeVanguard.hp <= 0) {
      activeVanguard.hp = 0;
      activeVanguard.incapacitated = true;
      activeVanguard.recoverTimerSec = 18;
      activeVanguard.activeSpeech = { text: 'Recuando... aguente firme!', expiresAtSec: nowSec + 3 };
    }
    return Math.max(1, damage - soaked);
  }

  public toSnapshots(): MercenarySnapshot[] {
    return Array.from(this.mercenaries.values()).map((m) => ({
      id: m.def.id,
      name: m.def.name,
      title: m.def.title,
      role: m.def.role,
      hireCostCopper: m.def.hireCostCopper,
      hired: m.hired,
      incapacitated: m.incapacitated,
      hp: Math.max(0, Math.round(m.hp)),
      maxHp: m.def.maxHp,
      attack: m.def.attack,
      defense: m.def.defense,
      attackRange: m.def.attackRange,
      tileX: m.tileX,
      tileY: m.tileY,
      settlementId: m.def.settlementId,
      emitsCaveLight: !!m.def.emitsCaveLight,
      description: m.def.description,
      color: m.def.color,
      secondaryColor: m.def.secondaryColor,
    }));
  }

  public serialize(): MercenarySaveRecord[] {
    return Array.from(this.mercenaries.values()).map((m) => ({
      id: m.def.id,
      hired: m.hired,
      incapacitated: m.incapacitated,
      recoverTimerSec: m.recoverTimerSec,
      hp: m.hp,
      tileX: m.tileX,
      tileY: m.tileY,
      z: m.z,
      wellId: m.wellId,
      dungeonFloor: m.dungeonFloor,
    }));
  }

  public deserialize(records?: MercenarySaveRecord[]) {
    this.seedDefaults();
    if (!Array.isArray(records)) return;
    for (const r of records) {
      const m = this.mercenaries.get(r.id);
      if (!m) continue;
      m.hired = !!r.hired;
      m.incapacitated = !!r.incapacitated;
      m.recoverTimerSec = typeof r.recoverTimerSec === 'number' ? r.recoverTimerSec : 0;
      m.hp = typeof r.hp === 'number' ? r.hp : m.def.maxHp;
      m.tileX = m.hired && typeof r.tileX === 'number' ? r.tileX : m.def.homeX;
      m.tileY = m.hired && typeof r.tileY === 'number' ? r.tileY : m.def.homeY;
      m.renderX = m.tileX;
      m.renderY = m.tileY;
      m.z = m.hired && typeof r.z === 'number' ? r.z : m.def.homeZ;
      m.wellId = m.hired ? (r.wellId ?? null) : null;
      m.dungeonFloor = m.hired && typeof r.dungeonFloor === 'number' ? r.dungeonFloor : 0;
    }
  }
}
