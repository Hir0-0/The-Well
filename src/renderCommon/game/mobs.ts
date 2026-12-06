/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * mobs.ts - Spawner e IA de Criaturas, Chefes Multi-Fase e Ecologia Trófica.
 */

import { MOBS, MobDefinition, DUNGEON_ARENA_BOSS_BY_BLOCK } from './data/mobData';
import { GameRegistry } from './data/customRegistry';
import { resolveCanonicalMobSpriteMeta } from './data/tibiaAssetsRegistry';
import {
  TIBIA_RANGED_MOB_IDS,
  TIBIA_FLYER_MOB_IDS,
  TIBIA_WALL_CLIMBER_MOB_IDS,
  TIBIA_CHARGER_MOB_IDS,
} from './data/tibiaData';
import { getWellFloorTibiaMobPool, pickTibiaMobForWellFloor } from '../world/wellDungeon';
import type { WorldManager } from './world';
import type { Player } from './player';
import type { MapManager } from './mapManager';
import type { EcosystemManager } from './ecosystemManager';
import type { ElementalAura } from './elements';

export type MobBehaviorState =
  | 'wandering'
  | 'grazing'
  | 'flocking'
  | 'hunting'
  | 'fleeing'
  | 'migrating'
  | 'defending'
  | 'CHARGER'
  | 'FLYER'
  | 'SHOOTER';

export interface MobInstance {
  uid: string;
  mobId: string;
  def: MobDefinition;
  tileX: number;
  tileY: number;
  z: number;
  buildingFloor?: number;
  buildingId?: string;
  renderX: number;
  renderY: number;
  isMoving: boolean;
  moveProgress: number;
  startTileX: number;
  startTileY: number;
  targetTileX: number;
  targetTileY: number;
  currentHp: number;
  lastAttackSec: number;
  isAggro: boolean;
  walkCycleTimer: number;
  bossPhase?: number;
  enraged?: boolean;
  lastSpecialSkillSec?: number;
  telegraphStartWorldSec?: number;
  telegraphDurationSec?: number;
  telegraphUntilSec?: number;
  telegraphX?: number;
  telegraphY?: number;
  telegraphRadius?: number;
  telegraphColor?: string;
  behaviorState?: MobBehaviorState;
  packId?: string;
  packRole?: 'alpha' | 'member';
  isDiseased?: boolean;
  diseaseUntilSec?: number;
  immuneUntilSec?: number;
  isOffspring?: boolean;
  parentUid?: string;
  isMigrating?: boolean;
  migrationDirX?: number;
  migrationDirY?: number;
  wellId?: string | null;
  dungeonFloor?: number;
  isLootSlime?: boolean;
  droppedPayload?: Array<{ itemId: string; quantity: number }>;
  ownerName?: string;
  ambientAttackCooldownSec?: number;
  // Patch 3.0 Etapa D: Isolamento de aggro de Boss, Arena e Ecossistema
  spawnX?: number;
  spawnY?: number;
  spawnBiomeId?: string;
  isArenaBoss?: boolean;
  isDungeonInvader?: boolean;
  // Patch 5.0 Etapa C: Física lateral e salto de Loot Slime no Poço
  vy?: number;
  jumpCooldownSec?: number;
  // Patch 5.1 Etapa C (C.1 / C.2 / C.6): Tiro parado, escalada de parede e habilidades de terreno de Boss
  isAimingRanged?: boolean;
  rangedAimDelaySec?: number;
  rangedFreezeRemainingSec?: number;
  isClimbingWall?: boolean;
  climbWallSide?: -1 | 0 | 1;
  lastTerrainSkillSec?: number;
  // Patch 5.2 (B.7): Cache de pathfinding vertical 2D para escaladores e voadores
  verticalPath?: Array<{ x: number; y: number }>;
  verticalPathTimerSec?: number;
  // Patch 5.2 Etapa C: Vínculo de mob com Evento de Fenda (4 Waves)
  riftEventId?: string;
  riftWave?: number;
  // Patch 5.3 Etapa 2: Sistema Elemental (Aura, Veneno acumulável, Congelamento, Quebra de Defesa e Queimadura)
  elementalAura?: ElementalAura | null;
  poisonStacks?: number;
  poisonUntilSec?: number;
  poisonNextTickSec?: number;
  poisonDamagePerTick?: number;
  frozenUntilSec?: number;
  slowUntilSec?: number;
  slowFactor?: number;
  defenseDebuffUntilSec?: number;
  burnUntilSec?: number;
  burnNextTickSec?: number;
  burnDamagePerTick?: number;
  // Patch 5.3 Etapa 3: Flash de impacto visual (Juice)
  hitFlashUntilSec?: number;
  // Patch 5.5 (TAREFA 10): Arquétipo CHARGER (investida telegráfica + recarga) e vínculo de sala
  chargePhase?: 'idle' | 'windup' | 'dashing' | 'recover';
  chargeTimerSec?: number;
  chargeDirX?: number;
  chargeDirY?: number;
  chargeCooldownSec?: number;
  roomTier?: number;
  // Patch 5.5 (TAREFA 11): Arquétipos FLYER (mergulho aéreo) e SHOOTER (projétil parabólico)
  flyerPhase?: 'hover' | 'telegraph' | 'diving' | 'pullup';
  flyerTimerSec?: number;
  flyerDiveTargetX?: number;
  flyerDiveTargetY?: number;
  flyerCooldownSec?: number;
  shooterCooldownSec?: number;
  shooterAimTimerSec?: number;
  shooterTargetX?: number;
  shooterTargetY?: number;
}

export interface MobParabolicProjectile {
  id: string;
  mobUid: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  damage: number;
  color: string;
  wellId: string | null;
  dungeonFloor: number;
  z: number;
  ageSec: number;
  maxAgeSec: number;
}

export const RANGED_CAVERN_MOB_IDS = new Set([
  'abyss_crawler',
  'poco_dune_stalker',
  'poco_frost_wraith',
  'poco_magma_hound',
  ...TIBIA_RANGED_MOB_IDS,
]);

export const WALL_CLIMBER_MOB_IDS = new Set([
  'giant_spider',
  'abyss_crawler',
  'cave_bat',
  ...TIBIA_WALL_CLIMBER_MOB_IDS,
]);

export const CHARGER_MOB_IDS = new Set([
  'wild_boar',
  'brown_bear',
  'prairie_bison',
  'poco_dune_stalker',
  'poco_magma_hound',
  'wild_wolf',
  ...TIBIA_CHARGER_MOB_IDS,
]);

export const FLYER_MOB_IDS = new Set([
  'cave_bat',
  'dire_owl',
  'golden_eagle',
  'poco_frost_wraith',
  ...TIBIA_FLYER_MOB_IDS,
]);

export const SHOOTER_MOB_IDS = new Set([
  'abyss_crawler',
  'poco_dune_stalker',
  'poco_frost_wraith',
  'poco_magma_hound',
  'goblin_scout',
  'cave_skeleton',
  ...TIBIA_RANGED_MOB_IDS,
]);

export interface SerializedLootSlime {
  tileX: number;
  tileY: number;
  z: number;
  wellId: string | null;
  dungeonFloor: number;
  droppedPayload: Array<{ itemId: string; quantity: number }>;
  ownerName?: string;
  currentHp: number;
}

export class MobManager {
  public mobs: Map<string, MobInstance> = new Map();
  public parabolicProjectiles: MobParabolicProjectile[] = [];
  private nextUid: number = 1;
  private nextProjUid: number = 1;
  private spawnAccumSec: number = 0;
  private aiDecisionAccumSec: number = 0;
  private seededDummy: boolean = false;
  private seededBossChunks: Set<string> = new Set();
  private seededDungeonFloors: Set<string> = new Set();
  private roomRepopulateCooldowns: Map<string, number> = new Map();

  public onLootSlimeKilledByMob?: (slime: MobInstance, killerMob: MobInstance) => void;
  public onBossReset?: (mob: MobInstance) => void;
  public onParabolicProjectileHit?: (proj: MobParabolicProjectile, player: Player) => void;

  public createMob(
    mobId: string,
    x: number,
    y: number,
    z: number = 0,
    opts?: {
      buildingFloor?: number;
      buildingId?: string;
      isOffspring?: boolean;
      packId?: string;
      packRole?: 'alpha' | 'member';
      parentUid?: string;
      wellId?: string | null;
      dungeonFloor?: number;
      isLootSlime?: boolean;
      droppedPayload?: Array<{ itemId: string; quantity: number }>;
      ownerName?: string;
      currentHp?: number;
      spawnBiomeId?: string;
      isArenaBoss?: boolean;
      isDungeonInvader?: boolean;
      riftEventId?: string;
      riftWave?: number;
    }
  ): MobInstance | null {
    const def = GameRegistry.mobs[mobId] || MOBS[mobId];
    if (!def) return null;

    const uid = `mob_${this.nextUid++}`;
    const canonicalMeta = resolveCanonicalMobSpriteMeta(mobId);
    const mobDef: MobDefinition = {
      ...def,
      ...(canonicalMeta
        ? {
            customSpriteId: canonicalMeta.spriteId,
            spritePath: canonicalMeta.url,
          }
        : {}),
    };
    if (opts?.isLootSlime && opts?.ownerName) {
      mobDef.name = `Loot Slime (${opts.ownerName})`;
    }
    const sx = Math.round(x);
    const sy = Math.round(y);
    const mob: MobInstance = {
      uid,
      mobId,
      def: mobDef,
      tileX: sx,
      tileY: sy,
      z,
      buildingFloor: opts?.buildingFloor ?? 0,
      buildingId: opts?.buildingId,
      renderX: sx,
      renderY: sy,
      isMoving: false,
      moveProgress: 0,
      startTileX: sx,
      startTileY: sy,
      targetTileX: sx,
      targetTileY: sy,
      currentHp: opts?.currentHp ?? mobDef.maxHp,
      lastAttackSec: -999,
      isAggro: mobDef.isBoss ? false : !!mobDef.isAggressive,
      walkCycleTimer: 0,
      bossPhase: mobDef.isBoss ? 1 : undefined,
      behaviorState: 'wandering',
      isOffspring: opts?.isOffspring,
      packId: opts?.packId,
      packRole: opts?.packRole,
      parentUid: opts?.parentUid,
      wellId: opts?.wellId ?? null,
      dungeonFloor: opts?.dungeonFloor ?? 0,
      isLootSlime: !!opts?.isLootSlime,
      droppedPayload: opts?.droppedPayload ? opts.droppedPayload.map((it) => ({ ...it })) : undefined,
      ownerName: opts?.ownerName,
      ambientAttackCooldownSec: 0,
      spawnX: sx,
      spawnY: sy,
      spawnBiomeId: opts?.spawnBiomeId,
      isArenaBoss: opts?.isArenaBoss,
      isDungeonInvader: opts?.isDungeonInvader,
      riftEventId: opts?.riftEventId,
      riftWave: opts?.riftWave,
    };

    this.mobs.set(uid, mob);
    return mob;
  }

  public resetBossMob(mob: MobInstance) {
    const sx = mob.spawnX ?? mob.tileX;
    const sy = mob.spawnY ?? mob.tileY;
    mob.currentHp = mob.def.maxHp;
    mob.bossPhase = 1;
    mob.enraged = false;
    mob.isAggro = false;
    mob.behaviorState = 'wandering';
    mob.telegraphStartWorldSec = undefined;
    mob.telegraphDurationSec = undefined;
    mob.telegraphUntilSec = undefined;
    mob.telegraphX = undefined;
    mob.telegraphY = undefined;
    mob.telegraphRadius = undefined;
    mob.telegraphColor = undefined;
    mob.tileX = sx;
    mob.tileY = sy;
    mob.renderX = sx;
    mob.renderY = sy;
    mob.startTileX = sx;
    mob.startTileY = sy;
    mob.targetTileX = sx;
    mob.targetTileY = sy;
    mob.isMoving = false;
    mob.moveProgress = 0;
    mob.elementalAura = null;
    mob.poisonStacks = 0;
    mob.poisonUntilSec = 0;
    mob.poisonNextTickSec = 0;
    mob.poisonDamagePerTick = 0;
    mob.frozenUntilSec = 0;
    mob.slowUntilSec = 0;
    mob.slowFactor = 1.0;
    mob.defenseDebuffUntilSec = 0;
    mob.hitFlashUntilSec = 0;
    mob.burnUntilSec = 0;
    mob.burnNextTickSec = 0;
    mob.burnDamagePerTick = 0;
    this.onBossReset?.(mob);
  }

  public createLootSlime(
    x: number,
    y: number,
    z: number,
    wellId: string | null,
    dungeonFloor: number,
    payload: Array<{ itemId: string; quantity: number }>,
    ownerName?: string
  ): MobInstance | null {
    return this.createMob('loot_slime', x, y, z, {
      wellId: wellId ?? null,
      dungeonFloor: dungeonFloor ?? 0,
      isLootSlime: true,
      droppedPayload: payload,
      ownerName,
    });
  }

  public getLootSlimesCount(): number {
    let count = 0;
    for (const m of this.mobs.values()) {
      if (m.isLootSlime) count++;
    }
    return count;
  }

  public serializeLootSlimes(): SerializedLootSlime[] {
    const list: SerializedLootSlime[] = [];
    for (const m of this.mobs.values()) {
      if (!m.isLootSlime) continue;
      list.push({
        tileX: m.tileX,
        tileY: m.tileY,
        z: m.z,
        wellId: m.wellId ?? null,
        dungeonFloor: m.dungeonFloor ?? 0,
        droppedPayload: (m.droppedPayload || []).map((it) => ({ ...it })),
        ownerName: m.ownerName,
        currentHp: m.currentHp,
      });
    }
    return list;
  }

  public deserializeLootSlimes(saved: any[]) {
    for (const [uid, m] of Array.from(this.mobs.entries())) {
      if (m.isLootSlime) this.mobs.delete(uid);
    }
    if (!Array.isArray(saved)) return;
    for (const s of saved) {
      this.createMob('loot_slime', s.tileX, s.tileY, s.z ?? 0, {
        wellId: s.wellId ?? null,
        dungeonFloor: s.dungeonFloor ?? 0,
        isLootSlime: true,
        droppedPayload: Array.isArray(s.droppedPayload) ? s.droppedPayload : [],
        ownerName: s.ownerName,
        currentHp: typeof s.currentHp === 'number' ? s.currentHp : undefined,
      });
    }
  }

  public clearDungeonMobs(wellId?: string) {
    for (const [uid, m] of Array.from(this.mobs.entries())) {
      if ((m.dungeonFloor ?? 0) <= 0 && !m.wellId) continue;
      if (wellId && m.wellId !== wellId) continue;
      if (m.isLootSlime) continue;
      this.mobs.delete(uid);
    }
    if (!wellId) {
      this.seededDungeonFloors.clear();
    } else {
      for (const key of Array.from(this.seededDungeonFloors)) {
        if (key.startsWith(`${wellId}|`)) {
          this.seededDungeonFloors.delete(key);
        }
      }
    }
  }

  public ensureDungeonFloorMobs(world: WorldManager, wellId: string, floor: number) {
    // E.1: Poços pacificados tornam-se extensão pacífica da cidade — nenhum mob hostil ou boss nasce neles
    if (world.wellDungeon.isPacified(wellId)) {
      this.clearDungeonMobs(wellId);
      return;
    }

    const key = `${wellId}|${floor}`;
    if (this.seededDungeonFloors.has(key)) return;
    this.seededDungeonFloors.add(key);

    const layout = world.wellDungeon.getFloorLayout(wellId, floor);
    const biomeId = layout.biome.id;

    // D.2: Em andares múltiplos de 10 (10, 20, ..., 100), invoca o Boss de Arena dentro da sala fechada
    if (
      layout.isBossArena &&
      !world.wellDungeon.isArenaCleared(wellId, floor) &&
      layout.bossSpawnX !== undefined &&
      layout.bossSpawnY !== undefined
    ) {
      const bossId = DUNGEON_ARENA_BOSS_BY_BLOCK[layout.biome.blockIndex] || 'boss_poco_verde';
      this.createMob(bossId, layout.bossSpawnX, layout.bossSpawnY, 0, {
        wellId,
        dungeonFloor: floor,
        spawnBiomeId: biomeId,
        isArenaBoss: true,
      });
    }

    // B.1 + D.3: Cadeia alimentar adaptada ao bioma do Poço (fauna comestível + predadores)
    const catalog = Object.values(GameRegistry.mobs).length > 0 ? Object.values(GameRegistry.mobs) : Object.values(MOBS);
    const biomeHerbivores = catalog.filter(
      (d) =>
        !d.isBoss &&
        d.id !== 'loot_slime' &&
        (d.diet === 'herbivore' || d.id === 'poco_greenshell') &&
        d.allowedBiomes.includes(biomeId)
    );
    const fallbackFauna = catalog.filter(
      (d) => d.id === 'poco_greenshell' || d.id === 'poco_dune_scarab' || d.id === 'poco_frost_mite' || d.id === 'wild_rabbit'
    );
    const herbPool = biomeHerbivores.length > 0 ? biomeHerbivores : fallbackFauna;
    const biomeCarnivores = catalog.filter(
      (d) =>
        !d.isBoss &&
        (d.diet === 'carnivore' || d.isAggressive) &&
        (d.allowedBiomes.includes(biomeId) ||
          d.id === 'abyss_crawler' ||
          d.id === 'giant_spider' ||
          d.id === 'cave_bat')
    );

    const tibiaFloorPool = getWellFloorTibiaMobPool(floor);
    const desiredCount = Math.min(22, Math.max(9, Math.floor(layout.islands.length * 0.5)));
    let spawned = 0;
    for (let i = 1; i < layout.islands.length && spawned < desiredCount; i++) {
      const isl = layout.islands[i];
      if (layout.isBossArena && isl.isExit) continue;
      const offsets: Array<[number, number, boolean]> = [
        [0, 0, true],
        [1, 0, false],
        [-1, 0, true],
      ];
      for (const [ox, oy, preferHerb] of offsets) {
        if (spawned >= desiredCount) break;
        const sx = isl.cx + ox;
        const sy = isl.cy + oy;
        if (!world.wellDungeon.isWalkable(wellId, floor, sx, sy)) continue;
        let chosen: string;
        if (tibiaFloorPool.length > 0 && spawned % 2 === 0) {
          chosen = pickTibiaMobForWellFloor(floor, i + spawned);
        } else {
          const pool = preferHerb && herbPool.length > 0 ? herbPool : biomeCarnivores;
          chosen = pool[(i + spawned) % Math.max(1, pool.length)]?.id || 'abyss_crawler';
        }
        this.createMob(chosen, sx, sy, 0, {
          wellId,
          dungeonFloor: floor,
          spawnBiomeId: biomeId,
        });
        spawned++;
      }
    }
  }

  /**
   * Patch 5.5 (TAREFA 10): Repovoa uma sala vertical (roomTier 0..7) do andar do Poço
   * quando ela foi esvaziada e o jogador está a distância segura, mantendo o ecossistema vivo.
   */
  public repopulateRoom(
    world: WorldManager,
    wellId: string,
    floor: number,
    roomTier: number,
    playerX?: number,
    playerY?: number
  ): number {
    if (!wellId || floor <= 0) return 0;
    if (world.wellDungeon.isPacified(wellId)) return 0;

    const layout = world.wellDungeon.getFloorLayout(wellId, floor);
    const clampedTier = Math.max(0, Math.min(layout.verticalChambers.length - 1, Math.floor(roomTier)));
    const chamber = layout.verticalChambers[clampedTier];
    if (!chamber) return 0;
    if (layout.isBossArena && clampedTier === 7) return 0;

    let totalFloorMobs = 0;
    let roomMobCount = 0;
    for (const m of this.mobs.values()) {
      if ((m.wellId ?? null) !== wellId || (m.dungeonFloor ?? 0) !== floor) continue;
      if (m.isLootSlime || m.def.isBoss) continue;
      totalFloorMobs++;
      if (m.tileY >= chamber.minY && m.tileY <= chamber.maxY) {
        roomMobCount++;
      }
    }

    const maxFloorMobs = 24;
    const targetRoomMobs = Math.min(4, 2 + Math.floor(floor / 18));
    if (totalFloorMobs >= maxFloorMobs || roomMobCount >= targetRoomMobs) return 0;

    const biomeId = layout.biome.id;
    const catalog =
      Object.values(GameRegistry.mobs).length > 0 ? Object.values(GameRegistry.mobs) : Object.values(MOBS);
    const roomPool = catalog.filter(
      (d) =>
        !d.isBoss &&
        d.id !== 'loot_slime' &&
        d.id !== 'training_dummy' &&
        (d.allowedBiomes.includes(biomeId) ||
          d.id === 'abyss_crawler' ||
          d.id === 'giant_spider' ||
          d.id === 'cave_bat' ||
          d.id === 'poco_greenshell')
    );
    if (roomPool.length === 0) return 0;

    const roomIslands = layout.islands.filter(
      (isl) => !isl.isEntry && !isl.isExit && isl.cy >= chamber.minY && isl.cy <= chamber.maxY
    );
    if (roomIslands.length === 0) return 0;

    let spawned = 0;
    const needed = Math.min(targetRoomMobs - roomMobCount, maxFloorMobs - totalFloorMobs);
    for (let attempt = 0; attempt < roomIslands.length * 2 && spawned < needed; attempt++) {
      const isl = roomIslands[(attempt + clampedTier + floor) % roomIslands.length];
      const ox = (attempt % 3) - 1;
      const sx = isl.cx + ox;
      const sy = isl.cy;
      if (!world.wellDungeon.isWalkable(wellId, floor, sx, sy)) continue;
      if (
        playerX !== undefined &&
        playerY !== undefined &&
        Math.hypot(sx - playerX, sy - playerY) < 10
      ) {
        continue;
      }
      if (world.wellDungeon.isNearAirPocket(wellId, floor, sx, sy, 2)) continue;

      const chosenId =
        attempt % 2 === 0
          ? pickTibiaMobForWellFloor(floor, attempt + clampedTier + floor)
          : roomPool[(attempt * 3 + floor + clampedTier) % roomPool.length].id;
      const created = this.createMob(chosenId, sx, sy, 0, {
        wellId,
        dungeonFloor: floor,
        spawnBiomeId: biomeId,
      });
      if (created) {
        created.roomTier = clampedTier;
        spawned++;
      }
    }

    if (spawned > 0) {
      this.roomRepopulateCooldowns.set(`${wellId}|${floor}|${clampedTier}`, 42);
    }
    return spawned;
  }

  /**
   * Invoca um mob clássico do Tibia adequado ao andar atual do Poço (ex.: ratos nos andares iniciais,
   * demônios no fundo), respeitando o limite de população do andar.
   */
  public spawnTibiaMobForWellFloor(
    wellId: string,
    floor: number,
    spawnX: number,
    spawnY: number,
    z: number = 0,
    spawnBiomeId?: string
  ): MobInstance | null {
    if (!wellId || floor <= 0) return null;
    let floorMobCount = 0;
    for (const m of this.mobs.values()) {
      if ((m.wellId ?? null) === wellId && (m.dungeonFloor ?? 0) === floor && !m.isLootSlime && !m.def.isBoss) {
        floorMobCount++;
      }
    }
    if (floorMobCount >= 24) return null;

    const mobId = pickTibiaMobForWellFloor(floor, Math.abs(Math.round(spawnX) + Math.round(spawnY)) + floor);
    return this.createMob(mobId, spawnX, spawnY, z, {
      wellId,
      dungeonFloor: floor,
      spawnBiomeId,
    });
  }

  public removeMob(uid: string) {
    this.mobs.delete(uid);
  }

  public rallyPack(targetMob: MobInstance): number {
    let ralliedCount = 0;
    for (const m of this.mobs.values()) {
      if (m.uid === targetMob.uid || m.z !== targetMob.z || m.isAggro) continue;
      if ((targetMob.packId && m.packId === targetMob.packId) || m.mobId === targetMob.mobId) {
        if (Math.hypot(m.tileX - targetMob.tileX, m.tileY - targetMob.tileY) <= 10) {
          m.isAggro = true;
          m.behaviorState = 'hunting';
          ralliedCount++;
        }
      }
    }
    return ralliedCount;
  }

  public ensureBiomeBossForChunk(cx: number, cy: number, world: WorldManager, _mapManager?: MapManager) {
    const key = `${cx},${cy}`;
    if (this.seededBossChunks.has(key)) return;
    this.seededBossChunks.add(key);

    if (cx === 0 && cy === 0) return; // Capital segura

    const centerX = cx * 100 + 50;
    const centerY = cy * 100 + 50;
    const biome = world.getBiomeInfo(centerX, centerY, 0);
    let bossId: string | null = null;
    if (biome.id === 'tundra') bossId = 'boss_frost_giant';
    else if (biome.id === 'desert') bossId = 'boss_sand_leviathan';
    else if (biome.id === 'swamp') bossId = 'boss_swamp_hydra';

    if (bossId) {
      for (let ox = -6; ox <= 6; ox += 2) {
        for (let oy = -6; oy <= 6; oy += 2) {
          const bx = cx * 100 + 25 + ox;
          const by = cy * 100 + 25 + oy;
          if (!world.isSolid(bx, by, 0) && !world.isSafeZone(bx, by)) {
            const actualBiome = world.getBiomeInfo(bx, by, 0);
            if (actualBiome.id !== biome.id) continue;
            this.createMob(bossId, bx, by, 0, { spawnBiomeId: actualBiome.id });
            return;
          }
        }
      }
    }
  }

  public getActivePackCount(): number {
    const packs = new Set<string>();
    for (const m of this.mobs.values()) {
      if (m.packId) packs.add(m.packId);
    }
    return packs.size;
  }

  public update(
    dt: number,
    world: WorldManager,
    player: Player,
    periodId: 'morning' | 'afternoon' | 'evening' | 'dawn',
    _worldTimeSec: number,
    aggroMult: number = 1.0,
    ecosystem?: EcosystemManager
  ) {
    if (!this.seededDummy) {
      this.seededDummy = true;
      this.createMob('training_dummy', 58, 49, 0);
    }

    const playerWellId = player.activeWellId ?? null;
    const playerDungeonFloor = player.dungeonFloor ?? 0;
    const inWellDungeon = playerDungeonFloor > 0 && !!playerWellId;
    const isNight = periodId === 'evening' || periodId === 'dawn';

    // Spawner dinâmico perto do jogador
    this.spawnAccumSec += dt;
    if (this.spawnAccumSec >= 3.5) {
      const repopDt = this.spawnAccumSec;
      this.spawnAccumSec = 0;
      if (inWellDungeon && playerWellId) {
        this.ensureDungeonFloorMobs(world, playerWellId, playerDungeonFloor);
        // Patch 5.5 (TAREFA 10): Repovoar salas vazias distantes do jogador no Poço
        for (const [rKey, rem] of Array.from(this.roomRepopulateCooldowns.entries())) {
          if (rem - repopDt <= 0) this.roomRepopulateCooldowns.delete(rKey);
          else this.roomRepopulateCooldowns.set(rKey, rem - repopDt);
        }
        const playerTier = Math.max(0, Math.min(7, Math.floor(player.tileY / 10)));
        for (let t = 1; t < 7; t++) {
          if (Math.abs(t - playerTier) <= 1) continue;
          const rKey = `${playerWellId}|${playerDungeonFloor}|${t}`;
          if (this.roomRepopulateCooldowns.has(rKey)) continue;
          const added = this.repopulateRoom(
            world,
            playerWellId,
            playerDungeonFloor,
            t,
            player.tileX,
            player.tileY
          );
          if (added > 0) break;
        }
      } else {
        this.maintainNearbyPopulation(world, player, periodId, ecosystem);
      }
    }

    const safeDt = Math.min(dt, 0.05);

    // Movimento suave em andamento + gravidade/saltos laterais no Poço (apenas dimensão atual)
    for (const mob of this.mobs.values()) {
      if ((mob.wellId ?? null) !== playerWellId || (mob.dungeonFloor ?? 0) !== playerDungeonFloor) continue;

      if ((mob.rangedFreezeRemainingSec ?? 0) > 0) {
        mob.rangedFreezeRemainingSec = Math.max(0, (mob.rangedFreezeRemainingSec ?? 0) - safeDt);
        mob.isMoving = false;
        mob.targetTileX = mob.tileX;
        mob.targetTileY = mob.tileY;
        mob.renderX = mob.tileX;
      }

      const isClimber = WALL_CLIMBER_MOB_IDS.has(mob.mobId) || mob.def.archetype === 'arachnid';
      const isFlyer = FLYER_MOB_IDS.has(mob.mobId) || mob.def.archetype === 'avian';

      if (inWellDungeon && playerWellId && mob.mobId !== 'training_dummy') {
        const curX = Math.floor(mob.renderX + 0.5);
        const curY = Math.round(mob.renderY);
        const footCheckRow = Math.floor(mob.renderY + 1.01);
        const grounded =
          world.wellDungeon.isSolidBlock(playerWellId, playerDungeonFloor, curX, footCheckRow) ||
          world.wellDungeon.isOneWayPlatform(playerWellId, playerDungeonFloor, curX, footCheckRow);

        // C.5: Loot Slime fica preso na sala/plataforma onde o jogador morreu e dá pequenos saltos no lugar
        if (mob.isLootSlime) {
          const anchorX = mob.spawnX ?? mob.tileX;
          const anchorY = mob.spawnY ?? mob.tileY;
          if (Math.abs(mob.tileX - anchorX) > 2 || Math.abs(mob.renderY - anchorY) > 2.2) {
            mob.tileX = anchorX;
            mob.tileY = anchorY;
            mob.renderX = anchorX;
            mob.renderY = anchorY;
            mob.targetTileX = anchorX;
            mob.targetTileY = anchorY;
            mob.startTileX = anchorX;
            mob.startTileY = anchorY;
            mob.isMoving = false;
            mob.vy = 0;
          } else if (grounded && (mob.vy ?? 0) === 0) {
            mob.jumpCooldownSec = (mob.jumpCooldownSec ?? (1.1 + Math.random() * 1.1)) - safeDt;
            if (mob.jumpCooldownSec <= 0) {
              mob.jumpCooldownSec = 1.4 + Math.random() * 1.2;
              mob.vy = -5.8;
              const hopDir = Math.random() < 0.5 ? -1 : 1;
              const candX = mob.tileX + hopDir;
              if (
                Math.abs(candX - anchorX) <= 1 &&
                world.wellDungeon.isWalkable(playerWellId, playerDungeonFloor, candX, anchorY)
              ) {
                mob.startTileX = mob.renderX;
                mob.startTileY = mob.renderY;
                mob.targetTileX = candX;
                mob.targetTileY = anchorY;
                mob.tileX = candX;
                mob.isMoving = true;
                mob.moveProgress = 0;
              }
            }
          }
        }

        // Patch 5.2 (B.7): Escaladores (aranhas/rastejantes) mantêm aderência em paredes/tetos/cantos sem perder grip no meio do passo
        const leftWall = world.wellDungeon.isSolidBlock(playerWellId, playerDungeonFloor, curX - 1, curY);
        const rightWall = world.wellDungeon.isSolidBlock(playerWellId, playerDungeonFloor, curX + 1, curY);
        const ceilingTouch = world.wellDungeon.isSolidBlock(playerWellId, playerDungeonFloor, curX, curY - 1);
        const cornerSupport =
          world.wellDungeon.isSolidBlock(playerWellId, playerDungeonFloor, curX - 1, curY + 1) ||
          world.wellDungeon.isSolidBlock(playerWellId, playerDungeonFloor, curX + 1, curY + 1) ||
          world.wellDungeon.isSolidBlock(playerWellId, playerDungeonFloor, curX - 1, curY - 1) ||
          world.wellDungeon.isSolidBlock(playerWellId, playerDungeonFloor, curX + 1, curY - 1) ||
          world.wellDungeon.isRopeAt(playerWellId, playerDungeonFloor, curX, curY);

        if (isFlyer) {
          mob.isClimbingWall = false;
          mob.climbWallSide = 0;
          mob.vy = 0;
        } else if (isClimber && !mob.isLootSlime) {
          if (mob.isMoving && mob.isClimbingWall) {
            // Mantém travado em escalada até terminar a interpolação do passo (permite dobrar quinas de plataformas)
            mob.vy = 0;
          } else if (leftWall || rightWall || ceilingTouch || (!grounded && cornerSupport)) {
            mob.isClimbingWall = true;
            mob.climbWallSide = rightWall ? 1 : leftWall ? -1 : mob.climbWallSide ?? 1;
            mob.vy = 0;
          } else if (grounded) {
            mob.isClimbingWall = false;
            mob.climbWallSide = 0;
            mob.vy = 0;
          } else {
            mob.isClimbingWall = false;
            mob.climbWallSide = 0;
            mob.vy = Math.min(16, (mob.vy ?? 0) + 22 * safeDt);
            const nextY = mob.renderY + mob.vy * safeDt;
            const landRow = Math.floor(nextY + 1.0);
            const landSolid =
              world.wellDungeon.isSolidBlock(playerWellId, playerDungeonFloor, curX, landRow) ||
              world.wellDungeon.isOneWayPlatform(playerWellId, playerDungeonFloor, curX, landRow);
            if (landSolid) {
              mob.renderY = landRow - 1.0;
              mob.tileY = Math.round(mob.renderY);
              mob.vy = 0;
            } else {
              mob.renderY = nextY;
              mob.tileY = Math.floor(mob.renderY + 0.9);
            }
            mob.startTileY = mob.renderY;
            mob.targetTileY = mob.renderY;
          }
        } else {
          mob.isClimbingWall = false;
          mob.climbWallSide = 0;
          if (!grounded || (mob.vy ?? 0) !== 0) {
            mob.vy = Math.min(16, (mob.vy ?? 0) + 22 * safeDt);
            const nextY = mob.renderY + mob.vy * safeDt;
            if (mob.vy >= 0) {
              const landRow = Math.floor(nextY + 1.0);
              const landSolid =
                world.wellDungeon.isSolidBlock(playerWellId, playerDungeonFloor, curX, landRow) ||
                world.wellDungeon.isOneWayPlatform(playerWellId, playerDungeonFloor, curX, landRow);
              if (landSolid) {
                mob.renderY = landRow - 1.0;
                mob.tileY = Math.round(mob.renderY);
                mob.vy = 0;
              } else {
                mob.renderY = nextY;
                mob.tileY = Math.floor(mob.renderY + 0.9);
              }
            } else {
              const headRow = Math.floor(nextY + 0.12);
              if (world.wellDungeon.isSolidBlock(playerWellId, playerDungeonFloor, curX, headRow)) {
                mob.renderY = headRow + 1 - 0.12;
                mob.vy = 0;
              } else {
                mob.renderY = nextY;
                mob.tileY = Math.floor(mob.renderY + 0.9);
              }
            }
            mob.startTileY = mob.renderY;
            mob.targetTileY = mob.renderY;
          }
        }
      }

      if (mob.isMoving) {
        const isFrozen = (mob.frozenUntilSec ?? 0) > 0;
        if (!isFrozen) {
          const slowMult =
            (mob.slowUntilSec ?? 0) > 0
              ? Math.max(0.35, Math.min(1.0, mob.slowFactor ?? 0.5))
              : 1.0;
          const chargeSpeedMult =
            mob.behaviorState === 'CHARGER' && mob.chargePhase === 'dashing'
              ? 2.55
              : mob.behaviorState === 'FLYER' && mob.flyerPhase === 'diving'
              ? 2.7
              : 1.0;
          const speed = Math.max(0.35, (mob.def.walkSpeed || 2.0) * slowMult * chargeSpeedMult);
          mob.moveProgress += dt * speed;
          mob.walkCycleTimer += dt * speed;
          const allowVertLerp = !inWellDungeon || mob.isClimbingWall || isFlyer;
          if (mob.moveProgress >= 1) {
            mob.moveProgress = 1;
            mob.renderX = mob.targetTileX;
            if (allowVertLerp) {
              mob.renderY = mob.targetTileY;
              mob.tileY = Math.round(mob.targetTileY);
            }
            mob.isMoving = false;
          } else {
            mob.renderX = mob.startTileX + (mob.targetTileX - mob.startTileX) * mob.moveProgress;
            if (allowVertLerp) {
              mob.renderY = mob.startTileY + (mob.targetTileY - mob.startTileY) * mob.moveProgress;
            }
          }
        }
      }
    }

    // Patch 5.5 (TAREFA 11): Atualizar física balística de projéteis parabólicos dos SHOOTERs
    if (this.parabolicProjectiles.length > 0) {
      const playerSafe =
        (!inWellDungeon && world.isSafeZone(player.tileX, player.tileY)) ||
        (inWellDungeon &&
          !!playerWellId &&
          world.wellDungeon.isNearAirPocket(playerWellId, playerDungeonFloor, player.tileX, player.tileY, 1));
      for (let i = this.parabolicProjectiles.length - 1; i >= 0; i--) {
        const proj = this.parabolicProjectiles[i];
        proj.ageSec += safeDt;
        if (
          proj.ageSec >= proj.maxAgeSec ||
          proj.wellId !== playerWellId ||
          proj.dungeonFloor !== playerDungeonFloor
        ) {
          this.parabolicProjectiles.splice(i, 1);
          continue;
        }
        proj.vy += proj.gravity * safeDt;
        proj.x += proj.vx * safeDt;
        proj.y += proj.vy * safeDt;

        const tx = Math.floor(proj.x);
        const ty = Math.floor(proj.y);
        const hitWall = inWellDungeon && playerWellId
          ? world.wellDungeon.isSolidBlock(playerWellId, playerDungeonFloor, tx, ty)
          : world.isSolid(tx, ty, proj.z);
        if (hitWall) {
          this.parabolicProjectiles.splice(i, 1);
          continue;
        }

        const hitDist = Math.hypot(proj.x - (player.renderX + 0.5), proj.y - (player.renderY + 0.5));
        if (hitDist < 0.78) {
          if (!playerSafe && player.survival.hp > 0) {
            player.survival.takeDamage(proj.damage);
            this.onParabolicProjectileHit?.(proj, player);
          }
          this.parabolicProjectiles.splice(i, 1);
        }
      }
    }

    // Decisões de IA periódicas
    this.aiDecisionAccumSec += dt;
    if (this.aiDecisionAccumSec < 0.42) return;
    const stepDt = this.aiDecisionAccumSec;
    this.aiDecisionAccumSec = 0;

    const playerFloor = player.buildingFloor ?? 0;
    const playerBiomeId = world.getBiomeInfo(player.tileX, player.tileY, player.z).id;

    for (const [uid, mob] of Array.from(this.mobs.entries())) {
      if (!this.mobs.has(uid)) continue;
      const mobWellId = mob.wellId ?? null;
      const mobDFloor = mob.dungeonFloor ?? 0;
      if (mobWellId !== playerWellId || mobDFloor !== playerDungeonFloor) continue;

      const distPlayer = Math.hypot(mob.tileX - player.tileX, mob.tileY - player.tileY);

      // Despawn criaturas normais muito distantes (NUNCA despawn Loot Slimes, Invasores, Fenda ou Mobs do Poço)
      if (
        !inWellDungeon &&
        !mob.def.isBoss &&
        mob.mobId !== 'training_dummy' &&
        !mob.isLootSlime &&
        !mob.isDungeonInvader &&
        !mob.riftEventId &&
        distPlayer > 56
      ) {
        this.mobs.delete(uid);
        continue;
      }

      if (mob.def.walkSpeed <= 0 || mob.isMoving) continue;
      if ((mob.frozenUntilSec ?? 0) > 0) continue;
      if (mob.z !== player.z || (mob.buildingFloor ?? 0) !== playerFloor) continue;

      if ((mob.ambientAttackCooldownSec ?? 0) > 0) {
        mob.ambientAttackCooldownSec = Math.max(0, (mob.ambientAttackCooldownSec ?? 0) - stepDt);
      }

      // Garantir bioma natal registrado para prevenção de aggro cross-bioma (D.1)
      if (!mob.spawnBiomeId && !inWellDungeon && !mob.def.isWorldBoss) {
        mob.spawnBiomeId = world.getBiomeInfo(mob.spawnX ?? mob.tileX, mob.spawnY ?? mob.tileY, mob.z).id;
      }

      const playerInAirPocket =
        inWellDungeon &&
        !!playerWellId &&
        world.wellDungeon.isNearAirPocket(playerWellId, playerDungeonFloor, player.tileX, player.tileY, 1);
      const safeForPlayer = (!inWellDungeon && world.isSafeZone(player.tileX, player.tileY)) || playerInAirPocket;
      if (playerInAirPocket && mob.isAggro && !mob.def.isBoss) {
        mob.isAggro = false;
        mob.behaviorState = 'wandering';
      }

      // D.1: Correção de Aggro de Bosses — zero aggro cross-bioma, range limitado e reset automático ao fugir
      let crossBiomeBlocked = false;
      if (mob.def.isBoss) {
        const sx = mob.spawnX ?? mob.tileX;
        const sy = mob.spawnY ?? mob.tileY;
        const distFromSpawn = Math.hypot(mob.tileX - sx, mob.tileY - sy);

        if (inWellDungeon && mob.isArenaBoss && playerWellId) {
          const playerInArena = world.wellDungeon.isPlayerInsideArena(
            playerWellId,
            playerDungeonFloor,
            player.tileX,
            player.tileY
          );
          const arenaLocked = world.wellDungeon.isArenaLocked(playerWellId, playerDungeonFloor);
          if (!playerInArena && !arenaLocked) {
            if (mob.isAggro || mob.currentHp < mob.def.maxHp || distFromSpawn > 0.5) {
              this.resetBossMob(mob);
            }
            continue;
          }
        } else if (!inWellDungeon && !mob.def.isWorldBoss && !mob.riftEventId) {
          crossBiomeBlocked = !!(mob.spawnBiomeId && playerBiomeId !== mob.spawnBiomeId);
          const overLeash = distFromSpawn > 20 || distPlayer > 22;
          if (mob.isAggro && (crossBiomeBlocked || overLeash || safeForPlayer)) {
            this.resetBossMob(mob);
            continue;
          }
        }
      }

      // B.3 + D.3: Mobs carnívoros/hostis caçam presas tróficas (preysOn) e Loot Slimes no Overworld e no Poço
      if (
        !mob.isLootSlime &&
        !mob.def.isBoss &&
        mob.def.damage[1] > 0 &&
        (mob.def.diet === 'carnivore' || mob.def.preysOn?.includes('loot_slime'))
      ) {
        let nearestPrey: MobInstance | null = null;
        let nearestPreyDist = 7.5;
        for (const other of this.mobs.values()) {
          if (other.uid === mob.uid || other.z !== mob.z) continue;
          if ((other.wellId ?? null) !== mobWellId || (other.dungeonFloor ?? 0) !== mobDFloor) continue;
          // C.5: Em O Poço, Loot Slimes permanecem protegidos dentro da sala onde o jogador morreu até serem recuperados
          if (inWellDungeon && other.isLootSlime) continue;
          const isValidPrey =
            other.isLootSlime || (mob.def.preysOn && mob.def.preysOn.includes(other.mobId));
          if (!isValidPrey) continue;
          const dPrey = Math.hypot(other.tileX - mob.tileX, other.tileY - mob.tileY);
          if (dPrey < nearestPreyDist) {
            nearestPreyDist = dPrey;
            nearestPrey = other;
          }
        }
        const playerProtected = safeForPlayer;
        if (
          nearestPrey &&
          (playerProtected || nearestPreyDist < distPlayer || distPlayer > (mob.def.chaseRange || 5))
        ) {
          mob.behaviorState = 'hunting';
          if (nearestPreyDist <= 1.45) {
            if ((mob.ambientAttackCooldownSec ?? 0) <= 0) {
              mob.ambientAttackCooldownSec = Math.max(1.0, mob.def.attackIntervalSec || 1.8);
              const hitDmg = Math.max(2, Math.round((mob.def.damage[0] + mob.def.damage[1]) / 2));
              nearestPrey.currentHp -= hitDmg;
              if (nearestPrey.currentHp <= 0) {
                if (nearestPrey.isLootSlime) {
                  this.onLootSlimeKilledByMob?.(nearestPrey, mob);
                } else {
                  ecosystem?.recordPredationKill();
                }
                this.mobs.delete(nearestPrey.uid);
              }
            }
          } else {
            const dx = Math.sign(nearestPrey.tileX - mob.tileX);
            const dy = Math.sign(nearestPrey.tileY - mob.tileY);
            const tryPreyStep = (sx: number, sy: number) => {
              if (inWellDungeon && playerWellId) {
                return this.tryLateralCavernStep(
                  world,
                  playerWellId,
                  playerDungeonFloor,
                  mob,
                  sx !== 0 ? sx : Math.random() < 0.5 ? 1 : -1,
                  dy < 0,
                  nearestPrey!.tileY,
                  nearestPrey!.tileX
                );
              }
              const nx = mob.tileX + sx;
              const ny = mob.tileY + sy;
              if (!world.isSolid(nx, ny, mob.z)) {
                mob.startTileX = mob.tileX;
                mob.startTileY = mob.tileY;
                mob.targetTileX = nx;
                mob.targetTileY = ny;
                mob.tileX = nx;
                mob.tileY = ny;
                mob.isMoving = true;
                mob.moveProgress = 0;
                return true;
              }
              return false;
            };
            if (inWellDungeon) {
              tryPreyStep(dx, dy);
            } else if (Math.abs(nearestPrey.tileX - mob.tileX) >= Math.abs(nearestPrey.tileY - mob.tileY)) {
              if (!tryPreyStep(dx, 0) && dy !== 0) tryPreyStep(0, dy);
            } else {
              if (!tryPreyStep(0, dy) && dx !== 0) tryPreyStep(dx, 0);
            }
          }
          continue;
        }
      }

      if (mob.isLootSlime) continue;

      if ((mob.rangedFreezeRemainingSec ?? 0) > 0 || mob.isAimingRanged) {
        mob.isMoving = false;
        mob.targetTileX = mob.tileX;
        mob.targetTileY = mob.tileY;
        continue;
      }

      if ((mob.chargeCooldownSec ?? 0) > 0) {
        mob.chargeCooldownSec = Math.max(0, (mob.chargeCooldownSec ?? 0) - stepDt);
      }
      if ((mob.flyerCooldownSec ?? 0) > 0) {
        mob.flyerCooldownSec = Math.max(0, (mob.flyerCooldownSec ?? 0) - stepDt);
      }
      if ((mob.shooterCooldownSec ?? 0) > 0) {
        mob.shooterCooldownSec = Math.max(0, (mob.shooterCooldownSec ?? 0) - stepDt);
      }

      const rawChase = (mob.def.chaseRange || 0) * aggroMult * (isNight && !mob.def.isBoss ? 1.25 : 1.0);
      const chaseRange = mob.riftEventId
        ? Math.max(24, rawChase)
        : mob.def.isBoss
        ? Math.min(mob.def.isWorldBoss ? 14 : 12, rawChase)
        : rawChase;
      const wantsAggro =
        !crossBiomeBlocked &&
        !safeForPlayer &&
        (!!mob.riftEventId ||
          mob.isAggro ||
          ((mob.def.isAggressive || (isNight && mob.def.damage[1] > 0)) && distPlayer <= chaseRange));

      const isFlyerArchetype =
        !mob.def.isBoss &&
        mob.def.damage[1] > 0 &&
        (FLYER_MOB_IDS.has(mob.mobId) || mob.def.archetype === 'avian');
      const isShooterArchetype =
        !mob.def.isBoss &&
        mob.def.damage[1] > 0 &&
        (RANGED_CAVERN_MOB_IDS.has(mob.mobId) || SHOOTER_MOB_IDS.has(mob.mobId));
      const isChargerArchetype =
        !mob.def.isBoss &&
        mob.def.damage[1] > 0 &&
        (CHARGER_MOB_IDS.has(mob.mobId) || mob.def.archetype === 'beast');

      // Seleção do estado da máquina de estados da IA ('CHARGER', 'FLYER', 'SHOOTER', ...)
      let state: MobBehaviorState = mob.behaviorState ?? 'wandering';
      if (state === 'CHARGER' && mob.chargePhase && mob.chargePhase !== 'idle') {
        if (safeForPlayer || crossBiomeBlocked) {
          mob.chargePhase = 'idle';
          mob.chargeTimerSec = 0;
          state = 'wandering';
        }
      } else if (state === 'FLYER' && mob.flyerPhase && mob.flyerPhase !== 'hover') {
        if (safeForPlayer || crossBiomeBlocked) {
          mob.flyerPhase = 'hover';
          mob.flyerTimerSec = 0;
          state = 'wandering';
        }
      } else if (wantsAggro && distPlayer <= chaseRange + (mob.def.isBoss ? 2 : 3)) {
        mob.isAggro = true;
        const alignedForCharge = inWellDungeon ? Math.abs(player.tileY - mob.tileY) <= 2 : true;
        if (isFlyerArchetype) {
          state = 'FLYER';
          if (!mob.flyerPhase) mob.flyerPhase = 'hover';
        } else if (isShooterArchetype && distPlayer >= 2.0 && distPlayer <= 9.2) {
          state = 'SHOOTER';
        } else if (
          isChargerArchetype &&
          alignedForCharge &&
          (mob.chargeCooldownSec ?? 0) <= 0 &&
          distPlayer >= 2.2 &&
          distPlayer <= 8.5
        ) {
          state = 'CHARGER';
          mob.chargePhase = 'windup';
          mob.chargeTimerSec = 0.65;
          mob.chargeDirX = Math.sign(player.tileX - mob.tileX) || 1;
          mob.chargeDirY = inWellDungeon ? 0 : Math.sign(player.tileY - mob.tileY);
          mob.telegraphStartWorldSec = _worldTimeSec;
          mob.telegraphDurationSec = 0.65;
          mob.telegraphUntilSec = _worldTimeSec + 0.65;
          mob.telegraphX = mob.tileX + mob.chargeDirX * 2;
          mob.telegraphY = mob.tileY + mob.chargeDirY * 2;
          mob.telegraphRadius = 1.15;
          mob.telegraphColor = '#f97316';
        } else {
          state = 'hunting';
        }
      } else if (mob.def.diet === 'herbivore' && distPlayer <= 4.5) {
        state = 'fleeing';
      } else {
        state = mob.def.diet === 'herbivore' ? 'grazing' : 'wandering';
      }

      mob.behaviorState = state;

      switch (state) {
        case 'FLYER': {
          const fPhase = mob.flyerPhase ?? 'hover';
          mob.flyerTimerSec = Math.max(0, (mob.flyerTimerSec ?? 0) - stepDt);
          const canFlyTo = (nx: number, ny: number): boolean =>
            inWellDungeon && playerWellId
              ? !world.wellDungeon.isSolidBlock(playerWellId, playerDungeonFloor, nx, ny)
              : !world.isSolid(nx, ny, mob.z) && !world.isSafeZone(nx, ny);

          if (fPhase === 'hover') {
            const desiredHoverX = player.tileX + (mob.tileX >= player.tileX ? 2 : -2);
            const desiredHoverY = inWellDungeon ? Math.max(2, player.tileY - 3) : player.tileY - 2;
            const readyToDive =
              (mob.flyerCooldownSec ?? 0) <= 0 &&
              distPlayer >= 2.2 &&
              distPlayer <= 8.5 &&
              (!inWellDungeon || mob.tileY <= player.tileY - 1);

            if (readyToDive) {
              mob.flyerPhase = 'telegraph';
              mob.flyerTimerSec = 0.52;
              mob.flyerDiveTargetX = player.tileX;
              mob.flyerDiveTargetY = player.tileY;
              mob.telegraphStartWorldSec = _worldTimeSec;
              mob.telegraphDurationSec = 0.52;
              mob.telegraphUntilSec = _worldTimeSec + 0.52;
              mob.telegraphX = player.tileX;
              mob.telegraphY = player.tileY;
              mob.telegraphRadius = 1.2;
              mob.telegraphColor = '#a855f7';
              mob.isMoving = false;
            } else {
              const stepX = Math.sign(desiredHoverX - mob.tileX);
              const stepY = Math.sign(desiredHoverY - mob.tileY);
              const nx = mob.tileX + stepX;
              const ny = mob.tileY + stepY;
              if ((stepX !== 0 || stepY !== 0) && canFlyTo(nx, ny)) {
                mob.startTileX = mob.renderX;
                mob.startTileY = mob.renderY;
                mob.targetTileX = nx;
                mob.targetTileY = ny;
                mob.tileX = nx;
                mob.tileY = ny;
                mob.isMoving = true;
                mob.moveProgress = 0;
              } else if (inWellDungeon && playerWellId) {
                this.tryLateralCavernStep(
                  world,
                  playerWellId,
                  playerDungeonFloor,
                  mob,
                  stepX || 1,
                  true,
                  desiredHoverY,
                  desiredHoverX
                );
              }
            }
          } else if (fPhase === 'telegraph') {
            mob.isMoving = false;
            if (mob.flyerTimerSec <= 0) {
              mob.flyerPhase = 'diving';
              mob.flyerTimerSec = 1.05;
            }
          } else if (fPhase === 'diving') {
            const tx = mob.flyerDiveTargetX ?? player.tileX;
            const ty = mob.flyerDiveTargetY ?? player.tileY;
            const ddx = Math.sign(tx - mob.tileX);
            const ddy = Math.sign(ty - mob.tileY);
            const nx1 = mob.tileX + ddx;
            const ny1 = mob.tileY + ddy;
            const nx2 = mob.tileX + ddx * 2;
            const ny2 = mob.tileY + ddy * 2;
            const open1 = (ddx !== 0 || ddy !== 0) && canFlyTo(nx1, ny1);
            const open2 = open1 && canFlyTo(nx2, ny2) && Math.hypot(tx - nx1, ty - ny1) >= 1.2;
            if (open1) {
              const destX = open2 ? nx2 : nx1;
              const destY = open2 ? ny2 : ny1;
              mob.startTileX = mob.renderX;
              mob.startTileY = mob.renderY;
              mob.targetTileX = destX;
              mob.targetTileY = destY;
              mob.tileX = destX;
              mob.tileY = destY;
              mob.isMoving = true;
              mob.moveProgress = 0;
            } else {
              mob.flyerPhase = 'pullup';
              mob.flyerTimerSec = 0.85;
              mob.flyerCooldownSec = 3.2;
            }
            if (
              mob.flyerTimerSec <= 0 ||
              Math.hypot(mob.tileX - tx, mob.tileY - ty) <= 1.25 ||
              distPlayer <= 1.35
            ) {
              mob.flyerPhase = 'pullup';
              mob.flyerTimerSec = 0.85;
              mob.flyerCooldownSec = 3.2;
            }
          } else {
            // 'pullup': sobe após o mergulho para recuperar altitude
            const upY2 = mob.tileY - 2;
            const upY1 = mob.tileY - 1;
            const driftX = mob.tileX + (mob.tileX >= player.tileX ? 1 : -1);
            if (canFlyTo(driftX, upY2)) {
              mob.startTileX = mob.renderX;
              mob.startTileY = mob.renderY;
              mob.targetTileX = driftX;
              mob.targetTileY = upY2;
              mob.tileX = driftX;
              mob.tileY = upY2;
              mob.isMoving = true;
              mob.moveProgress = 0;
            } else if (canFlyTo(mob.tileX, upY1)) {
              mob.startTileX = mob.renderX;
              mob.startTileY = mob.renderY;
              mob.targetTileX = mob.tileX;
              mob.targetTileY = upY1;
              mob.tileY = upY1;
              mob.isMoving = true;
              mob.moveProgress = 0;
            }
            if (mob.flyerTimerSec <= 0) {
              mob.flyerPhase = 'hover';
            }
          }
          break;
        }

        case 'SHOOTER': {
          // Mantém distância tática e dispara projétil balístico parabólico
          if (distPlayer < 2.3) {
            const retreatX = Math.sign(mob.tileX - player.tileX) || 1;
            if (inWellDungeon && playerWellId) {
              this.tryLateralCavernStep(world, playerWellId, playerDungeonFloor, mob, retreatX, false);
            } else {
              const rx = mob.tileX + retreatX;
              if (!world.isSolid(rx, mob.tileY, mob.z) && !world.isSafeZone(rx, mob.tileY)) {
                mob.startTileX = mob.tileX;
                mob.startTileY = mob.tileY;
                mob.targetTileX = rx;
                mob.targetTileY = mob.tileY;
                mob.tileX = rx;
                mob.isMoving = true;
                mob.moveProgress = 0;
              }
            }
            break;
          }

          if (distPlayer > 8.6) {
            const approachX = Math.sign(player.tileX - mob.tileX);
            const approachY = Math.sign(player.tileY - mob.tileY);
            if (inWellDungeon && playerWellId) {
              this.tryLateralCavernStep(
                world,
                playerWellId,
                playerDungeonFloor,
                mob,
                approachX,
                approachY < 0,
                player.tileY,
                player.tileX
              );
            }
            break;
          }

          // Para para mirar e disparar arco parabólico
          mob.isMoving = false;
          mob.targetTileX = mob.tileX;
          mob.targetTileY = mob.tileY;

          if ((mob.shooterAimTimerSec ?? 0) > 0) {
            mob.shooterAimTimerSec = Math.max(0, (mob.shooterAimTimerSec ?? 0) - stepDt);
            if (mob.shooterAimTimerSec <= 0) {
              const startX = mob.renderX + 0.5;
              const startY = mob.renderY + 0.35;
              const targetX = (mob.shooterTargetX ?? player.tileX) + 0.5;
              const targetY = (mob.shooterTargetY ?? player.tileY) + 0.45;
              const dx = targetX - startX;
              const dy = targetY - startY;
              const gravity = 15.0;
              const flightTime = Math.max(0.45, Math.min(1.15, Math.hypot(dx, dy) / 7.2));
              const vx = dx / flightTime;
              const vy = (dy - 0.5 * gravity * flightTime * flightTime) / flightTime;
              const dmg = Math.max(3, Math.round((mob.def.damage[0] + mob.def.damage[1]) * 0.5));
              this.parabolicProjectiles.push({
                id: `mproj_${this.nextProjUid++}`,
                mobUid: mob.uid,
                x: startX,
                y: startY,
                vx,
                vy,
                gravity,
                damage: dmg,
                color: mob.mobId === 'poco_magma_hound' ? '#f97316' : mob.mobId === 'poco_frost_wraith' ? '#38bdf8' : '#a3e635',
                wellId: playerWellId,
                dungeonFloor: playerDungeonFloor,
                z: mob.z,
                ageSec: 0,
                maxAgeSec: flightTime + 0.9,
              });
              mob.shooterCooldownSec = Math.max(2.0, mob.def.attackIntervalSec || 2.4);
            }
          } else if ((mob.shooterCooldownSec ?? 0) <= 0) {
            mob.shooterAimTimerSec = 0.45;
            mob.shooterTargetX = player.tileX;
            mob.shooterTargetY = player.tileY;
            mob.telegraphStartWorldSec = _worldTimeSec;
            mob.telegraphDurationSec = 0.45;
            mob.telegraphUntilSec = _worldTimeSec + 0.45;
            mob.telegraphX = player.tileX;
            mob.telegraphY = player.tileY;
            mob.telegraphRadius = 0.95;
            mob.telegraphColor = '#eab308';
          }
          break;
        }

        case 'CHARGER': {
          const phase = mob.chargePhase ?? 'idle';
          mob.chargeTimerSec = Math.max(0, (mob.chargeTimerSec ?? 0) - stepDt);
          if (phase === 'windup') {
            mob.isMoving = false;
            mob.targetTileX = mob.tileX;
            mob.targetTileY = mob.tileY;
            if (mob.chargeTimerSec <= 0) {
              mob.chargePhase = 'dashing';
              mob.chargeTimerSec = 1.2;
            }
          } else if (phase === 'dashing') {
            const cdx = mob.chargeDirX ?? (Math.sign(player.tileX - mob.tileX) || 1);
            const cdy = inWellDungeon ? 0 : (mob.chargeDirY ?? 0);
            let hitObstacle = false;
            if (inWellDungeon && playerWellId) {
              const cy = Math.round(mob.renderY);
              const nx1 = mob.tileX + cdx;
              const nx2 = mob.tileX + cdx * 2;
              const step1Open = !world.wellDungeon.isSolidBlock(playerWellId, playerDungeonFloor, nx1, cy);
              const step2Open =
                step1Open &&
                !world.wellDungeon.isSolidBlock(playerWellId, playerDungeonFloor, nx2, cy) &&
                (world.wellDungeon.isSolidBlock(playerWellId, playerDungeonFloor, nx2, cy + 1) ||
                  world.wellDungeon.isOneWayPlatform(playerWellId, playerDungeonFloor, nx2, cy + 1));
              const destX = step2Open ? nx2 : step1Open ? nx1 : mob.tileX;
              if (destX !== mob.tileX) {
                mob.startTileX = mob.renderX;
                mob.startTileY = mob.renderY;
                mob.targetTileX = destX;
                mob.targetTileY = cy;
                mob.tileX = destX;
                mob.isMoving = true;
                mob.moveProgress = 0;
              } else {
                hitObstacle = true;
              }
            } else {
              const nx1 = mob.tileX + cdx;
              const ny1 = mob.tileY + cdy;
              const nx2 = mob.tileX + cdx * 2;
              const ny2 = mob.tileY + cdy * 2;
              const open1 = !world.isSolid(nx1, ny1, mob.z) && !world.isSafeZone(nx1, ny1);
              const open2 = open1 && !world.isSolid(nx2, ny2, mob.z) && !world.isSafeZone(nx2, ny2);
              if (open1) {
                const dxDest = open2 ? nx2 : nx1;
                const dyDest = open2 ? ny2 : ny1;
                mob.startTileX = mob.tileX;
                mob.startTileY = mob.tileY;
                mob.targetTileX = dxDest;
                mob.targetTileY = dyDest;
                mob.tileX = dxDest;
                mob.tileY = dyDest;
                mob.isMoving = true;
                mob.moveProgress = 0;
              } else {
                hitObstacle = true;
              }
            }

            if (hitObstacle) {
              // Impacto na parede atordoa brevemente o Charger (janela de contra-ataque)
              mob.chargePhase = 'recover';
              mob.chargeTimerSec = 1.25;
              mob.chargeCooldownSec = 4.2;
            } else if (mob.chargeTimerSec <= 0 || distPlayer <= 1.35) {
              mob.chargePhase = 'recover';
              mob.chargeTimerSec = 0.75;
              mob.chargeCooldownSec = 3.8;
            }
          } else if (phase === 'recover') {
            if (mob.chargeTimerSec <= 0) {
              mob.chargePhase = 'idle';
              mob.behaviorState = 'hunting';
            }
          } else {
            mob.chargePhase = 'idle';
            mob.behaviorState = 'hunting';
          }
          break;
        }

        case 'hunting': {
          // C.1: Inimigos atiradores param de andar quando entram na distância de disparo no Poço
          if (inWellDungeon && RANGED_CAVERN_MOB_IDS.has(mob.mobId) && distPlayer > 1.8 && distPlayer <= 7.4) {
            mob.isMoving = false;
            mob.targetTileX = mob.tileX;
            mob.targetTileY = mob.tileY;
            mob.renderX = mob.tileX;
            break;
          }
          if (distPlayer > 1.45) {
            const dx = Math.sign(player.tileX - mob.tileX);
            const dy = Math.sign(player.tileY - mob.tileY);
            const tryStep = (sx: number, sy: number) => {
              if (inWellDungeon && playerWellId) {
                return this.tryLateralCavernStep(
                  world,
                  playerWellId,
                  playerDungeonFloor,
                  mob,
                  sx,
                  dy < 0,
                  player.tileY,
                  player.tileX
                );
              }
              const nx = mob.tileX + sx;
              const ny = mob.tileY + sy;
              if (mob.def.isBoss && !inWellDungeon && !mob.def.isWorldBoss && mob.spawnBiomeId) {
                if (world.getBiomeInfo(nx, ny, mob.z).id !== mob.spawnBiomeId) return false;
              }
              if (!world.isSolid(nx, ny, mob.z) && (inWellDungeon || !world.isSafeZone(nx, ny))) {
                mob.startTileX = mob.tileX;
                mob.startTileY = mob.tileY;
                mob.targetTileX = nx;
                mob.targetTileY = ny;
                mob.tileX = nx;
                mob.tileY = ny;
                mob.isMoving = true;
                mob.moveProgress = 0;
                return true;
              }
              return false;
            };
            if (inWellDungeon) {
              if (!tryStep(dx, dy) && dx === 0 && dy !== 0) {
                tryStep(player.tileX >= mob.tileX ? 1 : -1, dy);
              }
            } else if (Math.abs(player.tileX - mob.tileX) >= Math.abs(player.tileY - mob.tileY)) {
              if (!tryStep(dx, 0) && dy !== 0) tryStep(0, dy);
            } else {
              if (!tryStep(0, dy) && dx !== 0) tryStep(dx, 0);
            }
          }
          break;
        }

        case 'fleeing': {
          const fx = Math.sign(mob.tileX - player.tileX) || (Math.random() < 0.5 ? 1 : -1);
          const fy = Math.sign(mob.tileY - player.tileY) || (Math.random() < 0.5 ? 1 : -1);
          if (inWellDungeon && playerWellId) {
            this.tryLateralCavernStep(world, playerWellId, playerDungeonFloor, mob, fx, mob.tileY > player.tileY);
          } else {
            const nx = mob.tileX + (Math.random() < 0.5 ? fx : 0);
            const ny = mob.tileY + (nx === mob.tileX ? fy : 0);
            if (!world.isSolid(nx, ny, mob.z)) {
              mob.startTileX = mob.tileX;
              mob.startTileY = mob.tileY;
              mob.targetTileX = nx;
              mob.targetTileY = ny;
              mob.tileX = nx;
              mob.tileY = ny;
              mob.isMoving = true;
              mob.moveProgress = 0;
            }
          }
          break;
        }

        case 'grazing':
        case 'wandering':
        default: {
          // Patrulha/pastagem aleatória leve
          if (Math.random() < 0.4) {
            if (inWellDungeon && playerWellId) {
              const dx = Math.random() < 0.5 ? 1 : -1;
              this.tryLateralCavernStep(world, playerWellId, playerDungeonFloor, mob, dx, false);
            } else {
              const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
              const d = dirs[Math.floor(Math.random() * dirs.length)];
              const nx = mob.tileX + d[0];
              const ny = mob.tileY + d[1];
              if (!world.isSolid(nx, ny, mob.z) && (!mob.def.isAggressive || !world.isSafeZone(nx, ny))) {
                mob.startTileX = mob.tileX;
                mob.startTileY = mob.tileY;
                mob.targetTileX = nx;
                mob.targetTileY = ny;
                mob.tileX = nx;
                mob.tileY = ny;
                mob.isMoving = true;
                mob.moveProgress = 0;
              }
            }
          }
          break;
        }
      }
    }
  }

  /**
   * Patch 5.2 (B.7): Pathfinding vertical 2D (BFS limitado a 180 nós) para escaladores (aranhas/rastejantes)
   * que aderem a paredes, pisos, tetos e quinas, e para voadores (morcegos) que navegam livremente em 2D.
   */
  private isClimberSurfaceCell(world: WorldManager, wellId: string, floor: number, x: number, y: number): boolean {
    if (world.wellDungeon.isSolidBlock(wellId, floor, x, y)) return false;
    if (world.wellDungeon.isRopeAt(wellId, floor, x, y)) return true;
    // Adjacente a chão, parede esquerda/direita, teto, plataforma one-way ou quina diagonal sólida
    return (
      world.wellDungeon.isSolidBlock(wellId, floor, x, y + 1) ||
      world.wellDungeon.isOneWayPlatform(wellId, floor, x, y + 1) ||
      world.wellDungeon.isSolidBlock(wellId, floor, x - 1, y) ||
      world.wellDungeon.isSolidBlock(wellId, floor, x + 1, y) ||
      world.wellDungeon.isSolidBlock(wellId, floor, x, y - 1) ||
      world.wellDungeon.isSolidBlock(wellId, floor, x - 1, y + 1) ||
      world.wellDungeon.isSolidBlock(wellId, floor, x + 1, y + 1) ||
      world.wellDungeon.isSolidBlock(wellId, floor, x - 1, y - 1) ||
      world.wellDungeon.isSolidBlock(wellId, floor, x + 1, y - 1)
    );
  }

  private findVerticalCavernNextStep(
    world: WorldManager,
    wellId: string,
    floor: number,
    startX: number,
    startY: number,
    goalX: number,
    goalY: number,
    isFlyer: boolean
  ): Array<{ x: number; y: number }> | null {
    const startKey = `${startX},${startY}`;
    const queue: Array<{ x: number; y: number; dist: number }> = [{ x: startX, y: startY, dist: 0 }];
    const parent = new Map<string, string | null>();
    parent.set(startKey, null);

    let bestNode = { x: startX, y: startY };
    let bestHeur = Math.hypot(goalX - startX, goalY - startY);
    const dirs: ReadonlyArray<[number, number]> = isFlyer
      ? [
          [1, 0], [-1, 0], [0, -1], [0, 1],
          [1, -1], [-1, -1], [1, 1], [-1, 1],
        ]
      : [
          [0, -1], [0, 1], [1, 0], [-1, 0],
          [1, -1], [-1, -1], [1, 1], [-1, 1],
        ];

    const maxVisited = 180;
    let visited = 0;

    while (queue.length > 0 && visited < maxVisited) {
      const cur = queue.shift()!;
      visited++;
      const h = Math.hypot(goalX - cur.x, goalY - cur.y);
      if (h < bestHeur) {
        bestHeur = h;
        bestNode = { x: cur.x, y: cur.y };
      }
      if (h <= 1.2) {
        bestNode = { x: cur.x, y: cur.y };
        break;
      }
      if (cur.dist >= 16) continue;

      for (const [ox, oy] of dirs) {
        const nx = cur.x + ox;
        const ny = cur.y + oy;
        const key = `${nx},${ny}`;
        if (parent.has(key)) continue;
        if (Math.abs(nx - startX) > 15 || Math.abs(ny - startY) > 13) continue;

        if (isFlyer) {
          if (world.wellDungeon.isSolidBlock(wellId, floor, nx, ny)) continue;
          // Evita cortar quina diagonal entre dois blocos sólidos
          if (
            ox !== 0 &&
            oy !== 0 &&
            world.wellDungeon.isSolidBlock(wellId, floor, cur.x + ox, cur.y) &&
            world.wellDungeon.isSolidBlock(wellId, floor, cur.x, cur.y + oy)
          ) {
            continue;
          }
        } else {
          if (!this.isClimberSurfaceCell(world, wellId, floor, nx, ny)) continue;
          if (
            ox !== 0 &&
            oy !== 0 &&
            world.wellDungeon.isSolidBlock(wellId, floor, cur.x + ox, cur.y) &&
            world.wellDungeon.isSolidBlock(wellId, floor, cur.x, cur.y + oy)
          ) {
            continue;
          }
        }

        parent.set(key, `${cur.x},${cur.y}`);
        queue.push({ x: nx, y: ny, dist: cur.dist + 1 });
      }
    }

    const endKey = `${bestNode.x},${bestNode.y}`;
    if (endKey === startKey) return null;

    const path: Array<{ x: number; y: number }> = [];
    let walk: string | null = endKey;
    while (walk && walk !== startKey) {
      const [px, py] = walk.split(',').map(Number);
      path.push({ x: px, y: py });
      walk = parent.get(walk) ?? null;
    }
    path.reverse();
    return path.length > 0 ? path : null;
  }

  private tryLateralCavernStep(
    world: WorldManager,
    wellId: string,
    floor: number,
    mob: MobInstance,
    dx: number,
    allowJumpUp: boolean,
    goalY?: number,
    goalX?: number
  ): boolean {
    const cy = Math.round(mob.renderY);
    const isClimber = WALL_CLIMBER_MOB_IDS.has(mob.mobId) || mob.def.archetype === 'arachnid';
    const isFlyer = mob.mobId === 'cave_bat';

    // Patch 5.2 (B.7): Pathfinding vertical 2D ativo para voadores (morcegos) e escaladores (aranhas/rastejantes)
    if (isFlyer || isClimber) {
      if (goalX !== undefined && goalY !== undefined) {
        const needsRefresh =
          !mob.verticalPath ||
          mob.verticalPath.length === 0 ||
          (mob.verticalPathTimerSec ?? 0) <= 0;
        if (needsRefresh) {
          mob.verticalPath =
            this.findVerticalCavernNextStep(world, wellId, floor, mob.tileX, cy, goalX, goalY, isFlyer) ?? [];
          mob.verticalPathTimerSec = 2; // Recalcula a cada ~2 ticks de IA (~0.84s)
        } else {
          mob.verticalPathTimerSec = (mob.verticalPathTimerSec ?? 1) - 1;
        }

        if (mob.verticalPath && mob.verticalPath.length > 0) {
          const next = mob.verticalPath.shift()!;
          const stepValid = isFlyer
            ? !world.wellDungeon.isSolidBlock(wellId, floor, next.x, next.y)
            : this.isClimberSurfaceCell(world, wellId, floor, next.x, next.y);
          if (stepValid && Math.abs(next.x - mob.tileX) <= 1 && Math.abs(next.y - cy) <= 1) {
            if (isClimber) {
              const wallR =
                world.wellDungeon.isSolidBlock(wellId, floor, next.x + 1, next.y) ||
                world.wellDungeon.isSolidBlock(wellId, floor, mob.tileX + 1, cy);
              const wallL =
                world.wellDungeon.isSolidBlock(wellId, floor, next.x - 1, next.y) ||
                world.wellDungeon.isSolidBlock(wellId, floor, mob.tileX - 1, cy);
              const onFloorOnly =
                !wallR &&
                !wallL &&
                next.y === cy &&
                (world.wellDungeon.isSolidBlock(wellId, floor, next.x, next.y + 1) ||
                  world.wellDungeon.isOneWayPlatform(wellId, floor, next.x, next.y + 1));
              mob.isClimbingWall = !onFloorOnly;
              mob.climbWallSide = wallR ? 1 : wallL ? -1 : next.x > mob.tileX ? 1 : next.x < mob.tileX ? -1 : (mob.climbWallSide ?? 1);
            }
            mob.vy = 0;
            mob.startTileX = mob.renderX;
            mob.startTileY = mob.renderY;
            mob.targetTileX = next.x;
            mob.targetTileY = next.y;
            mob.tileX = next.x;
            mob.tileY = next.y;
            mob.isMoving = true;
            mob.moveProgress = 0;
            return true;
          } else {
            mob.verticalPath = [];
          }
        }
      } else {
        // Patrulha vertical livre para morcegos e escalada espontânea de paredes para aranhas
        if (isFlyer) {
          const sy = Math.random() < 0.45 ? (Math.random() < 0.5 ? -1 : 1) : 0;
          const nx = mob.tileX + (dx !== 0 ? dx : Math.random() < 0.5 ? 1 : -1);
          const ny = cy + sy;
          if (!world.wellDungeon.isSolidBlock(wellId, floor, nx, ny)) {
            mob.startTileX = mob.renderX;
            mob.startTileY = mob.renderY;
            mob.targetTileX = nx;
            mob.targetTileY = ny;
            mob.tileX = nx;
            mob.tileY = ny;
            mob.isMoving = true;
            mob.moveProgress = 0;
            return true;
          }
        } else if (isClimber) {
          const candidates: Array<[number, number]> = [
            [mob.tileX, cy - 1],
            [mob.tileX, cy + 1],
            [mob.tileX + (dx || 1), cy],
            [mob.tileX - (dx || 1), cy],
          ];
          // Mistura prioridade vertical para aranhas subirem paredes durante patrulha
          const pickIdx = Math.floor(Math.random() * candidates.length);
          for (let k = 0; k < candidates.length; k++) {
            const [cxCand, cyCand] = candidates[(pickIdx + k) % candidates.length];
            if (this.isClimberSurfaceCell(world, wellId, floor, cxCand, cyCand)) {
              const wallR = world.wellDungeon.isSolidBlock(wellId, floor, cxCand + 1, cyCand);
              const wallL = world.wellDungeon.isSolidBlock(wellId, floor, cxCand - 1, cyCand);
              mob.isClimbingWall = cyCand !== cy || wallR || wallL;
              mob.climbWallSide = wallR ? 1 : wallL ? -1 : mob.climbWallSide ?? 1;
              mob.vy = 0;
              mob.startTileX = mob.renderX;
              mob.startTileY = mob.renderY;
              mob.targetTileX = cxCand;
              mob.targetTileY = cyCand;
              mob.tileX = cxCand;
              mob.tileY = cyCand;
              mob.isMoving = true;
              mob.moveProgress = 0;
              return true;
            }
          }
        }
      }
    }

    if (dx === 0) return false;
    const nx = mob.tileX + dx;
    const blockedAhead = world.wellDungeon.isSolidBlock(wellId, floor, nx, cy);
    if (!blockedAhead) {
      const hasFloorBelow =
        world.wellDungeon.isSolidBlock(wellId, floor, nx, cy + 1) ||
        world.wellDungeon.isSolidBlock(wellId, floor, nx, cy + 2) ||
        world.wellDungeon.isOneWayPlatform(wellId, floor, nx, cy + 1);
      const hasWallForClimber =
        isClimber && this.isClimberSurfaceCell(world, wellId, floor, nx, cy);
      if (hasFloorBelow || hasWallForClimber) {
        mob.startTileX = mob.renderX;
        mob.startTileY = mob.renderY;
        mob.targetTileX = nx;
        mob.targetTileY = cy;
        mob.tileX = nx;
        mob.isMoving = true;
        mob.moveProgress = 0;
        return true;
      }
    } else if (isClimber && !world.wellDungeon.isSolidBlock(wellId, floor, mob.tileX, cy - 1)) {
      // Escala diretamente pela parede que bloqueou o avanço
      mob.isClimbingWall = true;
      mob.climbWallSide = dx > 0 ? 1 : -1;
      mob.vy = 0;
      mob.startTileX = mob.renderX;
      mob.startTileY = mob.renderY;
      mob.targetTileX = mob.tileX;
      mob.targetTileY = cy - 1;
      mob.tileY = cy - 1;
      mob.isMoving = true;
      mob.moveProgress = 0;
      return true;
    } else if (
      !world.wellDungeon.isSolidBlock(wellId, floor, nx, cy - 1) &&
      !world.wellDungeon.isSolidBlock(wellId, floor, mob.tileX, cy - 1)
    ) {
      mob.vy = -8.5;
      mob.startTileX = mob.renderX;
      mob.startTileY = mob.renderY;
      mob.targetTileX = nx;
      mob.targetTileY = cy - 1;
      mob.tileX = nx;
      mob.isMoving = true;
      mob.moveProgress = 0;
      return true;
    }

    if (allowJumpUp && (mob.vy ?? 0) === 0 && world.wellDungeon.isSolidBlock(wellId, floor, mob.tileX, cy + 1)) {
      mob.vy = -9.8;
      return true;
    }
    return false;
  }

  private maintainNearbyPopulation(
    world: WorldManager,
    player: Player,
    periodId: 'morning' | 'afternoon' | 'evening' | 'dawn',
    ecosystem?: EcosystemManager
  ) {
    let nearbyCount = 0;
    for (const m of this.mobs.values()) {
      if ((m.wellId ?? null) === null && (m.dungeonFloor ?? 0) === 0 && m.z === player.z && Math.hypot(m.tileX - player.tileX, m.tileY - player.tileY) <= 32) {
        nearbyCount++;
      }
    }
    if (nearbyCount >= 18) return;

    const biome = world.getBiomeInfo(player.tileX, player.tileY, player.z);
    const biomeTag =
      biome.id === 'desert' ? 'deserto'
      : biome.id === 'tundra' ? 'tundra'
      : biome.id === 'swamp' ? 'pantano'
      : biome.id === 'mountain' ? 'montanha'
      : biome.id === 'crypt' || player.z < 0 ? 'cripta'
      : biome.id === 'forest' ? 'floresta'
      : 'planicie';

    const catalog = Object.values(GameRegistry.mobs).length > 0 ? Object.values(GameRegistry.mobs) : Object.values(MOBS);
    const candidates = catalog.filter((d) => {
      if (d.id === 'training_dummy' || d.isBoss) return false;
      if (d.minZ !== undefined && player.z < d.minZ) return false;
      if (d.maxZ !== undefined && player.z > d.maxZ) return false;
      if (!d.allowedPeriods.includes(periodId)) return false;
      return d.allowedBiomes.includes(biomeTag) || d.allowedBiomes.includes('planicie');
    });

    if (candidates.length === 0) return;

    for (let attempt = 0; attempt < 6; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 11 + Math.random() * 14;
      const sx = Math.round(player.tileX + Math.cos(ang) * dist);
      const sy = Math.round(player.tileY + Math.sin(ang) * dist);
      if (world.isSolid(sx, sy, player.z) || world.isSafeZone(sx, sy)) continue;

      const picked = candidates[Math.floor(Math.random() * candidates.length)];
      const cx = Math.floor(sx / 100);
      const cy = Math.floor(sy / 100);
      if (ecosystem?.isSpeciesExtinctInChunk(cx, cy, picked.id)) continue;

      this.createMob(picked.id, sx, sy, player.z);
      break;
    }
  }
}
