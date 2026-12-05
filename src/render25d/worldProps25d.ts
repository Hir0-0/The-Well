/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * worldProps25d.ts - Paridade completa de mundo em 2.5D (Etapa 8):
 * - Incêndios florestais ativos (`ecosystem.activeFires`) com chamas + brasas animadas;
 * - Propriedades imobiliárias compráveis (`housingManager.properties`) com placas, cercado sutil e camas 3D;
 * - Eventos mundiais físicos (`worldEventManager.activeEvent`): Veio Nobre de Gemas, Meteoro e Tenda Nômade.
 * Zero alocações por frame (pools fixos com descarte explícito em dispose()).
 */

import * as THREE from 'three';
import type { WorldManager } from '../renderCommon/game/world';
import type { Player } from '../renderCommon/game/player';
import type { HousingManager } from '../renderCommon/game/housingManager';
import type { WorldEventManager } from '../renderCommon/game/worldEventManager';
import type { EcosystemManager } from '../renderCommon/game/ecosystemManager';
import type { LocalPointLightSample } from './lighting25d';
import { getSurfaceY } from './terrainBuilder';
import {
  getActiveQuestBoards,
  getActiveUpgradeShops,
  getActivePublicBeds,
} from '../renderCommon/game/diegeticWorld';

interface PooledFireNode {
  group: THREE.Group;
  outerFlame: THREE.Mesh;
  innerFlame: THREE.Mesh;
  spark: THREE.Mesh;
}

interface PooledPropertySlot {
  signGroup: THREE.Group;
  boardMesh: THREE.Mesh;
  crestMesh: THREE.Mesh;
  bedGroup: THREE.Group;
  blanketMesh: THREE.Mesh;
  borderLine: THREE.LineLoop;
  borderGeo: THREE.BufferGeometry;
}

interface PooledQuestBoardSlot {
  group: THREE.Group;
  lanternMesh: THREE.Mesh;
}

interface PooledUpgradeStandSlot {
  group: THREE.Group;
  tankCore: THREE.Mesh;
}

export class WorldProps25D {
  public readonly root = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly firePool: PooledFireNode[] = [];
  private readonly propertyPool: PooledPropertySlot[] = [];
  private readonly boardPool: PooledQuestBoardSlot[] = [];
  private readonly upgradeStandPool: PooledUpgradeStandSlot[] = [];
  private readonly publicBedPool: THREE.Group[] = [];
  private readonly maxFires = 28;
  private readonly maxProperties = 8;
  private readonly maxBoards = 6;
  private readonly maxUpgradeStands = 4;
  private readonly maxPublicBeds = 6;

  // Grupos reutilizáveis para Eventos Mundiais ativos no terreno
  private readonly rareVeinGroup: THREE.Group;
  private readonly rareVeinAura: THREE.Mesh;
  private readonly meteorGroup: THREE.Group;
  private readonly meteorAura: THREE.Mesh;
  private readonly nomadTentGroup: THREE.Group;
  // Patch 5.2 Etapa C: Portal Físico da Fenda & Baú Exclusivo da Fenda (3D composto)
  private readonly riftPortalGroup: THREE.Group;
  private readonly riftOuterRing: THREE.Mesh;
  private readonly riftInnerVortex: THREE.Mesh;
  private readonly riftOrbitGroup: THREE.Group;
  private readonly riftPortalAura: THREE.Mesh;
  private readonly riftChestGroup: THREE.Group;
  private readonly riftChestHalo: THREE.Mesh;
  private readonly riftChestBodyGroup: THREE.Group;

  // Materiais compartilhados
  private readonly emberMat: THREE.MeshStandardMaterial;
  private readonly outerFlameMat: THREE.MeshStandardMaterial;
  private readonly innerFlameMat: THREE.MeshStandardMaterial;
  private readonly woodPostMat: THREE.MeshStandardMaterial;
  private readonly boardForSaleMat: THREE.MeshStandardMaterial;
  private readonly boardOwnedMat: THREE.MeshStandardMaterial;
  private readonly crestForSaleMat: THREE.MeshStandardMaterial;
  private readonly crestOwnedMat: THREE.MeshStandardMaterial;
  private readonly bedBlanketOwnedMat: THREE.MeshStandardMaterial;
  private readonly bedBlanketSaleMat: THREE.MeshStandardMaterial;
  private readonly pillowMat: THREE.MeshStandardMaterial;
  private readonly borderOwnedMat: THREE.LineBasicMaterial;
  private readonly borderSaleMat: THREE.LineBasicMaterial;
  private readonly darkRockMat: THREE.MeshStandardMaterial;
  private readonly rubyCrystalMat: THREE.MeshStandardMaterial;
  private readonly sapphireCrystalMat: THREE.MeshStandardMaterial;
  private readonly goldCrystalMat: THREE.MeshStandardMaterial;
  private readonly meteorCoreMat: THREE.MeshStandardMaterial;
  private readonly rareAuraMat: THREE.MeshBasicMaterial;
  private readonly meteorAuraMat: THREE.MeshBasicMaterial;
  private readonly tentPurpleMat: THREE.MeshStandardMaterial;
  private readonly tentGoldMat: THREE.MeshStandardMaterial;
  private readonly lanternGlowMat: THREE.MeshStandardMaterial;
  private readonly parchmentMat: THREE.MeshStandardMaterial;
  private readonly parchmentWarmMat: THREE.MeshStandardMaterial;
  private readonly roofWoodMat: THREE.MeshStandardMaterial;
  private readonly o2TankMat: THREE.MeshStandardMaterial;
  private readonly metalWorkMat: THREE.MeshStandardMaterial;
  private readonly publicBlanketMat: THREE.MeshStandardMaterial;
  private readonly riftObsidianMat: THREE.MeshStandardMaterial;
  private readonly riftGlowRingMat: THREE.MeshStandardMaterial;
  private readonly riftVortexMat: THREE.MeshBasicMaterial;
  private readonly riftCrystalMat: THREE.MeshStandardMaterial;
  private readonly riftAuraMat: THREE.MeshBasicMaterial;
  private readonly riftChestGoldMat: THREE.MeshStandardMaterial;

  constructor() {
    this.emberMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x451a03,
        emissive: 0xea580c,
        emissiveIntensity: 1.35,
        roughness: 0.75,
      })
    );
    this.outerFlameMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xf97316,
        emissiveIntensity: 2.2,
        roughness: 0.35,
        transparent: true,
        opacity: 0.9,
      })
    );
    this.innerFlameMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfde047,
        emissiveIntensity: 2.6,
        roughness: 0.2,
        transparent: true,
        opacity: 0.95,
      })
    );
    this.woodPostMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x6b3e1b, roughness: 0.88, metalness: 0.04 })
    );
    this.boardForSaleMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78 })
    );
    this.boardOwnedMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.72 })
    );
    this.crestForSaleMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.4,
        roughness: 0.35,
        metalness: 0.5,
      })
    );
    this.crestOwnedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x10b981,
        emissiveIntensity: 1.55,
        roughness: 0.3,
        metalness: 0.4,
      })
    );
    this.bedBlanketOwnedMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.82 })
    );
    this.bedBlanketSaleMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 })
    );
    this.pillowMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 })
    );
    this.borderOwnedMat = this.trackMat(
      new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.78 })
    );
    this.borderSaleMat = this.trackMat(
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 })
    );

    this.darkRockMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88, metalness: 0.1 })
    );
    this.rubyCrystalMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xe11d48,
        emissiveIntensity: 1.65,
        roughness: 0.25,
        metalness: 0.2,
      })
    );
    this.sapphireCrystalMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 1.75,
        roughness: 0.2,
        metalness: 0.2,
      })
    );
    this.goldCrystalMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xeab308,
        emissiveIntensity: 1.4,
        roughness: 0.3,
        metalness: 0.75,
      })
    );
    this.meteorCoreMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfb923c,
        emissive: 0xf97316,
        emissiveIntensity: 2.3,
        roughness: 0.35,
      })
    );
    this.rareAuraMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      })
    );
    this.meteorAuraMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      })
    );
    this.tentPurpleMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x6b21a8, roughness: 0.85 })
    );
    this.tentGoldMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.72 })
    );
    this.lanternGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfbbf24,
        emissiveIntensity: 1.9,
        roughness: 0.25,
      })
    );
    this.parchmentMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.9 })
    );
    this.parchmentWarmMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.88 })
    );
    this.roofWoodMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 })
    );
    this.o2TankMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 1.5,
        roughness: 0.25,
        metalness: 0.45,
      })
    );
    this.metalWorkMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.7 })
    );
    this.publicBlanketMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.82 })
    );
    this.riftObsidianMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e1b4b,
        emissive: 0x3b0764,
        emissiveIntensity: 0.45,
        roughness: 0.48,
        metalness: 0.45,
      })
    );
    this.riftGlowRingMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe879f9,
        emissive: 0xd946ef,
        emissiveIntensity: 2.35,
        roughness: 0.2,
        metalness: 0.35,
      })
    );
    this.riftVortexMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x7e22ce,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      })
    );
    this.riftCrystalMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf0abfc,
        emissive: 0xa855f7,
        emissiveIntensity: 2.0,
        roughness: 0.15,
        metalness: 0.3,
      })
    );
    this.riftAuraMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      })
    );
    this.riftChestGoldMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 1.0,
        roughness: 0.28,
        metalness: 0.82,
      })
    );

    // 1. Pool de Incêndios Florestais
    const emberBaseGeo = this.trackGeo(new THREE.CylinderGeometry(0.32, 0.38, 0.08, 8));
    const outerFlameGeo = this.trackGeo(new THREE.ConeGeometry(0.24, 0.78, 6));
    const innerFlameGeo = this.trackGeo(new THREE.ConeGeometry(0.13, 0.5, 6));
    const sparkGeo = this.trackGeo(new THREE.OctahedronGeometry(0.06, 0));

    for (let i = 0; i < this.maxFires; i++) {
      const group = new THREE.Group();
      const embers = new THREE.Mesh(emberBaseGeo, this.emberMat);
      embers.position.y = 0.04;
      const outerFlame = new THREE.Mesh(outerFlameGeo, this.outerFlameMat);
      outerFlame.position.y = 0.42;
      const innerFlame = new THREE.Mesh(innerFlameGeo, this.innerFlameMat);
      innerFlame.position.y = 0.32;
      const spark = new THREE.Mesh(sparkGeo, this.innerFlameMat);
      spark.position.y = 0.9;
      group.add(embers, outerFlame, innerFlame, spark);
      group.visible = false;
      this.root.add(group);
      this.firePool.push({ group, outerFlame, innerFlame, spark });
    }

    // 2. Pool de Propriedades Imobiliárias (Placa + Cama + Borda)
    const postGeo = this.trackGeo(new THREE.BoxGeometry(0.1, 0.62, 0.1));
    const boardGeo = this.trackGeo(new THREE.BoxGeometry(0.76, 0.34, 0.09));
    const crestGeo = this.trackGeo(new THREE.OctahedronGeometry(0.11, 0));
    const bedFrameGeo = this.trackGeo(new THREE.BoxGeometry(0.76, 0.22, 0.88));
    const bedHeadGeo = this.trackGeo(new THREE.BoxGeometry(0.78, 0.5, 0.1));
    const bedPillowGeo = this.trackGeo(new THREE.BoxGeometry(0.54, 0.09, 0.2));
    const bedBlanketGeo = this.trackGeo(new THREE.BoxGeometry(0.7, 0.12, 0.54));

    for (let i = 0; i < this.maxProperties; i++) {
      // Placa
      const signGroup = new THREE.Group();
      const post = new THREE.Mesh(postGeo, this.woodPostMat);
      post.position.y = 0.31;
      post.castShadow = true;
      const boardMesh = new THREE.Mesh(boardGeo, this.boardForSaleMat);
      boardMesh.position.y = 0.66;
      boardMesh.castShadow = true;
      const crestMesh = new THREE.Mesh(crestGeo, this.crestForSaleMat);
      crestMesh.position.y = 1.04;
      signGroup.add(post, boardMesh, crestMesh);
      signGroup.visible = false;

      // Cama de propriedade
      const bedGroup = new THREE.Group();
      const frame = new THREE.Mesh(bedFrameGeo, this.woodPostMat);
      frame.position.y = 0.13;
      frame.castShadow = true;
      frame.receiveShadow = true;
      const head = new THREE.Mesh(bedHeadGeo, this.woodPostMat);
      head.position.set(0, 0.28, -0.39);
      head.castShadow = true;
      const pillow = new THREE.Mesh(bedPillowGeo, this.pillowMat);
      pillow.position.set(0, 0.28, -0.22);
      const blanketMesh = new THREE.Mesh(bedBlanketGeo, this.bedBlanketSaleMat);
      blanketMesh.position.set(0, 0.28, 0.14);
      bedGroup.add(frame, head, pillow, blanketMesh);
      bedGroup.visible = false;

      // Borda sutil do lote
      const borderGeo = this.trackGeo(new THREE.BufferGeometry());
      borderGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
      const borderLine = new THREE.LineLoop(borderGeo, this.borderSaleMat);
      borderLine.visible = false;

      this.root.add(signGroup, bedGroup, borderLine);
      this.propertyPool.push({
        signGroup,
        boardMesh,
        crestMesh,
        bedGroup,
        blanketMesh,
        borderLine,
        borderGeo,
      });
    }

    // 3. Evento Mundial: Veio Nobre de Gemas
    this.rareVeinGroup = new THREE.Group();
    const veinAuraGeo = this.trackGeo(new THREE.RingGeometry(0.45, 0.85, 24));
    veinAuraGeo.rotateX(-Math.PI / 2);
    this.rareVeinAura = new THREE.Mesh(veinAuraGeo, this.rareAuraMat);
    this.rareVeinAura.position.y = 0.03;
    const rockBase = new THREE.Mesh(
      this.trackGeo(new THREE.DodecahedronGeometry(0.42, 0)),
      this.darkRockMat
    );
    rockBase.scale.set(1.2, 0.65, 1.15);
    rockBase.position.y = 0.2;
    rockBase.castShadow = true;
    const ruby = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.13, 0.68, 5)), this.rubyCrystalMat);
    ruby.position.set(-0.18, 0.48, 0.1);
    ruby.rotation.z = 0.26;
    const sapphire = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.15, 0.84, 6)), this.sapphireCrystalMat);
    sapphire.position.set(0.12, 0.56, -0.05);
    sapphire.rotation.z = -0.2;
    const goldCrystal = new THREE.Mesh(this.trackGeo(new THREE.OctahedronGeometry(0.16, 0)), this.goldCrystalMat);
    goldCrystal.position.set(0.02, 0.38, 0.22);
    this.rareVeinGroup.add(this.rareVeinAura, rockBase, ruby, sapphire, goldCrystal);
    this.rareVeinGroup.visible = false;
    this.root.add(this.rareVeinGroup);

    // 4. Evento Mundial: Queda de Meteoro
    this.meteorGroup = new THREE.Group();
    const mAuraGeo = this.trackGeo(new THREE.RingGeometry(0.5, 0.95, 24));
    mAuraGeo.rotateX(-Math.PI / 2);
    this.meteorAura = new THREE.Mesh(mAuraGeo, this.meteorAuraMat);
    this.meteorAura.position.y = 0.03;
    const crater = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.42, 0.12, 6, 12)),
      this.darkRockMat
    );
    crater.rotation.x = Math.PI / 2;
    crater.position.y = 0.08;
    const core = new THREE.Mesh(
      this.trackGeo(new THREE.DodecahedronGeometry(0.32, 0)),
      this.meteorCoreMat
    );
    core.position.y = 0.28;
    core.castShadow = true;
    this.meteorGroup.add(this.meteorAura, crater, core);

    // 4.5 Evento Mundial: Portal Físico da Fenda Dimensional (Patch 5.2 Etapa C)
    this.riftPortalGroup = new THREE.Group();
    const riftAuraGeo = this.trackGeo(new THREE.RingGeometry(0.62, 1.18, 28));
    riftAuraGeo.rotateX(-Math.PI / 2);
    this.riftPortalAura = new THREE.Mesh(riftAuraGeo, this.riftAuraMat);
    this.riftPortalAura.position.y = 0.04;

    const pedestalGeo = this.trackGeo(new THREE.CylinderGeometry(0.62, 0.78, 0.2, 8));
    const pedestal = new THREE.Mesh(pedestalGeo, this.riftObsidianMat);
    pedestal.position.y = 0.1;
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;

    const pillarGeo = this.trackGeo(new THREE.BoxGeometry(0.22, 1.48, 0.24));
    const leftPillar = new THREE.Mesh(pillarGeo, this.riftObsidianMat);
    leftPillar.position.set(-0.62, 0.84, 0);
    leftPillar.rotation.z = -0.14;
    leftPillar.castShadow = true;
    const rightPillar = new THREE.Mesh(pillarGeo, this.riftObsidianMat);
    rightPillar.position.set(0.62, 0.84, 0);
    rightPillar.rotation.z = 0.14;
    rightPillar.castShadow = true;

    const capstoneGeo = this.trackGeo(new THREE.OctahedronGeometry(0.22, 0));
    const capstone = new THREE.Mesh(capstoneGeo, this.riftCrystalMat);
    capstone.position.set(0, 1.72, 0);

    const outerRingGeo = this.trackGeo(new THREE.TorusGeometry(0.56, 0.085, 10, 28));
    this.riftOuterRing = new THREE.Mesh(outerRingGeo, this.riftGlowRingMat);
    this.riftOuterRing.position.set(0, 0.96, 0);

    const vortexGeo = this.trackGeo(new THREE.CircleGeometry(0.49, 24));
    this.riftInnerVortex = new THREE.Mesh(vortexGeo, this.riftVortexMat);
    this.riftInnerVortex.position.set(0, 0.96, 0);

    this.riftOrbitGroup = new THREE.Group();
    this.riftOrbitGroup.position.set(0, 0.96, 0);
    const shardGeo = this.trackGeo(new THREE.OctahedronGeometry(0.11, 0));
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3;
      const shard = new THREE.Mesh(shardGeo, this.riftCrystalMat);
      shard.position.set(Math.cos(angle) * 0.78, Math.sin(angle) * 0.28, Math.sin(angle) * 0.35);
      this.riftOrbitGroup.add(shard);
    }

    this.riftPortalGroup.add(
      this.riftPortalAura,
      pedestal,
      leftPillar,
      rightPillar,
      capstone,
      this.riftOuterRing,
      this.riftInnerVortex,
      this.riftOrbitGroup
    );
    this.riftPortalGroup.visible = false;
    this.root.add(this.riftPortalGroup);

    // 4.6 Evento Mundial: Baú Exclusivo da Fenda (Patch 5.2 Etapa C)
    this.riftChestGroup = new THREE.Group();
    const chestHaloGeo = this.trackGeo(new THREE.RingGeometry(0.48, 0.88, 24));
    chestHaloGeo.rotateX(-Math.PI / 2);
    this.riftChestHalo = new THREE.Mesh(chestHaloGeo, this.riftAuraMat);
    this.riftChestHalo.position.y = 0.04;

    this.riftChestBodyGroup = new THREE.Group();
    const chestBase = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.84, 0.42, 0.56)),
      this.riftObsidianMat
    );
    chestBase.position.y = 0.24;
    chestBase.castShadow = true;

    const chestLid = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.84, 12, 1, false, 0, Math.PI)),
      this.riftObsidianMat
    );
    chestLid.rotation.z = Math.PI / 2;
    chestLid.rotation.y = Math.PI / 2;
    chestLid.position.y = 0.45;
    chestLid.castShadow = true;

    const trimBandGeo = this.trackGeo(new THREE.BoxGeometry(0.1, 0.48, 0.6));
    const trimL = new THREE.Mesh(trimBandGeo, this.riftChestGoldMat);
    trimL.position.set(-0.28, 0.3, 0);
    const trimR = new THREE.Mesh(trimBandGeo, this.riftChestGoldMat);
    trimR.position.set(0.28, 0.3, 0);

    const chestLock = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(0.12, 0)),
      this.riftGlowRingMat
    );
    chestLock.position.set(0, 0.43, 0.31);

    const chestCrown = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.32, 0.04, 8, 20)),
      this.riftChestGoldMat
    );
    chestCrown.rotation.x = Math.PI / 2;
    chestCrown.position.y = 1.02;

    this.riftChestBodyGroup.add(chestBase, chestLid, trimL, trimR, chestLock, chestCrown);
    this.riftChestGroup.add(this.riftChestHalo, this.riftChestBodyGroup);
    this.riftChestGroup.visible = false;
    this.root.add(this.riftChestGroup);
    this.meteorGroup.visible = false;
    this.root.add(this.meteorGroup);

    // 5. Evento Mundial: Tenda do Mercador Nômade
    this.nomadTentGroup = new THREE.Group();
    const tentCone = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.72, 1.18, 4)),
      this.tentPurpleMat
    );
    tentCone.rotation.y = Math.PI / 4;
    tentCone.position.y = 0.59;
    tentCone.castShadow = true;
    const tentBanner = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.34, 0.55, 4)),
      this.tentGoldMat
    );
    tentBanner.rotation.y = Math.PI / 4;
    tentBanner.position.set(0, 1.05, 0);
    const nomadLantern = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.16, 0.2, 0.16)),
      this.lanternGlowMat
    );
    nomadLantern.position.set(0.52, 0.72, 0.42);
    this.nomadTentGroup.add(tentCone, tentBanner, nomadLantern);
    this.nomadTentGroup.visible = false;
    this.root.add(this.nomadTentGroup);

    // 6. Pool de Murais de Madeira (Quest Board D.3)
    const qbPostGeo = this.trackGeo(new THREE.BoxGeometry(0.1, 1.38, 0.1));
    const qbPanelGeo = this.trackGeo(new THREE.BoxGeometry(1.18, 0.78, 0.08));
    const qbRoofGeo = this.trackGeo(new THREE.BoxGeometry(1.36, 0.12, 0.42));
    const qbNoteGeo = this.trackGeo(new THREE.BoxGeometry(0.28, 0.34, 0.03));
    const qbNoteWideGeo = this.trackGeo(new THREE.BoxGeometry(0.34, 0.26, 0.03));
    const qbSealGeo = this.trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 8));
    qbSealGeo.rotateX(Math.PI / 2);
    const qbLanternGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 0.18, 0.14));

    for (let i = 0; i < this.maxBoards; i++) {
      const group = new THREE.Group();
      const postL = new THREE.Mesh(qbPostGeo, this.woodPostMat);
      postL.position.set(-0.52, 0.69, 0);
      postL.castShadow = true;
      const postR = new THREE.Mesh(qbPostGeo, this.woodPostMat);
      postR.position.set(0.52, 0.69, 0);
      postR.castShadow = true;
      const panel = new THREE.Mesh(qbPanelGeo, this.boardForSaleMat);
      panel.position.set(0, 0.88, 0);
      panel.castShadow = true;
      const roof = new THREE.Mesh(qbRoofGeo, this.roofWoodMat);
      roof.position.set(0, 1.38, 0.04);
      roof.rotation.x = 0.18;
      roof.castShadow = true;

      const note1 = new THREE.Mesh(qbNoteGeo, this.parchmentMat);
      note1.position.set(-0.32, 0.96, 0.05);
      note1.rotation.z = 0.08;
      const note2 = new THREE.Mesh(qbNoteGeo, this.parchmentWarmMat);
      note2.position.set(0.02, 0.84, 0.05);
      note2.rotation.z = -0.06;
      const note3 = new THREE.Mesh(qbNoteWideGeo, this.parchmentMat);
      note3.position.set(0.34, 0.98, 0.05);
      note3.rotation.z = 0.05;

      const seal = new THREE.Mesh(qbSealGeo, this.rubyCrystalMat);
      seal.position.set(-0.32, 1.09, 0.068);
      const lanternMesh = new THREE.Mesh(qbLanternGeo, this.lanternGlowMat);
      lanternMesh.position.set(0.62, 1.18, 0.16);

      group.add(postL, postR, panel, roof, note1, note2, note3, seal, lanternMesh);
      group.visible = false;
      this.root.add(group);
      this.boardPool.push({ group, lanternMesh });
    }

    // 7. Pool de Bancadas/Lojas Físicas de Upgrades do Poço (D.2)
    const upCounterGeo = this.trackGeo(new THREE.BoxGeometry(1.12, 0.62, 0.66));
    const upLegGeo = this.trackGeo(new THREE.BoxGeometry(0.1, 0.62, 0.1));
    const upTankGeo = this.trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.64, 10));
    const upCapGeo = this.trackGeo(new THREE.CylinderGeometry(0.06, 0.1, 0.12, 8));
    const upAnvilGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 0.18, 0.2));

    for (let i = 0; i < this.maxUpgradeStands; i++) {
      const group = new THREE.Group();
      const top = new THREE.Mesh(upCounterGeo, this.boardForSaleMat);
      top.position.set(0, 0.52, 0);
      top.scale.set(1, 0.22, 1);
      top.castShadow = true;

      const leg1 = new THREE.Mesh(upLegGeo, this.woodPostMat);
      leg1.position.set(-0.46, 0.28, -0.24);
      const leg2 = new THREE.Mesh(upLegGeo, this.woodPostMat);
      leg2.position.set(0.46, 0.28, -0.24);
      const leg3 = new THREE.Mesh(upLegGeo, this.woodPostMat);
      leg3.position.set(-0.46, 0.28, 0.24);
      const leg4 = new THREE.Mesh(upLegGeo, this.woodPostMat);
      leg4.position.set(0.46, 0.28, 0.24);

      const tankCore = new THREE.Mesh(upTankGeo, this.o2TankMat);
      tankCore.position.set(-0.26, 0.88, 0);
      tankCore.castShadow = true;
      const tankCap = new THREE.Mesh(upCapGeo, this.metalWorkMat);
      tankCap.position.set(-0.26, 1.24, 0);
      const anvil = new THREE.Mesh(upAnvilGeo, this.metalWorkMat);
      anvil.position.set(0.24, 0.68, 0.04);

      group.add(top, leg1, leg2, leg3, leg4, tankCore, tankCap, anvil);
      group.visible = false;
      this.root.add(group);
      this.upgradeStandPool.push({ group, tankCore });
    }

    // 8. Pool de Camas Públicas de Save (D.6)
    for (let i = 0; i < this.maxPublicBeds; i++) {
      const bedGroup = new THREE.Group();
      const frame = new THREE.Mesh(bedFrameGeo, this.woodPostMat);
      frame.position.y = 0.13;
      frame.castShadow = true;
      frame.receiveShadow = true;
      const head = new THREE.Mesh(bedHeadGeo, this.woodPostMat);
      head.position.set(0, 0.28, -0.39);
      head.castShadow = true;
      const pillow = new THREE.Mesh(bedPillowGeo, this.pillowMat);
      pillow.position.set(0, 0.28, -0.22);
      const blanket = new THREE.Mesh(bedBlanketGeo, this.publicBlanketMat);
      blanket.position.set(0, 0.28, 0.14);
      bedGroup.add(frame, head, pillow, blanket);
      bedGroup.visible = false;
      this.root.add(bedGroup);
      this.publicBedPool.push(bedGroup);
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  public update(
    world: WorldManager,
    player: Player,
    gameTime: number,
    housingManager: HousingManager | undefined,
    worldEventManager: WorldEventManager | undefined,
    ecosystem: EcosystemManager | undefined,
    lightSampleBuf: LocalPointLightSample[]
  ) {
    const pz = player.z ?? 0;
    const bFloor = player.buildingFloor ?? 0;

    // 1. Incêndios florestais ativos (camada de superfície, térreo)
    let fireIdx = 0;
    if (ecosystem && pz === 0 && bFloor === 0 && ecosystem.activeFires.size > 0) {
      for (const fire of ecosystem.activeFires.values()) {
        if (fireIdx >= this.maxFires) break;
        const dist = Math.hypot(fire.x - player.renderX, fire.y - player.renderY);
        if (dist > 30) continue;

        const slot = this.firePool[fireIdx++];
        const sy = getSurfaceY(world, fire.x, fire.y, pz, bFloor);
        const flicker = 0.85 + Math.sin(gameTime * 14 + fire.x * 3 + fire.y * 7) * 0.22;
        const innerFlicker = 0.8 + Math.cos(gameTime * 19 + fire.x * 5) * 0.25;

        slot.group.visible = true;
        slot.group.position.set(fire.x + 0.5, sy, fire.y + 0.5);
        slot.outerFlame.scale.set(1, flicker, 1);
        slot.outerFlame.rotation.y = gameTime * 2.2 + fire.x;
        slot.innerFlame.scale.set(1, innerFlicker, 1);
        slot.spark.position.y = 0.72 + ((gameTime * 1.4 + fire.x * 0.37) % 0.65);

        if (dist < 16 && lightSampleBuf.length < 5) {
          lightSampleBuf.push({
            x: fire.x + 0.5,
            y: fire.y + 0.5,
            zHeight: sy + 0.9,
            color: '#fb923c',
            intensity: 3.4,
            distance: 9.0,
          });
        }
      }
    }
    for (let i = fireIdx; i < this.maxFires; i++) {
      this.firePool[i].group.visible = false;
    }

    // 2. Propriedades Compráveis (Placas, Camas, Delimitação de Terreno)
    let propIdx = 0;
    if (housingManager && pz >= 0 && bFloor === 0) {
      for (const prop of housingManager.properties.values()) {
        if (propIdx >= this.maxProperties) break;
        if (prop.z !== pz) continue;
        const dist = Math.hypot(prop.signTileX - player.renderX, prop.signTileY - player.renderY);
        if (dist > 36) continue;

        const slot = this.propertyPool[propIdx++];
        const signY = getSurfaceY(world, prop.signTileX, prop.signTileY, pz, 0);
        const bedY = getSurfaceY(world, prop.bedTileX, prop.bedTileY, pz, 0);

        slot.signGroup.visible = true;
        slot.signGroup.position.set(prop.signTileX + 0.5, signY, prop.signTileY + 0.5);
        slot.boardMesh.material = prop.isOwned ? this.boardOwnedMat : this.boardForSaleMat;
        slot.crestMesh.material = prop.isOwned ? this.crestOwnedMat : this.crestForSaleMat;
        slot.crestMesh.rotation.y = gameTime * 1.8;
        slot.crestMesh.position.y = 1.04 + Math.sin(gameTime * 3.2 + prop.signTileX) * 0.06;

        slot.bedGroup.visible = true;
        slot.bedGroup.position.set(prop.bedTileX + 0.5, bedY, prop.bedTileY + 0.5);
        slot.blanketMesh.material = prop.isOwned ? this.bedBlanketOwnedMat : this.bedBlanketSaleMat;

        const borderPos = slot.borderGeo.attributes.position as THREE.BufferAttribute;
        const arr = borderPos.array as Float32Array;
        const by = signY + 0.05;
        const minX = prop.bounds.minX;
        const maxX = prop.bounds.maxX + 1;
        const minZ = prop.bounds.minY;
        const maxZ = prop.bounds.maxY + 1;
        arr[0] = minX; arr[1] = by; arr[2] = minZ;
        arr[3] = maxX; arr[4] = by; arr[5] = minZ;
        arr[6] = maxX; arr[7] = by; arr[8] = maxZ;
        arr[9] = minX; arr[10] = by; arr[11] = maxZ;
        borderPos.needsUpdate = true;
        slot.borderLine.material = prop.isOwned ? this.borderOwnedMat : this.borderSaleMat;
        slot.borderLine.visible = true;
      }
    }
    for (let i = propIdx; i < this.maxProperties; i++) {
      const slot = this.propertyPool[i];
      slot.signGroup.visible = false;
      slot.bedGroup.visible = false;
      slot.borderLine.visible = false;
    }

    // 3. Eventos Mundiais no Terreno (Veio de Gemas, Meteoro, Tenda Nômade, Portal & Baú da Fenda)
    this.rareVeinGroup.visible = false;
    this.meteorGroup.visible = false;
    this.nomadTentGroup.visible = false;
    this.riftPortalGroup.visible = false;
    this.riftChestGroup.visible = false;

    const ev = worldEventManager?.activeEvent;
    const inLateralWell = (world.activeDungeonFloor ?? 0) > 0;
    const evSameDimension =
      !!ev &&
      !ev.completed &&
      ev.z === pz &&
      bFloor === 0 &&
      (ev.wellId ?? null) === (world.activeWellId ?? null) &&
      (ev.dungeonFloor ?? 0) === (world.activeDungeonFloor ?? 0);

    if (evSameDimension && ev) {
      const dist = Math.hypot(ev.tileX - player.renderX, ev.tileY - player.renderY);
      if (dist <= 40) {
        const ey = inLateralWell ? -ev.tileY - 1.0 : getSurfaceY(world, ev.tileX, ev.tileY, pz, 0);
        if (ev.type === 'rift_event' && ev.rift) {
          const wx = ev.tileX + 0.5;
          const wz = inLateralWell ? 0 : ev.tileY + 0.5;
          if (ev.rift.phase === 'chest_ready') {
            this.riftChestGroup.visible = true;
            this.riftChestGroup.position.set(wx, ey, wz);
            this.riftChestGroup.rotation.set(0, 0, 0);
            this.riftChestBodyGroup.position.y = Math.sin(gameTime * 3.4) * 0.08;
            this.riftChestBodyGroup.rotation.y = Math.sin(gameTime * 1.1) * 0.25;
            const haloPulse = 0.92 + Math.sin(gameTime * 5.2) * 0.16;
            this.riftChestHalo.scale.setScalar(haloPulse);
            this.riftChestHalo.visible = !inLateralWell;
            if (lightSampleBuf.length < 5) {
              lightSampleBuf.push({
                x: wx,
                y: inLateralWell ? ey + 0.8 : wz,
                zHeight: inLateralWell ? 1.2 : ey + 1.2,
                color: '#f59e0b',
                intensity: 3.8,
                distance: 11.0,
              });
            }
          } else {
            this.riftPortalGroup.visible = true;
            this.riftPortalGroup.position.set(wx, ey, wz);
            this.riftPortalGroup.rotation.set(0, 0, 0);
            const activeWave = ev.rift.phase === 'in_progress';
            const spinSpeed = activeWave ? 3.4 : 1.5;
            this.riftOuterRing.rotation.z = gameTime * spinSpeed;
            this.riftInnerVortex.rotation.z = -gameTime * (spinSpeed * 1.4);
            this.riftOrbitGroup.rotation.y = gameTime * (activeWave ? 2.8 : 1.4);
            this.riftOrbitGroup.rotation.z = Math.sin(gameTime * 2.0) * 0.22;
            const pulse = (activeWave ? 1.04 : 0.96) + Math.sin(gameTime * (activeWave ? 6.5 : 3.8)) * 0.14;
            this.riftPortalAura.scale.setScalar(pulse);
            this.riftPortalAura.visible = !inLateralWell;
            if (lightSampleBuf.length < 5) {
              lightSampleBuf.push({
                x: wx,
                y: inLateralWell ? ey + 1.0 : wz,
                zHeight: inLateralWell ? 1.4 : ey + 1.35,
                color: activeWave ? '#f43f5e' : '#d946ef',
                intensity: activeWave ? 4.4 : 3.5,
                distance: 12.0,
              });
            }
          }
        } else if (!inLateralWell && ev.type === 'rare_vein') {
          this.rareVeinGroup.visible = true;
          this.rareVeinGroup.position.set(ev.tileX + 0.5, ey, ev.tileY + 0.5);
          const pulse = 0.92 + Math.sin(gameTime * 4.5) * 0.14;
          this.rareVeinAura.scale.setScalar(pulse);
          if (lightSampleBuf.length < 5) {
            lightSampleBuf.push({
              x: ev.tileX + 0.5,
              y: ev.tileY + 0.5,
              zHeight: ey + 1.0,
              color: '#38bdf8',
              intensity: 3.0,
              distance: 9.5,
            });
          }
        } else if (!inLateralWell && ev.type === 'meteor_shower') {
          this.meteorGroup.visible = true;
          this.meteorGroup.position.set(ev.tileX + 0.5, ey, ev.tileY + 0.5);
          const pulse = 0.9 + Math.sin(gameTime * 5.2) * 0.16;
          this.meteorAura.scale.setScalar(pulse);
          if (lightSampleBuf.length < 5) {
            lightSampleBuf.push({
              x: ev.tileX + 0.5,
              y: ev.tileY + 0.5,
              zHeight: ey + 1.1,
              color: '#f97316',
              intensity: 3.6,
              distance: 10.5,
            });
          }
        } else if (!inLateralWell && ev.type === 'traveling_merchant') {
          const tx = ev.tileX - 1;
          const ty = getSurfaceY(world, tx, ev.tileY, pz, 0);
          this.nomadTentGroup.visible = true;
          this.nomadTentGroup.position.set(tx + 0.5, ty, ev.tileY + 0.5);
          if (lightSampleBuf.length < 5) {
            lightSampleBuf.push({
              x: tx + 1.0,
              y: ev.tileY + 0.9,
              zHeight: ty + 1.0,
              color: '#fbbf24',
              intensity: 2.2,
              distance: 8.0,
            });
          }
        }
      }
    }

    // 4. Murais de Madeira (D.3)
    let boardIdx = 0;
    if (pz === 0 && bFloor === 0 && (world.activeDungeonFloor ?? 0) === 0) {
      const boards = getActiveQuestBoards(world, player.renderX, player.renderY, pz);
      for (const board of boards) {
        if (boardIdx >= this.maxBoards) break;
        const dist = Math.hypot(board.tileX - player.renderX, board.tileY - player.renderY);
        if (dist > 34) continue;
        const slot = this.boardPool[boardIdx++];
        const by = getSurfaceY(world, board.tileX, board.tileY, pz, 0);
        slot.group.visible = true;
        slot.group.position.set(board.tileX + 0.5, by, board.tileY + 0.5);
        slot.lanternMesh.rotation.z = Math.sin(gameTime * 3.1 + board.tileX) * 0.08;
        if (dist < 18 && lightSampleBuf.length < 5) {
          lightSampleBuf.push({
            x: board.tileX + 0.9,
            y: board.tileY + 0.7,
            zHeight: by + 1.25,
            color: '#fbbf24',
            intensity: 2.0,
            distance: 7.5,
          });
        }
      }
    }
    for (let i = boardIdx; i < this.maxBoards; i++) {
      this.boardPool[i].group.visible = false;
    }

    // 5. Bancadas Físicas da Loja de Upgrades do Poço (D.2)
    let standIdx = 0;
    if (pz === 0 && bFloor === 0 && (world.activeDungeonFloor ?? 0) === 0) {
      const stands = getActiveUpgradeShops(world, player.renderX, player.renderY, pz);
      for (const stand of stands) {
        if (standIdx >= this.maxUpgradeStands) break;
        const dist = Math.hypot(stand.tileX - player.renderX, stand.tileY - player.renderY);
        if (dist > 34) continue;
        const slot = this.upgradeStandPool[standIdx++];
        const sy = getSurfaceY(world, stand.tileX, stand.tileY, pz, 0);
        slot.group.visible = true;
        slot.group.position.set(stand.tileX + 0.5, sy, stand.tileY + 0.5);
        slot.tankCore.rotation.y = gameTime * 0.8;
        if (dist < 18 && lightSampleBuf.length < 5) {
          lightSampleBuf.push({
            x: stand.tileX + 0.5,
            y: stand.tileY + 0.5,
            zHeight: sy + 1.0,
            color: '#38bdf8',
            intensity: 2.1,
            distance: 7.0,
          });
        }
      }
    }
    for (let i = standIdx; i < this.maxUpgradeStands; i++) {
      this.upgradeStandPool[i].group.visible = false;
    }

    // 6. Camas Públicas de Save na Vila da Borda, Porto Seguro & Acampamentos (D.6)
    let bedIdx = 0;
    if (pz === 0 && bFloor === 0 && (world.activeDungeonFloor ?? 0) === 0) {
      const beds = getActivePublicBeds(world, player.renderX, player.renderY, pz);
      for (const bed of beds) {
        if (bedIdx >= this.maxPublicBeds) break;
        // Evita sobrepor a cama já desenhada por prop_borda_inn na propertyPool
        if (bed.id === 'bed_borda_inn' && housingManager?.properties.has('prop_borda_inn')) continue;
        const dist = Math.hypot(bed.tileX - player.renderX, bed.tileY - player.renderY);
        if (dist > 34) continue;
        const slot = this.publicBedPool[bedIdx++];
        const by = getSurfaceY(world, bed.tileX, bed.tileY, pz, 0);
        slot.visible = true;
        slot.position.set(bed.tileX + 0.5, by, bed.tileY + 0.5);
      }
    }
    for (let i = bedIdx; i < this.maxPublicBeds; i++) {
      this.publicBedPool[i].visible = false;
    }
  }

  public dispose() {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
