/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * cityPipeline.ts - Pipeline Híbrido de Cidades (Terreno + L-Systems/Grid/Ruínas + BSP Parcelas + Multi-Andar).
 */

import { TileType } from '../game/data/worldConfig';
import {
  CityArchetype,
  CityGeneratorConfig,
  DEFAULT_FACTION_ARCHETYPES,
  DistrictTag,
  SettlementBuilding,
  SettlementType,
} from '../game/data/settlementData';
import { createSeededRng } from './wfc';
import { ensureBuildingMultiFloorData } from './organicSettlement';

export interface DistrictStyleInfo {
  tag: DistrictTag;
  label: string;
  floorTile: TileType;
  wallTile: TileType;
  roofColor: string;
}

export const DISTRICT_STYLE_INFO: Record<DistrictTag, DistrictStyleInfo> = {
  Market: {
    tag: 'Market',
    label: 'Mercado & Guildas',
    floorTile: TileType.COBBLESTONE,
    wallTile: TileType.WOOD_WALL,
    roofColor: '#f59e0b',
  },
  Residential: {
    tag: 'Residential',
    label: 'Residencial',
    floorTile: TileType.WOOD_FLOOR,
    wallTile: TileType.WOOD_WALL,
    roofColor: '#10b981',
  },
  Industrial: {
    tag: 'Industrial',
    label: 'Forjas & Oficinas',
    floorTile: TileType.COBBLESTONE,
    wallTile: TileType.STONE_WALL,
    roofColor: '#ef4444',
  },
  Ruins: {
    tag: 'Ruins',
    label: 'Ruínas Antigas',
    floorTile: TileType.MOSS_STONE,
    wallTile: TileType.STONE_WALL,
    roofColor: '#64748b',
  },
  DungeonEntrance: {
    tag: 'DungeonEntrance',
    label: 'Entrada de Cripta',
    floorTile: TileType.CAVE_FLOOR,
    wallTile: TileType.STONE_WALL,
    roofColor: '#a855f7',
  },
  Noble: {
    tag: 'Noble',
    label: 'Distrito Nobre (Z+)',
    floorTile: TileType.WOOD_FLOOR,
    wallTile: TileType.STONE_WALL,
    roofColor: '#38bdf8',
  },
};

export interface CityPipelineResult {
  archetype: CityArchetype;
  streetTilesCount: number;
  parcelCount: number;
  highDistrictCount: number;
  multiFloorBuildingsCount: number;
  buildings: SettlementBuilding[];
}

export function generateCityPreview(
  type: SettlementType,
  factionId: string,
  config: CityGeneratorConfig,
  seed: number
): {
  layer0: Uint8Array;
  elevationMap: Uint8Array;
  result: CityPipelineResult;
} {
  const size = 100;
  const layer0 = new Uint8Array(size * size);
  const elevationMap = new Uint8Array(size * size);
  layer0.fill(TileType.GRASS);

  const archetype: CityArchetype =
    config.factionArchetypes[factionId] || DEFAULT_FACTION_ARCHETYPES[factionId] || 'lsystems';
  const rng = createSeededRng(seed);

  const radius = type === 'metropolis' ? 28 : type === 'city' ? 22 : 15;
  const cx = 50;
  const cy = 50;
  const streetW = Math.max(2, Math.min(4, config.streetWidth || 3));
  let streetTilesCount = 0;
  let highDistrictCount = 0;

  // Passo 1: Terreno base e distrito elevado (para cidades e metrópoles)
  if (type === 'metropolis' || type === 'city') {
    for (let y = cy - radius; y <= cy - 6; y++) {
      for (let x = cx - radius; x <= cx - 6; x++) {
        if (Math.hypot(x - (cx - 14), y - (cy - 14)) <= 10) {
          elevationMap[y * size + x] = 1;
          layer0[y * size + x] = TileType.MOUNTAIN_PEAK;
          highDistrictCount++;
        }
      }
    }
  }

  // Passo 2: Ruas conforme arquétipo (L-Systems / Grid / Ruin)
  const paintStreet = (x: number, y: number) => {
    if (x < 2 || y < 2 || x >= size - 2 || y >= size - 2) return;
    const idx = y * size + x;
    if (layer0[idx] !== TileType.COBBLESTONE) {
      layer0[idx] = archetype === 'ruin' && rng() < 0.35 ? TileType.MOSS_STONE : TileType.COBBLESTONE;
      streetTilesCount++;
    }
  };

  for (let d = -radius; d <= radius; d++) {
    for (let w = -Math.floor(streetW / 2); w <= Math.floor(streetW / 2); w++) {
      paintStreet(cx + d, cy + w);
      paintStreet(cx + w, cy + d);
    }
  }

  if (archetype === 'grid') {
    const step = 10;
    for (let g = -radius + step; g <= radius - step; g += step) {
      for (let d = -radius; d <= radius; d++) {
        paintStreet(cx + d, cy + g);
        paintStreet(cx + g, cy + d);
      }
    }
  } else if (archetype === 'lsystems') {
    for (let b = 0; b < 6; b++) {
      const ang = (b / 6) * Math.PI * 2 + rng() * 0.4;
      for (let r = 4; r <= radius; r++) {
        const sx = Math.round(cx + Math.cos(ang + Math.sin(r * 0.15) * 0.18) * r);
        const sy = Math.round(cy + Math.sin(ang + Math.cos(r * 0.15) * 0.18) * r);
        paintStreet(sx, sy);
        paintStreet(sx + 1, sy);
      }
    }
  } else {
    // Ruin / Voronoi
    for (let ring = 8; ring <= radius; ring += 8) {
      for (let a = 0; a < 48; a++) {
        const theta = (a / 48) * Math.PI * 2;
        if (rng() < 0.78) {
          paintStreet(Math.round(cx + Math.cos(theta) * ring), Math.round(cy + Math.sin(theta) * ring));
        }
      }
    }
  }

  // Passo 3: Parcelas & Edifícios Multi-Andar
  const minP = Math.max(6, Math.min(9, config.parcelMinSize || 6));
  const maxP = Math.max(minP + 1, Math.min(12, config.parcelMaxSize || 10));
  const parcelTarget = type === 'metropolis' ? 10 : type === 'city' ? 7 : 4;
  const buildings: SettlementBuilding[] = [];
  let multiFloorBuildingsCount = 0;

  const tags: DistrictTag[] = ['Market', 'Residential', 'Industrial', 'Noble'];
  for (let i = 0; i < parcelTarget; i++) {
    const ang = (i / parcelTarget) * Math.PI * 2 + 0.35;
    const dist = 7 + (i % 2) * 8;
    const bw = Math.floor(minP + rng() * (maxP - minP));
    const bh = Math.floor(minP + rng() * (maxP - minP));
    const bx = Math.max(6, Math.min(size - bw - 6, Math.round(cx + Math.cos(ang) * dist - bw / 2)));
    const by = Math.max(6, Math.min(size - bh - 6, Math.round(cy + Math.sin(ang) * dist - bh / 2)));
    const tag = tags[i % tags.length];
    const style = DISTRICT_STYLE_INFO[tag];
    const floors = i === 0 || (type === 'metropolis' && i < 4) || (type === 'city' && i < 2) ? 2 + (i === 0 && type === 'metropolis' ? 1 : 0) : 1;

    const rawB: SettlementBuilding = {
      id: `prev_${seed}_${i}`,
      name: `Edifício ${tag} #${i + 1}`,
      x: bx,
      y: by,
      width: bw,
      height: bh,
      wallType: style.wallTile,
      floorType: style.floorTile,
      doorSide: 'south',
      purpose: tag === 'Industrial' ? 'blacksmith' : tag === 'Noble' ? 'castle' : 'house',
      districtTag: tag,
      roofColor: style.roofColor,
      floors,
    };

    const enriched = ensureBuildingMultiFloorData(rawB, seed + i);
    if ((enriched.floors ?? 1) > 1) multiFloorBuildingsCount++;
    buildings.push(enriched);

    for (let ly = 0; ly < enriched.height; ly++) {
      for (let lx = 0; lx < enriched.width; lx++) {
        const isBorder = lx === 0 || ly === 0 || lx === enriched.width - 1 || ly === enriched.height - 1;
        layer0[(enriched.y + ly) * size + (enriched.x + lx)] = isBorder ? enriched.wallType : enriched.floorType;
      }
    }
  }

  return {
    layer0,
    elevationMap,
    result: {
      archetype,
      streetTilesCount,
      parcelCount: buildings.length,
      highDistrictCount,
      multiFloorBuildingsCount,
      buildings,
    },
  };
}
