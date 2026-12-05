/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * weatherParticles25d.ts - Sistema de partículas climáticas 2.5D pré-alocado
 * (chuva, tempestade, neve, nevasca, vaga-lumes noturnos e poeira de caverna).
 */

import * as THREE from 'three';
import type { WeatherSnapshot } from '../renderCommon/game/weatherManager';

const MAX_PARTICLES = 320;
const BOX_W = 28;
const BOX_H = 14;
const BOX_D = 24;

interface AmbientParticleSystem {
  points: THREE.Points;
  geometry: THREE.BufferGeometry;
  material: THREE.PointsMaterial;
  positions: Float32Array;
  seeds: Float32Array;
  count: number;
}

export class WeatherParticles25D {
  public readonly points: THREE.Points;
  public readonly fallingDust: THREE.Points;
  public readonly waterDrops: THREE.Points;
  public readonly groundMist: THREE.Points;
  public readonly glowingSpores: THREE.Points;

  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.PointsMaterial;
  private readonly texture: THREE.CanvasTexture;
  private readonly dropTexture: THREE.CanvasTexture;
  private readonly mistTexture: THREE.CanvasTexture;
  private readonly positions: Float32Array;
  private readonly seeds: Float32Array;
  private readonly ambientSystems: {
    dust: AmbientParticleSystem;
    drops: AmbientParticleSystem;
    mist: AmbientParticleSystem;
    spores: AmbientParticleSystem;
  };

  constructor() {
    this.positions = new Float32Array(MAX_PARTICLES * 3);
    this.seeds = new Float32Array(MAX_PARTICLES);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.positions[i * 3] = (Math.random() - 0.5) * BOX_W;
      this.positions[i * 3 + 1] = Math.random() * BOX_H;
      this.positions[i * 3 + 2] = (Math.random() - 0.5) * BOX_D;
      this.seeds[i] = Math.random() * Math.PI * 2;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));

    // Textura radial padrão (chuva, neve, poeira e esporos)
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(8, 8, 1, 8, 8, 7);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.75)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 16);

    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.needsUpdate = true;

    // Textura alongada para gotas d'água
    const dropCanvas = document.createElement('canvas');
    dropCanvas.width = 16;
    dropCanvas.height = 32;
    const dctx = dropCanvas.getContext('2d')!;
    const dgrad = dctx.createLinearGradient(8, 2, 8, 30);
    dgrad.addColorStop(0, 'rgba(224,242,254,0)');
    dgrad.addColorStop(0.55, 'rgba(186,230,253,0.85)');
    dgrad.addColorStop(1, 'rgba(255,255,255,1)');
    dctx.fillStyle = dgrad;
    dctx.beginPath();
    dctx.moveTo(8, 2);
    dctx.quadraticCurveTo(13, 20, 8, 29);
    dctx.quadraticCurveTo(3, 20, 8, 2);
    dctx.fill();

    this.dropTexture = new THREE.CanvasTexture(dropCanvas);
    this.dropTexture.colorSpace = THREE.SRGBColorSpace;
    this.dropTexture.needsUpdate = true;

    // Textura suave difusa para névoa rasteira
    const mistCanvas = document.createElement('canvas');
    mistCanvas.width = 32;
    mistCanvas.height = 32;
    const mctx = mistCanvas.getContext('2d')!;
    const mgrad = mctx.createRadialGradient(16, 16, 2, 16, 16, 15);
    mgrad.addColorStop(0, 'rgba(255,255,255,0.45)');
    mgrad.addColorStop(0.55, 'rgba(255,255,255,0.18)');
    mgrad.addColorStop(1, 'rgba(255,255,255,0)');
    mctx.fillStyle = mgrad;
    mctx.fillRect(0, 0, 32, 32);

    this.mistTexture = new THREE.CanvasTexture(mistCanvas);
    this.mistTexture.colorSpace = THREE.SRGBColorSpace;
    this.mistTexture.needsUpdate = true;

    this.material = new THREE.PointsMaterial({
      color: 0x93c5fd,
      map: this.texture,
      size: 4.5,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 11;

    // 4 sistemas de partículas ambientais dedicados (anexados à raiz de partículas)
    const dust = this.createAmbientSystem(110, 0xd6cfc2, 3.2, 0.42, this.texture, false, 11);
    const drops = this.createAmbientSystem(85, 0x7dd3fc, 5.2, 0.65, this.dropTexture, false, 12);
    const mist = this.createAmbientSystem(65, 0xb6d6e8, 26.0, 0.2, this.mistTexture, false, 10);
    const spores = this.createAmbientSystem(95, 0x5eead4, 4.4, 0.72, this.texture, true, 12);

    this.fallingDust = dust.points;
    this.waterDrops = drops.points;
    this.groundMist = mist.points;
    this.glowingSpores = spores.points;

    this.ambientSystems = { dust, drops, mist, spores };
    this.points.add(dust.points, drops.points, mist.points, spores.points);
  }

  private createAmbientSystem(
    count: number,
    colorHex: number,
    size: number,
    opacity: number,
    map: THREE.Texture,
    additive: boolean,
    renderOrder: number
  ): AmbientParticleSystem {
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * BOX_W;
      positions[i * 3 + 1] = (Math.random() - 0.45) * BOX_H;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 8;
      seeds[i] = Math.random() * Math.PI * 2;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color: colorHex,
      map,
      size,
      sizeAttenuation: false,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = renderOrder;
    points.visible = false;
    return { points, geometry, material, positions, seeds, count };
  }

  public update(
    focusX: number,
    focusY: number,
    focusZ: number,
    dt: number,
    gameTime: number,
    playerZ: number,
    weather?: WeatherSnapshot,
    isNight?: boolean
  ) {
    const wType = weather?.type || 'clear';
    const isUnderground = playerZ < 0 || !!weather?.isShelteredUnderground;

    let activeCount = 0;
    let vx = 0;
    let vy = -1;
    let sway = 0;

    if (isUnderground) {
      activeCount = 90;
      this.material.color.setHex(0x67e8f9);
      this.material.size = 3.2;
      this.material.opacity = 0.35;
      vy = 0.35;
      sway = 0.6;
    } else if (wType === 'storm') {
      activeCount = 320;
      this.material.color.setHex(0xbfdbfe);
      this.material.size = 5.0;
      this.material.opacity = 0.78;
      vx = -6.0;
      vy = -24.0;
    } else if (wType === 'rain') {
      activeCount = 240;
      this.material.color.setHex(0x93c5fd);
      this.material.size = 4.2;
      this.material.opacity = 0.68;
      vx = -2.4;
      vy = -17.5;
    } else if (wType === 'blizzard') {
      activeCount = 300;
      this.material.color.setHex(0xf8fafc);
      this.material.size = 5.2;
      this.material.opacity = 0.85;
      vx = -4.8;
      vy = -8.5;
      sway = 1.6;
    } else if (wType === 'snow') {
      activeCount = 170;
      this.material.color.setHex(0xf1f5f9);
      this.material.size = 4.5;
      this.material.opacity = 0.78;
      vx = -0.8;
      vy = -3.2;
      sway = 1.1;
    } else if (isNight) {
      // Vaga-lumes noturnos dourados sobre a mata
      activeCount = 70;
      this.material.color.setHex(0xfde047);
      this.material.size = 4.2;
      this.material.opacity = 0.65;
      vy = 0.45;
      sway = 0.9;
    } else {
      activeCount = 0;
    }

    const showDust = isUnderground;
    const showDrops = isUnderground || wType === 'rain' || wType === 'storm';
    const showMist = isUnderground || wType === 'fog' || Boolean(isNight);
    const showSpores = isUnderground || Boolean(isNight);

    const anyVisible = activeCount > 0 || showDust || showDrops || showMist || showSpores;
    this.points.visible = anyVisible;
    if (!anyVisible) return;

    this.points.position.set(focusX, focusY, focusZ);
    this.geometry.setDrawRange(0, activeCount);

    const halfW = BOX_W * 0.5;
    const halfD = BOX_D * 0.5;

    if (activeCount > 0) {
      for (let i = 0; i < activeCount; i++) {
        const idx = i * 3;
        const seed = this.seeds[i];

        let x = this.positions[idx] + (vx + (sway > 0 ? Math.sin(gameTime * 2.2 + seed) * sway : 0)) * dt;
        let y = this.positions[idx + 1] + vy * dt;
        let z = this.positions[idx + 2] + (sway > 0 ? Math.cos(gameTime * 1.8 + seed) * sway * 0.6 : 0) * dt;

        if (y < -1) y += BOX_H + 1;
        if (y > BOX_H) y -= BOX_H;
        if (x < -halfW) x += BOX_W;
        if (x > halfW) x -= BOX_W;
        if (z < -halfD) z += BOX_D;
        if (z > halfD) z -= BOX_D;

        this.positions[idx] = x;
        this.positions[idx + 1] = y;
        this.positions[idx + 2] = z;
      }
      (this.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // 1. Poeira caindo lentamente pelas fendas
    const dust = this.ambientSystems.dust;
    dust.points.visible = showDust;
    if (showDust) {
      for (let i = 0; i < dust.count; i++) {
        const idx = i * 3;
        const s = dust.seeds[i];
        let x = dust.positions[idx] + Math.sin(gameTime * 0.9 + s) * 0.45 * dt;
        let y = dust.positions[idx + 1] - (0.65 + (s % 0.6)) * dt;
        if (y < -BOX_H * 0.5) y += BOX_H;
        if (x < -halfW) x += BOX_W;
        if (x > halfW) x -= BOX_W;
        dust.positions[idx] = x;
        dust.positions[idx + 1] = y;
      }
      (dust.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // 2. Gotas pingando de tetos e estalactites
    const drops = this.ambientSystems.drops;
    drops.points.visible = showDrops;
    if (showDrops) {
      const dropSpeedScale = isUnderground ? 1.0 : 1.35;
      for (let i = 0; i < drops.count; i++) {
        const idx = i * 3;
        const s = drops.seeds[i];
        let y = drops.positions[idx + 1] - (7.2 + (s % 4.0)) * dropSpeedScale * dt;
        if (y < -BOX_H * 0.5) {
          y += BOX_H;
          drops.positions[idx] = ((s * 17.3 + gameTime * 2.1) % BOX_W) - halfW;
        }
        drops.positions[idx + 1] = y;
      }
      (drops.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // 3. Névoa rasteira deslizando próxima ao solo
    const mist = this.ambientSystems.mist;
    mist.points.visible = showMist;
    if (showMist) {
      mist.material.opacity = wType === 'fog' ? 0.28 : isUnderground ? 0.2 : 0.14;
      for (let i = 0; i < mist.count; i++) {
        const idx = i * 3;
        const s = mist.seeds[i];
        let x = mist.positions[idx] + (0.65 + (s % 0.45)) * dt;
        const baseY = -4.2 + ((s * 3.1) % 3.2);
        const y = baseY + Math.sin(gameTime * 0.7 + s) * 0.35;
        if (x > halfW) x -= BOX_W;
        mist.positions[idx] = x;
        mist.positions[idx + 1] = y;
      }
      (mist.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // 4. Esporos brilhantes bioluminescentes flutuando em espiral
    const spores = this.ambientSystems.spores;
    spores.points.visible = showSpores;
    if (showSpores) {
      spores.material.opacity = 0.52 + Math.sin(gameTime * 2.4) * 0.18;
      for (let i = 0; i < spores.count; i++) {
        const idx = i * 3;
        const s = spores.seeds[i];
        let x = spores.positions[idx] + Math.sin(gameTime * 1.4 + s) * 0.85 * dt;
        let y = spores.positions[idx + 1] + (0.42 + (s % 0.35)) * dt;
        let z = spores.positions[idx + 2] + Math.cos(gameTime * 1.1 + s) * 0.4 * dt;
        if (y > BOX_H * 0.5) y -= BOX_H;
        if (x < -halfW) x += BOX_W;
        if (x > halfW) x -= BOX_W;
        if (z < -4) z += 8;
        if (z > 4) z -= 8;
        spores.positions[idx] = x;
        spores.positions[idx + 1] = y;
        spores.positions[idx + 2] = z;
      }
      (spores.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  public dispose() {
    this.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
    this.dropTexture.dispose();
    this.mistTexture.dispose();

    const systems = Object.values(this.ambientSystems);
    for (let i = 0; i < systems.length; i++) {
      systems[i].geometry.dispose();
      systems[i].material.dispose();
    }
  }
}
