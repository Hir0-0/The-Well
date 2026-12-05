/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ParallaxLoreMap.tsx - Mapa do mundo estilo Tibia em 3 camadas de Paralaxe
 * para a Tela de Lore (Cinemática) e Menu Inicial.
 *
 * Camadas com velocidades distintas de profundidade:
 *  1. Fundo de Oceano / Carta Náutica (0.28x) — tiles 32x32 de água do Tibia + grade náutica + rosa dos ventos
 *  2. Silhueta de Continentes (0.65x) — mapa pixel-art com biomas clássicos (Porto Seguro, O Poço, Rookgaard, Deserto, Tundra, Pântano)
 *  3. Detalhes de Florestas, Montanhas & Atmosfera (1.25x) — cordilheiras, copas, torres, névoa e brasas do Poço
 */

import React, { useEffect, useRef, useState } from 'react';
import { TIBIA_TERRAIN_ASSETS } from '../../renderCommon/game/data/tibiaAssetsRegistry';

export type ParallaxMapMode = 'cinematic' | 'menu';

export interface ParallaxLoreMapProps {
  mode: ParallaxMapMode;
  chapterIndex?: number;
}

interface ContinentRegion {
  id: string;
  label: string;
  sublabel?: string;
  /** Coordenadas normalizadas (0..1) no canvas do mapa */
  x: number;
  y: number;
  highlight?: boolean;
}

const WORLD_LANDMARKS: ContinentRegion[] = [
  { id: 'well', label: 'O POÇO', sublabel: '100 Andares', x: 0.50, y: 0.50, highlight: true },
  { id: 'porto', label: 'PORTO SEGURO', sublabel: 'Borda do Abismo', x: 0.44, y: 0.46 },
  { id: 'rook', label: 'ROOKGAARD', x: 0.24, y: 0.56 },
  { id: 'svargrond', label: 'ILHAS GÉLIDAS', x: 0.30, y: 0.22 },
  { id: 'carlin', label: 'CAMPOS DO NORTE', x: 0.56, y: 0.28 },
  { id: 'venore', label: 'PÂNTANO SOMBRIO', x: 0.72, y: 0.48 },
  { id: 'darama', label: 'DESERTO DE DARAMA', x: 0.67, y: 0.76 },
  { id: 'edron', label: 'ILHA DE EDRON', x: 0.84, y: 0.32 },
  { id: 'volcano', label: 'MONTE VULCÂNICO', x: 0.23, y: 0.78 },
];

/** Ruído determinístico 2D rápido para contornos orgânicos de continentes */
function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number): number {
  let val = 0;
  let amp = 0.52;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    val += valueNoise(x * freq, y * freq) * amp;
    freq *= 2.04;
    amp *= 0.5;
  }
  return val;
}

interface IslandBlob {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  biome: 'grass' | 'snow' | 'desert' | 'swamp' | 'volcano' | 'edron';
  weight: number;
}

const CONTINENT_BLOBS: IslandBlob[] = [
  // Continente Central (Porto Seguro & O Poço)
  { cx: 0.50, cy: 0.48, rx: 0.23, ry: 0.19, biome: 'grass', weight: 1.08 },
  { cx: 0.58, cy: 0.36, rx: 0.14, ry: 0.13, biome: 'grass', weight: 0.96 },
  { cx: 0.42, cy: 0.56, rx: 0.13, ry: 0.11, biome: 'grass', weight: 0.92 },
  // Pântano Leste (estilo Venore)
  { cx: 0.71, cy: 0.50, rx: 0.12, ry: 0.11, biome: 'swamp', weight: 0.94 },
  // Ilha Inicial Oeste (estilo Rookgaard)
  { cx: 0.24, cy: 0.56, rx: 0.085, ry: 0.075, biome: 'grass', weight: 0.94 },
  // Arquipélago Gélido Norte (estilo Svargrond / Folda)
  { cx: 0.30, cy: 0.22, rx: 0.14, ry: 0.095, biome: 'snow', weight: 0.98 },
  { cx: 0.44, cy: 0.16, rx: 0.07, ry: 0.055, biome: 'snow', weight: 0.85 },
  // Deserto Sul (estilo Darama / Ankrahmun)
  { cx: 0.67, cy: 0.76, rx: 0.15, ry: 0.105, biome: 'desert', weight: 0.98 },
  // Ilha Arcana Nordeste (estilo Edron)
  { cx: 0.84, cy: 0.32, rx: 0.085, ry: 0.08, biome: 'edron', weight: 0.95 },
  // Ilha Vulcânica Sudoeste
  { cx: 0.23, cy: 0.78, rx: 0.08, ry: 0.075, biome: 'volcano', weight: 0.92 },
];

function evaluateLand(nx: number, ny: number): { height: number; biome: IslandBlob['biome'] } {
  let maxVal = 0;
  let bestBiome: IslandBlob['biome'] = 'grass';
  const warpX = (fbm(nx * 5.2 + 3.1, ny * 5.2 + 1.7) - 0.5) * 0.075;
  const warpY = (fbm(nx * 5.2 + 9.4, ny * 5.2 + 6.2) - 0.5) * 0.075;
  const px = nx + warpX;
  const py = ny + warpY;

  for (let i = 0; i < CONTINENT_BLOBS.length; i++) {
    const b = CONTINENT_BLOBS[i];
    const dx = (px - b.cx) / b.rx;
    const dy = (py - b.cy) / b.ry;
    const distSq = dx * dx + dy * dy;
    if (distSq > 2.2) continue;
    const falloff = Math.max(0, 1 - distSq) * b.weight;
    if (falloff > maxVal) {
      maxVal = falloff;
      bestBiome = b.biome;
    }
  }

  const detail = fbm(nx * 14.0 + 2.3, ny * 14.0 + 7.1);
  const height = maxVal * 0.78 + detail * 0.32 - 0.28;
  return { height, biome: bestBiome };
}

/**
 * Desenha a Camada 2 (Silhueta de Continentes em pixel art com relevo e linhas costeiras)
 * e a Camada 3 (Florestas, Montanhas, Castelos e Cratera de O Poço) em canvases dedicados.
 */
function renderWorldMapCanvases(
  continentCanvas: HTMLCanvasElement,
  detailCanvas: HTMLCanvasElement
): void {
  // Resolução retrô pixel-art (escalada via CSS com image-rendering: pixelated)
  const W = 480;
  const H = 270;
  continentCanvas.width = W;
  continentCanvas.height = H;
  detailCanvas.width = W;
  detailCanvas.height = H;

  const cCtx = continentCanvas.getContext('2d');
  const dCtx = detailCanvas.getContext('2d');
  if (!cCtx || !dCtx) return;

  cCtx.imageSmoothingEnabled = false;
  dCtx.imageSmoothingEnabled = false;

  const img = cCtx.createImageData(W, H);
  const data = img.data;

  // Matriz para detectar picos de montanha e áreas de floresta para a Camada 3
  const heightGrid = new Float32Array(W * H);
  const biomeGrid = new Uint8Array(W * H);
  const biomeCode: Record<IslandBlob['biome'], number> = {
    grass: 1,
    snow: 2,
    desert: 3,
    swamp: 4,
    volcano: 5,
    edron: 6,
  };

  for (let y = 0; y < H; y++) {
    const ny = y / H;
    for (let x = 0; x < W; x++) {
      const nx = x / W;
      const idx = y * W + x;
      const { height, biome } = evaluateLand(nx, ny);
      heightGrid[idx] = height;
      biomeGrid[idx] = biomeCode[biome];

      const p = idx * 4;
      const dither = ((x + y) & 1) * 6 - 3;

      // Cratera central de O Poço
      const wellDx = (nx - 0.5) * (W / H);
      const wellDy = ny - 0.5;
      const wellDist = Math.hypot(wellDx, wellDy);
      if (wellDist < 0.044) {
        if (wellDist < 0.024) {
          // Abismo profundo dourado/negro
          data[p] = 14;
          data[p + 1] = 12;
          data[p + 2] = 24;
          data[p + 3] = 255;
        } else {
          // Borda de pedra talhada de O Poço
          data[p] = 124 + dither;
          data[p + 1] = 108 + dither;
          data[p + 2] = 86 + dither;
          data[p + 3] = 255;
        }
        continue;
      }

      if (height < 0.02) {
        // Sombra costeira e espuma rasa sobre o oceano transparente da camada 1
        if (height > -0.045) {
          data[p] = 44;
          data[p + 1] = 126;
          data[p + 2] = 158;
          data[p + 3] = 140;
        } else if (height > -0.09) {
          data[p] = 22;
          data[p + 1] = 74;
          data[p + 2] = 112;
          data[p + 3] = 78;
        } else {
          data[p + 3] = 0;
        }
        continue;
      }

      // Contorno escuro pixel-art na costa
      if (height < 0.055) {
        data[p] = 36;
        data[p + 1] = 46;
        data[p + 2] = 42;
        data[p + 3] = 255;
        continue;
      }

      // Cores de terreno inspiradas no minimapa clássico do Tibia
      let r = 64;
      let g = 118;
      let b = 52;

      if (height < 0.11 && biome !== 'snow' && biome !== 'volcano') {
        // Faixa litorânea de areia
        r = 186;
        g = 160;
        b = 106;
      } else {
        switch (biome) {
          case 'snow':
            r = height > 0.36 ? 228 : 194;
            g = height > 0.36 ? 236 : 212;
            b = height > 0.36 ? 245 : 226;
            break;
          case 'desert':
            r = height > 0.34 ? 206 : 186;
            g = height > 0.34 ? 168 : 146;
            b = height > 0.34 ? 98 : 82;
            break;
          case 'swamp':
            r = height > 0.28 ? 58 : 48;
            g = height > 0.28 ? 94 : 78;
            b = height > 0.28 ? 64 : 58;
            break;
          case 'volcano':
            r = height > 0.32 ? 120 : 62;
            g = height > 0.32 ? 46 : 48;
            b = height > 0.32 ? 36 : 52;
            break;
          case 'edron':
            r = height > 0.32 ? 96 : 66;
            g = height > 0.32 ? 132 : 114;
            b = height > 0.32 ? 84 : 74;
            break;
          default:
            // Continente central verde clássico do Tibia
            r = height > 0.38 ? 92 : height > 0.22 ? 62 : 78;
            g = height > 0.38 ? 104 : height > 0.22 ? 108 : 126;
            b = height > 0.38 ? 78 : height > 0.22 ? 50 : 58;
            break;
        }
      }

      // Estradas de paralelepípedo convergindo para Porto Seguro / O Poço
      const road1 = Math.abs((ny - 0.5) - (nx - 0.5) * 0.25);
      const road2 = Math.abs((nx - 0.5) + (ny - 0.5) * 0.35);
      if (biome === 'grass' && height > 0.14 && (road1 < 0.008 || road2 < 0.008) && wellDist < 0.22) {
        r = 152;
        g = 136;
        b = 104;
      }

      data[p] = Math.max(0, Math.min(255, r + dither));
      data[p + 1] = Math.max(0, Math.min(255, g + dither));
      data[p + 2] = Math.max(0, Math.min(255, b + dither));
      data[p + 3] = 255;
    }
  }

  cCtx.putImageData(img, 0, 0);

  // Sombra projetada suave sob os continentes para elevar o relevo sobre o oceano
  cCtx.globalCompositeOperation = 'destination-over';
  cCtx.fillStyle = 'rgba(3, 8, 18, 0.45)';
  cCtx.drawImage(continentCanvas, 2, 3);
  cCtx.globalCompositeOperation = 'source-over';

  // === CAMADA 3: Detalhes elevados de Florestas, Montanhas, Torres e O Poço ===
  dCtx.clearRect(0, 0, W, H);

  // 1) Montanhas em pixel art nos picos altos
  for (let y = 12; y < H - 12; y += 7) {
    for (let x = 12; x < W - 12; x += 8) {
      const idx = y * W + x;
      const h = heightGrid[idx];
      const bCode = biomeGrid[idx];
      if (h < 0.31) continue;

      const jitterX = Math.floor((hash2(x * 0.31, y * 0.73) - 0.5) * 5);
      const jitterY = Math.floor((hash2(x * 0.57, y * 0.19) - 0.5) * 4);
      const mx = x + jitterX;
      const my = y + jitterY;
      const mw = 8 + Math.floor(hash2(x, y) * 5);
      const mh = 6 + Math.floor(hash2(y, x) * 5);

      // Sombra da montanha
      dCtx.fillStyle = 'rgba(8, 12, 22, 0.55)';
      dCtx.fillRect(mx - Math.floor(mw / 2) + 2, my + 1, mw, 2);

      // Face escura + face iluminada (triângulo pixel-art em degraus)
      const isVolcano = bCode === 5;
      const isSnow = bCode === 2;
      const baseLeft = isVolcano ? '#4b2626' : isSnow ? '#94a3b8' : '#57606f';
      const baseRight = isVolcano ? '#2a1519' : isSnow ? '#64748b' : '#333b48';
      const capColor = isVolcano ? '#f97316' : isSnow || h > 0.44 ? '#e2e8f0' : '#8b95a5';

      for (let row = 0; row < mh; row++) {
        const span = Math.max(1, Math.round(((row + 1) / mh) * mw));
        const half = Math.floor(span / 2);
        const py = my - mh + row + 1;
        dCtx.fillStyle = row < 2 ? capColor : baseLeft;
        dCtx.fillRect(mx - half, py, Math.max(1, half), 1);
        dCtx.fillStyle = row < 2 ? capColor : baseRight;
        dCtx.fillRect(mx, py, Math.max(1, span - half), 1);
      }
    }
  }

  // 2) Florestas em pixel art (pinheiros e carvalhos)
  for (let y = 10; y < H - 10; y += 5) {
    for (let x = 10; x < W - 10; x += 5) {
      const idx = y * W + x;
      const h = heightGrid[idx];
      const bCode = biomeGrid[idx];
      if (h < 0.14 || h > 0.34) continue;
      if (bCode === 3 || bCode === 5) continue; // Sem floresta densa em deserto/vulcão

      const wellDist = Math.hypot((x / W - 0.5) * (W / H), y / H - 0.5);
      if (wellDist < 0.085) continue;

      const density = hash2(x * 1.13, y * 1.79);
      if (density < 0.46) continue;

      const tx = x + Math.floor((hash2(x, y * 2) - 0.5) * 3);
      const ty = y + Math.floor((hash2(x * 2, y) - 0.5) * 3);

      // Tronco + copa pixel-art 3x4
      dCtx.fillStyle = '#3b2414';
      dCtx.fillRect(tx, ty + 1, 1, 2);

      if (bCode === 2) {
        // Pinheiro nevado
        dCtx.fillStyle = '#1e4e4a';
        dCtx.fillRect(tx - 1, ty, 3, 1);
        dCtx.fillStyle = '#cbd5e1';
        dCtx.fillRect(tx, ty - 2, 1, 2);
      } else if (bCode === 4) {
        // Árvore retorcida de pântano
        dCtx.fillStyle = '#1f4432';
        dCtx.fillRect(tx - 1, ty - 1, 3, 2);
        dCtx.fillStyle = '#366847';
        dCtx.fillRect(tx - 1, ty - 2, 2, 1);
      } else {
        // Copa verde clássica do Tibia
        dCtx.fillStyle = '#14532d';
        dCtx.fillRect(tx - 1, ty - 1, 3, 2);
        dCtx.fillStyle = '#228b3b';
        dCtx.fillRect(tx - 1, ty - 2, 2, 1);
        dCtx.fillStyle = '#4ade80';
        dCtx.fillRect(tx, ty - 2, 1, 1);
      }
    }
  }

  // 3) Monumento central de O Poço (anel dourado luminoso + torre de Porto Seguro)
  const wellX = Math.round(W * 0.5);
  const wellY = Math.round(H * 0.5);

  const glow = dCtx.createRadialGradient(wellX, wellY, 2, wellX, wellY, 24);
  glow.addColorStop(0, 'rgba(251, 191, 36, 0.85)');
  glow.addColorStop(0.4, 'rgba(245, 158, 11, 0.35)');
  glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
  dCtx.fillStyle = glow;
  dCtx.beginPath();
  dCtx.arc(wellX, wellY, 24, 0, Math.PI * 2);
  dCtx.fill();

  // Anel de pedra e ouro de O Poço
  dCtx.strokeStyle = '#fbbf24';
  dCtx.lineWidth = 2;
  dCtx.beginPath();
  dCtx.arc(wellX, wellY, 9, 0, Math.PI * 2);
  dCtx.stroke();

  // Pequenos bastiões / castelos em pixel art nas cidades principais
  const castleSpots: Array<[number, number]> = [
    [0.44, 0.46],
    [0.24, 0.56],
    [0.56, 0.28],
    [0.72, 0.48],
    [0.84, 0.32],
    [0.67, 0.76],
  ];
  for (const [cx, cy] of castleSpots) {
    const px = Math.round(W * cx);
    const py = Math.round(H * cy);
    dCtx.fillStyle = 'rgba(0,0,0,0.5)';
    dCtx.fillRect(px - 3, py + 2, 7, 2);
    dCtx.fillStyle = '#cbd5e1';
    dCtx.fillRect(px - 3, py - 2, 6, 4);
    dCtx.fillStyle = '#94a3b8';
    dCtx.fillRect(px - 3, py - 4, 2, 2);
    dCtx.fillRect(px + 1, py - 4, 2, 2);
    dCtx.fillStyle = '#f59e0b';
    dCtx.fillRect(px - 1, py, 2, 2);
  }
}

/** Pontos de câmera (offset em %) para cada capítulo da cinemática de Lore */
const CHAPTER_FOCUS: Array<{ x: number; y: number; zoom: number }> = [
  { x: 0, y: 0, zoom: 1.06 }, // Capítulo 1: Porto Seguro & O Poço
  { x: -3.5, y: 2.2, zoom: 1.1 }, // Capítulo 2: Continente, Florestas e Montanhas
  { x: 3.2, y: -2.0, zoom: 1.08 }, // Capítulo 3: Terras Distantes & Abismo
];

export const ParallaxLoreMap: React.FC<ParallaxLoreMapProps> = ({
  mode,
  chapterIndex = 0,
}) => {
  const continentCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const detailCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const oceanLayerRef = useRef<HTMLDivElement | null>(null);
  const continentLayerRef = useRef<HTMLDivElement | null>(null);
  const detailLayerRef = useRef<HTMLDivElement | null>(null);

  const modeRef = useRef(mode);
  const chapterRef = useRef(chapterIndex);
  const pointerTargetRef = useRef({ x: 0, y: 0 });
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    chapterRef.current = chapterIndex;
  }, [chapterIndex]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (mq) setReducedMotion(mq.matches);
  }, []);

  // Gera os canvases pixel-art das camadas 2 e 3 uma única vez
  useEffect(() => {
    if (!continentCanvasRef.current || !detailCanvasRef.current) return;
    renderWorldMapCanvases(continentCanvasRef.current, detailCanvasRef.current);
  }, []);

  // Paralaxe interativa suave com o ponteiro do mouse
  useEffect(() => {
    if (reducedMotion) return;
    const handlePointerMove = (e: PointerEvent) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      pointerTargetRef.current.x = (e.clientX / w - 0.5) * 2;
      pointerTargetRef.current.y = (e.clientY / h - 0.5) * 2;
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', handlePointerMove);
  }, [reducedMotion]);

  // Loop de animação com 3 velocidades de paralaxe distintas (Camada 1: 0.28x, Camada 2: 0.65x, Camada 3: 1.25x)
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let smoothPtrX = 0;
    let smoothPtrY = 0;
    let focusX = 0;
    let focusY = 0;
    let focusZoom = 1.05;

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.06, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!reducedMotion) {
        elapsed += dt;
      }

      const damp = 1 - Math.exp(-3.2 * dt);
      smoothPtrX += (pointerTargetRef.current.x - smoothPtrX) * damp;
      smoothPtrY += (pointerTargetRef.current.y - smoothPtrY) * damp;

      const isCinematic = modeRef.current === 'cinematic';
      const targetFocus = isCinematic
        ? CHAPTER_FOCUS[chapterRef.current % CHAPTER_FOCUS.length]
        : { x: 1.8, y: 0, zoom: 1.04 };

      const camDamp = 1 - Math.exp(-1.6 * dt);
      focusX += (targetFocus.x - focusX) * camDamp;
      focusY += (targetFocus.y - focusY) * camDamp;
      focusZoom += (targetFocus.zoom - focusZoom) * camDamp;

      // Deriva contínua em velocidades diferentes para cada camada
      const driftX = Math.sin(elapsed * 0.14) * 24;
      const driftY = Math.cos(elapsed * 0.11) * 14;

      // Camada 1 — Oceano & Mapa Náutico (mais lenta: 0.28x)
      if (oceanLayerRef.current) {
        const l1x = driftX * 0.28 - smoothPtrX * 10 + focusX * 3.5;
        const l1y = driftY * 0.28 - smoothPtrY * 7 + focusY * 3.5;
        oceanLayerRef.current.style.transform = `translate3d(${l1x.toFixed(2)}px, ${l1y.toFixed(2)}px, 0) scale(${(focusZoom * 1.06).toFixed(4)})`;
      }

      // Camada 2 — Silhueta dos Continentes (velocidade média: 0.65x)
      if (continentLayerRef.current) {
        const l2x = driftX * 0.65 - smoothPtrX * 24 + focusX * 9;
        const l2y = driftY * 0.65 - smoothPtrY * 16 + focusY * 9;
        continentLayerRef.current.style.transform = `translate3d(${l2x.toFixed(2)}px, ${l2y.toFixed(2)}px, 0) scale(${(focusZoom * 1.08).toFixed(4)})`;
      }

      // Camada 3 — Florestas, Montanhas, Castelos & Nuvens (mais rápida: 1.25x)
      if (detailLayerRef.current) {
        const l3x = driftX * 1.25 - smoothPtrX * 42 + focusX * 15;
        const l3y = driftY * 1.25 - smoothPtrY * 28 + focusY * 15;
        detailLayerRef.current.style.transform = `translate3d(${l3x.toFixed(2)}px, ${l3y.toFixed(2)}px, 0) scale(${(focusZoom * 1.11).toFixed(4)})`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [reducedMotion]);

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden bg-[#061326] select-none"
      aria-hidden="true"
    >
      {/* Keyframes locais para rolagem de ondas, nuvens e pulso de O Poço */}
      <style>{`
        @keyframes loreOceanDrift {
          0% { background-position: 0px 0px; }
          100% { background-position: 128px 64px; }
        }
        @keyframes loreCloudSweep {
          0% { transform: translate3d(-8%, 0, 0); }
          50% { transform: translate3d(8%, 2%, 0); }
          100% { transform: translate3d(-8%, 0, 0); }
        }
        @keyframes loreWellPulse {
          0%, 100% { opacity: 0.55; transform: translate(-50%, -50%) scale(0.92); }
          50% { opacity: 1; transform: translate(-50%, -50%) scale(1.18); }
        }
      `}</style>

      {/* =====================================================================
          CAMADA 1: Fundo de Oceano / Carta Náutica (Velocidade lenta: 0.28x)
         ===================================================================== */}
      <div
        ref={oceanLayerRef}
        className="absolute -inset-12 will-change-transform"
        style={{
          backgroundImage: `url("${TIBIA_TERRAIN_ASSETS.deep_water}")`,
          backgroundRepeat: 'repeat',
          backgroundSize: '64px 64px',
          imageRendering: 'pixelated',
          animation: reducedMotion ? undefined : 'loreOceanDrift 26s linear infinite',
        }}
      >
        {/* Tint náutico profundo + grade cartográfica retrô */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 50% 48%, rgba(12, 42, 74, 0.45) 0%, rgba(5, 16, 34, 0.78) 72%, rgba(3, 8, 18, 0.94) 100%)',
          }}
        />
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(251, 191, 36, 0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(251, 191, 36, 0.28) 1px, transparent 1px)',
            backgroundSize: '96px 96px',
          }}
        />
        {/* Rosa dos ventos cartográfica no canto inferior direito */}
        <svg
          viewBox="0 0 120 120"
          className="absolute right-[10%] bottom-[12%] w-36 h-36 sm:w-44 sm:h-44 opacity-25 text-amber-300"
        >
          <circle cx="60" cy="60" r="46" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 4" />
          <circle cx="60" cy="60" r="32" fill="none" stroke="currentColor" strokeWidth="1" />
          <polygon points="60,8 66,54 60,60 54,54" fill="currentColor" />
          <polygon points="60,112 66,66 60,60 54,66" fill="currentColor" opacity="0.55" />
          <polygon points="8,60 54,54 60,60 54,66" fill="currentColor" opacity="0.55" />
          <polygon points="112,60 66,54 60,60 66,66" fill="currentColor" opacity="0.55" />
          <text x="56" y="6" fontSize="8" fill="currentColor" fontFamily="monospace">N</text>
        </svg>
      </div>

      {/* =====================================================================
          CAMADA 2: Silhueta de Continentes Pixel-Art (Velocidade média: 0.65x)
         ===================================================================== */}
      <div
        ref={continentLayerRef}
        className="absolute -inset-12 will-change-transform flex items-center justify-center"
      >
        <canvas
          ref={continentCanvasRef}
          className="w-full h-full object-cover"
          style={{
            imageRendering: 'pixelated',
            filter: 'contrast(1.06) saturate(1.08)',
          }}
        />
      </div>

      {/* =====================================================================
          CAMADA 3: Florestas, Montanhas, Castelos, Rótulos & Atmosfera (1.25x)
         ===================================================================== */}
      <div
        ref={detailLayerRef}
        className="absolute -inset-12 will-change-transform flex items-center justify-center"
      >
        <canvas
          ref={detailCanvasRef}
          className="w-full h-full object-cover"
          style={{ imageRendering: 'pixelated' }}
        />

        {/* Pulso dourado de O Poço no centro do mapa */}
        <div
          className="absolute left-1/2 top-1/2 w-28 h-28 rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(251, 191, 36, 0.5) 0%, rgba(245, 158, 11, 0.16) 45%, transparent 72%)',
            animation: reducedMotion ? undefined : 'loreWellPulse 3.6s ease-in-out infinite',
          }}
        />

        {/* Rótulos cartográficos das regiões clássicas */}
        <div className="absolute inset-0 pointer-events-none">
          {WORLD_LANDMARKS.map((lm) => (
            <div
              key={lm.id}
              className="absolute -translate-x-1/2 -translate-y-1/2 text-center"
              style={{
                left: `${lm.x * 100}%`,
                top: `${lm.y * 100}%`,
              }}
            >
              <span
                className={`block font-pixel tracking-wider whitespace-nowrap drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] ${
                  lm.highlight
                    ? 'text-[10px] sm:text-xs text-amber-300'
                    : 'text-[7px] sm:text-[9px] text-amber-100/75'
                }`}
              >
                {lm.label}
              </span>
              {lm.sublabel && (
                <span className="block font-mono text-[8px] sm:text-[9px] text-amber-200/65 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                  {lm.sublabel}
                </span>
              )}
            </div>
          ))}
        </div>

        {/* Nuvens sutis em camada de topo para sensação de altitude */}
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 26% 10% at 22% 28%, rgba(226, 232, 240, 0.55), transparent 70%), radial-gradient(ellipse 30% 12% at 76% 36%, rgba(226, 232, 240, 0.45), transparent 70%), radial-gradient(ellipse 28% 11% at 52% 78%, rgba(226, 232, 240, 0.4), transparent 70%)',
            animation: reducedMotion ? undefined : 'loreCloudSweep 34s ease-in-out infinite',
          }}
        />
      </div>

      {/* Vinheta cartográfica sutil nas bordas para contraste dos textos de Lore e Menu */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 42%, rgba(4, 7, 15, 0.62) 100%)',
        }}
      />
    </div>
  );
};
