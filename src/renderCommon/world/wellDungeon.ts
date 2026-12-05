/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * wellDungeon.ts - Patch 3.0 (Etapa A): O Poço — Geração Cônica WFC & Navegação de Ilhas Flutuantes.
 * - A.1: Entidade Poço no Overworld (~1 a cada 9 chunks, em grade macro 3x3).
 * - A.2: 100 andares cônicos (Andar 1 = 6 ilhas pequenas; Andar 100 = raio gigante com 14 ilhas grandes) via WFC próprio.
 * - A.3: 10 blocos de 10 andares (biomas distintos 1-10..91-100 com variação visual por andar).
 * - A.4: Metadados das ilhas do andar inferior (floor + 1) para projeção nebulosa no abismo.
 * - A.5: Âncoras nas bordas, pontes restritas entre âncoras, Grappling Hook, regra do Bedrock e descida inicial por escada/teleporte.
 */

import { TileType, TILE_DEFINITIONS, WORLD_CONFIG, WorldSeeds } from '../game/data/worldConfig';
import { TIBIA_MOBS_BY_WELL_BLOCK } from '../game/data/tibiaData';

export const MAX_WELL_FLOORS = 100;
export const WELL_SHORTCUT_INTERVAL = 5;
export const MAX_GRAPPLE_DISTANCE = 10;
export const PASSIVE_RARE_ITEM_ID = 'abyssal_aether_crystal';
export const MAX_PASSIVE_WELL_RARE_STOCK = 5;
export const PASSIVE_WELL_RARE_INTERVAL_SEC = 180;

export type DungeonLightingMode = 'always_day' | 'always_night' | 'twilight' | 'cycle';

export interface DungeonLightingState {
  mode: DungeonLightingMode;
  isNight: boolean;
  periodId: 'morning' | 'afternoon' | 'evening' | 'dawn';
  label: string;
  overlayR: number;
  overlayG: number;
  overlayB: number;
  overlayAlpha: number;
  sunIntensityMult: number;
  hemiIntensityMult: number;
  fogDensity: number;
}

export interface WellEntrance {
  id: string;
  name: string;
  chunkX: number;
  chunkY: number;
  centerX: number;
  centerY: number;
  rimRadius: number;
  chasmRadius: number;
  spawnExitX: number;
  spawnExitY: number;
}

export interface DungeonBiomeDef {
  blockIndex: number; // 0..9 (floors 1-10 .. 91-100)
  id: string;
  name: string;
  floorTile: TileType;
  altFloorTile: TileType;
  rockTile: TileType;
  oreTile: TileType;
  floraTile: TileType;
  floorColor: string;
  abyssFogHex: string;
  skyHex: string;
  rockTint: string;
  hazardText: string;
  lightingMode: DungeonLightingMode;
}

export const DUNGEON_BIOMES: DungeonBiomeDef[] = [
  {
    blockIndex: 0,
    id: 'poco_verde',
    name: 'Claustro Verdejante',
    floorTile: TileType.GRASS_MOSSY,
    altFloorTile: TileType.GRASS_LUSH,
    rockTile: TileType.MOUNTAIN_ROCK,
    oreTile: TileType.ORE_COPPER,
    floraTile: TileType.FERN,
    floorColor: '#2e6e3e',
    abyssFogHex: '#0b1e1b',
    skyHex: '#0e2420',
    rockTint: '#334155',
    hazardText: 'Andares 1–10: Musgo ancestral e luz filtrada do Poço.',
    lightingMode: 'cycle',
  },
  {
    blockIndex: 1,
    id: 'poco_deserto',
    name: 'Abismo das Dunas',
    floorTile: TileType.SAND_DUNES,
    altFloorTile: TileType.SAND,
    rockTile: TileType.MOUNTAIN_ROCK,
    oreTile: TileType.ORE_GOLD,
    floraTile: TileType.CACTUS,
    floorColor: '#c7a45a',
    abyssFogHex: '#332510',
    skyHex: '#4a3517',
    rockTint: '#785a32',
    hazardText: 'Andares 11–20: Areia escaldante sempre clara sobre o vácuo dourado.',
    lightingMode: 'always_day',
  },
  {
    blockIndex: 2,
    id: 'poco_pantano',
    name: 'Fosso Pantanoso',
    floorTile: TileType.SWAMP_MUD,
    altFloorTile: TileType.GRASS_MOSSY,
    rockTile: TileType.CAVE_WALL,
    oreTile: TileType.ORE_IRON,
    floraTile: TileType.TOXIC_HERB,
    floorColor: '#3f4f26',
    abyssFogHex: '#101b12',
    skyHex: '#142417',
    rockTint: '#365314',
    hazardText: 'Andares 21–30: Vapores tóxicos em penumbra constante.',
    lightingMode: 'twilight',
  },
  {
    blockIndex: 3,
    id: 'poco_tundra',
    name: 'Fenda Glacial',
    floorTile: TileType.SNOW_GROUND,
    altFloorTile: TileType.SNOW_DRIFT,
    rockTile: TileType.ICE_CRYSTAL,
    oreTile: TileType.ICE_CRYSTAL,
    floraTile: TileType.MOONFLOWER,
    floorColor: '#9fb3c8',
    abyssFogHex: '#081220',
    skyHex: '#0b192c',
    rockTint: '#38bdf8',
    hazardText: 'Andares 31–40: Ventos cortantes em escuridão glacial permanente.',
    lightingMode: 'always_night',
  },
  {
    blockIndex: 4,
    id: 'poco_cripta',
    name: 'Ossuário Sombrio',
    floorTile: TileType.CAVE_FLOOR,
    altFloorTile: TileType.COBBLESTONE,
    rockTile: TileType.CAVE_WALL,
    oreTile: TileType.CAVE_CRYSTAL,
    floraTile: TileType.WILD_MUSHROOM,
    floorColor: '#334155',
    abyssFogHex: '#070914',
    skyHex: '#0b0e1f',
    rockTint: '#1e293b',
    hazardText: 'Andares 41–50: Ruínas antigas imersas em noite eterna.',
    lightingMode: 'always_night',
  },
  {
    blockIndex: 5,
    id: 'poco_vulcao',
    name: 'Forja de Basalto',
    floorTile: TileType.MOUNTAIN_PEAK,
    altFloorTile: TileType.DRY_LEAVES,
    rockTile: TileType.MOUNTAIN_ROCK,
    oreTile: TileType.ORE_GOLD,
    floraTile: TileType.THORN_SNAPPER,
    floorColor: '#452822',
    abyssFogHex: '#2e100a',
    skyHex: '#3f150c',
    rockTint: '#451a03',
    hazardText: 'Andares 51–60: Magma incandescente ilumina sempre o basalto.',
    lightingMode: 'always_day',
  },
  {
    blockIndex: 6,
    id: 'poco_cristal',
    name: 'Gruta Prismática',
    floorTile: TileType.CAVE_FLOOR,
    altFloorTile: TileType.SNOW_DRIFT,
    rockTile: TileType.CAVE_CRYSTAL,
    oreTile: TileType.CAVE_CRYSTAL,
    floraTile: TileType.MOONFLOWER,
    floorColor: '#1e3a5f',
    abyssFogHex: '#081b2e',
    skyHex: '#0c2742',
    rockTint: '#06b6d4',
    hazardText: 'Andares 61–70: Ressonância cristalina em penumbra azulada.',
    lightingMode: 'twilight',
  },
  {
    blockIndex: 7,
    id: 'poco_ruinas',
    name: 'Cidadela Partida',
    floorTile: TileType.COBBLESTONE,
    altFloorTile: TileType.WOOD_FLOOR,
    rockTile: TileType.STONE_WALL,
    oreTile: TileType.ORE_GOLD,
    floraTile: TileType.FLOWER_BLUE,
    floorColor: '#6b7280',
    abyssFogHex: '#181426',
    skyHex: '#211c36',
    rockTint: '#475569',
    hazardText: 'Andares 71–80: Fragmentos suspensos com ciclo dia/noite atenuado.',
    lightingMode: 'cycle',
  },
  {
    blockIndex: 8,
    id: 'poco_rubi',
    name: 'Abismo Carmesim',
    floorTile: TileType.CAVE_FLOOR,
    altFloorTile: TileType.MOUNTAIN_PEAK,
    rockTile: TileType.CAVE_WALL,
    oreTile: TileType.ORE_IRON,
    floraTile: TileType.THORN_SNAPPER,
    floorColor: '#3b1523',
    abyssFogHex: '#18050d',
    skyHex: '#220713',
    rockTint: '#881337',
    hazardText: 'Andares 81–90: Escuridão carmesim e gravidade densa.',
    lightingMode: 'always_night',
  },
  {
    blockIndex: 9,
    id: 'poco_coracao',
    name: 'Coração do Poço',
    floorTile: TileType.DUNGEON_BEDROCK,
    altFloorTile: TileType.CAVE_FLOOR,
    rockTile: TileType.CAVE_CRYSTAL,
    oreTile: TileType.ORE_GOLD,
    floraTile: TileType.MOONFLOWER,
    floorColor: '#1e1b4b',
    abyssFogHex: '#04020f',
    skyHex: '#070419',
    rockTint: '#6366f1',
    hazardText: 'Andares 91–100: O núcleo colossal abissal — escuridão absoluta.',
    lightingMode: 'always_night',
  },
];

export interface DungeonIsland {
  id: number;
  cx: number;
  cy: number;
  radius: number;
  bedrockX: number;
  bedrockY: number;
  isEntry: boolean;
  isExit: boolean;
  tileCoords: string[];
}

export interface AnchorPoint {
  x: number;
  y: number;
  islandId: number;
}

export interface BridgeSpan {
  id: string;
  islandA: number;
  islandB: number;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  voidTiles: Array<{ x: number; y: number }>;
}

export interface LowerFloorGhostIsland {
  cx: number;
  cy: number;
  radius: number;
  color: string;
}

export interface DungeonArenaBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  cx: number;
  cy: number;
}

export interface VerticalChamberInfo {
  index: number;
  name: string;
  minY: number;
  maxY: number;
  shaftX: number;
}

export interface BossGateInfo {
  x: number;
  minY: number;
  maxY: number;
  tiles: Array<{ x: number; y: number }>;
  blocksExit: boolean;
}

export interface ExtractionVaultInfo {
  id: string;
  tier: number;
  col: number;
  minX: number;
  maxX: number;
  floorY: number;
  accessType: 'rope' | 'bridge';
  lootX: number;
  lootY: number;
}

export interface DungeonFloorLayout {
  wellId: string;
  floor: number;
  biome: DungeonBiomeDef;
  floorTintShift: number;
  arenaRadius: number;
  cavernHalfW: number;
  cavernDepth: number;
  verticalChambers: VerticalChamberInfo[];
  pitHoles: Array<{ x: number; y: number; tier: number }>;
  islands: DungeonIsland[];
  anchors: AnchorPoint[];
  bridgeSpans: BridgeSpan[];
  tiles: Map<string, TileType>;
  tileIslandMap: Map<string, number>;
  entryX: number;
  entryY: number;
  exitPadX: number;
  exitPadY: number;
  // Etapa D.2: Salas de Arena de Boss nos andares 10, 20, ..., 100
  isBossArena: boolean;
  arenaBounds: DungeonArenaBounds | null;
  arenaGateTiles: Array<{ x: number; y: number }>;
  bossGate: BossGateInfo | null;
  extractionVaults: ExtractionVaultInfo[];
  pathwaysValidated: boolean;
  bossSpawnX?: number;
  bossSpawnY?: number;
}

export interface ProductionBase {
  id: string;
  wellId: string;
  floor: number;
  tileX: number;
  tileY: number;
  name: string;
  createdAtSec: number;
}

export interface ActiveCheckpoint {
  wellId: string;
  floor: number;
  tileX: number;
  tileY: number;
  name: string;
}

export interface WellDungeonSaveData {
  discoveredWellIds: string[];
  builtBridgeSpanKeys: string[]; // `${wellId}|${floor}|${spanId}`
  builtDescentKeys: string[];    // `${wellId}|${floor}` (floor 0 = Overworld rim stairs)
  unlockedTeleportKeys: string[];
  brokenTilesKeys: string[];     // `${wellId}|${floor}|${x},${y}`
  clearedArenaKeys?: string[];   // `${wellId}|${floor}` (Andares 10..100 derrotados)
  pacifiedWellIds?: string[];    // Poços com Andar 100 concluído
  activeCheckpoint?: ActiveCheckpoint | null;
  productionBases?: ProductionBase[];
  maxReachedFloorByWell?: Record<string, number>;
  passiveRareStockByWell?: Record<string, number>;
  passiveRareProgressByWell?: Record<string, number>;
  pacifiedExtensionCityByWell?: Record<string, string>;
  placedRopeKeys?: string[];     // `${wellId}|${floor}|${x},${y}`
  openedLootboxKeys?: string[];  // `${wellId}|${floor}|${x},${y}`
  placedOneWayBridgeKeys?: string[]; // `${wellId}|${floor}|${x},${y}`
  editorTileOverrides?: Record<string, TileType>; // `${wellId}|${floor}|${x},${y}`
}

function hash2D(a: number, b: number, c: number): number {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function bresenhamLine(x0: number, y0: number, x1: number, y1: number): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [];
  let cx = x0;
  let cy = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  const maxSteps = Math.max(16, (dx + dy + 4) * 2);
  let steps = 0;
  while (steps < maxSteps) {
    steps++;
    pts.push({ x: cx, y: cy });
    if (cx === x1 && cy === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      cx += sx;
    }
    if (e2 < dx) {
      err += dx;
      cy += sy;
    }
  }
  return pts;
}

export function getDungeonBiomeForFloor(floor: number): DungeonBiomeDef {
  const clamped = Math.max(1, Math.min(MAX_WELL_FLOORS, Math.floor(floor)));
  const blockIdx = Math.min(9, Math.floor((clamped - 1) / 10));
  return DUNGEON_BIOMES[blockIdx];
}

/**
 * Retorna a lista balanceada de mobs clássicos do Tibia para um andar específico do Poço
 * (ex.: ratos, cave rats e morcegos nos andares iniciais; dragões no meio; warlocks e demônios no fundo).
 */
export function getWellFloorTibiaMobPool(floor: number): string[] {
  const clamped = Math.max(1, Math.min(MAX_WELL_FLOORS, Math.floor(floor)));
  const blockIdx = Math.min(9, Math.floor((clamped - 1) / 10));
  const basePool = Array.from(TIBIA_MOBS_BY_WELL_BLOCK[blockIdx] || ['tibia_rat', 'cave_rat']);
  // Andares iniciais combinam morcegos (cave_bat) e ratos clássicos
  if (blockIdx === 0 && !basePool.includes('cave_bat')) {
    basePool.push('cave_bat');
  }
  return basePool;
}

export function pickTibiaMobForWellFloor(floor: number, seedIndex: number = 0): string {
  const pool = getWellFloorTibiaMobPool(floor);
  if (pool.length === 0) return 'tibia_rat';
  const idx = Math.abs(Math.floor(seedIndex)) % pool.length;
  return pool[idx];
}

/**
 * D.5: Ciclo Dia/Noite varia conforme o bioma dentro de O Poço
 * (ex: 11-20 Deserto sempre claro; 31-50 Tundra/Cripta e 81-100 sempre escuro).
 */
export function getDungeonLightingState(floor: number, worldTimeSec: number): DungeonLightingState {
  const biome = getDungeonBiomeForFloor(floor);
  const mode = biome.lightingMode;
  if (mode === 'always_day') {
    return {
      mode,
      isNight: false,
      periodId: 'afternoon',
      label: '☀️ Sempre Claro',
      overlayR: 255,
      overlayG: 230,
      overlayB: 170,
      overlayAlpha: 0.0,
      sunIntensityMult: 1.05,
      hemiIntensityMult: 1.05,
      fogDensity: 0.011,
    };
  }
  if (mode === 'always_night') {
    return {
      mode,
      isNight: true,
      periodId: 'evening',
      label: '🌑 Sempre Escuro',
      overlayR: 4,
      overlayG: 8,
      overlayB: 22,
      overlayAlpha: 0.72,
      sunIntensityMult: 0.36,
      hemiIntensityMult: 0.42,
      fogDensity: 0.0195,
    };
  }
  if (mode === 'twilight') {
    return {
      mode,
      isNight: false,
      periodId: 'morning',
      label: '🌆 Penumbra',
      overlayR: 12,
      overlayG: 20,
      overlayB: 36,
      overlayAlpha: 0.32,
      sunIntensityMult: 0.72,
      hemiIntensityMult: 0.76,
      fogDensity: 0.0155,
    };
  }

  // mode === 'cycle'
  const cycleSec = WORLD_CONFIG.cycleDurationSec;
  const curTime = ((worldTimeSec % cycleSec) + cycleSec) % cycleSec;
  const isNight = curTime >= 480;
  const periodId: 'morning' | 'afternoon' | 'evening' | 'dawn' =
    curTime < 240 ? 'morning' : curTime < 480 ? 'afternoon' : curTime < 720 ? 'evening' : 'dawn';
  return {
    mode,
    isNight,
    periodId,
    label: isNight ? '🌙 Ciclo (Noite)' : '🌤 Ciclo (Dia)',
    overlayR: isNight ? 10 : 18,
    overlayG: isNight ? 16 : 26,
    overlayB: isNight ? 42 : 34,
    overlayAlpha: isNight ? 0.56 : 0.14,
    sunIntensityMult: isNight ? 0.52 : 0.95,
    hemiIntensityMult: isNight ? 0.55 : 0.9,
    fogDensity: isNight ? 0.017 : 0.0135,
  };
}

export function computeConicalFloorParams(floor: number): {
  arenaRadius: number;
  islandCount: number;
  islandRadiusMin: number;
  islandRadiusMax: number;
} {
  const clamped = Math.max(1, Math.min(MAX_WELL_FLOORS, Math.floor(floor)));
  const t = (clamped - 1) / (MAX_WELL_FLOORS - 1); // 0.0 (floor 1) -> 1.0 (floor 100)
  // A.2: Andar 1 = 6 ilhas pequenas; Andar 100 = raio gigante com 14 ilhas grandes
  const arenaRadius = Math.round(15 + Math.pow(t, 0.92) * 56); // 15 -> 71
  const islandCount = Math.round(6 + t * 8); // 6 -> 14
  const islandRadiusMin = 2.6 + t * 4.4;     // 2.6 -> 7.0
  const islandRadiusMax = 3.4 + t * 6.0;     // 3.4 -> 9.4
  return { arenaRadius, islandCount, islandRadiusMin, islandRadiusMax };
}

/**
 * A.1: 1 Poço determinístico por macro-célula 3x3 de chunks (~1 a cada 9 chunks).
 * Na macro-célula (0,0) o Poço fica no chunk (1,0) a leste de Porto Seguro (x=142, y=46)
 * para descoberta acessível sem colidir com a zona segura de spawn.
 */
export function getWellInMacroCell(mx: number, my: number, seedBase: number): WellEntrance {
  let offsetX: number;
  let offsetY: number;
  if (mx === 0 && my === 0) {
    offsetX = 1;
    offsetY = 0;
  } else {
    const r = hash2D(mx, my, seedBase ^ 0x9e3779b9);
    const slot = Math.floor(r * 9);
    offsetX = slot % 3;
    offsetY = Math.floor(slot / 3);
  }

  const cx = mx * 3 + offsetX;
  const cy = my * 3 + offsetY;
  const cs = WORLD_CONFIG.chunkSize;
  let lx = 26 + Math.floor(hash2D(cx, cy, seedBase + 17) * 48);
  let ly = 26 + Math.floor(hash2D(cx, cy, seedBase + 53) * 48);
  if (mx === 0 && my === 0) {
    lx = 32;
    ly = 48;
  }
  const centerX = cx * cs + lx;
  const centerY = cy * cs + ly;
  const wellId = `well_${cx}_${cy}`;
  return {
    id: wellId,
    name: mx === 0 && my === 0 ? 'O Poço Ancestral (Leste de Porto Seguro)' : `Poço Abissal [${cx},${cy}]`,
    chunkX: cx,
    chunkY: cy,
    centerX,
    centerY,
    rimRadius: 3.1,
    chasmRadius: 1.6,
    spawnExitX: centerX,
    spawnExitY: centerY + 2,
  };
}

export function getWellEntranceInChunk(cx: number, cy: number, seeds: WorldSeeds): WellEntrance | null {
  const mx = Math.floor(cx / 3);
  const my = Math.floor(cy / 3);
  const candidate = getWellInMacroCell(mx, my, seeds.seed_bioma);
  return candidate.chunkX === cx && candidate.chunkY === cy ? candidate : null;
}

export function stampWellEntranceIntoChunk(
  cx: number,
  cy: number,
  layer0: Uint8Array,
  elevationMap: Uint8Array,
  size: number,
  seeds: WorldSeeds
): WellEntrance | null {
  const well = getWellEntranceInChunk(cx, cy, seeds);
  if (!well) return null;

  const lxCenter = well.centerX - cx * size;
  const lyCenter = well.centerY - cy * size;
  const isCanonicalRimVillage = cx === 1 && cy === 0;
  const plazaClearRadius = isCanonicalRimVillage ? 5.6 : 9.4;
  const rClear = Math.ceil(plazaClearRadius);

  const safeSet = (lx: number, ly: number, tile: TileType) => {
    if (lx < 1 || lx >= size - 1 || ly < 1 || ly >= size - 1) return;
    layer0[ly * size + lx] = tile;
    elevationMap[ly * size + lx] = 0;
  };

  // Etapa D (Patch 5.0): Praça e Vila/Refúgio jogável na borda de cada Poço
  for (let dy = -rClear; dy <= rClear; dy++) {
    for (let dx = -rClear; dx <= rClear; dx++) {
      const lx = lxCenter + dx;
      const ly = lyCenter + dy;
      if (lx < 1 || lx >= size - 1 || ly < 1 || ly >= size - 1) continue;
      const dist = Math.hypot(dx, dy);
      const idx = ly * size + lx;

      if (dist <= well.chasmRadius) {
        layer0[idx] = TileType.WELL_CHASM;
        elevationMap[idx] = 0;
      } else if (dist <= well.rimRadius) {
        layer0[idx] = TileType.WELL_RIM;
        elevationMap[idx] = 0;
      } else if (dist <= well.rimRadius + 2.2) {
        layer0[idx] = TileType.COBBLESTONE;
        elevationMap[idx] = 0;
      } else if (dist <= plazaClearRadius) {
        elevationMap[idx] = 0;
        const onCrossRoad = Math.abs(dx) <= 1 || Math.abs(dy) <= 1;
        if (onCrossRoad) {
          layer0[idx] = TileType.COBBLESTONE;
        } else if (!isCanonicalRimVillage && (TILE_DEFINITIONS[layer0[idx] as TileType]?.isSolid || layer0[idx] === TileType.WATER || layer0[idx] === TileType.DEEP_WATER)) {
          layer0[idx] = TileType.GRASS;
        } else if (isCanonicalRimVillage && (layer0[idx] === TileType.STONE_WALL || TILE_DEFINITIONS[layer0[idx] as TileType]?.isSolid)) {
          layer0[idx] = TileType.COBBLESTONE;
        }
      }
    }
  }

  // Lanternas na praça da borda (alinhadas sem colidir com prédios da Vila da Borda)
  const lampOffsets: Array<[number, number]> = isCanonicalRimVillage
    ? [
        [-3, -4],
        [4, -4],
        [-3, 4],
        [4, 4],
      ]
    : [
        [-4, -4],
        [4, -4],
        [-4, 4],
        [4, 4],
      ];
  for (const [ox, oy] of lampOffsets) {
    const lx = lxCenter + ox;
    const ly = lyCenter + oy;
    if (lx > 1 && lx < size - 2 && ly > 1 && ly < size - 2) {
      const cur = layer0[ly * size + lx] as TileType;
      if (cur === TileType.GRASS || cur === TileType.COBBLESTONE || cur === TileType.DIRT_PATH) {
        safeSet(lx, ly, TileType.STREET_LAMP);
      }
    }
  }

  // Para poços procedurais fora da Vila canônica (1,0), carimba abrigo jogável e paliçada da Borda
  if (!isCanonicalRimVillage) {
    const hutX = lxCenter - 9;
    const hutY = lyCenter - 2;
    const hutW = 6;
    const hutH = 5;
    if (hutX >= 2 && hutY >= 2 && hutX + hutW < size - 2 && hutY + hutH < size - 2) {
      for (let hy = 0; hy < hutH; hy++) {
        for (let hx = 0; hx < hutW; hx++) {
          const isWall = hx === 0 || hy === 0 || hx === hutW - 1 || hy === hutH - 1;
          safeSet(hutX + hx, hutY + hy, isWall ? TileType.WOOD_WALL : TileType.WOOD_FLOOR);
        }
      }
      // Porta voltada ao leste (para o Poço) + caminho de pedra até a praça
      safeSet(hutX + hutW - 1, hutY + 2, TileType.WOOD_FLOOR);
      for (let px = hutX + hutW; px <= lxCenter - 4; px++) {
        safeSet(px, lyCenter, TileType.COBBLESTONE);
      }
    }
    if (lxCenter + 5 < size - 2 && lyCenter - 3 > 1) {
      safeSet(lxCenter + 5, lyCenter - 3, TileType.TRAINING_DUMMY);
    }
    const fenceR = 9;
    for (let dy = -fenceR; dy <= fenceR; dy++) {
      for (let dx = -fenceR; dx <= fenceR; dx++) {
        if (Math.abs(dx) !== fenceR && Math.abs(dy) !== fenceR) continue;
        if (Math.abs(dx) <= 2 || Math.abs(dy) <= 2) continue; // Portões abertos N/S/L/O
        const fx = lxCenter + dx;
        const fy = lyCenter + dy;
        if (fx > 1 && fx < size - 2 && fy > 1 && fy < size - 2) {
          const cur = layer0[fy * size + fx] as TileType;
          if (cur !== TileType.WOOD_WALL && cur !== TileType.WOOD_FLOOR) {
            safeSet(fx, fy, TileType.WOOD_FENCE);
          }
        }
      }
    }
  }

  return well;
}

export class WellDungeonManager {
  private seeds: WorldSeeds;
  private floorCache: Map<string, DungeonFloorLayout> = new Map();

  public discoveredWells: Map<string, WellEntrance> = new Map();
  public builtBridgeSpanKeys: Set<string> = new Set();
  public builtDescentKeys: Set<string> = new Set();
  public unlockedTeleportKeys: Set<string> = new Set();
  public brokenTileKeys: Set<string> = new Set();

  // Etapa B (B.2 + B.5): 1 único checkpoint ativo de respawn e múltiplas bases de produção
  public activeCheckpoint: ActiveCheckpoint | null = null;
  public productionBases: ProductionBase[] = [];
  public maxReachedFloorByWell: Map<string, number> = new Map();

  // Etapa D (D.2): Arenas de Boss trancáveis (andares 10, 20, ..., 100) & Pacificação (E)
  public clearedArenaKeys: Set<string> = new Set();
  public lockedArenaKey: string | null = null;
  public pacifiedWellIds: Set<string> = new Set();

  // Etapa E (E.1 / E.2): Extensão da cidade e Farm Passivo Único (com teto fixo = 5)
  public passiveRareStockByWell: Map<string, number> = new Map();
  public passiveRareProgressByWell: Map<string, number> = new Map();
  public pacifiedExtensionCityByWell: Map<string, string> = new Map();

  // Etapa C (Patch 5.0): Cordas colocadas pelo jogador e Lootboxes abertas em exploração lateral
  public placedRopeKeys: Set<string> = new Set();
  public openedLootboxKeys: Set<string> = new Set();
  // Etapa D (Patch 5.0): Plataformas frágeis em biomas vulcânicos/fogo (racham e quebram)
  public crumblingPlatforms: Map<string, { state: 'cracking' | 'broken'; timerSec: number }> = new Map();
  // Patch 5.1 Etapa A (A.3 / A.6): Pontes One-Way livres & Edições do Editor de Dungeon
  public placedOneWayBridgeKeys: Set<string> = new Set();
  public editorTileOverrides: Map<string, TileType> = new Map();
  // Patch 5.1 Etapa C (C.6): Blocos temporariamente congelados por Bosses de Gelo
  public frozenFloorTiles: Map<string, number> = new Map();
  // Patch 5.5 (TAREFA 8): Estalactites dinâmicas em queda/tremor
  public activeFallingStalactites: Map<
    string,
    {
      wellId: string;
      floor: number;
      x: number;
      originY: number;
      y: number;
      vy: number;
      state: 'shaking' | 'falling' | 'broken';
      timerSec: number;
      hitPlayer: boolean;
    }
  > = new Map();

  constructor(seeds: WorldSeeds) {
    this.seeds = { ...seeds };
  }

  public updateSeeds(seeds: WorldSeeds) {
    this.seeds = { ...seeds };
    this.floorCache.clear();
  }

  public findWellNear(wx: number, wy: number, maxDist: number = 4.5): WellEntrance | null {
    const cx = Math.floor(wx / WORLD_CONFIG.chunkSize);
    const cy = Math.floor(wy / WORLD_CONFIG.chunkSize);
    for (let dcy = -1; dcy <= 1; dcy++) {
      for (let dcx = -1; dcx <= 1; dcx++) {
        const well = getWellEntranceInChunk(cx + dcx, cy + dcy, this.seeds);
        if (!well) continue;
        if (Math.hypot(wx - well.centerX, wy - well.centerY) <= maxDist) {
          this.discoveredWells.set(well.id, well);
          return well;
        }
      }
    }
    return null;
  }

  public getWellById(wellId: string): WellEntrance | null {
    const existing = this.discoveredWells.get(wellId);
    if (existing) return existing;
    const match = /^well_(-?\d+)_(-?\d+)$/.exec(wellId);
    if (!match) return null;
    const cx = parseInt(match[1], 10);
    const cy = parseInt(match[2], 10);
    const well = getWellEntranceInChunk(cx, cy, this.seeds);
    if (well) this.discoveredWells.set(well.id, well);
    return well;
  }

  public getNearestWells(wx: number, wy: number, cellRadius: number = 2): WellEntrance[] {
    const mxBase = Math.floor(Math.floor(wx / WORLD_CONFIG.chunkSize) / 3);
    const myBase = Math.floor(Math.floor(wy / WORLD_CONFIG.chunkSize) / 3);
    const list: WellEntrance[] = [];
    for (let dy = -cellRadius; dy <= cellRadius; dy++) {
      for (let dx = -cellRadius; dx <= cellRadius; dx++) {
        list.push(getWellInMacroCell(mxBase + dx, myBase + dy, this.seeds.seed_bioma));
      }
    }
    list.sort((a, b) => Math.hypot(a.centerX - wx, a.centerY - wy) - Math.hypot(b.centerX - wx, b.centerY - wy));
    return list;
  }

  public hasDescentStairs(wellId: string, floor: number): boolean {
    return this.builtDescentKeys.has(`${wellId}|${floor}`);
  }

  public buildDescentStairs(wellId: string, floor: number): boolean {
    const key = `${wellId}|${floor}`;
    if (this.builtDescentKeys.has(key)) return false;
    this.builtDescentKeys.add(key);
    this.floorCache.delete(`${wellId}|${floor}`);
    return true;
  }

  public unlockTeleport(wellId: string, floor: number): void {
    this.unlockedTeleportKeys.add(`${wellId}|${floor}`);
  }

  public hasUnlockedTeleport(wellId: string, floor: number): boolean {
    return this.unlockedTeleportKeys.has(`${wellId}|${floor}`);
  }

  public canDescendFromOverworld(wellId: string): boolean {
    return this.hasDescentStairs(wellId, 0) || this.hasUnlockedTeleport(wellId, 1);
  }

  public canDescendFloor(wellId: string, currentFloor: number): boolean {
    if (currentFloor >= MAX_WELL_FLOORS) return false;
    if (this.isArenaLocked(wellId, currentFloor)) return false;
    if (this.isArenaFloor(currentFloor) && !this.isArenaCleared(wellId, currentFloor)) return false;
    // Patch 5.0 Etapa D.3: Porta no final de cada sala/andar leva diretamente ao próximo andar
    return currentFloor >= 1 || this.hasDescentStairs(wellId, currentFloor) || this.unlockedTeleportKeys.has(`${wellId}|${currentFloor + 1}`);
  }

  public isArenaFloor(floor: number): boolean {
    return floor >= 10 && floor <= MAX_WELL_FLOORS && floor % 10 === 0;
  }

  public isArenaCleared(wellId: string, floor: number): boolean {
    return this.clearedArenaKeys.has(`${wellId}|${floor}`);
  }

  public isBossGateClosed(wellId: string, floor: number): boolean {
    return this.isArenaFloor(floor) && !this.isArenaCleared(wellId, floor);
  }

  public isBossGateTile(wellId: string, floor: number, wx: number, wy: number): boolean {
    if (!this.isArenaFloor(floor)) return false;
    const layout = this.getFloorLayout(wellId, floor);
    if (!layout.bossGate) return false;
    const rx = Math.round(wx);
    const ry = Math.round(wy);
    return layout.bossGate.tiles.some((t) => t.x === rx && t.y === ry);
  }

  public isArenaLocked(wellId: string, floor: number): boolean {
    return this.lockedArenaKey === `${wellId}|${floor}` && !this.isArenaCleared(wellId, floor);
  }

  public lockArena(wellId: string, floor: number): boolean {
    if (!this.isArenaFloor(floor) || this.isArenaCleared(wellId, floor)) return false;
    const key = `${wellId}|${floor}`;
    if (this.lockedArenaKey === key) return false;
    this.lockedArenaKey = key;
    return true;
  }

  public unlockArena(wellId: string, floor: number): boolean {
    const key = `${wellId}|${floor}`;
    const hadLock = this.lockedArenaKey === key;
    const wasCleared = this.clearedArenaKeys.has(key);
    this.clearedArenaKeys.add(key);
    if (hadLock) this.lockedArenaKey = null;
    if (floor >= MAX_WELL_FLOORS) {
      this.pacifyWell(wellId);
    }
    return hadLock || !wasCleared;
  }

  /**
   * E.1 + E.2: Pacifica o Poço (torna extensão da cidade e ativa farm passivo único de Núcleo Etéreo).
   */
  public pacifyWell(wellId: string): void {
    this.pacifiedWellIds.add(wellId);
    const well = this.getWellById(wellId);
    if (!this.pacifiedExtensionCityByWell.has(wellId)) {
      this.pacifiedExtensionCityByWell.set(
        wellId,
        well ? `Bairro Subterrâneo · ${well.name}` : `Extensão Abissal (${wellId})`
      );
    }
    const current = this.passiveRareStockByWell.get(wellId) ?? 0;
    if (current < 1) {
      this.passiveRareStockByWell.set(wellId, 1);
    }
    if (!this.passiveRareProgressByWell.has(wellId)) {
      this.passiveRareProgressByWell.set(wellId, 0);
    }
  }

  public isPacified(wellId: string): boolean {
    return this.pacifiedWellIds.has(wellId);
  }

  public isCityExtension(wellId: string): boolean {
    return this.pacifiedWellIds.has(wellId);
  }

  public getCityExtensionName(wellId: string): string {
    return this.pacifiedExtensionCityByWell.get(wellId) || `Extensão de Porto Seguro (${wellId})`;
  }

  /**
   * E.2: Gera passivamente 1 recurso raro único (Núcleo Etéreo) com teto máximo (5 unidades).
   * Sem farm infinito de tudo: apenas 1 cristal único acumulado por ciclo.
   */
  public tickPassiveFarms(dt: number): Array<{ wellId: string; newStock: number }> {
    if (dt <= 0 || this.pacifiedWellIds.size === 0) return [];
    const events: Array<{ wellId: string; newStock: number }> = [];
    for (const wellId of this.pacifiedWellIds) {
      const stock = this.passiveRareStockByWell.get(wellId) ?? 0;
      if (stock >= MAX_PASSIVE_WELL_RARE_STOCK) {
        this.passiveRareProgressByWell.set(wellId, 0);
        continue;
      }
      let prog = (this.passiveRareProgressByWell.get(wellId) ?? 0) + dt;
      let updatedStock = stock;
      while (prog >= PASSIVE_WELL_RARE_INTERVAL_SEC && updatedStock < MAX_PASSIVE_WELL_RARE_STOCK) {
        prog -= PASSIVE_WELL_RARE_INTERVAL_SEC;
        updatedStock++;
      }
      if (updatedStock >= MAX_PASSIVE_WELL_RARE_STOCK) {
        prog = 0;
      }
      this.passiveRareProgressByWell.set(wellId, prog);
      if (updatedStock !== stock) {
        this.passiveRareStockByWell.set(wellId, updatedStock);
        events.push({ wellId, newStock: updatedStock });
      }
    }
    return events;
  }

  public getPassiveRareStock(wellId: string): number {
    return this.passiveRareStockByWell.get(wellId) ?? 0;
  }

  public collectPassiveRareResource(wellId: string): { collected: number; itemId: string } {
    if (!this.pacifiedWellIds.has(wellId)) {
      return { collected: 0, itemId: PASSIVE_RARE_ITEM_ID };
    }
    const available = this.passiveRareStockByWell.get(wellId) ?? 0;
    if (available <= 0) {
      return { collected: 0, itemId: PASSIVE_RARE_ITEM_ID };
    }
    this.passiveRareStockByWell.set(wellId, 0);
    return { collected: available, itemId: PASSIVE_RARE_ITEM_ID };
  }

  public getAllPacifiedInfo(): Array<{
    wellId: string;
    wellName: string;
    rareStock: number;
    maxStock: number;
    districtName: string;
  }> {
    const out: Array<{
      wellId: string;
      wellName: string;
      rareStock: number;
      maxStock: number;
      districtName: string;
    }> = [];
    for (const wellId of this.pacifiedWellIds) {
      const w = this.getWellById(wellId);
      out.push({
        wellId,
        wellName: w?.name || wellId,
        rareStock: this.getPassiveRareStock(wellId),
        maxStock: MAX_PASSIVE_WELL_RARE_STOCK,
        districtName: this.getCityExtensionName(wellId),
      });
    }
    return out;
  }

  /**
   * E.6: Reseta o progresso de andares, pontes, arenas e pacificação do Poço sem apagar o Overworld.
   */
  public resetProgress(): void {
    this.floorCache.clear();
    this.builtBridgeSpanKeys.clear();
    this.builtDescentKeys.clear();
    this.unlockedTeleportKeys.clear();
    this.brokenTileKeys.clear();
    this.clearedArenaKeys.clear();
    this.lockedArenaKey = null;
    this.pacifiedWellIds.clear();
    this.activeCheckpoint = null;
    this.productionBases = [];
    this.maxReachedFloorByWell.clear();
    this.passiveRareStockByWell.clear();
    this.passiveRareProgressByWell.clear();
    this.pacifiedExtensionCityByWell.clear();
    this.placedRopeKeys.clear();
    this.openedLootboxKeys.clear();
    this.crumblingPlatforms.clear();
    this.placedOneWayBridgeKeys.clear();
    this.editorTileOverrides.clear();
  }

  public isPlayerInsideArena(wellId: string, floor: number, px: number, py: number): boolean {
    const layout = this.getFloorLayout(wellId, floor);
    if (!layout.isBossArena || !layout.arenaBounds) return false;
    const b = layout.arenaBounds;
    return px >= b.minX + 1 && px <= b.maxX - 1 && py >= b.minY + 1 && py <= b.maxY - 1;
  }

  public getFloorDimensions(floor: number): { cavernHalfW: number; cavernDepth: number } {
    const clampedFloor = Math.max(1, Math.min(MAX_WELL_FLOORS, Math.floor(floor)));
    const isBossArena = this.isArenaFloor(clampedFloor);
    // Patch 5.1 Etapa A.1: Mapas massivos 4x8 telas (4 alas horizontais x 8 níveis verticais = ~64x80 tiles)
    const cavernHalfW = isBossArena ? 34 : 32;
    const cavernDepth = 80;
    return { cavernHalfW, cavernDepth };
  }

  /**
   * A.1 + A.2 + A.3 + Patch 5.1 Etapa A: Gera ou retorna do cache um mapa massivo 4x8 telas interconectado
   * (4 alas horizontais x 8 salas verticais) com corredores horizontais, Buracos de Descida (PIT_HOLE),
   * Pontes One-Way (DUNGEON_BRIDGE), cordas e correntes de ar.
   */
  public getFloorLayout(wellId: string, floor: number): DungeonFloorLayout {
    const clampedFloor = Math.max(1, Math.min(MAX_WELL_FLOORS, Math.floor(floor)));
    const cacheKey = `${wellId}|${clampedFloor}`;
    const cached = this.floorCache.get(cacheKey);
    if (cached) return cached;

    const biome = getDungeonBiomeForFloor(clampedFloor);
    const { arenaRadius } = computeConicalFloorParams(clampedFloor);
    const floorSeed = this.seeds.seed_bioma ^ (clampedFloor * 2654435761) ^ (wellId.length * 97);
    const isBossArena = this.isArenaFloor(clampedFloor);

    const { cavernHalfW, cavernDepth } = this.getFloorDimensions(clampedFloor);
    const bottomY = cavernDepth - 1;
    const tierHeight = 10; // 8 salas verticais de 10 tiles cada = 80 tiles
    const wingBounds: Array<{ col: number; minX: number; maxX: number; centerX: number }> = [
      { col: 0, minX: -(cavernHalfW - 1), maxX: -17, centerX: -24 },
      { col: 1, minX: -15, maxX: -1, centerX: -8 },
      { col: 2, minX: 1, maxX: 15, centerX: 8 },
      { col: 3, minX: 17, maxX: cavernHalfW - 1, centerX: 24 },
    ];
    const pillarXs = [-16, 0, 16];

    const tierNames = [
      'Vestíbulo da Borda (4x8 · Ala Nível I)',
      'Galerias Superiores (4x8 · Nível II)',
      'Salões Interligados (4x8 · Nível III)',
      'Cavernas Medianas (4x8 · Nível IV)',
      'Fissura Profunda (4x8 · Nível V)',
      'Abóbadas Abissais (4x8 · Nível VI)',
      'Corredores do Breu (4x8 · Nível VII)',
      isBossArena ? 'Arena do Guardião (4x8 · Nível VIII)' : 'Santuário do Fundo (4x8 · Nível VIII)',
    ];

    const verticalChambers: VerticalChamberInfo[] = [];
    for (let tier = 0; tier < 8; tier++) {
      const minY = tier === 0 ? 1 : tier * tierHeight + 1;
      const maxY = tier === 7 ? bottomY - 1 : (tier + 1) * tierHeight - 1;
      const holeCol = (tier + clampedFloor) % 4;
      verticalChambers.push({
        index: tier + 1,
        name: tierNames[tier],
        minY,
        maxY,
        shaftX: wingBounds[holeCol].centerX,
      });
    }

    const islands: DungeonIsland[] = [];
    const tiles = new Map<string, TileType>();
    const tileIslandMap = new Map<string, number>();
    const anchors: AnchorPoint[] = [];
    const bridgeSpans: BridgeSpan[] = [];
    const pitHoles: Array<{ x: number; y: number; tier: number }> = [];

    const setSolidTile = (wx: number, wy: number, tile: TileType, islId?: number) => {
      const k = `${wx},${wy}`;
      if (this.brokenTileKeys.has(`${wellId}|${clampedFloor}|${k}`)) return;
      tiles.set(k, tile);
      if (islId !== undefined) {
        tileIslandMap.set(k, islId);
        islands[islId]?.tileCoords.push(k);
      }
    };

    // 1. Bordas sólidas indestrutíveis da caverna 4x8
    for (let wx = -cavernHalfW; wx <= cavernHalfW; wx++) {
      tiles.set(`${wx},0`, TileType.DUNGEON_BEDROCK);
      tiles.set(`${wx},${bottomY}`, TileType.DUNGEON_BEDROCK);
    }
    for (let wy = 0; wy < cavernDepth; wy++) {
      tiles.set(`${-cavernHalfW},${wy}`, TileType.DUNGEON_BEDROCK);
      tiles.set(`${cavernHalfW},${wy}`, TileType.DUNGEON_BEDROCK);
    }

    const wallTile = biome.rockTile === TileType.CAVE_WALL ? TileType.CAVE_WALL : TileType.STONE_WALL;

    // 1b. Divisores horizontais entre os 8 níveis com Buracos de Descida (PIT_HOLE) + Pontes One-Way + Cordas
    for (let tier = 0; tier < 7; tier++) {
      const divY = (tier + 1) * tierHeight; // 10, 20, 30, 40, 50, 60, 70
      const primaryHoleCol = (tier + clampedFloor) % 4;
      const secondaryHoleCol = (tier + clampedFloor + 2) % 4;
      const holesForRow = new Set<number>([primaryHoleCol, secondaryHoleCol]);

      const holeIntervals: Array<{ minX: number; maxX: number; centerX: number }> = [];
      for (const hc of holesForRow) {
        const wb = wingBounds[hc];
        const cx = wb.centerX + (hash2D(clampedFloor, tier * 7 + hc, floorSeed + 31) > 0.5 ? 1 : -1);
        holeIntervals.push({ minX: cx - 1, maxX: cx + 2, centerX: cx });
      }

      for (let wx = -(cavernHalfW - 1); wx <= cavernHalfW - 1; wx++) {
        let insideHole = false;
        let isHoleEdge = false;
        for (const h of holeIntervals) {
          if (wx >= h.minX && wx <= h.maxX) {
            insideHole = true;
            break;
          }
          if (wx === h.minX - 1 || wx === h.maxX + 1) {
            isHoleEdge = true;
          }
        }
        if (insideHole) {
          // A.2: Marcador visual de Buraco de Descida no lábio do fosso (não-sólido, atravessável para baixo)
          tiles.set(`${wx},${divY}`, TileType.PIT_HOLE);
          continue;
        }
        const hTile = hash2D(wx * 3, divY * 5, floorSeed + tier);
        const floorMat = isHoleEdge
          ? TileType.DUNGEON_BEDROCK
          : hTile < 0.14
          ? biome.oreTile
          : hTile > 0.72
          ? biome.altFloorTile
          : biome.floorTile;
        tiles.set(`${wx},${divY}`, floorMat);
      }

      // Colunas laterais escaláveis, Cordas, Correntes de Ar e Ponte One-Way sobre cada Buraco de Descida
      for (let hi = 0; hi < holeIntervals.length; hi++) {
        const h = holeIntervals[hi];
        pitHoles.push({ x: h.centerX, y: divY, tier: tier + 1 });
        // Borda vertical curta escalável para wall-jump de retorno
        for (let dy = 1; dy <= 3; dy++) {
          const wy = divY + dy;
          if (wy >= bottomY - 1) break;
          if (h.minX - 1 > -cavernHalfW && dy <= 2) {
            tiles.set(`${h.minX - 1},${wy}`, wallTile);
          }
          if (h.maxX + 1 < cavernHalfW && dy <= 2) {
            tiles.set(`${h.maxX + 1},${wy}`, wallTile);
          }
        }
        // Corda natural descendo pelo buraco para subida/descida controlada
        const ropeX = h.minX;
        for (let dy = 1; dy <= 7; dy++) {
          const ry = divY + dy;
          if (ry >= bottomY - 1) break;
          const rk = `${ropeX},${ry}`;
          if (!tiles.has(rk)) tiles.set(rk, TileType.ROPE);
        }
        // Corrente de Ar alternada no segundo lado do buraco
        if (hi === 0 || tier % 2 === 1) {
          const updraftX = h.maxX;
          for (let dy = 2; dy <= 7; dy++) {
            const uy = divY + dy;
            if (uy >= bottomY - 1) break;
            const uk = `${updraftX},${uy}`;
            if (!tiles.has(uk)) tiles.set(uk, TileType.UPDRAFT);
          }
        }
        // A.3: Ponte One-Way opcional cobrindo parte do buraco (aperta Baixo para atravessar ou pula por cima)
        if (tier % 2 === hi % 2) {
          for (let bx = h.minX + 1; bx <= h.maxX - 1; bx++) {
            tiles.set(`${bx},${divY}`, TileType.DUNGEON_BRIDGE);
          }
        }
      }
    }

    // 1c. Pilares verticais separando as 4 alas horizontais com Corredores Abertos (altura 4 tiles)
    for (let tier = 0; tier < 8; tier++) {
      const topY = tier * tierHeight + 1;
      const botY = tier === 7 ? bottomY - 1 : (tier + 1) * tierHeight - 1;
      for (let pi = 0; pi < pillarXs.length; pi++) {
        const px = pillarXs[pi];
        // Em nível de Boss (tier 7), manter corredores centrais bem abertos
        const skipCorridorBottom = botY;
        const corridorMinY = botY - 3;
        for (let wy = topY; wy <= botY; wy++) {
          if (wy >= corridorMinY && wy <= skipCorridorBottom) {
            continue; // Corredor horizontal amplo entre alas adjacentes!
          }
          // Janela alta opcional com Ponte One-Way no corredor superior
          if (wy === topY + 2 && (tier + pi) % 2 === 0) {
            continue;
          }
          if (!tiles.has(`${px},${wy}`)) {
            tiles.set(`${px},${wy}`, wy % 4 === 0 ? TileType.DUNGEON_BEDROCK : wallTile);
          }
        }
      }
    }

    // 2. Câmara Superior de Entrada (Plataforma 0 em wy = 4, jogador nasce em (0, 3))
    const entryX = 0;
    const entryY = 3;
    islands.push({
      id: 0,
      cx: entryX,
      cy: entryY,
      radius: 4.5,
      bedrockX: 0,
      bedrockY: 4,
      isEntry: true,
      isExit: false,
      tileCoords: [],
    });
    for (let wx = -5; wx <= 5; wx++) {
      setSolidTile(wx, 4, TileType.DUNGEON_BEDROCK, 0);
    }
    tiles.set(`${entryX},${entryY}`, TileType.DUNGEON_TELEPORT);
    tiles.set(`-3,${entryY}`, TileType.AIR_POCKET);
    for (let ry = 5; ry <= 9; ry++) {
      tiles.set(`5,${ry}`, TileType.ROPE);
    }

    // 3. Plataformas, Alcovas, Pontes One-Way, Bolsões de Ar, Cogumelos O2 e Lootboxes por toda a grade 4x8
    let airPocketCount = 1;
    let o2MushroomCount = 0;
    let lootboxCount = 0;

    for (let tier = 0; tier < 8; tier++) {
      const tierFloorY = tier === 7 ? bottomY : (tier + 1) * tierHeight;
      const shelfYs = tier === 7 ? [tier * tierHeight + 4] : [tier * tierHeight + 4, tier * tierHeight + 7];

      for (let col = 0; col < 4; col++) {
        const wb = wingBounds[col];
        for (let si = 0; si < shelfYs.length; si++) {
          const sy = shelfYs[si];
          if (tier === 0 && si === 0 && (col === 1 || col === 2)) continue; // Espaço livre ao redor da entrada (0,3)

          const hSeed = hash2D(col * 17 + tier, si * 29 + clampedFloor, floorSeed + 41);
          const shelfW = 5 + Math.floor(hSeed * 5); // 5..9 tiles
          const shift = Math.floor((hash2D(tier * 11, col * 23 + si, floorSeed + 59) - 0.5) * 4);
          let startX = Math.max(wb.minX + 1, Math.min(wb.maxX - shelfW, wb.centerX - Math.floor(shelfW / 2) + shift));
          const endX = Math.min(wb.maxX - 1, startX + shelfW - 1);
          const midX = Math.round((startX + endX) * 0.5);

          const islId = islands.length;
          islands.push({
            id: islId,
            cx: midX,
            cy: sy - 1,
            radius: Number(((endX - startX + 1) * 0.5).toFixed(2)),
            bedrockX: midX,
            bedrockY: sy,
            isEntry: false,
            isExit: false,
            tileCoords: [],
          });

          // Alternar entre prateleiras sólidas de bioma e Pontes One-Way atravessáveis
          const makeOneWayShelf = (tier + col + si) % 3 === 1;
          for (let wx = startX; wx <= endX; wx++) {
            if (makeOneWayShelf) {
              tiles.set(`${wx},${sy}`, TileType.DUNGEON_BRIDGE);
            } else {
              const h = hash2D(wx * 5, sy * 3, floorSeed + islId);
              let tile = biome.floorTile;
              if (wx === midX && (tier + col) % 3 === 0) {
                tile = TileType.DUNGEON_BEDROCK;
              } else if (h > 0.72) {
                tile = biome.altFloorTile;
              } else if (h < 0.09) {
                tile = biome.oreTile;
              } else if (h >= 0.09 && h < 0.14) {
                tile = biome.rockTile;
              }
              setSolidTile(wx, sy, tile, islId);
            }

            const airKey = `${wx},${sy - 1}`;
            if (tiles.has(airKey)) continue;

            if (wx === midX && (col + tier) % 3 === 0 && si === 0 && airPocketCount < 12) {
              tiles.set(airKey, TileType.AIR_POCKET);
              airPocketCount++;
            } else if (Math.abs(wx - midX) === 1 && hash2D(wx, sy, floorSeed + 71) > 0.54 && o2MushroomCount < 22) {
              tiles.set(airKey, TileType.OXYGEN_MUSHROOM);
              o2MushroomCount++;
            } else if (
              wx === endX - 1 &&
              (tier + col * 2 + si) % 4 === 2 &&
              lootboxCount < 10 &&
              !this.openedLootboxKeys.has(`${wellId}|${clampedFloor}|${airKey}`)
            ) {
              tiles.set(airKey, TileType.LOOTBOX);
              lootboxCount++;
            } else if (hash2D(wx * 7, sy * 11, floorSeed + 93) > 0.85) {
              const floraRoll = hash2D(wx * 13, sy * 19, floorSeed + 109);
              if (floraRoll < 0.36) {
                tiles.set(airKey, TileType.WILD_MUSHROOM);
              } else if (floraRoll < 0.62) {
                tiles.set(airKey, TileType.BUSH);
              } else if (floraRoll < 0.78) {
                tiles.set(airKey, TileType.MEDICINAL_HERB);
              } else if (biome.floraTile !== TileType.CACTUS) {
                tiles.set(airKey, biome.floraTile);
              } else {
                tiles.set(airKey, TileType.WILD_MUSHROOM);
              }
            }
          }

          // Ponte Ancorada conectando asas através do vão do pilar quando possível
          if (col < 3 && si === 1 && (tier + col) % 2 === 0 && bridgeSpans.length < 8) {
            const pX = pillarXs[col];
            const ax = pX - 2;
            const bx = pX + 2;
            const ay = tierFloorY - 3;
            const by = ay;
            if (!tiles.has(`${ax},${ay}`) && !tiles.has(`${bx},${by}`)) {
              tiles.set(`${ax},${ay + 1}`, TileType.DUNGEON_BEDROCK);
              tiles.set(`${bx},${by + 1}`, TileType.DUNGEON_BEDROCK);
              tiles.set(`${ax},${ay}`, TileType.BRIDGE_ANCHOR);
              tiles.set(`${bx},${by}`, TileType.BRIDGE_ANCHOR);
              anchors.push({ x: ax, y: ay, islandId: islId });
              anchors.push({ x: bx, y: by, islandId: islId });
              const voidTiles: Array<{ x: number; y: number }> = [
                { x: pX - 1, y: ay + 1 },
                { x: pX, y: ay + 1 },
                { x: pX + 1, y: ay + 1 },
              ];
              const span: BridgeSpan = {
                id: `span_t${tier}_c${col}`,
                islandA: islId,
                islandB: islId,
                ax,
                ay,
                bx,
                by,
                voidTiles,
              };
              bridgeSpans.push(span);
              if (this.builtBridgeSpanKeys.has(`${wellId}|${clampedFloor}|${span.id}`)) {
                for (const vt of voidTiles) {
                  tiles.set(`${vt.x},${vt.y}`, TileType.DUNGEON_BRIDGE);
                }
              }
            }
          }
        }
      }
    }

    // 4. Fundo da caverna 4x8 & Sala de Boss / Escada de Descida (Nível VIII, y = 71..79)
    const bottomIslId = islands.length;
    let arenaBounds: DungeonArenaBounds | null = null;
    const arenaGateTiles: Array<{ x: number; y: number }> = [];
    let bossGate: BossGateInfo | null = null;
    let bossSpawnX: number | undefined;
    let bossSpawnY: number | undefined;
    let exitPadX = clampedFloor % 2 === 0 ? 10 : -10;
    const exitPadY = bottomY - 1;

    islands.push({
      id: bottomIslId,
      cx: exitPadX,
      cy: exitPadY,
      radius: 8,
      bedrockX: exitPadX,
      bedrockY: bottomY,
      isEntry: false,
      isExit: true,
      tileCoords: [],
    });

    if (isBossArena) {
      const minX = -11;
      const maxX = 11;
      const minY = bottomY - 6;
      const maxY = bottomY;
      arenaBounds = { minX, maxX, minY, maxY, cx: 0, cy: bottomY - 3 };
      const arenaWallTile = biome.rockTile === TileType.CAVE_WALL ? TileType.CAVE_WALL : TileType.STONE_WALL;

      // Limpar interior da arena de prateleiras/blocos para o combate do boss
      for (let wy = minY + 1; wy < maxY; wy++) {
        for (let wx = minX + 1; wx < maxX; wx++) {
          tiles.delete(`${wx},${wy}`);
        }
      }
      for (let wx = minX; wx <= maxX; wx++) {
        tiles.set(`${wx},${minY}`, arenaWallTile);
      }
      for (let wy = minY + 1; wy < maxY; wy++) {
        tiles.set(`${maxX},${wy}`, arenaWallTile);
        if (wy >= bottomY - 3 && wy <= bottomY - 1) {
          tiles.set(`${minX},${wy}`, TileType.DUNGEON_ARENA_GATE);
          arenaGateTiles.push({ x: minX, y: wy });
        } else {
          tiles.set(`${minX},${wy}`, arenaWallTile);
        }
      }

      // Patch 5.5 (TAREFA 7): bossGate sela a câmara de saída (escada/atalho) até o Boss morrer
      const bossGateX = 6;
      const bossGateTiles: Array<{ x: number; y: number }> = [];
      for (let wy = minY + 1; wy <= bottomY - 1; wy++) {
        tiles.set(`${bossGateX},${wy}`, TileType.DUNGEON_ARENA_GATE);
        bossGateTiles.push({ x: bossGateX, y: wy });
        arenaGateTiles.push({ x: bossGateX, y: wy });
      }
      bossGate = {
        x: bossGateX,
        minY: minY + 1,
        maxY: bottomY - 1,
        tiles: bossGateTiles,
        blocksExit: true,
      };

      tiles.set(`${minX - 2},${bottomY - 1}`, TileType.AIR_POCKET);
      bossSpawnX = 1;
      bossSpawnY = bottomY - 1;
      exitPadX = 9;
      islands[bottomIslId].cx = exitPadX;
      islands[bottomIslId].bedrockX = exitPadX;
    } else {
      tiles.set(`${-exitPadX},${bottomY - 1}`, TileType.AIR_POCKET);
      if (o2MushroomCount < 10) {
        tiles.set(`${0},${bottomY - 1}`, TileType.OXYGEN_MUSHROOM);
      }
    }

    const exitKey = `${exitPadX},${exitPadY}`;
    tiles.set(exitKey, TileType.DUNGEON_STAIRS_DOWN);
    tiles.set(`${exitPadX},${bottomY}`, TileType.DUNGEON_BEDROCK);

    // A.5: Elevador / Portal de Atalho a cada 5 andares (5, 10, 15, 20...) junto ao nível inferior também
    if (clampedFloor % WELL_SHORTCUT_INTERVAL === 0) {
      const shortcutX = exitPadX > 0 ? exitPadX - 2 : exitPadX + 2;
      const shortcutKey = `${shortcutX},${exitPadY}`;
      if (!tiles.has(shortcutKey)) {
        tiles.set(shortcutKey, TileType.DUNGEON_TELEPORT);
        tiles.set(`${shortcutX},${bottomY}`, TileType.DUNGEON_BEDROCK);
      }
    }

    // 4b. Patch 5.2 Etapa B.4: Lagos subterrâneos em múltiplos níveis do andar (não só no fundo!) + Quedas d'água
    const isWetBiome =
      biome.id === 'poco_verde' ||
      biome.id === 'poco_pantano' ||
      biome.id === 'poco_cristal' ||
      biome.id === 'poco_tundra' ||
      biome.id === 'poco_ruinas';
    const isVolcanicBiome = biome.id === 'poco_vulcao' || biome.id === 'poco_rubi';

    const carveLakeBasin = (
      centerX: number,
      floorY: number,
      halfSpan: number,
      depthTiles: number
    ): { minX: number; maxX: number; surfaceY: number } | null => {
      const minX = Math.max(-(cavernHalfW - 2), centerX - halfSpan);
      const maxX = Math.min(cavernHalfW - 2, centerX + halfSpan);
      if (maxX - minX < 3) return null;
      const topY = Math.max(2, floorY - depthTiles);
      const botY = floorY - 1;

      // Não sobrescrever entrada, saída, portões de arena ou bolsões de ar
      for (let py = topY; py <= botY; py++) {
        for (let px = minX - 1; px <= maxX + 1; px++) {
          const cur = tiles.get(`${px},${py}`);
          if (
            cur === TileType.DUNGEON_TELEPORT ||
            cur === TileType.DUNGEON_STAIRS_DOWN ||
            cur === TileType.DUNGEON_ARENA_GATE ||
            cur === TileType.AIR_POCKET ||
            cur === TileType.PIT_HOLE
          ) {
            return null;
          }
        }
      }

      const rimTile = biome.id === 'poco_verde' ? TileType.MOSS_STONE : biome.rockTile;
      for (let py = topY; py <= botY; py++) {
        const isDeep = py === botY && depthTiles >= 2;
        for (let px = minX; px <= maxX; px++) {
          tiles.set(`${px},${py}`, isDeep ? TileType.DEEP_WATER : TileType.WATER);
        }
      }
      // Bacia rochosa contendo o lago nas laterais e no fundo
      for (let px = minX - 1; px <= maxX + 1; px++) {
        if (!tiles.has(`${px},${floorY}`) || tiles.get(`${px},${floorY}`) === TileType.PIT_HOLE) {
          tiles.set(`${px},${floorY}`, TileType.DUNGEON_BEDROCK);
        }
      }
      if (minX - 1 > -cavernHalfW) {
        tiles.set(`${minX - 1},${botY}`, rimTile);
      }
      if (maxX + 1 < cavernHalfW) {
        tiles.set(`${maxX + 1},${botY}`, rimTile);
      }
      return { minX, maxX, surfaceY: topY };
    };

    const carveWaterfallColumn = (wfX: number, fromY: number, toY: number) => {
      if (wfX <= -(cavernHalfW - 1) || wfX >= cavernHalfW - 1) return;
      for (let wy = fromY; wy <= toY; wy++) {
        if (wy <= 1 || wy >= bottomY - 1) continue;
        const k = `${wfX},${wy}`;
        const cur = tiles.get(k);
        if (
          cur === TileType.DUNGEON_BEDROCK ||
          cur === TileType.DUNGEON_TELEPORT ||
          cur === TileType.DUNGEON_STAIRS_DOWN ||
          cur === TileType.DUNGEON_ARENA_GATE ||
          cur === TileType.AIR_POCKET ||
          cur === TileType.WATER ||
          cur === TileType.DEEP_WATER
        ) {
          continue;
        }
        // Queda d'água atravessa o ar e fendas entre prateleiras, mas preserva pontes
        if (cur === TileType.DUNGEON_BRIDGE) continue;
        tiles.set(k, TileType.WATERFALL);
      }
    };

    if (!isVolcanicBiome) {
      // 1) Lagos elevados em níveis superiores/intermediários (tiers 1..6) em qualquer parte do andar
      const elevatedLakeCount = isWetBiome ? 4 : 2;
      const placedLakes: Array<{ tier: number; col: number; minX: number; maxX: number; surfaceY: number }> = [];
      for (let li = 0; li < elevatedLakeCount; li++) {
        const tier = 1 + ((clampedFloor + li * 2) % 6); // tiers 1..6 (divY = 20..70)
        const col = (clampedFloor + li * 3 + tier) % 4;
        const wb = wingBounds[col];
        const tierFloorY = (tier + 1) * tierHeight;
        const halfSpan = 2 + Math.floor(hash2D(clampedFloor + li, tier * 7, floorSeed + 141) * 2); // 5..7 tiles largura
        const depth = isWetBiome && li % 2 === 0 ? 2 : 1;
        const basin = carveLakeBasin(wb.centerX, tierFloorY, halfSpan, depth);
        if (basin) {
          placedLakes.push({ tier, col, ...basin });
          // Queda d'água alimentando o lago vindo do teto/nível superior!
          const wfX = Math.round((basin.minX + basin.maxX) * 0.5) + (li % 2 === 0 ? -1 : 1);
          const srcY = Math.max(2, tier * tierHeight + 1);
          carveWaterfallColumn(wfX, srcY, basin.surfaceY - 1);
          // Em alguns lagos, uma segunda cascata transborda lateralmente
          if (isWetBiome && tier < 6) {
            const overflowX = li % 2 === 0 ? basin.maxX : basin.minX;
            const nextFloorY = (tier + 2) * tierHeight;
            if (tiles.get(`${overflowX},${tierFloorY}`) === TileType.PIT_HOLE || !tiles.has(`${overflowX},${tierFloorY}`)) {
              carveWaterfallColumn(overflowX, basin.surfaceY + 1, nextFloorY - 2);
            }
          }
        }
      }

      // 2) Lago subterrâneo amplo + cascata alta no nível inferior (ala livre da arena)
      const bottomCol = isBossArena ? 0 : (clampedFloor % 2 === 0 ? 0 : 3);
      const bottomWb = wingBounds[bottomCol];
      const bottomBasin = carveLakeBasin(bottomWb.centerX, bottomY, 3, 2);
      if (bottomBasin) {
        const wfX = bottomWb.centerX;
        carveWaterfallColumn(wfX, 7 * tierHeight + 1, bottomBasin.surfaceY - 1);
        if (isWetBiome) {
          carveWaterfallColumn(wfX + 1, 7 * tierHeight + 2, bottomBasin.surfaceY - 1);
        }
      }
    }

    // 5. Correntes de Ar (Updrafts) laterais nas bordas externa esquerda e direita da caverna 4x8
    const updraftCols = [-(cavernHalfW - 2), cavernHalfW - 2];
    for (let tier = 0; tier < 7; tier++) {
      const ux = updraftCols[tier % 2];
      const baseTopY = (tier + 1) * tierHeight - 4;
      for (let dy = 0; dy < 5; dy++) {
        const uy = baseTopY + dy;
        if (uy <= 1 || uy >= bottomY - 1) continue;
        const uk = `${ux},${uy}`;
        if (!tiles.has(uk)) {
          tiles.set(uk, TileType.UPDRAFT);
        }
      }
    }

    // 5a. Patch 5.5 (TAREFA 8): Espinhos no chão e Estalactites no teto (Perigos Ambientais)
    const isHazardFloorSupport = (t: TileType | undefined): boolean =>
      t !== undefined &&
      t !== TileType.DUNGEON_VOID &&
      t !== TileType.PIT_HOLE &&
      t !== TileType.DUNGEON_BRIDGE &&
      t !== TileType.WOOD_FLOOR &&
      t !== TileType.WATER &&
      t !== TileType.DEEP_WATER &&
      t !== TileType.WATERFALL &&
      t !== TileType.ROPE &&
      t !== TileType.UPDRAFT &&
      t !== TileType.DUNGEON_ARENA_GATE &&
      t !== TileType.DUNGEON_SPIKES &&
      t !== TileType.DUNGEON_STALACTITE;

    const maxSpikes = Math.min(14, 5 + Math.floor(clampedFloor / 6));
    const maxStalactites = Math.min(16, 6 + Math.floor(clampedFloor / 5));
    let placedSpikes = 0;
    let placedStalactites = 0;

    for (let tier = 1; tier <= 7; tier++) {
      const tierTopY = tier * tierHeight + 1;
      const tierFloorY = tier === 7 ? bottomY : (tier + 1) * tierHeight;
      for (let col = 0; col < 4; col++) {
        const wb = wingBounds[col];
        // Evitar arena de boss no tier 7 para manter o combate limpo
        if (isBossArena && tier === 7 && (col === 1 || col === 2)) continue;

        // Espinhos no piso do tier (1-2 tiles contíguos)
        if (placedSpikes < maxSpikes) {
          const spikeRoll = hash2D(tier * 19 + col, clampedFloor * 7, floorSeed + 307);
          if (spikeRoll > 0.42) {
            const sx = wb.minX + 2 + Math.floor(hash2D(col * 31, tier * 13 + clampedFloor, floorSeed + 311) * Math.max(1, wb.maxX - wb.minX - 5));
            const sy = tierFloorY - 1;
            const nearExit = Math.abs(sx - exitPadX) <= 3 && Math.abs(sy - exitPadY) <= 2;
            const nearEntry = Math.abs(sx - entryX) <= 4 && Math.abs(sy - entryY) <= 3;
            if (!nearExit && !nearEntry) {
              const spanLen = spikeRoll > 0.78 ? 2 : 1;
              for (let ox = 0; ox < spanLen && placedSpikes < maxSpikes; ox++) {
                const tx = sx + ox;
                const key = `${tx},${sy}`;
                const below = tiles.get(`${tx},${sy + 1}`);
                const above = tiles.get(`${tx},${sy - 1}`);
                if (!tiles.has(key) && isHazardFloorSupport(below) && !tiles.has(`${tx},${sy - 1}`) && above === undefined) {
                  // Não bloquear pé de corda ou updraft
                  const leftT = tiles.get(`${tx - 1},${sy}`);
                  const rightT = tiles.get(`${tx + 1},${sy}`);
                  if (leftT !== TileType.ROPE && rightT !== TileType.ROPE && leftT !== TileType.UPDRAFT && rightT !== TileType.UPDRAFT) {
                    tiles.set(key, TileType.DUNGEON_SPIKES);
                    placedSpikes++;
                  }
                }
              }
            }
          }
        }

        // Estalactites penduradas sob tetos sólidos com espaço livre de queda abaixo
        if (placedStalactites < maxStalactites) {
          const stalRoll = hash2D(col * 23 + tier, clampedFloor * 11, floorSeed + 331);
          if (stalRoll > 0.36) {
            const tx = wb.minX + 2 + Math.floor(hash2D(tier * 37, col * 17 + clampedFloor, floorSeed + 337) * Math.max(1, wb.maxX - wb.minX - 4));
            const ty = tierTopY;
            const ceiling = tiles.get(`${tx},${ty - 1}`);
            const key = `${tx},${ty}`;
            const clearDrop =
              !tiles.has(key) &&
              !tiles.has(`${tx},${ty + 1}`) &&
              !tiles.has(`${tx},${ty + 2}`) &&
              !tiles.has(`${tx},${ty + 3}`);
            if (isHazardFloorSupport(ceiling) && clearDrop) {
              tiles.set(key, TileType.DUNGEON_STALACTITE);
              placedStalactites++;
            }
          }
        }
      }
    }

    // 5b. Patch 5.5 (TAREFA 7): Cofres de Extração (Salas que exigem Corda ou Ponte)
    const extractionVaults = this.spawnExtractionVault(
      wellId,
      clampedFloor,
      tiles,
      wingBounds,
      cavernHalfW,
      bottomY,
      tierHeight,
      floorSeed,
      wallTile,
      anchors,
      bridgeSpans,
      islands
    );

    // 5c. Patch 5.5 (TAREFA 7): Validação de rotas para garantir zero becos sem saída
    const pathValidation = this.validatePathways(
      tiles,
      cavernHalfW,
      cavernDepth,
      entryX,
      entryY,
      exitPadX,
      exitPadY,
      tierHeight,
      pitHoles,
      extractionVaults
    );

    // 6. Aplicar cordas, pontes one-way e blocos do Editor colocados no andar
    const prefix = `${wellId}|${clampedFloor}|`;
    for (const fullKey of this.placedRopeKeys) {
      if (!fullKey.startsWith(prefix)) continue;
      const coord = fullKey.slice(prefix.length);
      if (!tiles.has(coord)) {
        tiles.set(coord, TileType.ROPE);
      }
    }
    for (const fullKey of this.placedOneWayBridgeKeys) {
      if (!fullKey.startsWith(prefix)) continue;
      const coord = fullKey.slice(prefix.length);
      if (!tiles.has(coord)) {
        tiles.set(coord, TileType.DUNGEON_BRIDGE);
      }
    }
    for (const [fullKey, overrideTile] of this.editorTileOverrides.entries()) {
      if (!fullKey.startsWith(prefix)) continue;
      const coord = fullKey.slice(prefix.length);
      if (overrideTile === TileType.DUNGEON_VOID) {
        tiles.delete(coord);
      } else {
        tiles.set(coord, overrideTile);
      }
    }

    const layout: DungeonFloorLayout = {
      wellId,
      floor: clampedFloor,
      biome,
      floorTintShift: (((clampedFloor - 1) % 10) - 4.5) * 0.015,
      arenaRadius,
      cavernHalfW,
      cavernDepth,
      verticalChambers,
      pitHoles,
      islands,
      anchors,
      bridgeSpans,
      tiles,
      tileIslandMap,
      entryX,
      entryY,
      exitPadX,
      exitPadY,
      isBossArena,
      arenaBounds,
      arenaGateTiles,
      bossGate,
      extractionVaults,
      pathwaysValidated: pathValidation.valid,
      bossSpawnX,
      bossSpawnY,
    };

    this.floorCache.set(cacheKey, layout);
    return layout;
  }

  /**
   * Patch 5.5 (TAREFA 7): Gera 1 a 2 Cofres de Extração (salas suspensas ou chaminés altas)
   * que exigem explicitamente Corda/Gancho ('rope') ou Ponte ('bridge') para acesso e extração.
   */
  public spawnExtractionVault(
    wellId: string,
    floor: number,
    tiles: Map<string, TileType>,
    wingBounds: Array<{ col: number; minX: number; maxX: number; centerX: number }>,
    cavernHalfW: number,
    bottomY: number,
    tierHeight: number,
    floorSeed: number,
    wallTile: TileType,
    anchors: AnchorPoint[],
    bridgeSpans: BridgeSpan[],
    islands: DungeonIsland[]
  ): ExtractionVaultInfo[] {
    const vaults: ExtractionVaultInfo[] = [];
    const vaultCount = floor >= 4 ? 2 : 1;
    const candidateSpecs: Array<{ tier: number; col: number; accessType: 'bridge' | 'rope' }> = [
      { tier: 2, col: floor % 2 === 0 ? 3 : 0, accessType: 'bridge' },
      { tier: 5, col: floor % 2 === 0 ? 0 : 3, accessType: 'rope' },
    ];

    const isProtectedTile = (t: TileType | undefined): boolean =>
      t === TileType.DUNGEON_TELEPORT ||
      t === TileType.DUNGEON_STAIRS_DOWN ||
      t === TileType.DUNGEON_ARENA_GATE ||
      t === TileType.PIT_HOLE;

    for (let vi = 0; vi < Math.min(vaultCount, candidateSpecs.length); vi++) {
      const spec = candidateSpecs[vi];
      const wb = wingBounds[spec.col];
      const tierTopY = spec.tier * tierHeight + 1;
      const tierFloorY = (spec.tier + 1) * tierHeight;
      if (tierFloorY >= bottomY - 2) continue;

      if (spec.accessType === 'bridge') {
        // Câmara suspensa isolada por um abismo de 4 tiles — exige Ponte ou Gancho
        const onRightSide = spec.col === 3;
        const vaultMinX = onRightSide ? cavernHalfW - 7 : -(cavernHalfW - 2);
        const vaultMaxX = onRightSide ? cavernHalfW - 2 : -(cavernHalfW - 7);
        const vaultFloorY = tierTopY + 5;
        const vaultCeilY = vaultFloorY - 4;
        const chasmStartX = onRightSide ? vaultMinX - 4 : vaultMaxX + 1;
        const chasmEndX = onRightSide ? vaultMinX - 1 : vaultMaxX + 4;

        // Abortar se houver tile crítico na área
        let blocked = false;
        for (let py = vaultCeilY; py <= vaultFloorY + 2 && !blocked; py++) {
          for (let px = Math.min(vaultMinX, chasmStartX) - 1; px <= Math.max(vaultMaxX, chasmEndX) + 1; px++) {
            if (isProtectedTile(tiles.get(`${px},${py}`))) {
              blocked = true;
              break;
            }
          }
        }
        if (blocked) continue;

        // Escavar abismo isolando a câmara (impede pulo simples sem ponte/gancho)
        for (let py = vaultCeilY; py <= tierFloorY - 1; py++) {
          for (let px = chasmStartX; px <= chasmEndX; px++) {
            tiles.delete(`${px},${py}`);
          }
        }
        // Limpar interior da câmara
        for (let py = vaultCeilY + 1; py < vaultFloorY; py++) {
          for (let px = vaultMinX; px <= vaultMaxX; px++) {
            tiles.delete(`${px},${py}`);
          }
        }
        // Construir chão, teto e parede traseira de bedrock da sala do cofre
        for (let px = vaultMinX; px <= vaultMaxX; px++) {
          tiles.set(`${px},${vaultFloorY}`, TileType.DUNGEON_BEDROCK);
          tiles.set(`${px},${vaultCeilY}`, TileType.DUNGEON_BEDROCK);
        }
        const backWallX = onRightSide ? vaultMaxX : vaultMinX;
        for (let py = vaultCeilY; py <= vaultFloorY; py++) {
          tiles.set(`${backWallX},${py}`, wallTile);
        }

        // Plataforma de lançamento do outro lado do abismo com âncoras de ponte
        const launchX = onRightSide ? chasmStartX - 1 : chasmEndX + 1;
        const vaultEdgeX = onRightSide ? vaultMinX : vaultMaxX;
        const anchorY = vaultFloorY - 1;
        tiles.set(`${launchX},${vaultFloorY}`, TileType.DUNGEON_BEDROCK);
        tiles.set(`${launchX + (onRightSide ? -1 : 1)},${vaultFloorY}`, TileType.DUNGEON_BEDROCK);
        tiles.delete(`${launchX},${anchorY}`);
        tiles.delete(`${launchX},${anchorY - 1}`);
        tiles.set(`${launchX},${anchorY}`, TileType.BRIDGE_ANCHOR);
        tiles.set(`${vaultEdgeX},${anchorY}`, TileType.BRIDGE_ANCHOR);

        const vaultIslId = islands.length;
        const lootX = Math.round((vaultMinX + vaultMaxX) * 0.5);
        const lootY = vaultFloorY - 1;
        islands.push({
          id: vaultIslId,
          cx: lootX,
          cy: lootY,
          radius: 3,
          bedrockX: lootX,
          bedrockY: vaultFloorY,
          isEntry: false,
          isExit: false,
          tileCoords: [],
        });

        anchors.push({ x: launchX, y: anchorY, islandId: vaultIslId });
        anchors.push({ x: vaultEdgeX, y: anchorY, islandId: vaultIslId });
        const voidTiles: Array<{ x: number; y: number }> = [];
        for (let px = chasmStartX; px <= chasmEndX; px++) {
          voidTiles.push({ x: px, y: vaultFloorY });
        }
        const spanId = `vault_bridge_t${spec.tier}_c${spec.col}`;
        bridgeSpans.push({
          id: spanId,
          islandA: vaultIslId,
          islandB: vaultIslId,
          ax: launchX,
          ay: anchorY,
          bx: vaultEdgeX,
          by: anchorY,
          voidTiles,
        });
        if (this.builtBridgeSpanKeys.has(`${wellId}|${floor}|${spanId}`)) {
          for (const vt of voidTiles) {
            tiles.set(`${vt.x},${vt.y}`, TileType.DUNGEON_BRIDGE);
          }
        }

        // Tesouros do Cofre + Bolsão de Ar para extração segura
        const loot1Key = `${lootX},${lootY}`;
        const loot2X = onRightSide ? lootX + 1 : lootX - 1;
        const loot2Key = `${loot2X},${lootY}`;
        if (!this.openedLootboxKeys.has(`${wellId}|${floor}|${loot1Key}`)) {
          tiles.set(loot1Key, TileType.LOOTBOX);
        }
        if (loot2X !== backWallX && !this.openedLootboxKeys.has(`${wellId}|${floor}|${loot2Key}`)) {
          tiles.set(loot2Key, TileType.LOOTBOX);
        }
        const airX = onRightSide ? vaultMinX + 1 : vaultMaxX - 1;
        if (airX !== lootX && airX !== loot2X) {
          tiles.set(`${airX},${lootY}`, TileType.AIR_POCKET);
        }

        vaults.push({
          id: `vault_${floor}_${vi}`,
          tier: spec.tier,
          col: spec.col,
          minX: vaultMinX,
          maxX: vaultMaxX,
          floorY: vaultFloorY,
          accessType: 'bridge',
          lootX,
          lootY,
        });
      } else {
        // Alcova elevada em chaminé vertical de 6 tiles — exige Corda ou Gancho para escalar
        const centerX = wb.centerX + (hash2D(floor, spec.tier * 13, floorSeed + 211) > 0.5 ? 1 : -1);
        const vaultMinX = Math.max(-(cavernHalfW - 2), centerX - 2);
        const vaultMaxX = Math.min(cavernHalfW - 2, centerX + 2);
        const vaultFloorY = tierTopY + 3; // Alto no teto da câmara (6 tiles acima do chão do tier)
        const vaultCeilY = tierTopY;
        const chimneyX = Math.round((vaultMinX + vaultMaxX) * 0.5);

        let blocked = false;
        for (let py = vaultCeilY; py <= tierFloorY - 1 && !blocked; py++) {
          for (let px = vaultMinX - 1; px <= vaultMaxX + 1; px++) {
            if (isProtectedTile(tiles.get(`${px},${py}`))) {
              blocked = true;
              break;
            }
          }
        }
        if (blocked) continue;

        // Limpar chaminé vertical abaixo da alcova (sem cordas/updrafts naturais)
        for (let py = vaultFloorY + 1; py <= tierFloorY - 1; py++) {
          for (let px = chimneyX - 1; px <= chimneyX + 1; px++) {
            tiles.delete(`${px},${py}`);
          }
        }
        // Limpar interior da alcova
        for (let py = vaultCeilY + 1; py < vaultFloorY; py++) {
          for (let px = vaultMinX; px <= vaultMaxX; px++) {
            tiles.delete(`${px},${py}`);
          }
        }
        // Chão da alcova com abertura central de 1 tile (entrada da chaminé de corda)
        for (let px = vaultMinX; px <= vaultMaxX; px++) {
          if (px === chimneyX) {
            tiles.set(`${px},${vaultFloorY}`, TileType.DUNGEON_BRIDGE);
          } else {
            tiles.set(`${px},${vaultFloorY}`, TileType.DUNGEON_BEDROCK);
          }
        }
        // Paredes laterais para evitar acesso lateral direto sem usar a chaminé
        for (let py = vaultCeilY + 1; py <= vaultFloorY; py++) {
          if (vaultMinX - 1 > -cavernHalfW) tiles.set(`${vaultMinX - 1},${py}`, wallTile);
          if (vaultMaxX + 1 < cavernHalfW) tiles.set(`${vaultMaxX + 1},${py}`, wallTile);
        }

        const lootX = vaultMinX;
        const lootY = vaultFloorY - 1;
        const loot2X = vaultMaxX;
        if (!this.openedLootboxKeys.has(`${wellId}|${floor}|${lootX},${lootY}`)) {
          tiles.set(`${lootX},${lootY}`, TileType.LOOTBOX);
        }
        if (!this.openedLootboxKeys.has(`${wellId}|${floor}|${loot2X},${lootY}`)) {
          tiles.set(`${loot2X},${lootY}`, TileType.LOOTBOX);
        }
        tiles.set(`${chimneyX},${lootY}`, TileType.OXYGEN_MUSHROOM);

        vaults.push({
          id: `vault_${floor}_${vi}`,
          tier: spec.tier,
          col: spec.col,
          minX: vaultMinX,
          maxX: vaultMaxX,
          floorY: vaultFloorY,
          accessType: 'rope',
          lootX,
          lootY,
        });
      }
    }

    return vaults;
  }

  /**
   * Patch 5.5 (TAREFA 7): Valida e repara a conectividade do andar (BFS + corredores + poços de descida)
   * garantindo que não existam becos sem saída e que a saída seja sempre alcançável a partir da entrada.
   */
  public validatePathways(
    tiles: Map<string, TileType>,
    cavernHalfW: number,
    cavernDepth: number,
    entryX: number,
    entryY: number,
    exitPadX: number,
    exitPadY: number,
    tierHeight: number,
    pitHoles: Array<{ x: number; y: number; tier: number }>,
    extractionVaults: ExtractionVaultInfo[]
  ): { valid: boolean; fixedCount: number } {
    const bottomY = cavernDepth - 1;
    let fixedCount = 0;

    const isPassable = (t: TileType | undefined): boolean => {
      if (t === undefined) return true;
      return (
        t === TileType.DUNGEON_VOID ||
        t === TileType.DUNGEON_BRIDGE ||
        t === TileType.WOOD_FLOOR ||
        t === TileType.PIT_HOLE ||
        t === TileType.WATER ||
        t === TileType.DEEP_WATER ||
        t === TileType.WATERFALL ||
        t === TileType.AIR_POCKET ||
        t === TileType.OXYGEN_MUSHROOM ||
        t === TileType.ROPE ||
        t === TileType.UPDRAFT ||
        t === TileType.LOOTBOX ||
        t === TileType.DUNGEON_TELEPORT ||
        t === TileType.DUNGEON_STAIRS_DOWN ||
        t === TileType.BRIDGE_ANCHOR ||
        t === TileType.DUNGEON_ARENA_GATE ||
        t === TileType.FERN ||
        t === TileType.TOXIC_HERB ||
        t === TileType.MOONFLOWER ||
        t === TileType.WILD_MUSHROOM ||
        t === TileType.THORN_SNAPPER ||
        t === TileType.FLOWER_BLUE ||
        t === TileType.FLOWER_RED ||
        t === TileType.TALL_GRASS ||
        t === TileType.BUSH ||
        t === TileType.CACTUS ||
        t === TileType.MEDICINAL_HERB ||
        t === TileType.DUNGEON_SPIKES ||
        t === TileType.DUNGEON_STALACTITE
      );
    };

    const isInVaultBounds = (x: number, y: number): boolean => {
      for (const v of extractionVaults) {
        if (x >= v.minX - 1 && x <= v.maxX + 1 && y >= v.floorY - 4 && y <= v.floorY) {
          return true;
        }
      }
      return false;
    };

    const canCarve = (x: number, y: number): boolean => {
      if (x <= -cavernHalfW || x >= cavernHalfW || y <= 0 || y >= bottomY) return false;
      if (isInVaultBounds(x, y)) return false;
      const cur = tiles.get(`${x},${y}`);
      if (
        cur === TileType.DUNGEON_ARENA_GATE ||
        cur === TileType.DUNGEON_TELEPORT ||
        cur === TileType.DUNGEON_STAIRS_DOWN
      ) {
        return false;
      }
      return true;
    };

    // 1. Garantir área livre acima da entrada e da saída
    for (const pt of [
      { x: entryX, y: entryY - 1 },
      { x: exitPadX, y: exitPadY - 1 },
    ]) {
      if (!isPassable(tiles.get(`${pt.x},${pt.y}`)) && canCarve(pt.x, pt.y)) {
        tiles.delete(`${pt.x},${pt.y}`);
        fixedCount++;
      }
    }

    // 2. Garantir corredores horizontais livres através dos pilares [-16, 0, 16] em todos os 8 níveis
    const pillarXs = [-16, 0, 16];
    for (let tier = 0; tier < 8; tier++) {
      const botY = tier === 7 ? bottomY - 1 : (tier + 1) * tierHeight - 1;
      for (const px of pillarXs) {
        let openHeight = 0;
        for (let wy = botY - 2; wy <= botY; wy++) {
          if (isPassable(tiles.get(`${px},${wy}`))) openHeight++;
        }
        if (openHeight < 3) {
          for (let wy = botY - 2; wy <= botY; wy++) {
            if (!isPassable(tiles.get(`${px},${wy}`)) && canCarve(px, wy)) {
              tiles.delete(`${px},${wy}`);
              fixedCount++;
            }
          }
        }
      }
    }

    // 3. Garantir que todo poço de descida (PIT_HOLE) tenha espaço livre + corda/updraft de retorno (sem becos sem saída)
    for (const pit of pitHoles) {
      // Garantir boca do poço aberta acima e abaixo
      for (let dy = -2; dy <= 2; dy++) {
        const py = pit.y + dy;
        if (py <= 1 || py >= bottomY) continue;
        if (dy === 0) {
          const cur = tiles.get(`${pit.x},${py}`);
          if (cur !== TileType.PIT_HOLE && cur !== TileType.DUNGEON_BRIDGE && canCarve(pit.x, py)) {
            tiles.set(`${pit.x},${py}`, TileType.PIT_HOLE);
            fixedCount++;
          }
        } else if (!isPassable(tiles.get(`${pit.x},${py}`)) && canCarve(pit.x, py)) {
          tiles.delete(`${pit.x},${py}`);
          fixedCount++;
        }
      }

      // Verificar se existe meio de subida (ROPE ou UPDRAFT) próximo ao fosso
      let hasEscapeClimb = false;
      const climbBottom = Math.min(bottomY - 1, pit.y + tierHeight - 2);
      for (let ox = -2; ox <= 2 && !hasEscapeClimb; ox++) {
        let climbCount = 0;
        for (let wy = pit.y + 1; wy <= climbBottom; wy++) {
          const t = tiles.get(`${pit.x + ox},${wy}`);
          if (t === TileType.ROPE || t === TileType.UPDRAFT) climbCount++;
        }
        if (climbCount >= Math.max(3, Math.floor((climbBottom - pit.y) * 0.6))) {
          hasEscapeClimb = true;
        }
      }
      if (!hasEscapeClimb) {
        const ropeX = Math.max(-(cavernHalfW - 2), Math.min(cavernHalfW - 2, pit.x - 1));
        for (let wy = pit.y + 1; wy <= climbBottom; wy++) {
          const rk = `${ropeX},${wy}`;
          const cur = tiles.get(rk);
          if (cur === undefined || cur === TileType.DUNGEON_VOID || (!isPassable(cur) && canCarve(ropeX, wy))) {
            tiles.set(rk, TileType.ROPE);
            fixedCount++;
          }
        }
      }
    }

    // 4. BFS de alcançabilidade da Entrada (entryX, entryY) até a Saída (exitPadX, exitPadY)
    const runReachabilityBFS = (): Set<string> => {
      const visited = new Set<string>();
      const startKey = `${entryX},${entryY}`;
      const queue: Array<{ x: number; y: number }> = [{ x: entryX, y: entryY }];
      visited.add(startKey);
      let head = 0;
      const dirs = [
        { dx: 1, dy: 0 },
        { dx: -1, dy: 0 },
        { dx: 0, dy: 1 },
        { dx: 0, dy: -1 },
      ];
      while (head < queue.length) {
        const cur = queue[head++];
        for (const d of dirs) {
          const nx = cur.x + d.dx;
          const ny = cur.y + d.dy;
          if (nx <= -cavernHalfW || nx >= cavernHalfW || ny <= 0 || ny >= bottomY) continue;
          const nk = `${nx},${ny}`;
          if (visited.has(nk)) continue;
          if (!isPassable(tiles.get(nk))) continue;
          visited.add(nk);
          queue.push({ x: nx, y: ny });
        }
      }
      return visited;
    };

    let visited = runReachabilityBFS();
    const exitKey = `${exitPadX},${exitPadY}`;
    if (!visited.has(exitKey)) {
      // Encontrar o tile alcançável mais próximo da saída e escavar corredor + poço com corda
      let bestX = entryX;
      let bestY = entryY;
      let bestDist = Infinity;
      for (const k of visited) {
        const [sx, sy] = k.split(',').map(Number);
        const dist = Math.abs(sx - exitPadX) + Math.abs(sy - exitPadY);
        if (dist < bestDist) {
          bestDist = dist;
          bestX = sx;
          bestY = sy;
        }
      }
      let cx = bestX;
      let cy = bestY;
      const dirY = exitPadY >= cy ? 1 : -1;
      while (cy !== exitPadY) {
        cy += dirY;
        if (canCarve(cx, cy)) {
          tiles.set(`${cx},${cy}`, TileType.ROPE);
          fixedCount++;
        }
      }
      const dirX = exitPadX >= cx ? 1 : -1;
      while (cx !== exitPadX) {
        cx += dirX;
        if (!isPassable(tiles.get(`${cx},${cy}`)) && canCarve(cx, cy)) {
          tiles.delete(`${cx},${cy}`);
          fixedCount++;
        }
        if (cy - 1 > 0 && !isPassable(tiles.get(`${cx},${cy - 1}`)) && canCarve(cx, cy - 1)) {
          tiles.delete(`${cx},${cy - 1}`);
          fixedCount++;
        }
      }
      visited = runReachabilityBFS();
    }

    return { valid: visited.has(exitKey), fixedCount };
  }

  public getTile(wellId: string, floor: number, wx: number, wy: number): TileType {
    const rx = Math.round(wx);
    const ry = Math.round(wy);
    const tileKey = `${wellId}|${floor}|${rx},${ry}`;
    const crumble = this.crumblingPlatforms.get(tileKey);
    if (crumble?.state === 'broken') {
      return TileType.DUNGEON_VOID;
    }
    const fallingStalactite = this.activeFallingStalactites.get(tileKey);
    if (fallingStalactite && (fallingStalactite.state === 'falling' || fallingStalactite.state === 'broken')) {
      return TileType.DUNGEON_VOID;
    }
    const layout = this.getFloorLayout(wellId, floor);
    const base = layout.tiles.get(`${rx},${ry}`) ?? TileType.DUNGEON_VOID;
    if (
      base !== TileType.DUNGEON_VOID &&
      base !== TileType.DUNGEON_BRIDGE &&
      base !== TileType.DUNGEON_ARENA_GATE &&
      base !== TileType.DUNGEON_STAIRS_DOWN &&
      base !== TileType.DUNGEON_TELEPORT &&
      base !== TileType.AIR_POCKET &&
      base !== TileType.LOOTBOX &&
      base !== TileType.OXYGEN_MUSHROOM &&
      base !== TileType.ROPE &&
      base !== TileType.UPDRAFT &&
      base !== TileType.WATER &&
      base !== TileType.DEEP_WATER &&
      base !== TileType.WATERFALL &&
      base !== TileType.DUNGEON_SPIKES &&
      base !== TileType.DUNGEON_STALACTITE &&
      (this.frozenFloorTiles.get(tileKey) ?? 0) > 0
    ) {
      return TileType.SNOW_GROUND;
    }
    return base;
  }

  public isOneWayPlatform(wellId: string, floor: number, wx: number, wy: number): boolean {
    const tile = this.getTile(wellId, floor, wx, wy);
    return tile === TileType.DUNGEON_BRIDGE || tile === TileType.WOOD_FLOOR;
  }

  public isPitHoleAt(wellId: string, floor: number, wx: number, wy: number): boolean {
    return this.getTile(wellId, floor, wx, wy) === TileType.PIT_HOLE;
  }

  public isNearAirPocket(wellId: string, floor: number, wx: number, wy: number, radius: number = 1): boolean {
    if (!wellId || floor <= 0) return false;
    const rx = Math.round(wx);
    const ry = Math.round(wy);
    for (let oy = -radius; oy <= radius; oy++) {
      for (let ox = -radius; ox <= radius; ox++) {
        if (this.getTile(wellId, floor, rx + ox, ry + oy) === TileType.AIR_POCKET) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Patch 5.2 Etapa B.5: Localiza o Bolsão de Ar mais próximo do jogador no andar para alinhamento visual com a barra de O2.
   */
  public getNearestAirPocket(
    wellId: string,
    floor: number,
    wx: number,
    wy: number
  ): { x: number; y: number; dist: number; dx: number; dy: number; totalOnFloor: number } | null {
    if (!wellId || floor <= 0) return null;
    const layout = this.getFloorLayout(wellId, floor);
    let best: { x: number; y: number; dist: number; dx: number; dy: number } | null = null;
    let totalOnFloor = 0;
    for (const [coord, tile] of layout.tiles.entries()) {
      if (tile !== TileType.AIR_POCKET) continue;
      totalOnFloor++;
      const [xs, ys] = coord.split(',');
      const ax = parseInt(xs, 10);
      const ay = parseInt(ys, 10);
      const dx = ax - wx;
      const dy = ay - wy;
      const dist = Math.hypot(dx, dy);
      if (!best || dist < best.dist) {
        best = { x: ax, y: ay, dist, dx, dy };
      }
    }
    if (!best) return null;
    return { ...best, totalOnFloor };
  }

  public isSolidBlock(wellId: string, floor: number, wx: number, wy: number): boolean {
    const rx = Math.round(wx);
    const ry = Math.round(wy);
    const { cavernHalfW, cavernDepth } = this.getFloorDimensions(floor);
    if (rx < -cavernHalfW || rx > cavernHalfW || ry < 0 || ry >= cavernDepth) {
      return true;
    }
    const tile = this.getTile(wellId, floor, rx, ry);
    if (
      tile === TileType.DUNGEON_VOID ||
      tile === TileType.DUNGEON_BRIDGE ||
      tile === TileType.WOOD_FLOOR ||
      tile === TileType.PIT_HOLE ||
      tile === TileType.WATER ||
      tile === TileType.DEEP_WATER ||
      tile === TileType.WATERFALL ||
      tile === TileType.AIR_POCKET ||
      tile === TileType.OXYGEN_MUSHROOM ||
      tile === TileType.ROPE ||
      tile === TileType.UPDRAFT ||
      tile === TileType.LOOTBOX ||
      tile === TileType.DUNGEON_TELEPORT ||
      tile === TileType.DUNGEON_STAIRS_DOWN ||
      tile === TileType.BRIDGE_ANCHOR ||
      tile === TileType.FERN ||
      tile === TileType.TOXIC_HERB ||
      tile === TileType.MOONFLOWER ||
      tile === TileType.WILD_MUSHROOM ||
      tile === TileType.THORN_SNAPPER ||
      tile === TileType.FLOWER_BLUE ||
      tile === TileType.FLOWER_RED ||
      tile === TileType.TALL_GRASS ||
      tile === TileType.BUSH ||
      tile === TileType.CACTUS ||
      tile === TileType.DUNGEON_SPIKES ||
      tile === TileType.DUNGEON_STALACTITE
    ) {
      return false;
    }
    if (tile === TileType.DUNGEON_ARENA_GATE) {
      if (this.isBossGateTile(wellId, floor, rx, ry)) {
        return this.isBossGateClosed(wellId, floor);
      }
      return this.isArenaLocked(wellId, floor);
    }
    return true;
  }

  public isWaterAt(wellId: string, floor: number, wx: number, wy: number): boolean {
    const tile = this.getTile(wellId, floor, wx, wy);
    return tile === TileType.WATER || tile === TileType.DEEP_WATER || tile === TileType.WATERFALL;
  }

  public isWaterfallAt(wellId: string, floor: number, wx: number, wy: number): boolean {
    return this.getTile(wellId, floor, wx, wy) === TileType.WATERFALL;
  }

  public isSlipperyAt(wellId: string, floor: number, wx: number, wy: number): boolean {
    const tile = this.getTile(wellId, floor, wx, wy);
    return tile === TileType.SNOW_GROUND || tile === TileType.SNOW_DRIFT || tile === TileType.ICE_CRYSTAL;
  }

  public isFragileFirePlatform(wellId: string, floor: number, wx: number, wy: number): boolean {
    const rx = Math.round(wx);
    const ry = Math.round(wy);
    const { cavernHalfW, cavernDepth } = this.getFloorDimensions(floor);
    if (rx <= -cavernHalfW || rx >= cavernHalfW || ry <= 4 || ry >= cavernDepth - 1) return false;
    const tile = this.getTile(wellId, floor, rx, ry);
    // Plataforma quebrável universal (DRY_LEAVES) funciona em qualquer andar (útil também no Editor de Dungeon)
    if (tile === TileType.DRY_LEAVES) return true;
    const biome = getDungeonBiomeForFloor(floor);
    if (biome.id !== 'poco_vulcao' && biome.id !== 'poco_rubi') return false;
    return tile === TileType.MOUNTAIN_PEAK || tile === TileType.CAVE_FLOOR;
  }

  public isTileCracking(wellId: string, floor: number, wx: number, wy: number): boolean {
    const key = `${wellId}|${floor}|${Math.round(wx)},${Math.round(wy)}`;
    return this.crumblingPlatforms.get(key)?.state === 'cracking';
  }

  public triggerCrumble(wellId: string, floor: number, wx: number, wy: number, gripTier: number = 0): boolean {
    if (!this.isFragileFirePlatform(wellId, floor, wx, wy)) return false;
    const rx = Math.round(wx);
    const ry = Math.round(wy);
    const key = `${wellId}|${floor}|${rx},${ry}`;
    if (this.crumblingPlatforms.has(key)) return false;
    this.crumblingPlatforms.set(key, {
      state: 'cracking',
      timerSec: 0.85 + Math.max(0, gripTier) * 0.35,
    });
    return true;
  }

  public tickCrumblingPlatforms(dt: number): boolean {
    if (this.crumblingPlatforms.size === 0 || dt <= 0) return false;
    let changed = false;
    for (const [key, entry] of Array.from(this.crumblingPlatforms.entries())) {
      entry.timerSec -= dt;
      if (entry.timerSec <= 0) {
        if (entry.state === 'cracking') {
          entry.state = 'broken';
          entry.timerSec = 4.2;
          changed = true;
        } else {
          this.crumblingPlatforms.delete(key);
          changed = true;
        }
      }
    }
    return changed;
  }

  /**
   * Patch 5.1 Etapa C (C.6): Bosses de Gelo congelam o chão da arena tornando-o escorregadio.
   */
  public freezeArenaZone(
    wellId: string,
    floor: number,
    cx: number,
    cy: number,
    radius: number = 5,
    durationSec: number = 9.5
  ): number {
    const rx = Math.round(cx);
    const ry = Math.round(cy);
    const r = Math.max(2, Math.round(radius));
    let frozenCount = 0;
    for (let oy = -2; oy <= 3; oy++) {
      for (let ox = -r; ox <= r; ox++) {
        const tx = rx + ox;
        const ty = ry + oy;
        if (!this.isSolidBlock(wellId, floor, tx, ty)) continue;
        // Congela principalmente blocos de superfície caminhável (ar ou não-sólido acima)
        if (this.isSolidBlock(wellId, floor, tx, ty - 1)) continue;
        const key = `${wellId}|${floor}|${tx},${ty}`;
        const prev = this.frozenFloorTiles.get(key) ?? 0;
        if (prev <= 0.1) frozenCount++;
        this.frozenFloorTiles.set(key, Math.max(prev, durationSec));
      }
    }
    return frozenCount;
  }

  public tickFrozenTiles(dt: number): boolean {
    if (this.frozenFloorTiles.size === 0 || dt <= 0) return false;
    let thawed = false;
    for (const [key, rem] of Array.from(this.frozenFloorTiles.entries())) {
      const next = rem - dt;
      if (next <= 0) {
        this.frozenFloorTiles.delete(key);
        thawed = true;
      } else {
        this.frozenFloorTiles.set(key, next);
      }
    }
    return thawed;
  }

  public isSpikesAt(wellId: string, floor: number, wx: number, wy: number): boolean {
    return this.getTile(wellId, floor, wx, wy) === TileType.DUNGEON_SPIKES;
  }

  public isStalactiteAt(wellId: string, floor: number, wx: number, wy: number): boolean {
    return this.getTile(wellId, floor, wx, wy) === TileType.DUNGEON_STALACTITE;
  }

  /**
   * Patch 5.5 (TAREFA 8): Detecta estalactites diretamente acima do jogador e inicia tremor (telegraph) antes da queda.
   */
  public checkAndTriggerStalactites(
    wellId: string,
    floor: number,
    playerX: number,
    playerY: number
  ): { triggered: boolean; x: number; y: number } {
    const px = Math.floor(playerX + 0.5);
    const py = Math.floor(playerY + 0.5);
    for (let ox = -1; ox <= 1; ox++) {
      const tx = px + ox;
      for (let oy = 1; oy <= 8; oy++) {
        const ty = py - oy;
        if (ty <= 0) break;
        const t = this.getTile(wellId, floor, tx, ty);
        if (t === TileType.DUNGEON_STALACTITE) {
          const key = `${wellId}|${floor}|${tx},${ty}`;
          if (!this.activeFallingStalactites.has(key)) {
            this.activeFallingStalactites.set(key, {
              wellId,
              floor,
              x: tx,
              originY: ty,
              y: ty,
              vy: 0,
              state: 'shaking',
              timerSec: 0.42,
              hitPlayer: false,
            });
            return { triggered: true, x: tx, y: ty };
          }
          break;
        }
        if (this.isSolidBlock(wellId, floor, tx, ty)) {
          break;
        }
      }
    }
    return { triggered: false, x: 0, y: 0 };
  }

  /**
   * Patch 5.5 (TAREFA 8): Atualiza queda física das estalactites e checa impacto com o jogador ou o solo.
   */
  public tickFallingStalactites(
    dt: number,
    wellId: string,
    floor: number,
    playerX: number,
    playerY: number
  ): { changedVisual: boolean; playerHit: boolean; hitX: number; hitY: number } {
    if (this.activeFallingStalactites.size === 0 || dt <= 0) {
      return { changedVisual: false, playerHit: false, hitX: 0, hitY: 0 };
    }
    let changedVisual = false;
    let playerHit = false;
    let hitX = 0;
    let hitY = 0;

    for (const [key, s] of Array.from(this.activeFallingStalactites.entries())) {
      if (s.wellId !== wellId || s.floor !== floor) continue;
      if (s.state === 'shaking') {
        s.timerSec -= dt;
        if (s.timerSec <= 0) {
          s.state = 'falling';
          s.vy = 2.5;
          changedVisual = true;
        }
      } else if (s.state === 'falling') {
        s.vy = Math.min(22, s.vy + 26 * dt);
        s.y += s.vy * dt;

        // Colisão com o jogador
        if (!s.hitPlayer && Math.abs(s.x - playerX) < 0.72 && Math.abs(s.y - playerY) < 0.85) {
          s.hitPlayer = true;
          s.state = 'broken';
          s.timerSec = 10.0;
          playerHit = true;
          hitX = s.x;
          hitY = s.y;
          changedVisual = true;
          continue;
        }

        // Impacto com piso sólido ou fundo da caverna
        const hitRow = Math.floor(s.y + 0.55);
        if (this.isSolidBlock(wellId, floor, s.x, hitRow)) {
          s.state = 'broken';
          s.timerSec = 10.0;
          changedVisual = true;
        }
      } else if (s.state === 'broken') {
        s.timerSec -= dt;
        if (s.timerSec <= 0) {
          this.activeFallingStalactites.delete(key);
          changedVisual = true;
        }
      }
    }

    return { changedVisual, playerHit, hitX, hitY };
  }

  public clearFloorTransientEffects(): void {
    this.crumblingPlatforms.clear();
    this.frozenFloorTiles.clear();
    this.activeFallingStalactites.clear();
  }

  public isWalkable(wellId: string, floor: number, wx: number, wy: number): boolean {
    const rx = Math.round(wx);
    const ry = Math.round(wy);
    return (
      !this.isSolidBlock(wellId, floor, rx, ry) &&
      (this.isSolidBlock(wellId, floor, rx, ry + 1) || this.isOneWayPlatform(wellId, floor, rx, ry + 1))
    );
  }

  /**
   * A.5: Regra do Bedrock — não pode quebrar DUNGEON_BEDROCK, Âncoras, Portais, Escadas, Portões de Arena
   * nem o último bloco restante da ilha.
   */
  public canBreakTile(
    wellId: string,
    floor: number,
    wx: number,
    wy: number
  ): { allowed: boolean; reason?: string } {
    const rx = Math.round(wx);
    const ry = Math.round(wy);
    const key = `${rx},${ry}`;
    const layout = this.getFloorLayout(wellId, floor);
    const tile = layout.tiles.get(key);
    if (!tile || tile === TileType.DUNGEON_VOID) {
      return { allowed: false, reason: 'Não há bloco sólido neste ponto da caverna.' };
    }
    if (
      (rx === layout.exitPadX && (ry === layout.exitPadY || ry === layout.exitPadY + 1)) ||
      (rx === layout.entryX && (ry === layout.entryY || ry === layout.entryY + 1))
    ) {
      return { allowed: false, reason: 'Plataformas de entrada e saída são estruturalmente protegidas!' };
    }
    if (
      tile === TileType.DUNGEON_BEDROCK ||
      tile === TileType.BRIDGE_ANCHOR ||
      tile === TileType.DUNGEON_TELEPORT ||
      tile === TileType.DUNGEON_STAIRS_DOWN ||
      tile === TileType.DUNGEON_ARENA_GATE ||
      tile === TileType.AIR_POCKET ||
      tile === TileType.ROPE ||
      tile === TileType.UPDRAFT ||
      tile === TileType.LOOTBOX ||
      tile === TileType.WATERFALL ||
      (layout.isBossArena && (tile === TileType.STONE_WALL || tile === TileType.CAVE_WALL))
    ) {
      return { allowed: false, reason: 'Bedrock, estruturas de núcleo e paredes da Arena são indestrutíveis!' };
    }
    const islId = layout.tileIslandMap.get(key);
    if (islId !== undefined) {
      const isl = layout.islands[islId];
      let remaining = 0;
      for (const c of isl.tileCoords) {
        if (!this.brokenTileKeys.has(`${wellId}|${floor}|${c}`)) remaining++;
      }
      if (remaining <= 2) {
        return { allowed: false, reason: 'Bedrock: não é possível quebrar o último bloco da ilha!' };
      }
    }
    return { allowed: true };
  }

  public breakDungeonTile(wellId: string, floor: number, wx: number, wy: number): { success: boolean; reason?: string } {
    const check = this.canBreakTile(wellId, floor, wx, wy);
    if (!check.allowed) return { success: false, reason: check.reason };
    const rx = Math.round(wx);
    const ry = Math.round(wy);
    this.brokenTileKeys.add(`${wellId}|${floor}|${rx},${ry}`);
    this.floorCache.delete(`${wellId}|${floor}`);
    return { success: true };
  }

  /**
   * A.5: Pontes só podem ser construídas em vãos válidos entre duas Âncoras de borda.
   */
  public findBridgeSpanForTile(wellId: string, floor: number, wx: number, wy: number): BridgeSpan | null {
    const rx = Math.round(wx);
    const ry = Math.round(wy);
    const layout = this.getFloorLayout(wellId, floor);

    for (const span of layout.bridgeSpans) {
      const spanKey = `${wellId}|${floor}|${span.id}`;
      if (this.builtBridgeSpanKeys.has(spanKey)) continue;

      if ((span.ax === rx && span.ay === ry) || (span.bx === rx && span.by === ry)) {
        return span;
      }
      for (const vt of span.voidTiles) {
        if (Math.hypot(vt.x - rx, vt.y - ry) <= 1.15) {
          return span;
        }
      }
    }
    return null;
  }

  public buildBridgeAt(
    wellId: string,
    floor: number,
    wx: number,
    wy: number
  ): { success: boolean; span?: BridgeSpan; reason?: string } {
    const span = this.findBridgeSpanForTile(wellId, floor, wx, wy);
    if (!span) {
      return {
        success: false,
        reason: 'Sem âncoras adjacentes para ponte fixa.',
      };
    }
    this.builtBridgeSpanKeys.add(`${wellId}|${floor}|${span.id}`);
    this.floorCache.delete(`${wellId}|${floor}`);
    return { success: true, span };
  }

  /**
   * Patch 5.1 Etapa A.3 + Patch 5.2 Etapa B.6:
   * Constrói ponte One-Way sem restrição excessiva de âncoras pré-geradas:
   * Se visualmente há espaço livre entre dois lados sólidos (1..maxSpan tiles), estende a ponte inteira entre eles.
   * Caso contrário, permite estender uma ponte livre a partir da borda atual.
   */
  public placeSpanningBridge(
    wellId: string,
    floor: number,
    playerX: number,
    playerY: number,
    dir: 1 | -1 = 1,
    targetX?: number,
    targetY?: number,
    maxSpan: number = 12
  ): { success: boolean; placed: number; anchoredBothSides: boolean; anchorStartX: number; anchorEndX: number; bridgeY: number; reason?: string } {
    const { cavernHalfW, cavernDepth } = this.getFloorDimensions(floor);
    const isBridgeableSpace = (x: number, y: number): boolean => {
      if (x <= -cavernHalfW || x >= cavernHalfW || y <= 1 || y >= cavernDepth - 1) return false;
      if (this.isSolidBlock(wellId, floor, x, y)) return false;
      const t = this.getTile(wellId, floor, x, y);
      return (
        t === TileType.DUNGEON_VOID ||
        t === TileType.PIT_HOLE ||
        t === TileType.WATER ||
        t === TileType.DEEP_WATER ||
        t === TileType.WATERFALL ||
        t === TileType.UPDRAFT
      );
    };

    const isSolidAnchorSide = (x: number, y: number): boolean => {
      return this.isSolidBlock(wellId, floor, x, y) || this.isOneWayPlatform(wellId, floor, x, y);
    };

    const findSpanOnRow = (seedX: number, rowY: number): { minX: number; maxX: number } | null => {
      if (rowY <= 1 || rowY >= cavernDepth - 1) return null;
      // Localizar um tile de espaço livre próximo ao seedX
      let openX: number | null = null;
      if (isBridgeableSpace(seedX, rowY)) {
        openX = seedX;
      } else {
        for (let step = 1; step <= 2; step++) {
          if (isBridgeableSpace(seedX + dir * step, rowY)) {
            openX = seedX + dir * step;
            break;
          }
          if (isBridgeableSpace(seedX - dir * step, rowY)) {
            openX = seedX - dir * step;
            break;
          }
        }
      }
      if (openX === null) return null;

      // Expandir para esquerda e direita até encontrar bordas sólidas
      let leftX = openX;
      while (leftX - 1 > -cavernHalfW && isBridgeableSpace(leftX - 1, rowY) && openX - (leftX - 1) < maxSpan) {
        leftX--;
      }
      let rightX = openX;
      while (rightX + 1 < cavernHalfW && isBridgeableSpace(rightX + 1, rowY) && rightX + 1 - leftX < maxSpan) {
        rightX++;
      }

      const spanLen = rightX - leftX + 1;
      if (spanLen < 1 || spanLen > maxSpan) return null;
      if (isSolidAnchorSide(leftX - 1, rowY) && isSolidAnchorSide(rightX + 1, rowY)) {
        return { minX: leftX, maxX: rightX };
      }
      return null;
    };

    // Testar linhas candidatas ao nível dos pés do jogador, do alvo e da linha do corpo
    const candidateSeeds: Array<[number, number]> = [];
    if (targetX !== undefined && targetY !== undefined) {
      candidateSeeds.push([Math.round(targetX), Math.round(targetY)]);
      candidateSeeds.push([Math.round(targetX), Math.round(targetY) + 1]);
    }
    candidateSeeds.push([Math.round(playerX) + dir, Math.round(playerY) + 1]);
    candidateSeeds.push([Math.round(playerX), Math.round(playerY) + 1]);
    candidateSeeds.push([Math.round(playerX) + dir, Math.round(playerY)]);

    for (const [sx, sy] of candidateSeeds) {
      const span = findSpanOnRow(sx, sy);
      if (span) {
        let placed = 0;
        for (let bx = span.minX; bx <= span.maxX; bx++) {
          const key = `${wellId}|${floor}|${bx},${sy}`;
          if (!this.placedOneWayBridgeKeys.has(key)) {
            this.placedOneWayBridgeKeys.add(key);
            placed++;
          }
        }
        if (placed > 0) {
          this.floorCache.delete(`${wellId}|${floor}`);
          return {
            success: true,
            placed,
            anchoredBothSides: true,
            anchorStartX: span.minX,
            anchorEndX: span.maxX,
            bridgeY: sy,
          };
        }
      }
    }

    // Fallback generoso: ponte livre de 3 tiles à frente no nível dos pés (ou corpo)
    const fallbackRows = [Math.round(playerY) + 1, Math.round(playerY)];
    for (const fy of fallbackRows) {
      const freeStartX = Math.round(playerX) + dir;
      const freeRes = this.placeOneWayBridge(wellId, floor, freeStartX, fy, 3, dir);
      if (freeRes.success) {
        return {
          success: true,
          placed: freeRes.placed,
          anchoredBothSides: false,
          anchorStartX: freeStartX,
          anchorEndX: freeStartX + (freeRes.placed - 1) * dir,
          bridgeY: fy,
        };
      }
    }

    return {
      success: false,
      placed: 0,
      anchoredBothSides: false,
      anchorStartX: Math.round(playerX),
      anchorEndX: Math.round(playerX),
      bridgeY: Math.round(playerY) + 1,
      reason: 'Não há espaço livre à frente ou entre blocos sólidos para construir a Ponte One-Way.',
    };
  }

  /**
   * Patch 5.1 Etapa A.3: Constrói uma ponte horizontal "One-Way" livre (atravessável de baixo para cima e com S para baixo).
   */
  public placeOneWayBridge(
    wellId: string,
    floor: number,
    startX: number,
    startY: number,
    width: number = 3,
    dir: 1 | -1 = 1
  ): { success: boolean; placed: number; reason?: string } {
    const rx = Math.round(startX);
    const ry = Math.round(startY);
    const { cavernHalfW, cavernDepth } = this.getFloorDimensions(floor);
    if (ry <= 1 || ry >= cavernDepth - 1) {
      return { success: false, placed: 0, reason: 'Altura inválida para construir ponte One-Way.' };
    }
    const layout = this.getFloorLayout(wellId, floor);
    let placed = 0;
    for (let i = 0; i < width; i++) {
      const bx = rx + i * dir;
      if (bx <= -cavernHalfW || bx >= cavernHalfW) break;
      if (this.isSolidBlock(wellId, floor, bx, ry)) break;
      const coord = `${bx},${ry}`;
      const existing = layout.tiles.get(coord);
      if (
        existing &&
        existing !== TileType.DUNGEON_VOID &&
        existing !== TileType.PIT_HOLE &&
        existing !== TileType.WATER &&
        existing !== TileType.DEEP_WATER &&
        existing !== TileType.WATERFALL &&
        existing !== TileType.UPDRAFT
      ) {
        continue;
      }
      const key = `${wellId}|${floor}|${coord}`;
      if (!this.placedOneWayBridgeKeys.has(key)) {
        this.placedOneWayBridgeKeys.add(key);
        placed++;
      }
    }
    if (placed === 0) {
      return { success: false, placed: 0, reason: 'Não há espaço livre ao lado para estender a Ponte One-Way.' };
    }
    this.floorCache.delete(`${wellId}|${floor}`);
    return { success: true, placed };
  }

  /**
   * Patch 5.2 Etapa B.2: Grappling Hook com Raycast 2D (DDA) —
   * Lança um raio a partir do centro do jogador na direção clicada e PARA no primeiro bloco sólido
   * encontrado (nunca atravessando paredes!). Calcula a posição final de parada do jogador
   * rente à face atingida do bloco, garantindo AABB 100% livre de colisão.
   */
  public validateGrappleTarget(
    wellId: string,
    floor: number,
    fromRenderX: number,
    fromRenderY: number,
    toX: number,
    toY: number,
    maxDist: number = MAX_GRAPPLE_DISTANCE
  ): {
    valid: boolean;
    dist: number;
    resolvedX?: number;
    resolvedY?: number;
    hookX?: number;
    hookY?: number;
    hitBlockX?: number;
    hitBlockY?: number;
    reason?: string;
  } {
    const ox = fromRenderX + 0.5;
    const oy = fromRenderY + 0.52;
    const txCenter = toX + 0.5;
    const tyCenter = toY + 0.5;
    const rawDx = txCenter - ox;
    const rawDy = tyCenter - oy;
    const rawDist = Math.hypot(rawDx, rawDy);

    if (rawDist < 0.75) {
      return { valid: false, dist: rawDist, reason: 'Clique mais longe para disparar o Grappling Hook.' };
    }

    const dirX = rawDx / rawDist;
    const dirY = rawDy / rawDist;
    const rayLimit = Math.min(maxDist, Math.max(rawDist + 0.65, Math.min(maxDist, rawDist + 2.5)));

    // Verifica se o AABB do jogador na posição (rx, ry) não intersecta nenhum bloco sólido
    const isPlayerAabbClear = (rx: number, ry: number): boolean => {
      const halfW = 0.28;
      const cx = rx + 0.5;
      const lCol = Math.floor(cx - halfW + 0.01);
      const rCol = Math.floor(cx + halfW - 0.01);
      const tRow = Math.floor(ry + 0.16);
      const bRow = Math.floor(ry + 0.94);
      for (let r = tRow; r <= bRow; r++) {
        for (let c = lCol; c <= rCol; c++) {
          if (this.isSolidBlock(wellId, floor, c, r)) return false;
        }
      }
      return true;
    };

    // Grid DDA (Amanatides & Woo) preciso para achar a primeira face sólida atingida
    let curTileX = Math.floor(ox);
    let curTileY = Math.floor(oy);
    const stepX = dirX > 0 ? 1 : dirX < 0 ? -1 : 0;
    const stepY = dirY > 0 ? 1 : dirY < 0 ? -1 : 0;
    const tDeltaX = dirX !== 0 ? Math.abs(1 / dirX) : Infinity;
    const tDeltaY = dirY !== 0 ? Math.abs(1 / dirY) : Infinity;
    let tMaxX =
      dirX > 0
        ? (curTileX + 1 - ox) * tDeltaX
        : dirX < 0
        ? (ox - curTileX) * tDeltaX
        : Infinity;
    let tMaxY =
      dirY > 0
        ? (curTileY + 1 - oy) * tDeltaY
        : dirY < 0
        ? (oy - curTileY) * tDeltaY
        : Infinity;

    let lastSafeRenderX = fromRenderX;
    let lastSafeRenderY = fromRenderY;
    let tCur = 0;
    let hitFound = false;
    let hitNormalX = 0;
    let hitNormalY = 0;
    let hitBlockX = curTileX;
    let hitBlockY = curTileY;
    let hitDist = 0;
    let hitOneWay = false;

    const maxSteps = Math.ceil(rayLimit * 3) + 12;
    for (let s = 0; s < maxSteps; s++) {
      if (tMaxX < tMaxY) {
        tCur = tMaxX;
        tMaxX += tDeltaX;
        curTileX += stepX;
        hitNormalX = -stepX;
        hitNormalY = 0;
      } else {
        tCur = tMaxY;
        tMaxY += tDeltaY;
        curTileY += stepY;
        hitNormalX = 0;
        hitNormalY = -stepY;
      }

      if (tCur > rayLimit) break;

      const sampleX = ox + dirX * Math.max(0, tCur - 0.12);
      const sampleY = oy + dirY * Math.max(0, tCur - 0.12);
      const candRx = sampleX - 0.5;
      const candRy = sampleY - 0.52;
      if (isPlayerAabbClear(candRx, candRy)) {
        lastSafeRenderX = candRx;
        lastSafeRenderY = candRy;
      }

      if (this.isSolidBlock(wellId, floor, curTileX, curTileY)) {
        hitFound = true;
        hitBlockX = curTileX;
        hitBlockY = curTileY;
        hitDist = tCur;
        break;
      }

      // Se o jogador mirou diretamente numa Ponte One-Way ou Âncora desobstruída, permite prender nela
      const tileAt = this.getTile(wellId, floor, curTileX, curTileY);
      if (
        (tileAt === TileType.DUNGEON_BRIDGE || tileAt === TileType.BRIDGE_ANCHOR) &&
        Math.hypot(curTileX - Math.round(toX), curTileY - Math.round(toY)) <= 0.85
      ) {
        hitFound = true;
        hitOneWay = true;
        hitBlockX = curTileX;
        hitBlockY = curTileY;
        hitDist = tCur;
        break;
      }
    }

    if (!hitFound) {
      return {
        valid: false,
        dist: rawDist,
        reason: `O Gancho não encontrou nenhuma parede ou plataforma sólida no alcance (${maxDist} tiles)!`,
      };
    }

    if (hitDist < 0.7) {
      return {
        valid: false,
        dist: hitDist,
        reason: 'Parede bloqueando logo à frente — aponte para uma superfície mais distante.',
      };
    }

    // Ponto exato de impacto do gancho na face do bloco para física de pêndulo
    const impactX = ox + dirX * hitDist;
    const impactY = oy + dirY * hitDist;

    return {
      valid: true,
      dist: hitDist,
      resolvedX: lastSafeRenderX,
      resolvedY: lastSafeRenderY,
      hookX: impactX,
      hookY: impactY,
      hitBlockX,
      hitBlockY,
    };
  }

  public isRopeAt(wellId: string, floor: number, wx: number, wy: number): boolean {
    return this.getTile(wellId, floor, wx, wy) === TileType.ROPE;
  }

  public isUpdraftAt(wellId: string, floor: number, wx: number, wy: number): boolean {
    return this.getTile(wellId, floor, wx, wy) === TileType.UPDRAFT;
  }

  public isLootboxAt(wellId: string, floor: number, wx: number, wy: number): boolean {
    const rx = Math.round(wx);
    const ry = Math.round(wy);
    if (this.openedLootboxKeys.has(`${wellId}|${floor}|${rx},${ry}`)) return false;
    return this.getTile(wellId, floor, rx, ry) === TileType.LOOTBOX;
  }

  public placeRopeColumn(
    wellId: string,
    floor: number,
    startX: number,
    startY: number,
    maxLength: number = 5
  ): { success: boolean; placed: number; reason?: string } {
    const rx = Math.round(startX);
    const ry = Math.round(startY);
    const layout = this.getFloorLayout(wellId, floor);
    const { cavernHalfW } = this.getFloorDimensions(floor);
    if (rx <= -cavernHalfW || rx >= cavernHalfW || ry <= 0) {
      return { success: false, placed: 0, reason: 'Posição inválida para fixar corda.' };
    }
    let placed = 0;
    for (let dy = 0; dy < maxLength; dy++) {
      const cy = ry + dy;
      if (this.isSolidBlock(wellId, floor, rx, cy)) break;
      const coord = `${rx},${cy}`;
      const existing = layout.tiles.get(coord);
      if (existing && existing !== TileType.DUNGEON_VOID && existing !== TileType.ROPE) break;
      const key = `${wellId}|${floor}|${coord}`;
      if (!this.placedRopeKeys.has(key) && existing !== TileType.ROPE) {
        this.placedRopeKeys.add(key);
        placed++;
      }
    }
    if (placed === 0) {
      return { success: false, placed: 0, reason: 'Não há vão vertical livre abaixo para estender a corda.' };
    }
    this.floorCache.delete(`${wellId}|${floor}`);
    return { success: true, placed };
  }

  public openLootbox(
    wellId: string,
    floor: number,
    wx: number,
    wy: number
  ): { success: boolean; rewardKind: 'equipment' | 'resources'; rewards: Array<{ itemId: string; quantity: number }>; xp: number } {
    const rx = Math.round(wx);
    const ry = Math.round(wy);
    if (!this.isLootboxAt(wellId, floor, rx, ry)) {
      return { success: false, rewardKind: 'resources', rewards: [], xp: 0 };
    }
    const layoutBeforeOpen = this.getFloorLayout(wellId, floor);
    const inExtractionVault = layoutBeforeOpen.extractionVaults.some(
      (v) => rx >= v.minX && rx <= v.maxX && ry >= v.floorY - 3 && ry <= v.floorY
    );
    const key = `${wellId}|${floor}|${rx},${ry}`;
    this.openedLootboxKeys.add(key);
    this.floorCache.delete(`${wellId}|${floor}`);

    const rewards: Array<{ itemId: string; quantity: number }> = [];
    const tier = Math.floor((floor - 1) / 10);
    const r = hash2D(rx * 13 + floor, ry * 17, this.seeds.seed_bioma);
    const r2 = hash2D(rx * 29 + floor * 3, ry * 37, this.seeds.seed_bioma ^ 0x5f3759df);

    // Patch 5.1 Etapa C.3 + Patch 5.5 (Cofre de Extração concede bônus de equipamento/gemas)
    const isEquipmentBox = r < (inExtractionVault ? 0.65 : 0.45);
    if (isEquipmentBox) {
      const earlyGear = [
        'wooden_sword',
        'leather_helmet',
        'leather_armor',
        'wooden_shield',
        'hunting_bow',
        'apprentice_staff',
        'iron_pickaxe',
        'tibia_short_sword',
        'tibia_mace',
        'tibia_katana',
        'tibia_brass_helmet',
        'tibia_brass_armor',
        'tibia_brass_shield',
      ];
      const midGear = [
        'iron_sword',
        'iron_helmet',
        'iron_chestplate',
        'battle_axe',
        'iron_axe',
        'iron_pickaxe',
        'grappling_hook',
        'tibia_spike_sword',
        'tibia_broadsword',
        'tibia_halberd',
        'tibia_steel_helmet',
        'tibia_plate_armor',
        'tibia_knight_armor',
        'tibia_dwarven_shield',
        'tibia_guardian_shield',
      ];
      const deepGear = [
        'sunfire_blade',
        'crown_of_ancients',
        'frostbite_greataxe',
        'venom_fang_shield',
        'iron_chestplate',
        'grappling_hook',
        'tibia_fire_sword',
        'tibia_giant_sword',
        'tibia_magic_sword',
        'tibia_royal_helmet',
        'tibia_demon_helmet',
        'tibia_crown_armor',
        'tibia_golden_armor',
        'tibia_magic_plate_armor',
        'tibia_dragon_shield',
        'tibia_vampire_shield',
        'tibia_mastermind_shield',
      ];
      const pool = tier >= 5 || (inExtractionVault && tier >= 3) ? deepGear : tier >= 2 || inExtractionVault ? midGear : earlyGear;
      const chosenGear = pool[Math.floor(r2 * pool.length) % pool.length];
      rewards.push({ itemId: chosenGear, quantity: 1 });
      if (inExtractionVault) {
        rewards.push({ itemId: tier >= 4 ? 'sapphire_gem' : 'ruby_gem', quantity: 1 + Math.floor(tier / 3) });
      }
      return { success: true, rewardKind: 'equipment', rewards, xp: (inExtractionVault ? 42 : 24) + floor * 2 };
    }

    // Caixa de Recursos Abissais
    rewards.push({
      itemId: r2 < 0.35 ? 'copper_ore' : r2 < 0.72 ? 'iron_ore' : 'gold_ore',
      quantity: (inExtractionVault ? 4 : 2) + Math.floor(floor / 14),
    });
    if (r > 0.68) {
      rewards.push({ itemId: 'dungeon_rope_kit', quantity: (inExtractionVault ? 2 : 1) + (r2 > 0.75 ? 1 : 0) });
    } else {
      rewards.push({ itemId: 'dungeon_bridge_kit', quantity: inExtractionVault ? 2 : 1 });
    }
    if (inExtractionVault || tier >= 2 || r2 > 0.62) {
      rewards.push({ itemId: tier >= 4 ? 'sapphire_gem' : 'ruby_gem', quantity: (inExtractionVault ? 2 : 1) + Math.floor(tier / 4) });
    }
    if (r2 < 0.48 || inExtractionVault) {
      rewards.push({
        itemId: tier >= 2 && r > 0.52 ? 'tibia_life_fluid' : 'healing_potion_minor',
        quantity: inExtractionVault ? 2 : 1,
      });
    }
    if (r > 0.72) {
      rewards.push({
        itemId: tier >= 4 ? 'tibia_scarab_coin' : 'tibia_gold_coin',
        quantity: (inExtractionVault ? 3 : 2) + Math.floor(tier / 2),
      });
    }
    return { success: true, rewardKind: 'resources', rewards, xp: (inExtractionVault ? 36 : 20) + floor * 2 };
  }

  /**
   * B.1: Encontra o tile caminhável mais próximo (usado quando o jogador morre sobre abismo/void).
   */
  public findNearestWalkableTile(wellId: string, floor: number, tx: number, ty: number): { x: number; y: number } {
    const layout = this.getFloorLayout(wellId, floor);
    const rx = Math.round(tx);
    const ry = Math.round(ty);
    if (this.isWalkable(wellId, floor, rx, ry)) {
      return { x: rx, y: ry };
    }
    let bestX = layout.entryX;
    let bestY = layout.entryY;
    let bestDist = Infinity;
    for (const [coord] of layout.tiles.entries()) {
      const [xs, ys] = coord.split(',');
      const x = parseInt(xs, 10);
      const y = parseInt(ys, 10);
      const standY = y - 1;
      if (!this.isWalkable(wellId, floor, x, standY)) continue;
      const d = Math.hypot(x - rx, standY - ry);
      if (d < bestDist) {
        bestDist = d;
        bestX = x;
        bestY = standY;
      }
    }
    return { x: bestX, y: bestY };
  }

  /**
   * B.2 & B.5: Rastreamento do andar máximo alcançado e teto de checkpoint em múltiplos de 10.
   * Ex: Se o jogador morreu no andar 53, o checkpoint máximo disponível é o andar 50.
   */
  public recordReachedFloor(wellId: string, floor: number): void {
    const clamped = Math.max(1, Math.min(MAX_WELL_FLOORS, Math.floor(floor)));
    const prev = this.maxReachedFloorByWell.get(wellId) || 0;
    if (clamped > prev) {
      this.maxReachedFloorByWell.set(wellId, clamped);
    }
    if (clamped % WELL_SHORTCUT_INTERVAL === 0) {
      this.unlockTeleport(wellId, clamped);
    }
  }

  public getMaxReachedFloor(wellId: string): number {
    return this.maxReachedFloorByWell.get(wellId) || 0;
  }

  public getMaxAllowedCheckpointFloor(wellId: string): number {
    const maxFloor = this.getMaxReachedFloor(wellId);
    return Math.floor(maxFloor / 10) * 10;
  }

  public getUnlockedCheckpointFloors(wellId: string): number[] {
    const cap = this.getMaxAllowedCheckpointFloor(wellId);
    const list: number[] = [];
    for (let f = 10; f <= cap; f += 10) {
      list.push(f);
    }
    return list;
  }

  /**
   * Patch 5.1 Etapa A.5: Atalhos / Elevadores desbloqueados a cada 5 andares (5, 10, 15, 20...).
   */
  public getUnlockedShortcutFloors(wellId: string): number[] {
    const maxFloor = this.getMaxReachedFloor(wellId);
    const cap = Math.floor(maxFloor / WELL_SHORTCUT_INTERVAL) * WELL_SHORTCUT_INTERVAL;
    const set = new Set<number>();
    for (let f = WELL_SHORTCUT_INTERVAL; f <= cap; f += WELL_SHORTCUT_INTERVAL) {
      set.add(f);
    }
    const prefix = `${wellId}|`;
    for (const k of this.unlockedTeleportKeys) {
      if (!k.startsWith(prefix)) continue;
      const fl = parseInt(k.slice(prefix.length), 10);
      if (Number.isFinite(fl) && fl >= WELL_SHORTCUT_INTERVAL && fl % WELL_SHORTCUT_INTERVAL === 0) {
        set.add(fl);
      }
    }
    return Array.from(set).sort((a, b) => a - b);
  }

  /**
   * Patch 5.1 Etapa A.6: Edição customizada de blocos da caverna 2.5D pelo Editor de Dungeon.
   */
  public setDungeonEditorTile(wellId: string, floor: number, wx: number, wy: number, tile: TileType): boolean {
    const rx = Math.round(wx);
    const ry = Math.round(wy);
    const { cavernHalfW, cavernDepth } = this.getFloorDimensions(floor);
    if (rx <= -cavernHalfW || rx >= cavernHalfW || ry <= 0 || ry >= cavernDepth - 1) {
      return false;
    }
    const key = `${wellId}|${floor}|${rx},${ry}`;
    this.brokenTileKeys.delete(key);
    this.editorTileOverrides.set(key, tile);
    this.floorCache.delete(`${wellId}|${floor}`);
    return true;
  }

  public clearDungeonEditorTiles(wellId: string, floor: number): number {
    const prefix = `${wellId}|${floor}|`;
    let removed = 0;
    for (const key of Array.from(this.editorTileOverrides.keys())) {
      if (key.startsWith(prefix)) {
        this.editorTileOverrides.delete(key);
        removed++;
      }
    }
    if (removed > 0) {
      this.floorCache.delete(`${wellId}|${floor}`);
    }
    return removed;
  }

  /**
   * B.5: Apenas 1 Checkpoint de Respawn ativo por vez (marcar um novo substitui o anterior).
   */
  public setActiveCheckpoint(
    wellId: string,
    floor: number
  ): { success: boolean; checkpoint?: ActiveCheckpoint; reason?: string } {
    const clamped = Math.floor(floor);
    if (clamped < 10 || clamped > MAX_WELL_FLOORS || clamped % 10 !== 0) {
      return {
        success: false,
        reason: 'Checkpoints de Respawn só podem ser ativados em marcos decimais (Andares 10, 20, ..., 100).',
      };
    }
    this.recordReachedFloor(wellId, clamped);
    const cap = this.getMaxAllowedCheckpointFloor(wellId);
    if (clamped > cap) {
      return {
        success: false,
        reason: `Checkpoint máximo permitido para este Poço é o Andar ${cap}.`,
      };
    }
    const layout = this.getFloorLayout(wellId, clamped);
    this.unlockTeleport(wellId, clamped);
    const cp: ActiveCheckpoint = {
      wellId,
      floor: clamped,
      tileX: layout.entryX,
      tileY: layout.entryY,
      name: `Checkpoint Andar ${clamped} (${layout.biome.name})`,
    };
    this.activeCheckpoint = cp;
    return { success: true, checkpoint: cp };
  }

  public getActiveCheckpoint(wellId?: string): ActiveCheckpoint | null {
    if (!this.activeCheckpoint) return null;
    if (wellId && this.activeCheckpoint.wellId !== wellId) return null;
    return this.activeCheckpoint;
  }

  /**
   * B.5: Múltiplas Bases de Produção podem existir simultaneamente em qualquer andar do Poço.
   */
  public addProductionBase(
    wellId: string,
    floor: number,
    tileX: number,
    tileY: number,
    nowSec: number
  ): ProductionBase {
    const rx = Math.round(tileX);
    const ry = Math.round(tileY);
    const existing = this.productionBases.find(
      (b) => b.wellId === wellId && b.floor === floor && b.tileX === rx && b.tileY === ry
    );
    if (existing) return existing;
    const base: ProductionBase = {
      id: `pbase_${wellId}_${floor}_${rx}_${ry}_${this.productionBases.length + 1}`,
      wellId,
      floor,
      tileX: rx,
      tileY: ry,
      name: `Base de Produção #${this.productionBases.length + 1} (Andar ${floor})`,
      createdAtSec: nowSec,
    };
    this.productionBases.push(base);
    return base;
  }

  public getProductionBasesOnFloor(wellId: string, floor: number): ProductionBase[] {
    return this.productionBases.filter((b) => b.wellId === wellId && b.floor === floor);
  }

  public findNearestProductionBase(wellId: string, floor: number, wx: number, wy: number, maxDist: number = 4.5): ProductionBase | null {
    let best: ProductionBase | null = null;
    let bestDist = maxDist;
    for (const b of this.productionBases) {
      if (b.wellId !== wellId || b.floor !== floor) continue;
      const d = Math.hypot(b.tileX - wx, b.tileY - wy);
      if (d <= bestDist) {
        bestDist = d;
        best = b;
      }
    }
    return best;
  }

  /**
   * A.4: Silhuetas das ilhas do andar imediatamente abaixo (floor + 1) para exibição nebulosa no abismo.
   */
  public getLowerFloorPreview(wellId: string, currentFloor: number): LowerFloorGhostIsland[] {
    if (currentFloor >= MAX_WELL_FLOORS) return [];
    const lower = this.getFloorLayout(wellId, currentFloor + 1);
    return lower.islands.map((isl) => ({
      cx: isl.cx,
      cy: isl.cy,
      radius: isl.radius,
      color: lower.biome.floorColor,
    }));
  }

  public serialize(): WellDungeonSaveData {
    const maxReachedRecord: Record<string, number> = {};
    for (const [k, v] of this.maxReachedFloorByWell.entries()) {
      maxReachedRecord[k] = v;
    }
    const stockRecord: Record<string, number> = {};
    for (const [k, v] of this.passiveRareStockByWell.entries()) {
      stockRecord[k] = v;
    }
    const progressRecord: Record<string, number> = {};
    for (const [k, v] of this.passiveRareProgressByWell.entries()) {
      progressRecord[k] = Math.round(v * 100) / 100;
    }
    const extensionRecord: Record<string, string> = {};
    for (const [k, v] of this.pacifiedExtensionCityByWell.entries()) {
      extensionRecord[k] = v;
    }
    const editorRecord: Record<string, TileType> = {};
    for (const [k, v] of this.editorTileOverrides.entries()) {
      editorRecord[k] = v;
    }
    return {
      discoveredWellIds: Array.from(this.discoveredWells.keys()),
      builtBridgeSpanKeys: Array.from(this.builtBridgeSpanKeys),
      builtDescentKeys: Array.from(this.builtDescentKeys),
      unlockedTeleportKeys: Array.from(this.unlockedTeleportKeys),
      brokenTilesKeys: Array.from(this.brokenTileKeys),
      clearedArenaKeys: Array.from(this.clearedArenaKeys),
      pacifiedWellIds: Array.from(this.pacifiedWellIds),
      activeCheckpoint: this.activeCheckpoint ? { ...this.activeCheckpoint } : null,
      productionBases: this.productionBases.map((b) => ({ ...b })),
      maxReachedFloorByWell: maxReachedRecord,
      passiveRareStockByWell: stockRecord,
      passiveRareProgressByWell: progressRecord,
      pacifiedExtensionCityByWell: extensionRecord,
      placedRopeKeys: Array.from(this.placedRopeKeys),
      openedLootboxKeys: Array.from(this.openedLootboxKeys),
      placedOneWayBridgeKeys: Array.from(this.placedOneWayBridgeKeys),
      editorTileOverrides: editorRecord,
    };
  }

  public deserialize(data: any) {
    if (!data) return;
    this.floorCache.clear();
    if (Array.isArray(data.discoveredWellIds)) {
      for (const id of data.discoveredWellIds) {
        this.getWellById(String(id));
      }
    }
    this.builtBridgeSpanKeys = new Set(Array.isArray(data.builtBridgeSpanKeys) ? data.builtBridgeSpanKeys : []);
    this.builtDescentKeys = new Set(Array.isArray(data.builtDescentKeys) ? data.builtDescentKeys : []);
    this.unlockedTeleportKeys = new Set(Array.isArray(data.unlockedTeleportKeys) ? data.unlockedTeleportKeys : []);
    this.brokenTileKeys = new Set(Array.isArray(data.brokenTilesKeys) ? data.brokenTilesKeys : []);
    this.clearedArenaKeys = new Set(Array.isArray(data.clearedArenaKeys) ? data.clearedArenaKeys : []);
    this.pacifiedWellIds = new Set(Array.isArray(data.pacifiedWellIds) ? data.pacifiedWellIds : []);
    this.placedRopeKeys = new Set(Array.isArray(data.placedRopeKeys) ? data.placedRopeKeys : []);
    this.openedLootboxKeys = new Set(Array.isArray(data.openedLootboxKeys) ? data.openedLootboxKeys : []);
    this.placedOneWayBridgeKeys = new Set(Array.isArray(data.placedOneWayBridgeKeys) ? data.placedOneWayBridgeKeys : []);
    this.editorTileOverrides.clear();
    if (data.editorTileOverrides && typeof data.editorTileOverrides === 'object') {
      for (const [k, v] of Object.entries(data.editorTileOverrides)) {
        const num = Number(v);
        if (Number.isFinite(num)) {
          this.editorTileOverrides.set(k, num as TileType);
        }
      }
    }
    this.lockedArenaKey = null;
    this.activeCheckpoint = data.activeCheckpoint ? { ...data.activeCheckpoint } : null;
    this.productionBases = Array.isArray(data.productionBases)
      ? data.productionBases.map((b: ProductionBase) => ({ ...b }))
      : [];
    this.maxReachedFloorByWell.clear();
    if (data.maxReachedFloorByWell && typeof data.maxReachedFloorByWell === 'object') {
      for (const [k, v] of Object.entries(data.maxReachedFloorByWell)) {
        const num = Number(v);
        if (Number.isFinite(num) && num > 0) {
          this.maxReachedFloorByWell.set(k, num);
        }
      }
    }
    this.passiveRareStockByWell.clear();
    if (data.passiveRareStockByWell && typeof data.passiveRareStockByWell === 'object') {
      for (const [k, v] of Object.entries(data.passiveRareStockByWell)) {
        const num = Number(v);
        if (Number.isFinite(num) && num >= 0) {
          this.passiveRareStockByWell.set(k, Math.min(MAX_PASSIVE_WELL_RARE_STOCK, Math.floor(num)));
        }
      }
    }
    this.passiveRareProgressByWell.clear();
    if (data.passiveRareProgressByWell && typeof data.passiveRareProgressByWell === 'object') {
      for (const [k, v] of Object.entries(data.passiveRareProgressByWell)) {
        const num = Number(v);
        if (Number.isFinite(num) && num >= 0) {
          this.passiveRareProgressByWell.set(k, num);
        }
      }
    }
    this.pacifiedExtensionCityByWell.clear();
    if (data.pacifiedExtensionCityByWell && typeof data.pacifiedExtensionCityByWell === 'object') {
      for (const [k, v] of Object.entries(data.pacifiedExtensionCityByWell)) {
        if (typeof v === 'string') {
          this.pacifiedExtensionCityByWell.set(k, v);
        }
      }
    }
    for (const wellId of this.pacifiedWellIds) {
      if (!this.pacifiedExtensionCityByWell.has(wellId)) {
        const w = this.getWellById(wellId);
        this.pacifiedExtensionCityByWell.set(
          wellId,
          w ? `Bairro Subterrâneo · ${w.name}` : `Extensão Abissal (${wellId})`
        );
      }
    }
  }
}
