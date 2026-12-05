/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ParallaxManager.ts - Paralaxe de fundo em 3 camadas para O Poço (modo lateral 2.5D):
 * Camada 1: Silhuetas de cavernas profundas (fundo distante)
 * Camada 2: Arcos subterrâneos ancestrais (plano médio)
 * Camada 3: Pilares monumentais esculpidos (plano próximo)
 */

import * as THREE from 'three';

interface ParallaxLayer {
  name: string;
  mesh: THREE.Mesh;
  geometry: THREE.PlaneGeometry;
  material: THREE.MeshBasicMaterial;
  texture: THREE.CanvasTexture;
  depthZ: number;
  parallaxX: number;
  parallaxY: number;
  uvScaleX: number;
  uvScaleY: number;
  baseTint: THREE.Color;
}

const _biomeColor = new THREE.Color();
const _targetTint = new THREE.Color();

function createCavernSilhouetteTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Fundo atmosférico suave de caverna abissal
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#0f172a');
  bgGrad.addColorStop(0.5, '#1e293b');
  bgGrad.addColorStop(1, '#090d16');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Cadeia distante de paredões e cúpulas de caverna (tiling horizontal contínuo)
  ctx.fillStyle = '#25334a';
  ctx.beginPath();
  ctx.moveTo(0, h);
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = t * w;
    const wave =
      Math.sin(t * Math.PI * 2) * 38 +
      Math.sin(t * Math.PI * 6 + 1.1) * 24 +
      Math.cos(t * Math.PI * 10 + 0.4) * 14;
    ctx.lineTo(x, h * 0.58 + wave);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Teto de estalactites distantes (tiling horizontal contínuo)
  ctx.fillStyle = '#172235';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = t * w;
    const spike =
      Math.abs(Math.sin(t * Math.PI * 8)) * 46 +
      Math.sin(t * Math.PI * 4 + 0.7) * 22 +
      Math.cos(t * Math.PI * 14) * 10;
    ctx.lineTo(x, 54 + spike);
  }
  ctx.lineTo(w, 0);
  ctx.closePath();
  ctx.fill();

  // Fendas sutis de luz atmosférica ao fundo
  const glowGrad = ctx.createRadialGradient(w * 0.3, h * 0.42, 10, w * 0.3, h * 0.42, 190);
  glowGrad.addColorStop(0, 'rgba(148, 197, 255, 0.14)');
  glowGrad.addColorStop(1, 'rgba(148, 197, 255, 0)');
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, w, h);

  const glowGrad2 = ctx.createRadialGradient(w * 0.78, h * 0.48, 10, w * 0.78, h * 0.48, 160);
  glowGrad2.addColorStop(0, 'rgba(167, 209, 255, 0.11)');
  glowGrad2.addColorStop(1, 'rgba(167, 209, 255, 0)');
  ctx.fillStyle = glowGrad2;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

function createArchesTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // 4 arcos góticos/subterrâneos perfeitamente espaçados para repetição contínua
  const archCount = 4;
  const span = w / archCount;

  for (let i = 0; i < archCount; i++) {
    const startX = i * span;
    const centerX = startX + span * 0.5;
    const colWidth = 34;

    // Parede superior acima dos arcos
    ctx.fillStyle = 'rgba(30, 41, 59, 0.76)';
    ctx.beginPath();
    ctx.rect(startX, 0, span, 118);
    ctx.fill();

    // Arco recortado com colunas laterais
    ctx.fillStyle = 'rgba(36, 49, 71, 0.82)';
    ctx.beginPath();
    ctx.moveTo(startX, h);
    ctx.lineTo(startX, 95);
    ctx.lineTo(startX + span, 95);
    ctx.lineTo(startX + span, h);
    ctx.lineTo(startX + span - colWidth, h);
    ctx.lineTo(startX + span - colWidth, 235);
    // Curva ogival do arco
    ctx.quadraticCurveTo(startX + span - colWidth, 128, centerX, 98);
    ctx.quadraticCurveTo(startX + colWidth, 128, startX + colWidth, 235);
    ctx.lineTo(startX + colWidth, h);
    ctx.closePath();
    ctx.fill();

    // Moldura / nervura interna de destaque do arco
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(startX + colWidth + 2, h);
    ctx.lineTo(startX + colWidth + 2, 235);
    ctx.quadraticCurveTo(startX + colWidth + 2, 134, centerX, 105);
    ctx.quadraticCurveTo(startX + span - colWidth - 2, 134, startX + span - colWidth - 2, 235);
    ctx.lineTo(startX + span - colWidth - 2, h);
    ctx.stroke();

    // Pedra-chave (keystone) no topo do arco
    ctx.fillStyle = 'rgba(71, 85, 105, 0.85)';
    ctx.fillRect(centerX - 11, 88, 22, 26);

    // Linhas horizontais sutis de alvenaria nas colunas
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = 2;
    for (let y = 130; y < h; y += 38) {
      ctx.beginPath();
      ctx.moveTo(startX, y);
      ctx.lineTo(startX + colWidth, y);
      ctx.moveTo(startX + span - colWidth, y);
      ctx.lineTo(startX + span, y);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

function createPillarsTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // 3 pilares monumentais assimétricos ao longo da faixa para profundidade próxima
  const pillars = [
    { x: 140, width: 58, hasBreak: false },
    { x: 512, width: 72, hasBreak: true },
    { x: 860, width: 52, hasBreak: false },
  ];

  for (const p of pillars) {
    const left = p.x - p.width * 0.5;
    const grad = ctx.createLinearGradient(left, 0, left + p.width, 0);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.9)');
    grad.addColorStop(0.28, 'rgba(51, 65, 85, 0.86)');
    grad.addColorStop(0.7, 'rgba(30, 41, 59, 0.88)');
    grad.addColorStop(1, 'rgba(10, 15, 28, 0.92)');

    ctx.fillStyle = grad;
    if (p.hasBreak) {
      // Pilar parcialmente quebrado ao meio com seção superior e inferior
      ctx.fillRect(left, 0, p.width, 195);
      ctx.beginPath();
      ctx.moveTo(left, 195);
      ctx.lineTo(left + p.width * 0.35, 222);
      ctx.lineTo(left + p.width * 0.7, 205);
      ctx.lineTo(left + p.width, 218);
      ctx.lineTo(left + p.width, 195);
      ctx.closePath();
      ctx.fill();

      ctx.fillRect(left, 308, p.width, h - 308);
      ctx.beginPath();
      ctx.moveTo(left, 308);
      ctx.lineTo(left + p.width * 0.3, 286);
      ctx.lineTo(left + p.width * 0.65, 298);
      ctx.lineTo(left + p.width, 282);
      ctx.lineTo(left + p.width, 308);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(left, 0, p.width, h);
    }

    // Capitéis e anéis esculpidos
    ctx.fillStyle = 'rgba(71, 85, 105, 0.88)';
    ctx.fillRect(left - 10, 26, p.width + 20, 22);
    ctx.fillRect(left - 6, 48, p.width + 12, 10);
    ctx.fillRect(left - 10, h - 44, p.width + 20, 24);

    // Caneluras verticais (relevo)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 2;
    const fluteCount = 3;
    for (let f = 1; f <= fluteCount; f++) {
      const fx = left + (p.width / (fluteCount + 1)) * f;
      ctx.beginPath();
      if (p.hasBreak) {
        ctx.moveTo(fx, 62);
        ctx.lineTo(fx, 192);
        ctx.moveTo(fx, 314);
        ctx.lineTo(fx, h - 48);
      } else {
        ctx.moveTo(fx, 62);
        ctx.lineTo(fx, h - 48);
      }
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

export class ParallaxManager {
  public readonly root: THREE.Group;
  private readonly layers: ParallaxLayer[] = [];

  constructor(scene: THREE.Scene, maxAniso: number = 4) {
    this.root = new THREE.Group();
    this.root.name = 'ParallaxManagerRoot';
    this.root.visible = false;

    const specs: Array<{
      name: string;
      texture: THREE.CanvasTexture;
      width: number;
      height: number;
      depthZ: number;
      parallaxX: number;
      parallaxY: number;
      repeatX: number;
      repeatY: number;
      opacity: number;
      renderOrder: number;
      baseTintHex: number;
    }> = [
      {
        name: 'ParallaxLayer_CavernSilhouettes',
        texture: createCavernSilhouetteTexture(maxAniso),
        width: 112,
        height: 68,
        depthZ: -24,
        parallaxX: 0.16,
        parallaxY: 0.08,
        repeatX: 2.2,
        repeatY: 1.35,
        opacity: 0.96,
        renderOrder: -30,
        baseTintHex: 0x9fb5d1,
      },
      {
        name: 'ParallaxLayer_Arches',
        texture: createArchesTexture(maxAniso),
        width: 84,
        height: 52,
        depthZ: -14,
        parallaxX: 0.36,
        parallaxY: 0.18,
        repeatX: 2.4,
        repeatY: 1.5,
        opacity: 0.88,
        renderOrder: -20,
        baseTintHex: 0xb8c8de,
      },
      {
        name: 'ParallaxLayer_Pillars',
        texture: createPillarsTexture(maxAniso),
        width: 62,
        height: 40,
        depthZ: -6.5,
        parallaxX: 0.62,
        parallaxY: 0.3,
        repeatX: 2.1,
        repeatY: 1.4,
        opacity: 0.82,
        renderOrder: -10,
        baseTintHex: 0xcbd5e1,
      },
    ];

    for (const spec of specs) {
      spec.texture.repeat.set(spec.repeatX, spec.repeatY);
      const geometry = new THREE.PlaneGeometry(spec.width, spec.height);
      const material = new THREE.MeshBasicMaterial({
        map: spec.texture,
        color: spec.baseTintHex,
        transparent: true,
        opacity: spec.opacity,
        depthWrite: false,
        fog: true,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = spec.name;
      mesh.position.set(0, 0, spec.depthZ);
      mesh.renderOrder = spec.renderOrder;
      mesh.frustumCulled = false;
      this.root.add(mesh);

      this.layers.push({
        name: spec.name,
        mesh,
        geometry,
        material,
        texture: spec.texture,
        depthZ: spec.depthZ,
        parallaxX: spec.parallaxX,
        parallaxY: spec.parallaxY,
        uvScaleX: spec.repeatX / spec.width,
        uvScaleY: spec.repeatY / spec.height,
        baseTint: new THREE.Color(spec.baseTintHex),
      });
    }

    scene.add(this.root);
  }

  public update(
    cameraPosition: THREE.Vector3,
    active: boolean = true,
    biomeTintHex?: string
  ): void {
    this.root.visible = active;
    if (!active) return;

    // Mantém os planos ancorados ao frustum da câmera enquanto o UV desloca em paralaxe real
    this.root.position.set(cameraPosition.x, cameraPosition.y, 0);

    const hasBiomeTint = Boolean(biomeTintHex);
    if (hasBiomeTint && biomeTintHex) {
      _biomeColor.set(biomeTintHex);
    }

    for (let i = 0; i < this.layers.length; i++) {
      const layer = this.layers[i];
      layer.texture.offset.x = (cameraPosition.x * layer.parallaxX * layer.uvScaleX) % 1;
      layer.texture.offset.y = (cameraPosition.y * layer.parallaxY * layer.uvScaleY) % 1;

      if (hasBiomeTint) {
        _targetTint.copy(layer.baseTint).lerp(_biomeColor, 0.32);
        layer.material.color.lerp(_targetTint, 0.08);
      } else {
        layer.material.color.lerp(layer.baseTint, 0.08);
      }
    }
  }

  public dispose(scene: THREE.Scene): void {
    scene.remove(this.root);
    for (const layer of this.layers) {
      layer.geometry.dispose();
      layer.material.dispose();
      layer.texture.dispose();
    }
    this.layers.length = 0;
  }
}
