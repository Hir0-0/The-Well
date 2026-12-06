/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Renderer25D.ts - Renderizador Three.js 2.5D (Etapa 4):
 * Câmera Orthographic isométrica leve (~63°), iluminação Dia/Noite, terreno 3D + Crocotile3D,
 * billboards 2D estilo Octopath/Aseprite com 8 direções de facing para jogador/mobs/NPCs/itens,
 * projéteis animados, barras de HP, anel de alvo e textos flutuantes.
 */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  IRenderer,
  getRender25DConfig,
  setRender25DConfig,
  clampCameraZoom,
  normalizeYawStep,
} from '../renderCommon/renderConfig';
import { WORLD_CONFIG } from '../renderCommon/game/data/worldConfig';
import type { WorldManager } from '../renderCommon/game/world';
import type { Player } from '../renderCommon/game/player';
import type { MobManager, MobInstance } from '../renderCommon/game/mobs';
import type { CombatManager } from '../renderCommon/game/combat';
import type { HarvestingManager } from '../renderCommon/game/harvesting';
import type { BuildingManager } from '../renderCommon/game/building';
import type { FarmingManager } from '../renderCommon/game/farming';
import type { NpcManager } from '../renderCommon/game/npcManager';
import type { HousingManager } from '../renderCommon/game/housingManager';
import type { WorldEventManager } from '../renderCommon/game/worldEventManager';
import type { WeatherSnapshot } from '../renderCommon/game/weatherManager';
import type { EcosystemManager } from '../renderCommon/game/ecosystemManager';
import type { AmbientNpcManager } from '../renderCommon/game/ambientNpcManager';
import type { MercenaryManager } from '../renderCommon/game/mercenaryManager';
import { getActiveFactionEnvoys } from '../renderCommon/game/diegeticWorld';
import { createProceduralTexturePack, ProceduralTexturePack25D } from './proceduralTextures';
import { Lighting25D, LocalPointLightSample } from './lighting25d';
import { Terrain25DBuilder, getSurfaceY } from './terrainBuilder';
import { ModelLoader3D } from './modelLoader3D';
import { WeatherParticles25D } from './weatherParticles25d';
import { WorldProps25D } from './worldProps25d';
import { ParallaxManager } from './ParallaxManager';
import { getDungeonBiomeForFloor, getDungeonLightingState } from '../renderCommon/world/wellDungeon';
import { ALL_ELEMENTS, ELEMENT_META, ElementType } from '../renderCommon/game/elements';
import {
  BillboardSpriteBank25D,
  Dir8,
  createPooledSpriteSlotTexture,
  resolvePlayerDir8,
  resolveMobDir8,
  resolveNpcDir8,
} from './billboardSprites25d';

const _ndc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _lateralPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.1);
const _planeHit = new THREE.Vector3();
const _playerOccPos = new THREE.Vector3();
const _camOccDir = new THREE.Vector3();
const _auraTargetColor = new THREE.Color();
const _auraWhite = new THREE.Color(0xffffff);

const BIOME_AURA_COLORS: Record<string, number> = {
  // Biomas de O Poço (andares 1-100)
  poco_verde: 0x86efac,
  poco_deserto: 0xfde047,
  poco_pantano: 0xa3e635,
  poco_tundra: 0x7dd3fc,
  poco_cripta: 0xc4b5fd,
  poco_vulcao: 0xfb923c,
  poco_cristal: 0x22d3ee,
  poco_ruinas: 0xe2e8f0,
  poco_rubi: 0xfb7185,
  poco_coracao: 0xa855f7,
  // Biomas do Overworld e Subsolo
  porto_seguro_haven: 0xfde68a,
  forest: 0xfef08a,
  plains: 0xfde68a,
  desert: 0xfcd34d,
  swamp: 0xbef264,
  snow: 0xbae6fd,
  tundra: 0x93c5fd,
  mountain: 0xe2e8f0,
  crypt: 0x818cf8,
};

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface PooledBillboard {
  sprite: THREE.Sprite;
  slotTex: THREE.Texture;
  boundSourceKey?: string;
  shadow: THREE.Mesh;
}

interface PooledFloatingText {
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  lastSig: string;
}

export class Renderer25D implements IRenderer {
  public readonly mode = '2.5d' as const;
  public readonly tileSize = WORLD_CONFIG.tileSize;
  public cameraX = 0;
  public cameraY = 0;

  public readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.OrthographicCamera;
  private readonly perspCamera: THREE.PerspectiveCamera;
  private readonly envRenderTarget: THREE.WebGLRenderTarget;
  private readonly textures: ProceduralTexturePack25D;
  private readonly lighting: Lighting25D;
  public readonly PlayerAuraLight: THREE.PointLight;
  private readonly modelLoader: ModelLoader3D;
  private readonly terrain: Terrain25DBuilder;
  private readonly spriteBank: BillboardSpriteBank25D;
  private readonly weatherParticles: WeatherParticles25D;
  private readonly worldProps: WorldProps25D;
  private readonly parallaxManager: ParallaxManager;

  // Pós-processamento seletivo (apenas em GPUs reais, desativado em software GL)
  private composer: EffectComposer | null = null;
  private renderPass: RenderPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private activeShadowsEnabled: boolean;

  private focusX = 50.5;
  private focusY = 0;
  private focusZ = 52.5;
  private perspFocusY = -3.5;
  private isLateralMode = false;
  private wasInWellDungeon = false;
  private readonly lateralFixedDistZ = 17.5;
  private readonly lateralFixedFov = 46;
  private readonly baseFrustumHalfHeight = 11.5;
  private frustumHalfHeight = 11.5;
  private lastAspect = 16 / 9;

  private readonly camOffsetY = 37.5;
  private readonly camRadiusXZ = Math.hypot(5.4, 18.4);
  private readonly camBaseYawRad = Math.atan2(5.4, 18.4);
  private currentYawRad = 0;
  private camOffsetX = 5.4;
  private camOffsetZ = 18.4;

  // Patch 5.3 Etapa 3: Screen Shake (Game Feel / Juice)
  private shakeIntensity = 0;
  private shakeRemainingSec = 0;
  private shakeDurationSec = 0.2;

  public triggerScreenShake(intensity: number, durationSec: number = 0.18) {
    if (intensity <= 0 || durationSec <= 0) return;
    if (intensity >= this.shakeIntensity || this.shakeRemainingSec <= 0.02) {
      this.shakeIntensity = Math.min(16, intensity);
      this.shakeDurationSec = Math.max(0.06, durationSec);
      this.shakeRemainingSec = this.shakeDurationSec;
    }
  }

  // Geometrias & Materiais compartilhados para sombras, seleção, HP & AoE
  private readonly shadowGeo: THREE.CircleGeometry;
  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly targetRingGeo: THREE.RingGeometry;
  private readonly targetRingMat: THREE.MeshBasicMaterial;
  private readonly targetRing: THREE.Mesh;

  private readonly telegraphRingGeo: THREE.RingGeometry;
  private readonly telegraphFillGeo: THREE.CircleGeometry;
  private readonly telegraphRingMat: THREE.MeshBasicMaterial;
  private readonly telegraphFillMat: THREE.MeshBasicMaterial;
  private readonly telegraphRing: THREE.Mesh;
  private readonly telegraphFill: THREE.Mesh;

  private readonly hpBgGeo: THREE.PlaneGeometry;
  private readonly hpFillGeo: THREE.PlaneGeometry;
  private readonly hpBgMat: THREE.MeshBasicMaterial;
  private readonly hpFillMat: THREE.MeshBasicMaterial;
  private readonly allyHpFillMat: THREE.MeshBasicMaterial;
  private readonly allyHpPool: Array<{ hpBg: THREE.Mesh; hpFill: THREE.Mesh }> = [];
  private readonly maxAllies = 4;

  private readonly previewGeo: THREE.BoxGeometry;
  private readonly previewMat: THREE.MeshBasicMaterial;
  private readonly previewBox: THREE.Mesh;

  // Cabo e garra do Grappling Hook em pool (Etapa A.5 — alocação zero por frame)
  private readonly grappleRopeGeo: THREE.BoxGeometry;
  private readonly grappleRopeMat: THREE.MeshBasicMaterial;
  private readonly grappleRope: THREE.Mesh;
  private readonly grappleClawGeo: THREE.ConeGeometry;
  private readonly grappleClawMat: THREE.MeshBasicMaterial;
  private readonly grappleClaw: THREE.Mesh;

  // Jogador + Pools de billboards
  private readonly playerBillboard: PooledBillboard;
  private readonly lootGlowTex: THREE.CanvasTexture;
  private readonly elementAuraTextures: Record<ElementType | 'frozen', THREE.CanvasTexture>;
  private readonly mobPool: Array<PooledBillboard & { hpBg: THREE.Mesh; hpFill: THREE.Mesh; glow: THREE.Sprite; auraSprite: THREE.Sprite; boundUid?: string; boundMobId?: string }> = [];
  private readonly mobSlotByUid: Map<string, number> = new Map();
  private readonly npcPool: PooledBillboard[] = [];
  private readonly lootPool: PooledBillboard[] = [];
  private readonly projectilePool: Array<{ sprite: THREE.Sprite; slotTex: THREE.Texture; boundSourceKey?: string }> = [];
  private readonly floatingTextPool: PooledFloatingText[] = [];
  // Patch 5.3 Etapa 4: Partículas de faísca de impacto em 2.5D (zero alocação por frame)
  private readonly maxSparks = 60;
  private readonly sparkPositions: Float32Array;
  private readonly sparkColors: Float32Array;
  private readonly sparkGeo: THREE.BufferGeometry;
  private readonly sparkMat: THREE.PointsMaterial;
  private readonly sparkPoints: THREE.Points;
  private readonly tmpSparkColor = new THREE.Color();

  private readonly maxMobs = 48;
  private readonly maxNpcs = 56;
  private readonly maxLoots = 24;
  private readonly maxProjectiles = 24;
  private readonly maxFloatingTexts = 16;

  private readonly lightSampleBuf: LocalPointLightSample[] = [];
  private lastRenderTimeMs = performance.now();

  constructor(canvas: HTMLCanvasElement) {
    this.isSoftwareGl = detectSoftwareWebGL();
    const cfg = getRender25DConfig();

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    const shadowsEnabled = !this.isSoftwareGl && cfg.shadowsEnabled;
    this.activeShadowsEnabled = shadowsEnabled;
    this.renderer.shadowMap.enabled = shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const width = Math.max(1, canvas.clientWidth || window.innerWidth || 1280);
    const height = Math.max(1, canvas.clientHeight || window.innerHeight || 720);
    this.lastAspect = width / height;
    this.frustumHalfHeight = this.baseFrustumHalfHeight / clampCameraZoom(cfg.cameraZoom);
    this.currentYawRad = normalizeYawStep(cfg.cameraYawStep) * (Math.PI / 4);
    this.updateCameraOffsetsFromYaw();

    this.camera = new THREE.OrthographicCamera(
      -this.frustumHalfHeight * this.lastAspect,
      this.frustumHalfHeight * this.lastAspect,
      this.frustumHalfHeight,
      -this.frustumHalfHeight,
      0.5,
      160
    );
    this.perspCamera = new THREE.PerspectiveCamera(46, this.lastAspect, 0.2, 160);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTexturePack(maxAniso);
    this.lighting = new Lighting25D(this.scene, shadowsEnabled);
    this.PlayerAuraLight = new THREE.PointLight(0xfbbf24, 3.2, 13, 1.5);
    this.PlayerAuraLight.name = 'PlayerAuraLight';
    this.PlayerAuraLight.castShadow = false;
    this.scene.add(this.PlayerAuraLight);
    this.modelLoader = new ModelLoader3D(this.textures, maxAniso);
    this.terrain = new Terrain25DBuilder(this.textures, this.modelLoader);
    this.scene.add(this.terrain.root);

    this.worldProps = new WorldProps25D();
    this.scene.add(this.worldProps.root);

    this.spriteBank = new BillboardSpriteBank25D();
    this.weatherParticles = new WeatherParticles25D();
    this.scene.add(this.weatherParticles.points);

    this.parallaxManager = new ParallaxManager(this.scene, maxAniso);

    if (!this.isSoftwareGl) {
      this.initPostProcessing(width, height);
    }

    // Sombra de contato compartilhada
    this.shadowGeo = new THREE.CircleGeometry(0.36, 16);
    this.shadowGeo.rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });

    // Anel de alvo vermelho sob o mob selecionado
    this.targetRingGeo = new THREE.RingGeometry(0.42, 0.56, 24);
    this.targetRingGeo.rotateX(-Math.PI / 2);
    this.targetRingMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.targetRing = new THREE.Mesh(this.targetRingGeo, this.targetRingMat);
    this.targetRing.visible = false;
    this.targetRing.renderOrder = 3;
    this.scene.add(this.targetRing);

    // Marcador telegrafado de AoE de Chefe
    this.telegraphRingGeo = new THREE.RingGeometry(0.92, 1.0, 32);
    this.telegraphRingGeo.rotateX(-Math.PI / 2);
    this.telegraphFillGeo = new THREE.CircleGeometry(1.0, 32);
    this.telegraphFillGeo.rotateX(-Math.PI / 2);
    this.telegraphRingMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.telegraphFillMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.telegraphRing = new THREE.Mesh(this.telegraphRingGeo, this.telegraphRingMat);
    this.telegraphFill = new THREE.Mesh(this.telegraphFillGeo, this.telegraphFillMat);
    this.telegraphRing.visible = false;
    this.telegraphFill.visible = false;
    this.telegraphRing.renderOrder = 3;
    this.telegraphFill.renderOrder = 2;
    this.scene.add(this.telegraphRing, this.telegraphFill);

    // Barras de HP compactas acima de mobs feridos
    this.hpBgGeo = new THREE.PlaneGeometry(0.84, 0.11);
    this.hpFillGeo = new THREE.PlaneGeometry(0.78, 0.07);
    this.hpBgMat = new THREE.MeshBasicMaterial({ color: 0x090d16, depthTest: false });
    this.hpFillMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, depthTest: false });
    this.allyHpFillMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, depthTest: false });

    // Cursor wireframe de construção
    this.previewGeo = new THREE.BoxGeometry(0.96, 0.96, 0.96);
    this.previewGeo.translate(0, 0.48, 0);
    this.previewMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      wireframe: true,
      transparent: true,
      opacity: 0.85,
    });
    this.previewBox = new THREE.Mesh(this.previewGeo, this.previewMat);
    this.previewBox.visible = false;
    this.scene.add(this.previewBox);

    this.grappleRopeGeo = new THREE.BoxGeometry(0.08, 0.08, 1);
    this.grappleRopeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    this.grappleRope = new THREE.Mesh(this.grappleRopeGeo, this.grappleRopeMat);
    this.grappleRope.visible = false;
    this.grappleRope.renderOrder = 6;
    this.grappleClawGeo = new THREE.ConeGeometry(0.16, 0.34, 6);
    this.grappleClawGeo.rotateX(Math.PI / 2);
    this.grappleClawMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    this.grappleClaw = new THREE.Mesh(this.grappleClawGeo, this.grappleClawMat);
    this.grappleClaw.visible = false;
    this.grappleClaw.renderOrder = 7;
    this.scene.add(this.grappleRope, this.grappleClaw);

    // 1. Billboard do jogador
    this.playerBillboard = this.createPooledBillboard(5);
    this.playerBillboard.sprite.scale.set(1.12, 1.24, 1);

    // Textura radial aditiva compartilhada para brilho de Loot Slime (Etapa C.5)
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 64;
    glowCanvas.height = 64;
    const gCtx = glowCanvas.getContext('2d')!;
    const gGrad = gCtx.createRadialGradient(32, 32, 3, 32, 32, 30);
    gGrad.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
    gGrad.addColorStop(0.42, 'rgba(192, 132, 252, 0.62)');
    gGrad.addColorStop(1, 'rgba(147, 51, 234, 0)');
    gCtx.fillStyle = gGrad;
    gCtx.fillRect(0, 0, 64, 64);
    this.lootGlowTex = new THREE.CanvasTexture(glowCanvas);
    this.lootGlowTex.colorSpace = THREE.SRGBColorSpace;

    // Texturas compartilhadas de Aura Elemental (Patch 5.3 Etapa 2 — 0 alocações por frame)
    const makeAuraBadgeTex = (icon: string, bg: string, border: string): THREE.CanvasTexture => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = bg;
      ctx.strokeStyle = border;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(32, 32, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '32px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(icon, 32, 34);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };
    const auraTexMap = {} as Record<ElementType | 'frozen', THREE.CanvasTexture>;
    for (const el of ALL_ELEMENTS) {
      const m = ELEMENT_META[el];
      auraTexMap[el] = makeAuraBadgeTex(m.icon, m.badgeBg, m.borderColor);
    }
    auraTexMap.frozen = makeAuraBadgeTex('🧊', 'rgba(22, 78, 99, 0.94)', '#67e8f9');
    this.elementAuraTextures = auraTexMap;

    // 2. Pool de Mobs (com barras de HP, brilho e ícone de Aura Elemental)
    for (let i = 0; i < this.maxMobs; i++) {
      const bb = this.createPooledBillboard(4);
      const hpBg = new THREE.Mesh(this.hpBgGeo, this.hpBgMat);
      const hpFill = new THREE.Mesh(this.hpFillGeo, this.hpFillMat);
      const glowMat = new THREE.SpriteMaterial({
        map: this.lootGlowTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const glow = new THREE.Sprite(glowMat);
      const auraMat = new THREE.SpriteMaterial({
        map: this.elementAuraTextures.fire,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      });
      const auraSprite = new THREE.Sprite(auraMat);
      auraSprite.scale.set(0.42, 0.42, 1);
      hpBg.visible = false;
      hpFill.visible = false;
      glow.visible = false;
      auraSprite.visible = false;
      hpBg.renderOrder = 8;
      hpFill.renderOrder = 9;
      glow.renderOrder = 3;
      auraSprite.renderOrder = 10;
      this.scene.add(hpBg, hpFill, glow, auraSprite);
      this.mobPool.push({ ...bb, hpBg, hpFill, glow, auraSprite });
    }

    // 3. Pool de NPCs (comerciantes, habitantes, emissários e mercenários)
    for (let i = 0; i < this.maxNpcs; i++) {
      this.npcPool.push(this.createPooledBillboard(4));
    }
    for (let i = 0; i < this.maxAllies; i++) {
      const hpBg = new THREE.Mesh(this.hpBgGeo, this.hpBgMat);
      const hpFill = new THREE.Mesh(this.hpFillGeo, this.allyHpFillMat);
      hpBg.visible = false;
      hpFill.visible = false;
      hpBg.renderOrder = 8;
      hpFill.renderOrder = 9;
      this.scene.add(hpBg, hpFill);
      this.allyHpPool.push({ hpBg, hpFill });
    }

    // 4. Pool de Loots / Itens no chão
    for (let i = 0; i < this.maxLoots; i++) {
      const bb = this.createPooledBillboard(4);
      bb.shadow.scale.setScalar(0.72);
      this.lootPool.push(bb);
    }

    // 5. Pool de Projéteis & Efeitos 2D animados
    for (let i = 0; i < this.maxProjectiles; i++) {
      const slotTex = createPooledSpriteSlotTexture();
      const mat = new THREE.SpriteMaterial({
        map: slotTex,
        transparent: true,
        alphaTest: 0.1,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 7;
      this.scene.add(sprite);
      this.projectilePool.push({ sprite, slotTex });
    }

    // 5.5. Partículas de Faísca de Combate (THREE.Points com alocação zero por frame)
    this.sparkPositions = new Float32Array(this.maxSparks * 3);
    this.sparkColors = new Float32Array(this.maxSparks * 3);
    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    this.sparkGeo.setAttribute('color', new THREE.BufferAttribute(this.sparkColors, 3));
    this.sparkGeo.setDrawRange(0, 0);
    this.sparkMat = new THREE.PointsMaterial({
      size: 0.24,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.sparkPoints = new THREE.Points(this.sparkGeo, this.sparkMat);
    this.sparkPoints.frustumCulled = false;
    this.sparkPoints.renderOrder = 11;
    this.scene.add(this.sparkPoints);

    // 6. Pool de Textos Flutuantes (-dano, CRIT, LOOT+)
    for (let i = 0; i < this.maxFloatingTexts; i++) {
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 48;
      const tCtx = c.getContext('2d')!;
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 10;
      sprite.scale.set(1.6, 0.48, 1);
      this.scene.add(sprite);
      this.floatingTextPool.push({ sprite, canvas: c, ctx: tCtx, tex, lastSig: '' });
    }

    this.resize(width, height);
    this.applyCameraTransform();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private createPooledBillboard(renderOrder: number): PooledBillboard {
    const slotTex = createPooledSpriteSlotTexture();
    const mat = new THREE.SpriteMaterial({
      map: slotTex,
      transparent: true,
      alphaTest: 0.15,
    });
    const sprite = new THREE.Sprite(mat);
    // Pivô exatamente nos pés (base central) para que billboards 32x32 não flutuem no modo lateral do Poço
    sprite.center.set(0.5, 0);
    sprite.visible = false;
    sprite.renderOrder = renderOrder;
    this.scene.add(sprite);

    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    shadow.visible = false;
    shadow.renderOrder = 2;
    this.scene.add(shadow);

    return { sprite, slotTex, shadow };
  }

  private initPostProcessing(width: number, height: number) {
    try {
      const composer = new EffectComposer(this.renderer);
      const renderPass = new RenderPass(this.scene, this.camera);
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.26, // intensidade suave e seletiva apenas para emissivos reais
        0.30, // raio compacto sem halo difuso no solo
        1.18  // threshold acima da radiância difusa de neve/areia para evitar chão de LED
      );
      const outputPass = new OutputPass();
      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      composer.addPass(outputPass);
      composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      composer.setSize(width, height);
      this.composer = composer;
      this.renderPass = renderPass;
      this.bloomPass = bloomPass;
    } catch (err) {
      console.warn('[Renderer25D] Falha ao iniciar EffectComposer, usando render direto:', err);
      this.composer = null;
      this.renderPass = null;
      this.bloomPass = null;
    }
  }

  private updateCameraOffsetsFromYaw() {
    const yaw = this.camBaseYawRad + this.currentYawRad;
    this.camOffsetX = Math.sin(yaw) * this.camRadiusXZ;
    this.camOffsetZ = Math.cos(yaw) * this.camRadiusXZ;
  }

  private updateCameraProjection() {
    this.camera.left = -this.frustumHalfHeight * this.lastAspect;
    this.camera.right = this.frustumHalfHeight * this.lastAspect;
    this.camera.top = this.frustumHalfHeight;
    this.camera.bottom = -this.frustumHalfHeight;
    this.camera.updateProjectionMatrix();

    this.perspCamera.aspect = this.lastAspect;
    this.perspCamera.updateProjectionMatrix();
  }

  public adjustZoom(delta: number) {
    // Patch 5.1 Etapa E.3: Zoom fixo enquanto no modo lateral de O Poço
    if (this.isLateralMode) return;
    const cfg = getRender25DConfig();
    setRender25DConfig({ cameraZoom: clampCameraZoom(cfg.cameraZoom + delta) });
  }

  public rotateCamera(stepDelta: number) {
    if (this.isLateralMode) return;
    const cfg = getRender25DConfig();
    setRender25DConfig({ cameraYawStep: normalizeYawStep(cfg.cameraYawStep + stepDelta) });
  }

  public resetCamera() {
    setRender25DConfig({ cameraZoom: 1.0, cameraYawStep: 0 });
  }

  public syncVisualConfig() {
    const cfg = getRender25DConfig();
    const wantShadows = !this.isSoftwareGl && cfg.shadowsEnabled;
    if (wantShadows !== this.activeShadowsEnabled) {
      this.activeShadowsEnabled = wantShadows;
      this.renderer.shadowMap.enabled = wantShadows;
      this.renderer.shadowMap.needsUpdate = true;
      this.lighting.setShadowsEnabled(wantShadows);
    }
  }

  public resize(width: number, height: number) {
    if (width <= 0 || height <= 0) return;
    this.renderer.setSize(width, height, false);
    this.lastAspect = width / height;
    this.updateCameraProjection();
    if (this.composer) {
      this.composer.setSize(width, height);
      this.bloomPass?.setSize(width, height);
    }
  }

  public snapCamera(player: Player) {
    const inWell = player.dungeonFloor > 0 && !!player.activeWellId;
    this.focusX = player.renderX + 0.5;
    this.focusZ = player.renderY + 0.5;
    this.perspFocusY = -player.renderY - 0.5;
    this.wasInWellDungeon = inWell;
    this.isLateralMode = inWell;
    this.cameraX = this.focusX * this.tileSize;
    this.cameraY = this.focusZ * this.tileSize;
  }

  public updateCamera(player: Player, dt: number) {
    const safeDt = Math.min(0.1, Math.max(0.001, dt));
    const inWell = player.dungeonFloor > 0 && !!player.activeWellId;
    const targetX = player.renderX + 0.5;
    const targetZ = player.renderY + 0.5;

    if (inWell) {
      const targetLatY = -player.renderY - 0.5;
      if (!this.wasInWellDungeon) {
        this.focusX = targetX;
        this.perspFocusY = targetLatY;
        this.wasInWellDungeon = true;
      } else {
        // Patch 5.1 Etapa E.3: Lerp suave da câmera lateral nas salas 4x8 (acompanha quedas rápidas com segurança)
        const lambdaX = 8.5;
        const lambdaY = Math.abs(player.vy) > 9 ? 13 : 8.5;
        this.focusX = THREE.MathUtils.damp(this.focusX, targetX, lambdaX, safeDt);
        this.perspFocusY = THREE.MathUtils.damp(this.perspFocusY, targetLatY, lambdaY, safeDt);
      }
      this.cameraX = this.focusX * this.tileSize;
      this.cameraY = -this.perspFocusY * this.tileSize;
    } else {
      if (this.wasInWellDungeon) {
        this.focusX = targetX;
        this.focusZ = targetZ;
        this.wasInWellDungeon = false;
      } else {
        this.focusX = THREE.MathUtils.damp(this.focusX, targetX, 11, safeDt);
        this.focusZ = THREE.MathUtils.damp(this.focusZ, targetZ, 11, safeDt);
      }
      this.cameraX = this.focusX * this.tileSize;
      this.cameraY = this.focusZ * this.tileSize;
    }
  }

  private applyCameraTransform() {
    this.updateCameraOffsetsFromYaw();
    this.camera.position.set(
      this.focusX + this.camOffsetX,
      this.focusY + this.camOffsetY,
      this.focusZ + this.camOffsetZ
    );
    this.camera.lookAt(this.focusX, this.focusY, this.focusZ);
    this.camera.updateMatrixWorld();
  }

  public screenToTile(
    clientX: number,
    clientY: number,
    canvas: HTMLCanvasElement
  ): { tileX: number; tileY: number } | null {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    if (this.isLateralMode) {
      _raycaster.setFromCamera(_ndc, this.perspCamera);
      if (_raycaster.ray.intersectPlane(_lateralPlane, _planeHit)) {
        return {
          tileX: Math.floor(_planeHit.x),
          tileY: Math.floor(-_planeHit.y),
        };
      }
      return null;
    }

    _raycaster.setFromCamera(_ndc, this.camera);
    _groundPlane.set(THREE.Object3D.DEFAULT_UP, -this.focusY);

    if (_raycaster.ray.intersectPlane(_groundPlane, _planeHit)) {
      return {
        tileX: Math.floor(_planeHit.x),
        tileY: Math.floor(_planeHit.z),
      };
    }
    return null;
  }

  public update(player: Player, world: WorldManager, dt: number, isNight?: boolean) {
    const pz = player.z ?? 0;
    const bFloor = player.buildingFloor ?? 0;
    const isInWellDungeon = world.activeDungeonFloor > 0 && !!world.activeWellId;

    if (isInWellDungeon) {
      this.PlayerAuraLight.position.set(
        player.renderX + 0.5,
        -player.renderY - 0.35,
        2.1
      );
    } else {
      const surfaceY = getSurfaceY(world, player.renderX, player.renderY, pz, bFloor);
      this.PlayerAuraLight.position.set(
        player.renderX + 0.5,
        surfaceY + (bFloor > 0 ? 2.0 : 1.45),
        player.renderY + 0.5
      );
    }

    const biomeInfo = world.getBiomeInfo(player.renderX, player.renderY, pz);
    const mappedHex = BIOME_AURA_COLORS[biomeInfo.id];
    if (mappedHex !== undefined) {
      _auraTargetColor.setHex(mappedHex);
    } else if (biomeInfo.primaryColor) {
      _auraTargetColor.set(biomeInfo.primaryColor).lerp(_auraWhite, 0.35);
    } else {
      _auraTargetColor.setHex(0xfbbf24);
    }

    const targetIntensity = isInWellDungeon
      ? 4.2
      : pz < 0
      ? 3.8
      : bFloor > 0
      ? 3.0
      : isNight
      ? 3.4
      : 1.35;
    const targetDistance = isInWellDungeon ? 14.5 : pz < 0 || isNight ? 11.5 : 9.0;

    const alpha = Math.min(1, Math.max(0.06, dt * 6));
    this.PlayerAuraLight.color.lerp(_auraTargetColor, alpha);
    this.PlayerAuraLight.intensity = THREE.MathUtils.lerp(
      this.PlayerAuraLight.intensity,
      targetIntensity,
      alpha
    );
    this.PlayerAuraLight.distance = THREE.MathUtils.lerp(
      this.PlayerAuraLight.distance,
      targetDistance,
      alpha
    );
  }

  public render(
    world: WorldManager,
    player: Player,
    mobManager: MobManager,
    combatManager: CombatManager,
    harvestingManager: HarvestingManager,
    buildingManager: BuildingManager,
    farmingManager: FarmingManager,
    worldTimeSec: number,
    gameTime: number,
    npcManager?: NpcManager,
    buildingPreview?: { tileX: number; tileY: number; isValid: boolean; structureType: string; isDemolish?: boolean } | null,
    housingManager?: HousingManager,
    worldEventManager?: WorldEventManager,
    weather?: WeatherSnapshot,
    ecosystem?: EcosystemManager,
    isNight?: boolean,
    ambientNpcManager?: AmbientNpcManager,
    mercenaryManager?: MercenaryManager
  ) {
    const nowMs = performance.now();
    const dt = Math.min(0.1, Math.max(0.001, (nowMs - this.lastRenderTimeMs) / 1000));
    this.lastRenderTimeMs = nowMs;

    const pz = player.z ?? 0;
    const bFloor = player.buildingFloor ?? 0;
    const cfg = getRender25DConfig();

    // Sincroniza toggle dinâmico de sombras
    const wantShadows = !this.isSoftwareGl && cfg.shadowsEnabled;
    if (wantShadows !== this.activeShadowsEnabled) {
      this.activeShadowsEnabled = wantShadows;
      this.renderer.shadowMap.enabled = wantShadows;
      this.renderer.shadowMap.needsUpdate = true;
      this.lighting.setShadowsEnabled(wantShadows);
    }

    const isInWellDungeon = world.activeDungeonFloor > 0 && !!world.activeWellId;
    this.isLateralMode = isInWellDungeon;

    // Câmera dinâmica: Perspectiva lateral pura com Lerp suave e Zoom Fixo em O Poço; Orthographic Top-Down no Overworld
    const zoom = clampCameraZoom(cfg.cameraZoom);
    const targetHalfHeight = this.baseFrustumHalfHeight / zoom;
    if (!isInWellDungeon && Math.abs(targetHalfHeight - this.frustumHalfHeight) > 0.0005) {
      this.frustumHalfHeight = THREE.MathUtils.damp(this.frustumHalfHeight, targetHalfHeight, 12, dt);
      this.updateCameraProjection();
    }

    let shakeWorldX = 0;
    let shakeWorldY = 0;
    if (this.shakeRemainingSec > 0) {
      this.shakeRemainingSec = Math.max(0, this.shakeRemainingSec - dt);
      const decay = this.shakeDurationSec > 0 ? this.shakeRemainingSec / this.shakeDurationSec : 0;
      const mag = this.shakeIntensity * decay * 0.032;
      shakeWorldX = (Math.random() * 2 - 1) * mag;
      shakeWorldY = (Math.random() * 2 - 1) * mag;
      if (this.shakeRemainingSec <= 0) {
        this.shakeIntensity = 0;
      }
    }

    const targetElevY = getSurfaceY(world, player.renderX, player.renderY, pz, bFloor);
    const dimensionChanged = isInWellDungeon !== this.wasInWellDungeon;
    if (dimensionChanged) {
      // Limpa vínculos de billboards e efeitos transitórios da câmera anterior (Isométrica <-> Side-Scroll)
      this.mobSlotByUid.clear();
      for (const m of this.mobPool) {
        m.boundUid = undefined;
        m.sprite.visible = false;
        m.sprite.material.rotation = 0;
        m.sprite.material.color.setHex(0xffffff);
        m.shadow.visible = false;
        m.hpBg.visible = false;
        m.hpFill.visible = false;
        m.glow.visible = false;
        m.auraSprite.visible = false;
      }
      for (const n of this.npcPool) {
        n.sprite.visible = false;
        n.shadow.visible = false;
      }
      for (const l of this.lootPool) {
        l.sprite.visible = false;
        l.shadow.visible = false;
      }
      for (const p of this.projectilePool) {
        p.sprite.visible = false;
      }
      for (const ft of this.floatingTextPool) {
        ft.sprite.visible = false;
      }
      this.targetRing.visible = false;
      this.telegraphRing.visible = false;
      this.telegraphFill.visible = false;
      this.grappleRope.visible = false;
      this.grappleClaw.visible = false;
      this.sparkGeo.setDrawRange(0, 0);
    }

    if (isInWellDungeon) {
      if (Math.abs(this.perspCamera.fov - this.lateralFixedFov) > 0.01) {
        this.perspCamera.fov = this.lateralFixedFov;
        this.perspCamera.updateProjectionMatrix();
      }
      if (dimensionChanged) {
        this.focusX = player.renderX + 0.5;
        this.perspFocusY = -player.renderY - 0.5;
      }
      this.perspCamera.position.set(
        this.focusX + shakeWorldX,
        this.perspFocusY + 0.35 + shakeWorldY,
        this.lateralFixedDistZ
      );
      this.perspCamera.lookAt(this.focusX + shakeWorldX, this.perspFocusY + 0.35 + shakeWorldY, 0);
      this.perspCamera.updateMatrixWorld();
    } else {
      if (dimensionChanged) {
        this.focusX = player.renderX + 0.5;
        this.focusZ = player.renderY + 0.5;
        this.focusY = targetElevY;
      }
      const TWO_PI = Math.PI * 2;
      const targetYaw = normalizeYawStep(cfg.cameraYawStep) * (Math.PI / 4);
      const yawDiff = ((((targetYaw - this.currentYawRad + Math.PI) % TWO_PI) + TWO_PI) % TWO_PI) - Math.PI;
      if (Math.abs(yawDiff) > 0.0004) {
        this.currentYawRad += yawDiff * (1 - Math.exp(-10 * dt));
      } else {
        this.currentYawRad = targetYaw;
      }
      this.focusY = THREE.MathUtils.damp(this.focusY, targetElevY, 9, dt);
      this.applyCameraTransform();
      if (shakeWorldX !== 0 || shakeWorldY !== 0) {
        this.camera.position.x += shakeWorldX;
        this.camera.position.z += shakeWorldY;
        this.camera.updateMatrixWorld();
      }
    }
    this.wasInWellDungeon = isInWellDungeon;

    const activeCamera: THREE.Camera = isInWellDungeon ? this.perspCamera : this.camera;
    if (this.renderPass) {
      this.renderPass.camera = activeCamera;
    }

    // Compensa direção dos billboards 8-dir conforme ângulo da câmera
    const camYawStepOffset = isInWellDungeon
      ? 0
      : ((Math.round(this.currentYawRad / (Math.PI / 4)) % 8) + 8) % 8;

    // 1. Terreno 3D setorial + Frustum Culling agressivo + animações procedurais
    const effectiveRadius = isInWellDungeon ? Math.max(2, cfg.sectorRadius) : cfg.sectorRadius;
    this.terrain.update(
      world,
      harvestingManager,
      buildingManager,
      farmingManager,
      player.tileX,
      player.tileY,
      pz,
      bFloor,
      effectiveRadius,
      player.activeBuildingId ?? null
    );
    this.terrain.applyFrustumCulling(activeCamera);
    this.terrain.animate(gameTime, dt, buildingManager, weather);

    // 2. Luzes próximas (tochas, postes, cristais, fogueiras, interiores, eventos & incêndios)
    this.lightSampleBuf.length = 0;
    const worldLights = world.getLightsNear(player.tileX, player.tileY, 18, pz);
    for (let i = 0; i < worldLights.length && this.lightSampleBuf.length < 4; i++) {
      const l = worldLights[i];
      if (isInWellDungeon) {
        this.lightSampleBuf.push({
          x: l.x + 0.5,
          y: 1.5,
          zHeight: -l.y - 0.5,
          color: l.color,
          intensity: 4.0,
          distance: 9.5,
        });
      } else {
        const ly = getSurfaceY(world, l.x, l.y, pz, bFloor);
        this.lightSampleBuf.push({
          x: l.x + 0.5,
          y: l.y + 0.5,
          zHeight: ly + 1.15,
          color: l.color,
          intensity: isNight || pz < 0 ? 4.2 : 1.4,
          distance: 9.5,
        });
      }
    }
    // Atualiza PlayerAuraLight seguindo o jogador e adaptando a cor ao bioma atual
    this.update(player, world, dt, isNight);

    // 2.5 Paridade de Mundo 2.5D: Incêndios, Propriedades Compráveis e Eventos Mundiais (Overworld apenas)
    if (!isInWellDungeon) {
      this.worldProps.update(
        world,
        player,
        gameTime,
        housingManager,
        worldEventManager,
        ecosystem,
        this.lightSampleBuf
      );
      this.worldProps.root.visible = true;
    } else {
      this.worldProps.root.visible = false;
    }

    // C.5: Luz pontual dourada ao redor de Loot Slimes presos na sala
    for (const mob of mobManager.mobs.values()) {
      if (!mob.isLootSlime) continue;
      if ((mob.wellId ?? null) !== (player.activeWellId ?? null)) continue;
      if ((mob.dungeonFloor ?? 0) !== player.dungeonFloor) continue;
      if ((mob.z ?? 0) !== pz || (mob.buildingFloor ?? 0) !== bFloor) continue;
      if (Math.hypot(mob.renderX - player.renderX, mob.renderY - player.renderY) > 26) continue;
      this.lightSampleBuf.push({
        x: mob.renderX + 0.5,
        y: isInWellDungeon ? 0.25 : mob.renderY + 0.5,
        zHeight: isInWellDungeon ? -mob.renderY - 0.5 : getSurfaceY(world, mob.renderX, mob.renderY, pz, bFloor) + 0.8,
        color: '#fde047',
        intensity: 3.4,
        distance: 8.5,
      });
    }
    if (mercenaryManager) {
      for (const merc of mercenaryManager.mercenaries.values()) {
        if (!merc.hired || merc.incapacitated || !merc.def.emitsCaveLight) continue;
        if ((merc.wellId ?? null) !== (player.activeWellId ?? null)) continue;
        if ((merc.dungeonFloor ?? 0) !== player.dungeonFloor) continue;
        if ((merc.z ?? 0) !== pz) continue;
        this.lightSampleBuf.push({
          x: merc.renderX + 0.5,
          y: isInWellDungeon ? 1.4 : merc.renderY + 0.5,
          zHeight: isInWellDungeon ? -merc.renderY - 0.35 : getSurfaceY(world, merc.renderX, merc.renderY, pz, bFloor) + 1.1,
          color: '#fb923c',
          intensity: 2.8,
          distance: 9.0,
        });
      }
    }

    const dBiome = isInWellDungeon ? getDungeonBiomeForFloor(world.activeDungeonFloor) : null;
    const dLight = isInWellDungeon ? getDungeonLightingState(world.activeDungeonFloor, worldTimeSec) : null;
    const lightFocusY = isInWellDungeon ? this.perspFocusY : this.focusY;
    const lightFocusZ = isInWellDungeon ? 0 : this.focusZ;
    this.lighting.update(
      this.focusX,
      lightFocusY,
      lightFocusZ,
      worldTimeSec,
      pz,
      weather,
      this.lightSampleBuf,
      dt,
      dBiome && dLight
        ? {
            abyssFogHex: dBiome.abyssFogHex,
            skyHex: dBiome.skyHex,
            floor: world.activeDungeonFloor,
            lightingMode: dLight.mode,
            isNight: dLight.isNight,
            fogDensity: dLight.fogDensity,
          }
        : null
    );
    this.parallaxManager.update(
      activeCamera.position,
      isInWellDungeon,
      dBiome?.floorColor
    );
    this.weatherParticles.update(
      this.focusX,
      lightFocusY,
      lightFocusZ,
      dt,
      gameTime,
      isInWellDungeon ? -1 : pz,
      weather,
      isNight
    );

    // 3. Billboard 2D do Jogador (2 direções lateral flipadas em O Poço; 8 direções no Overworld)
    const targetMob: MobInstance | null = combatManager.targetMobUid
      ? mobManager.mobs.get(combatManager.targetMobUid) ?? null
      : null;
    if (isInWellDungeon) {
      const playerReady = this.spriteBank.bindPlayerLateral(this.playerBillboard, player, gameTime);
      const latFeetY = -player.renderY - 1.0;
      const playerBob = player.isMoving && player.isGrounded ? (player.walkStepFrame === 1 ? 0.05 : 0.01) : 0;
      this.playerBillboard.sprite.visible = playerReady;
      this.playerBillboard.sprite.position.set(
        player.renderX + 0.5,
        latFeetY + playerBob,
        0.14
      );
      this.playerBillboard.shadow.visible = player.isGrounded;
      this.playerBillboard.shadow.position.set(
        player.renderX + 0.5,
        latFeetY + 0.02,
        0.14
      );
    } else {
      const rawPlayerDir8 = resolvePlayerDir8(player, targetMob);
      const playerDir8 = (((rawPlayerDir8 - camYawStepOffset) % 8 + 8) % 8) as Dir8;
      const playerReady = this.spriteBank.bindPlayer(this.playerBillboard, player, playerDir8, gameTime);
      const playerBob = player.isMoving ? (player.walkStepFrame === 1 ? 0.07 : 0.015) : 0;
      this.playerBillboard.sprite.visible = playerReady;
      this.playerBillboard.sprite.position.set(
        player.renderX + 0.5,
        targetElevY + playerBob,
        player.renderY + 0.5
      );
      this.playerBillboard.shadow.visible = true;
      this.playerBillboard.shadow.position.set(
        player.renderX + 0.5,
        targetElevY + 0.02,
        player.renderY + 0.5
      );
    }

    // 3.5 Cabo 3D do Grappling Hook em voo (A.5 + Patch 5.2 B.2: ancora exata na face do bloco sólido)
    if (player.grappleAnim && player.grappleAnim.active) {
      const gx0 = player.renderX + 0.5;
      const gy0 = isInWellDungeon ? -player.renderY - 0.45 : targetElevY + 0.55;
      const gz0 = isInWellDungeon ? 0.15 : player.renderY + 0.5;
      const hx = player.grappleAnim.hookX ?? player.grappleAnim.targetX + 0.5;
      const hy = player.grappleAnim.hookY ?? player.grappleAnim.targetY + 0.5;
      const gx1 = hx;
      const gy1 = isInWellDungeon ? -hy : targetElevY + 0.28;
      const gz1 = isInWellDungeon ? 0.15 : hy;
      const dist = Math.max(0.05, Math.hypot(gx1 - gx0, gy1 - gy0, gz1 - gz0));
      this.grappleRope.visible = true;
      this.grappleRope.position.set((gx0 + gx1) * 0.5, (gy0 + gy1) * 0.5, (gz0 + gz1) * 0.5);
      this.grappleRope.scale.set(1, 1, dist);
      this.grappleRope.lookAt(gx1, gy1, gz1);

      this.grappleClaw.visible = true;
      this.grappleClaw.position.set(gx1, gy1, gz1);
      this.grappleClaw.lookAt(gx1 + (gx1 - gx0), gy1 + (gy1 - gy0), gz1 + (gz1 - gz0));
    } else {
      this.grappleRope.visible = false;
      this.grappleClaw.visible = false;
    }

    // 4. Billboards de Mobs (8 direções, sombra, HP bar, anel de alvo e AoE telegraph)
    // Cada mob mantém seu próprio slot fixo por `uid` para evitar troca/reuso aleatório de textura WebGL.
    let targetRingShown = false;
    let telegraphShown = false;
    const combatNow = combatManager.combatNowSec > 0 ? combatManager.combatNowSec : worldTimeSec;

    const visibleMobs: Array<[string, MobInstance]> = [];
    const visibleUidSet = new Set<string>();
    for (const [uid, mob] of mobManager.mobs.entries()) {
      if (visibleMobs.length >= this.maxMobs) break;
      if ((mob.wellId ?? null) !== (player.activeWellId ?? null)) continue;
      if ((mob.dungeonFloor ?? 0) !== player.dungeonFloor) continue;
      if ((mob.z ?? 0) !== pz || (mob.buildingFloor ?? 0) !== bFloor) continue;
      if (Math.hypot(mob.renderX - player.renderX, mob.renderY - player.renderY) > 26) continue;
      visibleMobs.push([uid, mob]);
      visibleUidSet.add(uid);
    }

    // Libera slots de mobs que saíram do alcance, mudaram de andar ou morreram
    for (const [uid, slotIdx] of Array.from(this.mobSlotByUid.entries())) {
      if (!visibleUidSet.has(uid)) {
        this.mobSlotByUid.delete(uid);
        const oldSlot = this.mobPool[slotIdx];
        oldSlot.boundUid = undefined;
        oldSlot.sprite.visible = false;
        oldSlot.sprite.material.rotation = 0;
        oldSlot.sprite.material.color.setHex(0xffffff);
        oldSlot.shadow.visible = false;
        oldSlot.hpBg.visible = false;
        oldSlot.hpFill.visible = false;
        oldSlot.glow.visible = false;
        oldSlot.auraSprite.visible = false;
      }
    }

    for (const [uid, mob] of visibleMobs) {
      let slotIdx = this.mobSlotByUid.get(uid);
      if (slotIdx === undefined) {
        // Prefere reutilizar um slot livre que já possui a mesma espécie (`boundMobId === mob.mobId`)
        let preferredIdx = -1;
        let fallbackIdx = -1;
        for (let i = 0; i < this.mobPool.length; i++) {
          if (this.mobPool[i].boundUid !== undefined) continue;
          if (fallbackIdx === -1) fallbackIdx = i;
          if (this.mobPool[i].boundMobId === mob.mobId) {
            preferredIdx = i;
            break;
          }
        }
        slotIdx = preferredIdx !== -1 ? preferredIdx : fallbackIdx;
        if (slotIdx === -1) break;
        this.mobSlotByUid.set(uid, slotIdx);
        this.mobPool[slotIdx].boundUid = uid;
      }

      const slot = this.mobPool[slotIdx];
      slot.boundMobId = mob.mobId;

      const my = isInWellDungeon ? -mob.renderY - 1.0 : getSurfaceY(world, mob.renderX, mob.renderY, pz, bFloor);
      const mz = isInWellDungeon ? 0.12 : mob.renderY + 0.5;
      const rawDir8 = isInWellDungeon
        ? ((mob.isMoving ? mob.targetTileX - mob.startTileX < 0 : player.renderX < mob.renderX) ? 6 : 2) as Dir8
        : resolveMobDir8(mob, player);
      const dir8 = (((rawDir8 - camYawStepOffset) % 8 + 8) % 8) as Dir8;
      const spriteReady = this.spriteBank.bindMob(slot, mob, dir8, gameTime);

      const isHitFlashing = (mob.hitFlashUntilSec ?? 0) > combatNow;
      const scale = (mob.def.isBoss ? 1.55 : 0.98) * (isHitFlashing ? 1.12 : 1.0);
      const bob = mob.isMoving ? Math.abs(Math.sin(gameTime * 9 + mob.tileX)) * 0.05 : 0;
      const wallOffsetX = isInWellDungeon && mob.isClimbingWall ? (mob.climbWallSide || 1) * 0.14 : 0;
      slot.sprite.visible = spriteReady;
      slot.sprite.scale.set(scale, scale * 1.1, 1);
      slot.sprite.position.set(mob.renderX + 0.5 + wallOffsetX, my + bob + (isHitFlashing ? 0.06 : 0), mz);
      slot.sprite.material.rotation =
        isInWellDungeon && mob.isClimbingWall ? (mob.climbWallSide || 1) * 0.62 : 0;
      const sprMat = slot.sprite.material as THREE.SpriteMaterial;
      const isMobFrozen = (mob.frozenUntilSec ?? 0) > combatNow;
      if (isHitFlashing) {
        sprMat.color.setRGB(1.85, 1.75, 1.65);
      } else if (isMobFrozen) {
        sprMat.color.setHex(0x99f6e4);
      } else {
        sprMat.color.setHex(0xffffff);
      }

      if (mob.isLootSlime) {
        slot.glow.visible = true;
        slot.glow.position.set(mob.renderX + 0.5, my + 0.52 * scale + bob, mz - 0.02);
        const pulseScale = 1.65 + Math.sin(gameTime * 5) * 0.22;
        slot.glow.scale.set(pulseScale, pulseScale, 1);
        (slot.glow.material as THREE.SpriteMaterial).opacity = 0.78 + Math.sin(gameTime * 6) * 0.18;
      } else {
        slot.glow.visible = false;
      }

      slot.shadow.visible = !(isInWellDungeon && mob.isClimbingWall);
      slot.shadow.scale.setScalar(mob.def.isBoss ? 1.45 : 0.92);
      slot.shadow.position.set(mob.renderX + 0.5, my + 0.02, mz);

      const isTarget = uid === combatManager.targetMobUid;
      if (isTarget) {
        targetRingShown = true;
        this.targetRing.visible = true;
        this.targetRing.position.set(mob.renderX + 0.5, my + 0.03, mz);
        this.targetRing.scale.setScalar(mob.def.isBoss ? 1.55 : 1.0);
      }

      // Barra de HP quando ferido ou selecionado
      const hpRatio = Math.max(0, Math.min(1, mob.currentHp / Math.max(1, mob.def.maxHp)));
      const barY = my + 1.15 * scale;
      if (hpRatio < 0.99 || isTarget || mob.def.isBoss) {
        slot.hpBg.visible = true;
        slot.hpBg.position.set(mob.renderX + 0.5, barY, mz);
        slot.hpBg.quaternion.copy(activeCamera.quaternion);

        slot.hpFill.visible = hpRatio > 0.01;
        slot.hpFill.scale.set(Math.max(0.02, hpRatio), 1, 1);
        slot.hpFill.position.set(
          mob.renderX + 0.5 - (1 - hpRatio) * 0.39,
          barY,
          mz
        );
        slot.hpFill.quaternion.copy(activeCamera.quaternion);
      } else {
        slot.hpBg.visible = false;
        slot.hpFill.visible = false;
      }

      // Patch 5.3 Etapa 2: Ícone de Aura Elemental + tinta de Congelamento em 2.5D
      const auraKey: ElementType | 'frozen' | null = isMobFrozen
        ? 'frozen'
        : mob.elementalAura && combatNow < mob.elementalAura.expiresAtSec
        ? mob.elementalAura.element
        : null;
      if (auraKey) {
        const auraMat = slot.auraSprite.material as THREE.SpriteMaterial;
        const targetTex = this.elementAuraTextures[auraKey];
        if (auraMat.map !== targetTex) {
          auraMat.map = targetTex;
          auraMat.needsUpdate = true;
        }
        slot.auraSprite.visible = true;
        const auraBob = Math.sin(gameTime * 5 + mob.tileX) * 0.04;
        slot.auraSprite.position.set(mob.renderX + 0.5, barY + 0.28 + auraBob, mz);
      } else {
        slot.auraSprite.visible = false;
      }

      // Telegraph AoE de Chefe
      if (!telegraphShown && mob.telegraphStartWorldSec !== undefined && mob.telegraphDurationSec !== undefined) {
        const elapsed = Math.max(0, combatNow - mob.telegraphStartWorldSec);
        const duration = Math.max(0.2, mob.telegraphDurationSec);
        if (elapsed <= duration + 0.1) {
          telegraphShown = true;
          const progress = Math.min(1, Math.max(0.05, elapsed / duration));
          const tx = (mob.telegraphX ?? mob.tileX) + 0.5;
          const tzRaw = mob.telegraphY ?? mob.tileY;
          const tz = isInWellDungeon ? 0.12 : tzRaw + 0.5;
          const ty = isInWellDungeon
            ? -tzRaw - 0.96
            : getSurfaceY(world, tx, tz, pz, bFloor) + 0.04;
          const rad = mob.telegraphRadius ?? mob.def.aoeRadius ?? 2.5;
          this.telegraphRing.visible = true;
          this.telegraphRing.position.set(tx, ty, tz);
          this.telegraphRing.scale.setScalar(rad);

          this.telegraphFill.visible = true;
          this.telegraphFill.position.set(tx, ty, tz);
          this.telegraphFill.scale.setScalar(rad * progress);
          this.telegraphFillMat.color.set(mob.telegraphColor || '#ef4444');
        }
      }
    }
    if (!targetRingShown) this.targetRing.visible = false;
    if (!telegraphShown) {
      this.telegraphRing.visible = false;
      this.telegraphFill.visible = false;
    }

    // 5. Billboards de NPCs (Comerciantes e Habitantes Urbanos em 8 direções, isolados por dimensão)
    let npcIdx = 0;
    const activeWellId = player.activeWellId ?? null;
    const activeDungeonFloor = player.dungeonFloor ?? 0;
    if (npcManager && bFloor === 0) {
      for (const npc of npcManager.merchants.values()) {
        if (npcIdx >= this.maxNpcs) break;
        if ((npc.z ?? 0) !== pz) continue;
        if ((npc.wellId ?? null) !== activeWellId || (npc.dungeonFloor ?? 0) !== activeDungeonFloor) continue;
        const nx = npc.renderX ?? npc.tileX;
        const ny = npc.renderY ?? npc.tileY;
        if (Math.hypot(nx - player.renderX, ny - player.renderY) > 28) continue;

        const slot = this.npcPool[npcIdx++];
        const surfY = isInWellDungeon ? -ny - 1.0 : getSurfaceY(world, nx, ny, pz, bFloor);
        const nz = isInWellDungeon ? 0.12 : ny + 0.5;
        const rawDir8 = isInWellDungeon
          ? (player.renderX < nx ? 6 : 2) as Dir8
          : resolveNpcDir8(npc.isMoving, player.renderX - nx, player.renderY - ny, 'down');
        const dir8 = (((rawDir8 - camYawStepOffset) % 8 + 8) % 8) as Dir8;
        this.spriteBank.bindMerchant(slot, npc, dir8, gameTime);

        slot.sprite.visible = true;
        slot.sprite.scale.set(1.02, 1.14, 1);
        slot.sprite.position.set(nx + 0.5, surfY, nz);
        slot.shadow.visible = true;
        slot.shadow.position.set(nx + 0.5, surfY + 0.02, nz);
      }
    }
    if (ambientNpcManager && bFloor === 0) {
      for (const amb of ambientNpcManager.npcs.values()) {
        if (npcIdx >= this.maxNpcs) break;
        if ((amb.z ?? 0) !== pz) continue;
        if ((amb.wellId ?? null) !== activeWellId || (amb.dungeonFloor ?? 0) !== activeDungeonFloor) continue;
        if (Math.hypot(amb.renderX - player.renderX, amb.renderY - player.renderY) > 26) continue;

        const slot = this.npcPool[npcIdx++];
        const surfY = isInWellDungeon ? -amb.renderY - 1.0 : getSurfaceY(world, amb.renderX, amb.renderY, pz, 0);
        const az = isInWellDungeon ? 0.12 : amb.renderY + 0.5;
        const rawDir8 = isInWellDungeon
          ? ((amb.isMoving ? amb.targetTileX - amb.startTileX < 0 : amb.facing === 'left') ? 6 : 2) as Dir8
          : resolveNpcDir8(
              amb.isMoving,
              amb.targetTileX - amb.startTileX,
              amb.targetTileY - amb.startTileY,
              amb.facing
            );
        const dir8 = (((rawDir8 - camYawStepOffset) % 8 + 8) % 8) as Dir8;
        this.spriteBank.bindAmbientNpc(slot, amb, dir8, gameTime);

        const bob = amb.isMoving ? Math.abs(Math.sin(gameTime * 8 + amb.tileX)) * 0.04 : 0;
        slot.sprite.visible = true;
        slot.sprite.scale.set(0.95, 1.08, 1);
        slot.sprite.position.set(amb.renderX + 0.5, surfY + bob, az);
        slot.shadow.visible = true;
        slot.shadow.position.set(amb.renderX + 0.5, surfY + 0.02, az);
      }
    }
    if (!isInWellDungeon && pz === 0 && bFloor === 0) {
      const envoys = getActiveFactionEnvoys(world, player.renderX, player.renderY, pz);
      for (const envoy of envoys) {
        if (npcIdx >= this.maxNpcs) break;
        if (Math.hypot(envoy.tileX - player.renderX, envoy.tileY - player.renderY) > 28) continue;
        const slot = this.npcPool[npcIdx++];
        const surfY = getSurfaceY(world, envoy.tileX, envoy.tileY, pz, 0);
        const rawDir8 = resolveNpcDir8(false, player.renderX - envoy.tileX, player.renderY - envoy.tileY, 'down');
        const dir8 = (((rawDir8 - camYawStepOffset) % 8 + 8) % 8) as Dir8;
        this.spriteBank.bindFactionEnvoy(slot, envoy, dir8, gameTime);
        slot.sprite.visible = true;
        slot.sprite.scale.set(1.02, 1.14, 1);
        slot.sprite.position.set(envoy.tileX + 0.5, surfY, envoy.tileY + 0.5);
        slot.shadow.visible = true;
        slot.shadow.position.set(envoy.tileX + 0.5, surfY + 0.02, envoy.tileY + 0.5);
      }
    }
    let allyIdx = 0;
    if (mercenaryManager && bFloor === 0) {
      for (const merc of mercenaryManager.mercenaries.values()) {
        if (npcIdx >= this.maxNpcs) break;
        if ((merc.z ?? 0) !== pz) continue;
        if ((merc.wellId ?? null) !== activeWellId || (merc.dungeonFloor ?? 0) !== activeDungeonFloor) continue;
        if (Math.hypot(merc.renderX - player.renderX, merc.renderY - player.renderY) > 28) continue;

        const slot = this.npcPool[npcIdx++];
        const surfY = isInWellDungeon ? -merc.renderY - 1.0 : getSurfaceY(world, merc.renderX, merc.renderY, pz, 0);
        const mz = isInWellDungeon ? 0.13 : merc.renderY + 0.5;
        const rawDir8 = isInWellDungeon
          ? ((merc.facing === 'left' ? 6 : 2) as Dir8)
          : resolveNpcDir8(merc.isMoving, player.renderX - merc.renderX, player.renderY - merc.renderY, merc.facing);
        const dir8 = (((rawDir8 - camYawStepOffset) % 8 + 8) % 8) as Dir8;
        this.spriteBank.bindMercenary(slot, merc, dir8, gameTime);

        const bob = merc.isMoving ? Math.abs(Math.sin(gameTime * 9 + merc.tileX)) * 0.05 : 0;
        slot.sprite.visible = true;
        slot.sprite.scale.set(1.04, 1.16, 1);
        slot.sprite.position.set(merc.renderX + 0.5, surfY + bob, mz);
        slot.sprite.material.opacity = merc.incapacitated ? 0.45 : 1.0;
        slot.shadow.visible = !isInWellDungeon || merc.isGrounded;
        slot.shadow.position.set(merc.renderX + 0.5, surfY + 0.02, mz);

        if (merc.hired && allyIdx < this.maxAllies) {
          const hpSlot = this.allyHpPool[allyIdx++];
          const hpRatio = Math.max(0, Math.min(1, merc.hp / Math.max(1, merc.def.maxHp)));
          const barY = surfY + 1.24;
          hpSlot.hpBg.visible = true;
          hpSlot.hpBg.position.set(merc.renderX + 0.5, barY, mz);
          hpSlot.hpBg.quaternion.copy(activeCamera.quaternion);
          hpSlot.hpFill.visible = hpRatio > 0.01;
          hpSlot.hpFill.scale.set(Math.max(0.02, hpRatio), 1, 1);
          hpSlot.hpFill.position.set(merc.renderX + 0.5 - (1 - hpRatio) * 0.39, barY, mz);
          hpSlot.hpFill.quaternion.copy(activeCamera.quaternion);
        }
      }
    }
    for (let i = allyIdx; i < this.maxAllies; i++) {
      this.allyHpPool[i].hpBg.visible = false;
      this.allyHpPool[i].hpFill.visible = false;
    }
    for (let i = npcIdx; i < this.npcPool.length; i++) {
      this.npcPool[i].sprite.visible = false;
      this.npcPool[i].sprite.material.opacity = 1.0;
      this.npcPool[i].shadow.visible = false;
    }

    // 6. Espólios e Itens no Chão (Billboards flutuantes no Overworld e em O Poço)
    let lootIdx = 0;
    if (bFloor === 0) {
      for (const loot of combatManager.groundLoots) {
        if (lootIdx >= this.maxLoots) break;
        if ((loot.z ?? 0) !== pz) continue;
        if ((loot.wellId ?? null) !== (player.activeWellId ?? null)) continue;
        if ((loot.dungeonFloor ?? 0) !== player.dungeonFloor) continue;
        if (Math.hypot(loot.tileX - player.renderX, loot.tileY - player.renderY) > 26) continue;

        const slot = this.lootPool[lootIdx++];
        const surfY = isInWellDungeon ? -loot.tileY - 1.0 : getSurfaceY(world, loot.tileX, loot.tileY, pz, 0);
        const lz = isInWellDungeon ? 0.12 : loot.tileY + 0.5;
        const hover = loot.isPlayerCorpse ? 0 : Math.sin(gameTime * 3.5 + loot.tileX) * 0.05;
        const isRare = loot.items.some((it) => it.itemId.startsWith('skill_manual'));
        this.spriteBank.bindLoot(slot, loot.isPlayerCorpse, isRare, gameTime);

        slot.sprite.visible = true;
        slot.sprite.scale.set(0.78, 0.78, 1);
        slot.sprite.position.set(loot.tileX + 0.5, surfY + 0.05 + Math.max(0, hover), lz);
        slot.shadow.visible = true;
        slot.shadow.position.set(loot.tileX + 0.5, surfY + 0.02, lz);
      }
    }
    for (let i = lootIdx; i < this.lootPool.length; i++) {
      this.lootPool[i].sprite.visible = false;
      this.lootPool[i].shadow.visible = false;
    }

    // 7. Projéteis & Efeitos 2D Animados (físicos com gravidade em O Poço ou em arco no Overworld)
    let projIdx = 0;
    for (const proj of combatManager.projectiles) {
      if (projIdx >= this.maxProjectiles) break;
      if (proj.z !== pz) continue;
      const elapsed = Math.max(0, combatNow - proj.createdAt);
      const progress = Math.min(1, Math.max(0, elapsed / Math.max(0.05, proj.durationSec)));

      const slot = this.projectilePool[projIdx++];
      this.spriteBank.bindProjectile(slot, proj, progress);

      if (isInWellDungeon && proj.isGravityLateral && proj.x !== undefined && proj.y !== undefined) {
        slot.sprite.visible = true;
        slot.sprite.position.set(proj.x, -proj.y, 0.18);
      } else {
        const x = THREE.MathUtils.lerp(proj.startX, proj.targetX, progress) + 0.5;
        const arc = proj.kind === 'slash' || proj.kind === 'spark' ? 0 : Math.sin(progress * Math.PI) * 0.55;
        if (isInWellDungeon) {
          const y = -THREE.MathUtils.lerp(proj.startY, proj.targetY, progress) - 0.5 + arc;
          slot.sprite.visible = true;
          slot.sprite.position.set(x, y, 0.16);
        } else {
          const z = THREE.MathUtils.lerp(proj.startY, proj.targetY, progress) + 0.5;
          const baseY = getSurfaceY(world, x - 0.5, z - 0.5, pz, bFloor);
          slot.sprite.visible = true;
          slot.sprite.position.set(x, baseY + 0.65 + arc, z);
        }
      }
      const pScale = proj.kind === 'fireball' ? 0.92 : proj.kind === 'slash' ? 1.05 : 0.72;
      slot.sprite.scale.set(pScale, pScale, 1);
    }
    for (let i = projIdx; i < this.projectilePool.length; i++) {
      this.projectilePool[i].sprite.visible = false;
    }

    // 7.8. Partículas de Faísca de Combate (Patch 5.3 Etapa 4)
    const activeSparks = combatManager.sparks;
    const sparkCount = Math.min(this.maxSparks, activeSparks.length);
    if (sparkCount > 0) {
      for (let i = 0; i < sparkCount; i++) {
        const sp = activeSparks[i];
        const age = Math.max(0, combatNow - sp.createdAt);
        const fade = Math.max(0, 1 - age / Math.max(0.05, sp.lifeTimeSec));
        const idx3 = i * 3;
        if (isInWellDungeon) {
          this.sparkPositions[idx3] = sp.x;
          this.sparkPositions[idx3 + 1] = -sp.y;
          this.sparkPositions[idx3 + 2] = 0.26;
        } else {
          const baseY = getSurfaceY(world, sp.x - 0.5, sp.y - 0.5, pz, bFloor);
          this.sparkPositions[idx3] = sp.x;
          this.sparkPositions[idx3 + 1] = baseY + 0.55 + (1 - fade) * 0.45;
          this.sparkPositions[idx3 + 2] = sp.y;
        }
        this.tmpSparkColor.set(sp.color || '#facc15');
        this.sparkColors[idx3] = this.tmpSparkColor.r * fade;
        this.sparkColors[idx3 + 1] = this.tmpSparkColor.g * fade;
        this.sparkColors[idx3 + 2] = this.tmpSparkColor.b * fade;
      }
      this.sparkGeo.attributes.position.needsUpdate = true;
      this.sparkGeo.attributes.color.needsUpdate = true;
      this.sparkGeo.setDrawRange(0, sparkCount);
      this.sparkPoints.visible = true;
    } else {
      this.sparkGeo.setDrawRange(0, 0);
      this.sparkPoints.visible = false;
    }

    // 8. Textos Flutuantes de Dano / Cura / XP
    let txtIdx = 0;
    for (const ft of combatManager.floatingTexts) {
      if (txtIdx >= this.maxFloatingTexts) break;
      const elapsed = Math.max(0, combatNow - ft.createdAt);
      const progress = Math.min(1, Math.max(0, elapsed / Math.max(0.1, ft.lifeTimeSec)));

      const slot = this.floatingTextPool[txtIdx++];
      const isEmphasized =
        ft.text.includes('CRIT') ||
        ft.text.includes('★') ||
        ft.text.includes('!') ||
        ft.text.startsWith('⚡') ||
        ft.text.startsWith('🔥') ||
        ft.text.startsWith('❄️') ||
        ft.text.startsWith('🧊') ||
        ft.text.startsWith('🪨');
      const sig = `${ft.text}|${ft.color}`;
      if (slot.lastSig !== sig) {
        slot.lastSig = sig;
        const c = slot.ctx;
        c.clearRect(0, 0, slot.canvas.width, slot.canvas.height);
        c.font = isEmphasized ? '900 28px Tahoma, sans-serif' : 'bold 24px Tahoma, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = isEmphasized ? 6 : 5;
        c.strokeStyle = '#000000';
        c.strokeText(ft.text, slot.canvas.width / 2, slot.canvas.height / 2);
        c.fillStyle = ft.color || '#ffffff';
        c.fillText(ft.text, slot.canvas.width / 2, slot.canvas.height / 2);
        slot.tex.needsUpdate = true;
      }

      const pop = progress < 0.16 ? 1 + (1 - progress / 0.16) * (isEmphasized ? 0.36 : 0.18) : 1;
      const baseScale = isEmphasized ? 1.15 : 1.0;
      slot.sprite.scale.set(2.2 * baseScale * pop, 0.55 * baseScale * pop, 1);
      slot.sprite.visible = true;
      if (isInWellDungeon) {
        slot.sprite.position.set(ft.worldX, -ft.worldY + 0.25 + progress * 0.85, 0.25);
      } else {
        const fy = getSurfaceY(world, ft.worldX - 0.5, ft.worldY - 0.5, pz, bFloor);
        slot.sprite.position.set(ft.worldX, fy + 1.25 + progress * 0.85, ft.worldY);
      }
      slot.sprite.material.opacity = 1 - progress * 0.8;
    }
    for (let i = txtIdx; i < this.floatingTextPool.length; i++) {
      this.floatingTextPool[i].sprite.visible = false;
    }

    // 9. Preview de Construção
    if (buildingPreview) {
      this.previewBox.visible = true;
      if (isInWellDungeon) {
        this.previewBox.position.set(buildingPreview.tileX + 0.5, -buildingPreview.tileY - 1.0, 0);
      } else {
        const py = getSurfaceY(world, buildingPreview.tileX, buildingPreview.tileY, pz, bFloor);
        this.previewBox.position.set(buildingPreview.tileX + 0.5, py, buildingPreview.tileY + 0.5);
      }
      this.previewMat.color.setHex(
        buildingPreview.isDemolish
          ? 0xf43f5e
          : buildingPreview.isValid
          ? 0x22c55e
          : 0xef4444
      );
    } else {
      this.previewBox.visible = false;
    }

    // 10. Oclusão Dinâmica (Overworld apenas — árvores/paredes entre câmera e herói)
    if (!isInWellDungeon) {
      _playerOccPos.set(player.renderX + 0.5, targetElevY + 0.35, player.renderY + 0.5);
      _camOccDir.set(this.camOffsetX, this.camOffsetY, this.camOffsetZ).normalize();
      this.terrain.updateOcclusion(_playerOccPos, _camOccDir);
    }

    if (!this.isSoftwareGl && cfg.bloomEnabled && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, activeCamera);
    }
  }

  public dispose() {
    this.composer?.dispose();
    this.composer = null;
    this.bloomPass = null;
    this.worldProps.dispose();
    this.terrain.dispose();
    this.modelLoader.dispose();
    this.spriteBank.dispose();
    this.weatherParticles.dispose();
    this.parallaxManager.dispose(this.scene);
    this.scene.remove(this.PlayerAuraLight);
    this.lighting.dispose(this.scene);
    this.textures.dispose();
    this.envRenderTarget.dispose();

    this.shadowGeo.dispose();
    this.shadowMat.dispose();
    this.targetRingGeo.dispose();
    this.targetRingMat.dispose();
    this.telegraphRingGeo.dispose();
    this.telegraphFillGeo.dispose();
    this.telegraphRingMat.dispose();
    this.telegraphFillMat.dispose();
    this.hpBgGeo.dispose();
    this.hpFillGeo.dispose();
    this.hpBgMat.dispose();
    this.hpFillMat.dispose();
    this.allyHpFillMat.dispose();
    this.previewGeo.dispose();
    this.previewMat.dispose();
    this.grappleRopeGeo.dispose();
    this.grappleRopeMat.dispose();
    this.grappleClawGeo.dispose();
    this.grappleClawMat.dispose();

    this.playerBillboard.slotTex.dispose();
    this.playerBillboard.sprite.material.dispose();

    this.lootGlowTex.dispose();
    for (const tex of Object.values(this.elementAuraTextures)) {
      tex.dispose();
    }

    this.mobSlotByUid.clear();
    for (const m of this.mobPool) {
      m.slotTex.dispose();
      m.sprite.material.dispose();
      (m.glow.material as THREE.SpriteMaterial).dispose();
      (m.auraSprite.material as THREE.SpriteMaterial).dispose();
    }
    for (const n of this.npcPool) {
      n.slotTex.dispose();
      n.sprite.material.dispose();
    }
    for (const l of this.lootPool) {
      l.slotTex.dispose();
      l.sprite.material.dispose();
    }
    for (const p of this.projectilePool) {
      p.slotTex.dispose();
      p.sprite.material.dispose();
    }
    for (const ft of this.floatingTextPool) {
      ft.tex.dispose();
      ft.sprite.material.dispose();
    }
    this.sparkGeo.dispose();
    this.sparkMat.dispose();

    this.renderer.dispose();
    try {
      const gl = this.renderer.getContext();
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      // Silencioso: alguns ambientes já descartaram o contexto
    }
  }
}
