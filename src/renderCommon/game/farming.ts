/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * farming.ts - Sistema de Agricultura (plantio, crescimento em 4 estágios e colheita).
 */

export interface CropState {
  tileX: number;
  tileY: number;
  cropType: 'wheat';
  plantedAtSec: number;
  stage: 0 | 1 | 2 | 3; // 3 = pronto para colheita
  growthProgress: number; // 0..1
}

export class FarmingManager {
  public crops: Map<string, CropState> = new Map();
  private readonly baseGrowSec = 45;

  public plantSeed(tileX: number, tileY: number, cropType: 'wheat' = 'wheat', nowSec: number = 0): boolean {
    const key = `${tileX},${tileY}`;
    if (this.crops.has(key)) return false;
    this.crops.set(key, {
      tileX,
      tileY,
      cropType,
      plantedAtSec: nowSec,
      stage: 0,
      growthProgress: 0,
    });
    return true;
  }

  public getCropAt(tileX: number, tileY: number): CropState | null {
    return this.crops.get(`${tileX},${tileY}`) || null;
  }

  public update(
    dt: number,
    globalGrowthMult: number = 1.0,
    getSoilMult?: (x: number, y: number) => number
  ) {
    // Suporta tanto chamada com dt pequeno quanto mundo contínuo
    const step = dt > 5 ? 0.016 : dt;
    for (const crop of this.crops.values()) {
      if (crop.stage >= 3) continue;
      const soilMult = getSoilMult ? getSoilMult(crop.tileX, crop.tileY) : 1.0;
      crop.growthProgress = Math.min(1, crop.growthProgress + (step / this.baseGrowSec) * globalGrowthMult * soilMult);
      if (crop.growthProgress >= 1) crop.stage = 3;
      else if (crop.growthProgress >= 0.66) crop.stage = 2;
      else if (crop.growthProgress >= 0.33) crop.stage = 1;
      else crop.stage = 0;
    }
  }

  public harvestCrop(tileX: number, tileY: number): { harvested: boolean; wheatCount: number; seedsCount: number; xp: number } {
    const key = `${tileX},${tileY}`;
    const crop = this.crops.get(key);
    if (!crop || crop.stage < 3) {
      return { harvested: false, wheatCount: 0, seedsCount: 0, xp: 0 };
    }
    this.crops.delete(key);
    return {
      harvested: true,
      wheatCount: 2 + (Math.random() < 0.4 ? 1 : 0),
      seedsCount: 1 + (Math.random() < 0.6 ? 1 : 0),
      xp: 18,
    };
  }

  public serialize(): CropState[] {
    return Array.from(this.crops.values()).map((c) => ({ ...c }));
  }

  public deserialize(saved: CropState[]) {
    this.crops.clear();
    if (!Array.isArray(saved)) return;
    for (const c of saved) {
      this.crops.set(`${c.tileX},${c.tileY}`, { ...c });
    }
  }
}
