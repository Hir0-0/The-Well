/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * mapTileRenderer.ts - Rasterizador cartográfico Tile-as-Point e cache offscreen de chunks 100x100.
 */

import { TileType, TILE_DEFINITIONS } from '../game/data/worldConfig';
import type { BuildingManager } from '../game/building';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

const TILE_RGB_CACHE: Record<number, RgbColor> = {};

function hexToRgb(hex: string): RgbColor {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return { r: 60, g: 120, b: 60 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function getTileMapColor(tile: TileType): RgbColor {
  if (TILE_RGB_CACHE[tile]) return TILE_RGB_CACHE[tile];
  const hex = TILE_DEFINITIONS[tile]?.colorFallback || '#3a7d34';
  const rgb = hexToRgb(hex);
  TILE_RGB_CACHE[tile] = rgb;
  return rgb;
}

export function getTileMapColorHex(tile: TileType, structType?: string): string {
  if (structType) {
    if (structType === 'campfire' || structType === 'torch') return '#f97316';
    if (structType === 'farm_plot') return '#84cc16';
    if (structType === 'chest_wood') return '#facc15';
    return '#9a6b3b';
  }
  return TILE_DEFINITIONS[tile]?.colorFallback || '#3a7d34';
}

export function getTileReadableName(tile: TileType): string {
  return TILE_DEFINITIONS[tile]?.name || `Terreno #${tile}`;
}

export interface RenderableChunkLike {
  chunkX: number;
  chunkY: number;
  getLayer?(z: number): Uint8Array | undefined;
  tiles?: Uint8Array;
}

export class MapChunkBitmapCache {
  private cache: Map<string, { canvas: HTMLCanvasElement; version: number }> = new Map();

  public getOrRender(
    chunk: RenderableChunkLike,
    z: number,
    visualVersion: number,
    buildingManager?: BuildingManager
  ): HTMLCanvasElement | null {
    const key = `${chunk.chunkX},${chunk.chunkY},${z}`;
    const existing = this.cache.get(key);
    if (existing && existing.version === visualVersion) {
      return existing.canvas;
    }

    const layer = chunk.getLayer ? chunk.getLayer(z) : chunk.tiles;
    if (!layer) return null;

    const canvas = existing?.canvas || document.createElement('canvas');
    canvas.width = 100;
    canvas.height = 100;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const img = ctx.createImageData(100, 100);
    for (let i = 0; i < 10000; i++) {
      const c = getTileMapColor(layer[i] as TileType);
      const off = i * 4;
      img.data[off] = c.r;
      img.data[off + 1] = c.g;
      img.data[off + 2] = c.b;
      img.data[off + 3] = 255;
    }

    if (z === 0 && buildingManager) {
      const baseX = chunk.chunkX * 100;
      const baseY = chunk.chunkY * 100;
      for (const s of buildingManager.structures.values()) {
        const lx = s.tileX - baseX;
        const ly = s.tileY - baseY;
        if (lx >= 0 && lx < 100 && ly >= 0 && ly < 100) {
          const hex = getTileMapColorHex(TileType.WOOD_WALL, s.structureType);
          const c = hexToRgb(hex);
          const off = (ly * 100 + lx) * 4;
          img.data[off] = c.r;
          img.data[off + 1] = c.g;
          img.data[off + 2] = c.b;
          img.data[off + 3] = 255;
        }
      }
    }

    ctx.putImageData(img, 0, 0);
    this.cache.set(key, { canvas, version: visualVersion });
    return canvas;
  }

  public clear() {
    this.cache.clear();
  }
}
