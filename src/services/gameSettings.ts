/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * gameSettings.ts - Configurações persistentes de áudio, HUD, acessibilidade e posições arrastáveis.
 */

import { SoundManager } from '../renderCommon/game/audio';

export type HudScalePreset = 'compact' | 'normal' | 'large';

export interface GameSettingsState {
  masterVolume: number; // 0..100
  isMuted: boolean;
  hudScale: HudScalePreset;
  highContrastHud: boolean;
  reducedMotion: boolean;
  hudLocked: boolean;
}

export type HudWidgetId = 'vitals' | 'minimap' | 'log' | 'hotbar';

export interface HudPosition {
  x: number;
  y: number;
}

export type HudLayoutMap = Partial<Record<HudWidgetId, HudPosition>>;

const SETTINGS_STORAGE_KEY = 'tibia_survival_settings_v1';
const HUD_LAYOUT_STORAGE_KEY = 'tibia_survival_hud_layout_v1';

export const DEFAULT_GAME_SETTINGS: GameSettingsState = {
  masterVolume: 80,
  isMuted: false,
  hudScale: 'normal',
  highContrastHud: false,
  reducedMotion: false,
  hudLocked: true,
};

export function loadGameSettings(): GameSettingsState {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_GAME_SETTINGS };
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_GAME_SETTINGS };
    const parsed = JSON.parse(raw);
    const vol = Number(parsed?.masterVolume);
    const scale: HudScalePreset =
      parsed?.hudScale === 'compact' || parsed?.hudScale === 'large'
        ? parsed.hudScale
        : 'normal';
    return {
      masterVolume: Number.isFinite(vol) ? Math.max(0, Math.min(100, Math.round(vol))) : 80,
      isMuted: Boolean(parsed?.isMuted),
      hudScale: scale,
      highContrastHud: Boolean(parsed?.highContrastHud),
      reducedMotion: Boolean(parsed?.reducedMotion),
      hudLocked: parsed?.hudLocked !== false,
    };
  } catch {
    return { ...DEFAULT_GAME_SETTINGS };
  }
}

export function saveGameSettings(next: Partial<GameSettingsState>): GameSettingsState {
  const merged: GameSettingsState = {
    ...loadGameSettings(),
    ...next,
  };
  merged.masterVolume = Math.max(0, Math.min(100, Math.round(merged.masterVolume)));
  merged.isMuted = Boolean(merged.isMuted);
  merged.highContrastHud = Boolean(merged.highContrastHud);
  merged.reducedMotion = Boolean(merged.reducedMotion);
  merged.hudLocked = Boolean(merged.hudLocked);

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(merged));
  }

  SoundManager.setMasterVolume(merged.masterVolume / 100);
  SoundManager.setMuted(merged.isMuted);
  return merged;
}

export function applyStoredAudioSettings() {
  const settings = loadGameSettings();
  SoundManager.setMasterVolume(settings.masterVolume / 100);
  SoundManager.setMuted(settings.isMuted);
  return settings;
}

export function getHudScaleFactor(preset: HudScalePreset): number {
  if (preset === 'compact') return 0.9;
  if (preset === 'large') return 1.12;
  return 1.0;
}

export function loadHudLayout(): HudLayoutMap {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(HUD_LAYOUT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: HudLayoutMap = {};
    for (const id of ['vitals', 'minimap', 'log', 'hotbar'] as const) {
      const entry = parsed[id];
      if (entry && Number.isFinite(entry.x) && Number.isFinite(entry.y)) {
        clean[id] = { x: Math.round(entry.x), y: Math.round(entry.y) };
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveHudWidgetPosition(id: HudWidgetId, pos: HudPosition): HudLayoutMap {
  const current = loadHudLayout();
  current[id] = { x: Math.round(pos.x), y: Math.round(pos.y) };
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(HUD_LAYOUT_STORAGE_KEY, JSON.stringify(current));
  }
  return current;
}

export function resetHudLayout(): HudLayoutMap {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(HUD_LAYOUT_STORAGE_KEY);
  }
  return {};
}

export function formatPlaytime(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds || 0));
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const rem = sec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${pad(hours)}:${pad(mins)}:${pad(rem)}`;
  }
  return `${pad(mins)}:${pad(rem)}`;
}
