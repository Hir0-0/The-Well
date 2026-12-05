/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ecosystemManager.ts - Motor de Ecossistema Profundo (Patch 1.5 + Patch 1.6 Etapa C).
 * Interações cruzadas:
 * - Esgotamento & regeneração natural/cinzas do solo ao plantar/colher;
 * - Propagação de fogo em plantas (Bola de Fogo, faísca de fogueira na seca, chuva apaga e cinzas fertilizam);
 * - Ciclo das 4 Estações trazendo migração sazonal e variação térmica;
 * - Surtos de doença em populações densas com contágio e imunidade;
 * - Extinção regional por pressão de abate/predação/praga + recolonização rara na Primavera.
 */

import { TileType, WORLD_CONFIG } from './data/worldConfig';
import { WorldManager } from './world';
import { MobManager, MobInstance } from './mobs';
import { Player } from './player';
import { CombatManager } from './combat';
import { WeatherType } from './weatherManager';
import type { BuildingManager } from './building';
import type { FarmingManager } from './farming';

export type EcosystemEventType =
  | 'balanced'
  | 'spring_bloom'
  | 'drought'
  | 'herd_migration'
  | 'prey_scarcity';

export type SeasonType = 'spring' | 'summer' | 'autumn' | 'winter';

export interface SeasonMeta {
  type: SeasonType;
  title: string;
  icon: string;
  tempOffset: number;
  staminaDrainMult: number;
  cropGrowthMult: number;
  reproductionMult: number;
  fireSpreadMult: number;
  migrationActive: boolean;
}

export const SEASON_CATALOG: Record<SeasonType, SeasonMeta> = {
  spring: {
    type: 'spring',
    title: 'Primavera',
    icon: '🌸',
    tempOffset: 1,
    staminaDrainMult: 0.95,
    cropGrowthMult: 1.35,
    reproductionMult: 1.6,
    fireSpreadMult: 0.7,
    migrationActive: false,
  },
  summer: {
    type: 'summer',
    title: 'Verão',
    icon: '☀️',
    tempOffset: 4,
    staminaDrainMult: 1.25,
    cropGrowthMult: 1.05,
    reproductionMult: 1.0,
    fireSpreadMult: 1.6,
    migrationActive: false,
  },
  autumn: {
    type: 'autumn',
    title: 'Outono',
    icon: '🍂',
    tempOffset: -2,
    staminaDrainMult: 1.0,
    cropGrowthMult: 0.85,
    reproductionMult: 0.85,
    fireSpreadMult: 1.15,
    migrationActive: true,
  },
  winter: {
    type: 'winter',
    title: 'Inverno',
    icon: '❄️',
    tempOffset: -7,
    staminaDrainMult: 1.05,
    cropGrowthMult: 0.55,
    reproductionMult: 0.55,
    fireSpreadMult: 0.4,
    migrationActive: false,
  },
};

export interface EcosystemEventMeta {
  type: EcosystemEventType;
  title: string;
  description: string;
  icon: string;
  staminaDrainMult: number;
  cropGrowthMult: number;
  reproductionMult: number;
  predatorMigrationActive: boolean;
}

export const ECOSYSTEM_EVENT_CATALOG: Record<EcosystemEventType, EcosystemEventMeta> = {
  balanced: {
    type: 'balanced',
    title: 'Equilíbrio Ecológico',
    description: 'Cadeia alimentar estável entre herbívoros, predadores e flora.',
    icon: '🌿',
    staminaDrainMult: 1.0,
    cropGrowthMult: 1.0,
    reproductionMult: 1.0,
    predatorMigrationActive: false,
  },
  spring_bloom: {
    type: 'spring_bloom',
    title: 'Primavera Florescente',
    description: 'Flora regenerativa brota rapidamente e manadas se reproduzem +80%.',
    icon: '🌸',
    staminaDrainMult: 0.9,
    cropGrowthMult: 1.65,
    reproductionMult: 1.85,
    predatorMigrationActive: false,
  },
  drought: {
    type: 'drought',
    title: 'Seca Severa',
    description: 'Sol árido drena estamina (+35%), eleva risco de incêndio e reduz flora.',
    icon: '☀️',
    staminaDrainMult: 1.35,
    cropGrowthMult: 0.55,
    reproductionMult: 0.5,
    predatorMigrationActive: false,
  },
  herd_migration: {
    type: 'herd_migration',
    title: 'Migração de Manadas',
    description: 'Grandes rebanhos de cervos, bisões e alces cruzam os campos.',
    icon: '🦌',
    staminaDrainMult: 1.0,
    cropGrowthMult: 1.15,
    reproductionMult: 1.3,
    predatorMigrationActive: false,
  },
  prey_scarcity: {
    type: 'prey_scarcity',
    title: 'Escassez de Presas',
    description: 'Abate excessivo de presas força lobos e felinos a migrarem!',
    icon: '🐺',
    staminaDrainMult: 1.0,
    cropGrowthMult: 1.0,
    reproductionMult: 0.75,
    predatorMigrationActive: true,
  },
};

export interface ActiveFireNode {
  x: number;
  y: number;
  startedAtSec: number;
  expiresAtSec: number;
  nextSpreadAtSec: number;
  intensity: number;
}

export interface EcosystemSnapshot {
  activeEvent: EcosystemEventType;
  eventTitle: string;
  eventDescription: string;
  eventIcon: string;
  remainingSec: number;
  staminaDrainMult: number;
  cropGrowthMult: number;
  reproductionMult: number;
  predatorMigrationActive: boolean;
  herbivoreCount: number;
  carnivoreCount: number;
  omnivoreCount: number;
  totalAnimals: number;
  birthsCount: number;
  predationKillsCount: number;
  preyKilledByPlayer: number;
  wolfMigrationsCount: number;
  plantsSproutedCount: number;
  // Patch 1.6 - Etapa C: Interações Cruzadas Profundas
  season: SeasonType;
  seasonTitle: string;
  seasonIcon: string;
  soilFertilityAvg: number;
  activeFiresCount: number;
  wildfiresTriggeredCount: number;
  diseasedAnimalsCount: number;
  diseaseOutbreaksCount: number;
  extinctSpeciesCount: number;
  seasonalMigrationActive: boolean;
  packsHuntingCount: number;
  defendingParentsCount: number;
  wellInvasionFloraCount: number;
  wellInvasionMobCount: number;
}

const HERBIVORE_PREY_IDS = new Set([
  'forest_deer',
  'wild_rabbit',
  'meadow_sheep',
  'prairie_bison',
  'mountain_elk',
  'snow_hare',
  'tundra_reindeer',
  'mountain_goat',
  'desert_gazelle',
]);

const FLAMMABLE_TILES = new Set<TileType>([
  TileType.TREE_OAK,
  TileType.TREE_PINE,
  TileType.BUSH,
  TileType.TALL_GRASS,
  TileType.MEDICINAL_HERB,
  TileType.MOONFLOWER,
  TileType.THORN_SNAPPER,
  TileType.REEDS,
  TileType.FLOWER_RED,
  TileType.FLOWER_BLUE,
  TileType.FRUIT_TREE,
]);

export class EcosystemManager {
  public activeEvent: EcosystemEventType = 'balanced';
  public eventRemainingSec: number = 140;
  public currentSeason: SeasonType = 'spring';

  // Nós de árvores frutíferas e espinheiros reativos (1.5-C)
  public harvestedFruitNodes: Map<string, number> = new Map();
  public snappedThornNodes: Map<string, number> = new Map();
  private thornDamageCooldowns: Map<string, number> = new Map();

  // Esgotamento & regeneração do solo por canteiro/tile ("x,y" => 0..100)
  public soilFertility: Map<string, number> = new Map();

  // Fogo propagável em plantas ("x,y" => ActiveFireNode)
  public activeFires: Map<string, ActiveFireNode> = new Map();
  private fireDamageCooldowns: Map<string, number> = new Map();
  private readonly maxActiveFires: number = 28;

  // Extinção regional por chunk & espécie ("cx,cy:mobId" => kills / set)
  public regionSpeciesKills: Map<string, number> = new Map();
  public extinctRegionSpecies: Set<string> = new Set();

  // Contadores ecológicos
  public birthsCount: number = 0;
  public predationKillsCount: number = 0;
  public preyKilledByPlayer: number = 0;
  public wolfMigrationsCount: number = 0;
  public plantsSproutedCount: number = 0;
  public wildfiresTriggeredCount: number = 0;
  public diseaseOutbreaksCount: number = 0;
  public extinctSpeciesCount: number = 0;
  public wellInvasionFloraCount: number = 0;
  public wellInvasionMobCount: number = 0;

  private recentPreyKillTimestamps: number[] = [];
  private plantSpreadTimerSec: number = 0;
  private diseaseCheckTimerSec: number = 0;
  private campfireSparkTimerSec: number = 0;
  private recolonizeTimerSec: number = 0;
  private wellInvasionTimerSec: number = 0;
  private cavernEcoTimerSec: number = 0;
  private cycleIndex: number = 0;

  public tick(
    dt: number,
    nowSec: number,
    world: WorldManager,
    mobManager: MobManager,
    player: Player,
    weatherType: WeatherType,
    isNight: boolean,
    combatManager?: CombatManager,
    addLog?: (msg: string) => void,
    buildingManager?: BuildingManager,
    farmingManager?: FarmingManager
  ) {
    // 1. Atualiza recargas de árvores frutíferas e cooldowns de espinheiro/fogo
    for (const [k, readyAt] of this.harvestedFruitNodes.entries()) {
      if (nowSec >= readyAt) this.harvestedFruitNodes.delete(k);
    }
    for (const [k, untilSec] of this.snappedThornNodes.entries()) {
      if (nowSec >= untilSec) this.snappedThornNodes.delete(k);
    }
    for (const [k, untilSec] of this.thornDamageCooldowns.entries()) {
      if (nowSec >= untilSec) this.thornDamageCooldowns.delete(k);
    }
    for (const [k, untilSec] of this.fireDamageCooldowns.entries()) {
      if (nowSec >= untilSec) this.fireDamageCooldowns.delete(k);
    }

    // 2. Atualiza estação do ano conforme dias sobrevividos (3 dias por estação)
    this.updateSeasonFromTime(nowSec, addLog);

    // 3. Avança relógio de eventos ecológicos
    this.eventRemainingSec -= dt;
    if (this.eventRemainingSec <= 0) {
      this.cycleNextEvent(addLog);
    }

    // 4. Janela móvel de abates recentes (120s)
    this.recentPreyKillTimestamps = this.recentPreyKillTimestamps.filter((ts) => nowSec - ts <= 120);

    // 5. Regeneração natural do solo em canteiros em pousio (acelerada por chuva/primavera)
    this.tickSoilRecovery(dt, weatherType, buildingManager, farmingManager);

    const onOverworldSurface = player.z === 0 && (player.dungeonFloor ?? 0) === 0;

    // 6. Propagação natural de plantas (nula na Seca ou Inverno rígido)
    if (this.activeEvent !== 'drought' && this.currentSeason !== 'winter' && onOverworldSurface) {
      const spreadInterval =
        this.activeEvent === 'spring_bloom' || this.currentSeason === 'spring' || weatherType === 'rain' || weatherType === 'storm'
          ? 8.0
          : 18.0;
      this.plantSpreadTimerSec += dt;
      if (this.plantSpreadTimerSec >= spreadInterval) {
        this.plantSpreadTimerSec = 0;
        this.tryPropagateWildPlant(world, player, addLog);
      }
    }

    // 7. Reatividade de Espinheiros por proximidade
    if (onOverworldSurface) {
      this.updateThornProximity(nowSec, world, player, combatManager, addLog);
    }

    // 8. Fogo se espalha em plantas (fogueiras em seca/verão + incêndios ativos + chuva apaga)
    if (onOverworldSurface) {
      this.tickCampfireSparks(dt, nowSec, world, weatherType, buildingManager, addLog);
      this.tickActiveFires(nowSec, world, weatherType, mobManager, player, combatManager, addLog);
    }

    // 9. Surtos de Doença em populações densas
    this.diseaseCheckTimerSec += dt;
    if (this.diseaseCheckTimerSec >= 4.0) {
      const checkDt = this.diseaseCheckTimerSec;
      this.diseaseCheckTimerSec = 0;
      this.tickDiseases(checkDt, nowSec, mobManager, weatherType, addLog);
    }

    // 10. Recolonização rara na Primavera / Migração de Manadas
    if (this.currentSeason === 'spring' || this.activeEvent === 'herd_migration') {
      this.recolonizeTimerSec += dt;
      if (this.recolonizeTimerSec >= 35.0) {
        this.recolonizeTimerSec = 0;
        this.trySeasonalRecolonization(player, addLog);
      }
    }

    // 11. D.3: Invasão do Poço para o Overworld quando há passagem aberta e não pacificada
    if (onOverworldSurface) {
      this.wellInvasionTimerSec += dt;
      if (this.wellInvasionTimerSec >= 18.0) {
        this.wellInvasionTimerSec = 0;
        this.tickWellOverworldInvasion(world, mobManager, player, addLog);
      }
    } else if ((player.dungeonFloor ?? 0) > 0 && player.activeWellId) {
      this.cavernEcoTimerSec += dt;
      if (this.cavernEcoTimerSec >= 1.2) {
        const cDt = this.cavernEcoTimerSec;
        this.cavernEcoTimerSec = 0;
        this.tickWellCavernEcosystem(cDt, nowSec, world, mobManager, player, combatManager, addLog);
      }
    }

    void isNight;
  }

  public tickWellCavernEcosystem(
    dt: number,
    nowSec: number,
    world: WorldManager,
    mobManager: MobManager,
    player: Player,
    combatManager?: CombatManager,
    addLog?: (msg: string) => void
  ) {
    const wellId = player.activeWellId;
    const floor = player.dungeonFloor;
    if (!wellId || floor <= 0) return;

    const standingTile = world.wellDungeon.getTile(wellId, floor, player.tileX, player.tileY);
    if (standingTile === TileType.OXYGEN_MUSHROOM) {
      player.survival.restoreOxygen(4.2 * dt);
    } else if (standingTile === TileType.TOXIC_HERB || standingTile === TileType.THORN_SNAPPER) {
      const coolKey = `cavern_hazard:${wellId}:${floor}:${player.tileX},${player.tileY}`;
      const readyAt = this.thornDamageCooldowns.get(coolKey) ?? 0;
      if (nowSec >= readyAt) {
        this.thornDamageCooldowns.set(coolKey, nowSec + 2.4);
        const dmg = standingTile === TileType.TOXIC_HERB ? 4 : 3;
        player.survival.takeDamage(dmg);
        const label = standingTile === TileType.TOXIC_HERB ? `🧪 -${dmg} ESPORO` : `🌿 -${dmg} ESPINHO`;
        combatManager?.addFloatingText(player.renderX + 0.5, player.renderY - 0.3, label, '#84cc16', nowSec);
        if (addLog) {
          addLog(
            standingTile === TileType.TOXIC_HERB
              ? '🧪 Flora peçonhenta da caverna liberou esporos ácidos!'
              : '🌿 Espinheiro abissal arranhou você na plataforma!'
          );
        }
      }
    }

    // Mantém ligação trófica: verifica fauna abissal do andar para o painel ecológico
    let cavernFauna = 0;
    for (const m of mobManager.mobs.values()) {
      if (m.wellId === wellId && m.dungeonFloor === floor) cavernFauna++;
    }
    if (cavernFauna < 2 && !world.wellDungeon.isPacified(wellId)) {
      const layout = world.wellDungeon.getFloorLayout(wellId, floor);
      if (layout.islands.length > 2) {
        const isl = layout.islands[1 + (Math.floor(nowSec) % Math.max(1, layout.islands.length - 1))];
        if (isl && world.wellDungeon.isWalkable(wellId, floor, isl.cx, isl.cy)) {
          const spawnId = layout.biome.id === 'poco_verde' ? 'poco_greenshell' : 'abyss_crawler';
          mobManager.createMob(spawnId, isl.cx, isl.cy, 0, {
            wellId,
            dungeonFloor: floor,
            spawnBiomeId: layout.biome.id,
          });
        }
      }
    }
  }

  public tickWellOverworldInvasion(
    world: WorldManager,
    mobManager: MobManager,
    player: Player,
    addLog?: (msg: string) => void
  ): { sprouted: number; spawnedMobs: number } {
    let sprouted = 0;
    let spawnedMobs = 0;
    const nearbyWells = world.wellDungeon.getNearestWells(player.tileX, player.tileY, 1);

    for (const well of nearbyWells.slice(0, 2)) {
      if (!world.wellDungeon.hasDescentStairs(well.id, 0)) continue;
      if (world.wellDungeon.isPacified(well.id)) continue;
      if (Math.hypot(well.centerX - player.tileX, well.centerY - player.tileY) > 120) continue;

      let activeInvaders = 0;
      for (const m of mobManager.mobs.values()) {
        if ((m.wellId ?? null) !== null || (m.dungeonFloor ?? 0) > 0) continue;
        if (!m.isDungeonInvader) continue;
        if (Math.hypot(m.tileX - well.centerX, m.tileY - well.centerY) <= 22) {
          activeInvaders++;
        }
      }

      // Espalhar flora abissal nas bordas abertas do Poço
      for (let attempt = 0; attempt < 8; attempt++) {
        const ang = Math.random() * Math.PI * 2;
        const r = 4.5 + Math.random() * 5.0;
        const tx = Math.round(well.centerX + Math.cos(ang) * r);
        const ty = Math.round(well.centerY + Math.sin(ang) * r);
        if (world.isSafeZone(tx, ty)) continue;
        const existing = world.getTile(tx, ty, 0);
        if (
          existing === TileType.GRASS ||
          existing === TileType.GRASS_LUSH ||
          existing === TileType.GRASS_MOSSY ||
          existing === TileType.GRASS_WILD ||
          existing === TileType.GRASS_CLOVER ||
          existing === TileType.DIRT_PATH ||
          existing === TileType.DRY_LEAVES ||
          existing === TileType.SAND ||
          existing === TileType.SAND_DUNES ||
          existing === TileType.SWAMP_MUD ||
          existing === TileType.SNOW_GROUND
        ) {
          const flora =
            existing === TileType.SAND || existing === TileType.SAND_DUNES
              ? TileType.THORN_SNAPPER
              : existing === TileType.SNOW_GROUND
              ? TileType.MOONFLOWER
              : attempt % 3 === 0
              ? TileType.THORN_SNAPPER
              : attempt % 2 === 0
              ? TileType.TOXIC_HERB
              : TileType.FERN;
          world.setTile(tx, ty, flora, false, 0);
          this.wellInvasionFloraCount++;
          sprouted++;
          break;
        }
      }

      // Invasão de criaturas da dungeon subindo pelas escadas abertas
      if (activeInvaders < 4) {
        const pool = ['abyss_crawler', 'poco_greenshell', 'poco_dune_stalker'];
        for (let attempt = 0; attempt < 8; attempt++) {
          const ang = Math.random() * Math.PI * 2;
          const r = 4.8 + Math.random() * 4.5;
          const mx = Math.round(well.centerX + Math.cos(ang) * r);
          const my = Math.round(well.centerY + Math.sin(ang) * r);
          if (world.isSolid(mx, my, 0) || world.isSafeZone(mx, my)) continue;
          const picked = pool[this.wellInvasionMobCount % pool.length];
          const mob = mobManager.createMob(picked, mx, my, 0, {
            isDungeonInvader: true,
          });
          if (mob) {
            this.wellInvasionMobCount++;
            spawnedMobs++;
            if (addLog && this.wellInvasionMobCount % 3 === 1) {
              addLog(`🕳️ Invasão de ${well.name}: ${mob.def.name} e flora abissal emergiram para o Overworld!`);
            }
            break;
          }
        }
      }
    }

    return { sprouted, spawnedMobs };
  }

  private updateSeasonFromTime(totalTimeSec: number, addLog?: (msg: string) => void) {
    const dayIndex = Math.floor(Math.max(0, totalTimeSec) / WORLD_CONFIG.cycleDurationSec); // 0-based
    const seasonIdx = Math.floor(dayIndex / 3) % 4;
    const order: SeasonType[] = ['spring', 'summer', 'autumn', 'winter'];
    const targetSeason = order[seasonIdx];

    if (targetSeason !== this.currentSeason) {
      this.currentSeason = targetSeason;
      const sMeta = SEASON_CATALOG[targetSeason];
      if (addLog) {
        const extra =
          targetSeason === 'autumn'
            ? ' Rebanhos e aves iniciaram a grande migração sazonal!'
            : targetSeason === 'winter'
            ? ' Frio rigoroso (-7°C) e matilhas de lobos mais ativas.'
            : targetSeason === 'summer'
            ? ' Calor intenso (+4°C) eleva risco de incêndio na mata.'
            : ' Flora brota e espécies raras podem recolonizar regiões.';
        addLog(`${sMeta.icon} Nova Estação: ${sMeta.title}!${extra}`);
      }
    }
  }

  public setSeason(season: SeasonType, addLog?: (msg: string) => void) {
    this.currentSeason = season;
    const sMeta = SEASON_CATALOG[season];
    if (addLog) {
      addLog(`${sMeta.icon} Estação alterada para ${sMeta.title}.`);
    }
  }

  private cycleNextEvent(addLog?: (msg: string) => void) {
    const rotation: EcosystemEventType[] = ['spring_bloom', 'balanced', 'herd_migration', 'drought', 'balanced'];
    this.cycleIndex = (this.cycleIndex + 1) % rotation.length;
    const next = rotation[this.cycleIndex];
    this.triggerEvent(next, next === 'balanced' ? 130 : 150, addLog);
  }

  public triggerEvent(type: EcosystemEventType, durationSec: number = 150, addLog?: (msg: string) => void) {
    this.activeEvent = type;
    this.eventRemainingSec = durationSec;
    const meta = ECOSYSTEM_EVENT_CATALOG[type];
    if (addLog) {
      addLog(`${meta.icon} Evento Ecológico: ${meta.title} — ${meta.description}`);
    }
  }

  // ==================== SOLO: ESGOTAMENTO & REGENERAÇÃO ====================

  public getSoilFertility(x: number, y: number): number {
    const val = this.soilFertility.get(`${x},${y}`);
    return val === undefined ? 100 : val;
  }

  public getSoilGrowthMultiplier(x: number, y: number): number {
    const fert = this.getSoilFertility(x, y);
    // 0% -> 0.45x velocidade; 100% -> 1.15x velocidade
    return 0.45 + (fert / 100) * 0.7;
  }

  public depleteSoil(x: number, y: number, amount: number): number {
    const key = `${x},${y}`;
    const current = this.getSoilFertility(x, y);
    const next = Math.max(0, Math.round((current - amount) * 10) / 10);
    this.soilFertility.set(key, next);
    return next;
  }

  public enrichSoil(x: number, y: number, amount: number): number {
    const key = `${x},${y}`;
    const current = this.getSoilFertility(x, y);
    const next = Math.min(100, Math.round((current + amount) * 10) / 10);
    if (next >= 100) {
      this.soilFertility.delete(key);
      return 100;
    }
    this.soilFertility.set(key, next);
    return next;
  }

  public onCropPlanted(x: number, y: number): number {
    return this.depleteSoil(x, y, 12);
  }

  public onCropHarvested(x: number, y: number): number {
    return this.depleteSoil(x, y, 22);
  }

  private tickSoilRecovery(
    dt: number,
    weatherType: WeatherType,
    buildingManager?: BuildingManager,
    farmingManager?: FarmingManager
  ) {
    const isWet = weatherType === 'rain' || weatherType === 'storm' || this.currentSeason === 'spring';
    const baseRecoverPerSec = isWet ? 2.1 : this.activeEvent === 'drought' ? 0.35 : 0.95;

    for (const [key, val] of this.soilFertility.entries()) {
      if (val >= 100) {
        this.soilFertility.delete(key);
        continue;
      }
      // Só recupera naturalmente se não houver plantação ativa sugando nutrientes naquele tile
      const hasActiveCrop = farmingManager ? farmingManager.crops.has(key) : false;
      const isPlot = buildingManager?.structures.get(key)?.structureType === 'farm_plot';
      const rate = hasActiveCrop ? (isWet ? 0.25 : 0) : isPlot ? baseRecoverPerSec : baseRecoverPerSec * 1.25;
      if (rate > 0) {
        const next = Math.min(100, val + rate * dt);
        if (next >= 99.8) this.soilFertility.delete(key);
        else this.soilFertility.set(key, next);
      }
    }
  }

  // ==================== FOGO EM PLANTAS & CINZAS FÉRTEIS ====================

  public isFlammableTile(tile: TileType): boolean {
    return FLAMMABLE_TILES.has(tile);
  }

  public hasFireAt(x: number, y: number): boolean {
    return this.activeFires.has(`${x},${y}`);
  }

  public igniteFireAt(
    centerX: number,
    centerY: number,
    world: WorldManager,
    nowSec: number,
    addLog?: (msg: string) => void,
    radius: number = 1
  ): number {
    if (this.activeFires.size >= this.maxActiveFires) return 0;

    let ignited = 0;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (this.activeFires.size >= this.maxActiveFires) break;
        const tx = centerX + dx;
        const ty = centerY + dy;
        if (world.isSafeZone(tx, ty)) continue;
        const cx = Math.floor(tx / 100);
        const cy = Math.floor(ty / 100);
        if (!world.hasChunk(cx, cy)) continue;

        const tile = world.getTile(tx, ty, 0);
        if (!this.isFlammableTile(tile)) continue;

        const key = `${tx},${ty}`;
        if (this.activeFires.has(key)) continue;

        const duration = this.activeEvent === 'drought' || this.currentSeason === 'summer' ? 11 : 8;
        this.activeFires.set(key, {
          x: tx,
          y: ty,
          startedAtSec: nowSec,
          expiresAtSec: nowSec + duration,
          nextSpreadAtSec: nowSec + 2.4,
          intensity: 1,
        });
        ignited++;
      }
    }

    if (ignited > 0) {
      this.wildfiresTriggeredCount++;
      if (addLog) {
        addLog(`🔥 Fogo se espalhou pela vegetação (${ignited} foco${ignited > 1 ? 's' : ''})!`);
      }
    }
    return ignited;
  }

  private tickCampfireSparks(
    dt: number,
    nowSec: number,
    world: WorldManager,
    weatherType: WeatherType,
    buildingManager?: BuildingManager,
    addLog?: (msg: string) => void
  ) {
    if (!buildingManager) return;
    if (weatherType === 'rain' || weatherType === 'storm' || weatherType === 'blizzard') return;
    if (this.activeEvent !== 'drought' && this.currentSeason !== 'summer') return;

    this.campfireSparkTimerSec += dt;
    if (this.campfireSparkTimerSec < 14.0) return;
    this.campfireSparkTimerSec = 0;

    for (const s of buildingManager.structures.values()) {
      if (s.structureType !== 'campfire') continue;
      if (world.isSafeZone(s.tileX, s.tileY)) continue;
      if (Math.random() < 0.35) {
        const ignited = this.igniteFireAt(s.tileX, s.tileY, world, nowSec, addLog, 1);
        if (ignited > 0) break;
      }
    }
  }

  private tickActiveFires(
    nowSec: number,
    world: WorldManager,
    weatherType: WeatherType,
    mobManager: MobManager,
    player: Player,
    combatManager?: CombatManager,
    addLog?: (msg: string) => void
  ) {
    if (this.activeFires.size === 0) return;

    const isExtinguishingWeather = weatherType === 'rain' || weatherType === 'storm' || weatherType === 'blizzard';
    if (isExtinguishingWeather) {
      const count = this.activeFires.size;
      for (const node of this.activeFires.values()) {
        this.enrichSoil(node.x, node.y, 15);
      }
      this.activeFires.clear();
      if (addLog && count > 0) {
        addLog('🌧️ A chuva/neve apagou o incêndio na vegetação e deixou cinzas férteis no solo!');
      }
      return;
    }

    const seasonFireMult = SEASON_CATALOG[this.currentSeason].fireSpreadMult;
    const spreadMult = (this.activeEvent === 'drought' ? 1.5 : 1.0) * seasonFireMult;
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    for (const [key, fire] of Array.from(this.activeFires.entries())) {
      // Dano leve se jogador pisar diretamente sobre fogo ativo
      if (player.z === 0 && player.tileX === fire.x && player.tileY === fire.y && !this.fireDamageCooldowns.has(key)) {
        this.fireDamageCooldowns.set(key, nowSec + 1.8);
        player.survival.takeDamage(3);
        combatManager?.addFloatingText(fire.x + 0.5, fire.y - 0.2, '-3 QUEIMADURA', '#f97316', nowSec);
      }

      // Espalhar para plantas vizinhas
      if (nowSec >= fire.nextSpreadAtSec && this.activeFires.size < this.maxActiveFires) {
        fire.nextSpreadAtSec = nowSec + Math.max(1.4, 2.8 / spreadMult);
        for (const [dx, dy] of dirs) {
          if (this.activeFires.size >= this.maxActiveFires) break;
          const nx = fire.x + dx;
          const ny = fire.y + dy;
          if (world.isSafeZone(nx, ny)) continue;
          const ncx = Math.floor(nx / 100);
          const ncy = Math.floor(ny / 100);
          if (!world.hasChunk(ncx, ncy)) continue;
          const nTile = world.getTile(nx, ny, 0);
          if (!this.isFlammableTile(nTile)) continue;
          const nKey = `${nx},${ny}`;
          if (this.activeFires.has(nKey)) continue;
          if (Math.random() < Math.min(0.65, 0.28 * spreadMult)) {
            this.activeFires.set(nKey, {
              x: nx,
              y: ny,
              startedAtSec: nowSec,
              expiresAtSec: nowSec + (this.activeEvent === 'drought' ? 10 : 7.5),
              nextSpreadAtSec: nowSec + 2.4,
              intensity: 1,
            });
          }
        }
      }

      // Concluir queima -> transforma planta em solo queimado fértil (cinzas +22 fertilidade)
      if (nowSec >= fire.expiresAtSec) {
        this.activeFires.delete(key);
        const cx = Math.floor(fire.x / 100);
        const cy = Math.floor(fire.y / 100);
        if (world.hasChunk(cx, cy)) {
          const curTile = world.getTile(fire.x, fire.y, 0);
          if (this.isFlammableTile(curTile)) {
            world.setTile(fire.x, fire.y, TileType.DIRT_PATH, false, 0);
          }
        }
        this.enrichSoil(fire.x, fire.y, 22);
      }
    }

    // Fogo fere animais presos no foco (Overworld apenas)
    for (const mob of Array.from(mobManager.mobs.values())) {
      if ((mob.wellId ?? null) !== null || (mob.dungeonFloor ?? 0) > 0) continue;
      if (mob.z !== 0 || mob.def.isBoss || mob.isLootSlime) continue;
      if (this.activeFires.has(`${mob.tileX},${mob.tileY}`)) {
        mob.currentHp -= 4;
        if (mob.currentHp <= 0) {
          this.recordSpeciesKill(mob.mobId, mob.tileX, mob.tileY, mobManager, addLog);
          mobManager.removeMob(mob.uid);
        }
      }
    }
  }

  // ==================== DOENÇA EM POPULAÇÕES DENSAS ====================

  private tickDiseases(
    dt: number,
    nowSec: number,
    mobManager: MobManager,
    weatherType: WeatherType,
    addLog?: (msg: string) => void
  ) {
    const animals = Array.from(mobManager.mobs.values()).filter(
      (m) =>
        (m.wellId ?? null) === null &&
        (m.dungeonFloor ?? 0) === 0 &&
        !m.isLootSlime &&
        !m.def.isBoss &&
        m.mobId !== 'training_dummy' &&
        (m.def.diet === 'herbivore' || m.def.diet === 'carnivore' || m.def.diet === 'omnivore')
    );
    if (animals.length === 0) return;

    for (const mob of animals) {
      // 1. Progressão ou recuperação da doença existente
      if (mob.isDiseased) {
        if (nowSec >= (mob.diseaseUntilSec ?? 0)) {
          mob.isDiseased = false;
          mob.immuneUntilSec = nowSec + 45;
          continue;
        }
        const drain = weatherType === 'rain' ? 0.9 * dt : 1.5 * dt;
        mob.currentHp -= drain;
        if (mob.currentHp <= 0) {
          this.recordSpeciesKill(mob.mobId, mob.tileX, mob.tileY, mobManager, addLog);
          mobManager.removeMob(mob.uid);
          continue;
        }
        // Contágio para animais próximos
        for (const other of animals) {
          if (other.uid === mob.uid || other.z !== mob.z || other.isDiseased) continue;
          if ((other.immuneUntilSec ?? 0) > nowSec) continue;
          if (Math.hypot(other.tileX - mob.tileX, other.tileY - mob.tileY) <= 2.6 && Math.random() < 0.24) {
            other.isDiseased = true;
            other.diseaseUntilSec = nowSec + 26;
          }
        }
        continue;
      }

      // 2. Surgimento espontâneo quando a densidade populacional local é alta (>= 5 animais num raio de 6 tiles)
      if ((mob.immuneUntilSec ?? 0) > nowSec) continue;
      let nearbyPeers = 0;
      for (const other of animals) {
        if (other.z !== mob.z) continue;
        if (Math.hypot(other.tileX - mob.tileX, other.tileY - mob.tileY) <= 6.0) {
          nearbyPeers++;
        }
      }
      if (nearbyPeers >= 5 && Math.random() < 0.16) {
        mob.isDiseased = true;
        mob.diseaseUntilSec = nowSec + 28;
        this.diseaseOutbreaksCount++;
        if (addLog) {
          addLog(`☣️ Surto de Doença Silvestre surgiu em rebanho denso de ${mob.def.name} (${nearbyPeers} próximos)!`);
        }
      }
    }
  }

  // ==================== EXTINÇÃO REGIONAL & RECOLONIZAÇÃO ====================

  public getRegionSpeciesKey(cx: number, cy: number, mobId: string): string {
    return `${cx},${cy}:${mobId}`;
  }

  public isSpeciesExtinctInChunk(cx: number, cy: number, mobId: string): boolean {
    return this.extinctRegionSpecies.has(this.getRegionSpeciesKey(cx, cy, mobId));
  }

  public recordSpeciesKill(
    mobId: string,
    tileX: number,
    tileY: number,
    mobManager: MobManager,
    addLog?: (msg: string) => void
  ): boolean {
    const def = mobManager.mobs.values().next().value?.def;
    void def;
    const cx = Math.floor(tileX / 100);
    const cy = Math.floor(tileY / 100);
    const key = this.getRegionSpeciesKey(cx, cy, mobId);
    if (this.extinctRegionSpecies.has(key)) return true;

    const kills = (this.regionSpeciesKills.get(key) || 0) + 1;
    this.regionSpeciesKills.set(key, kills);

    // Verifica se ainda restam indivíduos vivos dessa espécie na região (~55 tiles)
    let remainingInRegion = 0;
    for (const m of mobManager.mobs.values()) {
      if (m.mobId !== mobId) continue;
      if (Math.floor(m.tileX / 100) === cx && Math.floor(m.tileY / 100) === cy) {
        remainingInRegion++;
      }
    }

    if (kills >= 5 && remainingInRegion <= 1) {
      this.extinctRegionSpecies.add(key);
      this.extinctSpeciesCount = this.extinctRegionSpecies.size;
      if (addLog) {
        addLog(`💀 EXTINÇÃO REGIONAL: "${mobId}" desapareceu do setor (${cx}, ${cy}) por pressão excessiva!`);
      }
      return true;
    }
    return false;
  }

  private trySeasonalRecolonization(player: Player, addLog?: (msg: string) => void) {
    if (this.extinctRegionSpecies.size === 0) return;
    const pcx = Math.floor(player.tileX / 100);
    const pcy = Math.floor(player.tileY / 100);

    for (const key of this.extinctRegionSpecies) {
      if (key.startsWith(`${pcx},${pcy}:`)) {
        this.extinctRegionSpecies.delete(key);
        this.regionSpeciesKills.set(key, 0);
        this.extinctSpeciesCount = this.extinctRegionSpecies.size;
        const speciesId = key.split(':')[1] || 'espécie';
        if (addLog) {
          addLog(`🌱 Recolonização Sazonal: indivíduos de "${speciesId}" migraram de volta ao setor (${pcx}, ${pcy})!`);
        }
        return;
      }
    }
  }

  // ==================== PLANTAS & CADEIA ALIMENTAR ====================

  private tryPropagateWildPlant(world: WorldManager, player: Player, addLog?: (msg: string) => void) {
    const candidates: { x: number; y: number; tile: TileType }[] = [];
    for (let dy = -12; dy <= 12; dy++) {
      for (let dx = -12; dx <= 12; dx++) {
        const rx = player.tileX + dx;
        const ry = player.tileY + dy;
        if (world.isSafeZone(rx, ry)) continue;
        const t = world.getTile(rx, ry, 0);
        if (t === TileType.MEDICINAL_HERB || t === TileType.BUSH || t === TileType.MOONFLOWER) {
          candidates.push({ x: rx, y: ry, tile: t });
        }
      }
    }
    if (candidates.length === 0) return;

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (let attempt = 0; attempt < 16; attempt++) {
      const picked = candidates[Math.floor(Math.random() * candidates.length)];
      const d = dirs[Math.floor(Math.random() * dirs.length)];
      const nx = picked.x + d[0];
      const ny = picked.y + d[1];
      if (world.isSafeZone(nx, ny)) continue;
      const target = world.getTile(nx, ny, 0);
      if (
        target === TileType.GRASS ||
        target === TileType.GRASS_LUSH ||
        target === TileType.GRASS_MOSSY ||
        target === TileType.GRASS_CLOVER ||
        target === TileType.GRASS_WILD
      ) {
        const sprouted = picked.tile === TileType.MOONFLOWER ? TileType.MOONFLOWER : TileType.MEDICINAL_HERB;
        world.setTile(nx, ny, sprouted, false, 0);
        this.plantsSproutedCount++;
        if (addLog && this.plantsSproutedCount % 5 === 1) {
          addLog('🌱 Flora viva: novas ervas medicinais germinaram no solo úmido.');
        }
        return;
      }
    }
  }

  private updateThornProximity(
    nowSec: number,
    world: WorldManager,
    player: Player,
    combatManager?: CombatManager,
    addLog?: (msg: string) => void
  ) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tx = player.tileX + dx;
        const ty = player.tileY + dy;
        if (world.getTile(tx, ty, 0) !== TileType.THORN_SNAPPER) continue;
        const key = `${tx},${ty}`;
        this.snappedThornNodes.set(key, nowSec + 2.5);

        if (dx === 0 && dy === 0 && !this.thornDamageCooldowns.has(key)) {
          this.thornDamageCooldowns.set(key, nowSec + 4.5);
          player.survival.takeDamage(2);
          if (combatManager) {
            combatManager.addFloatingText(tx + 0.5, ty - 0.2, '-2 ESPINHOS!', '#fb7185', nowSec);
          }
          if (addLog) {
            addLog('🌿 Um Espinheiro Reativo fechou os galhos ao seu redor (-2 HP)!');
          }
        }
      }
    }
  }

  public isFruitTreeDepleted(x: number, y: number): boolean {
    return this.harvestedFruitNodes.has(`${x},${y}`);
  }

  public markFruitTreeHarvested(x: number, y: number, nowSec: number) {
    const cooldown = this.activeEvent === 'spring_bloom' ? 28 : this.activeEvent === 'drought' ? 65 : 42;
    this.harvestedFruitNodes.set(`${x},${y}`, nowSec + cooldown);
  }

  public isThornSnapped(x: number, y: number): boolean {
    return this.snappedThornNodes.has(`${x},${y}`);
  }

  public onPlayerKilledMob(
    mob: MobInstance,
    mobManager: MobManager,
    nowSec: number,
    addLog?: (msg: string) => void
  ): boolean {
    // Qualquer animal abatido conta para risco de extinção regional
    if (mob.def.diet === 'herbivore' || mob.def.diet === 'carnivore' || mob.def.diet === 'omnivore') {
      this.recordSpeciesKill(mob.mobId, mob.tileX, mob.tileY, mobManager, addLog);
    }

    if (!HERBIVORE_PREY_IDS.has(mob.mobId) && mob.def.diet !== 'herbivore') {
      return false;
    }

    this.preyKilledByPlayer++;
    this.recentPreyKillTimestamps.push(nowSec);

    let nearbyPreyRemaining = 0;
    for (const m of mobManager.mobs.values()) {
      if (m.uid === mob.uid || m.z !== mob.z) continue;
      if (m.def.diet === 'herbivore') {
        if (Math.hypot(m.tileX - mob.tileX, m.tileY - mob.tileY) <= 20) {
          nearbyPreyRemaining++;
        }
      }
    }

    if (this.recentPreyKillTimestamps.length >= 2 || nearbyPreyRemaining === 0) {
      let migratedNow = 0;
      for (const pred of mobManager.mobs.values()) {
        if (pred.z !== mob.z || !pred.def.canMigrate) continue;
        const dist = Math.hypot(pred.tileX - mob.tileX, pred.tileY - mob.tileY);
        if (dist <= 28) {
          const dx = pred.tileX - mob.tileX || (Math.random() < 0.5 ? 1 : -1);
          const dy = pred.tileY - mob.tileY || (Math.random() < 0.5 ? 1 : -1);
          const len = Math.max(1, Math.hypot(dx, dy));
          pred.isMigrating = true;
          pred.isAggro = false;
          pred.behaviorState = 'migrating';
          pred.migrationDirX = dx / len;
          pred.migrationDirY = dy / len;
          migratedNow++;
          this.wolfMigrationsCount++;
        }
      }

      if (this.activeEvent !== 'prey_scarcity') {
        this.triggerEvent('prey_scarcity', 120, addLog);
      }
      if (migratedNow > 0 && addLog) {
        addLog(`🐺 Sem presas na região, ${migratedNow} lobo(s)/predador(es) começaram a migrar para novas terras!`);
      }
      return migratedNow > 0 || this.activeEvent === 'prey_scarcity';
    }

    return false;
  }

  public recordPredationKill() {
    this.predationKillsCount++;
  }

  public recordBirth() {
    this.birthsCount++;
  }

  public recordPredatorMigration() {
    this.wolfMigrationsCount++;
  }

  public getEventMeta(): EcosystemEventMeta {
    return ECOSYSTEM_EVENT_CATALOG[this.activeEvent] || ECOSYSTEM_EVENT_CATALOG.balanced;
  }

  public getSeasonMeta(): SeasonMeta {
    return SEASON_CATALOG[this.currentSeason] || SEASON_CATALOG.spring;
  }

  public getTemperatureOffset(): number {
    return this.getSeasonMeta().tempOffset;
  }

  public getStaminaDrainMultiplier(): number {
    return this.getEventMeta().staminaDrainMult * this.getSeasonMeta().staminaDrainMult;
  }

  public getCropGrowthMultiplier(): number {
    return this.getEventMeta().cropGrowthMult * this.getSeasonMeta().cropGrowthMult;
  }

  public getReproductionMultiplier(): number {
    return this.getEventMeta().reproductionMult * this.getSeasonMeta().reproductionMult;
  }

  public isPredatorMigrationActive(): boolean {
    return this.getEventMeta().predatorMigrationActive;
  }

  public isSeasonalMigrationActive(): boolean {
    return this.getSeasonMeta().migrationActive || this.activeEvent === 'herd_migration';
  }

  public getSnapshot(mobManager: MobManager): EcosystemSnapshot {
    const meta = this.getEventMeta();
    const sMeta = this.getSeasonMeta();
    let herbivoreCount = 0;
    let carnivoreCount = 0;
    let omnivoreCount = 0;
    let diseasedAnimalsCount = 0;
    let packsHuntingCount = 0;
    let defendingParentsCount = 0;

    for (const m of mobManager.mobs.values()) {
      if ((m.wellId ?? null) !== null || (m.dungeonFloor ?? 0) > 0 || m.isLootSlime) continue;
      if (m.def.diet === 'herbivore') herbivoreCount++;
      else if (m.def.diet === 'carnivore') carnivoreCount++;
      else if (m.def.diet === 'omnivore') omnivoreCount++;
      if (m.isDiseased) diseasedAnimalsCount++;
      if (m.behaviorState === 'hunting' && m.packId) packsHuntingCount++;
      if (m.behaviorState === 'defending') defendingParentsCount++;
    }

    let fertSum = 0;
    let fertCount = 0;
    for (const v of this.soilFertility.values()) {
      fertSum += v;
      fertCount++;
    }
    const soilFertilityAvg = fertCount > 0 ? Math.round(fertSum / fertCount) : 100;

    return {
      activeEvent: this.activeEvent,
      eventTitle: meta.title,
      eventDescription: meta.description,
      eventIcon: meta.icon,
      remainingSec: Math.max(0, Math.round(this.eventRemainingSec)),
      staminaDrainMult: this.getStaminaDrainMultiplier(),
      cropGrowthMult: this.getCropGrowthMultiplier(),
      reproductionMult: this.getReproductionMultiplier(),
      predatorMigrationActive: meta.predatorMigrationActive,
      herbivoreCount,
      carnivoreCount,
      omnivoreCount,
      totalAnimals: herbivoreCount + carnivoreCount + omnivoreCount,
      birthsCount: this.birthsCount,
      predationKillsCount: this.predationKillsCount,
      preyKilledByPlayer: this.preyKilledByPlayer,
      wolfMigrationsCount: this.wolfMigrationsCount,
      plantsSproutedCount: this.plantsSproutedCount,
      season: this.currentSeason,
      seasonTitle: sMeta.title,
      seasonIcon: sMeta.icon,
      soilFertilityAvg,
      activeFiresCount: this.activeFires.size,
      wildfiresTriggeredCount: this.wildfiresTriggeredCount,
      diseasedAnimalsCount,
      diseaseOutbreaksCount: this.diseaseOutbreaksCount,
      extinctSpeciesCount: this.extinctRegionSpecies.size,
      seasonalMigrationActive: this.isSeasonalMigrationActive(),
      packsHuntingCount,
      defendingParentsCount,
      wellInvasionFloraCount: this.wellInvasionFloraCount,
      wellInvasionMobCount: this.wellInvasionMobCount,
    };
  }

  public serialize() {
    const soilEntries: Array<[string, number]> = [];
    for (const [k, v] of this.soilFertility.entries()) {
      if (v < 99.5) soilEntries.push([k, Math.round(v)]);
    }
    return {
      activeEvent: this.activeEvent,
      eventRemainingSec: this.eventRemainingSec,
      currentSeason: this.currentSeason,
      birthsCount: this.birthsCount,
      predationKillsCount: this.predationKillsCount,
      preyKilledByPlayer: this.preyKilledByPlayer,
      wolfMigrationsCount: this.wolfMigrationsCount,
      plantsSproutedCount: this.plantsSproutedCount,
      wildfiresTriggeredCount: this.wildfiresTriggeredCount,
      diseaseOutbreaksCount: this.diseaseOutbreaksCount,
      extinctRegionSpecies: Array.from(this.extinctRegionSpecies),
      soilFertility: soilEntries,
      cycleIndex: this.cycleIndex,
    };
  }

  public deserialize(data: any) {
    if (!data || typeof data !== 'object') return;
    if (data.activeEvent && ECOSYSTEM_EVENT_CATALOG[data.activeEvent as EcosystemEventType]) {
      this.activeEvent = data.activeEvent;
    }
    if (data.currentSeason && SEASON_CATALOG[data.currentSeason as SeasonType]) {
      this.currentSeason = data.currentSeason;
    }
    if (typeof data.eventRemainingSec === 'number') this.eventRemainingSec = data.eventRemainingSec;
    if (typeof data.birthsCount === 'number') this.birthsCount = data.birthsCount;
    if (typeof data.predationKillsCount === 'number') this.predationKillsCount = data.predationKillsCount;
    if (typeof data.preyKilledByPlayer === 'number') this.preyKilledByPlayer = data.preyKilledByPlayer;
    if (typeof data.wolfMigrationsCount === 'number') this.wolfMigrationsCount = data.wolfMigrationsCount;
    if (typeof data.plantsSproutedCount === 'number') this.plantsSproutedCount = data.plantsSproutedCount;
    if (typeof data.wildfiresTriggeredCount === 'number') this.wildfiresTriggeredCount = data.wildfiresTriggeredCount;
    if (typeof data.diseaseOutbreaksCount === 'number') this.diseaseOutbreaksCount = data.diseaseOutbreaksCount;
    if (typeof data.cycleIndex === 'number') this.cycleIndex = data.cycleIndex;
    this.extinctRegionSpecies.clear();
    if (Array.isArray(data.extinctRegionSpecies)) {
      for (const k of data.extinctRegionSpecies) {
        if (typeof k === 'string') this.extinctRegionSpecies.add(k);
      }
    }
    this.extinctSpeciesCount = this.extinctRegionSpecies.size;
    this.soilFertility.clear();
    if (Array.isArray(data.soilFertility)) {
      for (const entry of data.soilFertility) {
        if (Array.isArray(entry) && typeof entry[0] === 'string' && typeof entry[1] === 'number') {
          this.soilFertility.set(entry[0], entry[1]);
        }
      }
    }
  }
}
