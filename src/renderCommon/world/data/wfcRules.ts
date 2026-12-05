/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * wfcRules.ts - Regras WFC (Wave Function Collapse) Hierárquico 3 Níveis e Metadados de Z-Levels.
 */

import { TileType } from '../../game/data/worldConfig';

export const LOCAL_Z_MIN = -3;
export const LOCAL_Z_MAX = 10;

export const Z_LEVELS = {
  ABYSS: -3,
  DEEP_CAVERN: -2,
  CAVERN: -1,
  SURFACE: 0,
  LOW_HILL: 1,
  HIGH_PLATEAU: 2,
  MOUNTAIN_PEAK: 3,
} as const;

export const ALL_Z_LEVELS: number[] = [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export interface ZLayerMeta {
  z: number;
  name: string;
  defaultFloor: TileType;
  defaultWall: TileType;
  description: string;
  badgeColor?: string;
}

export const Z_LAYER_INFO: Record<number, ZLayerMeta> = {
  [-3]: {
    z: -3,
    name: 'Abismo Profundo',
    defaultFloor: TileType.CAVE_FLOOR,
    defaultWall: TileType.CAVE_WALL,
    description: 'Fendas abissais de basalto, cristais raros e perigos extremos.',
  },
  [-2]: {
    z: -2,
    name: 'Cavernas Profundas',
    defaultFloor: TileType.CAVE_FLOOR,
    defaultWall: TileType.CAVE_WALL,
    description: 'Galerias subterrâneas densas com veios de ouro e cristal.',
  },
  [-1]: {
    z: -1,
    name: 'Subsolo / Criptas',
    defaultFloor: TileType.CAVE_FLOOR,
    defaultWall: TileType.CAVE_WALL,
    description: 'Masmorras locais, minas de ferro/cobre e postos subterrâneos.',
  },
  [0]: {
    z: 0,
    name: 'Superfície',
    defaultFloor: TileType.GRASS,
    defaultWall: TileType.MOUNTAIN_ROCK,
    description: 'Planícies, florestas, cidades, estradas e oceanos.',
  },
  [1]: {
    z: 1,
    name: 'Colina Baixa',
    defaultFloor: TileType.MOUNTAIN_PEAK,
    defaultWall: TileType.MOUNTAIN_ROCK,
    description: 'Primeira elevação rochosa e distritos altos das cidades.',
  },
  [2]: {
    z: 2,
    name: 'Platô Elevado',
    defaultFloor: TileType.MOUNTAIN_PEAK,
    defaultWall: TileType.MOUNTAIN_ROCK,
    description: 'Platôs de altitude e mirantes fortificados.',
  },
  [3]: {
    z: 3,
    name: 'Encosta Alpina',
    defaultFloor: TileType.MOUNTAIN_PEAK,
    defaultWall: TileType.MOUNTAIN_ROCK,
    description: 'Rochas expostas e vegetação esparsa de altitude.',
  },
  [4]: {
    z: 4,
    name: 'Cume Nevado',
    defaultFloor: TileType.SNOW_GROUND,
    defaultWall: TileType.MOUNTAIN_ROCK,
    description: 'Picos nevados com cristais glaciais.',
  },
  [5]: {
    z: 5,
    name: 'Crista Glacial',
    defaultFloor: TileType.SNOW_GROUND,
    defaultWall: TileType.MOUNTAIN_ROCK,
    description: 'Ventos cortantes acima das nuvens baixas.',
  },
  [6]: {
    z: 6,
    name: 'Pico das Águias',
    defaultFloor: TileType.SNOW_DRIFT,
    defaultWall: TileType.MOUNTAIN_ROCK,
    description: 'Terreno alpino de difícil acesso.',
  },
  [7]: {
    z: 7,
    name: 'Agulha de Granito',
    defaultFloor: TileType.SNOW_DRIFT,
    defaultWall: TileType.MOUNTAIN_ROCK,
    description: 'Escarpa íngreme de altitude extrema.',
  },
  [8]: {
    z: 8,
    name: 'Pináculo Branco',
    defaultFloor: TileType.SNOW_DRIFT,
    defaultWall: TileType.MOUNTAIN_ROCK,
    description: 'Cume quase inacessível coberto de gelo eterno.',
  },
  [9]: {
    z: 9,
    name: 'Trono das Nuvens',
    defaultFloor: TileType.SNOW_DRIFT,
    defaultWall: TileType.MOUNTAIN_ROCK,
    description: 'Altitude máxima das grandes cadeias montanhosas.',
  },
  [10]: {
    z: 10,
    name: 'Cume Supremo',
    defaultFloor: TileType.SNOW_DRIFT,
    defaultWall: TileType.MOUNTAIN_ROCK,
    description: 'Teto do mundo físico.',
  },
};

export function getZLayerName(z: number): string {
  return Z_LAYER_INFO[z]?.name ?? `Camada Z=${z}`;
}

export type WfcLayerKind =
  | 'surface_forest'
  | 'surface_desert'
  | 'surface_tundra'
  | 'surface_swamp'
  | 'cavern_deep'
  | 'mountain_peak';

export interface WfcTileRule {
  tileId: TileType;
  weight: number;
  allowedNeighbors: TileType[];
  clusterAffinity?: number;
}

export interface WfcRuleset {
  kind: WfcLayerKind;
  label: string;
  description: string;
  defaultTile: TileType;
  rules: Record<number, WfcTileRule>;
}

export type MacroBiomeId = 'forest' | 'desert' | 'tundra' | 'swamp' | 'volcanic' | 'mountain';

export interface MacroBiomeMeta {
  id: MacroBiomeId;
  name: string;
  icon: string;
  color: string;
  rulesetKind: WfcLayerKind;
}

export const MACRO_BIOME_LABELS: Record<MacroBiomeId, MacroBiomeMeta> = {
  forest: {
    id: 'forest',
    name: 'Floresta',
    icon: '🌲',
    color: '#22c55e',
    rulesetKind: 'surface_forest',
  },
  desert: {
    id: 'desert',
    name: 'Deserto',
    icon: '🏜️',
    color: '#eab308',
    rulesetKind: 'surface_desert',
  },
  tundra: {
    id: 'tundra',
    name: 'Tundra',
    icon: '❄️',
    color: '#38bdf8',
    rulesetKind: 'surface_tundra',
  },
  swamp: {
    id: 'swamp',
    name: 'Pântano',
    icon: '🪷',
    color: '#84cc16',
    rulesetKind: 'surface_swamp',
  },
  volcanic: {
    id: 'volcanic',
    name: 'Basalto',
    icon: '🌋',
    color: '#ef4444',
    rulesetKind: 'mountain_peak',
  },
  mountain: {
    id: 'mountain',
    name: 'Montanha',
    icon: '⛰️',
    color: '#94a3b8',
    rulesetKind: 'mountain_peak',
  },
};

export interface MiniAreaRule {
  type: string;
  label: string;
  enabled: boolean;
  weight: number;
}

export interface WfcHierarchyConfig {
  level1: {
    minRegionChunks: number;
    maxRegionChunks: number;
    surpriseChunkPercent: number;
    uniqueRegionsPerRun: number;
    biomeWeights: Record<MacroBiomeId, number>;
    biomeAdjacency: Record<MacroBiomeId, MacroBiomeId[]>;
  };
  level2: {
    blendWidthTiles: number;
    miniAreaFrequency: number;
    miniAreasByBiome: Record<MacroBiomeId, MiniAreaRule[]>;
  };
  level3: {
    blockSizeTiles: number;
    variationStrength: number;
    variationSetsByBiome: Record<MacroBiomeId, TileType[]>;
  };
}

function makeRules(entries: Array<{ tileId: TileType; weight: number; neighbors: TileType[]; clusterAffinity?: number }>): Record<number, WfcTileRule> {
  const rec: Record<number, WfcTileRule> = {};
  for (const e of entries) {
    rec[e.tileId] = {
      tileId: e.tileId,
      weight: e.weight,
      allowedNeighbors: Array.from(new Set([e.tileId, ...e.neighbors])),
      clusterAffinity: e.clusterAffinity ?? 3.5,
    };
  }
  return rec;
}

export const DEFAULT_WFC_RULESETS: Record<WfcLayerKind, WfcRuleset> = {
  surface_forest: {
    kind: 'surface_forest',
    label: 'Superfície — Floresta & Planícies',
    description: 'Clareiras de grama variada, arbustos, ervas medicinais e carvalhos.',
    defaultTile: TileType.GRASS,
    rules: makeRules([
      { tileId: TileType.GRASS, weight: 42, neighbors: [TileType.GRASS_LUSH, TileType.GRASS_CLOVER, TileType.TALL_GRASS, TileType.FLOWER_RED, TileType.FLOWER_BLUE, TileType.BUSH, TileType.TREE_OAK, TileType.GRASS_SHRUB, TileType.MEDICINAL_HERB, TileType.FRUIT_TREE] },
      { tileId: TileType.GRASS_LUSH, weight: 22, neighbors: [TileType.GRASS, TileType.GRASS_CLOVER, TileType.TALL_GRASS, TileType.FERN, TileType.MEDICINAL_HERB, TileType.FRUIT_TREE] },
      { tileId: TileType.GRASS_CLOVER, weight: 16, neighbors: [TileType.GRASS, TileType.GRASS_LUSH, TileType.FLOWER_RED, TileType.FLOWER_BLUE] },
      { tileId: TileType.GRASS_SHRUB, weight: 14, neighbors: [TileType.GRASS, TileType.TALL_GRASS, TileType.TREE_OAK, TileType.TREE_PINE, TileType.BUSH] },
      { tileId: TileType.TALL_GRASS, weight: 18, neighbors: [TileType.GRASS, TileType.GRASS_LUSH, TileType.GRASS_SHRUB, TileType.FERN, TileType.WILD_MUSHROOM] },
      { tileId: TileType.TREE_OAK, weight: 12, neighbors: [TileType.GRASS, TileType.GRASS_SHRUB, TileType.TALL_GRASS, TileType.FERN, TileType.TREE_PINE], clusterAffinity: 4.5 },
      { tileId: TileType.TREE_PINE, weight: 8, neighbors: [TileType.GRASS_SHRUB, TileType.TREE_OAK, TileType.FERN], clusterAffinity: 4.5 },
      { tileId: TileType.BUSH, weight: 7, neighbors: [TileType.GRASS, TileType.GRASS_SHRUB, TileType.TALL_GRASS] },
      { tileId: TileType.FLOWER_RED, weight: 5, neighbors: [TileType.GRASS, TileType.GRASS_CLOVER] },
      { tileId: TileType.FLOWER_BLUE, weight: 5, neighbors: [TileType.GRASS, TileType.GRASS_CLOVER] },
      { tileId: TileType.FERN, weight: 6, neighbors: [TileType.GRASS_LUSH, TileType.TALL_GRASS, TileType.TREE_OAK, TileType.TREE_PINE] },
      { tileId: TileType.WILD_MUSHROOM, weight: 3, neighbors: [TileType.TALL_GRASS, TileType.FERN, TileType.TREE_OAK] },
      { tileId: TileType.FRUIT_TREE, weight: 3, neighbors: [TileType.GRASS, TileType.GRASS_LUSH] },
      { tileId: TileType.MEDICINAL_HERB, weight: 3, neighbors: [TileType.GRASS, TileType.GRASS_LUSH] },
    ]),
  },
  surface_desert: {
    kind: 'surface_desert',
    label: 'Superfície — Deserto Árido',
    description: 'Dunas onduladas, areia dourada, cactos e afloramentos rochosos.',
    defaultTile: TileType.SAND,
    rules: makeRules([
      { tileId: TileType.SAND, weight: 52, neighbors: [TileType.SAND_DUNES, TileType.CACTUS, TileType.DIRT_PATH, TileType.DRY_LEAVES, TileType.ORE_STONE] },
      { tileId: TileType.SAND_DUNES, weight: 30, neighbors: [TileType.SAND, TileType.DRY_LEAVES, TileType.CACTUS], clusterAffinity: 5.0 },
      { tileId: TileType.DIRT_PATH, weight: 12, neighbors: [TileType.SAND, TileType.ORE_STONE] },
      { tileId: TileType.CACTUS, weight: 6, neighbors: [TileType.SAND, TileType.SAND_DUNES], clusterAffinity: 2.0 },
      { tileId: TileType.DRY_LEAVES, weight: 6, neighbors: [TileType.SAND, TileType.SAND_DUNES] },
      { tileId: TileType.ORE_STONE, weight: 4, neighbors: [TileType.SAND, TileType.DIRT_PATH], clusterAffinity: 3.0 },
    ]),
  },
  surface_tundra: {
    kind: 'surface_tundra',
    label: 'Superfície — Tundra Glacial',
    description: 'Planícies de neve, montes fofos, pinheiros nevados e cristais glaciais.',
    defaultTile: TileType.SNOW_GROUND,
    rules: makeRules([
      { tileId: TileType.SNOW_GROUND, weight: 50, neighbors: [TileType.SNOW_DRIFT, TileType.TREE_PINE, TileType.ICE_CRYSTAL, TileType.ORE_STONE] },
      { tileId: TileType.SNOW_DRIFT, weight: 28, neighbors: [TileType.SNOW_GROUND, TileType.ICE_CRYSTAL, TileType.TREE_PINE], clusterAffinity: 4.5 },
      { tileId: TileType.TREE_PINE, weight: 12, neighbors: [TileType.SNOW_GROUND, TileType.SNOW_DRIFT], clusterAffinity: 4.0 },
      { tileId: TileType.ICE_CRYSTAL, weight: 5, neighbors: [TileType.SNOW_GROUND, TileType.SNOW_DRIFT], clusterAffinity: 2.5 },
      { tileId: TileType.ORE_STONE, weight: 5, neighbors: [TileType.SNOW_GROUND] },
    ]),
  },
  surface_swamp: {
    kind: 'surface_swamp',
    label: 'Superfície — Pântano Sombrio',
    description: 'Lama pantanosa, musgo espesso, juncos e ervas peçonhentas.',
    defaultTile: TileType.GRASS_MOSSY,
    rules: makeRules([
      { tileId: TileType.GRASS_MOSSY, weight: 38, neighbors: [TileType.SWAMP_MUD, TileType.TALL_GRASS, TileType.REEDS, TileType.FERN, TileType.TOXIC_HERB, TileType.WILD_MUSHROOM, TileType.WATER] },
      { tileId: TileType.SWAMP_MUD, weight: 24, neighbors: [TileType.GRASS_MOSSY, TileType.REEDS, TileType.WATER, TileType.TOXIC_HERB], clusterAffinity: 4.5 },
      { tileId: TileType.REEDS, weight: 10, neighbors: [TileType.GRASS_MOSSY, TileType.SWAMP_MUD, TileType.WATER] },
      { tileId: TileType.TALL_GRASS, weight: 12, neighbors: [TileType.GRASS_MOSSY, TileType.FERN] },
      { tileId: TileType.FERN, weight: 8, neighbors: [TileType.GRASS_MOSSY, TileType.TALL_GRASS, TileType.WILD_MUSHROOM] },
      { tileId: TileType.TOXIC_HERB, weight: 5, neighbors: [TileType.GRASS_MOSSY, TileType.SWAMP_MUD] },
      { tileId: TileType.WILD_MUSHROOM, weight: 5, neighbors: [TileType.GRASS_MOSSY, TileType.FERN] },
      { tileId: TileType.WATER, weight: 8, neighbors: [TileType.SWAMP_MUD, TileType.REEDS, TileType.GRASS_MOSSY], clusterAffinity: 5.0 },
    ]),
  },
  cavern_deep: {
    kind: 'cavern_deep',
    label: 'Subsolo — Cavernas & Criptas',
    description: 'Galerias de rocha, veios de ferro/ouro e cristais bioluminescentes.',
    defaultTile: TileType.CAVE_FLOOR,
    rules: makeRules([
      { tileId: TileType.CAVE_FLOOR, weight: 62, neighbors: [TileType.CAVE_WALL, TileType.CAVE_CRYSTAL, TileType.ORE_IRON, TileType.ORE_GOLD, TileType.MOSS_STONE] },
      { tileId: TileType.CAVE_WALL, weight: 24, neighbors: [TileType.CAVE_FLOOR, TileType.ORE_IRON, TileType.ORE_GOLD], clusterAffinity: 5.5 },
      { tileId: TileType.CAVE_CRYSTAL, weight: 5, neighbors: [TileType.CAVE_FLOOR], clusterAffinity: 2.0 },
      { tileId: TileType.ORE_IRON, weight: 4, neighbors: [TileType.CAVE_FLOOR, TileType.CAVE_WALL] },
      { tileId: TileType.ORE_GOLD, weight: 3, neighbors: [TileType.CAVE_FLOOR, TileType.CAVE_WALL] },
      { tileId: TileType.MOSS_STONE, weight: 5, neighbors: [TileType.CAVE_FLOOR] },
    ]),
  },
  mountain_peak: {
    kind: 'mountain_peak',
    label: 'Altitudes — Platôs & Montanhas',
    description: 'Rochas de altitude, veios de minério, pedregulhos e neve de cume.',
    defaultTile: TileType.MOUNTAIN_PEAK,
    rules: makeRules([
      { tileId: TileType.MOUNTAIN_PEAK, weight: 55, neighbors: [TileType.MOUNTAIN_ROCK, TileType.ORE_STONE, TileType.ORE_COPPER, TileType.SNOW_GROUND, TileType.DRY_LEAVES] },
      { tileId: TileType.MOUNTAIN_ROCK, weight: 20, neighbors: [TileType.MOUNTAIN_PEAK, TileType.ORE_STONE], clusterAffinity: 4.5 },
      { tileId: TileType.ORE_STONE, weight: 10, neighbors: [TileType.MOUNTAIN_PEAK, TileType.MOUNTAIN_ROCK] },
      { tileId: TileType.ORE_COPPER, weight: 6, neighbors: [TileType.MOUNTAIN_PEAK] },
      { tileId: TileType.SNOW_GROUND, weight: 8, neighbors: [TileType.MOUNTAIN_PEAK] },
      { tileId: TileType.DRY_LEAVES, weight: 4, neighbors: [TileType.MOUNTAIN_PEAK] },
    ]),
  },
};

export const DEFAULT_WFC_HIERARCHY_CONFIG: WfcHierarchyConfig = {
  level1: {
    minRegionChunks: 5,
    maxRegionChunks: 8,
    surpriseChunkPercent: 6,
    uniqueRegionsPerRun: 4,
    biomeWeights: {
      forest: 65,
      desert: 35,
      tundra: 30,
      swamp: 35,
      volcanic: 22,
      mountain: 38,
    },
    biomeAdjacency: {
      forest: ['forest', 'swamp', 'mountain', 'desert', 'tundra'],
      desert: ['desert', 'forest', 'mountain', 'volcanic'],
      tundra: ['tundra', 'forest', 'mountain'],
      swamp: ['swamp', 'forest', 'mountain'],
      volcanic: ['volcanic', 'desert', 'mountain'],
      mountain: ['mountain', 'forest', 'desert', 'tundra', 'swamp', 'volcanic'],
    },
  },
  level2: {
    blendWidthTiles: 20,
    miniAreaFrequency: 45,
    miniAreasByBiome: {
      forest: [
        { type: 'glade', label: 'Clareira Florada', enabled: true, weight: 60 },
        { type: 'grove', label: 'Bosque de Carvalhos', enabled: true, weight: 50 },
        { type: 'pond', label: 'Lagoa Cristalina', enabled: true, weight: 35 },
      ],
      desert: [
        { type: 'oasis', label: 'Oásis com Água', enabled: true, weight: 45 },
        { type: 'dunes', label: 'Mar de Dunas', enabled: true, weight: 70 },
        { type: 'ruins_sand', label: 'Afloramento Rochoso', enabled: true, weight: 40 },
      ],
      tundra: [
        { type: 'frozen_pond', label: 'Laguna Gelada', enabled: true, weight: 40 },
        { type: 'pine_cluster', label: 'Bosque de Pinheiros', enabled: true, weight: 60 },
        { type: 'crystal_field', label: 'Campo de Cristais Glaciais', enabled: true, weight: 35 },
      ],
      swamp: [
        { type: 'bog', label: 'Brejo de Lama', enabled: true, weight: 65 },
        { type: 'herb_patch', label: 'Bolsão de Ervas Tóxicas', enabled: true, weight: 45 },
        { type: 'reed_marsh', label: 'Brejo de Juncos', enabled: true, weight: 50 },
      ],
      volcanic: [
        { type: 'basalt_ridge', label: 'Crista de Basalto', enabled: true, weight: 65 },
        { type: 'ore_vein', label: 'Afloramento Metálico', enabled: true, weight: 50 },
      ],
      mountain: [
        { type: 'alpine_meadow', label: 'Prado Alpino', enabled: true, weight: 55 },
        { type: 'rock_quarry', label: 'Pedreira Natural', enabled: true, weight: 60 },
      ],
    },
  },
  level3: {
    blockSizeTiles: 10,
    variationStrength: 65,
    variationSetsByBiome: {
      forest: [
        TileType.GRASS,
        TileType.GRASS_LUSH,
        TileType.GRASS_CLOVER,
        TileType.GRASS_WILD,
        TileType.TALL_GRASS,
        TileType.GRASS_SHRUB,
      ],
      desert: [
        TileType.SAND,
        TileType.SAND_DUNES,
        TileType.DIRT_PATH,
        TileType.DRY_LEAVES,
        TileType.GRASS_WILD,
      ],
      tundra: [
        TileType.SNOW_GROUND,
        TileType.SNOW_DRIFT,
        TileType.GRASS_MOSSY,
        TileType.ICE_CRYSTAL,
        TileType.MOSS_STONE,
      ],
      swamp: [
        TileType.GRASS_MOSSY,
        TileType.SWAMP_MUD,
        TileType.TALL_GRASS,
        TileType.FERN,
        TileType.REEDS,
      ],
      volcanic: [
        TileType.MOUNTAIN_PEAK,
        TileType.DIRT_PATH,
        TileType.DRY_LEAVES,
        TileType.ORE_STONE,
        TileType.MOSS_STONE,
      ],
      mountain: [
        TileType.MOUNTAIN_PEAK,
        TileType.GRASS_WILD,
        TileType.SNOW_GROUND,
        TileType.ORE_STONE,
        TileType.GRASS_MOSSY,
      ],
    },
  },
};

export function symmetrizeRuleset(ruleset: WfcRuleset): WfcRuleset {
  const cloned: WfcRuleset = {
    ...ruleset,
    rules: {},
  };
  const keys = Object.keys(ruleset.rules).map(Number);
  for (const k of keys) {
    const r = ruleset.rules[k];
    cloned.rules[k] = {
      ...r,
      allowedNeighbors: Array.from(new Set([r.tileId, ...r.allowedNeighbors])),
    };
  }
  for (const kA of keys) {
    const rA = cloned.rules[kA];
    for (const kB of rA.allowedNeighbors) {
      const rB = cloned.rules[kB];
      if (rB && !rB.allowedNeighbors.includes(kA as TileType)) {
        rB.allowedNeighbors.push(kA as TileType);
      }
    }
  }
  return cloned;
}

export function cloneWfcRulesets(source: Record<WfcLayerKind, WfcRuleset>): Record<WfcLayerKind, WfcRuleset> {
  const out = {} as Record<WfcLayerKind, WfcRuleset>;
  for (const k of Object.keys(source) as WfcLayerKind[]) {
    out[k] = symmetrizeRuleset(source[k]);
  }
  return out;
}

export function symmetrizeMacroAdjacency(
  adj: Record<MacroBiomeId, MacroBiomeId[]>
): Record<MacroBiomeId, MacroBiomeId[]> {
  const keys = Object.keys(MACRO_BIOME_LABELS) as MacroBiomeId[];
  const out = {} as Record<MacroBiomeId, MacroBiomeId[]>;
  for (const k of keys) {
    out[k] = Array.from(new Set([k, ...(adj[k] || [])]));
  }
  for (const a of keys) {
    for (const b of out[a]) {
      if (out[b] && !out[b].includes(a)) {
        out[b].push(a);
      }
    }
  }
  return out;
}

export function cloneWfcHierarchyConfig(cfg: WfcHierarchyConfig): WfcHierarchyConfig {
  const miniAreasByBiome = {} as Record<MacroBiomeId, MiniAreaRule[]>;
  const variationSetsByBiome = {} as Record<MacroBiomeId, TileType[]>;
  for (const k of Object.keys(MACRO_BIOME_LABELS) as MacroBiomeId[]) {
    miniAreasByBiome[k] = (cfg.level2.miniAreasByBiome[k] || []).map((m) => ({ ...m }));
    variationSetsByBiome[k] = [...(cfg.level3.variationSetsByBiome[k] || [])];
  }
  return {
    level1: {
      minRegionChunks: Math.max(5, Math.min(10, Math.round(cfg.level1.minRegionChunks))),
      maxRegionChunks: Math.max(5, Math.min(10, Math.round(cfg.level1.maxRegionChunks))),
      surpriseChunkPercent: Math.max(0, Math.min(15, Math.round(cfg.level1.surpriseChunkPercent))),
      uniqueRegionsPerRun: Math.max(3, Math.min(5, Math.round(cfg.level1.uniqueRegionsPerRun))),
      biomeWeights: { ...cfg.level1.biomeWeights },
      biomeAdjacency: symmetrizeMacroAdjacency(cfg.level1.biomeAdjacency),
    },
    level2: {
      blendWidthTiles: Math.max(10, Math.min(30, Math.round(cfg.level2.blendWidthTiles))),
      miniAreaFrequency: Math.max(10, Math.min(85, Math.round(cfg.level2.miniAreaFrequency))),
      miniAreasByBiome,
    },
    level3: {
      blockSizeTiles: Math.max(5, Math.min(20, Math.round(cfg.level3.blockSizeTiles))),
      variationStrength: Math.max(10, Math.min(100, Math.round(cfg.level3.variationStrength))),
      variationSetsByBiome,
    },
  };
}
