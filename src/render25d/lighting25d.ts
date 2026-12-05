/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * lighting25d.ts - Iluminação dinâmica Dia/Noite, sombras direcionais, neblina e pool de PointLights locais.
 */

import * as THREE from 'three';
import { WORLD_CONFIG } from '../renderCommon/game/data/worldConfig';
import type { WeatherSnapshot } from '../renderCommon/game/weatherManager';

const _targetSky = new THREE.Color();
const _targetSun = new THREE.Color();
const _targetHemiSky = new THREE.Color();
const _targetHemiGround = new THREE.Color();
const _targetAmbient = new THREE.Color();
const _dungeonAmbientLift = new THREE.Color(0x9cb4cf);
const _pointColor = new THREE.Color();
const _rainTint = new THREE.Color(0x475569);
const _fogTint = new THREE.Color(0x94a3b8);
const _blizzardTint = new THREE.Color(0xcbd5e1);
const _lightningTint = new THREE.Color(0xe0f2fe);

export interface LocalPointLightSample {
  x: number;
  y: number;
  zHeight: number;
  color: string;
  intensity: number;
  distance: number;
}

export class Lighting25D {
  public readonly sunLight: THREE.DirectionalLight;
  public readonly fillLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly ambientLight: THREE.AmbientLight;
  public readonly pointLights: THREE.PointLight[] = [];
  private readonly fog: THREE.FogExp2;
  private readonly skyColor: THREE.Color;
  private readonly maxPointLights = 6;

  constructor(scene: THREE.Scene, shadowsEnabled: boolean) {
    this.skyColor = new THREE.Color(0x88b4dc);
    this.fog = new THREE.FogExp2(0x88b4dc, 0.0085);
    scene.background = this.skyColor;
    scene.fog = this.fog;

    // Key Light (Sol / Lua) com sombra ortográfica compacta acompanhando o jogador
    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    this.sunLight.position.set(22, 34, 18);
    this.sunLight.castShadow = shadowsEnabled;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 96;
    const shadowBound = 24;
    this.sunLight.shadow.camera.left = -shadowBound;
    this.sunLight.shadow.camera.right = shadowBound;
    this.sunLight.shadow.camera.top = shadowBound;
    this.sunLight.shadow.camera.bottom = -shadowBound;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.sunLight.shadow.radius = 2.5;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // Contraste quente/frio (preenchimento celeste/solo mais claro para leitura nítida)
    this.hemiLight = new THREE.HemisphereLight(0xc2e2ff, 0x635547, 1.05);
    scene.add(this.hemiLight);

    // Luz ambiente dedicada para levantar sombras profundas sem perder contraste
    this.ambientLight = new THREE.AmbientLight(0xdce8f8, 0.52);
    scene.add(this.ambientLight);

    // Rim Light suave oposta (sem sombra) para leitura de bordas e relevo
    this.fillLight = new THREE.DirectionalLight(0xa5d8ff, 0.54);
    this.fillLight.position.set(-18, 16, -20);
    scene.add(this.fillLight);
    scene.add(this.fillLight.target);

    // Pool fixo de PointLights para tochas, postes, cristais e fogueiras
    for (let i = 0; i < this.maxPointLights; i++) {
      const pl = new THREE.PointLight(0xfbbf24, 0, 12, 1.8);
      pl.castShadow = false;
      pl.visible = false;
      scene.add(pl);
      this.pointLights.push(pl);
    }
  }

  public setShadowsEnabled(enabled: boolean) {
    this.sunLight.castShadow = enabled;
  }

  public update(
    focusX: number,
    focusY: number,
    focusZ: number,
    worldTimeSec: number,
    playerZ: number,
    weather: WeatherSnapshot | undefined,
    nearbyLights: LocalPointLightSample[],
    dt: number,
    dungeonBiome?: {
      abyssFogHex: string;
      skyHex: string;
      floor: number;
      lightingMode?: 'always_day' | 'always_night' | 'twilight' | 'cycle';
      isNight?: boolean;
      fogDensity?: number;
    } | null
  ) {
    const cycleProgress =
      ((worldTimeSec % WORLD_CONFIG.cycleDurationSec) + WORLD_CONFIG.cycleDurationSec) %
      WORLD_CONFIG.cycleDurationSec /
      WORLD_CONFIG.cycleDurationSec;

    // Ângulo solar contínuo ao longo do ciclo de 16min
    const sunAngle = cycleProgress * Math.PI * 2;
    const isUnderground = playerZ < 0;
    const isDungeon = !!(dungeonBiome && dungeonBiome.floor > 0);

    let sunIntensity = 1.38;
    let hemiIntensity = 0.78;
    let ambientIntensity = 0.48;
    let fillIntensity = 0.36;
    let fogDensity = 0.0085;
    _targetAmbient.setHex(0xdce8f8);

    if (isDungeon && dungeonBiome) {
      const mode = dungeonBiome.lightingMode || 'twilight';
      _targetSky.set(dungeonBiome.abyssFogHex);
      _targetHemiSky.set(dungeonBiome.skyHex).lerp(_dungeonAmbientLift, 0.48);
      _targetHemiGround.set(dungeonBiome.abyssFogHex).lerp(_dungeonAmbientLift, 0.32);
      fogDensity = (dungeonBiome.fogDensity ?? 0.0155) * 0.4;

      if (mode === 'always_day') {
        _targetSun.setHex(0xffebc2);
        _targetAmbient.setHex(0xfff4d6);
        sunIntensity = 1.44;
        hemiIntensity = 0.92;
        ambientIntensity = 0.6;
        fillIntensity = 0.4;
      } else if (mode === 'always_night') {
        _targetSun.setHex(0x8fa8ff);
        _targetAmbient.setHex(0x9db4f8);
        sunIntensity = 0.84;
        hemiIntensity = 0.7;
        ambientIntensity = 0.48;
        fillIntensity = 0.34;
      } else if (mode === 'cycle') {
        if (dungeonBiome.isNight) {
          _targetSun.setHex(0xa5b4fc);
          _targetAmbient.setHex(0xb4c6fc);
          sunIntensity = 0.92;
          hemiIntensity = 0.74;
          ambientIntensity = 0.5;
          fillIntensity = 0.36;
        } else {
          _targetSun.setHex(0xe9d5ff);
          _targetAmbient.setHex(0xf1e8ff);
          sunIntensity = 1.32;
          hemiIntensity = 0.86;
          ambientIntensity = 0.56;
          fillIntensity = 0.38;
        }
      } else {
        // twilight
        _targetSun.setHex(0xc7d2fe);
        _targetAmbient.setHex(0xd0dcfb);
        sunIntensity = 1.12;
        hemiIntensity = 0.78;
        ambientIntensity = 0.52;
        fillIntensity = 0.36;
      }
    } else if (isUnderground) {
      _targetSky.setHex(0x131d30);
      _targetSun.setHex(0x60c8fa);
      _targetHemiSky.setHex(0x475569);
      _targetHemiGround.setHex(0x283548);
      _targetAmbient.setHex(0x8eb4e6);
      sunIntensity = 0.74;
      hemiIntensity = 0.66;
      ambientIntensity = 0.46;
      fillIntensity = 0.32;
      fogDensity = 0.0165;
    } else if (cycleProgress < 0.25) {
      // Manhã dourada equilibrada (mantém neve < threshold de bloom)
      _targetSky.setHex(0xa7cef0);
      _targetSun.setHex(0xffdaab);
      _targetHemiSky.setHex(0xcceeff);
      _targetHemiGround.setHex(0x6a553e);
      _targetAmbient.setHex(0xf5e9d4);
      sunIntensity = 1.28;
      hemiIntensity = 0.74;
      ambientIntensity = 0.46;
      fillIntensity = 0.34;
    } else if (cycleProgress < 0.5) {
      // Tarde plena nítida sem estouro de luminância em tiles claros
      _targetSky.setHex(0x88c2f0);
      _targetSun.setHex(0xfff8eb);
      _targetHemiSky.setHex(0xbde2ff);
      _targetHemiGround.setHex(0x61503c);
      _targetAmbient.setHex(0xe8f3ff);
      sunIntensity = 1.42;
      hemiIntensity = 0.8;
      ambientIntensity = 0.5;
      fillIntensity = 0.36;
    } else if (cycleProgress < 0.75) {
      // Noite azulada RPG mais legível
      _targetSky.setHex(0x1a2647);
      _targetSun.setHex(0x7cb8ff);
      _targetHemiSky.setHex(0x365985);
      _targetHemiGround.setHex(0x1f2f4a);
      _targetAmbient.setHex(0x82a8d8);
      sunIntensity = 0.78;
      hemiIntensity = 0.6;
      ambientIntensity = 0.4;
      fillIntensity = 0.3;
      fogDensity = 0.0115;
    } else {
      // Madrugada fria mais clara
      _targetSky.setHex(0x14203b);
      _targetSun.setHex(0x98a6ff);
      _targetHemiSky.setHex(0x334766);
      _targetHemiGround.setHex(0x1b2438);
      _targetAmbient.setHex(0x8ea0d8);
      sunIntensity = 0.68;
      hemiIntensity = 0.56;
      ambientIntensity = 0.38;
      fillIntensity = 0.28;
      fogDensity = 0.0125;
    }

    // Ajuste por clima (chuva / tempestade / névoa / relâmpago)
    if (!isUnderground && !isDungeon && weather) {
      if (weather.type === 'rain' || weather.type === 'storm') {
        _targetSky.lerp(_rainTint, 0.45);
        sunIntensity *= 0.68;
        fogDensity += 0.003;
      } else if (weather.type === 'fog') {
        _targetSky.lerp(_fogTint, 0.45);
        fogDensity += 0.006;
      } else if (weather.type === 'blizzard') {
        _targetSky.lerp(_blizzardTint, 0.5);
        fogDensity += 0.0055;
      }
      if (weather.lightningFlash > 0.02) {
        sunIntensity += weather.lightningFlash * 2.2;
        _targetSky.lerp(_lightningTint, Math.min(0.6, weather.lightningFlash * 0.6));
      }
    }

    const alpha = Math.min(1, Math.max(0.05, dt * 3.5));
    this.skyColor.lerp(_targetSky, alpha);
    this.fog.color.copy(this.skyColor);
    this.fog.density = THREE.MathUtils.lerp(this.fog.density, fogDensity, alpha);

    this.sunLight.color.lerp(_targetSun, alpha);
    this.sunLight.intensity = THREE.MathUtils.lerp(this.sunLight.intensity, sunIntensity, alpha);
    this.hemiLight.color.lerp(_targetHemiSky, alpha);
    this.hemiLight.groundColor.lerp(_targetHemiGround, alpha);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, hemiIntensity, alpha);
    this.ambientLight.color.lerp(_targetAmbient, alpha);
    this.ambientLight.intensity = THREE.MathUtils.lerp(this.ambientLight.intensity, ambientIntensity, alpha);
    this.fillLight.intensity = THREE.MathUtils.lerp(this.fillLight.intensity, fillIntensity, alpha);

    // Orbita solar/lunar relativa ao foco da câmera para manter sombras nítidas
    if (isDungeon) {
      this.sunLight.target.position.set(focusX, focusY, focusZ);
      this.sunLight.position.set(focusX + 8, focusY + 14, focusZ + 22);

      this.fillLight.target.position.set(focusX, focusY, focusZ);
      this.fillLight.position.set(focusX - 12, focusY - 4, focusZ + 16);
    } else {
      const orbitX = Math.cos(sunAngle) * 24;
      const orbitZ = Math.sin(sunAngle) * 16 + 10;
      const orbitY = 28 + Math.max(0, Math.sin(sunAngle)) * 12;

      this.sunLight.target.position.set(focusX, focusY, focusZ);
      this.sunLight.position.set(focusX + orbitX, focusY + orbitY, focusZ + orbitZ);

      this.fillLight.target.position.set(focusX, focusY, focusZ);
      this.fillLight.position.set(focusX - 18, focusY + 18, focusZ - 18);
    }

    // Atualiza pool de PointLights próximos
    for (let i = 0; i < this.maxPointLights; i++) {
      const pl = this.pointLights[i];
      const sample = nearbyLights[i];
      if (sample) {
        pl.visible = true;
        pl.position.set(sample.x, sample.zHeight, sample.y);
        _pointColor.set(sample.color);
        pl.color.copy(_pointColor);
        pl.intensity = sample.intensity;
        pl.distance = sample.distance;
      } else {
        pl.visible = false;
        pl.intensity = 0;
      }
    }
  }

  public dispose(scene: THREE.Scene) {
    scene.remove(this.sunLight);
    scene.remove(this.sunLight.target);
    scene.remove(this.fillLight);
    scene.remove(this.fillLight.target);
    scene.remove(this.hemiLight);
    scene.remove(this.ambientLight);
    for (const pl of this.pointLights) {
      scene.remove(pl);
    }
    this.pointLights.length = 0;
  }
}
