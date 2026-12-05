/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * world.ts - Gerenciador Procedural do Mundo 2D/2.5D em Chunks 100x100 Multi-Z (-3..+10).
 */

import {
  WORLD_CONFIG,
  WorldSeeds,
  TileType,
  TILE_DEFINITIONS,
  createRandomWorldSeeds,
} from './data/worldConfig';
import { GameRegistry } from './data/customRegistry';
import { SettlementManager } from './settlementManager';
import {
  ALL_Z_LEVELS,
  LOCAL_Z_MIN,
  LOCAL_Z_MAX,
  Z_LAYER_INFO,
  getZLayerName,
} from '../world/data/wfcRules';
import {
  generateWfc3ChunkGrid,
  resolveChunkMacroRegion,
  ChunkMacroResolution,
} from '../world/wfc3Level';
import { runFloodFillBfs } from '../world/wfc';
import { generateLocalZChunkData, LocalZChunkData } from '../world/localZGenerator';
import { stampSettlementOntoChunk } from '../world/organicSettlement';
import {
  RoadGraph,
  RoadTier,
  buildRoadGraph,
  getRoadInfoAtTile,
} from '../world/roadNetwork';
import type { ChunkDiagnosticsInfo } from './engine';
import {
  WellDungeonManager,
  stampWellEntranceIntoChunk,
  getDungeonBiomeForFloor,
} from '../world/wellDungeon';

export interface BiomeInfo {
  id: string;
  name: string;
  icon: string;
  primaryColor: string;
  tempOffset: number;
  staminaDrainMult: number;
  mpRegenMult: number;
  speedMultiplier: number;
  hazardText: string;
}

export const BIOME_CATALOG: Record<string, BiomeInfo> = {
  porto_seguro_haven: {
    id: 'porto_seguro_haven',
    name: 'Porto Seguro (Santuário)',
    icon: '🏰',
    primaryColor: '#3b82f6',
    tempOffset: 0,
    staminaDrainMult: 0.85,
    mpRegenMult: 1.1,
    speedMultiplier: 1.05,
    hazardText: 'Zona Protegida pela Guarda Real',
  },
  forest: {
    id: 'forest',
    name: 'Floresta Temperada',
    icon: '🌲',
    primaryColor: '#22c55e',
    tempOffset: 0,
    staminaDrainMult: 1.0,
    mpRegenMult: 1.0,
    speedMultiplier: 1.0,
    hazardText: 'Lobos noturnos e aranhas nas matas',
  },
  plains: {
    id: 'plains',
    name: 'Campos Esmeralda',
    icon: '🌾',
    primaryColor: '#84cc16',
    tempOffset: 1,
    staminaDrainMult: 1.0,
    mpRegenMult: 1.0,
    speedMultiplier: 1.05,
    hazardText: 'Feras livres e goblins errantes',
  },
  desert: {
    id: 'desert',
    name: 'Deserto do Sol Partido',
    icon: '🏜️',
    primaryColor: '#eab308',
    tempOffset: 10,
    staminaDrainMult: 1.45,
    mpRegenMult: 0.65,
    speedMultiplier: 0.92,
    hazardText: 'Calor intenso drena estamina (+45%) e retarda mana (-35%)',
  },
  tundra: {
    id: 'tundra',
    name: 'Tundra Glacial',
    icon: '❄️',
    primaryColor: '#38bdf8',
    tempOffset: -12,
    staminaDrainMult: 1.1,
    mpRegenMult: 0.95,
    speedMultiplier: 0.9,
    hazardText: 'Frio extremo e risco de hipotermia',
  },
  swamp: {
    id: 'swamp',
    name: 'Pântano dos Murmúrios',
    icon: '🪷',
    primaryColor: '#65a30d',
    tempOffset: -2,
    staminaDrainMult: 1.15,
    mpRegenMult: 0.95,
    speedMultiplier: 0.84,
    hazardText: 'Lama densa reduz velocidade',
  },
  mountain: {
    id: 'mountain',
    name: 'Cordilheira Rochosa',
    icon: '⛰️',
    primaryColor: '#94a3b8',
    tempOffset: -5,
    staminaDrainMult: 1.1,
    mpRegenMult: 1.0,
    speedMultiplier: 0.94,
    hazardText: 'Desfiladeiros altos e predadores alpinos',
  },
  volcanic: {
    id: 'volcanic',
    name: 'Terras Vulcânicas',
    icon: '🌋',
    primaryColor: '#ef4444',
    tempOffset: 8,
    staminaDrainMult: 1.35,
    mpRegenMult: 0.75,
    speedMultiplier: 0.95,
    hazardText: 'Calor vulcânico drena estamina (+35%) e sentinelas arcanos',
  },
  crypt: {
    id: 'crypt',
    name: 'Subsolo & Cavernas',
    icon: '🕳️',
    primaryColor: '#6366f1',
    tempOffset: -4,
    staminaDrainMult: 1.0,
    mpRegenMult: 1.0,
    speedMultiplier: 0.96,
    hazardText: 'Escuridão total e mortos-vivos',
  },
};

export function resolveChunkBiome(
  cx: number,
  cy: number,
  seeds: WorldSeeds
): { macroBiome: string; info: BiomeInfo } {
  const macro = resolveChunkMacroRegion(
    cx,
    cy,
    seeds.seed_bioma,
    GameRegistry.wfcHierarchyConfig
  );
  if (cx === 0 && cy === 0) {
    return { macroBiome: macro.biome, info: BIOME_CATALOG.porto_seguro_haven };
  }
  const info = BIOME_CATALOG[macro.biome] || BIOME_CATALOG.forest;
  return { macroBiome: macro.biome, info };
}

export interface Tile25DColumnMeta {
  elevation: number;
  cliffDropSouth: number;
  hasCliffSouth: boolean;
  hasCliffEast: boolean;
  hasCliffWest: boolean;
}

export class WorldChunk {
  public readonly chunkX: number;
  public readonly chunkY: number;
  public layers: Map<number, Uint8Array> = new Map();
  public localZ: LocalZChunkData;
  public macroResolution: ChunkMacroResolution;
  public floodFillPassed: boolean = true;
  public layerFloodFill: Record<number, boolean> = {};

  constructor(
    chunkX: number,
    chunkY: number,
    localZ: LocalZChunkData,
    macroResolution: ChunkMacroResolution
  ) {
    this.chunkX = chunkX;
    this.chunkY = chunkY;
    this.localZ = localZ;
    this.macroResolution = macroResolution;
  }

  public getLayer(z: number): Uint8Array | undefined {
    return this.layers.get(z);
  }
}

export class WorldManager {
  public seeds: WorldSeeds;
  public visualVersion: number = 0;
  public settlementManager: SettlementManager = new SettlementManager();
  public isDepletedChecker?: (x: number, y: number) => boolean;
  public customSolidChecker?: (x: number, y: number) => boolean;

  public wellDungeon: WellDungeonManager;
  public activeWellId: string | null = null;
  public activeDungeonFloor: number = 0;

  private chunks: Map<string, WorldChunk> = new Map();
  private roadGraphCache: RoadGraph | null = null;

  constructor(seeds?: WorldSeeds) {
    this.seeds = seeds ? { ...seeds } : createRandomWorldSeeds();
    this.wellDungeon = new WellDungeonManager(this.seeds);
  }

  public setDungeonContext(wellId: string | null, floor: number) {
    this.activeWellId = wellId;
    this.activeDungeonFloor = wellId && floor > 0 ? Math.floor(floor) : 0;
  }

  public getRoadGraph(): RoadGraph {
    if (!this.roadGraphCache) {
      this.roadGraphCache = buildRoadGraph(
        this.settlementManager.settlements.values(),
        GameRegistry.roadGraphOverrides
      );
    }
    return this.roadGraphCache;
  }

  public rebuildRoadGraph(): RoadGraph {
    this.roadGraphCache = buildRoadGraph(
      this.settlementManager.settlements.values(),
      GameRegistry.roadGraphOverrides
    );
    this.visualVersion++;
    return this.roadGraphCache;
  }

  public isOnRoad(wx: number, wy: number): { onRoad: boolean; tier: RoadTier | null } {
    return getRoadInfoAtTile(wx, wy, this.getRoadGraph());
  }

  public hasChunk(cx: number, cy: number): boolean {
    return this.chunks.has(`${cx},${cy}`);
  }

  public getChunk(cx: number, cy: number): WorldChunk {
    const key = `${cx},${cy}`;
    const existing = this.chunks.get(key);
    if (existing) return existing;
    return this.generateChunk(cx, cy);
  }

  private generateChunk(cx: number, cy: number): WorldChunk {
    const size = WORLD_CONFIG.chunkSize;
    const total = size * size;
    const wfc3 = generateWfc3ChunkGrid(
      cx,
      cy,
      this.seeds.seed_bioma,
      GameRegistry.wfcHierarchyConfig,
      GameRegistry.wfcRulesets
    );
    const layer0 = new Uint8Array(wfc3.grid);

    const surfaceSettlements = this.settlementManager.getSettlementsInChunk(cx, cy, 0);
    const undergroundSettlements = this.settlementManager.getSettlementsInChunk(cx, cy, -1);

    const localZ = generateLocalZChunkData(
      cx,
      cy,
      this.seeds.seed_montanha,
      this.seeds.seed_estruturas,
      surfaceSettlements.length > 0
    );

    const chunk = new WorldChunk(cx, cy, localZ, wfc3.macro);

    // 1. Subsolo Z = -1 (Mini-dungeons & Redutos subterrâneos)
    const layerMinus1 = new Uint8Array(localZ.dungeonGrid);
    for (const s of undergroundSettlements) {
      stampSettlementOntoChunk(layerMinus1, new Uint8Array(total), s, size);
    }
    chunk.layers.set(-1, layerMinus1);

    // Subsolo profundo Z = -2 e -3
    for (const z of [-2, -3]) {
      const sub = new Uint8Array(total);
      sub.fill(TileType.CAVE_WALL);
      for (let ly = 36; ly <= 64; ly++) {
        for (let lx = 36; lx <= 64; lx++) {
          if (Math.hypot(lx - 50, ly - 50) <= 14) {
            sub[ly * size + lx] = (lx + ly) % 19 === 0 ? TileType.ORE_GOLD : TileType.CAVE_FLOOR;
          }
        }
      }
      sub[50 * size + 50] = z === -3 ? TileType.STAIRS_UP : TileType.STAIRS_UP;
      sub[52 * size + 50] = TileType.CAVE_CRYSTAL;
      chunk.layers.set(z, sub);
    }

    // 2. Superfície Z = 0: Carimbar estradas inter-cidades, montanhas locais e assentamentos
    const roadGraph = this.getRoadGraph();
    for (let ly = 0; ly < size; ly++) {
      const wy = cy * size + ly;
      for (let lx = 0; lx < size; lx++) {
        const wx = cx * size + lx;
        const rInfo = getRoadInfoAtTile(wx, wy, roadGraph);
        if (rInfo.onRoad) {
          layer0[ly * size + lx] = rInfo.tier === 'primary' ? TileType.COBBLESTONE : TileType.DIRT_PATH;
          localZ.elevationMap[ly * size + lx] = 0;
        }
      }
    }

    for (const s of surfaceSettlements) {
      stampSettlementOntoChunk(layer0, localZ.elevationMap, s, size);
    }

    // Conectar escadas entre Z=0 e Z=-1
    for (const st of localZ.stairDownCoords) {
      const idx = st.y * size + st.x;
      if (!surfaceSettlements.length || Math.hypot(st.x - 50, st.y - 50) > 22) {
        layer0[idx] = TileType.STAIRS_DOWN;
        layerMinus1[idx] = TileType.STAIRS_UP;
        localZ.elevationMap[idx] = 0;
      }
    }

    // Garantir zona segura central limpa ao redor de Porto Seguro (0,0)
    if (cx === 0 && cy === 0) {
      for (let ly = 45; ly <= 55; ly++) {
        for (let lx = 45; lx <= 55; lx++) {
          localZ.elevationMap[ly * size + lx] = 0;
          if (
            layer0[ly * size + lx] === TileType.TREE_OAK ||
            layer0[ly * size + lx] === TileType.TREE_PINE ||
            layer0[ly * size + lx] === TileType.MOUNTAIN_ROCK ||
            layer0[ly * size + lx] === TileType.WATER
          ) {
            layer0[ly * size + lx] = TileType.GRASS;
          }
        }
      }
      layer0[52 * size + 50] = TileType.COBBLESTONE; // Ponto de spawn do jogador
      layer0[50 * size + 54] = TileType.STAIRS_DOWN; // Acesso rápido à cripta em Porto Seguro
      layerMinus1[50 * size + 54] = TileType.STAIRS_UP;
      for (let d = -2; d <= 2; d++) {
        if (d !== 0) layerMinus1[(50 + d) * size + 54] = TileType.CAVE_FLOOR;
      }
    }

    // A.1: Carimbar abertura física de O Poço (~1 a cada 9 chunks, em grade macro 3x3)
    const stampedWell = stampWellEntranceIntoChunk(cx, cy, layer0, localZ.elevationMap, size, this.seeds);
    if (stampedWell) {
      this.wellDungeon.discoveredWells.set(stampedWell.id, stampedWell);
    }

    // 3. Camadas elevadas Z >= 1 (platôs de montanha locais)
    for (let z = 1; z <= LOCAL_Z_MAX; z++) {
      const elevGrid = new Uint8Array(total);
      elevGrid.fill(TileType.GRASS);
      let hasAnyElev = false;

      for (let i = 0; i < total; i++) {
        const h = localZ.elevationMap[i];
        if (h >= z) {
          hasAnyElev = true;
          const isArctic = z >= 3 || wfc3.macro.biome === 'tundra';
          elevGrid[i] = isArctic ? TileType.SNOW_GROUND : TileType.MOUNTAIN_PEAK;
          if (z === 1 && localZ.elevationMap[i] >= 1) {
            // Borda de rocha sólida na camada imediatamente inferior
            if (layer0[i] !== TileType.RAMP_UP && layer0[i] !== TileType.STAIRS_UP) {
              layer0[i] = TileType.MOUNTAIN_ROCK;
            }
          }
        }
      }

      if (hasAnyElev) {
        chunk.layers.set(z, elevGrid);
      }
    }

    // Rampas ligando elevações
    for (const ramp of localZ.rampCoords) {
      const idx = ramp.y * size + ramp.x;
      const fromLayer = ramp.fromZ === 0 ? layer0 : chunk.layers.get(ramp.fromZ);
      const toLayer = chunk.layers.get(ramp.toZ);
      if (fromLayer) fromLayer[idx] = TileType.RAMP_UP;
      if (toLayer) toLayer[idx] = TileType.RAMP_DOWN;
    }

    chunk.layers.set(0, layer0);

    // Aplicar overrides do Editor F1
    const ov = GameRegistry.chunkOverrides[`${cx},${cy}`];
    if (ov) {
      for (const [coordKey, tileVal] of Object.entries(ov)) {
        const [lxStr, lyStr] = coordKey.split(',');
        const lx = parseInt(lxStr, 10);
        const ly = parseInt(lyStr, 10);
        if (!Number.isNaN(lx) && !Number.isNaN(ly) && lx >= 0 && lx < size && ly >= 0 && ly < size) {
          layer0[ly * size + lx] = tileVal;
        }
      }
    }

    // Flood-fill BFS na superfície para diagnósticos F3
    const ff0 = runFloodFillBfs(layer0, size, 50, 52);
    chunk.floodFillPassed = ff0.passed;
    chunk.layerFloodFill[0] = ff0.passed;
    for (const z of ALL_Z_LEVELS) {
      if (z === 0) continue;
      const lay = chunk.layers.get(z);
      chunk.layerFloodFill[z] = lay ? runFloodFillBfs(lay, size, 50, 50).passed : true;
    }

    const chunkCacheKey = `${cx},${cy}`;
    this.chunks.set(chunkCacheKey, chunk);
    return chunk;
  }

  private worldToChunkLocal(wx: number, wy: number) {
    const cs = WORLD_CONFIG.chunkSize;
    const cx = Math.floor(wx / cs);
    const cy = Math.floor(wy / cs);
    const lx = ((wx % cs) + cs) % cs;
    const ly = ((wy % cs) + cs) % cs;
    return { cx, cy, lx, ly, idx: ly * cs + lx };
  }

  public getTile(wx: number, wy: number, z: number = 0): TileType {
    if (this.activeDungeonFloor > 0 && this.activeWellId) {
      return this.wellDungeon.getTile(this.activeWellId, this.activeDungeonFloor, wx, wy);
    }
    const { cx, cy, idx } = this.worldToChunkLocal(Math.round(wx), Math.round(wy));
    const chunk = this.getChunk(cx, cy);
    const clampedZ = Math.max(LOCAL_Z_MIN, Math.min(LOCAL_Z_MAX, Math.round(z)));
    const layer = chunk.layers.get(clampedZ);
    let tile = layer ? (layer[idx] as TileType) : (Z_LAYER_INFO[clampedZ]?.defaultFloor ?? TileType.GRASS);
    // Se escada de acesso ao Poço já foi construída na borda sul do Poço no Overworld
    if (clampedZ === 0 && tile === TileType.WELL_RIM) {
      const well = this.wellDungeon.getWellById(`well_${cx}_${cy}`);
      if (well && Math.round(wx) === well.centerX && Math.round(wy) === well.centerY + 1) {
        if (this.wellDungeon.hasDescentStairs(well.id, 0)) {
          tile = TileType.DUNGEON_STAIRS_DOWN;
        }
      }
    }
    return tile;
  }

  public setTile(wx: number, wy: number, tile: TileType, invalidate: boolean = false, z: number = 0) {
    if (this.activeDungeonFloor > 0 && this.activeWellId) {
      if (invalidate) this.visualVersion++;
      return;
    }
    const rx = Math.round(wx);
    const ry = Math.round(wy);
    const { cx, cy, idx } = this.worldToChunkLocal(rx, ry);
    const chunk = this.getChunk(cx, cy);
    const clampedZ = Math.max(LOCAL_Z_MIN, Math.min(LOCAL_Z_MAX, Math.round(z)));
    let layer = chunk.layers.get(clampedZ);
    if (!layer) {
      layer = new Uint8Array(WORLD_CONFIG.chunkSize * WORLD_CONFIG.chunkSize);
      layer.fill(Z_LAYER_INFO[clampedZ]?.defaultFloor ?? TileType.GRASS);
      chunk.layers.set(clampedZ, layer);
    }
    layer[idx] = tile;
    if (invalidate) this.visualVersion++;
  }

  public getTileElevation(wx: number, wy: number): number {
    if (this.activeDungeonFloor > 0 && this.activeWellId) {
      return 0;
    }
    const { cx, cy, idx } = this.worldToChunkLocal(Math.round(wx), Math.round(wy));
    const chunk = this.getChunk(cx, cy);
    return chunk.localZ.elevationMap[idx] || 0;
  }

  public getVisibleTileAt(
    wx: number,
    wy: number,
    viewerZ: number
  ): { tile: TileType; tileZ: number; elevation: number; isLowerTerrain: boolean } {
    if (this.activeDungeonFloor > 0 && this.activeWellId) {
      const tile = this.wellDungeon.getTile(this.activeWellId, this.activeDungeonFloor, wx, wy);
      return {
        tile,
        tileZ: 0,
        elevation: tile === TileType.DUNGEON_VOID ? -8 : 0,
        isLowerTerrain: false,
      };
    }
    const elev = this.getTileElevation(wx, wy);
    if (viewerZ <= 0) {
      return {
        tile: this.getTile(wx, wy, viewerZ),
        tileZ: viewerZ,
        elevation: elev,
        isLowerTerrain: false,
      };
    }
    const visZ = Math.min(viewerZ, elev);
    return {
      tile: this.getTile(wx, wy, visZ),
      tileZ: visZ,
      elevation: elev,
      isLowerTerrain: visZ < viewerZ,
    };
  }

  public getTile25DColumnMeta(wx: number, wy: number): Tile25DColumnMeta {
    if (this.activeDungeonFloor > 0 && this.activeWellId) {
      return {
        elevation: 0,
        cliffDropSouth: 0,
        hasCliffSouth: false,
        hasCliffEast: false,
        hasCliffWest: false,
      };
    }
    const elev = this.getTileElevation(wx, wy);
    if (elev <= 0) {
      return {
        elevation: 0,
        cliffDropSouth: 0,
        hasCliffSouth: false,
        hasCliffEast: false,
        hasCliffWest: false,
      };
    }
    const southElev = this.getTileElevation(wx, wy + 1);
    const eastElev = this.getTileElevation(wx + 1, wy);
    const westElev = this.getTileElevation(wx - 1, wy);
    const dropS = Math.max(0, elev - southElev);
    return {
      elevation: elev,
      cliffDropSouth: dropS,
      hasCliffSouth: dropS > 0,
      hasCliffEast: elev > eastElev,
      hasCliffWest: elev > westElev,
    };
  }

  public isSolid(wx: number, wy: number, z: number = 0): boolean {
    const rx = Math.round(wx);
    const ry = Math.round(wy);
    if (this.activeDungeonFloor > 0 && this.activeWellId) {
      return !this.wellDungeon.isWalkable(this.activeWellId, this.activeDungeonFloor, rx, ry);
    }
    if (this.customSolidChecker && this.customSolidChecker(rx, ry)) {
      return true;
    }
    if (z === 0 && this.isDepletedChecker && this.isDepletedChecker(rx, ry)) {
      return false;
    }
    const tile = this.getTile(rx, ry, z);
    if (tile === TileType.WELL_CHASM) {
      return true; // Impede queda acidental no abismo do Poço; descida exige escadas ou teleporte
    }
    const def = TILE_DEFINITIONS[tile];
    return !!def?.isSolid;
  }

  public isSafeZone(wx: number, wy: number): boolean {
    if (this.activeDungeonFloor > 0 && this.activeWellId) return false;
    const distStart = Math.hypot(wx - 50, wy - 50);
    if (distStart <= WORLD_CONFIG.initialSafeZoneRadius) return true;
    const s = this.settlementManager.getSettlementAtTile(Math.round(wx), Math.round(wy), 0);
    return !!s;
  }

  public getRegionName(wx: number, wy: number, z: number = 0): string {
    if (this.activeDungeonFloor > 0 && this.activeWellId) {
      const db = getDungeonBiomeForFloor(this.activeDungeonFloor);
      return `O Poço — Andar ${this.activeDungeonFloor}/100 (${db.name})`;
    }
    const s = this.settlementManager.getSettlementAtTile(Math.round(wx), Math.round(wy), z);
    if (s) return s.name;
    const { cx, cy } = this.worldToChunkLocal(Math.round(wx), Math.round(wy));
    const chunk = this.getChunk(cx, cy);
    if (z < 0) return `Cavernas Profundas (${getZLayerName(z)})`;
    if (chunk.macroResolution.uniqueRegionTitle) return chunk.macroResolution.uniqueRegionTitle;
    if (chunk.macroResolution.surpriseTitle) return chunk.macroResolution.surpriseTitle;
    return this.getBiomeInfo(wx, wy, z).name;
  }

  public getBiomeInfo(wx: number, wy: number, z: number = 0): BiomeInfo {
    if (this.activeDungeonFloor > 0 && this.activeWellId) {
      const db = getDungeonBiomeForFloor(this.activeDungeonFloor);
      return {
        id: db.id,
        name: db.name,
        icon: '🕳️',
        primaryColor: db.floorColor,
        tempOffset: 0,
        staminaDrainMult: 1.0,
        mpRegenMult: 1.0,
        speedMultiplier: 1.0,
        hazardText: db.hazardText,
      };
    }
    if (z < 0) return BIOME_CATALOG.crypt;
    if (this.isSafeZone(wx, wy) && Math.hypot(wx - 50, wy - 50) <= 32) {
      return BIOME_CATALOG.porto_seguro_haven;
    }
    const { cx, cy } = this.worldToChunkLocal(Math.round(wx), Math.round(wy));
    return resolveChunkBiome(cx, cy, this.seeds).info;
  }

  public getLightsNear(
    px: number,
    py: number,
    radius: number,
    z: number
  ): Array<{ x: number; y: number; radius: number; color: string }> {
    const out: Array<{ x: number; y: number; radius: number; color: string }> = [];
    const minX = Math.floor(px - radius);
    const maxX = Math.ceil(px + radius);
    const minY = Math.floor(py - radius);
    const maxY = Math.ceil(py + radius);

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const tile = this.getTile(x, y, z);
        if (tile === TileType.STREET_LAMP) {
          out.push({ x, y, radius: 105, color: '#fbbf24' });
        } else if (tile === TileType.CAVE_CRYSTAL) {
          out.push({ x, y, radius: 85, color: '#06b6d4' });
        } else if (tile === TileType.MOONFLOWER) {
          out.push({ x, y, radius: 55, color: '#38bdf8' });
        } else if (tile === TileType.DUNGEON_TELEPORT) {
          out.push({ x, y, radius: 85, color: '#22d3ee' });
        } else if (tile === TileType.DUNGEON_STAIRS_DOWN) {
          out.push({ x, y, radius: 75, color: '#a855f7' });
        } else if (tile === TileType.BRIDGE_ANCHOR) {
          out.push({ x, y, radius: 55, color: '#f59e0b' });
        } else if (tile === TileType.AIR_POCKET) {
          out.push({ x, y, radius: 92, color: '#38bdf8' });
        } else if (tile === TileType.OXYGEN_MUSHROOM) {
          out.push({ x, y, radius: 64, color: '#2dd4bf' });
        }
      }
    }
    return out;
  }

  public updateSeeds(seeds: WorldSeeds) {
    this.seeds = { ...seeds };
    this.wellDungeon.updateSeeds(this.seeds);
    this.invalidateChunks();
  }

  public invalidateChunks() {
    this.chunks.clear();
    this.roadGraphCache = null;
    this.visualVersion++;
  }

  public getChunkDiagnostics(wx: number, wy: number, z: number): ChunkDiagnosticsInfo {
    const { cx, cy } = this.worldToChunkLocal(Math.round(wx), Math.round(wy));
    const chunk = this.getChunk(cx, cy);
    const layer = chunk.layers.get(z) || chunk.layers.get(0)!;
    let solidTiles = 0;
    for (let i = 0; i < layer.length; i++) {
      if (TILE_DEFINITIONS[layer[i] as TileType]?.isSolid) solidTiles++;
    }
    const totalTiles = layer.length;
    const walkableTiles = totalTiles - solidTiles;
    const chunkSeed = ((cx * 73856093) ^ (cy * 19349663) ^ this.seeds.seed_bioma) >>> 0;

    return {
      chunkX: cx,
      chunkY: cy,
      z,
      zName: getZLayerName(z),
      biomeId: this.getBiomeInfo(wx, wy, z).id,
      chunkSeed,
      layerSeed: (chunkSeed ^ (z * 2654435761)) >>> 0,
      seedMontanha: this.seeds.seed_montanha,
      seedRio: this.seeds.seed_rio,
      seedFloresta: this.seeds.seed_floresta,
      seedBioma: this.seeds.seed_bioma,
      solidTiles,
      walkableTiles,
      totalTiles,
      walkablePercentage: Math.round((walkableTiles / Math.max(1, totalTiles)) * 100),
      floodFillPassed: chunk.floodFillPassed,
      layerFloodFill: { ...chunk.layerFloodFill },
      wfcCollapsed: true,
      cachedChunksCount: this.chunks.size,
      estimatedMemoryKb: Math.round(this.chunks.size * 42),
      macroRegionId: chunk.macroResolution.macroRegionId,
      isUniqueRegion: chunk.macroResolution.isUniqueRegion,
      uniqueRegionTitle: chunk.macroResolution.uniqueRegionTitle,
      isSurpriseChunk: chunk.macroResolution.isSurpriseChunk,
      surpriseTitle: chunk.macroResolution.surpriseTitle,
      blendWidthTiles: GameRegistry.wfcHierarchyConfig.level2.blendWidthTiles,
      variationCount: 5,
      tileElevation: this.getTileElevation(wx, wy),
      hasLocalMountain: chunk.localZ.hasLocalMountain,
      mountainPeakHeight: chunk.localZ.mountainPeakHeight,
      hasLocalDungeon: chunk.localZ.hasLocalDungeon,
      dungeonRoomCount: chunk.localZ.dungeonRoomCount,
    };
  }
}
