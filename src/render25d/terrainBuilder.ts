/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * terrainBuilder.ts - Construtor setorial (16x16 tiles) de terreno 3D (Etapa 3):
 * InstancedMesh para solo/água/paredes/árvores padrão com balanço eólico na GPU,
 * modelos 3D compostos (ou .obj+.mtl+.png do Crocotile3D) para construções,
 * poços, postes, cercas, bonecos e animação procedural de portas e chamas.
 */

import * as THREE from 'three';
import { TileType, TILE_DEFINITIONS, WORLD_CONFIG } from '../renderCommon/game/data/worldConfig';
import { Model3DManager, Model3DSlotId } from '../renderCommon/game/models3d';
import type { WorldManager } from '../renderCommon/game/world';
import type { HarvestingManager } from '../renderCommon/game/harvesting';
import type { BuildingManager, StructureType } from '../renderCommon/game/building';
import type { FarmingManager } from '../renderCommon/game/farming';
import type { WeatherSnapshot } from '../renderCommon/game/weatherManager';
import type { ProceduralTexturePack25D } from './proceduralTextures';
import type { ModelLoader3D } from './modelLoader3D';
import { getDungeonBiomeForFloor } from '../renderCommon/world/wellDungeon';
import {
  TIBIA_TERRAIN_ASSETS,
  type TibiaTerrainAssetKey,
} from '../renderCommon/game/data/tibiaAssetsRegistry';
import {
  FloraAtlasCell,
  buildCrossPlaneGeometry,
  getAtlasUvRect,
  createCrossPlaneAtlasTexture,
  createAnimatedWaterAtlasTexture,
  createFloraCrossPlaneMaterial,
  createWaterCrossPlaneMaterial,
  syncCrossPlaneOverrides,
} from './crossPlane25d';

function resolveTerrainTextureKey(
  tile: TileType,
  inLateralWell: boolean,
  biomeId?: string
): TibiaTerrainAssetKey {
  if (inLateralWell) {
    if (tile === TileType.DUNGEON_BEDROCK) return 'bedrock';
    if (tile === TileType.CAVE_WALL) {
      if (biomeId === 'poco_vulcao' || biomeId === 'poco_rubi' || biomeId === 'poco_coracao') return 'bedrock';
      if (biomeId === 'poco_tundra' || biomeId === 'poco_cristal') return 'ice';
      return 'cave_wall';
    }
    if (tile === TileType.MOUNTAIN_PEAK) {
      return biomeId === 'poco_vulcao' ? 'lava' : 'mountain_rock';
    }
    if (tile === TileType.MOUNTAIN_ROCK || tile === TileType.ORE_STONE || tile === TileType.ORE_COPPER || tile === TileType.ORE_IRON || tile === TileType.ORE_GOLD) {
      return 'mountain_rock';
    }
    if (tile === TileType.STONE_WALL) return 'stone_wall';
    if (tile === TileType.SAND || tile === TileType.SAND_DUNES) return 'sand';
    if (tile === TileType.SNOW_GROUND || tile === TileType.SNOW_DRIFT) return 'snow';
    if (tile === TileType.ICE_CRYSTAL || tile === TileType.CAVE_CRYSTAL) return 'ice';
    if (tile === TileType.SWAMP_MUD) return 'swamp';
    if (tile === TileType.GRASS_MOSSY || tile === TileType.GRASS_LUSH || tile === TileType.GRASS) return 'grass_mossy';
    if (tile === TileType.COBBLESTONE) return 'cobblestone';
    if (tile === TileType.WOOD_FLOOR) return 'wood_floor';
    if (tile === TileType.WOOD_WALL) return 'wood_wall';
    if (tile === TileType.DRY_LEAVES) return 'dirt';
    return 'cave_floor';
  }

  // Overworld & Subsolo
  switch (tile) {
    case TileType.GRASS_LUSH:
    case TileType.GRASS_CLOVER:
    case TileType.GRASS_MOSSY:
    case TileType.GRASS_SHRUB:
    case TileType.FERN:
      return 'grass_mossy';
    case TileType.DIRT_PATH:
    case TileType.DRY_LEAVES:
      return 'dirt';
    case TileType.COBBLESTONE:
    case TileType.WELL_RIM:
    case TileType.STAIRS_UP:
    case TileType.STAIRS_DOWN:
    case TileType.RAMP_UP:
    case TileType.RAMP_DOWN:
      return 'cobblestone';
    case TileType.SAND:
    case TileType.SAND_DUNES:
    case TileType.CACTUS:
      return 'sand';
    case TileType.SNOW_GROUND:
    case TileType.SNOW_DRIFT:
      return 'snow';
    case TileType.ICE_CRYSTAL:
    case TileType.CAVE_CRYSTAL:
      return 'ice';
    case TileType.SWAMP_MUD:
    case TileType.TOXIC_HERB:
    case TileType.REEDS:
      return 'swamp';
    case TileType.WOOD_FLOOR:
    case TileType.DUNGEON_BRIDGE:
      return 'wood_floor';
    case TileType.WOOD_WALL:
      return 'wood_wall';
    case TileType.STONE_WALL:
      return 'stone_wall';
    case TileType.MOUNTAIN_ROCK:
    case TileType.MOUNTAIN_PEAK:
    case TileType.MOSS_STONE:
    case TileType.ORE_STONE:
    case TileType.ORE_COPPER:
    case TileType.ORE_IRON:
    case TileType.ORE_GOLD:
      return 'mountain_rock';
    case TileType.CAVE_WALL:
      return 'cave_wall';
    case TileType.CAVE_FLOOR:
      return 'cave_floor';
    case TileType.DUNGEON_BEDROCK:
      return 'bedrock';
    case TileType.WATER:
      return 'water';
    case TileType.DEEP_WATER:
      return 'deep_water';
    default:
      return 'grass';
  }
}

export const SECTOR_SIZE = 16;
export const ELEVATION_STEP_Y = 0.52;

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _depthTintColor = new THREE.Color(0x0c1426);
const _biomeTintColor = new THREE.Color();
const _occRel = new THREE.Vector3();
const _hsl = { h: 0, s: 0, l: 0 };
const _frustum = new THREE.Frustum();
const _projScreenMatrix = new THREE.Matrix4();

interface OccluderEntry {
  x: number;
  y: number;
  z: number;
  mats: THREE.Material[];
  isOccluded: boolean;
}

interface SectorEntry {
  key: string;
  sx: number;
  sy: number;
  z: number;
  visualVersion: number;
  modelVersion: number;
  depletedSig: number;
  group: THREE.Group;
  bounds: THREE.Box3;
  isInActiveRadius: boolean;
  lastUsedFrame: number;
  animFlames: Array<{ obj: THREE.Object3D; phase: number; baseY: number }>;
  animSways: Array<{ obj: THREE.Object3D; phase: number }>;
  occluders: OccluderEntry[];
}

interface DoorAnimEntry {
  tileKey: string;
  tileX: number;
  tileY: number;
  leaf: THREE.Object3D;
}

const STRUCTURE_TO_SLOT: Record<StructureType, Model3DSlotId> = {
  wall: 'struct_wall',
  wall_stone: 'struct_wall_stone',
  floor: 'struct_floor',
  floor_stone: 'struct_floor_stone',
  fence: 'struct_fence',
  door_wood: 'struct_door_wood',
  chest_wood: 'struct_chest_wood',
  campfire: 'struct_campfire',
  torch: 'struct_torch',
  farm_plot: 'struct_farm_plot',
  /* PATCH 5.0 ETAPA A.4: Automação desativada
  mining_rod: 'struct_mining_rod',
  robotic_arm: 'struct_robotic_arm',
  power_plant: 'struct_power_plant',
  */
};

function tileHash01(x: number, y: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return h - Math.floor(h);
}

export function getSurfaceY(
  world: WorldManager,
  wx: number,
  wy: number,
  z: number,
  buildingFloor: number = 0
): number {
  if (world.activeDungeonFloor > 0 && world.activeWellId) {
    return 0;
  }
  if (buildingFloor > 0) {
    return buildingFloor * 1.9;
  }
  if (z < 0) {
    return z * 0.45;
  }
  const elev = world.getTileElevation(Math.round(wx), Math.round(wy));
  return Math.max(z, elev) * ELEVATION_STEP_Y;
}

export class Terrain25DBuilder {
  public readonly root: THREE.Group = new THREE.Group();
  private readonly sectors: Map<string, SectorEntry> = new Map();
  private readonly dynamicGroup: THREE.Group = new THREE.Group();
  private readonly abyssGroup: THREE.Group = new THREE.Group();
  private readonly modelLoader: ModelLoader3D;

  // Animações procedurais (portas, chamas, vento) + Oclusão Dinâmica (Etapa 6)
  private readonly doorEntries: DoorAnimEntry[] = [];
  private readonly doorAnglesByKey: Map<string, number> = new Map();
  private readonly dynamicFlames: Array<{ obj: THREE.Object3D; phase: number; baseY: number }> = [];
  private readonly dynamicOccluders: OccluderEntry[] = [];
  private readonly windUniforms = {
    uTime: { value: 0 },
    uWind: { value: 1.0 },
  };
  private readonly occlusionUniforms = {
    uPlayerPos: { value: new THREE.Vector3(50.5, 0, 52.5) },
    uCamDir: { value: new THREE.Vector3(0.14, 0.89, 0.43).normalize() },
  };

  // Geometrias compartilhadas (disposed on destroy)
  private readonly groundBoxGeo: THREE.BoxGeometry;
  private readonly lateralBlockGeo: THREE.BoxGeometry;
  private readonly waterGeo: THREE.BoxGeometry;
  private readonly lateralWaterGeo: THREE.BoxGeometry;
  private readonly waterfallGeo: THREE.PlaneGeometry;
  private readonly wallGeo: THREE.BoxGeometry;
  private readonly trunkGeo: THREE.CylinderGeometry;
  private readonly canopyLowerGeo: THREE.ConeGeometry;
  private readonly canopyUpperGeo: THREE.ConeGeometry;
  private readonly propGeo: THREE.DodecahedronGeometry;
  private readonly floraBaseGeo: THREE.BufferGeometry;
  private readonly waterCrossGeo: THREE.BufferGeometry;
  private readonly cropSproutGeo: THREE.BufferGeometry;
  private readonly cropMatureGeo: THREE.BufferGeometry;
  private readonly rimUnitGeo: THREE.BoxGeometry;
  // Patch 5.5: Geometrias temáticas de bioma (vigas/raízes no início; basalto/cristais no fundo)
  private readonly biomeBeamGeo: THREE.BoxGeometry;
  private readonly biomeRootGeo: THREE.CylinderGeometry;
  private readonly biomeBasaltGeo: THREE.CylinderGeometry;
  private readonly biomeCrystalGeo: THREE.OctahedronGeometry;

  // Texturas & Materiais compartilhados
  private readonly floraAtlasTex: THREE.CanvasTexture;
  private readonly animatedWaterTex: THREE.CanvasTexture;
  private readonly tibiaTerrainTextures: Record<TibiaTerrainAssetKey, THREE.Texture>;
  private readonly tibiaTerrainMaterials: Record<TibiaTerrainAssetKey, THREE.MeshStandardMaterial>;
  private readonly tibiaWallMaterials: Record<TibiaTerrainAssetKey, THREE.MeshStandardMaterial>;
  private readonly groundMat: THREE.MeshStandardMaterial;
  private readonly waterMat: THREE.MeshStandardMaterial;
  private readonly dungeonWaterMat: THREE.ShaderMaterial;
  private readonly waterfallMat: THREE.ShaderMaterial;
  private readonly waterShaderUniforms = {
    uTime: { value: 0 },
  };
  private readonly wallMat: THREE.MeshStandardMaterial;
  private readonly trunkMat: THREE.MeshStandardMaterial;
  private readonly canopyMat: THREE.MeshStandardMaterial;
  private readonly propMat: THREE.MeshStandardMaterial;
  private readonly floraMat: THREE.MeshStandardMaterial;
  private readonly waterCrossMat: THREE.MeshStandardMaterial;
  private readonly rimMat: THREE.MeshBasicMaterial;
  private readonly biomeWoodMat: THREE.MeshStandardMaterial;
  private readonly biomeBasaltMat: THREE.MeshStandardMaterial;
  private readonly biomeCrystalMat: THREE.MeshStandardMaterial;

  private lastStructureVersion = -1;
  private lastCropSig = -1;
  private lastDynamicZ = 999;
  private lastDynamicFloor = -1;
  private lastDynamicModelVersion = -1;
  private lastFloorSig = '';
  private lastAbyssSig = '';
  private lastSpriteVersion = -1;
  private pendingSpriteSync = false;
  private frameCounter = 0;

  constructor(textures: ProceduralTexturePack25D, modelLoader: ModelLoader3D) {
    this.modelLoader = modelLoader;

    // Coluna profunda (-2.2 abaixo da superfície) evita frestas entre degraus de montanha
    this.groundBoxGeo = new THREE.BoxGeometry(1, 2.2, 1);
    this.groundBoxGeo.translate(0, -1.1, 0);

    // Bloco unitário 1x1x1 para o corte vertical lateral de O Poço (topo em y=0, base em y=-1)
    this.lateralBlockGeo = new THREE.BoxGeometry(1, 1, 1);
    this.lateralBlockGeo.translate(0, -0.5, 0);

    this.waterGeo = new THREE.BoxGeometry(1, 0.24, 1, 4, 1, 4);
    this.waterGeo.translate(0, -0.12, 0);

    // Patch 5.2 (B.4): Volume de água subdividido para lagos subterrâneos com onda na crista + transparência
    this.lateralWaterGeo = new THREE.BoxGeometry(1, 1, 0.92, 8, 4, 1);
    this.lateralWaterGeo.translate(0, -0.5, 0);

    // Patch 5.2 (B.4): Cortina vertical de cachoeira com subdivisão para ondulação de queda d'água
    this.waterfallGeo = new THREE.PlaneGeometry(0.86, 1.02, 5, 8);
    this.waterfallGeo.translate(0, -0.5, 0.06);

    this.wallGeo = new THREE.BoxGeometry(0.98, 1.55, 0.98);
    this.wallGeo.translate(0, 0.775, 0);

    this.trunkGeo = new THREE.CylinderGeometry(0.11, 0.16, 0.85, 6);
    this.trunkGeo.translate(0, 0.425, 0);

    this.canopyLowerGeo = new THREE.ConeGeometry(0.5, 0.85, 7);
    this.canopyLowerGeo.translate(0, 0.425, 0);

    this.canopyUpperGeo = new THREE.ConeGeometry(0.35, 0.72, 7);
    this.canopyUpperGeo.translate(0, 0.36, 0);

    this.propGeo = new THREE.DodecahedronGeometry(0.32, 0);
    this.propGeo.translate(0, 0.24, 0);

    this.floraBaseGeo = buildCrossPlaneGeometry(0.92, 0.88);
    this.waterCrossGeo = buildCrossPlaneGeometry(0.84, 0.36);
    this.cropSproutGeo = this.makeSingleCellCrossPlaneGeo(FloraAtlasCell.CROP_SPROUT, 0.72, 0.65);
    this.cropMatureGeo = this.makeSingleCellCrossPlaneGeo(FloraAtlasCell.CROP_MATURE, 0.85, 0.85);

    this.biomeBeamGeo = new THREE.BoxGeometry(1.06, 0.2, 1.08);
    this.biomeRootGeo = new THREE.CylinderGeometry(0.055, 0.015, 0.92, 5);
    this.biomeRootGeo.translate(0, -0.46, 0);
    this.biomeBasaltGeo = new THREE.CylinderGeometry(0.42, 0.48, 1.04, 6);
    this.biomeBasaltGeo.translate(0, -0.5, 0);
    this.biomeCrystalGeo = new THREE.OctahedronGeometry(0.24, 0);
    this.biomeCrystalGeo.scale(0.62, 1.9, 0.62);
    this.biomeCrystalGeo.translate(0, 0.28, 0);

    this.floraAtlasTex = createCrossPlaneAtlasTexture();
    this.animatedWaterTex = createAnimatedWaterAtlasTexture();

    // Fase 3: Texturas 32x32 Pixel Art do Tibia para terrenos 3D (O Poço + Overworld) com THREE.NearestFilter
    const tibiaTexLoader = new THREE.TextureLoader();
    const loadedTextures = {} as Record<TibiaTerrainAssetKey, THREE.Texture>;
    const loadedGroundMats = {} as Record<TibiaTerrainAssetKey, THREE.MeshStandardMaterial>;
    const loadedWallMats = {} as Record<TibiaTerrainAssetKey, THREE.MeshStandardMaterial>;
    for (const key of Object.keys(TIBIA_TERRAIN_ASSETS) as TibiaTerrainAssetKey[]) {
      const tex = tibiaTexLoader.load(TIBIA_TERRAIN_ASSETS[key]);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      loadedTextures[key] = tex;

      loadedGroundMats[key] = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        roughness: 0.92,
        metalness: 0.02,
        envMapIntensity: 0.16,
      });

      const wMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        roughness: 0.86,
        metalness: 0.06,
        envMapIntensity: 0.22,
      });
      this.applyOcclusionShader(wMat, false, 'wall_occlusion_v1');
      loadedWallMats[key] = wMat;
    }
    this.tibiaTerrainTextures = loadedTextures;
    this.tibiaTerrainMaterials = loadedGroundMats;
    this.tibiaWallMaterials = loadedWallMats;

    this.groundMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.tibiaTerrainTextures.grass,
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.18,
    });

    this.waterMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.tibiaTerrainTextures.water,
      roughness: 0.18,
      metalness: 0.12,
      transparent: true,
      opacity: 0.88,
      envMapIntensity: 0.42,
    });
    this.waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.uWaterTime = this.waterShaderUniforms.uTime;
      shader.vertexShader =
        `uniform float uWaterTime;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          vec4 wPosWater = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            wPosWater = instanceMatrix * wPosWater;
          #endif
          float topMask = smoothstep(-0.08, 0.0, position.y);
          float ripple = sin(wPosWater.x * 2.8 + uWaterTime * 2.6) * 0.032 + cos(wPosWater.z * 2.4 - uWaterTime * 2.1) * 0.025;
          transformed.y += ripple * topMask;
          `
        );
    };
    this.waterMat.customProgramCacheKey = () => 'overworld_water_wave_v1';

    // Patch 5.2 (B.4): Shader GLSL de lagos subterrâneos (ondas animadas na superfície, cáusticas, transparência e espuma)
    this.dungeonWaterMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: this.waterShaderUniforms.uTime,
      },
      vertexShader: /* glsl */ `
        attribute vec2 aWaterMeta; // x = isTopSurface (0..1), y = depthFactor (0 = raso, 1 = profundo)
        varying vec2 vLocalUv;
        varying vec3 vWorldPos;
        varying vec2 vMeta;
        uniform float uTime;

        void main() {
          vLocalUv = uv;
          vMeta = aWaterMeta;

          vec3 pos = position;
          vec4 instWorld = instanceMatrix * vec4(pos, 1.0);

          // Ondulação fluida apenas na crista superior dos blocos de superfície do lago
          float isTop = step(0.5, aWaterMeta.x);
          float topVertex = smoothstep(-0.18, 0.0, pos.y);
          float wave1 = sin(instWorld.x * 3.2 + uTime * 3.1) * 0.075;
          float wave2 = cos(instWorld.x * 5.7 - uTime * 2.3 + instWorld.z * 2.0) * 0.035;
          pos.y += (wave1 + wave2) * isTop * topVertex;
          // Ligeiro recuo abaixo do topo do tile para criar menisco natural
          pos.y -= 0.07 * isTop * topVertex;

          vec4 worldPos = modelMatrix * instanceMatrix * vec4(pos, 1.0);
          vWorldPos = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vLocalUv;
        varying vec3 vWorldPos;
        varying vec2 vMeta;
        uniform float uTime;

        void main() {
          float isTop = step(0.5, vMeta.x);
          float depth = clamp(vMeta.y, 0.0, 1.0);

          vec3 shallowCol = vec3(0.16, 0.72, 0.96);
          vec3 deepCol = vec3(0.05, 0.24, 0.56);
          vec3 baseCol = mix(shallowCol, deepCol, depth * 0.78 + (1.0 - vLocalUv.y) * 0.22);

          // Cáusticas subaquáticas suaves em movimento
          float c1 = sin(vWorldPos.x * 5.2 + vWorldPos.y * 2.4 + uTime * 2.4);
          float c2 = cos(vWorldPos.x * 3.7 - vWorldPos.y * 4.1 - uTime * 1.9);
          float caustic = smoothstep(0.35, 0.95, (c1 * c2) * 0.5 + 0.5);
          baseCol += vec3(0.22, 0.55, 0.68) * caustic * mix(0.28, 0.12, depth);

          // Linha brilhante de espuma e refração na crista da onda
          float foamBand = isTop * smoothstep(0.76, 0.98, vLocalUv.y);
          float foamSparkle = 0.72 + 0.28 * sin(vWorldPos.x * 9.0 + uTime * 4.5);
          baseCol = mix(baseCol, vec3(0.84, 0.97, 1.0), foamBand * 0.78 * foamSparkle);

          float alpha = mix(0.58, 0.76, depth);
          alpha = max(alpha, foamBand * 0.92);
          gl_FragColor = vec4(baseCol, alpha);
        }
      `,
    });

    // Patch 5.2 (B.4): Shader GLSL de queda d'água / cachoeira vertical com espuma e névoa na base
    this.waterfallMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: this.waterShaderUniforms.uTime,
      },
      vertexShader: /* glsl */ `
        attribute float aCascadeBottom;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying float vBottom;
        uniform float uTime;

        void main() {
          vUv = uv;
          vBottom = aCascadeBottom;
          vec3 pos = position;
          vec4 instWorld = instanceMatrix * vec4(pos, 1.0);
          float sway = sin(instWorld.y * 4.0 + uTime * 6.5 + instWorld.x * 2.0) * 0.045;
          pos.z += sway;
          vec4 worldPos = modelMatrix * instanceMatrix * vec4(pos, 1.0);
          vWorldPos = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying float vBottom;
        uniform float uTime;

        void main() {
          // Bordas suaves laterais do fluxo da cachoeira
          float edgeMask = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);

          // Filetes verticais escorrendo para baixo
          float flowY = vWorldPos.y * 3.8 + uTime * 7.2;
          float streak1 = sin(vUv.x * 24.0 + sin(flowY) * 1.6) * 0.5 + 0.5;
          float streak2 = sin(vUv.x * 42.0 - flowY * 1.45) * 0.5 + 0.5;
          float foamLines = smoothstep(0.42, 0.92, streak1 * 0.65 + streak2 * 0.55);

          // Respingo / névoa intensa na base da queda d'água
          float splash = vBottom * smoothstep(0.45, 0.0, vUv.y) * (0.75 + 0.25 * sin(uTime * 11.0 + vWorldPos.x * 8.0));

          vec3 coreCol = vec3(0.24, 0.76, 0.98);
          vec3 foamCol = vec3(0.88, 0.98, 1.0);
          vec3 finalCol = mix(coreCol, foamCol, clamp(foamLines * 0.65 + splash * 0.9, 0.0, 1.0));

          float alpha = edgeMask * (0.46 + foamLines * 0.32 + splash * 0.42);
          if (alpha < 0.05) discard;
          gl_FragColor = vec4(finalCol, clamp(alpha, 0.0, 0.92));
        }
      `,
    });

    this.wallMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.tibiaTerrainTextures.stone_wall,
      roughness: 0.86,
      metalness: 0.06,
      envMapIntensity: 0.24,
    });
    this.applyOcclusionShader(this.wallMat, false, 'wall_occlusion_v1');

    this.trunkMat = new THREE.MeshStandardMaterial({
      color: 0x6b4423,
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.22,
    });
    this.applyOcclusionShader(this.trunkMat, false, 'trunk_occlusion_v1');

    this.canopyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.foliageCanopy,
      roughness: 0.84,
      metalness: 0.02,
      envMapIntensity: 0.3,
    });
    // Balanço eólico procedural + Oclusão Dinâmica Bayer 4x4 para copas instanciadas
    this.applyOcclusionShader(this.canopyMat, true, 'canopy_wind_occlusion_v1');

    this.propMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.76,
      metalness: 0.12,
      envMapIntensity: 0.3,
    });

    this.floraMat = createFloraCrossPlaneMaterial(this.floraAtlasTex, this.windUniforms);
    this.waterCrossMat = createWaterCrossPlaneMaterial(this.floraAtlasTex, this.windUniforms);

    this.rimUnitGeo = new THREE.BoxGeometry(1, 0.08, 0.1);
    this.rimMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

    this.biomeWoodMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.tibiaTerrainTextures.wood_wall,
      roughness: 0.88,
      metalness: 0.04,
      envMapIntensity: 0.2,
    });
    this.biomeBasaltMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.tibiaTerrainTextures.bedrock,
      roughness: 0.72,
      metalness: 0.2,
      flatShading: true,
      envMapIntensity: 0.32,
    });
    this.biomeCrystalMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.42,
      roughness: 0.16,
      metalness: 0.35,
      flatShading: true,
      envMapIntensity: 0.75,
    });

    this.root.add(this.abyssGroup);
    this.root.add(this.dynamicGroup);
  }

  private applyOcclusionShader(
    mat: THREE.MeshStandardMaterial,
    includeWindSway: boolean,
    cacheKey: string
  ) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uPlayerPos = this.occlusionUniforms.uPlayerPos;
      shader.uniforms.uCamDir = this.occlusionUniforms.uCamDir;
      if (includeWindSway) {
        shader.uniforms.uTime = this.windUniforms.uTime;
        shader.uniforms.uWind = this.windUniforms.uWind;
      }

      let vtx =
        `uniform vec3 uPlayerPos;\nuniform vec3 uCamDir;\nvarying float vOcclude;\n` +
        (includeWindSway ? `uniform float uTime;\nuniform float uWind;\n` : '') +
        shader.vertexShader;

      if (includeWindSway) {
        vtx = vtx.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float swayHeight = max(0.0, position.y - 0.08);
          float worldPhase = 0.0;
          #ifdef USE_INSTANCING
            worldPhase = instanceMatrix[3][0] * 0.7 + instanceMatrix[3][2] * 0.5;
          #endif
          transformed.x += sin(uTime * 1.9 + worldPhase) * 0.045 * swayHeight * uWind;
          transformed.z += cos(uTime * 1.5 + worldPhase * 1.3) * 0.03 * swayHeight * uWind;
          `
        );
      }

      vtx = vtx.replace(
        '#include <project_vertex>',
        `
        #include <project_vertex>
        vec4 occLocalPos = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          occLocalPos = instanceMatrix * occLocalPos;
        #endif
        vec4 occWorldPos = modelMatrix * occLocalPos;
        vec3 occRel = occWorldPos.xyz - uPlayerPos;
        float occT = dot(occRel, uCamDir);
        float occPerp = length(occRel - uCamDir * occT);
        vOcclude = smoothstep(0.25, 0.95, occT) * (1.0 - smoothstep(10.0, 14.0, occT)) * smoothstep(1.55, 0.42, occPerp) * 0.78;
        `
      );
      shader.vertexShader = vtx;

      shader.fragmentShader =
        `varying float vOcclude;\n` +
        shader.fragmentShader.replace(
          '#include <alphatest_fragment>',
          `
          #include <alphatest_fragment>
          if (vOcclude > 0.02) {
            int bx = int(mod(gl_FragCoord.x, 4.0));
            int by = int(mod(gl_FragCoord.y, 4.0));
            int bidx = by * 4 + bx;
            float threshold = 0.0;
            if (bidx == 0) threshold = 0.0625;
            else if (bidx == 1) threshold = 0.5625;
            else if (bidx == 2) threshold = 0.1875;
            else if (bidx == 3) threshold = 0.6875;
            else if (bidx == 4) threshold = 0.8125;
            else if (bidx == 5) threshold = 0.3125;
            else if (bidx == 6) threshold = 0.9375;
            else if (bidx == 7) threshold = 0.4375;
            else if (bidx == 8) threshold = 0.25;
            else if (bidx == 9) threshold = 0.75;
            else if (bidx == 10) threshold = 0.125;
            else if (bidx == 11) threshold = 0.625;
            else if (bidx == 12) threshold = 1.0;
            else if (bidx == 13) threshold = 0.5;
            else if (bidx == 14) threshold = 0.875;
            else threshold = 0.375;
            if (vOcclude >= threshold) discard;
          }
          `
        );
    };
    mat.customProgramCacheKey = () => cacheKey;
  }

  private prepareOccluder(group: THREE.Group, x: number, y: number, z: number): OccluderEntry {
    const mats: THREE.Material[] = [];
    group.userData.ownsClonedMats = true;
    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      if (Array.isArray(mesh.material)) {
        const cloned = mesh.material.map((m) => m.clone());
        mesh.material = cloned;
        mats.push(...cloned);
      } else {
        const cloned = mesh.material.clone();
        mesh.material = cloned;
        mats.push(cloned);
      }
    });
    return { x, y, z, mats, isOccluded: false };
  }

  private updateOccluderEntry(entry: OccluderEntry, px: number, py: number, pz: number, camDir: THREE.Vector3) {
    _occRel.set(entry.x - px, entry.y + 0.8 - py, entry.z - pz);
    const t = _occRel.dot(camDir);
    const perpSq =
      (_occRel.x - camDir.x * t) ** 2 +
      (_occRel.y - camDir.y * t) ** 2 +
      (_occRel.z - camDir.z * t) ** 2;
    const shouldOcclude = t > 0.18 && t < 11.5 && perpSq < 1.48 * 1.48;
    if (shouldOcclude === entry.isOccluded) return;
    entry.isOccluded = shouldOcclude;
    for (let i = 0; i < entry.mats.length; i++) {
      const m = entry.mats[i];
      if (shouldOcclude) {
        m.transparent = true;
        m.opacity = 0.32;
        m.depthWrite = false;
      } else {
        m.opacity = 1.0;
        m.transparent = false;
        m.depthWrite = true;
      }
    }
  }

  public updateOcclusion(playerPos: THREE.Vector3, camDir: THREE.Vector3) {
    this.occlusionUniforms.uPlayerPos.value.copy(playerPos);
    this.occlusionUniforms.uCamDir.value.copy(camDir);

    const px = playerPos.x;
    const py = playerPos.y;
    const pz = playerPos.z;

    for (const sector of this.sectors.values()) {
      if (!sector.group.visible) continue;
      for (let i = 0; i < sector.occluders.length; i++) {
        this.updateOccluderEntry(sector.occluders[i], px, py, pz, camDir);
      }
    }
    for (let i = 0; i < this.dynamicOccluders.length; i++) {
      this.updateOccluderEntry(this.dynamicOccluders[i], px, py, pz, camDir);
    }
  }

  private makeSingleCellCrossPlaneGeo(cell: FloraAtlasCell, w: number, h: number): THREE.BufferGeometry {
    const geo = buildCrossPlaneGeometry(w, h);
    const [u0, v0, su, sv] = getAtlasUvRect(cell);
    const arr = new Float32Array(8 * 4);
    for (let i = 0; i < 8; i++) {
      arr[i * 4] = u0;
      arr[i * 4 + 1] = v0;
      arr[i * 4 + 2] = su;
      arr[i * 4 + 3] = sv;
    }
    geo.setAttribute('aAtlasUv', new THREE.BufferAttribute(arr, 4));
    return geo;
  }

  public update(
    world: WorldManager,
    harvesting: HarvestingManager,
    building: BuildingManager,
    farming: FarmingManager,
    centerTileX: number,
    centerTileY: number,
    playerZ: number,
    buildingFloor: number,
    sectorRadius: number,
    activeBuildingId: string | null = null
  ) {
    this.frameCounter++;
    const m3d = Model3DManager.getInstance();
    if (m3d.spriteVersion !== this.lastSpriteVersion || this.pendingSpriteSync) {
      this.pendingSpriteSync = !syncCrossPlaneOverrides(this.floraAtlasTex, this.animatedWaterTex);
      this.lastSpriteVersion = m3d.spriteVersion;
    }
    const csx = Math.floor(centerTileX / SECTOR_SIZE);
    const csy = Math.floor(centerTileY / SECTOR_SIZE);
    const depletedSig = harvesting.depletedNodes.size;
    const modelVersion = Model3DManager.getInstance().version;
    const bIdSig = buildingFloor > 0 ? activeBuildingId || '' : '';
    const wellSig =
      world.activeDungeonFloor > 0 && world.activeWellId
        ? `${world.activeWellId}:${world.activeDungeonFloor}`
        : '';
    const activeKeys = new Set<string>();

    if (wellSig !== this.lastAbyssSig) {
      // Libera imediatamente setores GPU da dimensão/câmera anterior (Isométrica <-> Side-Scroll / troca de andar)
      // para evitar vazamento de geometrias/materiais em VRAM durante transições.
      const suffix = `,${wellSig}`;
      for (const [k, entry] of Array.from(this.sectors.entries())) {
        if (!k.endsWith(suffix)) {
          this.disposeSector(entry);
          this.sectors.delete(k);
        }
      }
      this.rebuildAbyssLayer(world);
      this.lastAbyssSig = wellSig;
    }

    for (let dy = -sectorRadius; dy <= sectorRadius; dy++) {
      for (let dx = -sectorRadius; dx <= sectorRadius; dx++) {
        const sx = csx + dx;
        const sy = csy + dy;
        const key = `${sx},${sy},${playerZ},${buildingFloor},${bIdSig},${wellSig}`;
        activeKeys.add(key);

        const existing = this.sectors.get(key);
        if (
          existing &&
          existing.visualVersion === world.visualVersion &&
          existing.modelVersion === modelVersion &&
          existing.depletedSig === depletedSig
        ) {
          existing.lastUsedFrame = this.frameCounter;
          existing.isInActiveRadius = true;
          existing.group.visible = true;
          continue;
        }

        if (existing) {
          this.disposeSector(existing);
          this.sectors.delete(key);
        }

        const built = this.buildSector(
          sx,
          sy,
          playerZ,
          buildingFloor,
          activeBuildingId,
          wellSig,
          world,
          harvesting,
          depletedSig,
          modelVersion
        );
        this.sectors.set(key, built);
        this.root.add(built.group);
      }
    }

    for (const [k, entry] of this.sectors.entries()) {
      if (!activeKeys.has(k)) {
        entry.isInActiveRadius = false;
        entry.group.visible = false;
      }
    }

    if (this.sectors.size > 49) {
      const stale = Array.from(this.sectors.values())
        .filter((s) => !activeKeys.has(s.key))
        .sort((a, b) => a.lastUsedFrame - b.lastUsedFrame);
      while (this.sectors.size > 49 && stale.length > 0) {
        const victim = stale.shift()!;
        this.disposeSector(victim);
        this.sectors.delete(victim.key);
      }
    }

    const cropSig = Array.from(farming.crops.values()).reduce(
      (acc, c) => acc + c.stage * 13 + Math.floor(c.growthProgress * 10),
      farming.crops.size * 101
    );
    const activeFlData =
      buildingFloor > 0
        ? world.settlementManager.getBuildingFloorData(
            centerTileX,
            centerTileY,
            playerZ,
            buildingFloor,
            activeBuildingId
          )
        : null;
    const floorSig = activeFlData
      ? `${activeFlData.building.id}:${buildingFloor}:${activeFlData.floor.chestLocal?.opened ? 1 : 0}`
      : wellSig;

    if (
      building.visualVersion !== this.lastStructureVersion ||
      cropSig !== this.lastCropSig ||
      playerZ !== this.lastDynamicZ ||
      buildingFloor !== this.lastDynamicFloor ||
      modelVersion !== this.lastDynamicModelVersion ||
      floorSig !== this.lastFloorSig
    ) {
      this.rebuildDynamicStructures(
        world,
        building,
        farming,
        centerTileX,
        centerTileY,
        playerZ,
        buildingFloor,
        activeBuildingId
      );
      this.lastStructureVersion = building.visualVersion;
      this.lastCropSig = cropSig;
      this.lastDynamicZ = playerZ;
      this.lastDynamicFloor = buildingFloor;
      this.lastDynamicModelVersion = modelVersion;
      this.lastFloorSig = floorSig;
    }
  }

  /**
   * Animações procedurais por frame: rotação suave de dobradiças em portas,
   * tremor de chamas (fogueira/tocha/poste) e balanço eólico de árvores custom.
   */
  public animate(gameTime: number, dt: number, building: BuildingManager, weather?: WeatherSnapshot) {
    const wid = weather?.type;
    const windStrength = wid === 'storm' || wid === 'blizzard' ? 2.15 : wid === 'rain' ? 1.45 : 1.0;

    this.windUniforms.uTime.value = gameTime;
    this.windUniforms.uWind.value = windStrength;
    this.waterShaderUniforms.uTime.value = gameTime;

    // Animação 4 FPS estilo Aseprite na superfície da água
    this.animatedWaterTex.offset.x = (Math.floor(gameTime * 4) % 4) * 0.25;

    // 1. Portas de madeira (damped hinge angle)
    for (let i = 0; i < this.doorEntries.length; i++) {
      const d = this.doorEntries[i];
      const struct = building.getStructureAt(d.tileX, d.tileY);
      const targetAngle = struct && struct.isOpen ? Math.PI * 0.48 : 0;
      const prevAngle = this.doorAnglesByKey.get(d.tileKey) ?? targetAngle;
      const nextAngle = THREE.MathUtils.damp(prevAngle, targetAngle, 12, dt);
      this.doorAnglesByKey.set(d.tileKey, nextAngle);
      d.leaf.rotation.y = nextAngle;
    }

    // 2. Chamas dinâmicas (estruturas construídas)
    for (let i = 0; i < this.dynamicFlames.length; i++) {
      const f = this.dynamicFlames[i];
      const flicker = Math.sin(gameTime * 11.5 + f.phase) * 0.14 + Math.cos(gameTime * 19.3 + f.phase) * 0.08;
      f.obj.scale.set(1 + flicker * 0.35, 1 + flicker * 0.85, 1 + flicker * 0.35);
      f.obj.position.y = f.baseY + flicker * 0.03;
    }

    // 3. Chamas e árvores custom em setores visíveis
    for (const sector of this.sectors.values()) {
      if (!sector.group.visible) continue;
      for (let i = 0; i < sector.animFlames.length; i++) {
        const f = sector.animFlames[i];
        const flicker = Math.sin(gameTime * 9.5 + f.phase) * 0.1;
        f.obj.scale.set(1 + flicker * 0.25, 1 + flicker * 0.45, 1 + flicker * 0.25);
        f.obj.position.y = f.baseY + flicker * 0.015;
      }
      for (let i = 0; i < sector.animSways.length; i++) {
        const s = sector.animSways[i];
        s.obj.rotation.z = Math.sin(gameTime * 1.7 + s.phase) * 0.032 * windStrength;
        s.obj.rotation.x = Math.cos(gameTime * 1.3 + s.phase) * 0.02 * windStrength;
      }
    }
  }

    // Etapa A.7: Frustum culling agressivo sobre setores 16x16 (zero alocações por frame)
  public applyFrustumCulling(camera: THREE.Camera): void {
    camera.updateMatrixWorld();
    _projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projScreenMatrix);
    for (const sector of this.sectors.values()) {
      if (!sector.isInActiveRadius) {
        sector.group.visible = false;
        continue;
      }
      sector.group.visible = _frustum.intersectsBox(sector.bounds);
    }
  }

  private rebuildAbyssLayer(world: WorldManager) {
    while (this.abyssGroup.children.length > 0) {
      const child = this.abyssGroup.children[0] as THREE.Mesh;
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
      this.abyssGroup.remove(child);
    }

    if (world.activeDungeonFloor <= 0 || !world.activeWellId) return;

    const biome = getDungeonBiomeForFloor(world.activeDungeonFloor);
    const bgGeo = new THREE.PlaneGeometry(260, 220);
    const bgMat = new THREE.MeshBasicMaterial({ color: biome.abyssFogHex });
    const bgPlane = new THREE.Mesh(bgGeo, bgMat);
    bgPlane.position.set(0, -40, -3.2);
    this.abyssGroup.add(bgPlane);

    // Colunas de profundidade rochosa ao fundo (Z = -2.0) para salas 4x8 em corte lateral
    const ribMat = new THREE.MeshStandardMaterial({
      color: biome.skyHex,
      roughness: 0.95,
      metalness: 0.05,
    });
    for (let i = -4; i <= 4; i++) {
      const ribGeo = new THREE.BoxGeometry(2.4, 96, 0.9);
      const rib = new THREE.Mesh(ribGeo, ribMat);
      rib.position.set(i * 9, -40, -2.0);
      this.abyssGroup.add(rib);
    }
  }

  private buildSector(
    sx: number,
    sy: number,
    playerZ: number,
    buildingFloor: number,
    activeBuildingId: string | null,
    wellSig: string,
    world: WorldManager,
    harvesting: HarvestingManager,
    depletedSig: number,
    modelVersion: number
  ): SectorEntry {
    const group = new THREE.Group();
    const startX = sx * SECTOR_SIZE;
    const startY = sy * SECTOR_SIZE;

    const animFlames: SectorEntry['animFlames'] = [];
    const animSways: SectorEntry['animSways'] = [];
    const occluders: OccluderEntry[] = [];

    const groundItems: Array<{
      x: number;
      y: number;
      z: number;
      syScale?: number;
      color: number;
      texKey: TibiaTerrainAssetKey;
    }> = [];
    const waterItems: Array<{ x: number; y: number; z: number; color: number }> = [];
    const lateralWaterItems: Array<{ x: number; y: number; z: number; isTop: number; depth: number }> = [];
    const waterfallItems: Array<{ x: number; y: number; z: number; isBottom: number }> = [];
    const waterCrossItems: Array<{ x: number; y: number; z: number; rot: number; scale: number }> = [];
    const wallItems: Array<{
      x: number;
      y: number;
      z: number;
      hScale: number;
      color: number;
      texKey: TibiaTerrainAssetKey;
    }> = [];
    const treeItems: Array<{ x: number; y: number; z: number; scale: number; tint: number; pine: boolean }> = [];
    const floraItems: Array<{ x: number; y: number; z: number; scale: number; rot: number; cell: FloraAtlasCell }> = [];
    const propItems: Array<{ x: number; y: number; z: number; scale: number; color: number }> = [];
    const biomeBeamItems: Array<{ x: number; y: number; z: number; rotZ: number; color: number }> = [];
    const biomeRootItems: Array<{ x: number; y: number; z: number; scaleY: number; rotZ: number; color: number }> = [];
    const biomeBasaltItems: Array<{ x: number; y: number; z: number; rotY: number; color: number }> = [];
    const biomeCrystalItems: Array<{ x: number; y: number; z: number; rotZ: number; scale: number; color: number }> = [];

    const hasCustomOak = this.modelLoader.hasCustomModel('tree_oak');
    const hasCustomPine = this.modelLoader.hasCustomModel('tree_pine');
    const hasCustomFruit = this.modelLoader.hasCustomModel('fruit_tree');
    const hasCustomOre = this.modelLoader.hasCustomModel('ore_vein');
    const inLateralWell = wellSig.length > 0;
    const activeDungeonBiome = inLateralWell ? getDungeonBiomeForFloor(world.activeDungeonFloor) : null;

    for (let ly = 0; ly < SECTOR_SIZE; ly++) {
      for (let lx = 0; lx < SECTOR_SIZE; lx++) {
        const wx = startX + lx;
        const wy = startY + ly;
        const vis = world.getVisibleTileAt(wx, wy, playerZ);
        const jitter = (tileHash01(wx, wy) - 0.5) * 0.08;

        // Solo/térreo base (visível escurecido abaixo ao entrar em 2º/3º andar)
        const baseY =
          playerZ < 0
            ? playerZ * 0.45
            : vis.isLowerTerrain
            ? Math.max(0, vis.tileZ) * ELEVATION_STEP_Y
            : Math.min(playerZ + 2, Math.max(playerZ, vis.elevation)) * ELEVATION_STEP_Y;

        if (buildingFloor > 0) {
          const flData = world.settlementManager.getBuildingFloorData(
            wx,
            wy,
            playerZ,
            buildingFloor,
            activeBuildingId
          );
          if (!flData) {
            const gTile = vis.tile;
            _color.setHex(0xffffff).lerp(_depthTintColor, 0.72);
            groundItems.push({
              x: wx + 0.5,
              y: baseY,
              z: wy + 0.5,
              color: _color.getHex(),
              texKey: resolveTerrainTextureKey(gTile, false),
            });
            continue;
          }

          // Piso superior elevado do edifício (2º ou 3º andar) com rua escurecida embaixo
          _color.setHex(0xffffff).lerp(_depthTintColor, 0.74);
          groundItems.push({
            x: wx + 0.5,
            y: baseY,
            z: wy + 0.5,
            color: _color.getHex(),
            texKey: 'cobblestone',
          });

          const fTile = flData.floor.grid[flData.localY * flData.floor.width + flData.localX] as TileType;
          const upperY = buildingFloor * 1.9;
          const fSlot = `tile_${fTile}` as Model3DSlotId;
          const hasFTileModel = this.modelLoader.hasCustomModel(fSlot);

          const fShade = Math.max(0.88, Math.min(1.0, 0.96 + jitter * 0.4));
          _color.setRGB(fShade, fShade, fShade);
          groundItems.push({
            x: wx + 0.5,
            y: upperY,
            z: wy + 0.5,
            syScale: 0.14,
            color: _color.getHex(),
            texKey: resolveTerrainTextureKey(fTile, false),
          });

          if (fTile === TileType.STONE_WALL || fTile === TileType.WOOD_WALL) {
            if (hasFTileModel) {
              const model = this.modelLoader.instantiate(fSlot);
              model.position.set(wx + 0.5, upperY, wy + 0.5);
              occluders.push(this.prepareOccluder(model, wx + 0.5, upperY, wy + 0.5));
              group.add(model);
            } else {
              wallItems.push({
                x: wx + 0.5,
                y: upperY,
                z: wy + 0.5,
                hScale: 0.88,
                color: 0xf8fafc,
                texKey: resolveTerrainTextureKey(fTile, false),
              });
            }
          } else if (fTile === TileType.STAIRS_UP || fTile === TileType.STAIRS_DOWN) {
            const stModel = this.modelLoader.instantiate(fSlot);
            stModel.position.set(wx + 0.5, upperY, wy + 0.5);
            stModel.traverse((obj) => {
              if (obj.userData?.animRole === 'flame') {
                animFlames.push({ obj, phase: wx * 1.7 + wy * 2.3, baseY: obj.position.y });
              }
            });
            group.add(stModel);
          } else if (hasFTileModel) {
            const tModel = this.modelLoader.instantiate(fSlot);
            tModel.position.set(wx + 0.5, upperY, wy + 0.5);
            group.add(tModel);
          }
          continue;
        }

        const tile = vis.tile;
        const def = TILE_DEFINITIONS[tile];
        const surfaceY = inLateralWell ? 0 : baseY;
        const depleted = inLateralWell
          ? harvesting.depletedNodes.has(`well:${world.activeWellId}:${world.activeDungeonFloor}:${wx},${wy}`)
          : playerZ === 0 &&
            world.activeDungeonFloor === 0 &&
            !vis.isLowerTerrain &&
            harvesting.depletedNodes.has(`${wx},${wy}`);

        // A.2/A.4: Espaço vazio no abismo do Poço não gera bloco de chão
        if (tile === TileType.DUNGEON_VOID) {
          continue;
        }

        const tileSlot = `tile_${tile}` as Model3DSlotId;
        const hasTileModel = this.modelLoader.hasCustomModel(tileSlot);

        // Patch 5.0/5.1: Corte vertical lateral 2.5D dentro de O Poço (Pontes One-Way & Buracos de Descida)
        if (inLateralWell) {
          if (tile === TileType.DUNGEON_BRIDGE || tile === TileType.WOOD_FLOOR) {
            const brModel = this.modelLoader.instantiate(hasTileModel ? tileSlot : 'tile_60');
            if (brModel) {
              brModel.position.set(wx + 0.5, -wy, 0);
              group.add(brModel);
            }
            continue;
          }

          const isLateralProp =
            tile === TileType.AIR_POCKET ||
            tile === TileType.OXYGEN_MUSHROOM ||
            tile === TileType.ROPE ||
            tile === TileType.UPDRAFT ||
            tile === TileType.LOOTBOX ||
            tile === TileType.DUNGEON_TELEPORT ||
            tile === TileType.DUNGEON_STAIRS_DOWN ||
            tile === TileType.BRIDGE_ANCHOR ||
            tile === TileType.DUNGEON_ARENA_GATE ||
            tile === TileType.PIT_HOLE ||
            tile === TileType.TALL_GRASS ||
            tile === TileType.FLOWER_RED ||
            tile === TileType.FLOWER_BLUE ||
            tile === TileType.FERN ||
            tile === TileType.BUSH ||
            tile === TileType.WILD_MUSHROOM ||
            tile === TileType.TOXIC_HERB ||
            tile === TileType.MOONFLOWER ||
            tile === TileType.THORN_SNAPPER ||
            tile === TileType.CACTUS;

          if (!isLateralProp) {
            if (tile === TileType.WATER || tile === TileType.DEEP_WATER) {
              const aboveTile =
                world.activeWellId && world.activeDungeonFloor > 0
                  ? world.wellDungeon.getTile(world.activeWellId, world.activeDungeonFloor, wx, wy - 1)
                  : TileType.DUNGEON_VOID;
              const isTop = aboveTile !== TileType.WATER && aboveTile !== TileType.DEEP_WATER ? 1 : 0;
              const depth = tile === TileType.DEEP_WATER ? 1.0 : isTop ? 0.12 : 0.55;
              lateralWaterItems.push({
                x: wx + 0.5,
                y: -wy,
                z: 0,
                isTop,
                depth,
              });
              continue;
            }
            if (tile === TileType.WATERFALL) {
              const belowTile =
                world.activeWellId && world.activeDungeonFloor > 0
                  ? world.wellDungeon.getTile(world.activeWellId, world.activeDungeonFloor, wx, wy + 1)
                  : TileType.DUNGEON_VOID;
              const isBottom = belowTile !== TileType.WATERFALL ? 1 : 0;
              waterfallItems.push({
                x: wx + 0.5,
                y: -wy,
                z: 0,
                isBottom,
              });
              continue;
            }
            const isCrackingFire = !!(
              world.activeWellId &&
              world.activeDungeonFloor > 0 &&
              world.wellDungeon.isTileCracking(world.activeWellId, world.activeDungeonFloor, wx, wy)
            );
            let blockHex = def?.colorFallback || '#334155';
            let useBasaltGeo = false;
            let biomeCrystalHex = 0x22d3ee;
            let biomeWoodHex = 0x7c4d2b;
            let biomeRootHex = 0x4d3720;
            let spawnEarlyAccents = false;
            let spawnDeepAccents = false;

            if (isCrackingFire) {
              blockHex = '#ea580c';
            } else {
              switch (activeDungeonBiome?.id) {
                case 'poco_verde':
                  blockHex =
                    tile === TileType.CAVE_WALL || tile === TileType.MOUNTAIN_ROCK
                      ? '#354f3c'
                      : '#2d6a3e';
                  biomeWoodHex = 0x7c4d2b;
                  biomeRootHex = 0x4e6e2e;
                  spawnEarlyAccents = true;
                  break;
                case 'poco_deserto':
                  blockHex =
                    tile === TileType.CAVE_WALL || tile === TileType.MOUNTAIN_ROCK
                      ? '#8c6838'
                      : '#c9a65d';
                  biomeWoodHex = 0x9a6b35;
                  biomeRootHex = 0x7a5c32;
                  spawnEarlyAccents = true;
                  break;
                case 'poco_pantano':
                  blockHex =
                    tile === TileType.CAVE_WALL || tile === TileType.MOUNTAIN_ROCK
                      ? '#2f3e24'
                      : '#44572c';
                  biomeWoodHex = 0x5c4630;
                  biomeRootHex = 0x3f5e2a;
                  spawnEarlyAccents = true;
                  break;
                case 'poco_tundra':
                  blockHex =
                    tile === TileType.ICE_CRYSTAL
                      ? '#67c6e8'
                      : tile === TileType.CAVE_WALL
                      ? '#3b5169'
                      : '#9ab4cc';
                  biomeCrystalHex = 0x7dd3fc;
                  spawnDeepAccents = true;
                  break;
                case 'poco_cripta':
                  blockHex =
                    tile === TileType.CAVE_WALL ? '#263247' : '#425066';
                  biomeWoodHex = 0x4b3f39;
                  biomeRootHex = 0x3b3347;
                  spawnEarlyAccents = true;
                  break;
                case 'poco_vulcao':
                  blockHex =
                    tile === TileType.CAVE_WALL || tile === TileType.MOUNTAIN_ROCK
                      ? '#2b1b19'
                      : '#4f261d';
                  useBasaltGeo = true;
                  biomeCrystalHex = 0xfb923c;
                  spawnDeepAccents = true;
                  break;
                case 'poco_cristal':
                  blockHex =
                    tile === TileType.CAVE_WALL ? '#183354' : '#264f7a';
                  useBasaltGeo = tile === TileType.CAVE_WALL || tile === TileType.CAVE_CRYSTAL;
                  biomeCrystalHex = 0x22d3ee;
                  spawnDeepAccents = true;
                  break;
                case 'poco_ruinas':
                  blockHex =
                    tile === TileType.STONE_WALL || tile === TileType.CAVE_WALL
                      ? '#3e4259'
                      : '#686f85';
                  useBasaltGeo = tile === TileType.CAVE_WALL;
                  biomeCrystalHex = 0xa5b4fc;
                  spawnDeepAccents = true;
                  break;
                case 'poco_rubi':
                  blockHex =
                    tile === TileType.CAVE_WALL ? '#30101d' : '#57192d';
                  useBasaltGeo = true;
                  biomeCrystalHex = 0xfb7185;
                  spawnDeepAccents = true;
                  break;
                case 'poco_coracao':
                  blockHex =
                    tile === TileType.DUNGEON_BEDROCK ? '#191442' : '#2c235c';
                  useBasaltGeo = true;
                  biomeCrystalHex = 0xc084fc;
                  spawnDeepAccents = true;
                  break;
                default:
                  if (tile === TileType.DUNGEON_BEDROCK) blockHex = '#1e1b4b';
                  else if (tile === TileType.CAVE_WALL) blockHex = '#182235';
                  else if (tile === TileType.MOUNTAIN_ROCK || tile === TileType.STONE_WALL) blockHex = '#475569';
                  else if (tile === TileType.SNOW_GROUND || tile === TileType.SNOW_DRIFT) blockHex = '#9eb3c7';
                  else if (tile === TileType.ICE_CRYSTAL) blockHex = '#7eb7d4';
                  else if (tile === TileType.SAND || tile === TileType.SAND_DUNES) blockHex = '#c2a96a';
                  break;
              }
            }

            // Mantém a pixel art 32x32 do Tibia nítida com leve tingimento atmosférico do bioma do Poço
            _biomeTintColor.set(blockHex);
            const floorShift = (((world.activeDungeonFloor - 1) % 10) - 4.5) * 0.012;
            const wellShade = Math.max(0.82, Math.min(1.0, 0.94 + jitter * 0.6 + floorShift));
            _color.setRGB(wellShade, wellShade, wellShade).lerp(_biomeTintColor, 0.24);

            const hAccent = tileHash01(wx * 3.1, wy * 5.7);
            const aboveSolidCheck =
              world.activeWellId && world.activeDungeonFloor > 0
                ? world.wellDungeon.getTile(world.activeWellId, world.activeDungeonFloor, wx, wy - 1)
                : TileType.DUNGEON_VOID;
            const belowSolidCheck =
              world.activeWellId && world.activeDungeonFloor > 0
                ? world.wellDungeon.getTile(world.activeWellId, world.activeDungeonFloor, wx, wy + 1)
                : TileType.DUNGEON_VOID;

            if (useBasaltGeo && (hAccent > 0.48 || tile === TileType.DUNGEON_BEDROCK)) {
              biomeBasaltItems.push({
                x: wx + 0.5,
                y: -wy,
                z: 0,
                rotY: hAccent * Math.PI,
                color: _color.getHex(),
              });
            } else {
              groundItems.push({
                x: wx + 0.5,
                y: -wy,
                z: 0,
                color: _color.getHex(),
                texKey: resolveTerrainTextureKey(tile, true, activeDungeonBiome?.id),
              });
            }

            // Detalhes geométricos por bioma: vigas e raízes nos andares iniciais; cristais nos andares profundos
            if (spawnEarlyAccents) {
              if (belowSolidCheck === TileType.DUNGEON_VOID && hAccent > 0.56) {
                biomeRootItems.push({
                  x: wx + 0.35 + (hAccent - 0.56) * 0.7,
                  y: -wy - 0.96,
                  z: 0.28,
                  scaleY: 0.65 + (hAccent * 1.9 % 0.75),
                  rotZ: (hAccent - 0.75) * 0.35,
                  color: biomeRootHex,
                });
              }
              if (aboveSolidCheck === TileType.DUNGEON_VOID && hAccent < 0.24) {
                biomeBeamItems.push({
                  x: wx + 0.5,
                  y: -wy - 0.08,
                  z: 0.04,
                  rotZ: (hAccent - 0.12) * 0.08,
                  color: biomeWoodHex,
                });
              }
            } else if (spawnDeepAccents) {
              if (aboveSolidCheck === TileType.DUNGEON_VOID && hAccent > 0.76) {
                biomeCrystalItems.push({
                  x: wx + 0.5,
                  y: -wy,
                  z: 0.22,
                  rotZ: (hAccent - 0.88) * 0.55,
                  scale: 0.72 + (hAccent - 0.76) * 1.9,
                  color: biomeCrystalHex,
                });
              } else if (belowSolidCheck === TileType.DUNGEON_VOID && hAccent < 0.18) {
                biomeCrystalItems.push({
                  x: wx + 0.5,
                  y: -wy - 1.0,
                  z: 0.22,
                  rotZ: Math.PI + (hAccent - 0.09) * 0.5,
                  scale: 0.65 + hAccent * 2.1,
                  color: biomeCrystalHex,
                });
              }
            }

            if (
              !depleted &&
              (tile === TileType.CAVE_CRYSTAL ||
                tile === TileType.ORE_COPPER ||
                tile === TileType.ORE_IRON ||
                tile === TileType.ORE_GOLD ||
                tile === TileType.ORE_STONE ||
                tile === TileType.ICE_CRYSTAL)
            ) {
              if (tile === TileType.CAVE_CRYSTAL) {
                const cModel = this.modelLoader.instantiate(hasTileModel ? tileSlot : 'tile_37');
                if (cModel) {
                  cModel.position.set(wx + 0.5, -wy, 0);
                  group.add(cModel);
                }
              } else if (hasTileModel || hasCustomOre) {
                const oModel = this.modelLoader.instantiate(hasTileModel ? tileSlot : 'ore_vein');
                if (oModel) {
                  oModel.position.set(wx + 0.5, -wy, 0);
                  group.add(oModel);
                }
              }
            }
            continue;
          }

          const propBaseY = -wy - 1.0;
          if (tile === TileType.DUNGEON_ARENA_GATE) {
            const gateModel = this.modelLoader.instantiate(hasTileModel ? tileSlot : 'tile_63');
            if (gateModel) {
              const arenaLocked = !!(
                world.activeWellId &&
                world.activeDungeonFloor > 0 &&
                world.wellDungeon.isArenaLocked(world.activeWellId, world.activeDungeonFloor)
              );
              gateModel.position.set(wx + 0.5, propBaseY, 0);
              gateModel.traverse((obj) => {
                if (obj.userData?.animRole === 'arenaBar') {
                  obj.visible = arenaLocked;
                }
              });
              group.add(gateModel);
            }
            continue;
          }

          if (
            tile === TileType.AIR_POCKET ||
            tile === TileType.OXYGEN_MUSHROOM ||
            tile === TileType.ROPE ||
            tile === TileType.UPDRAFT ||
            tile === TileType.LOOTBOX ||
            tile === TileType.DUNGEON_TELEPORT ||
            tile === TileType.DUNGEON_STAIRS_DOWN ||
            tile === TileType.BRIDGE_ANCHOR ||
            tile === TileType.PIT_HOLE
          ) {
            if (depleted && tile === TileType.OXYGEN_MUSHROOM) continue;
            const m = this.modelLoader.instantiate(tileSlot);
            if (m) {
              m.position.set(wx + 0.5, propBaseY, 0);
              m.traverse((obj) => {
                if (obj.userData?.animRole === 'flame') {
                  animFlames.push({ obj, phase: wx * 1.7 + wy * 2.3, baseY: obj.position.y });
                }
              });
              group.add(m);
            }
            continue;
          }

          if (depleted) continue;

          if (hasTileModel) {
            const fModel = this.modelLoader.instantiate(tileSlot);
            if (fModel) {
              fModel.position.set(wx + 0.5, propBaseY, 0);
              group.add(fModel);
            }
          } else {
            const cell =
              tile === TileType.TALL_GRASS
                ? FloraAtlasCell.TALL_GRASS
                : tile === TileType.FLOWER_RED
                ? FloraAtlasCell.FLOWER_RED
                : tile === TileType.FLOWER_BLUE
                ? FloraAtlasCell.FLOWER_BLUE
                : tile === TileType.FERN
                ? FloraAtlasCell.FERN
                : tile === TileType.BUSH
                ? FloraAtlasCell.BUSH
                : tile === TileType.WILD_MUSHROOM
                ? FloraAtlasCell.WILD_MUSHROOM
                : tile === TileType.TOXIC_HERB
                ? FloraAtlasCell.TOXIC_HERB
                : tile === TileType.MOONFLOWER
                ? FloraAtlasCell.MOONFLOWER
                : tile === TileType.THORN_SNAPPER
                ? FloraAtlasCell.THORN_SNAPPER
                : FloraAtlasCell.CACTUS;

            floraItems.push({
              x: wx + 0.5,
              y: propBaseY,
              z: 0,
              scale: 0.88 + tileHash01(wx, wy) * 0.2,
              rot: tileHash01(wx * 7, wy * 3) * Math.PI,
              cell,
            });
          }
          continue;
        }

        // A.1: Fenda física do Poço no Overworld — abre buraco escuro sem chão embaixo
        if (tile === TileType.WELL_CHASM) {
          const chasmModel = this.modelLoader.instantiate(tileSlot);
          if (chasmModel) {
            chasmModel.position.set(wx + 0.5, surfaceY, wy + 0.5);
            group.add(chasmModel);
          }
          continue;
        }

        // A.5: Ponte suspensa sobre o vácuo — sem bloco de terreno sólido abaixo da ponte
        if (tile === TileType.DUNGEON_BRIDGE) {
          const brModel = this.modelLoader.instantiate(tileSlot);
          if (brModel) {
            brModel.position.set(wx + 0.5, surfaceY, wy + 0.5);
            group.add(brModel);
          }
          continue;
        }

        const depthFade =
          vis.isLowerTerrain && playerZ > vis.tileZ
            ? Math.min(0.45, (playerZ - vis.tileZ) * 0.13)
            : 0;

        if (tile === TileType.WATER || tile === TileType.DEEP_WATER) {
          groundItems.push({
            x: wx + 0.5,
            y: surfaceY - 0.36,
            z: wy + 0.5,
            color: 0x94a3b8,
            texKey: 'deep_water',
          });
          if (hasTileModel) {
            const wModel = this.modelLoader.instantiate(tileSlot);
            wModel.position.set(wx + 0.5, surfaceY - 0.08, wy + 0.5);
            group.add(wModel);
          } else {
            _color.setHex(tile === TileType.DEEP_WATER ? 0x93c5fd : 0xffffff);
            if (depthFade > 0) _color.lerp(_depthTintColor, depthFade);
            waterItems.push({
              x: wx + 0.5,
              y: surfaceY - 0.08,
              z: wy + 0.5,
              color: _color.getHex(),
            });
            if (tileHash01(wx * 5, wy * 11) > 0.32) {
              waterCrossItems.push({
                x: wx + 0.5,
                y: surfaceY - 0.14,
                z: wy + 0.5,
                rot: tileHash01(wx, wy) * Math.PI,
                scale: 0.8 + tileHash01(wx + 3, wy) * 0.3,
              });
            }
          }
          continue;
        }

        let floorHex = def?.colorFallback || '#3a7d34';
        if (tile === TileType.SNOW_GROUND) {
          floorHex = '#9eb3c7';
        } else if (tile === TileType.SNOW_DRIFT) {
          floorHex = '#a9bdd1';
        } else if (tile === TileType.MOUNTAIN_PEAK) {
          floorHex = '#96a1b0';
        } else if (tile === TileType.SAND) {
          floorHex = '#c2a96a';
        } else if (tile === TileType.ICE_CRYSTAL) {
          floorHex = '#7eb7d4';
        } else if (tile === TileType.DUNGEON_ARENA_GATE) {
          floorHex = '#334155';
        } else if (
          tile === TileType.TREE_OAK ||
          tile === TileType.TREE_PINE ||
          tile === TileType.FRUIT_TREE ||
          tile === TileType.BUSH ||
          tile === TileType.FLOWER_RED ||
          tile === TileType.FLOWER_BLUE ||
          tile === TileType.FERN ||
          tile === TileType.MEDICINAL_HERB ||
          tile === TileType.THORN_SNAPPER ||
          tile === TileType.MOONFLOWER
        ) {
          floorHex = '#367532';
        } else if (
          tile === TileType.ORE_STONE ||
          tile === TileType.ORE_COPPER ||
          tile === TileType.ORE_IRON ||
          tile === TileType.ORE_GOLD
        ) {
          floorHex = playerZ < 0 ? '#2b3648' : '#64748b';
        } else if (
          tile === TileType.CAVE_CRYSTAL ||
          tile === TileType.STAIRS_UP ||
          tile === TileType.STAIRS_DOWN ||
          tile === TileType.RAMP_UP ||
          tile === TileType.RAMP_DOWN ||
          tile === TileType.PIT_HOLE
        ) {
          floorHex = playerZ < 0 ? '#253042' : tile === TileType.RAMP_UP || tile === TileType.RAMP_DOWN ? '#78716c' : '#475569';
        }

        const isVerticalTransitionTile =
          tile === TileType.STAIRS_UP ||
          tile === TileType.STAIRS_DOWN ||
          tile === TileType.RAMP_UP ||
          tile === TileType.RAMP_DOWN ||
          tile === TileType.PIT_HOLE ||
          tile === TileType.WELL_RIM ||
          tile === TileType.DUNGEON_BEDROCK ||
          tile === TileType.BRIDGE_ANCHOR ||
          tile === TileType.DUNGEON_STAIRS_DOWN ||
          tile === TileType.DUNGEON_TELEPORT;

        const isPureSurfaceTile =
          !isVerticalTransitionTile &&
          tile !== TileType.DUNGEON_ARENA_GATE &&
          tile !== TileType.MOUNTAIN_ROCK &&
          tile !== TileType.STONE_WALL &&
          tile !== TileType.WOOD_WALL &&
          tile !== TileType.CAVE_WALL &&
          tile !== TileType.WELL &&
          tile !== TileType.STREET_LAMP &&
          tile !== TileType.WOOD_FENCE &&
          tile !== TileType.TRAINING_DUMMY &&
          tile !== TileType.TREE_OAK &&
          tile !== TileType.TREE_PINE &&
          tile !== TileType.FRUIT_TREE &&
          tile !== TileType.ORE_STONE &&
          tile !== TileType.ORE_COPPER &&
          tile !== TileType.ORE_IRON &&
          tile !== TileType.ORE_GOLD &&
          tile !== TileType.CAVE_CRYSTAL &&
          tile !== TileType.ICE_CRYSTAL &&
          tile !== TileType.TALL_GRASS &&
          tile !== TileType.FLOWER_RED &&
          tile !== TileType.FLOWER_BLUE &&
          tile !== TileType.FERN &&
          tile !== TileType.BUSH &&
          tile !== TileType.WILD_MUSHROOM &&
          tile !== TileType.REEDS &&
          tile !== TileType.MEDICINAL_HERB &&
          tile !== TileType.TOXIC_HERB &&
          tile !== TileType.MOONFLOWER &&
          tile !== TileType.THORN_SNAPPER &&
          tile !== TileType.CACTUS;

        // Preserva as cores originais da pixel art 32x32 do Tibia com variação orgânica sutil
        _biomeTintColor.set(floorHex);
        const floorShift =
          world.activeDungeonFloor > 0
            ? (((world.activeDungeonFloor - 1) % 10) - 4.5) * 0.012
            : 0;
        const surfShade = Math.max(0.84, Math.min(1.0, 0.95 + jitter * 0.65 + floorShift));
        _color.setRGB(surfShade, surfShade, surfShade).lerp(_biomeTintColor, 0.1);
        if (depthFade > 0) _color.lerp(_depthTintColor, depthFade);
        const pathDrop = tile === TileType.DIRT_PATH ? -0.04 : 0;
        const customGroundDrop =
          (isPureSurfaceTile && hasTileModel) ||
          tile === TileType.PIT_HOLE ||
          tile === TileType.STAIRS_DOWN ||
          tile === TileType.DUNGEON_STAIRS_DOWN
            ? -0.04
            : 0;
        groundItems.push({
          x: wx + 0.5,
          y: surfaceY + pathDrop + customGroundDrop,
          z: wy + 0.5,
          color: _color.getHex(),
          texKey: resolveTerrainTextureKey(tile, false),
        });

        // D.2: Portão da Arena de Boss (barras fecham automaticamente ao iniciar o combate)
        if (tile === TileType.DUNGEON_ARENA_GATE) {
          const gateModel = this.modelLoader.instantiate(hasTileModel ? tileSlot : 'tile_63');
          if (gateModel) {
            const arenaLocked = !!(
              world.activeWellId &&
              world.activeDungeonFloor > 0 &&
              world.wellDungeon.isArenaLocked(world.activeWellId, world.activeDungeonFloor)
            );
            gateModel.position.set(wx + 0.5, surfaceY, wy + 0.5);
            gateModel.traverse((obj) => {
              if (obj.userData?.animRole === 'arenaBar') {
                obj.visible = arenaLocked;
              }
            });
            occluders.push(this.prepareOccluder(gateModel, wx + 0.5, surfaceY, wy + 0.5));
            group.add(gateModel);
          }
          continue;
        }

        // Escadas, rampas, buracos e estruturas do Poço em 3D (custom .obj ou procedural multi-parte)
        if (isVerticalTransitionTile) {
          const vModel = this.modelLoader.instantiate(tileSlot);
          if (vModel) {
            vModel.position.set(wx + 0.5, surfaceY, wy + 0.5);
            vModel.traverse((obj) => {
              if (obj.userData?.animRole === 'flame') {
                animFlames.push({ obj, phase: wx * 1.7 + wy * 2.3, baseY: obj.position.y });
              }
            });
            group.add(vModel);
          }
          continue;
        }

        // Substituição customizada 3D (.OBJ) para qualquer tile puro de solo/piso/calçada
        if (isPureSurfaceTile && hasTileModel) {
          const tModel = this.modelLoader.instantiate(tileSlot);
          tModel.position.set(wx + 0.5, surfaceY + pathDrop, wy + 0.5);
          group.add(tModel);
          continue;
        }

        if (depleted) continue;

        if (
          tile === TileType.MOUNTAIN_ROCK ||
          tile === TileType.STONE_WALL ||
          tile === TileType.WOOD_WALL ||
          tile === TileType.CAVE_WALL
        ) {
          if (hasTileModel) {
            const model = this.modelLoader.instantiate(tileSlot);
            model.position.set(wx + 0.5, surfaceY, wy + 0.5);
            occluders.push(this.prepareOccluder(model, wx + 0.5, surfaceY, wy + 0.5));
            group.add(model);
          } else {
            const wallShade = Math.max(0.84, Math.min(1.0, 0.94 + jitter * 0.5));
            _color.setRGB(wallShade, wallShade, wallShade);
            if (depthFade > 0) _color.lerp(_depthTintColor, depthFade);
            wallItems.push({
              x: wx + 0.5,
              y: surfaceY,
              z: wy + 0.5,
              hScale: tile === TileType.CAVE_WALL ? 1.55 : tile === TileType.MOUNTAIN_ROCK ? 1.25 : 1.0,
              color: _color.getHex(),
              texKey: resolveTerrainTextureKey(tile, false),
            });
          }
        } else if (
          tile === TileType.WELL ||
          tile === TileType.STREET_LAMP ||
          tile === TileType.WOOD_FENCE ||
          tile === TileType.TRAINING_DUMMY
        ) {
          const slot: Model3DSlotId = hasTileModel
            ? tileSlot
            : tile === TileType.WELL
            ? 'well'
            : tile === TileType.STREET_LAMP
            ? 'street_lamp'
            : tile === TileType.TRAINING_DUMMY
            ? 'training_dummy'
            : 'wood_fence';
          const model = this.modelLoader.instantiate(slot);
          model.position.set(wx + 0.5, surfaceY, wy + 0.5);
          if (tile === TileType.WOOD_FENCE && !hasTileModel) {
            model.rotation.y = (wx + wy) % 2 === 0 ? 0 : Math.PI * 0.5;
          }
          model.traverse((obj) => {
            if (obj.userData?.animRole === 'flame') {
              animFlames.push({ obj, phase: wx * 1.7 + wy * 2.3, baseY: obj.position.y });
            }
          });
          if (tile === TileType.WELL || tile === TileType.STREET_LAMP) {
            occluders.push(this.prepareOccluder(model, wx + 0.5, surfaceY, wy + 0.5));
          }
          group.add(model);
        } else if (
          tile === TileType.TREE_OAK ||
          tile === TileType.TREE_PINE ||
          tile === TileType.FRUIT_TREE
        ) {
          const customTree =
            hasTileModel ||
            (tile === TileType.TREE_OAK && hasCustomOak) ||
            (tile === TileType.TREE_PINE && hasCustomPine) ||
            (tile === TileType.FRUIT_TREE && hasCustomFruit);

          if (customTree) {
            const slot: Model3DSlotId = hasTileModel
              ? tileSlot
              : tile === TileType.TREE_PINE
              ? 'tree_pine'
              : tile === TileType.FRUIT_TREE
              ? 'fruit_tree'
              : 'tree_oak';
            const model = this.modelLoader.instantiate(slot);
            const s = 0.92 + tileHash01(wx * 3, wy * 7) * 0.22;
            model.position.set(wx + 0.5, surfaceY, wy + 0.5);
            model.scale.setScalar(s);
            model.rotation.y = tileHash01(wx, wy) * Math.PI * 2;
            model.traverse((obj) => {
              if (obj.userData?.animRole === 'sway') {
                animSways.push({ obj, phase: wx * 0.7 + wy * 0.5 });
              }
            });
            occluders.push(this.prepareOccluder(model, wx + 0.5, surfaceY, wy + 0.5));
            group.add(model);
          } else {
            const isPine = tile === TileType.TREE_PINE;
            const tint =
              tile === TileType.FRUIT_TREE ? 0x22c55e : isPine ? 0x166534 : 0x1e7e34;
            treeItems.push({
              x: wx + 0.5,
              y: surfaceY,
              z: wy + 0.5,
              scale: 0.9 + tileHash01(wx * 3, wy * 7) * 0.25,
              tint,
              pine: isPine,
            });
          }
        } else if (tile === TileType.CAVE_CRYSTAL) {
          const cModel = this.modelLoader.instantiate(hasTileModel ? tileSlot : 'tile_37');
          cModel.position.set(wx + 0.5, surfaceY, wy + 0.5);
          cModel.rotation.y = tileHash01(wx, wy) * Math.PI * 2;
          group.add(cModel);
        } else if (
          tile === TileType.ORE_STONE ||
          tile === TileType.ORE_COPPER ||
          tile === TileType.ORE_IRON ||
          tile === TileType.ORE_GOLD ||
          tile === TileType.ICE_CRYSTAL
        ) {
          const isOre =
            tile === TileType.ORE_STONE ||
            tile === TileType.ORE_COPPER ||
            tile === TileType.ORE_IRON ||
            tile === TileType.ORE_GOLD;
          if (hasTileModel || (isOre && hasCustomOre)) {
            const model = this.modelLoader.instantiate(hasTileModel ? tileSlot : 'ore_vein');
            model.position.set(wx + 0.5, surfaceY, wy + 0.5);
            model.rotation.y = tileHash01(wx, wy) * Math.PI * 2;
            group.add(model);
          } else {
            propItems.push({
              x: wx + 0.5,
              y: surfaceY,
              z: wy + 0.5,
              scale: 0.78,
              color: _color.set(def?.colorFallback || '#888888').getHex(),
            });
          }
        } else if (
          tile === TileType.TALL_GRASS ||
          tile === TileType.FLOWER_RED ||
          tile === TileType.FLOWER_BLUE ||
          tile === TileType.FERN ||
          tile === TileType.BUSH ||
          tile === TileType.WILD_MUSHROOM ||
          tile === TileType.REEDS ||
          tile === TileType.MEDICINAL_HERB ||
          tile === TileType.TOXIC_HERB ||
          tile === TileType.MOONFLOWER ||
          tile === TileType.THORN_SNAPPER ||
          tile === TileType.CACTUS
        ) {
          if (hasTileModel) {
            const fModel = this.modelLoader.instantiate(tileSlot);
            fModel.position.set(wx + 0.5, surfaceY, wy + 0.5);
            fModel.rotation.y = tileHash01(wx * 7, wy * 3) * Math.PI * 2;
            group.add(fModel);
          } else {
            const cell =
              tile === TileType.TALL_GRASS
                ? FloraAtlasCell.TALL_GRASS
                : tile === TileType.FLOWER_RED
                ? FloraAtlasCell.FLOWER_RED
                : tile === TileType.FLOWER_BLUE
                ? FloraAtlasCell.FLOWER_BLUE
                : tile === TileType.FERN
                ? FloraAtlasCell.FERN
                : tile === TileType.BUSH
                ? FloraAtlasCell.BUSH
                : tile === TileType.WILD_MUSHROOM
                ? FloraAtlasCell.WILD_MUSHROOM
                : tile === TileType.REEDS
                ? FloraAtlasCell.REEDS
                : tile === TileType.MEDICINAL_HERB
                ? FloraAtlasCell.MEDICINAL_HERB
                : tile === TileType.TOXIC_HERB
                ? FloraAtlasCell.TOXIC_HERB
                : tile === TileType.MOONFLOWER
                ? FloraAtlasCell.MOONFLOWER
                : tile === TileType.THORN_SNAPPER
                ? FloraAtlasCell.THORN_SNAPPER
                : FloraAtlasCell.CACTUS;

            floraItems.push({
              x: wx + 0.5,
              y: surfaceY,
              z: wy + 0.5,
              scale: tile === TileType.CACTUS || tile === TileType.REEDS ? 1.12 : 0.85 + tileHash01(wx, wy) * 0.25,
              rot: tileHash01(wx * 7, wy * 3) * Math.PI,
              cell,
            });
          }
        } else if (
          (tile === TileType.GRASS_LUSH || tile === TileType.GRASS_CLOVER || tile === TileType.GRASS_SHRUB) &&
          tileHash01(wx * 13, wy * 17) > 0.72
        ) {
          floraItems.push({
            x: wx + 0.5,
            y: surfaceY,
            z: wy + 0.5,
            scale: 0.58 + tileHash01(wx, wy) * 0.18,
            rot: tileHash01(wx * 5, wy * 9) * Math.PI,
            cell: tile === TileType.GRASS_CLOVER ? FloraAtlasCell.CLOVER_WILD : FloraAtlasCell.TALL_GRASS,
          });
        }
      }
    }

    if (groundItems.length > 0) {
      const groundGeo = inLateralWell ? this.lateralBlockGeo : this.groundBoxGeo;
      const byTex = new Map<TibiaTerrainAssetKey, typeof groundItems>();
      for (let i = 0; i < groundItems.length; i++) {
        const it = groundItems[i];
        let bucket = byTex.get(it.texKey);
        if (!bucket) {
          bucket = [];
          byTex.set(it.texKey, bucket);
        }
        bucket.push(it);
      }
      for (const [texKey, bucket] of byTex) {
        const mat = this.tibiaTerrainMaterials[texKey] ?? this.groundMat;
        const groundMesh = new THREE.InstancedMesh(groundGeo, mat, bucket.length);
        groundMesh.receiveShadow = true;
        groundMesh.castShadow = inLateralWell;
        for (let i = 0; i < bucket.length; i++) {
          const it = bucket[i];
          _dummy.position.set(it.x, it.y, it.z);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(1, it.syScale ?? 1, 1);
          _dummy.updateMatrix();
          groundMesh.setMatrixAt(i, _dummy.matrix);
          _color.setHex(it.color);
          groundMesh.setColorAt(i, _color);
        }
        groundMesh.instanceMatrix.needsUpdate = true;
        if (groundMesh.instanceColor) groundMesh.instanceColor.needsUpdate = true;
        groundMesh.computeBoundingBox();
        groundMesh.computeBoundingSphere();
        groundMesh.frustumCulled = true;
        group.add(groundMesh);
      }
    }

    if (waterItems.length > 0) {
      const waterMesh = new THREE.InstancedMesh(this.waterGeo, this.waterMat, waterItems.length);
      waterMesh.receiveShadow = true;
      for (let i = 0; i < waterItems.length; i++) {
        const it = waterItems[i];
        _dummy.position.set(it.x, it.y, it.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        waterMesh.setMatrixAt(i, _dummy.matrix);
        _color.setHex(it.color);
        waterMesh.setColorAt(i, _color);
      }
      waterMesh.instanceMatrix.needsUpdate = true;
      if (waterMesh.instanceColor) waterMesh.instanceColor.needsUpdate = true;
      waterMesh.computeBoundingSphere();
      group.add(waterMesh);
    }

    if (lateralWaterItems.length > 0) {
      const lwGeo = this.lateralWaterGeo.clone();
      const metaAttr = new Float32Array(lateralWaterItems.length * 2);
      for (let i = 0; i < lateralWaterItems.length; i++) {
        metaAttr[i * 2] = lateralWaterItems[i].isTop;
        metaAttr[i * 2 + 1] = lateralWaterItems[i].depth;
      }
      lwGeo.setAttribute('aWaterMeta', new THREE.InstancedBufferAttribute(metaAttr, 2));
      const lwMesh = new THREE.InstancedMesh(lwGeo, this.dungeonWaterMat, lateralWaterItems.length);
      lwMesh.userData.ownsGeo = true;
      lwMesh.renderOrder = 3;
      for (let i = 0; i < lateralWaterItems.length; i++) {
        const it = lateralWaterItems[i];
        _dummy.position.set(it.x, it.y, it.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        lwMesh.setMatrixAt(i, _dummy.matrix);
      }
      lwMesh.instanceMatrix.needsUpdate = true;
      lwMesh.computeBoundingBox();
      lwMesh.computeBoundingSphere();
      lwMesh.frustumCulled = true;
      group.add(lwMesh);
    }

    if (waterfallItems.length > 0) {
      const wfGeo = this.waterfallGeo.clone();
      const bottomAttr = new Float32Array(waterfallItems.length);
      for (let i = 0; i < waterfallItems.length; i++) {
        bottomAttr[i] = waterfallItems[i].isBottom;
      }
      wfGeo.setAttribute('aCascadeBottom', new THREE.InstancedBufferAttribute(bottomAttr, 1));
      const wfMesh = new THREE.InstancedMesh(wfGeo, this.waterfallMat, waterfallItems.length);
      wfMesh.userData.ownsGeo = true;
      wfMesh.renderOrder = 4;
      for (let i = 0; i < waterfallItems.length; i++) {
        const it = waterfallItems[i];
        _dummy.position.set(it.x, it.y, it.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        wfMesh.setMatrixAt(i, _dummy.matrix);
      }
      wfMesh.instanceMatrix.needsUpdate = true;
      wfMesh.computeBoundingBox();
      wfMesh.computeBoundingSphere();
      wfMesh.frustumCulled = true;
      group.add(wfMesh);
    }

    if (waterCrossItems.length > 0) {
      const wcGeo = this.waterCrossGeo.clone();
      const [u0, v0, su, sv] = getAtlasUvRect(FloraAtlasCell.WATER_RIPPLE);
      const uvAttr = new Float32Array(waterCrossItems.length * 4);
      for (let i = 0; i < waterCrossItems.length; i++) {
        uvAttr[i * 4] = u0;
        uvAttr[i * 4 + 1] = v0;
        uvAttr[i * 4 + 2] = su;
        uvAttr[i * 4 + 3] = sv;
      }
      wcGeo.setAttribute('aAtlasUv', new THREE.InstancedBufferAttribute(uvAttr, 4));
      const wcMesh = new THREE.InstancedMesh(wcGeo, this.waterCrossMat, waterCrossItems.length);
      wcMesh.userData.ownsGeo = true;
      for (let i = 0; i < waterCrossItems.length; i++) {
        const it = waterCrossItems[i];
        _dummy.position.set(it.x, it.y, it.z);
        _dummy.rotation.set(0, it.rot, 0);
        _dummy.scale.setScalar(it.scale);
        _dummy.updateMatrix();
        wcMesh.setMatrixAt(i, _dummy.matrix);
      }
      wcMesh.instanceMatrix.needsUpdate = true;
      wcMesh.computeBoundingSphere();
      group.add(wcMesh);
    }

    if (floraItems.length > 0) {
      const fGeo = this.floraBaseGeo.clone();
      const uvAttr = new Float32Array(floraItems.length * 4);
      const floraMesh = new THREE.InstancedMesh(fGeo, this.floraMat, floraItems.length);
      floraMesh.userData.ownsGeo = true;
      floraMesh.receiveShadow = true;
      floraMesh.castShadow = false;

      for (let i = 0; i < floraItems.length; i++) {
        const it = floraItems[i];
        _dummy.position.set(it.x, it.y, it.z);
        _dummy.rotation.set(0, it.rot, 0);
        _dummy.scale.setScalar(it.scale);
        _dummy.updateMatrix();
        floraMesh.setMatrixAt(i, _dummy.matrix);

        const [u0, v0, su, sv] = getAtlasUvRect(it.cell);
        uvAttr[i * 4] = u0;
        uvAttr[i * 4 + 1] = v0;
        uvAttr[i * 4 + 2] = su;
        uvAttr[i * 4 + 3] = sv;
      }
      fGeo.setAttribute('aAtlasUv', new THREE.InstancedBufferAttribute(uvAttr, 4));
      floraMesh.instanceMatrix.needsUpdate = true;
      floraMesh.computeBoundingSphere();
      group.add(floraMesh);
    }

    if (wallItems.length > 0) {
      const byTex = new Map<TibiaTerrainAssetKey, typeof wallItems>();
      for (let i = 0; i < wallItems.length; i++) {
        const it = wallItems[i];
        let bucket = byTex.get(it.texKey);
        if (!bucket) {
          bucket = [];
          byTex.set(it.texKey, bucket);
        }
        bucket.push(it);
      }
      for (const [texKey, bucket] of byTex) {
        const mat = this.tibiaWallMaterials[texKey] ?? this.wallMat;
        const wallMesh = new THREE.InstancedMesh(this.wallGeo, mat, bucket.length);
        wallMesh.castShadow = true;
        wallMesh.receiveShadow = true;
        for (let i = 0; i < bucket.length; i++) {
          const it = bucket[i];
          _dummy.position.set(it.x, it.y, it.z);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(1, it.hScale, 1);
          _dummy.updateMatrix();
          wallMesh.setMatrixAt(i, _dummy.matrix);
          _color.setHex(it.color);
          wallMesh.setColorAt(i, _color);
        }
        wallMesh.instanceMatrix.needsUpdate = true;
        if (wallMesh.instanceColor) wallMesh.instanceColor.needsUpdate = true;
        wallMesh.computeBoundingSphere();
        group.add(wallMesh);
      }
    }

    if (treeItems.length > 0) {
      const trunks = new THREE.InstancedMesh(this.trunkGeo, this.trunkMat, treeItems.length);
      const canopyLow = new THREE.InstancedMesh(this.canopyLowerGeo, this.canopyMat, treeItems.length);
      const canopyTop = new THREE.InstancedMesh(this.canopyUpperGeo, this.canopyMat, treeItems.length);

      trunks.castShadow = true;
      trunks.receiveShadow = true;
      canopyLow.castShadow = true;
      canopyLow.receiveShadow = true;
      canopyTop.castShadow = true;
      canopyTop.receiveShadow = true;

      for (let i = 0; i < treeItems.length; i++) {
        const it = treeItems[i];
        const s = it.scale;

        _dummy.position.set(it.x, it.y, it.z);
        _dummy.rotation.set(0, tileHash01(it.x, it.z) * Math.PI * 2, 0);
        _dummy.scale.set(s, s, s);
        _dummy.updateMatrix();
        trunks.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(it.x, it.y + 0.68 * s, it.z);
        _dummy.scale.set(s * (it.pine ? 0.92 : 1.08), s, s * (it.pine ? 0.92 : 1.08));
        _dummy.updateMatrix();
        canopyLow.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(it.x, it.y + 1.25 * s, it.z);
        _dummy.scale.set(s * (it.pine ? 0.85 : 1.0), s, s * (it.pine ? 0.85 : 1.0));
        _dummy.updateMatrix();
        canopyTop.setMatrixAt(i, _dummy.matrix);

        _color.setHex(it.tint);
        _color.offsetHSL(0, 0, (tileHash01(it.x, it.z) - 0.5) * 0.08);
        canopyLow.setColorAt(i, _color);
        _color.offsetHSL(0, 0, 0.05);
        canopyTop.setColorAt(i, _color);
      }

      trunks.instanceMatrix.needsUpdate = true;
      canopyLow.instanceMatrix.needsUpdate = true;
      canopyTop.instanceMatrix.needsUpdate = true;
      if (canopyLow.instanceColor) canopyLow.instanceColor.needsUpdate = true;
      if (canopyTop.instanceColor) canopyTop.instanceColor.needsUpdate = true;
      trunks.computeBoundingSphere();
      canopyLow.computeBoundingSphere();
      canopyTop.computeBoundingSphere();

      group.add(trunks, canopyLow, canopyTop);
    }

    if (propItems.length > 0) {
      const propsMesh = new THREE.InstancedMesh(this.propGeo, this.propMat, propItems.length);
      propsMesh.castShadow = true;
      propsMesh.receiveShadow = true;
      for (let i = 0; i < propItems.length; i++) {
        const it = propItems[i];
        _dummy.position.set(it.x, it.y, it.z);
        _dummy.rotation.set(0, tileHash01(it.x, it.z) * Math.PI, 0);
        _dummy.scale.setScalar(it.scale);
        _dummy.updateMatrix();
        propsMesh.setMatrixAt(i, _dummy.matrix);
        _color.setHex(it.color);
        propsMesh.setColorAt(i, _color);
      }
      propsMesh.instanceMatrix.needsUpdate = true;
      if (propsMesh.instanceColor) propsMesh.instanceColor.needsUpdate = true;
      propsMesh.computeBoundingSphere();
      group.add(propsMesh);
    }

    if (biomeBeamItems.length > 0) {
      const beamMesh = new THREE.InstancedMesh(this.biomeBeamGeo, this.biomeWoodMat, biomeBeamItems.length);
      beamMesh.castShadow = true;
      beamMesh.receiveShadow = true;
      for (let i = 0; i < biomeBeamItems.length; i++) {
        const it = biomeBeamItems[i];
        _dummy.position.set(it.x, it.y, it.z);
        _dummy.rotation.set(0, 0, it.rotZ);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        beamMesh.setMatrixAt(i, _dummy.matrix);
        _color.setHex(it.color);
        beamMesh.setColorAt(i, _color);
      }
      beamMesh.instanceMatrix.needsUpdate = true;
      if (beamMesh.instanceColor) beamMesh.instanceColor.needsUpdate = true;
      beamMesh.computeBoundingSphere();
      group.add(beamMesh);
    }

    if (biomeRootItems.length > 0) {
      const rootMesh = new THREE.InstancedMesh(this.biomeRootGeo, this.biomeWoodMat, biomeRootItems.length);
      rootMesh.castShadow = false;
      rootMesh.receiveShadow = true;
      for (let i = 0; i < biomeRootItems.length; i++) {
        const it = biomeRootItems[i];
        _dummy.position.set(it.x, it.y, it.z);
        _dummy.rotation.set(0, 0, it.rotZ);
        _dummy.scale.set(1, it.scaleY, 1);
        _dummy.updateMatrix();
        rootMesh.setMatrixAt(i, _dummy.matrix);
        _color.setHex(it.color);
        rootMesh.setColorAt(i, _color);
      }
      rootMesh.instanceMatrix.needsUpdate = true;
      if (rootMesh.instanceColor) rootMesh.instanceColor.needsUpdate = true;
      rootMesh.computeBoundingSphere();
      group.add(rootMesh);
    }

    if (biomeBasaltItems.length > 0) {
      const basaltMesh = new THREE.InstancedMesh(this.biomeBasaltGeo, this.biomeBasaltMat, biomeBasaltItems.length);
      basaltMesh.castShadow = true;
      basaltMesh.receiveShadow = true;
      for (let i = 0; i < biomeBasaltItems.length; i++) {
        const it = biomeBasaltItems[i];
        _dummy.position.set(it.x, it.y, it.z);
        _dummy.rotation.set(0, it.rotY, 0);
        _dummy.scale.set(1.12, 1, 1.12);
        _dummy.updateMatrix();
        basaltMesh.setMatrixAt(i, _dummy.matrix);
        _color.setHex(it.color);
        basaltMesh.setColorAt(i, _color);
      }
      basaltMesh.instanceMatrix.needsUpdate = true;
      if (basaltMesh.instanceColor) basaltMesh.instanceColor.needsUpdate = true;
      basaltMesh.computeBoundingSphere();
      group.add(basaltMesh);
    }

    if (biomeCrystalItems.length > 0) {
      const crystalMesh = new THREE.InstancedMesh(this.biomeCrystalGeo, this.biomeCrystalMat, biomeCrystalItems.length);
      crystalMesh.castShadow = false;
      crystalMesh.receiveShadow = true;
      for (let i = 0; i < biomeCrystalItems.length; i++) {
        const it = biomeCrystalItems[i];
        _dummy.position.set(it.x, it.y, it.z);
        _dummy.rotation.set(0, 0, it.rotZ);
        _dummy.scale.setScalar(it.scale);
        _dummy.updateMatrix();
        crystalMesh.setMatrixAt(i, _dummy.matrix);
        _color.setHex(it.color);
        crystalMesh.setColorAt(i, _color);
      }
      crystalMesh.instanceMatrix.needsUpdate = true;
      if (crystalMesh.instanceColor) crystalMesh.instanceColor.needsUpdate = true;
      crystalMesh.computeBoundingSphere();
      group.add(crystalMesh);
    }

    const bounds = inLateralWell
      ? new THREE.Box3(
          new THREE.Vector3(startX - 0.5, -startY - SECTOR_SIZE - 1.5, -2.0),
          new THREE.Vector3(startX + SECTOR_SIZE + 0.5, -startY + 1.5, 2.0)
        )
      : new THREE.Box3(
          new THREE.Vector3(startX - 1.0, -4.0, startY - 1.0),
          new THREE.Vector3(startX + SECTOR_SIZE + 1.0, 16.0, startY + SECTOR_SIZE + 1.0)
        );

    return {
      key: `${sx},${sy},${playerZ},${buildingFloor},${buildingFloor > 0 ? activeBuildingId || '' : ''},${wellSig}`,
      sx,
      sy,
      z: playerZ,
      visualVersion: world.visualVersion,
      modelVersion,
      depletedSig,
      group,
      bounds,
      isInActiveRadius: true,
      lastUsedFrame: this.frameCounter,
      animFlames,
      animSways,
      occluders,
    };
  }

  private disposeClonedGroupMats(root: THREE.Object3D) {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.userData?.ownsClonedMats || obj.parent?.userData?.ownsClonedMats) {
        if (mesh.isMesh && mesh.material) {
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material.dispose();
          }
        }
      }
    });
  }

  private rebuildDynamicStructures(
    world: WorldManager,
    building: BuildingManager,
    farming: FarmingManager,
    centerTileX: number,
    centerTileY: number,
    playerZ: number,
    buildingFloor: number,
    activeBuildingId: string | null
  ) {
    while (this.dynamicGroup.children.length > 0) {
      const child = this.dynamicGroup.children[0];
      this.disposeClonedGroupMats(child);
      this.dynamicGroup.remove(child);
    }
    this.doorEntries.length = 0;
    this.dynamicFlames.length = 0;
    this.dynamicOccluders.length = 0;

    // Etapa 7: Mobília interior, borda arquitetônica e baús com raridade em 2º/3º andares
    if (buildingFloor > 0) {
      const flData = world.settlementManager.getBuildingFloorData(
        centerTileX,
        centerTileY,
        playerZ,
        buildingFloor,
        activeBuildingId
      );
      if (flData) {
        const b = flData.building;
        const fl = flData.floor;
        const bWorldX = flData.settlement.chunkX * WORLD_CONFIG.chunkSize + b.x;
        const bWorldY = flData.settlement.chunkY * WORLD_CONFIG.chunkSize + b.y;
        const upperY = buildingFloor * 1.9;

        // Borda arquitetônica colorida ao redor da sala elevada
        this.rimMat.color.set(b.roofColor || '#f59e0b');
        const northRim = new THREE.Mesh(this.rimUnitGeo, this.rimMat);
        northRim.scale.set(fl.width, 1, 1);
        northRim.position.set(bWorldX + fl.width / 2, upperY + 0.04, bWorldY);
        const southRim = new THREE.Mesh(this.rimUnitGeo, this.rimMat);
        southRim.scale.set(fl.width, 1, 1);
        southRim.position.set(bWorldX + fl.width / 2, upperY + 0.04, bWorldY + fl.height);
        const westRim = new THREE.Mesh(this.rimUnitGeo, this.rimMat);
        westRim.rotation.y = Math.PI / 2;
        westRim.scale.set(fl.height, 1, 1);
        westRim.position.set(bWorldX, upperY + 0.04, bWorldY + fl.height / 2);
        const eastRim = new THREE.Mesh(this.rimUnitGeo, this.rimMat);
        eastRim.rotation.y = Math.PI / 2;
        eastRim.scale.set(fl.height, 1, 1);
        eastRim.position.set(bWorldX + fl.width, upperY + 0.04, bWorldY + fl.height / 2);
        this.dynamicGroup.add(northRim, southRim, westRim, eastRim);

        // Mobílias interiores (mesa, cama, bigorna, estante, altar)
        for (const furn of fl.furnitureLocals || []) {
          const furnSlot = `furn_${furn.kind}` as Model3DSlotId;
          const fModel = this.modelLoader.instantiate(furnSlot);
          fModel.position.set(bWorldX + furn.x + 0.5, upperY, bWorldY + furn.y + 0.5);
          fModel.traverse((obj) => {
            if (obj.userData?.animRole === 'flame') {
              this.dynamicFlames.push({
                obj,
                phase: furn.x * 2.1 + furn.y * 1.9,
                baseY: obj.position.y,
              });
            }
          });
          this.dynamicGroup.add(fModel);
        }

        // Baú de Andar Superior (comum / raro / épico, fechado / aberto)
        if (fl.chestLocal) {
          const ch = fl.chestLocal;
          const chestModel = this.modelLoader.instantiateFloorChest(ch.rarity, !!ch.opened);
          chestModel.position.set(bWorldX + ch.x + 0.5, upperY, bWorldY + ch.y + 0.5);
          this.dynamicGroup.add(chestModel);
        }
      }
      return;
    }

    if (playerZ !== 0 || world.activeDungeonFloor > 0) return;

    for (const s of building.structures.values()) {
      const sy = getSurfaceY(world, s.tileX, s.tileY, playerZ, buildingFloor);
      const px = s.tileX + 0.5;
      const pz = s.tileY + 0.5;
      const slot = STRUCTURE_TO_SLOT[s.structureType] || 'struct_wall';
      const model = this.modelLoader.instantiate(slot);
      model.position.set(px, sy, pz);

      const tileKey = `${s.tileX},${s.tileY}`;
      model.traverse((obj) => {
        if (obj.userData?.animRole === 'doorLeaf') {
          const initialAngle = this.doorAnglesByKey.get(tileKey) ?? (s.isOpen ? Math.PI * 0.48 : 0);
          this.doorAnglesByKey.set(tileKey, initialAngle);
          obj.rotation.y = initialAngle;
          this.doorEntries.push({
            tileKey,
            tileX: s.tileX,
            tileY: s.tileY,
            leaf: obj,
          });
        } else if (obj.userData?.animRole === 'flame') {
          this.dynamicFlames.push({
            obj,
            phase: s.tileX * 2.1 + s.tileY * 3.7,
            baseY: obj.position.y,
          });
        }
      });

      if (
        s.structureType === 'wall' ||
        s.structureType === 'wall_stone' ||
        s.structureType === 'door_wood' ||
        s.structureType === 'fence'
      ) {
        this.dynamicOccluders.push(this.prepareOccluder(model, px, sy, pz));
      }

      this.dynamicGroup.add(model);
    }

    for (const crop of farming.crops.values()) {
      const sy = getSurfaceY(world, crop.tileX, crop.tileY, playerZ, buildingFloor);
      const geo = crop.stage >= 2 ? this.cropMatureGeo : this.cropSproutGeo;
      const mesh = new THREE.Mesh(geo, this.floraMat);
      mesh.position.set(crop.tileX + 0.5, sy + 0.14, crop.tileY + 0.5);
      mesh.scale.setScalar(0.65 + crop.stage * 0.2);
      mesh.receiveShadow = true;
      this.dynamicGroup.add(mesh);
    }
  }

  private disposeSector(entry: SectorEntry) {
    for (let i = 0; i < entry.occluders.length; i++) {
      const mats = entry.occluders[i].mats;
      for (let j = 0; j < mats.length; j++) mats[j].dispose();
    }
    this.root.remove(entry.group);
    entry.group.traverse((obj) => {
      if ((obj as THREE.InstancedMesh).isInstancedMesh) {
        const im = obj as THREE.InstancedMesh;
        if (im.userData?.ownsGeo && im.geometry) {
          im.geometry.dispose();
        }
        im.dispose();
      }
    });
  }

  public dispose() {
    for (let i = 0; i < this.dynamicOccluders.length; i++) {
      const mats = this.dynamicOccluders[i].mats;
      for (let j = 0; j < mats.length; j++) mats[j].dispose();
    }
    this.dynamicOccluders.length = 0;
    for (const entry of this.sectors.values()) {
      this.disposeSector(entry);
    }
    this.sectors.clear();
    while (this.abyssGroup.children.length > 0) {
      const child = this.abyssGroup.children[0] as THREE.Mesh;
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
      this.abyssGroup.remove(child);
    }
    this.doorEntries.length = 0;
    this.dynamicFlames.length = 0;

    this.groundBoxGeo.dispose();
    this.lateralBlockGeo.dispose();
    this.waterGeo.dispose();
    this.lateralWaterGeo.dispose();
    this.waterfallGeo.dispose();
    this.wallGeo.dispose();
    this.trunkGeo.dispose();
    this.canopyLowerGeo.dispose();
    this.canopyUpperGeo.dispose();
    this.propGeo.dispose();
    this.floraBaseGeo.dispose();
    this.waterCrossGeo.dispose();
    this.cropSproutGeo.dispose();
    this.cropMatureGeo.dispose();
    this.rimUnitGeo.dispose();
    this.biomeBeamGeo.dispose();
    this.biomeRootGeo.dispose();
    this.biomeBasaltGeo.dispose();
    this.biomeCrystalGeo.dispose();

    this.floraAtlasTex.dispose();
    this.animatedWaterTex.dispose();
    for (const tex of Object.values(this.tibiaTerrainTextures)) {
      tex.dispose();
    }
    for (const mat of Object.values(this.tibiaTerrainMaterials)) {
      mat.dispose();
    }
    for (const mat of Object.values(this.tibiaWallMaterials)) {
      mat.dispose();
    }

    this.groundMat.dispose();
    this.waterMat.dispose();
    this.dungeonWaterMat.dispose();
    this.waterfallMat.dispose();
    this.wallMat.dispose();
    this.trunkMat.dispose();
    this.canopyMat.dispose();
    this.propMat.dispose();
    this.floraMat.dispose();
    this.waterCrossMat.dispose();
    this.rimMat.dispose();
    this.biomeWoodMat.dispose();
    this.biomeBasaltMat.dispose();
    this.biomeCrystalMat.dispose();
  }
}
