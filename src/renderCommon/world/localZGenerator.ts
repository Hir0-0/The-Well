/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * localZGenerator.ts - Gerador de elevações locais (montanhas Z+1..Z+10) e mini-dungeons subterrâneas (Z=-1).
 */

import { TileType } from '../game/data/worldConfig';
import { createSeededRng } from './wfc';

export interface LocalZChunkData {
  elevationMap: Uint8Array;
  hasLocalMountain: boolean;
  mountainPeakHeight: number;
  hasLocalDungeon: boolean;
  dungeonRoomCount: number;
  dungeonGrid: Uint8Array;
  stairUpCoords: Array<{ x: number; y: number }>;
  stairDownCoords: Array<{ x: number; y: number }>;
  rampCoords: Array<{ x: number; y: number; fromZ: number; toZ: number }>;
}

export function generateLocalZChunkData(
  chunkX: number,
  chunkY: number,
  seedMontanha: number,
  seedEstruturas: number,
  hasSettlement: boolean
): LocalZChunkData {
  const size = 100;
  const total = size * size;
  const elevationMap = new Uint8Array(total);
  const dungeonGrid = new Uint8Array(total);
  dungeonGrid.fill(TileType.CAVE_WALL);

  const stairUpCoords: Array<{ x: number; y: number }> = [];
  const stairDownCoords: Array<{ x: number; y: number }> = [];
  const rampCoords: Array<{ x: number; y: number; fromZ: number; toZ: number }> = [];

  const chunkSeed = ((chunkX * 73856093) ^ (chunkY * 19349663) ^ seedMontanha) >>> 0;
  const rng = createSeededRng(chunkSeed);

  let hasLocalMountain = false;
  let mountainPeakHeight = 0;

  // Evita colocar montanhas enormes no centro de Porto Seguro (0,0)
  const isStarterChunk = chunkX === 0 && chunkY === 0;
  const mountainRoll = rng();

  if (!hasSettlement && mountainRoll < 0.42) {
    hasLocalMountain = true;
    const peakMax = isStarterChunk ? 2 : Math.floor(2 + rng() * 5); // até +6..+7
    const centerX = isStarterChunk ? 82 : Math.floor(22 + rng() * 56);
    const centerY = isStarterChunk ? 20 : Math.floor(22 + rng() * 56);
    const radius = isStarterChunk ? 12 : Math.floor(14 + rng() * 14);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const d = Math.hypot(x - centerX, y - centerY);
        if (d < radius) {
          const t = 1 - d / radius;
          const wobble = Math.sin(x * 0.25 + chunkSeed) * 0.1 + Math.cos(y * 0.25 - chunkSeed) * 0.1;
          const h = Math.max(0, Math.min(peakMax, Math.floor((t + wobble) * (peakMax + 0.6))));
          elevationMap[y * size + x] = h;
          if (h > mountainPeakHeight) mountainPeakHeight = h;
        }
      }
    }

    // Garante rampa conectando base -> topo
    for (let step = 1; step <= mountainPeakHeight; step++) {
      const rx = Math.max(2, Math.min(97, centerX - radius + step * 2));
      const ry = Math.max(2, Math.min(97, centerY));
      rampCoords.push({ x: rx, y: ry, fromZ: step - 1, toZ: step });
    }
  } else if (isStarterChunk) {
    // Pequeno mirante noroeste no chunk inicial para demonstração imediata
    hasLocalMountain = true;
    mountainPeakHeight = 2;
    for (let y = 8; y <= 22; y++) {
      for (let x = 76; x <= 92; x++) {
        const d = Math.hypot(x - 84, y - 15);
        if (d <= 7.5) {
          elevationMap[y * size + x] = d <= 3.5 ? 2 : 1;
        }
      }
    }
    rampCoords.push({ x: 77, y: 15, fromZ: 0, toZ: 1 });
    rampCoords.push({ x: 81, y: 15, fromZ: 1, toZ: 2 });
  }

  // Mini-dungeon em Z=-1 (salas conectadas por corredores)
  const dSeed = ((chunkX * 83492791) ^ (chunkY * 2971215073) ^ seedEstruturas) >>> 0;
  const dRng = createSeededRng(dSeed);
  const hasLocalDungeon = !hasSettlement || isStarterChunk || dRng() < 0.55;
  let dungeonRoomCount = 0;

  if (hasLocalDungeon) {
    const targetRooms = isStarterChunk ? 12 : Math.floor(8 + dRng() * 10);
    const centers: Array<{ x: number; y: number }> = [];

    for (let i = 0; i < targetRooms; i++) {
      const rw = Math.floor(5 + dRng() * 7);
      const rh = Math.floor(5 + dRng() * 7);
      const rx = Math.floor(6 + dRng() * (size - rw - 12));
      const ry = Math.floor(6 + dRng() * (size - rh - 12));

      for (let y = ry; y < ry + rh; y++) {
        for (let x = rx; x < rx + rw; x++) {
          const idx = y * size + x;
          dungeonGrid[idx] = TileType.CAVE_FLOOR;
          if (dRng() < 0.03) {
            dungeonGrid[idx] = TileType.CAVE_CRYSTAL;
          } else if (dRng() < 0.025) {
            dungeonGrid[idx] = TileType.ORE_IRON;
          } else if (dRng() < 0.012) {
            dungeonGrid[idx] = TileType.ORE_GOLD;
          }
        }
      }
      centers.push({ x: Math.floor(rx + rw / 2), y: Math.floor(ry + rh / 2) });
      dungeonRoomCount++;
    }

    // Conectar salas em cadeia L
    for (let i = 1; i < centers.length; i++) {
      const a = centers[i - 1];
      const b = centers[i];
      let cx = a.x;
      let cy = a.y;
      while (cx !== b.x) {
        dungeonGrid[cy * size + cx] = TileType.CAVE_FLOOR;
        cx += cx < b.x ? 1 : -1;
      }
      while (cy !== b.y) {
        dungeonGrid[cy * size + cx] = TileType.CAVE_FLOOR;
        cy += cy < b.y ? 1 : -1;
      }
    }

    if (centers.length > 0) {
      const entry = isStarterChunk ? { x: 50, y: 15 } : centers[0];
      // Conecta entrada canônica da cripta
      if (isStarterChunk) {
        const a = entry;
        const b = centers[0];
        let cx = a.x;
        let cy = a.y;
        while (cx !== b.x) {
          dungeonGrid[cy * size + cx] = TileType.CAVE_FLOOR;
          cx += cx < b.x ? 1 : -1;
        }
        while (cy !== b.y) {
          dungeonGrid[cy * size + cx] = TileType.CAVE_FLOOR;
          cy += cy < b.y ? 1 : -1;
        }
      }
      dungeonGrid[entry.y * size + entry.x] = TileType.STAIRS_UP;
      stairDownCoords.push({ x: entry.x, y: entry.y });
      stairUpCoords.push({ x: entry.x, y: entry.y });
    }
  }

  return {
    elevationMap,
    hasLocalMountain,
    mountainPeakHeight,
    hasLocalDungeon,
    dungeonRoomCount,
    dungeonGrid,
    stairUpCoords,
    stairDownCoords,
    rampCoords,
  };
}
