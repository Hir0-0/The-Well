/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * organicSettlement.ts - Gerador de interiores multi-andar e praças orgânicas de assentamentos.
 */

import { TileType } from '../game/data/worldConfig';
import {
  BuildingFloorData,
  SettlementBuilding,
  SettlementDefinition,
} from '../game/data/settlementData';
import { createSeededRng } from './wfc';

export function ensureBuildingMultiFloorData(
  building: SettlementBuilding,
  settlementSeed: number
): SettlementBuilding {
  const targetFloors =
    building.floors ??
    (building.purpose === 'castle' || building.purpose === 'temple' || building.purpose === 'watchtower'
      ? 3
      : building.purpose === 'inn' || building.purpose === 'blacksmith' || building.purpose === 'alchemist'
      ? 2
      : 1);

  if (targetFloors <= 1) {
    return {
      ...building,
      floors: 1,
      floorGrids: building.floorGrids,
    };
  }

  const rng = createSeededRng((settlementSeed ^ (building.x * 131 + building.y * 977)) >>> 0);
  const floorGrids: BuildingFloorData[] = [];
  const w = Math.max(5, building.width);
  const h = Math.max(5, building.height);

  for (let fl = 0; fl < targetFloors; fl++) {
    const grid = new Array<number>(w * h).fill(building.floorType);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
          grid[y * w + x] = building.wallType;
        }
      }
    }

    const stairUpLocal = fl + 1 < targetFloors ? { x: w - 2, y: 1 } : undefined;
    const stairDownLocal = fl > 0 ? { x: 1, y: 1 } : undefined;

    if (stairUpLocal) {
      grid[stairUpLocal.y * w + stairUpLocal.x] = TileType.STAIRS_UP;
    }
    if (stairDownLocal) {
      grid[stairDownLocal.y * w + stairDownLocal.x] = TileType.STAIRS_DOWN;
    }

    const chestLocal =
      fl > 0
        ? {
            x: Math.max(1, w - 2),
            y: Math.max(1, h - 2),
            opened: false,
            rarity: (fl >= 2 ? 'epic' : rng() < 0.5 ? 'rare' : 'common') as 'common' | 'rare' | 'epic',
          }
        : undefined;

    const furnitureLocals: BuildingFloorData['furnitureLocals'] = [];
    if (fl > 0 && w >= 6 && h >= 6) {
      furnitureLocals.push({
        x: Math.floor(w / 2),
        y: Math.floor(h / 2),
        kind: building.purpose === 'blacksmith' ? 'anvil' : building.purpose === 'temple' ? 'altar' : 'table',
      });
    }

    const miniBossSpawnLocal =
      fl >= 2
        ? {
            x: Math.floor(w / 2),
            y: Math.floor(h / 2),
            mobId: 'cave_skeleton',
          }
        : undefined;

    floorGrids.push({
      floorIndex: fl,
      width: w,
      height: h,
      grid,
      stairUpLocal,
      stairDownLocal,
      chestLocal,
      furnitureLocals,
      miniBossSpawnLocal,
    });
  }

  return {
    ...building,
    floors: targetFloors,
    floorGrids,
  };
}

export function stampSettlementOntoChunk(
  grid: Uint8Array,
  elevationMap: Uint8Array,
  settlement: SettlementDefinition,
  size: number = 100
): void {
  const cx = settlement.centerX;
  const cy = settlement.centerY;
  const rad = settlement.radius;

  // Praça pavimentada & vias principais
  for (let y = Math.max(1, cy - rad); y <= Math.min(size - 2, cy + rad); y++) {
    for (let x = Math.max(1, cx - rad); x <= Math.min(size - 2, cx + rad); x++) {
      const dist = Math.hypot(x - cx, y - cy);
      if (dist <= rad * 0.72) {
        const idx = y * size + x;
        if (Math.abs(x - cx) <= 1 || Math.abs(y - cy) <= 1 || dist <= 4) {
          grid[idx] = TileType.COBBLESTONE;
        } else if (grid[idx] === TileType.WATER || grid[idx] === TileType.DEEP_WATER || grid[idx] === TileType.TREE_OAK || grid[idx] === TileType.TREE_PINE) {
          grid[idx] = TileType.GRASS;
        }
        elevationMap[idx] = 0;
      }
    }
  }

  // Muralha perimetral se aplicável (metrópoles, cidades, vilas, postos)
  const hasWalls =
    settlement.type === 'metropolis' ||
    settlement.type === 'city' ||
    settlement.type === 'town' ||
    settlement.type === 'outpost';

  if (hasWalls) {
    const minX = Math.max(2, cx - rad);
    const maxX = Math.min(size - 3, cx + rad);
    const minY = Math.max(2, cy - rad);
    const maxY = Math.min(size - 3, cy + rad);
    const wallTile = settlement.type === 'town' ? TileType.WOOD_FENCE : TileType.STONE_WALL;

    for (let x = minX; x <= maxX; x++) {
      if (Math.abs(x - cx) > 2) {
        grid[minY * size + x] = wallTile;
        grid[maxY * size + x] = wallTile;
      } else {
        grid[minY * size + x] = TileType.COBBLESTONE;
        grid[maxY * size + x] = TileType.COBBLESTONE;
      }
    }
    for (let y = minY; y <= maxY; y++) {
      if (Math.abs(y - cy) > 2) {
        grid[y * size + minX] = wallTile;
        grid[y * size + maxX] = wallTile;
      } else {
        grid[y * size + minX] = TileType.COBBLESTONE;
        grid[y * size + maxX] = TileType.COBBLESTONE;
      }
    }
  }

  // Carimbar edifícios do assentamento
  for (const b of settlement.buildings) {
    for (let ly = 0; ly < b.height; ly++) {
      for (let lx = 0; lx < b.width; lx++) {
        const wx = b.x + lx;
        const wy = b.y + ly;
        if (wx < 0 || wy < 0 || wx >= size || wy >= size) continue;
        const idx = wy * size + wx;
        const isBorder = lx === 0 || ly === 0 || lx === b.width - 1 || ly === b.height - 1;
        grid[idx] = isBorder ? b.wallType : b.floorType;
      }
    }

    // Porta de entrada
    let doorX = b.x + Math.floor(b.width / 2);
    let doorY = b.y + b.height - 1;
    if (b.doorSide === 'north') doorY = b.y;
    else if (b.doorSide === 'west') {
      doorX = b.x;
      doorY = b.y + Math.floor(b.height / 2);
    } else if (b.doorSide === 'east') {
      doorX = b.x + b.width - 1;
      doorY = b.y + Math.floor(b.height / 2);
    }
    if (doorX >= 0 && doorX < size && doorY >= 0 && doorY < size) {
      grid[doorY * size + doorX] = b.floorType;
      // Patch 5.2 Etapa D: Calçada alinhada conectando a porta do edifício até a avenida central
      const stepX = b.doorSide === 'west' ? -1 : b.doorSide === 'east' ? 1 : 0;
      const stepY = b.doorSide === 'north' ? -1 : b.doorSide === 'south' ? 1 : 0;
      let px = doorX + stepX;
      let py = doorY + stepY;
      for (let steps = 0; steps < 12; steps++) {
        if (px <= 1 || py <= 1 || px >= size - 2 || py >= size - 2) break;
        const idx = py * size + px;
        if (grid[idx] === TileType.STONE_WALL || grid[idx] === TileType.WOOD_WALL) break;
        grid[idx] = TileType.COBBLESTONE;
        elevationMap[idx] = 0;
        if (stepY !== 0 && Math.abs(py - cy) <= 1) break;
        if (stepX !== 0 && Math.abs(px - cx) <= 1) break;
        px += stepX;
        py += stepY;
      }
    }

    // Escada interna no térreo se edifício possuir múltiplos andares
    if ((b.floors ?? 1) > 1 && b.floorGrids?.[1]) {
      const stairX = b.x + Math.max(1, b.width - 2);
      const stairY = b.y + 1;
      if (stairX >= 0 && stairX < size && stairY >= 0 && stairY < size) {
        grid[stairY * size + stairX] = TileType.STAIRS_UP;
      }
    }
  }

  // Patch 5.3 Etapa 1: Porto Seguro — Hub Circular Compacto ao redor de (50, 50)
  if (settlement.id === 'settlement_porto_seguro') {
    const canPaveOutside = (tx: number, ty: number): boolean => {
      if (tx <= 1 || ty <= 1 || tx >= size - 2 || ty >= size - 2) return false;
      const t = grid[ty * size + tx];
      return (
        t !== TileType.STONE_WALL &&
        t !== TileType.WOOD_WALL &&
        t !== TileType.WOOD_FLOOR &&
        t !== TileType.STAIRS_UP
      );
    };
    const paveTile = (tx: number, ty: number) => {
      if (!canPaveOutside(tx, ty)) return;
      const idx = ty * size + tx;
      grid[idx] = TileType.COBBLESTONE;
      elevationMap[idx] = 0;
    };

    // 1. Praça central pavimentada (raio 6 ao redor de 50, 50)
    for (let y = 44; y <= 56; y++) {
      for (let x = 44; x <= 56; x++) {
        if (Math.hypot(x - 50, y - 50) <= 6.0) {
          paveTile(x, y);
        }
      }
    }

    // 2. Calçadas contínuas conectando Ala Norte, Ala Sul, Recuo Cívico a Oeste e Ala Leste (Boneco de Treino)
    for (let x = 42; x <= 59; x++) {
      paveTile(x, 45);
      paveTile(x, 46);
      paveTile(x, 54);
      paveTile(x, 55);
    }
    for (let y = 46; y <= 54; y++) {
      paveTile(43, y);
      paveTile(44, y);
      paveTile(45, y);
      paveTile(46, y);
      paveTile(57, y);
      paveTile(58, y);
    }
    // Avenida Leste alinhada ao Boneco de Treino em (58, 49) e Avenida Oeste até o Recuo Cívico
    for (let x = 38; x <= 62; x++) {
      paveTile(x, 49);
      paveTile(x, 50);
      paveTile(x, 51);
    }

    // 3. Elementos centrais e simétricos da praça (Poço em 50,50; Fogueira comunitária reservada em 50,52; 4 postes sem bloqueio)
    grid[50 * size + 50] = TileType.WELL;
    elevationMap[50 * size + 50] = 0;
    paveTile(50, 52); // Base limpa para a Fogueira Comunitária acesa
    grid[46 * size + 47] = TileType.STREET_LAMP;
    grid[46 * size + 53] = TileType.STREET_LAMP;
    grid[54 * size + 47] = TileType.STREET_LAMP;
    grid[54 * size + 53] = TileType.STREET_LAMP;
    // Ala Leste: Boneco de Treino alinhado à avenida Leste em (58, 49)
    grid[49 * size + 58] = TileType.TRAINING_DUMMY;
    elevationMap[49 * size + 58] = 0;
  } else if (settlement.id === 'settlement_borda_poco') {
    // Patch 5.2 Etapa D: Avenida central e beco transversal perfeitamente alinhados na Vila da Borda do Poço
    for (let y = 47; y <= 49; y++) {
      for (let x = 12; x <= 30; x++) {
        grid[y * size + x] = TileType.COBBLESTONE;
        elevationMap[y * size + x] = 0;
      }
    }
    for (let y = 38; y <= 58; y++) {
      for (let x = 20; x <= 21; x++) {
        grid[y * size + x] = TileType.COBBLESTONE;
        elevationMap[y * size + x] = 0;
      }
    }
    // 4 postes simétricos ao longo da avenida principal (zero colisão com NPCs, Mural ou portas)
    const bordaLamps: Array<[number, number]> = [
      [14, 46],
      [27, 46],
      [14, 50],
      [27, 50],
    ];
    for (const [lx, ly] of bordaLamps) {
      grid[ly * size + lx] = TileType.STREET_LAMP;
      elevationMap[ly * size + lx] = 0;
    }
  } else {
    // Postes básicos ao redor da praça central
    const lampOffsets = [
      [-3, -3],
      [3, -3],
      [-3, 3],
      [3, 3],
    ];
    for (const [ox, oy] of lampOffsets) {
      const lx = cx + ox;
      const ly = cy + oy;
      if (lx > 0 && ly > 0 && lx < size - 1 && ly < size - 1) {
        grid[ly * size + lx] = TileType.STREET_LAMP;
      }
    }
  }
}
