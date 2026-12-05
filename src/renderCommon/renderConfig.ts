/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * renderConfig.ts - Feature flag de modo de renderização ('2d' | '2.5d') e contrato comum IRenderer.
 */

import type { WorldManager } from './game/world';
import type { Player } from './game/player';
import type { MobManager } from './game/mobs';
import type { CombatManager } from './game/combat';
import type { HarvestingManager } from './game/harvesting';
import type { BuildingManager } from './game/building';
import type { FarmingManager } from './game/farming';
import type { NpcManager } from './game/npcManager';
import type { HousingManager } from './game/housingManager';
import type { WorldEventManager } from './game/worldEventManager';
import type { WeatherSnapshot } from './game/weatherManager';
import type { EcosystemManager } from './game/ecosystemManager';
import type { AmbientNpcManager } from './game/ambientNpcManager';

export type RenderMode = '2d' | '2.5d';

export const RENDER_MODE_STORAGE_KEY = 'renderMode';

export interface IRenderer {
  readonly mode: RenderMode;
  readonly tileSize: number;
  cameraX: number;
  cameraY: number;
  updateCamera(player: Player, dt: number): void;
  snapCamera?(player: Player): void;
  resize(width: number, height: number): void;
  render(
    world: WorldManager,
    player: Player,
    mobManager: MobManager,
    combatManager: CombatManager,
    harvestingManager: HarvestingManager,
    buildingManager: BuildingManager,
    farmingManager: FarmingManager,
    worldTimeSec: number,
    gameTime: number,
    npcManager?: NpcManager,
    buildingPreview?: { tileX: number; tileY: number; isValid: boolean; structureType: string; isDemolish?: boolean } | null,
    housingManager?: HousingManager,
    worldEventManager?: WorldEventManager,
    weather?: WeatherSnapshot,
    ecosystem?: EcosystemManager,
    isNight?: boolean,
    ambientNpcManager?: AmbientNpcManager,
    mercenaryManager?: import('./game/mercenaryManager').MercenaryManager
  ): void;
  renderProceduralPreview?(
    ctx: CanvasRenderingContext2D,
    category: 'character' | 'mob' | 'tile',
    targetId: string | number,
    size?: number,
    gameTime?: number,
    npcMeta?: { role?: string; color?: string; secondaryColor?: string }
  ): void;
  screenToTile?(
    clientX: number,
    clientY: number,
    canvas: HTMLCanvasElement
  ): { tileX: number; tileY: number } | null;
  adjustZoom?(delta: number): void;
  rotateCamera?(stepDelta: number): void;
  resetCamera?(): void;
  syncVisualConfig?(): void;
  triggerScreenShake?(intensity: number, durationSec?: number): void;
  dispose?(): void;
}

export interface Render25DConfig {
  sectorRadius: number; // 1..4 (default 2 = 5x5 setores = 80x80 tiles)
  shadowsEnabled: boolean;
  bloomEnabled: boolean;
  cameraZoom: number; // 0.65..1.55 (default 1.0)
  cameraYawStep: number; // 0..7 (steps of 45 degrees)
}

export const RENDER_25D_CONFIG_KEY = 'render25dConfig';

export const DEFAULT_RENDER_25D_CONFIG: Render25DConfig = {
  sectorRadius: 2,
  shadowsEnabled: true,
  bloomEnabled: true,
  cameraZoom: 1.0,
  cameraYawStep: 0,
};

export function clampCameraZoom(val: number): number {
  if (!Number.isFinite(val)) return 1.0;
  return Math.max(0.65, Math.min(1.55, Math.round(val * 100) / 100));
}

export function normalizeYawStep(step: number): number {
  if (!Number.isFinite(step)) return 0;
  const rounded = Math.round(step);
  return ((rounded % 8) + 8) % 8;
}

export function getRender25DConfig(): Render25DConfig {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_RENDER_25D_CONFIG };
  try {
    const raw = localStorage.getItem(RENDER_25D_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_RENDER_25D_CONFIG };
    const parsed = JSON.parse(raw);
    const radius = Number(parsed?.sectorRadius);
    const zoom = Number(parsed?.cameraZoom);
    const yawStep = Number(parsed?.cameraYawStep);
    return {
      sectorRadius: Number.isFinite(radius) ? Math.max(1, Math.min(4, Math.round(radius))) : 2,
      shadowsEnabled: parsed?.shadowsEnabled !== false,
      bloomEnabled: parsed?.bloomEnabled !== false,
      cameraZoom: Number.isFinite(zoom) ? clampCameraZoom(zoom) : 1.0,
      cameraYawStep: Number.isFinite(yawStep) ? normalizeYawStep(yawStep) : 0,
    };
  } catch {
    return { ...DEFAULT_RENDER_25D_CONFIG };
  }
}

export function setRender25DConfig(next: Partial<Render25DConfig>): Render25DConfig {
  const merged: Render25DConfig = {
    ...getRender25DConfig(),
    ...next,
  };
  merged.sectorRadius = Math.max(1, Math.min(4, Math.round(merged.sectorRadius)));
  merged.shadowsEnabled = Boolean(merged.shadowsEnabled);
  merged.bloomEnabled = Boolean(merged.bloomEnabled);
  merged.cameraZoom = clampCameraZoom(merged.cameraZoom);
  merged.cameraYawStep = normalizeYawStep(merged.cameraYawStep);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(RENDER_25D_CONFIG_KEY, JSON.stringify(merged));
  }
  return merged;
}

export function hasStoredRenderMode(): boolean {
  if (typeof localStorage === 'undefined') return false;
  const val = localStorage.getItem(RENDER_MODE_STORAGE_KEY);
  return val === '2d' || val === '2.5d';
}

export function getStoredRenderMode(): RenderMode {
  if (typeof localStorage === 'undefined') return '2.5d';
  const val = localStorage.getItem(RENDER_MODE_STORAGE_KEY);
  return val === '2d' ? '2d' : '2.5d';
}

export function setStoredRenderMode(mode: RenderMode): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(RENDER_MODE_STORAGE_KEY, mode);
}
