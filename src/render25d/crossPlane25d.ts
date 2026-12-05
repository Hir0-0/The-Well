/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * crossPlane25d.ts - Cross-planes animados (2 quads em X) para grama alta, flores,
 * ervas, arbustos, juncos, plantações e ondulações de água (estilo Aseprite/Octopath).
 */

import * as THREE from 'three';
import { Model3DManager } from '../renderCommon/game/models3d';
import { SpriteManager } from '../renderCommon/game/sprites';

export enum FloraAtlasCell {
  TALL_GRASS = 0,
  FLOWER_RED = 1,
  FLOWER_BLUE = 2,
  FERN = 3,
  BUSH = 4,
  WILD_MUSHROOM = 5,
  REEDS = 6,
  MEDICINAL_HERB = 7,
  TOXIC_HERB = 8,
  MOONFLOWER = 9,
  THORN_SNAPPER = 10,
  CACTUS = 11,
  CROP_SPROUT = 12,
  CROP_MATURE = 13,
  CLOVER_WILD = 14,
  WATER_RIPPLE = 15,
}

export const FLORA_SLOT_TO_CELL: Record<string, FloraAtlasCell> = {
  flora_tall_grass: FloraAtlasCell.TALL_GRASS,
  flora_flower_red: FloraAtlasCell.FLOWER_RED,
  flora_flower_blue: FloraAtlasCell.FLOWER_BLUE,
  flora_fern: FloraAtlasCell.FERN,
  flora_bush: FloraAtlasCell.BUSH,
  flora_mushroom: FloraAtlasCell.WILD_MUSHROOM,
  flora_reeds: FloraAtlasCell.REEDS,
  flora_medicinal: FloraAtlasCell.MEDICINAL_HERB,
  flora_toxic: FloraAtlasCell.TOXIC_HERB,
  flora_moonflower: FloraAtlasCell.MOONFLOWER,
  flora_thorn: FloraAtlasCell.THORN_SNAPPER,
  flora_cactus: FloraAtlasCell.CACTUS,
  flora_crop_sprout: FloraAtlasCell.CROP_SPROUT,
  flora_crop_mature: FloraAtlasCell.CROP_MATURE,
  flora_clover: FloraAtlasCell.CLOVER_WILD,
  flora_water_ripple: FloraAtlasCell.WATER_RIPPLE,
};

export interface WindUniforms25D {
  uTime: { value: number };
  uWind: { value: number };
}

/**
 * Constrói geometria Cross-Plane (2 quads cruzados a ±45°) com pivô em min.y = 0.
 */
export function buildCrossPlaneGeometry(width = 0.92, height = 0.92): THREE.BufferGeometry {
  const hw = (width * Math.SQRT1_2) * 0.5;
  // Quad A ao longo de (+1, +1) e Quad B ao longo de (+1, -1)
  const positions = new Float32Array([
    // Quad A (4 vértices)
    -hw, 0, -hw,
     hw, 0,  hw,
     hw, height,  hw,
    -hw, height, -hw,
    // Quad B (4 vértices)
    -hw, 0,  hw,
     hw, 0, -hw,
     hw, height, -hw,
    -hw, height,  hw,
  ]);

  const normals = new Float32Array([
    -0.707, 0.3,  0.707,
    -0.707, 0.3,  0.707,
    -0.707, 0.3,  0.707,
    -0.707, 0.3,  0.707,

     0.707, 0.3,  0.707,
     0.707, 0.3,  0.707,
     0.707, 0.3,  0.707,
     0.707, 0.3,  0.707,
  ]);

  const uvs = new Float32Array([
    0, 0, 1, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 1,
  ]);

  const indices = [
    0, 1, 2, 0, 2, 3,
    4, 5, 6, 4, 6, 7,
  ];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

export function getAtlasUvRect(cell: FloraAtlasCell): [number, number, number, number] {
  const col = cell % 4;
  const row = Math.floor(cell / 4);
  const scale = 0.25;
  const uOffset = col * scale;
  const vOffset = 1 - (row + 1) * scale;
  return [uOffset, vOffset, scale, scale];
}

export function createCrossPlaneAtlasTexture(): THREE.CanvasTexture {
  const size = 128; // 4x4 células de 32x32
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, size, size);

  const cellOrigin = (cell: FloraAtlasCell) => ({
    ox: (cell % 4) * 32,
    oy: Math.floor(cell / 4) * 32,
  });

  // 0. TALL_GRASS
  {
    const { ox, oy } = cellOrigin(FloraAtlasCell.TALL_GRASS);
    const blades = [
      [4, 14, 3, 18, '#15803d'],
      [9, 10, 3, 22, '#22c55e'],
      [14, 12, 3, 20, '#16a34a'],
      [19, 8, 3, 24, '#4ade80'],
      [24, 13, 3, 19, '#15803d'],
    ] as const;
    for (const [x, y, w, h, col] of blades) {
      ctx.fillStyle = col;
      ctx.fillRect(ox + x, oy + y, w, h);
    }
  }

  // 1. FLOWER_RED
  {
    const { ox, oy } = cellOrigin(FloraAtlasCell.FLOWER_RED);
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(ox + 9, oy + 18, 2, 14);
    ctx.fillRect(ox + 15, oy + 15, 2, 17);
    ctx.fillRect(ox + 21, oy + 19, 2, 13);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(ox + 7, oy + 14, 6, 5);
    ctx.fillRect(ox + 13, oy + 10, 6, 6);
    ctx.fillRect(ox + 19, oy + 15, 6, 5);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(ox + 9, oy + 15, 2, 2);
    ctx.fillRect(ox + 15, oy + 12, 2, 2);
    ctx.fillRect(ox + 21, oy + 16, 2, 2);
  }

  // 2. FLOWER_BLUE
  {
    const { ox, oy } = cellOrigin(FloraAtlasCell.FLOWER_BLUE);
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(ox + 8, oy + 17, 2, 15);
    ctx.fillRect(ox + 15, oy + 13, 2, 19);
    ctx.fillRect(ox + 22, oy + 18, 2, 14);
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(ox + 6, oy + 13, 6, 5);
    ctx.fillRect(ox + 13, oy + 9, 6, 5);
    ctx.fillRect(ox + 20, oy + 14, 6, 5);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(ox + 8, oy + 14, 2, 2);
    ctx.fillRect(ox + 15, oy + 10, 2, 2);
  }

  // 3. FERN
  {
    const { ox, oy } = cellOrigin(FloraAtlasCell.FERN);
    ctx.fillStyle = '#14532d';
    ctx.fillRect(ox + 13, oy + 20, 6, 12);
    ctx.fillStyle = '#15803d';
    ctx.fillRect(ox + 6, oy + 14, 20, 6);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(ox + 4, oy + 10, 9, 5);
    ctx.fillRect(ox + 19, oy + 10, 9, 5);
    ctx.fillRect(ox + 11, oy + 7, 10, 6);
  }

  // 4. BUSH
  {
    const { ox, oy } = cellOrigin(FloraAtlasCell.BUSH);
    ctx.fillStyle = '#14532d';
    ctx.fillRect(ox + 5, oy + 15, 22, 17);
    ctx.fillStyle = '#166534';
    ctx.fillRect(ox + 7, oy + 11, 18, 16);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(ox + 9, oy + 9, 14, 10);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(ox + 9, oy + 15, 3, 3);
    ctx.fillRect(ox + 19, oy + 13, 3, 3);
    ctx.fillRect(ox + 14, oy + 20, 3, 3);
  }

  // 5. WILD_MUSHROOM
  {
    const { ox, oy } = cellOrigin(FloraAtlasCell.WILD_MUSHROOM);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(ox + 9, oy + 22, 4, 10);
    ctx.fillRect(ox + 18, oy + 20, 5, 12);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(ox + 6, oy + 17, 10, 6);
    ctx.fillRect(ox + 15, oy + 14, 11, 7);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + 8, oy + 18, 2, 2);
    ctx.fillRect(ox + 18, oy + 16, 2, 2);
    ctx.fillRect(ox + 22, oy + 17, 2, 2);
  }

  // 6. REEDS
  {
    const { ox, oy } = cellOrigin(FloraAtlasCell.REEDS);
    ctx.fillStyle = '#4d7c0f';
    ctx.fillRect(ox + 7, oy + 8, 2, 24);
    ctx.fillRect(ox + 15, oy + 4, 2, 28);
    ctx.fillRect(ox + 23, oy + 10, 2, 22);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(ox + 6, oy + 10, 4, 6);
    ctx.fillRect(ox + 14, oy + 6, 4, 7);
    ctx.fillRect(ox + 22, oy + 12, 4, 5);
  }

  // 7. MEDICINAL_HERB
  {
    const { ox, oy } = cellOrigin(FloraAtlasCell.MEDICINAL_HERB);
    ctx.fillStyle = '#059669';
    ctx.fillRect(ox + 10, oy + 14, 12, 18);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(ox + 6, oy + 12, 8, 5);
    ctx.fillRect(ox + 18, oy + 12, 8, 5);
    ctx.fillStyle = '#a7f3d0';
    ctx.fillRect(ox + 13, oy + 8, 6, 6);
  }

  // 8. TOXIC_HERB
  {
    const { ox, oy } = cellOrigin(FloraAtlasCell.TOXIC_HERB);
    ctx.fillStyle = '#4d7c0f';
    ctx.fillRect(ox + 10, oy + 14, 12, 18);
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(ox + 8, oy + 9, 6, 6);
    ctx.fillRect(ox + 18, oy + 11, 6, 6);
    ctx.fillStyle = '#bef264';
    ctx.fillRect(ox + 14, oy + 14, 4, 4);
  }

  // 9. MOONFLOWER
  {
    const { ox, oy } = cellOrigin(FloraAtlasCell.MOONFLOWER);
    ctx.fillStyle = '#312e81';
    ctx.fillRect(ox + 14, oy + 15, 4, 17);
    ctx.fillStyle = '#6366f1';
    ctx.fillRect(ox + 9, oy + 9, 14, 9);
    ctx.fillStyle = '#93c5fd';
    ctx.fillRect(ox + 11, oy + 7, 10, 8);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(ox + 14, oy + 10, 4, 4);
  }

  // 10. THORN_SNAPPER
  {
    const { ox, oy } = cellOrigin(FloraAtlasCell.THORN_SNAPPER);
    ctx.fillStyle = '#450a0a';
    ctx.fillRect(ox + 8, oy + 12, 16, 20);
    ctx.fillStyle = '#9f1239';
    ctx.fillRect(ox + 10, oy + 8, 12, 12);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(ox + 13, oy + 10, 6, 6);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(ox + 7, oy + 14, 3, 2);
    ctx.fillRect(ox + 22, oy + 16, 3, 2);
  }

  // 11. CACTUS
  {
    const { ox, oy } = cellOrigin(FloraAtlasCell.CACTUS);
    ctx.fillStyle = '#166534';
    ctx.fillRect(ox + 12, oy + 5, 8, 27);
    ctx.fillRect(ox + 6, oy + 12, 6, 5);
    ctx.fillRect(ox + 6, oy + 9, 4, 8);
    ctx.fillRect(ox + 20, oy + 14, 6, 5);
    ctx.fillRect(ox + 22, oy + 10, 4, 9);
    ctx.fillStyle = '#86efac';
    ctx.fillRect(ox + 14, oy + 7, 2, 22);
  }

  // 12. CROP_SPROUT
  {
    const { ox, oy } = cellOrigin(FloraAtlasCell.CROP_SPROUT);
    ctx.fillStyle = '#65a30d';
    ctx.fillRect(ox + 9, oy + 20, 3, 12);
    ctx.fillRect(ox + 19, oy + 19, 3, 13);
    ctx.fillStyle = '#a3e635';
    ctx.fillRect(ox + 7, oy + 17, 6, 4);
    ctx.fillRect(ox + 18, oy + 16, 6, 4);
  }

  // 13. CROP_MATURE
  {
    const { ox, oy } = cellOrigin(FloraAtlasCell.CROP_MATURE);
    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(ox + 7, oy + 12, 3, 20);
    ctx.fillRect(ox + 14, oy + 9, 4, 23);
    ctx.fillRect(ox + 22, oy + 12, 3, 20);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(ox + 6, oy + 8, 5, 7);
    ctx.fillRect(ox + 13, oy + 5, 6, 8);
    ctx.fillRect(ox + 21, oy + 8, 5, 7);
  }

  // 14. CLOVER_WILD
  {
    const { ox, oy } = cellOrigin(FloraAtlasCell.CLOVER_WILD);
    ctx.fillStyle = '#15803d';
    ctx.fillRect(ox + 6, oy + 22, 20, 10);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(ox + 8, oy + 19, 5, 5);
    ctx.fillRect(ox + 19, oy + 20, 5, 5);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(ox + 14, oy + 18, 4, 4);
  }

  // 15. WATER_RIPPLE (cristas espumantes animadas em cross-plane sobre água)
  {
    const { ox, oy } = cellOrigin(FloraAtlasCell.WATER_RIPPLE);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
    ctx.fillRect(ox + 4, oy + 24, 10, 3);
    ctx.fillRect(ox + 18, oy + 25, 10, 3);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(ox + 7, oy + 22, 6, 2);
    ctx.fillRect(ox + 20, oy + 23, 5, 2);
  }

  const backupCanvas = document.createElement('canvas');
  backupCanvas.width = size;
  backupCanvas.height = size;
  backupCanvas.getContext('2d')!.drawImage(canvas, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.userData.baseCanvas = backupCanvas;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Textura animada de 4 frames estilo Aseprite (256x64) para superfície da água.
 */
export function createAnimatedWaterAtlasTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  for (let f = 0; f < 4; f++) {
    const ox = f * 64;
    ctx.fillStyle = '#dbeafe';
    ctx.fillRect(ox, 0, 64, 64);

    // Ondas escalonadas deslocando horizontalmente por quadro Aseprite
    const shift = f * 16;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    for (let y = 6; y < 64; y += 16) {
      const wx = (shift + (y % 32 === 6 ? 4 : 28)) % 48;
      ctx.fillRect(ox + wx, y, 16, 3);
      ctx.fillRect(ox + ((wx + 24) % 46), (y + 8) % 60, 12, 2);
    }

    // Brilho sutil especular em pixels
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fillRect(ox + ((8 + f * 14) % 56), 14 + (f % 2) * 20, 4, 2);
    ctx.fillRect(ox + ((38 + f * 10) % 56), 44 - (f % 2) * 12, 3, 2);
  }

  const backupCanvas = document.createElement('canvas');
  backupCanvas.width = w;
  backupCanvas.height = h;
  backupCanvas.getContext('2d')!.drawImage(canvas, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.userData.baseCanvas = backupCanvas;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.25, 1);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Atualiza ao vivo as células do atlas 2D (plantas/plantações/espuma) e água
 * com PNGs customizados vinculados via Editor (10b). Retorna false se alguma
 * imagem ainda estiver decodificando (para tentar novamente no próximo frame).
 */
export function syncCrossPlaneOverrides(
  floraTex: THREE.CanvasTexture,
  waterTex: THREE.CanvasTexture
): boolean {
  const m3d = Model3DManager.getInstance();
  const sm = SpriteManager.getInstance();
  let allReady = true;

  // 1. Flora Cross-Plane 4x4 (32x32 por célula)
  const floraCanvas = floraTex.image as HTMLCanvasElement;
  const baseFlora = floraTex.userData?.baseCanvas as HTMLCanvasElement | undefined;
  const fCtx = floraCanvas?.getContext('2d');
  if (fCtx && baseFlora) {
    fCtx.imageSmoothingEnabled = false;
    fCtx.clearRect(0, 0, floraCanvas.width, floraCanvas.height);
    fCtx.drawImage(baseFlora, 0, 0);

    for (const [slotId, cell] of Object.entries(FLORA_SLOT_TO_CELL)) {
      const spriteId = m3d.getSprite2DOverride(slotId);
      if (!spriteId) continue;
      const sp = sm.getSprite(spriteId);
      const img = sm.getImage(spriteId);
      if (!sp || !img || !img.complete || img.naturalWidth === 0) {
        allReady = false;
        continue;
      }
      const ox = (cell % 4) * 32;
      const oy = Math.floor(cell / 4) * 32;
      const fw = Math.max(1, sp.frameWidth || img.naturalWidth);
      const fh = Math.max(1, sp.frameHeight || img.naturalHeight);
      fCtx.clearRect(ox, oy, 32, 32);
      fCtx.drawImage(img, 0, 0, fw, fh, ox, oy, 32, 32);
    }
    floraTex.needsUpdate = true;
  }

  // 2. Superfície da água (256x64 — 4 quadros horizontais)
  const waterCanvas = waterTex.image as HTMLCanvasElement;
  const baseWater = waterTex.userData?.baseCanvas as HTMLCanvasElement | undefined;
  const wCtx = waterCanvas?.getContext('2d');
  if (wCtx && baseWater) {
    wCtx.imageSmoothingEnabled = false;
    wCtx.clearRect(0, 0, waterCanvas.width, waterCanvas.height);
    wCtx.drawImage(baseWater, 0, 0);

    const waterSpriteId = m3d.getSprite2DOverride('water_surface');
    if (waterSpriteId) {
      const sp = sm.getSprite(waterSpriteId);
      const img = sm.getImage(waterSpriteId);
      if (!sp || !img || !img.complete || img.naturalWidth === 0) {
        allReady = false;
      } else {
        const fw = Math.max(1, sp.frameWidth || img.naturalWidth);
        const fh = Math.max(1, sp.frameHeight || img.naturalHeight);
        const cols = Math.max(1, sp.columns || sp.frameCount || 1);
        const total = Math.max(1, sp.frameCount || 1);
        for (let f = 0; f < 4; f++) {
          const idx = f % total;
          const sx = (idx % cols) * fw;
          const sy = Math.floor(idx / cols) * fh;
          wCtx.clearRect(f * 64, 0, 64, 64);
          wCtx.drawImage(img, sx, sy, fw, fh, f * 64, 0, 64, 64);
        }
      }
    }
    waterTex.needsUpdate = true;
  }

  return allReady;
}

export function createFloraCrossPlaneMaterial(
  atlasTex: THREE.Texture,
  windUniforms: WindUniforms25D
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: atlasTex,
    side: THREE.DoubleSide,
    alphaTest: 0.35,
    roughness: 0.84,
    metalness: 0.02,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWind = windUniforms.uWind;

    shader.vertexShader =
      `attribute vec4 aAtlasUv;\nuniform float uTime;\nuniform float uWind;\n` +
      shader.vertexShader
        .replace(
          '#include <uv_vertex>',
          `
          #include <uv_vertex>
          #ifdef USE_MAP
            vMapUv = vec2(MAP_UV.x * aAtlasUv.z + aAtlasUv.x, MAP_UV.y * aAtlasUv.w + aAtlasUv.y);
          #endif
          `
        )
        .replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float swayAmt = max(0.0, position.y - 0.08);
          float fPhase = 0.0;
          #ifdef USE_INSTANCING
            fPhase = instanceMatrix[3][0] * 0.9 + instanceMatrix[3][2] * 0.7;
          #endif
          transformed.x += sin(uTime * 2.6 + fPhase) * 0.085 * swayAmt * uWind;
          transformed.z += cos(uTime * 2.1 + fPhase * 1.2) * 0.055 * swayAmt * uWind;
          `
        );
  };
  mat.customProgramCacheKey = () => 'flora_crossplane_v1';
  return mat;
}

export function createWaterCrossPlaneMaterial(
  atlasTex: THREE.Texture,
  windUniforms: WindUniforms25D
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    map: atlasTex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.75,
    alphaTest: 0.12,
    depthWrite: false,
    roughness: 0.25,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWind = windUniforms.uWind;

    shader.vertexShader =
      `attribute vec4 aAtlasUv;\nuniform float uTime;\nuniform float uWind;\n` +
      shader.vertexShader
        .replace(
          '#include <uv_vertex>',
          `
          #include <uv_vertex>
          #ifdef USE_MAP
            vMapUv = vec2(MAP_UV.x * aAtlasUv.z + aAtlasUv.x, MAP_UV.y * aAtlasUv.w + aAtlasUv.y);
          #endif
          `
        )
        .replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float wPhase = 0.0;
          #ifdef USE_INSTANCING
            wPhase = instanceMatrix[3][0] * 1.3 + instanceMatrix[3][2] * 1.1;
          #endif
          transformed.y += sin(uTime * 3.4 + wPhase) * 0.05 * uWind;
          transformed.x += cos(uTime * 2.5 + wPhase) * 0.04 * position.y;
          `
        );
  };
  mat.customProgramCacheKey = () => 'water_crossplane_v1';
  return mat;
}
