/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * characterAppearance.ts - Sistema procedural de criação de personagem em camadas (Etapa B).
 * Gera sprites em 8 direções (S, SE, E, NE, N, NW, W, SW) e 3 frames para Canvas 2D e Three.js 2.5D.
 */

export type BodyStyle = 'slim' | 'classic' | 'bulky';
export type EyeStyle = 'sharp' | 'round' | 'scarred' | 'glowing';
export type HairStyle = 'short' | 'long' | 'mohawk' | 'ponytail' | 'bald';
export type OutfitStyle = 'adventurer' | 'ranger' | 'mage' | 'knight' | 'nomad';

export interface CharacterAppearance {
  bodyStyle: BodyStyle;
  skinColor: string;
  eyeStyle: EyeStyle;
  eyeColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  outfitStyle: OutfitStyle;
  outfitColor: string;
  outfitAccentColor: string;
}

export const BODY_STYLES: BodyStyle[] = ['slim', 'classic', 'bulky'];
export const EYE_STYLES: EyeStyle[] = ['sharp', 'round', 'scarred', 'glowing'];
export const HAIR_STYLES: HairStyle[] = ['short', 'long', 'mohawk', 'ponytail', 'bald'];
export const OUTFIT_STYLES: OutfitStyle[] = ['adventurer', 'ranger', 'mage', 'knight', 'nomad'];

export const DEFAULT_CHARACTER_APPEARANCE: CharacterAppearance = {
  bodyStyle: 'classic',
  skinColor: '#f1c29b',
  eyeStyle: 'sharp',
  eyeColor: '#1e293b',
  hairStyle: 'short',
  hairColor: '#5c3317',
  outfitStyle: 'adventurer',
  outfitColor: '#1d4ed8',
  outfitAccentColor: '#f59e0b',
};

export function cloneCharacterAppearance(src?: Partial<CharacterAppearance> | null): CharacterAppearance {
  if (!src) return { ...DEFAULT_CHARACTER_APPEARANCE };
  return {
    bodyStyle: BODY_STYLES.includes(src.bodyStyle as BodyStyle)
      ? (src.bodyStyle as BodyStyle)
      : DEFAULT_CHARACTER_APPEARANCE.bodyStyle,
    skinColor: typeof src.skinColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(src.skinColor)
      ? src.skinColor
      : DEFAULT_CHARACTER_APPEARANCE.skinColor,
    eyeStyle: EYE_STYLES.includes(src.eyeStyle as EyeStyle)
      ? (src.eyeStyle as EyeStyle)
      : DEFAULT_CHARACTER_APPEARANCE.eyeStyle,
    eyeColor: typeof src.eyeColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(src.eyeColor)
      ? src.eyeColor
      : DEFAULT_CHARACTER_APPEARANCE.eyeColor,
    hairStyle: HAIR_STYLES.includes(src.hairStyle as HairStyle)
      ? (src.hairStyle as HairStyle)
      : DEFAULT_CHARACTER_APPEARANCE.hairStyle,
    hairColor: typeof src.hairColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(src.hairColor)
      ? src.hairColor
      : DEFAULT_CHARACTER_APPEARANCE.hairColor,
    outfitStyle: OUTFIT_STYLES.includes(src.outfitStyle as OutfitStyle)
      ? (src.outfitStyle as OutfitStyle)
      : DEFAULT_CHARACTER_APPEARANCE.outfitStyle,
    outfitColor: typeof src.outfitColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(src.outfitColor)
      ? src.outfitColor
      : DEFAULT_CHARACTER_APPEARANCE.outfitColor,
    outfitAccentColor:
      typeof src.outfitAccentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(src.outfitAccentColor)
        ? src.outfitAccentColor
        : DEFAULT_CHARACTER_APPEARANCE.outfitAccentColor,
  };
}

export function appearanceSignature(a: CharacterAppearance): string {
  return [
    a.bodyStyle,
    a.skinColor,
    a.eyeStyle,
    a.eyeColor,
    a.hairStyle,
    a.hairColor,
    a.outfitStyle,
    a.outfitColor,
    a.outfitAccentColor,
  ].join('|');
}

export function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const lig = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) {
    r = c; g = x; b = 0;
  } else if (hue < 120) {
    r = x; g = c; b = 0;
  } else if (hue < 180) {
    r = 0; g = c; b = x;
  } else if (hue < 240) {
    r = 0; g = x; b = c;
  } else if (hue < 300) {
    r = x; g = 0; b = c;
  } else {
    r = c; g = 0; b = x;
  }

  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return { h: 28, s: 70, l: 75 };
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function randomizeCharacterAppearance(): CharacterAppearance {
  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  const skinPalettes = ['#fde2c4', '#f1c29b', '#d99b6c', '#a96e46', '#6b4226', '#94a3b8'];
  const hairHues = [24, 38, 12, 210, 280, 0, 160];
  const outfitHues = [220, 150, 275, 0, 35, 195];

  return {
    bodyStyle: pick(BODY_STYLES),
    skinColor: pick(skinPalettes),
    eyeStyle: pick(EYE_STYLES),
    eyeColor: hslToHex(pick([210, 155, 35, 280, 0]), 75, 42),
    hairStyle: pick(HAIR_STYLES),
    hairColor: hslToHex(pick(hairHues), 55 + Math.floor(Math.random() * 25), 22 + Math.floor(Math.random() * 28)),
    outfitStyle: pick(OUTFIT_STYLES),
    outfitColor: hslToHex(pick(outfitHues), 58 + Math.floor(Math.random() * 25), 34 + Math.floor(Math.random() * 14)),
    outfitAccentColor: hslToHex(pick([42, 185, 10, 280, 145]), 80, 52),
  };
}

export interface DrawLayeredCharacterOptions {
  hasIronArmor?: boolean;
  hasIronHelmet?: boolean;
  drawShadow?: boolean;
  drawWeapon?: boolean;
}

/**
 * Renderiza um frame 32x32 do personagem em camadas para uma das 8 direções:
 * 0=S, 1=SE, 2=E, 3=NE, 4=N, 5=NW, 6=W, 7=SW
 */
export function drawLayeredCharacterFrame(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  appearance: CharacterAppearance | undefined | null,
  dir8: number,
  frame: number,
  opts: DrawLayeredCharacterOptions = {}
): void {
  const safeAppearance = appearance || DEFAULT_CHARACTER_APPEARANCE;
  const d = ((dir8 % 8) + 8) % 8;
  const isBack = d === 3 || d === 4 || d === 5;
  const isSide = d === 2 || d === 6;
  const isDiag = d === 1 || d === 3 || d === 5 || d === 7;
  const faceXSign = d === 1 || d === 2 || d === 3 ? 1 : d === 5 || d === 6 || d === 7 ? -1 : 0;

  const bob = frame === 1 ? -1 : 0;
  const legA = frame === 1 ? -2 : frame === 2 ? 2 : 0;
  const legB = -legA;

  const hasArmor = Boolean(opts.hasIronArmor);
  const hasHelmet = Boolean(opts.hasIronHelmet);
  const drawShadow = opts.drawShadow !== false;
  const drawWeapon = opts.drawWeapon !== false;

  const bodyBaseW =
    safeAppearance.bodyStyle === 'slim' ? 10 : safeAppearance.bodyStyle === 'bulky' ? 14 : 12;
  const torsoW = isSide ? Math.max(8, bodyBaseW - 2) : isDiag ? Math.max(9, bodyBaseW - 1) : bodyBaseW;
  const torsoX = ox + Math.floor((32 - torsoW) / 2);

  const primaryBodyColor = hasArmor ? '#94a3b8' : safeAppearance.outfitColor;
  const trimColor = hasArmor ? '#cbd5e1' : safeAppearance.outfitAccentColor;
  const showCape =
    safeAppearance.outfitStyle === 'mage' ||
    safeAppearance.outfitStyle === 'knight' ||
    safeAppearance.outfitStyle === 'nomad';

  if (drawShadow) {
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(ox + 9, oy + 28, 14, 2);
  }

  // Camada 1: Capa traseira quando olhando para N/NE/NW
  if (showCape && isBack) {
    ctx.fillStyle = trimColor;
    ctx.fillRect(torsoX - 1, oy + 12 + bob, torsoW + 2, 14);
  }

  // Camada 2: Botas / Pernas animadas
  ctx.fillStyle = safeAppearance.outfitStyle === 'mage' ? '#1e1b4b' : '#451a03';
  if (isSide) {
    ctx.fillRect(ox + 13 + legA, oy + 23, 5, 6);
    ctx.fillRect(ox + 13 + legB, oy + 23, 5, 6);
  } else {
    ctx.fillRect(ox + 10, oy + 23 + (frame === 1 ? -1 : 0), 5, 6);
    ctx.fillRect(ox + 17, oy + 23 + (frame === 2 ? -1 : 0), 5, 6);
  }

  // Camada 3: Tronco / Roupa (estilos distintos)
  ctx.fillStyle = primaryBodyColor;
  const torsoH = safeAppearance.outfitStyle === 'mage' ? 13 : 11;
  ctx.fillRect(torsoX, oy + 13 + bob, torsoW, torsoH);

  // Braços
  ctx.fillStyle = safeAppearance.skinColor;
  if (!isSide) {
    ctx.fillRect(torsoX - 2, oy + 14 + bob + (frame === 1 ? -1 : 0), 2, 6);
    ctx.fillRect(torsoX + torsoW, oy + 14 + bob + (frame === 2 ? -1 : 0), 2, 6);
  }

  // Detalhes da roupa / ombros / cinto
  if (!isBack) {
    if (safeAppearance.outfitStyle === 'ranger') {
      ctx.fillStyle = trimColor;
      ctx.fillRect(torsoX + 1, oy + 13 + bob, 2, 10);
      ctx.fillRect(torsoX + torsoW - 3, oy + 13 + bob, 2, 10);
    } else if (safeAppearance.outfitStyle === 'knight' || hasArmor) {
      ctx.fillStyle = trimColor;
      ctx.fillRect(torsoX - 1, oy + 13 + bob, torsoW + 2, 3);
      ctx.fillRect(torsoX + Math.floor(torsoW / 2) - 1 + faceXSign, oy + 15 + bob, 3, 6);
    } else if (safeAppearance.outfitStyle === 'mage') {
      ctx.fillStyle = trimColor;
      ctx.fillRect(torsoX + Math.floor(torsoW / 2) - 1 + faceXSign, oy + 13 + bob, 2, 12);
    } else if (safeAppearance.outfitStyle === 'nomad') {
      ctx.fillStyle = trimColor;
      ctx.fillRect(torsoX, oy + 13 + bob, torsoW, 3);
    } else {
      ctx.fillStyle = trimColor;
      ctx.fillRect(torsoX + Math.floor(torsoW / 2) - 2 + faceXSign, oy + 14 + bob, 4, 5);
    }

    // Cinto + fivela
    ctx.fillStyle = '#5c2d0c';
    ctx.fillRect(torsoX, oy + 21 + bob, torsoW, 2);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(torsoX + Math.floor(torsoW / 2) - 1 + faceXSign, oy + 21 + bob, 3, 2);
  } else if (showCape) {
    ctx.fillStyle = primaryBodyColor;
    ctx.fillRect(torsoX + 1, oy + 13 + bob, torsoW - 2, 11);
  }

  // Camada 4: Cabeça / Pele
  const headW = isSide ? 9 : 10;
  const headX = ox + Math.floor((32 - headW) / 2);
  ctx.fillStyle = safeAppearance.skinColor;
  ctx.fillRect(headX, oy + 5 + bob, headW, 8);

  // Camada 5: Olhos (visíveis de frente/diagonal frontal/lado)
  if (!isBack && !hasHelmet) {
    ctx.fillStyle = safeAppearance.eyeColor;
    if (isSide) {
      const eyeX = faceXSign > 0 ? headX + headW - 3 : headX + 1;
      ctx.fillRect(eyeX, oy + 8 + bob, 2, safeAppearance.eyeStyle === 'round' ? 3 : 2);
    } else {
      const eH = safeAppearance.eyeStyle === 'round' ? 3 : 2;
      ctx.fillRect(headX + 2 + faceXSign, oy + 8 + bob, 2, eH);
      ctx.fillRect(headX + headW - 4 + faceXSign, oy + 8 + bob, 2, eH);
    }

    if (safeAppearance.eyeStyle === 'glowing') {
      ctx.fillStyle = '#ffffff';
      if (!isSide) {
        ctx.fillRect(headX + 2 + faceXSign, oy + 8 + bob, 1, 1);
        ctx.fillRect(headX + headW - 4 + faceXSign, oy + 8 + bob, 1, 1);
      }
    } else if (safeAppearance.eyeStyle === 'scarred' && !isSide) {
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(headX + headW - 4 + faceXSign, oy + 7 + bob, 1, 4);
    }
  }

  // Camada 6: Cabelo (5 presets) ou Elmo de Ferro equipado
  if (hasHelmet) {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(headX - 1, oy + 3 + bob, headW + 2, isBack ? 9 : 6);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(ox + 14, oy + 1 + bob, 4, 2);
    if (!isBack) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(headX + 1 + (faceXSign > 0 ? 2 : 0), oy + 8 + bob, headW - 3, 2);
    }
  } else {
    ctx.fillStyle = safeAppearance.hairColor;
    if (safeAppearance.hairStyle === 'short') {
      ctx.fillRect(headX - 1, oy + 3 + bob, headW + 2, isBack ? 8 : 4);
      if (isSide) {
        const backHairX = faceXSign > 0 ? headX - 1 : headX + headW - 2;
        ctx.fillRect(backHairX, oy + 5 + bob, 3, 5);
      }
    } else if (safeAppearance.hairStyle === 'long') {
      ctx.fillRect(headX - 1, oy + 3 + bob, headW + 2, isBack ? 11 : 4);
      if (!isBack) {
        ctx.fillRect(headX - 1, oy + 5 + bob, 2, 8);
        ctx.fillRect(headX + headW - 1, oy + 5 + bob, 2, 8);
      }
    } else if (safeAppearance.hairStyle === 'mohawk') {
      ctx.fillRect(ox + 14 + faceXSign, oy + 1 + bob, 4, isBack ? 9 : 5);
    } else if (safeAppearance.hairStyle === 'ponytail') {
      ctx.fillRect(headX - 1, oy + 3 + bob, headW + 2, isBack ? 7 : 4);
      if (isBack) {
        ctx.fillRect(ox + 14, oy + 8 + bob, 4, 6);
      } else if (isSide) {
        const tailX = faceXSign > 0 ? headX - 3 : headX + headW;
        ctx.fillRect(tailX, oy + 6 + bob, 3, 6);
      }
    }
    // 'bald': sem cabelo adicional
  }

  // Adereço lateral (espada / cajado discreto conforme outfitStyle)
  if (drawWeapon) {
    const armX = faceXSign >= 0 ? torsoX + torsoW : torsoX - 3;
    const armSwing = frame === 1 ? -1 : frame === 2 ? 1 : 0;
    if (safeAppearance.outfitStyle === 'mage') {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(armX + 1, oy + 9 + bob + armSwing, 2, 16);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(armX, oy + 7 + bob + armSwing, 4, 3);
    } else {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(armX + 1, oy + 11 + bob + armSwing, 2, 10);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(armX, oy + 19 + bob + armSwing, 4, 2);
    }
  }
}

/**
 * Gera um atlas completo 96x256 (3 colunas de movimento x 8 direções)
 * para uso direto no Three.js 2.5D ou inspeção no Criador de Personagem.
 */
export function buildCharacterAtlasCanvas(
  appearance: CharacterAppearance,
  opts: DrawLayeredCharacterOptions = {}
): HTMLCanvasElement {
  const cw = 32;
  const ch = 32;
  const canvas = document.createElement('canvas');
  canvas.width = cw * 3;
  canvas.height = ch * 8;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  for (let dir = 0; dir < 8; dir++) {
    for (let frame = 0; frame < 3; frame++) {
      drawLayeredCharacterFrame(ctx, frame * cw, dir * ch, appearance, dir, frame, opts);
    }
  }

  return canvas;
}
