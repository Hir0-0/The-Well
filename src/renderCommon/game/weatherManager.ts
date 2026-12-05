/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * weatherManager.ts - Clima Dinâmico por bioma, altitude e eventos climáticos.
 */

export type WeatherType = 'clear' | 'cloudy' | 'rain' | 'storm' | 'fog' | 'snow' | 'blizzard';

export interface WeatherMeta {
  type: WeatherType;
  label: string;
  icon: string;
  tempOffset: number;
  staminaDrainMult: number;
  speedMult: number;
  aggroRangeMult: number;
  cropGrowthMult: number;
}

export const WEATHER_CATALOG: Record<WeatherType, WeatherMeta> = {
  clear: {
    type: 'clear',
    label: 'Céu Limpo',
    icon: '☀️',
    tempOffset: 0,
    staminaDrainMult: 1.0,
    speedMult: 1.0,
    aggroRangeMult: 1.0,
    cropGrowthMult: 1.0,
  },
  cloudy: {
    type: 'cloudy',
    label: 'Nublado',
    icon: '⛅',
    tempOffset: -1,
    staminaDrainMult: 0.98,
    speedMult: 1.0,
    aggroRangeMult: 1.0,
    cropGrowthMult: 1.0,
  },
  rain: {
    type: 'rain',
    label: 'Chuva Moderada',
    icon: '🌧️',
    tempOffset: -3,
    staminaDrainMult: 1.05,
    speedMult: 0.95,
    aggroRangeMult: 0.9,
    cropGrowthMult: 1.35,
  },
  storm: {
    type: 'storm',
    label: 'Tempestade Elétrica',
    icon: '⛈️',
    tempOffset: -5,
    staminaDrainMult: 1.15,
    speedMult: 0.88,
    aggroRangeMult: 0.85,
    cropGrowthMult: 1.45,
  },
  fog: {
    type: 'fog',
    label: 'Névoa Espessa',
    icon: '🌫️',
    tempOffset: -2,
    staminaDrainMult: 1.0,
    speedMult: 0.96,
    aggroRangeMult: 0.75,
    cropGrowthMult: 1.05,
  },
  snow: {
    type: 'snow',
    label: 'Neve Leve',
    icon: '🌨️',
    tempOffset: -7,
    staminaDrainMult: 1.15,
    speedMult: 0.9,
    aggroRangeMult: 0.95,
    cropGrowthMult: 0.6,
  },
  blizzard: {
    type: 'blizzard',
    label: 'Nevasca Mística',
    icon: '❄️',
    tempOffset: -14,
    staminaDrainMult: 1.3,
    speedMult: 0.78,
    aggroRangeMult: 0.7,
    cropGrowthMult: 0.35,
  },
};

export interface WeatherSnapshot extends WeatherMeta {
  remainingSec: number;
  lightningFlash: number;
  isShelteredUnderground: boolean;
}

export class WeatherManager {
  public currentWeather: WeatherType = 'clear';
  public remainingSec: number = 140;
  public lightningFlash: number = 0;
  private thunderAccumSec: number = 0;

  public setWeather(type: WeatherType, durationSec: number = 120) {
    this.currentWeather = type;
    this.remainingSec = durationSec;
  }

  public tick(
    dt: number,
    biomeId: string,
    playerZ: number,
    isBlizzardEvent: boolean,
    onChange?: (meta: WeatherMeta) => void,
    onThunder?: () => void
  ) {
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 1.9);
    }

    if (isBlizzardEvent && playerZ >= 0) {
      if (this.currentWeather !== 'blizzard') {
        this.currentWeather = 'blizzard';
        this.remainingSec = 60;
        onChange?.(WEATHER_CATALOG.blizzard);
      }
      return;
    }

    this.remainingSec -= dt;
    if (this.currentWeather === 'storm' && playerZ >= 0) {
      this.thunderAccumSec += dt;
      if (this.thunderAccumSec >= 11 + Math.random() * 14) {
        this.thunderAccumSec = 0;
        this.lightningFlash = 1.0;
        onThunder?.();
      }
    }

    if (this.remainingSec <= 0) {
      const next = this.pickNextWeather(biomeId, playerZ);
      const changed = next !== this.currentWeather;
      this.currentWeather = next;
      this.remainingSec = 95 + Math.floor(Math.random() * 90);
      if (changed) {
        onChange?.(WEATHER_CATALOG[next]);
      }
    }
  }

  private pickNextWeather(biomeId: string, playerZ: number): WeatherType {
    const r = Math.random();
    if (biomeId === 'tundra' || playerZ >= 2) {
      if (r < 0.35) return 'snow';
      if (r < 0.65) return 'cloudy';
      if (r < 0.85) return 'clear';
      return 'blizzard';
    }
    if (biomeId === 'desert') {
      return r < 0.8 ? 'clear' : 'cloudy';
    }
    if (biomeId === 'swamp') {
      if (r < 0.35) return 'fog';
      if (r < 0.65) return 'rain';
      if (r < 0.82) return 'cloudy';
      return 'clear';
    }
    if (r < 0.45) return 'clear';
    if (r < 0.68) return 'cloudy';
    if (r < 0.85) return 'rain';
    if (r < 0.93) return 'fog';
    return 'storm';
  }

  public getSnapshot(playerZ: number, isBlizzardEvent: boolean): WeatherSnapshot {
    const effectiveType: WeatherType = isBlizzardEvent && playerZ >= 0 ? 'blizzard' : this.currentWeather;
    const meta = WEATHER_CATALOG[effectiveType] || WEATHER_CATALOG.clear;
    return {
      ...meta,
      remainingSec: Math.max(0, Math.round(this.remainingSec)),
      lightningFlash: this.lightningFlash,
      isShelteredUnderground: playerZ < 0,
    };
  }

  public serialize() {
    return {
      currentWeather: this.currentWeather,
      remainingSec: this.remainingSec,
    };
  }

  public deserialize(data: any) {
    if (!data) return;
    if (data.currentWeather && data.currentWeather in WEATHER_CATALOG) {
      this.currentWeather = data.currentWeather;
    }
    if (typeof data.remainingSec === 'number') {
      this.remainingSec = data.remainingSec;
    }
  }
}
