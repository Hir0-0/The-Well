/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * sprites.ts - Gerenciador de Sprites 2D e Spritesheets estilo Aseprite + Presets Procedurais.
 */

export type SpriteCategory = 'character' | 'mob' | 'item' | 'tile';

export interface CustomSprite {
  id: string;
  name: string;
  category: SpriteCategory;
  type: 'single' | 'sheet';
  frameWidth: number;
  frameHeight: number;
  frameCount: number;
  columns: number;
  rows: number;
  fps: number;
  loop: boolean;
  dataUrl: string;
  isPreset?: boolean;
}

const CUSTOM_SPRITES_STORAGE_KEY = 'tibia_survival_custom_sprites_v1';

function createPresetKnightDataUrl(): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  for (let f = 0; f < 4; f++) {
    const ox = f * 32;
    const bob = f % 2 === 1 ? -1 : 0;
    const legShift = f === 1 ? -2 : f === 3 ? 2 : 0;

    // Sombra
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(ox + 9, 27, 14, 3);
    // Pernas
    ctx.fillStyle = '#334155';
    ctx.fillRect(ox + 10 + legShift, 22, 4, 6);
    ctx.fillRect(ox + 18 - legShift, 22, 4, 6);
    // Armadura / Capa
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(ox + 8, 13 + bob, 16, 10);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ox + 10, 13 + bob, 12, 9);
    // Elmo com pluma
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(ox + 10, 5 + bob, 12, 9);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(ox + 12, 9 + bob, 8, 2);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(ox + 14, 2 + bob, 4, 3);
    // Espada lateral
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(ox + 23, 10 + bob, 2, 10);
  }
  return canvas.toDataURL('image/png');
}

function createPresetSlimeDataUrl(): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  for (let f = 0; f < 4; f++) {
    const ox = f * 32;
    const squish = f === 1 ? 2 : f === 3 ? -2 : 0;
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(ox + 7 - squish, 14 + squish, 18 + squish * 2, 14 - squish);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(ox + 10 - squish, 16 + squish, 10, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + 11, 19 + squish, 3, 3);
    ctx.fillRect(ox + 18, 19 + squish, 3, 3);
  }
  return canvas.toDataURL('image/png');
}

export class SpriteManager {
  private static instance: SpriteManager | null = null;
  private sprites: Map<string, CustomSprite> = new Map();
  private imageCache: Map<string, HTMLImageElement> = new Map();

  private constructor() {
    this.registerPresetSprites();
    this.loadFromStorage();
  }

  public static getInstance(): SpriteManager {
    if (!SpriteManager.instance) {
      SpriteManager.instance = new SpriteManager();
    }
    return SpriteManager.instance;
  }

  private registerPresetSprites() {
    const knightUrl = createPresetKnightDataUrl();
    if (knightUrl) {
      this.registerSprite({
        id: 'preset_aseprite_knight',
        name: 'Cavaleiro Aseprite (4 frames)',
        category: 'character',
        type: 'sheet',
        frameWidth: 32,
        frameHeight: 32,
        frameCount: 4,
        columns: 4,
        rows: 1,
        fps: 8,
        loop: true,
        dataUrl: knightUrl,
        isPreset: true,
      }, false);
    }
    const slimeUrl = createPresetSlimeDataUrl();
    if (slimeUrl) {
      this.registerSprite({
        id: 'preset_aseprite_slime',
        name: 'Slime Animado (4 frames)',
        category: 'mob',
        type: 'sheet',
        frameWidth: 32,
        frameHeight: 32,
        frameCount: 4,
        columns: 4,
        rows: 1,
        fps: 6,
        loop: true,
        dataUrl: slimeUrl,
        isPreset: true,
      }, false);
    }
  }

  private loadFromStorage() {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(CUSTOM_SPRITES_STORAGE_KEY);
      if (!raw) return;
      const list = JSON.parse(raw);
      if (Array.isArray(list)) {
        for (const sp of list) {
          if (sp && sp.id && sp.dataUrl) {
            this.registerSprite({ ...sp, isPreset: false }, false);
          }
        }
      }
    } catch {
      // ignore corrupted storage
    }
  }

  private persist() {
    if (typeof localStorage === 'undefined') return;
    try {
      const customOnly = Array.from(this.sprites.values()).filter((s) => !s.isPreset);
      localStorage.setItem(CUSTOM_SPRITES_STORAGE_KEY, JSON.stringify(customOnly));
    } catch {
      // ignore quota error
    }
  }

  public registerSprite(sprite: CustomSprite, save: boolean = true) {
    this.sprites.set(sprite.id, { ...sprite });
    if (typeof Image !== 'undefined' && sprite.dataUrl) {
      const img = new Image();
      img.src = sprite.dataUrl;
      this.imageCache.set(sprite.id, img);
    }
    if (save && !sprite.isPreset) {
      this.persist();
    }
  }

  public deleteSprite(id: string): boolean {
    const sp = this.sprites.get(id);
    if (!sp || sp.isPreset) return false;
    this.sprites.delete(id);
    this.imageCache.delete(id);
    this.persist();
    return true;
  }

  public getSprite(id: string): CustomSprite | undefined {
    return this.sprites.get(id);
  }

  public getAllSprites(): CustomSprite[] {
    return Array.from(this.sprites.values());
  }

  public getImage(id: string): HTMLImageElement | null {
    return this.imageCache.get(id) || null;
  }

  public getPreviewDataUrl(id?: string): string | null {
    if (!id) return null;
    return this.sprites.get(id)?.dataUrl || null;
  }

  public drawSprite(
    ctx: CanvasRenderingContext2D,
    spriteId: string,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
    gameTime: number,
    isAnimated: boolean = true
  ): boolean {
    const sp = this.sprites.get(spriteId);
    const img = this.imageCache.get(spriteId);
    if (!sp || !img || !img.complete || img.naturalWidth === 0) return false;

    const fw = Math.max(1, sp.frameWidth || img.naturalWidth);
    const fh = Math.max(1, sp.frameHeight || img.naturalHeight);
    const inferredCols =
      (sp.columns || 1) <= 1 && (sp.rows || 1) <= 1 && img.naturalWidth > fw && img.naturalHeight <= fh
        ? Math.max(1, Math.floor(img.naturalWidth / fw))
        : Math.max(1, sp.columns || sp.frameCount || 1);
    const totalFrames = Math.max(inferredCols, sp.frameCount || 1);
    const cols = inferredCols;

    let frameIdx = 0;
    if ((sp.type === 'sheet' || totalFrames > 1) && totalFrames > 1 && isAnimated) {
      const rawIdx = Math.max(0, Math.floor(Math.max(0, gameTime) * Math.max(1, sp.fps || 8)));
      frameIdx = sp.loop ? rawIdx % totalFrames : Math.min(totalFrames - 1, rawIdx);
    }

    const col = frameIdx % cols;
    const row = Math.floor(frameIdx / cols);
    const sx = col * fw;
    const sy = row * fh;

    ctx.drawImage(img, sx, sy, fw, fh, dx, dy, dw, dh);
    return true;
  }
}
