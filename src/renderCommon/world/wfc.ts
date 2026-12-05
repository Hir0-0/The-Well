/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * wfc.ts - Motor WFC (Wave Function Collapse) + Validação de Navegabilidade por Flood-Fill BFS.
 */

import { TileType, TILE_DEFINITIONS } from '../game/data/worldConfig';
import { WfcRuleset } from './data/wfcRules';

export interface WfcGridResult {
  grid: Uint8Array;
  collapsed: boolean;
  contradictions: number;
  steps: number;
}

export interface FloodFillResult {
  passed: boolean;
  walkableCount: number;
  visitedCount: number;
  reachableMask: Uint8Array;
}

export function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashCoords2D(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function generateWfcGrid(
  size: number,
  seed: number,
  ruleset: WfcRuleset,
  fixedMask?: Uint8Array,
  smoothingPasses: number = 2
): WfcGridResult {
  const total = size * size;
  const grid = new Uint8Array(total);
  const rng = createSeededRng(seed);

  const ruleList = Object.values(ruleset.rules).filter((r) => r.weight > 0);
  if (ruleList.length === 0) {
    grid.fill(ruleset.defaultTile);
    return { grid, collapsed: true, contradictions: 0, steps: total };
  }

  let totalWeight = 0;
  for (const r of ruleList) totalWeight += r.weight;

  const pickWeightedTile = (affinityBiasTile?: TileType, affinityFactor: number = 1): TileType => {
    if (affinityBiasTile !== undefined && affinityFactor > 1) {
      const biasRule = ruleset.rules[affinityBiasTile];
      if (biasRule && biasRule.weight > 0) {
        const affChance = Math.min(0.68, (biasRule.clusterAffinity ?? 3.0) * 0.08 * affinityFactor);
        if (rng() < affChance) return affinityBiasTile;
      }
    }
    let roll = rng() * totalWeight;
    for (const r of ruleList) {
      roll -= r.weight;
      if (roll <= 0) return r.tileId;
    }
    return ruleset.defaultTile;
  };

  let contradictions = 0;

  // Passo 1: Colapso determinístico com coerência de vizinhos imediatos
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      if (fixedMask && fixedMask[idx] !== 255) {
        grid[idx] = fixedMask[idx];
        continue;
      }

      const westTile = x > 0 ? (grid[idx - 1] as TileType) : undefined;
      const northTile = y > 0 ? (grid[idx - size] as TileType) : undefined;

      const westAllowed = westTile !== undefined ? ruleset.rules[westTile]?.allowedNeighbors : undefined;
      const northAllowed = northTile !== undefined ? ruleset.rules[northTile]?.allowedNeighbors : undefined;

      let candidates = ruleList;
      if (westAllowed || northAllowed) {
        const filtered = ruleList.filter((r) => {
          const okW = !westAllowed || westAllowed.includes(r.tileId);
          const okN = !northAllowed || northAllowed.includes(r.tileId);
          return okW && okN;
        });
        if (filtered.length > 0) {
          candidates = filtered;
        } else {
          contradictions++;
        }
      }

      const biasTile = westTile !== undefined && rng() < 0.55 ? westTile : northTile;
      if (candidates === ruleList) {
        grid[idx] = pickWeightedTile(biasTile, 1.1);
      } else {
        let subTotal = 0;
        for (const c of candidates) {
          const boost = c.tileId === biasTile ? Math.max(1, c.clusterAffinity ?? 2.5) : 1;
          subTotal += c.weight * boost;
        }
        let roll = rng() * subTotal;
        let chosen = candidates[0].tileId;
        for (const c of candidates) {
          const boost = c.tileId === biasTile ? Math.max(1, c.clusterAffinity ?? 2.5) : 1;
          roll -= c.weight * boost;
          if (roll <= 0) {
            chosen = c.tileId;
            break;
          }
        }
        grid[idx] = chosen;
      }
    }
  }

  // Passo 2: Suavização orgânica (clusterização estilo autômato celular leve)
  for (let pass = 0; pass < smoothingPasses; pass++) {
    const snapshot = new Uint8Array(grid);
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const idx = y * size + x;
        if (fixedMask && fixedMask[idx] !== 255) continue;
        const cur = snapshot[idx] as TileType;
        const rule = ruleset.rules[cur];
        if (!rule) continue;

        const n1 = snapshot[idx - 1];
        const n2 = snapshot[idx + 1];
        const n3 = snapshot[idx - size];
        const n4 = snapshot[idx + size];
        let sameCount = 0;
        if (n1 === cur) sameCount++;
        if (n2 === cur) sameCount++;
        if (n3 === cur) sameCount++;
        if (n4 === cur) sameCount++;

        if (sameCount === 0 && (rule.clusterAffinity ?? 3) >= 3.0) {
          grid[idx] = rng() < 0.5 ? n1 : n3;
        }
      }
    }
  }

  return {
    grid,
    collapsed: true,
    contradictions,
    steps: total,
  };
}

export function runFloodFillBfs(
  grid: Uint8Array,
  size: number,
  startX: number,
  startY: number
): FloodFillResult {
  const total = size * size;
  const reachableMask = new Uint8Array(total);
  let walkableCount = 0;

  for (let i = 0; i < total; i++) {
    const def = TILE_DEFINITIONS[grid[i] as TileType];
    if (!def || !def.isSolid) walkableCount++;
  }

  const clamp = (v: number) => Math.max(0, Math.min(size - 1, Math.floor(v)));
  let sx = clamp(startX);
  let sy = clamp(startY);

  // Encontra o tile andável mais próximo caso o ponto inicial seja sólido
  const startIdx = sy * size + sx;
  const startDef = TILE_DEFINITIONS[grid[startIdx] as TileType];
  if (startDef?.isSolid) {
    let found = false;
    for (let r = 1; r < 12 && !found; r++) {
      for (let dy = -r; dy <= r && !found; dy++) {
        for (let dx = -r; dx <= r && !found; dx++) {
          const nx = clamp(sx + dx);
          const ny = clamp(sy + dy);
          const nd = TILE_DEFINITIONS[grid[ny * size + nx] as TileType];
          if (!nd || !nd.isSolid) {
            sx = nx;
            sy = ny;
            found = true;
          }
        }
      }
    }
  }

  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  const seedIdx = sy * size + sx;
  const seedDef = TILE_DEFINITIONS[grid[seedIdx] as TileType];
  if (!seedDef || !seedDef.isSolid) {
    reachableMask[seedIdx] = 1;
    queue[tail++] = seedIdx;
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % size;
    const y = (idx - x) / size;

    const neighbors = [
      x > 0 ? idx - 1 : -1,
      x + 1 < size ? idx + 1 : -1,
      y > 0 ? idx - size : -1,
      y + 1 < size ? idx + size : -1,
    ];

    for (const nIdx of neighbors) {
      if (nIdx < 0 || reachableMask[nIdx]) continue;
      const def = TILE_DEFINITIONS[grid[nIdx] as TileType];
      if (def && def.isSolid) continue;
      reachableMask[nIdx] = 1;
      queue[tail++] = nIdx;
    }
  }

  const visitedCount = tail;
  const ratio = walkableCount > 0 ? visitedCount / walkableCount : 1;
  const passed = visitedCount >= Math.min(200, walkableCount) && ratio >= 0.72;

  return {
    passed,
    walkableCount,
    visitedCount,
    reachableMask,
  };
}
