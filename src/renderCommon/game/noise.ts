/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * noise.ts - Gerador de Ruído 2D determinístico (Value/Gradient + fBm) com seed.
 */

export class SeededNoise2D {
  private seed: number;

  constructor(seed: number = 1337) {
    this.seed = (seed | 0) || 1;
  }

  private hash2D(ix: number, iy: number): number {
    let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(this.seed, 1442695041);
    h = (h ^ (h >>> 13)) | 0;
    h = Math.imul(h, 1274126177);
    h = (h ^ (h >>> 16)) >>> 0;
    return h / 4294967295;
  }

  private smoothstep(t: number): number {
    return t * t * (3 - 2 * t);
  }

  private lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
  }

  /**
   * Retorna valor contínuo entre 0 e 1 na coordenada (x, y).
   */
  public noise(x: number, y: number): number {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;

    const u = this.smoothstep(fx);
    const v = this.smoothstep(fy);

    const n00 = this.hash2D(ix, iy);
    const n10 = this.hash2D(ix + 1, iy);
    const n01 = this.hash2D(ix, iy + 1);
    const n11 = this.hash2D(ix + 1, iy + 1);

    const nx0 = this.lerp(n00, n10, u);
    const nx1 = this.lerp(n01, n11, u);
    return this.lerp(nx0, nx1, v);
  }

  /**
   * Fractal Brownian Motion (fBm) normalizado entre 0 e 1.
   */
  public fbm(x: number, y: number, octaves: number = 4, persistence: number = 0.5, lacunarity: number = 2.0): number {
    let total = 0;
    let amplitude = 1;
    let frequency = 1;
    let maxValue = 0;

    for (let i = 0; i < octaves; i++) {
      total += this.noise(x * frequency, y * frequency) * amplitude;
      maxValue += amplitude;
      amplitude *= persistence;
      frequency *= lacunarity;
    }

    return maxValue > 0 ? total / maxValue : 0;
  }
}

export function seededRandom(seed: number): number {
  let x = (seed | 0) + 0x6d2b79f5;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}
