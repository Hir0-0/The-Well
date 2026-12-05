/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * player.ts - Entidade do Jogador: movimento em grid 2D + Z-level + andares internos,
 * inventário de 20 slots, equipamentos, carteira multi-moeda e progressão.
 */

import { SurvivalManager, SurvivalState } from './survival';
import { ProgressionManager, ProgressionSaveData } from './progression';
import { ITEMS, InventoryItem } from './data/itemData';
import { GameRegistry } from './data/customRegistry';
import { TileType } from './data/worldConfig';
import { WalletState, copperToWallet, walletToCopper } from './data/economy';
import type { WorldManager } from './world';
import type { PlayerSaveData } from './saveManager';
import {
  CharacterAppearance,
  cloneCharacterAppearance,
} from './characterAppearance';

export type Direction = 'up' | 'down' | 'left' | 'right';

export interface PlayerEquipment {
  weapon?: InventoryItem | null;
  armor?: InventoryItem | null;
  helmet?: InventoryItem | null;
  shield?: InventoryItem | null;
}

export interface TempRunUpgrades {
  bonusAttack: number;
  bonusDefense: number;
  bonusMaxHp: number;
  bonusSpeed: number;
  labels: string[];
}

export interface AbyssUpgrades {
  oxygenTankTier: number;
  ropeTier: number;
  gripTier: number;
  grappleTier: number;
}

export class Player {
  public name: string;
  public tileX: number;
  public tileY: number;
  public z: number;
  public buildingFloor: number = 0;
  public activeBuildingId: string | null = null;
  public activeWellId: string | null = null;
  public dungeonFloor: number = 0;
  public overworldReturnPos: { x: number; y: number; z: number } | null = null;
  public rimCheckpointPos: { x: number; y: number; z: number } | null = null;
  public abyssUpgrades: AbyssUpgrades = {
    oxygenTankTier: 0,
    ropeTier: 0,
    gripTier: 0,
    grappleTier: 0,
  };

  public renderX: number;
  public renderY: number;
  public vx: number = 0;
  public vy: number = 0;
  public isGrounded: boolean = false;
  public isClimbingWall: boolean = false;
  public isClimbingRope: boolean = false;
  public inUpdraft: boolean = false;
  public isSwimming: boolean = false;
  public isOnIce: boolean = false;
  public wallSide: -1 | 0 | 1 = 0;
  private wallJumpLockSec: number = 0;
  private wallJumpBlendSec: number = 0;
  private coyoteTimerSec: number = 0;
  public jumpBufferTimer: number = 0;
  public dropThroughTimerSec: number = 0;
  private ropeDetachCooldownSec: number = 0;
  private fallStartY: number | null = null;
  public facing: Direction;
  public isMoving: boolean = false;
  public walkStepFrame: number = 0;

  public isGrappleLatched: boolean = false;
  public grappleAnchorX: number = 0;
  public grappleAnchorY: number = 0;
  public grappleRopeLength: number = 3.0;
  private readonly grappleMinLength: number = 1.15;
  private readonly grappleMaxLength: number = 14.0;

  public grappleAnim: {
    active: boolean;
    startX: number;
    startY: number;
    targetX: number;
    targetY: number;
    hookX?: number;
    hookY?: number;
    progress: number;
    duration: number;
  } | null = null;

  private startTileX: number = 0;
  private startTileY: number = 0;
  private targetTileX: number = 0;
  private targetTileY: number = 0;
  private moveProgress: number = 0;
  private walkAnimTimer: number = 0;

  public readonly minDisplaySlots: number = 20;
  public get maxSlots(): number {
    return this.inventory.length;
  }
  public inventory: (InventoryItem | null)[];
  public equipment: PlayerEquipment;
  public activeHotbarIndex: number = 0;
  public wallet: WalletState;
  public bankBalanceCopper: number = 0;

  public survival: SurvivalManager;
  public progression: ProgressionManager;
  public tempRunUpgrades: TempRunUpgrades;
  public appearance: CharacterAppearance;
  public playtimeSec: number = 0;
  public deathCount: number = 0;

  constructor(initial?: Partial<PlayerSaveData> & { tileX?: number; tileY?: number; facing?: Direction }) {
    this.name = initial?.name || 'Aventureiro';
    this.appearance = cloneCharacterAppearance(initial?.appearance);
    const wx = initial?.worldPos?.x ?? initial?.tileX ?? 50;
    const wy = initial?.worldPos?.y ?? initial?.tileY ?? 52;
    const wz = initial?.worldPos?.z ?? initial?.z ?? 0;
    const exactRenderX = typeof initial?.depthX === 'number' ? initial.depthX : wx;
    const exactRenderY = typeof initial?.depthY === 'number' ? initial.depthY : wy;

    this.tileX = typeof initial?.tileX === 'number' ? Math.round(initial.tileX) : Math.round(exactRenderX);
    this.tileY = typeof initial?.tileY === 'number' ? Math.round(initial.tileY) : Math.round(exactRenderY);
    this.z = wz;
    this.buildingFloor = initial?.worldPos?.buildingFloor ?? initial?.buildingFloor ?? 0;
    this.activeBuildingId = initial?.activeBuildingId ?? null;
    this.activeWellId = initial?.activeWellId ?? null;
    this.dungeonFloor = initial?.dungeonFloor ?? 0;
    this.overworldReturnPos = initial?.overworldReturnPos ? { ...initial.overworldReturnPos } : null;
    this.rimCheckpointPos = initial?.rimCheckpointPos ? { ...initial.rimCheckpointPos } : null;
    this.abyssUpgrades = initial?.abyssUpgrades
      ? {
          oxygenTankTier: Math.max(0, Math.min(4, Math.floor(initial.abyssUpgrades.oxygenTankTier || 0))),
          ropeTier: Math.max(0, Math.min(3, Math.floor(initial.abyssUpgrades.ropeTier || 0))),
          gripTier: Math.max(0, Math.min(3, Math.floor(initial.abyssUpgrades.gripTier || 0))),
          grappleTier: Math.max(0, Math.min(2, Math.floor(initial.abyssUpgrades.grappleTier || 0))),
        }
      : { oxygenTankTier: 0, ropeTier: 0, gripTier: 0, grappleTier: 0 };

    this.renderX = exactRenderX;
    this.renderY = exactRenderY;
    this.vx = 0;
    this.vy = 0;
    this.facing = initial?.facing || 'down';
    this.playtimeSec = Math.max(0, Number(initial?.playtimeSec ?? 0) || 0);
    this.deathCount = Math.max(0, Math.floor(Number(initial?.deathCount ?? 0) || 0));

    this.survival = new SurvivalManager(initial?.survival as Partial<SurvivalState> | undefined);
    this.syncAbyssMaxOxygen(false);
    this.progression = new ProgressionManager(initial?.progression as Partial<ProgressionSaveData> | undefined);
    this.tempRunUpgrades = initial?.tempRunUpgrades
      ? {
          bonusAttack: initial.tempRunUpgrades.bonusAttack || 0,
          bonusDefense: initial.tempRunUpgrades.bonusDefense || 0,
          bonusMaxHp: initial.tempRunUpgrades.bonusMaxHp || 0,
          bonusSpeed: initial.tempRunUpgrades.bonusSpeed || 0,
          labels: Array.isArray(initial.tempRunUpgrades.labels) ? [...initial.tempRunUpgrades.labels] : [],
        }
      : { bonusAttack: 0, bonusDefense: 0, bonusMaxHp: 0, bonusSpeed: 0, labels: [] };

    if (initial?.inventory && Array.isArray(initial.inventory)) {
      const loadedLen = Math.max(this.minDisplaySlots, Math.ceil(initial.inventory.length / 5) * 5);
      this.inventory = new Array(loadedLen).fill(null);
      for (let i = 0; i < initial.inventory.length; i++) {
        const raw = initial.inventory[i];
        if (raw && raw.itemId) {
          const safeQty = Math.max(1, Math.min(999999, Math.floor(Number(raw.quantity) || 1)));
          this.inventory[i] = { ...raw, quantity: safeQty };
        }
      }
      this.compactTrailingExtraSlots();
      this.equipment = initial.equipment ? { ...initial.equipment } : {};
      this.wallet = initial.wallet ? { ...initial.wallet } : { copper: 50, silver: 0, gold: 0 };
      this.bankBalanceCopper = Math.max(0, Math.round(initial.bankBalanceCopper ?? 0));
      this.activeHotbarIndex = initial.activeHotbarIndex ?? 0;
    } else {
      this.inventory = new Array(this.minDisplaySlots).fill(null);
      // Kit inicial de sobrevivência em Porto Seguro + suprimentos básicos de expedição do Poço
      this.inventory[0] = { id: 'starter_0', itemId: 'stone_axe', quantity: 1, currentDurability: 60 };
      this.inventory[1] = { id: 'starter_1', itemId: 'stone_pickaxe', quantity: 1, currentDurability: 60 };
      this.inventory[2] = { id: 'starter_2', itemId: 'wooden_sword', quantity: 1, currentDurability: 50 };
      this.inventory[3] = { id: 'starter_3', itemId: 'healing_potion_minor', quantity: 2 };
      this.inventory[4] = { id: 'starter_4', itemId: 'bread', quantity: 2 };
      this.inventory[5] = { id: 'starter_5', itemId: 'wild_berries', quantity: 4 };
      this.inventory[6] = { id: 'starter_6', itemId: 'wheat_seeds', quantity: 3 };
      this.inventory[7] = { id: 'starter_7', itemId: 'grappling_hook', quantity: 1, currentDurability: 200 };
      this.inventory[8] = { id: 'starter_8', itemId: 'dungeon_bridge_kit', quantity: 4 };
      this.inventory[9] = { id: 'starter_9', itemId: 'dungeon_stairs_kit', quantity: 4 };
      this.inventory[10] = { id: 'starter_10', itemId: 'dungeon_base_kit', quantity: 1 };
      this.inventory[11] = { id: 'starter_11', itemId: 'dungeon_rope_kit', quantity: 4 };
      this.equipment = {};
      this.wallet = { copper: 75, silver: 1, gold: 0 };
      this.bankBalanceCopper = 0;
      this.activeHotbarIndex = 0;
    }
  }

  public syncAbyssMaxOxygen(refillDelta: boolean = true) {
    const prevMax = this.survival.maxOxygen;
    const draftO2Bonus = this.progression?.draftBonuses?.oxygenMaxBonus || 0;
    const targetMax = 100 + (this.abyssUpgrades.oxygenTankTier || 0) * 35 + draftO2Bonus;
    this.survival.maxOxygen = targetMax;
    if (refillDelta && targetMax > prevMax) {
      this.survival.oxygen = Math.min(targetMax, this.survival.oxygen + (targetMax - prevMax));
    } else {
      this.survival.oxygen = Math.min(targetMax, this.survival.oxygen);
    }
  }

  public setPosition(x: number, y: number, z?: number) {
    this.tileX = Math.round(x);
    this.tileY = Math.round(y);
    if (typeof z === 'number') this.z = z;
    this.renderX = this.tileX;
    this.renderY = this.tileY;
    this.vx = 0;
    this.vy = 0;
    this.isGrounded = false;
    this.isClimbingWall = false;
    this.isClimbingRope = false;
    this.inUpdraft = false;
    this.isSwimming = false;
    this.isOnIce = false;
    this.wallSide = 0;
    this.wallJumpLockSec = 0;
    this.wallJumpBlendSec = 0;
    this.coyoteTimerSec = 0;
    this.jumpBufferTimer = 0;
    this.dropThroughTimerSec = 0;
    this.ropeDetachCooldownSec = 0;
    this.fallStartY = null;
    this.isMoving = false;
    this.moveProgress = 0;
    this.isGrappleLatched = false;
    this.grappleAnim = null;
  }

  public releaseGrapple(): void {
    this.isGrappleLatched = false;
    this.grappleAnim = null;
  }

  public startGrapple(targetX: number, targetY: number, hookX?: number, hookY?: number) {
    const tx = Number.isFinite(targetX) ? targetX : this.renderX;
    const ty = Number.isFinite(targetY) ? targetY : this.renderY;
    const ax = typeof hookX === 'number' && Number.isFinite(hookX) ? hookX : tx + 0.5;
    const ay = typeof hookY === 'number' && Number.isFinite(hookY) ? hookY : ty + 0.5;
    const dx = ax - (this.renderX + 0.5);
    const dy = ay - (this.renderY + 0.45);
    if (Math.abs(dx) >= Math.abs(dy)) {
      this.facing = dx >= 0 ? 'right' : 'left';
    } else {
      this.facing = dy >= 0 ? 'down' : 'up';
    }
    const dist = Math.max(this.grappleMinLength, Math.hypot(dx, dy));
    this.grappleAnchorX = ax;
    this.grappleAnchorY = ay;
    this.grappleRopeLength = Math.max(this.grappleMinLength, Math.min(this.grappleMaxLength, dist));
    this.isGrappleLatched = true;
    this.grappleAnim = {
      active: true,
      startX: this.renderX,
      startY: this.renderY,
      targetX: tx,
      targetY: ty,
      hookX: ax,
      hookY: ay,
      progress: 1,
      duration: Math.min(0.42, Math.max(0.14, dist * 0.042)),
    };
    this.isGrounded = false;
    this.isClimbingRope = false;
    this.isClimbingWall = false;
    this.fallStartY = null;
    // Impulso inicial leve em direção à âncora ao travar o gancho no ar
    const invD = dist > 0.001 ? 1 / dist : 0;
    this.vx = this.vx * 0.75 + dx * invD * 2.4;
    this.vy = Math.min(this.vy * 0.65, 2.0) + dy * invD * 1.8;
    this.isMoving = true;
    this.moveProgress = 0;
  }

  public isOverweight: boolean = false;

  public tryMove(dir: Direction, world: WorldManager, isRunning: boolean = false): boolean {
    this.facing = dir;
    if (this.isMoving) return false;

    const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    const dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
    const nx = this.tileX + dx;
    const ny = this.tileY + dy;

    if (this.buildingFloor > 0) {
      const flData = world.settlementManager.getBuildingFloorData(
        nx,
        ny,
        this.z,
        this.buildingFloor,
        this.activeBuildingId
      );
      if (!flData) return false;
      const flTile = flData.floor.grid[flData.localY * flData.floor.width + flData.localX] as TileType;
      if (flTile === TileType.STONE_WALL || flTile === TileType.WOOD_WALL || flTile === TileType.CAVE_WALL) {
        return false;
      }
    } else {
      if (world.isSolid(nx, ny, this.z)) {
        return false;
      }
    }

    if (!this.isOverweight && isRunning && this.survival.stamina > 2) {
      this.survival.consumeStamina(1.2);
    }

    this.startTileX = this.tileX;
    this.startTileY = this.tileY;
    this.targetTileX = nx;
    this.targetTileY = ny;
    this.tileX = nx;
    this.tileY = ny;
    this.isMoving = true;
    this.moveProgress = 0;
    return true;
  }

  public update(dt: number, isRunning: boolean, terrainSpeedMult: number = 1.0) {
    if (this.grappleAnim?.active) {
      this.grappleAnim.progress += dt / Math.max(0.08, this.grappleAnim.duration);
      const t = Math.min(1, this.grappleAnim.progress);
      // Curva suave ease-out no deslocamento por corda
      const eased = 1 - Math.pow(1 - t, 2);
      this.renderX = this.grappleAnim.startX + (this.grappleAnim.targetX - this.grappleAnim.startX) * eased;
      this.renderY = this.grappleAnim.startY + (this.grappleAnim.targetY - this.grappleAnim.startY) * eased;
      if (t >= 1) {
        this.renderX = this.grappleAnim.targetX;
        this.renderY = this.grappleAnim.targetY;
        this.grappleAnim = null;
        this.isMoving = false;
      }
      return;
    }

    if (!this.isMoving) {
      this.walkStepFrame = 0;
      return;
    }

    const baseTilesPerSec = !this.isOverweight && isRunning && this.survival.stamina > 3 ? 6.8 : 4.4;
    const overweightMult = this.isOverweight ? 0.2 : 1.0;
    const speed = baseTilesPerSec * Math.max(0.35, terrainSpeedMult) * overweightMult;
    this.moveProgress += dt * speed;
    this.walkAnimTimer += dt * speed;
    if (this.walkAnimTimer >= 0.5) {
      this.walkAnimTimer = 0;
      this.walkStepFrame = this.walkStepFrame === 1 ? 2 : 1;
    }

    if (this.moveProgress >= 1) {
      this.moveProgress = 1;
      this.renderX = this.targetTileX;
      this.renderY = this.targetTileY;
      this.isMoving = false;
    } else {
      this.renderX = this.startTileX + (this.targetTileX - this.startTileX) * this.moveProgress;
      this.renderY = this.startTileY + (this.targetTileY - this.startTileY) * this.moveProgress;
    }
  }

  public jump(fromBuffer: boolean = false): boolean {
    if (this.isOverweight) {
      this.jumpBufferTimer = 0;
      return false;
    }
    // Salto com impulso ao soltar o Grappling Hook (Espaço)
    if (this.isGrappleLatched) {
      this.isGrappleLatched = false;
      this.grappleAnim = null;
      const swingBoostX =
        Math.abs(this.vx) >= 1.2
          ? this.vx * 1.28
          : (this.facing === 'left' ? -3.8 : 3.8);
      this.vx = Math.max(-14.5, Math.min(14.5, swingBoostX));
      this.vy = Math.min(this.vy - 4.8, -13.4);
      this.wallJumpBlendSec = 0.28;
      this.isGrounded = false;
      this.coyoteTimerSec = 0;
      this.jumpBufferTimer = 0;
      this.fallStartY = null;
      return true;
    }
    if (this.grappleAnim?.active) return false;
    if (!fromBuffer) {
      this.jumpBufferTimer = 0.12;
    }
    if (this.isSwimming) {
      this.vy = -7.6;
      this.isGrounded = false;
      this.jumpBufferTimer = 0;
      return true;
    }
    if (this.isGrounded || this.coyoteTimerSec > 0 || this.isClimbingRope) {
      if (this.isClimbingRope) {
        this.ropeDetachCooldownSec = 0.24;
      }
      this.vy = -12.8;
      this.isGrounded = false;
      this.isClimbingRope = false;
      this.coyoteTimerSec = 0;
      this.jumpBufferTimer = 0;
      this.wallJumpBlendSec = 0;
      return true;
    }
    if (
      this.wallSide !== 0 &&
      (this.isClimbingWall || (!this.isGrounded && this.wallJumpLockSec <= 0))
    ) {
      this.vy = -12.2;
      this.vx = -this.wallSide * 6.8;
      this.facing = this.wallSide > 0 ? 'left' : 'right';
      this.wallJumpLockSec = 0.09;
      this.wallJumpBlendSec = 0.24;
      this.isClimbingWall = false;
      this.wallSide = 0;
      this.coyoteTimerSec = 0;
      this.jumpBufferTimer = 0;
      const climbStamMult = Math.max(0.45, 1 - (this.abyssUpgrades.ropeTier || 0) * 0.18);
      this.survival.consumeStamina(4 * climbStamMult);
      return true;
    }
    return false;
  }

  public updateLateralPhysics(
    dt: number,
    moveAxis: number,
    isRunning: boolean,
    isSolidBlock: (tx: number, ty: number) => boolean,
    speedMult: number = 1.0,
    climbAxis: number = 0,
    isRopeAt?: (tx: number, ty: number) => boolean,
    isUpdraftAt?: (tx: number, ty: number) => boolean,
    isWaterAt?: (tx: number, ty: number) => boolean,
    isSlipperyAt?: (tx: number, ty: number) => boolean,
    isOneWayAt?: (tx: number, ty: number) => boolean,
    onFallDamage?: (fallTiles: number) => void,
    isWaterfallAt?: (tx: number, ty: number) => boolean
  ) {
    const halfW = 0.28;
    const collidesPlayerBox = (rx: number, ry: number): boolean => {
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

    if (this.isGrappleLatched) {
      // Física de pêndulo do Grappling Hook: A/D balança, W/S sobe/desce na corda, Espaço salta com impulso
      const safeDt = Math.min(dt, 0.05);
      this.fallStartY = null;
      this.isGrounded = false;
      this.isClimbingRope = false;
      this.isClimbingWall = false;

      const clampedAxis = Math.max(-1, Math.min(1, moveAxis));
      const clampedClimb = this.isOverweight ? 0 : Math.max(-1, Math.min(1, climbAxis));

      const maxLen = Math.min(
        this.grappleMaxLength,
        10.5 + (this.abyssUpgrades.grappleTier || 0) * 2.0
      );
      const reelSpeed = 6.2 * (1 + (this.abyssUpgrades.grappleTier || 0) * 0.12);

      // W (-1) recolhe a corda (sobe); S (+1) solta a corda (desce)
      if (Math.abs(clampedClimb) > 0.08) {
        this.grappleRopeLength = Math.max(
          this.grappleMinLength,
          Math.min(maxLen, this.grappleRopeLength + clampedClimb * reelSpeed * safeDt)
        );
        if (clampedClimb < -0.08) {
          this.survival.consumeStamina(2.0 * safeDt);
        }
      }

      const ax = this.grappleAnchorX;
      const ay = this.grappleAnchorY;
      const px = this.renderX + 0.5;
      const py = this.renderY + 0.45;
      const rx = px - ax;
      const ry = py - ay;
      const curDist = Math.max(0.001, Math.hypot(rx, ry));
      const nx = rx / curDist;
      const ny = ry / curDist;
      // Vetor tangente apontando para a direita na base do pêndulo (+Y é para baixo)
      const tx = ny;
      const ty = -nx;

      // Gravidade + impulso tangencial de balanço com A/D
      this.vy += 26.0 * safeDt;
      const swingAccel = 19.5 * Math.max(0.75, speedMult);
      if (Math.abs(clampedAxis) > 0.05) {
        this.vx += tx * clampedAxis * swingAccel * safeDt;
        this.vy += ty * clampedAxis * swingAccel * safeDt;
        this.facing = clampedAxis < 0 ? 'left' : 'right';
      }

      // Amortecimento suave do ar para manter balanço fluido e estável
      const airDamp = Math.exp(-safeDt * 0.32);
      this.vx *= airDamp;
      this.vy *= airDamp;
      const speedMag = Math.hypot(this.vx, this.vy);
      if (speedMag > 16.5) {
        const s = 16.5 / speedMag;
        this.vx *= s;
        this.vy *= s;
      }

      let candX = this.renderX + this.vx * safeDt;
      let candY = this.renderY + this.vy * safeDt;

      // Restrição de corda esticada do pêndulo
      const nextRx = candX + 0.5 - ax;
      const nextRy = candY + 0.45 - ay;
      const nextDist = Math.max(0.001, Math.hypot(nextRx, nextRy));
      if (nextDist > this.grappleRopeLength || clampedClimb < -0.08) {
        const targetDist = Math.min(nextDist, this.grappleRopeLength);
        const cnx = nextRx / nextDist;
        const cny = nextRy / nextDist;
        candX = ax + cnx * targetDist - 0.5;
        candY = ay + cny * targetDist - 0.45;

        // Cancela velocidade radial para fora da corda (conserva energia tangencial)
        const radialVel = this.vx * cnx + this.vy * cny;
        if (radialVel > 0) {
          this.vx -= radialVel * cnx;
          this.vy -= radialVel * cny;
        }
      }

      // Colisão AABB passo a passo em X e Y contra paredes sólidas
      if (!collidesPlayerBox(candX, this.renderY)) {
        this.renderX = candX;
      } else {
        this.vx *= -0.2;
      }
      if (!collidesPlayerBox(this.renderX, candY)) {
        this.renderY = candY;
      } else {
        this.vy *= -0.2;
      }

      if (this.grappleAnim) {
        this.grappleAnim.active = true;
        this.grappleAnim.hookX = ax;
        this.grappleAnim.hookY = ay;
      }

      this.isMoving = true;
      this.tileX = Math.floor(this.renderX + 0.5);
      this.tileY = Math.floor(this.renderY + 0.92);
      return;
    }

    const safeDt = Math.min(dt, 0.05);
    if (this.wallJumpLockSec > 0) {
      this.wallJumpLockSec = Math.max(0, this.wallJumpLockSec - safeDt);
    }
    if (this.wallJumpBlendSec > 0) {
      this.wallJumpBlendSec = Math.max(0, this.wallJumpBlendSec - safeDt);
    }
    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - safeDt);
    }
    if (this.dropThroughTimerSec > 0) {
      this.dropThroughTimerSec = Math.max(0, this.dropThroughTimerSec - safeDt);
    }
    if (this.ropeDetachCooldownSec > 0) {
      this.ropeDetachCooldownSec = Math.max(0, this.ropeDetachCooldownSec - safeDt);
    }

    const clampedAxis = Math.max(-1, Math.min(1, moveAxis));
    const clampedClimb = this.isOverweight ? 0 : Math.max(-1, Math.min(1, climbAxis));
    const runActive = !this.isOverweight && isRunning && this.survival.stamina > 3;
    const overweightMult = this.isOverweight ? 0.2 : 1.0;
    const horizSpeed = (runActive ? 7.2 : 5.0) * Math.max(0.5, speedMult) * overweightMult;

    const sampleCenterX = Math.floor(this.renderX + 0.5);
    const sampleHeadY = Math.floor(this.renderY + 0.22);
    const sampleBodyY = Math.floor(this.renderY + 0.55);
    const sampleFootY = Math.floor(this.renderY + 0.9);
    const sampleFloorY = Math.floor(this.renderY + 1.04);

    const touchingWater = !!isWaterAt && (isWaterAt(sampleCenterX, sampleBodyY) || isWaterAt(sampleCenterX, sampleFootY));
    const onIce = !touchingWater && this.isGrounded && !!isSlipperyAt && isSlipperyAt(sampleCenterX, sampleFloorY);
    this.isSwimming = touchingWater;
    this.isOnIce = onIce;

    const gripTier = this.abyssUpgrades.gripTier || 0;
    const climbStamMult = Math.max(0.45, 1 - (this.abyssUpgrades.ropeTier || 0) * 0.18);

    if (this.wallJumpLockSec > 0) {
      // Impulso inicial do wallJump com leve controle direcional para evitar sensação rígida
      const targetVx = clampedAxis * horizSpeed;
      this.vx += (targetVx - this.vx) * Math.min(1, safeDt * 2.4);
    } else if (touchingWater) {
      const swimHoriz = horizSpeed * (0.72 + gripTier * 0.12);
      const targetVx = clampedAxis * swimHoriz;
      this.vx += (targetVx - this.vx) * Math.min(1, safeDt * 7.5);
    } else if (onIce) {
      const targetVx = clampedAxis * horizSpeed * 1.12;
      if (Math.abs(clampedAxis) > 0.05) {
        const accelRate = 6.5 + gripTier * 4.5;
        this.vx += (targetVx - this.vx) * Math.min(1, safeDt * accelRate);
      } else {
        const friction = Math.exp(-safeDt * (2.2 + gripTier * 2.0));
        this.vx *= friction;
        if (Math.abs(this.vx) < 0.06) this.vx = 0;
      }
    } else if (this.wallJumpBlendSec > 0) {
      // Transição exponencial suave ao sair do wallJump (sem corte brusco de velocidade)
      const targetVx = clampedAxis * horizSpeed;
      const blendProgress = 1 - this.wallJumpBlendSec / 0.24;
      const airAccel = 6.5 + blendProgress * 12.0;
      this.vx += (targetVx - this.vx) * Math.min(1, safeDt * airAccel);
    } else {
      this.vx = clampedAxis * horizSpeed;
    }

    if (clampedAxis < -0.05) {
      this.facing = 'left';
    } else if (clampedAxis > 0.05) {
      this.facing = 'right';
    } else if (this.facing !== 'left' && this.facing !== 'right') {
      this.facing = 'right';
    }

    // Patch 5.2 (B.1): Detecção robusta de corda no corpo/cabeça/pés/logo abaixo dos pés (para descer com [S])
    let ropeCol: number | null = null;
    if (isRopeAt) {
      const checkCols = [
        sampleCenterX,
        Math.floor(this.renderX + 0.5 - halfW * 0.7),
        Math.floor(this.renderX + 0.5 + halfW * 0.7),
      ];
      for (const c of checkCols) {
        if (
          isRopeAt(c, sampleBodyY) ||
          isRopeAt(c, sampleFootY) ||
          isRopeAt(c, sampleHeadY) ||
          (clampedClimb > 0.1 && isRopeAt(c, sampleFloorY))
        ) {
          ropeCol = c;
          break;
        }
      }
    }
    const touchingRope = ropeCol !== null;
    const touchingUpdraft = !!isUpdraftAt && (isUpdraftAt(sampleCenterX, sampleBodyY) || isUpdraftAt(sampleCenterX, sampleFootY));
    const touchingWaterfall = !!isWaterfallAt && (isWaterfallAt(sampleCenterX, sampleBodyY) || isWaterfallAt(sampleCenterX, sampleFootY));

    const leftWallTouch = isSolidBlock(Math.floor(this.renderX + 0.5 - halfW - 0.14), sampleBodyY);
    const rightWallTouch = isSolidBlock(Math.floor(this.renderX + 0.5 + halfW + 0.14), sampleBodyY);
    this.wallSide = rightWallTouch ? 1 : leftWallTouch ? -1 : 0;

    // A.3: Pressionar Baixo (S / ArrowDown) sobre uma Ponte One-Way atravessa para baixo
    if (
      this.isGrounded &&
      !touchingWater &&
      !touchingRope &&
      clampedClimb > 0.1 &&
      this.dropThroughTimerSec <= 0 &&
      isOneWayAt
    ) {
      const standingCenter = this.renderX + 0.5;
      const lCol = Math.floor(standingCenter - halfW + 0.01);
      const rCol = Math.floor(standingCenter + halfW - 0.01);
      let onOneWay = false;
      let onSolid = false;
      for (let c = lCol; c <= rCol; c++) {
        if (isSolidBlock(c, sampleFloorY)) onSolid = true;
        if (isOneWayAt(c, sampleFloorY)) onOneWay = true;
      }
      if (onOneWay && !onSolid) {
        this.dropThroughTimerSec = 0.26;
        this.isGrounded = false;
        this.coyoteTimerSec = 0;
        this.renderY += 0.14;
        this.vy = Math.max(this.vy, 1.8);
      }
    }

    // Patch 5.2 (B.1): Lógica reescrita da corda — [W] sobe, [S] desce, [A] ou [D] desgruda imediatamente sem travar;
    // teclas opostas simultâneas (W+S ou A+D) resultam em eixo 0 (mantém posição estável sem jitter).
    const wantsRopeDetach = this.isClimbingRope && Math.abs(clampedAxis) > 0.15;
    if (wantsRopeDetach) {
      this.isClimbingRope = false;
      this.ropeDetachCooldownSec = 0.24;
      this.vx = clampedAxis * horizSpeed;
      // Permite desengatar suavemente sem queda brusca instantânea
      this.vy = Math.min(this.vy, 0.5);
    }

    const canEngageRope =
      !this.isOverweight &&
      !touchingWater &&
      touchingRope &&
      this.ropeDetachCooldownSec <= 0 &&
      Math.abs(clampedAxis) <= 0.15 &&
      (Math.abs(clampedClimb) > 0.1 || this.isClimbingRope);

    if (touchingWater) {
      this.isClimbingRope = false;
      this.isClimbingWall = false;
      this.inUpdraft = false;
      this.fallStartY = null;
      const swimVert = 4.8 * (1 + gripTier * 0.12);
      const targetVy = clampedClimb < -0.1 ? -swimVert : clampedClimb > 0.1 ? swimVert : 0.9;
      this.vy += (targetVy - this.vy) * Math.min(1, safeDt * 6.5);
    } else if (canEngageRope && ropeCol !== null) {
      this.isClimbingRope = true;
      this.isClimbingWall = false;
      this.inUpdraft = false;
      this.isGrounded = false;
      this.fallStartY = null;

      // Alinha suavemente ao eixo central da corda sem travar saída lateral
      const targetCenter = ropeCol;
      if (!collidesPlayerBox(targetCenter, this.renderY)) {
        this.renderX += (targetCenter - this.renderX) * Math.min(1, safeDt * 12);
      }
      this.vx = 0;

      // Se apertar S enquanto está apoiado sobre uma ponte one-way com corda abaixo, atravessa para descer
      if (clampedClimb > 0.1 && isOneWayAt && isOneWayAt(ropeCol, sampleFloorY)) {
        this.dropThroughTimerSec = 0.24;
      }

      const climbSpeed = 5.4 * (1 + (this.abyssUpgrades.ropeTier || 0) * 0.1);
      // clampedClimb é -1 (W), +1 (S), ou 0 (W+S simultâneos ou parado) -> nunca trava!
      this.vy = clampedClimb * climbSpeed;

      // Ao chegar ao topo da corda subindo [W], permite sair suavemente para a borda
      if (clampedClimb < -0.1 && isRopeAt && !isRopeAt(ropeCol, sampleHeadY) && !isRopeAt(ropeCol, sampleBodyY)) {
        this.isClimbingRope = false;
        this.ropeDetachCooldownSec = 0.18;
        this.vy = -4.2;
      }

      if (Math.abs(clampedClimb) > 0.1) {
        this.survival.consumeStamina(3.2 * climbStamMult * safeDt);
      }
    } else {
      this.isClimbingRope = false;
      this.inUpdraft = touchingUpdraft;

      if (touchingUpdraft) {
        this.isClimbingWall = false;
        this.isGrounded = false;
        this.fallStartY = null;
        this.vy = Math.max(-8.2, Math.min(this.vy, 2.5) - 34 * safeDt);
      } else if (
        !this.isOverweight &&
        !this.isGrounded &&
        this.wallSide !== 0 &&
        this.wallJumpLockSec <= 0 &&
        this.survival.stamina > 2 &&
        (clampedClimb < -0.1 || Math.sign(clampedAxis) === this.wallSide)
      ) {
        this.isClimbingWall = true;
        this.fallStartY = null;
        if (clampedClimb < -0.1) {
          this.vy = -4.6;
          this.survival.consumeStamina(9.0 * climbStamMult * safeDt);
        } else if (clampedClimb > 0.1) {
          this.vy = 3.8;
        } else {
          this.vy = 0.9;
          this.survival.consumeStamina(2.5 * climbStamMult * safeDt);
        }
      } else {
        this.isClimbingWall = false;
        // Gravidade vertical no eixo Y (para baixo = +Y) + correnteza leve em cachoeiras
        const waterfallPush = touchingWaterfall ? 8.5 : 0;
        this.vy = Math.min(18, this.vy + (26 + waterfallPush) * safeDt);
        if (touchingWaterfall) {
          this.fallStartY = null; // Cachoeira amortece queda livre
        }
      }
    }

    if (runActive && Math.abs(clampedAxis) > 0.05 && this.isGrounded) {
      this.survival.consumeStamina(7.5 * safeDt);
    }

    this.isMoving = Math.abs(this.vx) > 0.1 || !this.isGrounded || this.isClimbingRope || this.isClimbingWall || this.isSwimming;
    if ((Math.abs(clampedAxis) > 0.05 && this.isGrounded) || ((this.isClimbingRope || this.isClimbingWall) && Math.abs(clampedClimb) > 0.1)) {
      this.walkAnimTimer += safeDt * Math.max(3.5, Math.abs(this.vx), Math.abs(this.vy));
      if (this.walkAnimTimer >= 0.45) {
        this.walkAnimTimer = 0;
        this.walkStepFrame = this.walkStepFrame === 1 ? 2 : 1;
      }
    } else {
      this.walkStepFrame = 0;
    }

    // Colisão AABB Horizontal (Eixo X) — Plataformas One-Way nunca bloqueiam na horizontal
    const nextCenterX = this.renderX + 0.5 + this.vx * safeDt;
    const topRow = Math.floor(this.renderY + 0.16);
    const botRow = Math.floor(this.renderY + 0.94);

    if (this.vx > 0) {
      const rightCol = Math.floor(nextCenterX + halfW);
      let blocked = false;
      for (let r = topRow; r <= botRow; r++) {
        if (isSolidBlock(rightCol, r)) {
          blocked = true;
          break;
        }
      }
      if (blocked) {
        this.renderX = rightCol - halfW - 0.5 - 0.001;
        this.vx = 0;
      } else {
        this.renderX = nextCenterX - 0.5;
      }
    } else if (this.vx < 0) {
      const leftCol = Math.floor(nextCenterX - halfW);
      let blocked = false;
      for (let r = topRow; r <= botRow; r++) {
        if (isSolidBlock(leftCol, r)) {
          blocked = true;
          break;
        }
      }
      if (blocked) {
        this.renderX = leftCol + 1 + halfW - 0.5 + 0.001;
        this.vx = 0;
      } else {
        this.renderX = nextCenterX - 0.5;
      }
    }

    // Colisão AABB Vertical (Eixo Y) + Rastreamento de Altura de Queda (A.4)
    const centerX = this.renderX + 0.5;
    const leftCol = Math.floor(centerX - halfW + 0.01);
    const rightCol = Math.floor(centerX + halfW - 0.01);
    const prevBottomY = this.renderY + 1.0;
    const nextY = this.renderY + this.vy * safeDt;

    if (this.vy >= 0) {
      const footRow = Math.floor(nextY + 1.0);
      let landed = false;
      for (let c = leftCol; c <= rightCol; c++) {
        if (isSolidBlock(c, footRow)) {
          landed = true;
          break;
        }
        if (
          this.dropThroughTimerSec <= 0 &&
          isOneWayAt &&
          isOneWayAt(c, footRow) &&
          prevBottomY <= footRow + 0.24
        ) {
          landed = true;
          break;
        }
      }
      if (landed) {
        const landingRenderY = footRow - 1.0;
        if (!touchingWater && this.fallStartY !== null) {
          const fallDist = landingRenderY - this.fallStartY;
          this.fallStartY = null;
          if (fallDist > 4.0) {
            onFallDamage?.(fallDist);
          }
        } else {
          this.fallStartY = null;
        }
        this.renderY = landingRenderY;
        this.vy = 0;
        this.isGrounded = true;
        this.coyoteTimerSec = 0.11;
        this.wallJumpBlendSec = 0;
      } else {
        this.renderY = nextY;
        this.isGrounded = false;
        this.coyoteTimerSec = Math.max(0, this.coyoteTimerSec - safeDt);
        if (!touchingWater && !this.isClimbingRope && !this.isClimbingWall && !this.inUpdraft) {
          this.fallStartY = this.fallStartY === null ? this.renderY : Math.min(this.fallStartY, this.renderY);
        }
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
        this.renderY = headRow + 1 - 0.15;
        this.vy = 0;
        this.isGrounded = false;
      } else {
        this.renderY = nextY;
        this.isGrounded = false;
        this.coyoteTimerSec = Math.max(0, this.coyoteTimerSec - safeDt);
      }
      if (!touchingWater && !this.isClimbingRope && !this.isClimbingWall && !this.inUpdraft) {
        this.fallStartY = this.fallStartY === null ? this.renderY : Math.min(this.fallStartY, this.renderY);
      }
    }

    // Consome salto em buffer (0.12s) assim que tocar o chão, corda ou parede
    if (
      this.jumpBufferTimer > 0 &&
      (this.isGrounded || this.coyoteTimerSec > 0 || this.isClimbingRope || this.isClimbingWall)
    ) {
      this.jump(true);
    }

    this.tileX = Math.floor(this.renderX + 0.5);
    this.tileY = Math.floor(this.renderY + 0.92);
  }

  public getEquippedItem(): InventoryItem | null {
    return this.inventory[this.activeHotbarIndex] || this.equipment.weapon || null;
  }

  private compactTrailingExtraSlots() {
    let lastNonNull = -1;
    for (let i = this.inventory.length - 1; i >= 0; i--) {
      if (this.inventory[i]) {
        lastNonNull = i;
        break;
      }
    }
    const minNeeded = Math.max(this.minDisplaySlots, Math.ceil((lastNonNull + 1) / 5) * 5);
    while (this.inventory.length < minNeeded) {
      this.inventory.push(null);
    }
    if (this.inventory.length > minNeeded) {
      this.inventory.length = minNeeded;
    }
  }

  public addItem(itemId: string, quantity: number = 1): boolean {
    const safeQty = Math.floor(Number(quantity) || 0);
    if (!itemId || !Number.isFinite(safeQty) || safeQty <= 0) return false;
    const def = GameRegistry.items[itemId] || ITEMS[itemId];
    const stackable = !def || (def.type !== 'weapon' && def.type !== 'armor' && def.type !== 'helmet' && def.type !== 'shield' && def.type !== 'tool');

    let remaining = Math.min(999999, safeQty);
    if (stackable) {
      for (let i = 0; i < this.inventory.length; i++) {
        const slot = this.inventory[i];
        if (slot && slot.itemId === itemId) {
          slot.quantity += remaining;
          return true;
        }
      }
    }

    let loopGuard = 0;
    while (remaining > 0 && loopGuard < 500) {
      loopGuard++;
      const emptyIdx = this.inventory.findIndex((s) => !s);
      const addQty = stackable ? remaining : 1;
      const newItem: InventoryItem = {
        id: `inv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${loopGuard}`,
        itemId,
        quantity: addQty,
        currentDurability: def?.maxDurability,
      };
      if (emptyIdx !== -1) {
        this.inventory[emptyIdx] = newItem;
      } else {
        this.inventory.push(newItem);
      }
      remaining -= addQty;
    }
    this.compactTrailingExtraSlots();
    return remaining <= 0;
  }

  public removeFromSlot(slotIndex: number, quantity: number = 1): boolean {
    const qty = Math.floor(Number(quantity) || 0);
    if (slotIndex < 0 || slotIndex >= this.inventory.length || qty <= 0) return false;
    const slot = this.inventory[slotIndex];
    if (!slot || slot.quantity < qty) return false;
    slot.quantity -= qty;
    if (slot.quantity <= 0) {
      this.inventory[slotIndex] = null;
      this.compactTrailingExtraSlots();
    }
    return true;
  }

  public removeItem(itemId: string, quantity: number = 1): boolean {
    const safeQty = Math.floor(Number(quantity) || 0);
    if (safeQty <= 0) return false;
    let total = 0;
    for (const s of this.inventory) {
      if (s && s.itemId === itemId) total += s.quantity;
    }
    if (total < safeQty) return false;

    let rem = safeQty;
    for (let i = 0; i < this.inventory.length && rem > 0; i++) {
      const slot = this.inventory[i];
      if (!slot || slot.itemId !== itemId) continue;
      if (slot.quantity <= rem) {
        rem -= slot.quantity;
        this.inventory[i] = null;
      } else {
        slot.quantity -= rem;
        rem = 0;
      }
    }
    this.compactTrailingExtraSlots();
    return true;
  }

  public equipItem(slotIndex: number): boolean {
    const item = this.inventory[slotIndex];
    if (!item) return false;
    const def = GameRegistry.items[item.itemId] || ITEMS[item.itemId];
    if (!def) return false;

    let equipSlot: keyof PlayerEquipment | null = null;
    if (def.type === 'weapon' || def.type === 'tool') equipSlot = 'weapon';
    else if (def.type === 'armor') equipSlot = 'armor';
    else if (def.type === 'helmet') equipSlot = 'helmet';
    else if (def.type === 'shield') equipSlot = 'shield';
    if (!equipSlot) return false;

    const prev = this.equipment[equipSlot] || null;
    this.equipment[equipSlot] = item;
    this.inventory[slotIndex] = prev;
    this.compactTrailingExtraSlots();
    return true;
  }

  public unequipSlot(slot: keyof PlayerEquipment): boolean {
    const eq = this.equipment[slot];
    if (!eq) return false;
    const emptyIdx = this.inventory.findIndex((s) => !s);
    if (emptyIdx !== -1) {
      this.inventory[emptyIdx] = eq;
    } else {
      this.inventory.push(eq);
    }
    this.equipment[slot] = null;
    this.compactTrailingExtraSlots();
    return true;
  }

  public useActiveItem(): { used: boolean; message: string } {
    const item = this.inventory[this.activeHotbarIndex];
    if (!item) {
      return { used: false, message: 'Nenhum item selecionado na hotbar.' };
    }
    const def = GameRegistry.items[item.itemId] || ITEMS[item.itemId];
    if (!def || def.type !== 'consumable') {
      return { used: false, message: `${def ? def.name : item.itemId} não pode ser consumido.` };
    }
    if (def.foodRestore) this.survival.eat(def.foodRestore, def.staminaRestore || 0);
    else if (def.staminaRestore) this.survival.eat(0, def.staminaRestore);
    if (def.hpRestore) this.survival.heal(def.hpRestore);
    this.removeFromSlot(this.activeHotbarIndex, 1);
    return { used: true, message: `Você consumiu ${def.name}.` };
  }

  public moveOrSwapSlot(fromIndex: number, toIndex: number, splitQuantity?: number): boolean {
    if (fromIndex < 0 || fromIndex >= this.inventory.length || toIndex < 0) return false;
    while (this.inventory.length <= toIndex) {
      this.inventory.push(null);
    }
    if (fromIndex === toIndex) return false;
    const fromItem = this.inventory[fromIndex];
    if (!fromItem) return false;
    const toItem = this.inventory[toIndex];

    if (splitQuantity && splitQuantity > 0 && splitQuantity < fromItem.quantity) {
      if (!toItem) {
        this.inventory[toIndex] = { ...fromItem, id: `inv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, quantity: splitQuantity };
        fromItem.quantity -= splitQuantity;
        this.compactTrailingExtraSlots();
        return true;
      }
      if (toItem.itemId === fromItem.itemId) {
        toItem.quantity += splitQuantity;
        fromItem.quantity -= splitQuantity;
        this.compactTrailingExtraSlots();
        return true;
      }
      return false;
    }

    if (toItem && toItem.itemId === fromItem.itemId) {
      const def = GameRegistry.items[fromItem.itemId] || ITEMS[fromItem.itemId];
      const stackable = !def || (def.type !== 'weapon' && def.type !== 'armor' && def.type !== 'helmet' && def.type !== 'shield' && def.type !== 'tool');
      if (stackable) {
        toItem.quantity += fromItem.quantity;
        this.inventory[fromIndex] = null;
        this.compactTrailingExtraSlots();
        return true;
      }
    }

    this.inventory[toIndex] = fromItem;
    this.inventory[fromIndex] = toItem;
    this.compactTrailingExtraSlots();
    return true;
  }

  public splitSlot(slotIndex: number, amount?: number): boolean {
    const item = this.inventory[slotIndex];
    if (!item || item.quantity <= 1) return false;
    const emptyIdx = this.inventory.findIndex((s) => !s);
    const splitQty = amount && amount > 0 && amount < item.quantity ? amount : Math.floor(item.quantity / 2);
    if (splitQty <= 0) return false;
    item.quantity -= splitQty;
    const newStack: InventoryItem = {
      ...item,
      id: `inv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      quantity: splitQty,
    };
    if (emptyIdx !== -1) {
      this.inventory[emptyIdx] = newStack;
    } else {
      this.inventory.push(newStack);
    }
    this.compactTrailingExtraSlots();
    return true;
  }

  public sortInventory(by: 'name' | 'weight' | 'type') {
    const items = this.inventory.filter((s): s is InventoryItem => !!s);
    items.sort((a, b) => {
      const defA = GameRegistry.items[a.itemId] || ITEMS[a.itemId];
      const defB = GameRegistry.items[b.itemId] || ITEMS[b.itemId];
      if (by === 'name') {
        return (defA?.name || a.itemId).localeCompare(defB?.name || b.itemId);
      }
      if (by === 'weight') {
        return ((defB?.weight || 0) * b.quantity) - ((defA?.weight || 0) * a.quantity);
      }
      return (defA?.type || '').localeCompare(defB?.type || '');
    });
    const targetLen = Math.max(this.minDisplaySlots, Math.ceil(items.length / 5) * 5);
    this.inventory = new Array(targetLen).fill(null);
    for (let i = 0; i < items.length; i++) {
      this.inventory[i] = items[i];
    }
  }

  public getCurrentWeight(): number {
    let total = 0;
    for (const s of this.inventory) {
      if (!s) continue;
      const def = GameRegistry.items[s.itemId] || ITEMS[s.itemId];
      total += (def?.weight ?? 0.5) * s.quantity;
    }
    return Math.round(total * 10) / 10;
  }

  public getTotalCopper(): number {
    return walletToCopper(this.wallet);
  }

  public addMoney(copper: number) {
    const total = Math.max(0, this.getTotalCopper() + Math.round(copper));
    this.wallet = copperToWallet(total);
  }

  public removeMoney(copper: number): boolean {
    const current = this.getTotalCopper();
    const cost = Math.round(copper);
    if (current < cost) return false;
    this.wallet = copperToWallet(current - cost);
    return true;
  }

  public depositToBank(copper: number): { success: boolean; message: string; amount: number } {
    const amt = Math.round(copper);
    if (amt <= 0) return { success: false, message: 'Informe um valor positivo para depósito.', amount: 0 };
    if (!this.removeMoney(amt)) {
      return { success: false, message: 'Moedas insuficientes na carteira para depositar.', amount: 0 };
    }
    this.bankBalanceCopper += amt;
    return { success: true, message: `Depositou ${amt} 🟤 no Banco Cívico.`, amount: amt };
  }

  public withdrawFromBank(copper: number): { success: boolean; message: string; amount: number } {
    const amt = Math.min(this.bankBalanceCopper, Math.round(copper));
    if (amt <= 0) {
      return { success: false, message: 'Saldo bancário insuficiente para saque.', amount: 0 };
    }
    this.bankBalanceCopper -= amt;
    this.addMoney(amt);
    return { success: true, message: `Sacou ${amt} 🟤 do Banco Cívico.`, amount: amt };
  }

  public applyBankInterest(rate: number): number {
    if (this.bankBalanceCopper <= 0 || rate <= 0) return 0;
    const gain = Math.max(1, Math.round(this.bankBalanceCopper * rate));
    this.bankBalanceCopper += gain;
    return gain;
  }

  public addTempRunUpgrade(upgrade: {
    bonusAttack?: number;
    bonusDefense?: number;
    bonusMaxHp?: number;
    bonusSpeed?: number;
    label: string;
  }) {
    this.tempRunUpgrades.bonusAttack += upgrade.bonusAttack || 0;
    this.tempRunUpgrades.bonusDefense += upgrade.bonusDefense || 0;
    const hpDelta = upgrade.bonusMaxHp || 0;
    this.tempRunUpgrades.bonusMaxHp += hpDelta;
    this.tempRunUpgrades.bonusSpeed += upgrade.bonusSpeed || 0;
    if (upgrade.label) {
      this.tempRunUpgrades.labels.push(upgrade.label);
    }
    if (hpDelta > 0) {
      this.survival.maxHp += hpDelta;
      this.survival.hp = Math.min(this.survival.maxHp, this.survival.hp + hpDelta);
    }
  }

  public clearTempRunUpgrades(): boolean {
    const hadAny =
      this.tempRunUpgrades.bonusAttack > 0 ||
      this.tempRunUpgrades.bonusDefense > 0 ||
      this.tempRunUpgrades.bonusMaxHp > 0 ||
      this.tempRunUpgrades.bonusSpeed > 0 ||
      this.tempRunUpgrades.labels.length > 0;
    if (!hadAny) return false;

    if (this.tempRunUpgrades.bonusMaxHp > 0) {
      this.survival.maxHp = Math.max(20, this.survival.maxHp - this.tempRunUpgrades.bonusMaxHp);
      this.survival.hp = Math.min(this.survival.hp, this.survival.maxHp);
    }
    this.tempRunUpgrades = {
      bonusAttack: 0,
      bonusDefense: 0,
      bonusMaxHp: 0,
      bonusSpeed: 0,
      labels: [],
    };
    return true;
  }

  /**
   * B.1: Ao morrer, o jogador dropa 20% dos itens comuns + 1 item equipável aleatório.
   */
  public extractDeathLootPayload(): {
    items: Array<{ itemId: string; quantity: number }>;
    commonDroppedCount: number;
    equipableDroppedItemId: string | null;
  } {
    const droppedMap = new Map<string, number>();
    let commonDroppedCount = 0;
    const equipableTypes = new Set(['weapon', 'tool', 'armor', 'helmet', 'shield']);

    let totalCommonUnits = 0;
    const commonSlots: Array<{ index: number; item: InventoryItem }> = [];
    for (let i = 0; i < this.maxSlots; i++) {
      const slot = this.inventory[i];
      if (!slot || slot.quantity <= 0) continue;
      const def = GameRegistry.items[slot.itemId] || ITEMS[slot.itemId];
      if (def && equipableTypes.has(def.type)) continue;
      commonSlots.push({ index: i, item: slot });
      totalCommonUnits += slot.quantity;
    }

    // 20% dos itens comuns (com acumulador fracionário para preservar exatamente ~20%)
    const targetDropTotal = totalCommonUnits > 0 ? Math.max(totalCommonUnits >= 3 ? 1 : 0, Math.round(totalCommonUnits * 0.2)) : 0;
    let fracAccum = 0;
    let droppedSoFar = 0;

    for (const entry of commonSlots) {
      const exact = entry.item.quantity * 0.2;
      fracAccum += exact - Math.floor(exact);
      let dropQty = Math.floor(exact);
      if (fracAccum >= 0.999) {
        dropQty += 1;
        fracAccum -= 1;
      }
      dropQty = Math.min(entry.item.quantity, dropQty);
      if (dropQty > 0) {
        entry.item.quantity -= dropQty;
        if (entry.item.quantity <= 0) this.inventory[entry.index] = null;
        droppedMap.set(entry.item.itemId, (droppedMap.get(entry.item.itemId) || 0) + dropQty);
        droppedSoFar += dropQty;
        commonDroppedCount += dropQty;
      }
    }

    // Ajuste fino caso arredondamento tenha ficado abaixo da meta de 20%
    if (droppedSoFar < targetDropTotal) {
      for (const entry of commonSlots) {
        if (droppedSoFar >= targetDropTotal) break;
        const current = this.inventory[entry.index];
        if (!current || current.quantity <= 0) continue;
        current.quantity -= 1;
        if (current.quantity <= 0) this.inventory[entry.index] = null;
        droppedMap.set(current.itemId, (droppedMap.get(current.itemId) || 0) + 1);
        droppedSoFar += 1;
        commonDroppedCount += 1;
      }
    }

    // + 1 item equipável aleatório (de slots equipados ou do inventário)
    type EquipCandidate =
      | { source: 'equipment'; slotKey: keyof PlayerEquipment; itemId: string }
      | { source: 'inventory'; index: number; itemId: string };
    const candidates: EquipCandidate[] = [];

    const eqKeys: Array<keyof PlayerEquipment> = ['weapon', 'armor', 'helmet', 'shield'];
    for (const k of eqKeys) {
      const eq = this.equipment[k];
      if (eq) candidates.push({ source: 'equipment', slotKey: k, itemId: eq.itemId });
    }
    for (let i = 0; i < this.maxSlots; i++) {
      const slot = this.inventory[i];
      if (!slot || slot.quantity <= 0) continue;
      const def = GameRegistry.items[slot.itemId] || ITEMS[slot.itemId];
      if (def && equipableTypes.has(def.type)) {
        candidates.push({ source: 'inventory', index: i, itemId: slot.itemId });
      }
    }

    let equipableDroppedItemId: string | null = null;
    if (candidates.length > 0) {
      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      equipableDroppedItemId = chosen.itemId;
      if (chosen.source === 'equipment') {
        this.equipment[chosen.slotKey] = null;
      } else {
        const invSlot = this.inventory[chosen.index];
        if (invSlot) {
          invSlot.quantity -= 1;
          if (invSlot.quantity <= 0) this.inventory[chosen.index] = null;
        }
      }
      droppedMap.set(chosen.itemId, (droppedMap.get(chosen.itemId) || 0) + 1);
    }

    const items: Array<{ itemId: string; quantity: number }> = [];
    for (const [itemId, quantity] of droppedMap.entries()) {
      items.push({ itemId, quantity });
    }
    return { items, commonDroppedCount, equipableDroppedItemId };
  }

  public setAppearance(next: Partial<CharacterAppearance>) {
    this.appearance = cloneCharacterAppearance(next);
  }

  public getExactDepth(cavernDepth: number = 80): number {
    if (this.dungeonFloor <= 0) return 0;
    const playableSpan = Math.max(1, cavernDepth - 6);
    const frac = Math.max(0, Math.min(0.99, (this.renderY - 3) / playableSpan));
    return Math.round((this.dungeonFloor + frac) * 10) / 10;
  }

  public toSaveData(): PlayerSaveData {
    const exactX = Math.round(this.renderX * 100) / 100;
    const exactY = Math.round(this.renderY * 100) / 100;
    return {
      name: this.name,
      appearance: cloneCharacterAppearance(this.appearance),
      playtimeSec: Math.round(this.playtimeSec * 10) / 10,
      deathCount: this.deathCount,
      tileX: this.tileX,
      tileY: this.tileY,
      depthX: exactX,
      depthY: exactY,
      exactDepth: this.getExactDepth(),
      depthMeters: this.dungeonFloor > 0 ? Math.max(0, Math.round(this.renderY - 3)) : 0,
      z: this.z,
      buildingFloor: this.buildingFloor,
      activeBuildingId: this.activeBuildingId,
      activeWellId: this.activeWellId,
      dungeonFloor: this.dungeonFloor,
      overworldReturnPos: this.overworldReturnPos ? { ...this.overworldReturnPos } : null,
      rimCheckpointPos: this.rimCheckpointPos ? { ...this.rimCheckpointPos } : null,
      abyssUpgrades: { ...this.abyssUpgrades },
      worldPos: {
        x: exactX,
        y: exactY,
        z: this.z,
        elevation: Math.max(0, this.z),
        buildingFloor: this.buildingFloor,
      },
      facing: this.facing,
      survival: this.survival.toSnapshot(),
      progression: this.progression.toSaveData(),
      inventory: this.inventory.map((s) => (s ? { ...s } : null)),
      equipment: { ...this.equipment },
      activeHotbarIndex: this.activeHotbarIndex,
      wallet: { ...this.wallet },
      bankBalanceCopper: this.bankBalanceCopper,
      tempRunUpgrades: {
        ...this.tempRunUpgrades,
        labels: [...this.tempRunUpgrades.labels],
      },
    };
  }
}
