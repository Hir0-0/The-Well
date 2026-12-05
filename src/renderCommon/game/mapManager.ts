/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * mapManager.ts - Névoa de Guerra por chunk e Marcadores customizados do Mapa-Múndi.
 */

import { WORLD_CONFIG } from './data/worldConfig';

export interface MapMarker {
  id: string;
  x: number;
  y: number;
  z: number;
  label: string;
  color: string;
  icon: string;
  isCustom?: boolean;
}

export class MapManager {
  public exploredChunks: Set<string> = new Set(['0,0']);
  public customMarkers: MapMarker[] = [];

  public updateExploration(playerX: number, playerY: number, chunkRadius: number = 3): number {
    const cs = WORLD_CONFIG.chunkSize;
    const cx = Math.floor(playerX / cs);
    const cy = Math.floor(playerY / cs);
    let newlyRevealed = 0;

    for (let dy = -chunkRadius; dy <= chunkRadius; dy++) {
      for (let dx = -chunkRadius; dx <= chunkRadius; dx++) {
        const key = `${cx + dx},${cy + dy}`;
        if (!this.exploredChunks.has(key)) {
          this.exploredChunks.add(key);
          newlyRevealed++;
        }
      }
    }
    return newlyRevealed;
  }

  public isChunkExplored(cx: number, cy: number): boolean {
    return this.exploredChunks.has(`${cx},${cy}`);
  }

  public isTileExplored(wx: number, wy: number): boolean {
    const cs = WORLD_CONFIG.chunkSize;
    return this.isChunkExplored(Math.floor(wx / cs), Math.floor(wy / cs));
  }

  public getExploredCount(): number {
    return this.exploredChunks.size;
  }

  public addCustomMarker(
    x: number,
    y: number,
    z: number,
    label: string,
    color: string = '#facc15',
    icon: string = '📍'
  ): MapMarker {
    const marker: MapMarker = {
      id: `marker_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      x: Math.round(x),
      y: Math.round(y),
      z: Math.round(z),
      label: label.trim() || 'Ponto Marcado',
      color,
      icon,
      isCustom: true,
    };
    this.customMarkers.push(marker);
    return marker;
  }

  public removeMarker(id: string): boolean {
    const idx = this.customMarkers.findIndex((m) => m.id === id);
    if (idx === -1) return false;
    this.customMarkers.splice(idx, 1);
    return true;
  }

  public serialize() {
    return {
      exploredChunks: Array.from(this.exploredChunks),
      customMarkers: [...this.customMarkers],
    };
  }

  public deserialize(data: any) {
    if (!data) return;
    if (Array.isArray(data.exploredChunks)) {
      this.exploredChunks = new Set(data.exploredChunks);
      this.exploredChunks.add('0,0');
    }
    if (Array.isArray(data.customMarkers)) {
      this.customMarkers = data.customMarkers.map((m: any) => ({ ...m }));
    }
  }
}
