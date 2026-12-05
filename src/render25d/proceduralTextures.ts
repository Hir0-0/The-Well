/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * proceduralTextures.ts - Texturas procedurais zero-404 (CanvasTexture) para o renderizador 2.5D.
 */

import * as THREE from 'three';

export interface ProceduralTexturePack25D {
  tileGrain: THREE.CanvasTexture;
  foliageCanopy: THREE.CanvasTexture;
  waterSurface: THREE.CanvasTexture;
  playerCard: THREE.CanvasTexture;
  mobCard: THREE.CanvasTexture;
  npcCard: THREE.CanvasTexture;
  dispose: () => void;
}

function makeGrainCanvasTexture(
  size: number,
  drawFn: (ctx: CanvasRenderingContext2D, s: number) => void,
  maxAnisotropy: number,
  pixelArt: boolean = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    drawFn(ctx, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (pixelArt) {
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
  } else {
    tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  }
  tex.needsUpdate = true;
  return tex;
}

function makeSpriteCardTexture(
  primaryColor: string,
  accentColor: string,
  rimColor: string,
  kind: 'player' | 'mob' | 'npc'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 64, 64);
    ctx.imageSmoothingEnabled = false;

    // Sombra base suave
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.ellipse(32, 58, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (kind === 'mob') {
      // Silhueta criatura estilizada 2.5D (placeholder até Etapa 4 Aseprite)
      ctx.fillStyle = primaryColor;
      ctx.fillRect(16, 26, 32, 26);
      ctx.fillStyle = accentColor;
      ctx.fillRect(20, 30, 24, 16);
      // Olhos brilhantes
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(22, 34, 5, 5);
      ctx.fillRect(37, 34, 5, 5);
      // Contorno
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(16, 26, 32, 26);
    } else {
      // Corpo + capa + cabeça + elmo/chapéu
      ctx.fillStyle = accentColor;
      ctx.fillRect(18, 28, 28, 24);
      ctx.fillStyle = primaryColor;
      ctx.fillRect(20, 26, 24, 20);
      // Cabeça
      ctx.fillStyle = '#fcd34d';
      ctx.fillRect(22, 10, 20, 16);
      // Olhos
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(25, 17, 3, 4);
      ctx.fillRect(36, 17, 3, 4);
      // Elmo / Chapéu
      ctx.fillStyle = rimColor;
      ctx.fillRect(20, 6, 24, 8);
      // Borda nítida estilo pixel-art HD-2D
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.strokeRect(20, 26, 24, 24);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTexturePack(maxAnisotropy: number): ProceduralTexturePack25D {
  // Textura neutra branca com micro-variação de grão + borda sutil de tile
  // Multiplicada por instanceColor de cada bloco de terreno
  const tileGrain = makeGrainCanvasTexture(
    64,
    (ctx, s) => {
      ctx.fillStyle = '#d2d2d2';
      ctx.fillRect(0, 0, s, s);

      for (let y = 0; y < s; y += 4) {
        for (let x = 0; x < s; x += 4) {
          const hash = ((x * 73 + y * 151) ^ (x * y + 17)) & 255;
          const delta = ((hash % 23) - 11);
          const v = Math.max(182, Math.min(222, 206 + delta));
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(x, y, 4, 4);
        }
      }

      // Bevel/borda sutil de tile Crocotile-style
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, s - 2, s - 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1;
      ctx.strokeRect(2.5, 2.5, s - 5, s - 5);
    },
    maxAnisotropy,
    true
  );

  const foliageCanopy = makeGrainCanvasTexture(
    64,
    (ctx, s) => {
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 120; i++) {
        const px = (i * 37) % s;
        const py = (i * 53) % s;
        const lum = 200 + ((i * 19) % 52);
        ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
        ctx.fillRect(px, py, 5, 5);
      }
    },
    maxAnisotropy,
    true
  );

  const waterSurface = makeGrainCanvasTexture(
    64,
    (ctx, s) => {
      ctx.fillStyle = '#dceeff';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      for (let y = 6; y < s; y += 16) {
        ctx.fillRect(4, y, 22, 3);
        ctx.fillRect(34, (y + 8) % s, 20, 3);
      }
    },
    maxAnisotropy,
    false
  );

  const playerCard = makeSpriteCardTexture('#2563eb', '#1e40af', '#f59e0b', 'player');
  const mobCard = makeSpriteCardTexture('#dc2626', '#991b1b', '#450a0a', 'mob');
  const npcCard = makeSpriteCardTexture('#d97706', '#92400e', '#fef3c7', 'npc');

  return {
    tileGrain,
    foliageCanopy,
    waterSurface,
    playerCard,
    mobCard,
    npcCard,
    dispose: () => {
      tileGrain.dispose();
      foliageCanopy.dispose();
      waterSurface.dispose();
      playerCard.dispose();
      mobCard.dispose();
      npcCard.dispose();
    },
  };
}
