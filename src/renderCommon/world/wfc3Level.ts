/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * wfc3Level.ts - Gerador WFC Hierárquico 3 Níveis:
 * Nível 1 (Regiões Macro 5-10 chunks), Nível 2 (Blend de bordas & mini-áreas),
 * Nível 3 (Variações 10x10 de solo e flora).
 */

import { TileType, TILE_DEFINITIONS } from '../game/data/worldConfig';
import {
  DEFAULT_WFC_HIERARCHY_CONFIG,
  DEFAULT_WFC_RULESETS,
  MACRO_BIOME_LABELS,
  MacroBiomeId,
  WfcHierarchyConfig,
  WfcLayerKind,
  WfcRuleset,
} from './data/wfcRules';
import { createSeededRng, generateWfcGrid, runFloodFillBfs } from './wfc';

export interface UniqueRegionInfo {
  id: string;
  title: string;
  biome: MacroBiomeId;
  macroOffsetX: number;
  macroOffsetY: number;
}

export interface ChunkMacroResolution {
  macroRegionId: string;
  macroX: number;
  macroY: number;
  biome: MacroBiomeId;
  biomeLabel: string;
  isUniqueRegion: boolean;
  uniqueRegionTitle: string | null;
  isSurpriseChunk: boolean;
  surpriseTitle: string | null;
}

export interface ChunkWfc3PreviewMeta {
  cx: number;
  cy: number;
  biome: MacroBiomeId;
  biomeLabel: string;
  isUnique: boolean;
  isSurprise: boolean;
  miniAreas: string[];
  variationCount: number;
  floodFillPassed: boolean;
}

export interface Wfc3x3PreviewResult {
  sizePerChunk: number;
  totalWidth: number;
  totalHeight: number;
  compositeGrid: Uint8Array;
  chunksMeta: ChunkWfc3PreviewMeta[];
  uniqueRegionsInRun: UniqueRegionInfo[];
}

const UNIQUE_REGION_TITLES: Record<MacroBiomeId, string[]> = {
  forest: ['Bosque Ancestral de Elderglen', 'Vale das Sequoias Douradas'],
  desert: ['Mar de Dunas Carmesim', 'Cânion do Sol Partido'],
  tundra: ['Geleira do Norte Eterno', 'Fiorde dos Ecos Brancos'],
  swamp: ['Brejo das Raízes Sombrias', 'Charco da Lua Turva'],
  volcanic: ['Caldeira de Obsidiana', 'Planalto das Cinzas Vivas'],
  mountain: ['Cordilheira dos Titãs', 'Picos da Aurora Fria'],
};

const SURPRISE_TITLES = [
  'Oásis Escondido',
  'Clareira Rúnica',
  'Cratera Fértil',
  'Lagoa dos Sussurros',
  'Bosque Bioluminescente',
];

export function resolveUniqueRegionsForSeed(
  seed: number,
  config: WfcHierarchyConfig = DEFAULT_WFC_HIERARCHY_CONFIG
): UniqueRegionInfo[] {
  const rng = createSeededRng((seed ^ 0x9e3779b9) >>> 0);
  const count = Math.max(3, Math.min(5, config.level1.uniqueRegionsPerRun || 4));
  const biomes = Object.keys(MACRO_BIOME_LABELS) as MacroBiomeId[];
  const list: UniqueRegionInfo[] = [];

  for (let i = 0; i < count; i++) {
    const biome = biomes[(i + Math.floor(rng() * biomes.length)) % biomes.length];
    const titles = UNIQUE_REGION_TITLES[biome];
    const title = titles[i % titles.length];
    const angle = (i / count) * Math.PI * 2 + rng() * 0.5;
    const dist = 1 + (i % 2);
    list.push({
      id: `uniq_${i}_${biome}`,
      title,
      biome,
      macroOffsetX: Math.round(Math.cos(angle) * dist),
      macroOffsetY: Math.round(Math.sin(angle) * dist),
    });
  }
  return list;
}

export function resolveChunkMacroRegion(
  cx: number,
  cy: number,
  seed: number,
  config: WfcHierarchyConfig = DEFAULT_WFC_HIERARCHY_CONFIG
): ChunkMacroResolution {
  const regionSpan = Math.max(
    5,
    Math.min(10, Math.round((config.level1.minRegionChunks + config.level1.maxRegionChunks) / 2))
  );
  const macroX = Math.floor(cx / regionSpan);
  const macroY = Math.floor(cy / regionSpan);
  const macroRegionId = `R(${macroX},${macroY})`;

  // Chunk (0,0) e vizinhos imediatos respeitam a geografia canônica do mundo
  let biome: MacroBiomeId = 'forest';
  let isUniqueRegion = false;
  let uniqueRegionTitle: string | null = null;

  if (cx === 0 && cy === 0) {
    biome = 'forest';
  } else if (cx === 1 && cy === 0) {
    biome = 'mountain';
  } else if (cx === -1 && cy === 0) {
    biome = 'desert';
  } else if (cx === 0 && cy === 1) {
    biome = 'forest';
  } else if (cx === 0 && cy === -1) {
    biome = 'swamp';
  } else if (cx === 1 && cy === -1) {
    biome = 'volcanic';
  } else if (macroX === 0 && macroY === 0) {
    const localSeed = ((cx * 73856093) ^ (cy * 19349663) ^ seed) >>> 0;
    const r = createSeededRng(localSeed)();
    if (cx > 0 && cy < 0) biome = r < 0.5 ? 'volcanic' : 'tundra';
    else if (cx < 0 && cy > 0) biome = 'swamp';
    else if (cx > 0 && cy > 0) biome = 'desert';
    else biome = 'forest';
  } else {
    const uniques = resolveUniqueRegionsForSeed(seed, config);
    const matchedUnique = uniques.find((u) => u.macroOffsetX === macroX && u.macroOffsetY === macroY);
    if (matchedUnique) {
      biome = matchedUnique.biome;
      isUniqueRegion = true;
      uniqueRegionTitle = matchedUnique.title;
    } else {
      const mSeed = ((macroX * 73856093) ^ (macroY * 83492791) ^ seed) >>> 0;
      const rng = createSeededRng(mSeed);
      const weights = config.level1.biomeWeights;
      const entries = (Object.keys(MACRO_BIOME_LABELS) as MacroBiomeId[]).map((id) => ({
        id,
        w: Math.max(1, weights[id] ?? 30),
      }));
      const total = entries.reduce((acc, e) => acc + e.w, 0);
      let roll = rng() * total;
      for (const e of entries) {
        roll -= e.w;
        if (roll <= 0) {
          biome = e.id;
          break;
        }
      }
    }
  }

  const cSeed = ((cx * 92821) ^ (cy * 53987) ^ seed) >>> 0;
  const cRng = createSeededRng(cSeed);
  const surpriseChance = (config.level1.surpriseChunkPercent || 0) / 100;
  const isSurpriseChunk = !(cx === 0 && cy === 0) && cRng() < surpriseChance;
  const surpriseTitle = isSurpriseChunk
    ? SURPRISE_TITLES[Math.floor(cRng() * SURPRISE_TITLES.length)]
    : null;

  return {
    macroRegionId,
    macroX,
    macroY,
    biome,
    biomeLabel: MACRO_BIOME_LABELS[biome].name,
    isUniqueRegion,
    uniqueRegionTitle,
    isSurpriseChunk,
    surpriseTitle,
  };
}

export function generateWfc3ChunkGrid(
  cx: number,
  cy: number,
  seed: number,
  hierarchyConfig: WfcHierarchyConfig = DEFAULT_WFC_HIERARCHY_CONFIG,
  rulesets: Record<WfcLayerKind, WfcRuleset> = DEFAULT_WFC_RULESETS
): {
  grid: Uint8Array;
  meta: ChunkWfc3PreviewMeta;
  macro: ChunkMacroResolution;
} {
  const size = 100;
  const macro = resolveChunkMacroRegion(cx, cy, seed, hierarchyConfig);
  const rulesetKind = MACRO_BIOME_LABELS[macro.biome].rulesetKind;
  const ruleset = rulesets[rulesetKind] || DEFAULT_WFC_RULESETS.surface_forest;

  const chunkSeed = ((cx * 73856093) ^ (cy * 19349663) ^ seed) >>> 0;
  const wfc = generateWfcGrid(size, chunkSeed, ruleset, undefined, 2);
  const grid = wfc.grid;
  const rng = createSeededRng((chunkSeed ^ 0x517cc1b7) >>> 0);

  // Nível 3: sub-blocos de variação orgânica (10x10 padrão)
  const blockSize = Math.max(5, Math.min(20, hierarchyConfig.level3.blockSizeTiles || 10));
  const varChance = (hierarchyConfig.level3.variationStrength || 60) / 100;
  const varSet = hierarchyConfig.level3.variationSetsByBiome[macro.biome] || [ruleset.defaultTile];

  if (varSet.length > 0) {
    for (let by = 0; by < size; by += blockSize) {
      for (let bx = 0; bx < size; bx += blockSize) {
        const blockTile = varSet[Math.floor(rng() * varSet.length)];
        if (rng() > varChance) continue;
        for (let dy = 0; dy < blockSize && by + dy < size; dy++) {
          for (let dx = 0; dx < blockSize && bx + dx < size; dx++) {
            const idx = (by + dy) * size + (bx + dx);
            const cur = grid[idx] as TileType;
            const curDef = TILE_DEFINITIONS[cur];
            if (!curDef?.isSolid && rng() < 0.42) {
              grid[idx] = blockTile;
            }
          }
        }
      }
    }
  }

  // Nível 2: Mini-áreas temáticas no chunk (2-3 bolsos)
  const enabledMiniAreas = (hierarchyConfig.level2.miniAreasByBiome[macro.biome] || []).filter(
    (m) => m.enabled && m.weight > 0
  );
  const pickedMiniAreas: string[] = [];
  if (enabledMiniAreas.length > 0 && rng() * 100 <= hierarchyConfig.level2.miniAreaFrequency) {
    const pocketCount = 2;
    for (let p = 0; p < pocketCount; p++) {
      const areaRule = enabledMiniAreas[Math.floor(rng() * enabledMiniAreas.length)];
      pickedMiniAreas.push(areaRule.label);
      const px = Math.floor(15 + rng() * 70);
      const py = Math.floor(15 + rng() * 70);
      const rad = Math.floor(5 + rng() * 6);
      for (let dy = -rad; dy <= rad; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          const d = Math.hypot(dx, dy);
          if (d > rad) continue;
          const nx = px + dx;
          const ny = py + dy;
          if (nx < 1 || ny < 1 || nx >= size - 1 || ny >= size - 1) continue;
          const idx = ny * size + nx;
          if (areaRule.type === 'pond' || areaRule.type === 'oasis' || areaRule.type === 'frozen_pond') {
            grid[idx] = d < rad * 0.55 ? TileType.WATER : TileType.REEDS;
          } else if (areaRule.type === 'glade' || areaRule.type === 'alpine_meadow') {
            grid[idx] = rng() < 0.2 ? TileType.FLOWER_RED : rng() < 0.35 ? TileType.FLOWER_BLUE : TileType.GRASS_LUSH;
          } else if (areaRule.type === 'herb_patch') {
            grid[idx] = rng() < 0.35 ? TileType.TOXIC_HERB : TileType.SWAMP_MUD;
          } else if (areaRule.type === 'crystal_field') {
            grid[idx] = rng() < 0.18 ? TileType.ICE_CRYSTAL : TileType.SNOW_DRIFT;
          } else if (areaRule.type === 'ore_vein' || areaRule.type === 'rock_quarry') {
            grid[idx] = rng() < 0.22 ? TileType.ORE_COPPER : TileType.MOSS_STONE;
          }
        }
      }
    }
  }
  if (pickedMiniAreas.length === 0) pickedMiniAreas.push('Terreno Contínuo');

  // Nível 2: Blend de fronteira com chunks vizinhos de bioma diferente
  const blendWidth = Math.max(10, Math.min(30, hierarchyConfig.level2.blendWidthTiles || 20));
  const northBiome = resolveChunkMacroRegion(cx, cy - 1, seed, hierarchyConfig).biome;
  const westBiome = resolveChunkMacroRegion(cx - 1, cy, seed, hierarchyConfig).biome;

  const blendTileFor = (b: MacroBiomeId): TileType => {
    if (b === 'desert') return TileType.SAND;
    if (b === 'tundra') return TileType.SNOW_GROUND;
    if (b === 'swamp') return TileType.SWAMP_MUD;
    if (b === 'mountain' || b === 'volcanic') return TileType.MOSS_STONE;
    return TileType.GRASS_WILD;
  };

  if (northBiome !== macro.biome) {
    const bt = blendTileFor(northBiome);
    for (let y = 0; y < blendWidth; y++) {
      const prob = (1 - y / blendWidth) * 0.65;
      for (let x = 0; x < size; x++) {
        if (!TILE_DEFINITIONS[grid[y * size + x] as TileType]?.isSolid && rng() < prob) {
          grid[y * size + x] = bt;
        }
      }
    }
  }
  if (westBiome !== macro.biome) {
    const bt = blendTileFor(westBiome);
    for (let x = 0; x < blendWidth; x++) {
      const prob = (1 - x / blendWidth) * 0.65;
      for (let y = 0; y < size; y++) {
        if (!TILE_DEFINITIONS[grid[y * size + x] as TileType]?.isSolid && rng() < prob) {
          grid[y * size + x] = bt;
        }
      }
    }
  }

  const ff = runFloodFillBfs(grid, size, 50, 50);

  return {
    grid,
    macro,
    meta: {
      cx,
      cy,
      biome: macro.biome,
      biomeLabel: macro.biomeLabel,
      isUnique: macro.isUniqueRegion,
      isSurprise: macro.isSurpriseChunk,
      miniAreas: pickedMiniAreas,
      variationCount: Math.max(5, varSet.length),
      floodFillPassed: ff.passed,
    },
  };
}

export function generateWfc3x3Preview(
  seed: number,
  hierarchyConfig: WfcHierarchyConfig = DEFAULT_WFC_HIERARCHY_CONFIG,
  rulesets: Record<WfcLayerKind, WfcRuleset> = DEFAULT_WFC_RULESETS,
  centerCx: number = 1,
  centerCy: number = 1
): Wfc3x3PreviewResult {
  const sizePerChunk = 100;
  const totalWidth = sizePerChunk * 3;
  const totalHeight = sizePerChunk * 3;
  const compositeGrid = new Uint8Array(totalWidth * totalHeight);
  const chunksMeta: ChunkWfc3PreviewMeta[] = [];

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = centerCx + dx;
      const cy = centerCy + dy;
      const res = generateWfc3ChunkGrid(cx, cy, seed, hierarchyConfig, rulesets);
      chunksMeta.push(res.meta);

      const offsetX = (dx + 1) * sizePerChunk;
      const offsetY = (dy + 1) * sizePerChunk;
      for (let ly = 0; ly < sizePerChunk; ly++) {
        const srcOff = ly * sizePerChunk;
        const dstOff = (offsetY + ly) * totalWidth + offsetX;
        compositeGrid.set(res.grid.subarray(srcOff, srcOff + sizePerChunk), dstOff);
      }
    }
  }

  return {
    sizePerChunk,
    totalWidth,
    totalHeight,
    compositeGrid,
    chunksMeta,
    uniqueRegionsInRun: resolveUniqueRegionsForSeed(seed, hierarchyConfig),
  };
}
