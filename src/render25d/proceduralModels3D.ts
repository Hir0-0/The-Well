/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * proceduralModels3D.ts - Modelos 3D compostos multi-parte (padrão sem upload)
 * para árvores, marcos de vila e cada bloco construível do jogador.
 * Todo modelo é ancorado com min.y = 0 no centro-base (0, 0, 0).
 */

import * as THREE from 'three';
import type { Model3DSlotId } from '../renderCommon/game/models3d';
import type { ProceduralTexturePack25D } from './proceduralTextures';

export class ProceduralModelPack3D {
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly templates: Map<Model3DSlotId, THREE.Group> = new Map();

  // Materiais reutilizáveis
  private readonly woodMat: THREE.MeshStandardMaterial;
  private readonly darkWoodMat: THREE.MeshStandardMaterial;
  private readonly stoneMat: THREE.MeshStandardMaterial;
  private readonly darkStoneMat: THREE.MeshStandardMaterial;
  private readonly ironMat: THREE.MeshStandardMaterial;
  private readonly goldMat: THREE.MeshStandardMaterial;
  private readonly canopyOakMat: THREE.MeshStandardMaterial;
  private readonly canopyPineMat: THREE.MeshStandardMaterial;
  private readonly fruitMat: THREE.MeshStandardMaterial;
  private readonly soilMat: THREE.MeshStandardMaterial;
  private readonly strawMat: THREE.MeshStandardMaterial;
  private readonly waterDiscMat: THREE.MeshStandardMaterial;
  private readonly emberMat: THREE.MeshStandardMaterial;
  private readonly flameMat: THREE.MeshStandardMaterial;
  private readonly lanternGlowMat: THREE.MeshStandardMaterial;
  private readonly crystalCyanMat: THREE.MeshStandardMaterial;
  private readonly abyssMat: THREE.MeshStandardMaterial;
  private readonly blanketRedMat: THREE.MeshStandardMaterial;
  private readonly pillowMat: THREE.MeshStandardMaterial;
  private readonly indigoMat: THREE.MeshStandardMaterial;
  private readonly rareBlueMat: THREE.MeshStandardMaterial;
  private readonly epicPurpleMat: THREE.MeshStandardMaterial;
  private readonly silverMat: THREE.MeshStandardMaterial;
  private readonly chestTemplates: Map<string, THREE.Group> = new Map();

  constructor(textures: ProceduralTexturePack25D) {
    this.woodMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9a6232,
        map: textures.tileGrain,
        roughness: 0.84,
        metalness: 0.04,
      })
    );
    this.darkWoodMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5c3a1e,
        map: textures.tileGrain,
        roughness: 0.9,
        metalness: 0.03,
      })
    );
    this.stoneMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7c8798,
        map: textures.tileGrain,
        roughness: 0.82,
        metalness: 0.08,
      })
    );
    this.darkStoneMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x475569,
        roughness: 0.86,
        metalness: 0.12,
      })
    );
    this.ironMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.45,
        metalness: 0.72,
      })
    );
    this.goldMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.35,
        metalness: 0.8,
      })
    );
    this.canopyOakMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x228b3b,
        map: textures.foliageCanopy,
        roughness: 0.8,
        metalness: 0.02,
      })
    );
    this.canopyPineMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x166534,
        map: textures.foliageCanopy,
        roughness: 0.82,
        metalness: 0.02,
      })
    );
    this.fruitMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        roughness: 0.42,
        metalness: 0.05,
      })
    );
    this.soilMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x523620,
        map: textures.tileGrain,
        roughness: 0.96,
        metalness: 0.0,
      })
    );
    this.strawMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd9a441,
        roughness: 0.9,
        metalness: 0.0,
      })
    );
    this.waterDiscMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2563eb,
        map: textures.waterSurface,
        roughness: 0.15,
        metalness: 0.12,
      })
    );
    this.emberMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7c2d12,
        emissive: 0xea580c,
        emissiveIntensity: 1.65,
        roughness: 0.65,
      })
    );
    this.flameMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf97316,
        emissiveIntensity: 2.65,
        roughness: 0.3,
        transparent: true,
        opacity: 0.92,
      })
    );
    this.lanternGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 2.35,
        roughness: 0.25,
      })
    );
    this.crystalCyanMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.85,
        roughness: 0.22,
        metalness: 0.15,
      })
    );
    this.abyssMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x020617,
        roughness: 0.98,
        metalness: 0.0,
      })
    );
    this.blanketRedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        roughness: 0.85,
        metalness: 0.02,
      })
    );
    this.pillowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.88,
        metalness: 0.0,
      })
    );
    this.indigoMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x312e81,
        roughness: 0.72,
        metalness: 0.12,
      })
    );
    this.rareBlueMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        emissive: 0x0284c7,
        emissiveIntensity: 0.35,
        roughness: 0.4,
        metalness: 0.45,
      })
    );
    this.epicPurpleMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xa855f7,
        emissive: 0x7e22ce,
        emissiveIntensity: 0.45,
        roughness: 0.35,
        metalness: 0.55,
      })
    );
    this.silverMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.38,
        metalness: 0.72,
      })
    );

    this.buildAllTemplates();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private enableShadows(group: THREE.Object3D, cast = true, receive = true) {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = cast;
        obj.receiveShadow = receive;
      }
    });
  }

  private buildAllTemplates() {
    this.templates.set('tree_oak', this.makeOakTree(false));
    this.templates.set('fruit_tree', this.makeOakTree(true));
    this.templates.set('tree_pine', this.makePineTree());
    this.templates.set('well', this.makeWell());
    this.templates.set('street_lamp', this.makeStreetLamp());
    this.templates.set('wood_fence', this.makeFence());
    this.templates.set('training_dummy', this.makeTrainingDummy());
    this.templates.set('ore_vein', this.makeOreVein());

    this.templates.set('struct_wall', this.makeWoodWall());
    this.templates.set('struct_wall_stone', this.makeStoneWall());
    this.templates.set('struct_floor', this.makeFloor(false));
    this.templates.set('struct_floor_stone', this.makeFloor(true));
    this.templates.set('struct_fence', this.makeFence());
    this.templates.set('struct_door_wood', this.makeDoorWood());
    this.templates.set('struct_chest_wood', this.makeChestWood());
    this.templates.set('struct_campfire', this.makeCampfire());
    this.templates.set('struct_torch', this.makeTorch());
    this.templates.set('struct_farm_plot', this.makeFarmPlot());
    /* PATCH 5.0 ETAPA A.4: Automação desativada
    this.templates.set('struct_mining_rod', this.makeMiningRod());
    this.templates.set('struct_robotic_arm', this.makeRoboticArm());
    this.templates.set('struct_power_plant', this.makePowerPlant());
    */

    // Etapa 7: Tiles verticais, subterrâneo & mobília interior de prédios multi-andar
    this.templates.set('tile_30', this.makeStairsUp());
    this.templates.set('tile_31', this.makeStairsDown());
    this.templates.set('tile_32', this.makeRamp(true));
    this.templates.set('tile_33', this.makeRamp(false));
    this.templates.set('tile_34', this.makePitHole());
    this.templates.set('tile_37', this.makeCaveCrystal());

    this.templates.set('furn_table', this.makeFurnTable());
    this.templates.set('furn_bed', this.makeFurnBed());
    this.templates.set('furn_anvil', this.makeFurnAnvil());
    this.templates.set('furn_altar', this.makeFurnAltar());
    this.templates.set('furn_shelf', this.makeFurnShelf());

    // Patch 3.0 Etapa A — O Poço & Ilhas Flutuantes
    this.templates.set('tile_55', this.makeWellChasm());
    this.templates.set('tile_56', this.makeWellRim());
    this.templates.set('tile_58', this.makeDungeonBedrock());
    this.templates.set('tile_59', this.makeBridgeAnchor());
    this.templates.set('tile_60', this.makeDungeonBridge());
    this.templates.set('tile_61', this.makeDungeonStairsDown());
    this.templates.set('tile_62', this.makeDungeonTeleport());
    this.templates.set('tile_63', this.makeArenaGate());
    this.templates.set('tile_64', this.makeAirPocket());
    this.templates.set('tile_65', this.makeOxygenMushroom());
    this.templates.set('tile_66', this.makeRope());
    this.templates.set('tile_67', this.makeUpdraft());
    this.templates.set('tile_68', this.makeLootbox());

    const rarities: Array<'common' | 'rare' | 'epic'> = ['common', 'rare', 'epic'];
    for (const r of rarities) {
      this.chestTemplates.set(`${r}:0`, this.makeFloorChest(r, false));
      this.chestTemplates.set(`${r}:1`, this.makeFloorChest(r, true));
    }
  }

  public instantiate(slot: Model3DSlotId): THREE.Group | null {
    const tpl = this.templates.get(slot);
    if (!tpl) return null;
    return tpl.clone(true);
  }

  public instantiateFloorChest(rarity: 'common' | 'rare' | 'epic', opened: boolean): THREE.Group {
    const key = `${rarity}:${opened ? 1 : 0}`;
    const tpl = this.chestTemplates.get(key) || this.templates.get('struct_chest_wood');
    return tpl ? tpl.clone(true) : new THREE.Group();
  }

  private makeOakTree(withFruit: boolean): THREE.Group {
    const g = new THREE.Group();

    const trunkGeo = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.17, 0.95, 7));
    const trunk = new THREE.Mesh(trunkGeo, this.darkWoodMat);
    trunk.position.y = 0.475;
    g.add(trunk);

    const rootGeo = this.trackGeo(new THREE.CylinderGeometry(0.15, 0.24, 0.22, 6));
    const root = new THREE.Mesh(rootGeo, this.darkWoodMat);
    root.position.y = 0.11;
    g.add(root);

    const swayGroup = new THREE.Group();
    swayGroup.position.y = 0.92;
    swayGroup.userData.animRole = 'sway';

    const mainCanopyGeo = this.trackGeo(new THREE.IcosahedronGeometry(0.56, 1));
    const mainCanopy = new THREE.Mesh(mainCanopyGeo, this.canopyOakMat);
    mainCanopy.position.set(0, 0.35, 0);
    swayGroup.add(mainCanopy);

    const sideGeo = this.trackGeo(new THREE.IcosahedronGeometry(0.38, 1));
    const leftC = new THREE.Mesh(sideGeo, this.canopyOakMat);
    leftC.position.set(-0.28, 0.18, 0.14);
    const rightC = new THREE.Mesh(sideGeo, this.canopyOakMat);
    rightC.position.set(0.26, 0.24, -0.16);
    swayGroup.add(leftC, rightC);

    if (withFruit) {
      const fruitGeo = this.trackGeo(new THREE.SphereGeometry(0.08, 6, 6));
      const positions: [number, number, number][] = [
        [-0.36, 0.16, 0.36],
        [0.34, 0.28, 0.26],
        [0.08, 0.56, 0.38],
        [-0.14, 0.42, -0.34],
      ];
      for (const [fx, fy, fz] of positions) {
        const apple = new THREE.Mesh(fruitGeo, this.fruitMat);
        apple.position.set(fx, fy, fz);
        swayGroup.add(apple);
      }
    }

    g.add(swayGroup);
    this.enableShadows(g, true, true);
    return g;
  }

  private makePineTree(): THREE.Group {
    const g = new THREE.Group();

    const trunkGeo = this.trackGeo(new THREE.CylinderGeometry(0.09, 0.14, 0.72, 6));
    const trunk = new THREE.Mesh(trunkGeo, this.darkWoodMat);
    trunk.position.y = 0.36;
    g.add(trunk);

    const swayGroup = new THREE.Group();
    swayGroup.position.y = 0.6;
    swayGroup.userData.animRole = 'sway';

    const c1 = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.52, 0.75, 7)), this.canopyPineMat);
    c1.position.y = 0.34;
    const c2 = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.41, 0.68, 7)), this.canopyPineMat);
    c2.position.y = 0.76;
    const c3 = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.28, 0.58, 7)), this.canopyPineMat);
    c3.position.y = 1.15;
    swayGroup.add(c1, c2, c3);

    g.add(swayGroup);
    this.enableShadows(g, true, true);
    return g;
  }

  private makeWell(): THREE.Group {
    const g = new THREE.Group();

    // Base circular de pedra (anel externo + corpo)
    const baseRim = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.44, 0.48, 0.46, 10)),
      this.stoneMat
    );
    baseRim.position.y = 0.23;
    g.add(baseRim);

    const waterDisc = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 10)),
      this.waterDiscMat
    );
    waterDisc.position.y = 0.45;
    g.add(waterDisc);

    // Dois postes de madeira + viga superior
    const postGeo = this.trackGeo(new THREE.BoxGeometry(0.08, 0.92, 0.08));
    const leftPost = new THREE.Mesh(postGeo, this.darkWoodMat);
    leftPost.position.set(-0.32, 0.78, 0);
    const rightPost = new THREE.Mesh(postGeo, this.darkWoodMat);
    rightPost.position.set(0.32, 0.78, 0);
    g.add(leftPost, rightPost);

    const crossbar = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.74, 8)),
      this.woodMat
    );
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.y = 0.95;
    g.add(crossbar);

    // Telhado inclinado
    const roof = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.56, 0.44, 4)),
      this.woodMat
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 1.38;
    g.add(roof);

    this.enableShadows(g, true, true);
    return g;
  }

  private makeStreetLamp(): THREE.Group {
    const g = new THREE.Group();

    const plinth = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.32, 0.24, 0.32)),
      this.darkStoneMat
    );
    plinth.position.y = 0.12;
    g.add(plinth);

    const post = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.05, 0.07, 1.48, 8)),
      this.ironMat
    );
    post.position.y = 0.88;
    g.add(post);

    const arm = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.28, 0.05, 0.05)),
      this.ironMat
    );
    arm.position.set(0.12, 1.56, 0);
    g.add(arm);

    const glass = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 0.22, 0.18)),
      this.lanternGlowMat
    );
    glass.position.set(0.22, 1.42, 0);
    glass.userData.animRole = 'flame';
    g.add(glass);

    const cap = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.16, 0.12, 4)),
      this.ironMat
    );
    cap.rotation.y = Math.PI / 4;
    cap.position.set(0.22, 1.57, 0);
    g.add(cap);

    this.enableShadows(g, true, true);
    return g;
  }

  private makeFence(): THREE.Group {
    const g = new THREE.Group();
    const postGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 0.78, 0.14));
    const p1 = new THREE.Mesh(postGeo, this.darkWoodMat);
    p1.position.set(-0.34, 0.39, 0);
    const p2 = new THREE.Mesh(postGeo, this.darkWoodMat);
    p2.position.set(0.34, 0.39, 0);

    const railGeo = this.trackGeo(new THREE.BoxGeometry(0.96, 0.1, 0.07));
    const rTop = new THREE.Mesh(railGeo, this.woodMat);
    rTop.position.set(0, 0.58, 0);
    const rLow = new THREE.Mesh(railGeo, this.woodMat);
    rLow.position.set(0, 0.28, 0);

    g.add(p1, p2, rTop, rLow);
    this.enableShadows(g, true, true);
    return g;
  }

  private makeTrainingDummy(): THREE.Group {
    const g = new THREE.Group();

    const base = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.46, 0.1, 0.46)),
      this.darkWoodMat
    );
    base.position.y = 0.05;
    const pole = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 1.15, 6)),
      this.darkWoodMat
    );
    pole.position.y = 0.62;
    const cross = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.76, 0.08, 0.08)),
      this.woodMat
    );
    cross.position.y = 0.92;
    const torso = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.17, 0.14, 0.48, 8)),
      this.strawMat
    );
    torso.position.y = 0.85;
    const head = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.14, 8, 8)),
      this.strawMat
    );
    head.position.y = 1.24;

    g.add(base, pole, cross, torso, head);
    this.enableShadows(g, true, true);
    return g;
  }

  private makeOreVein(): THREE.Group {
    const g = new THREE.Group();
    const rock = new THREE.Mesh(
      this.trackGeo(new THREE.DodecahedronGeometry(0.36, 0)),
      this.darkStoneMat
    );
    rock.position.y = 0.25;
    const shard = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(0.18, 0)),
      this.goldMat
    );
    shard.position.set(0.16, 0.36, 0.1);
    shard.rotation.set(0.3, 0.5, 0.2);
    g.add(rock, shard);
    this.enableShadows(g, true, true);
    return g;
  }

  private makeWoodWall(): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.96, 1.38, 0.92)),
      this.woodMat
    );
    body.position.y = 0.69;

    const beamGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 1.46, 0.98));
    const b1 = new THREE.Mesh(beamGeo, this.darkWoodMat);
    b1.position.set(-0.4, 0.73, 0);
    const b2 = new THREE.Mesh(beamGeo, this.darkWoodMat);
    b2.position.set(0.4, 0.73, 0);

    const topCap = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.0, 0.14, 1.0)),
      this.darkWoodMat
    );
    topCap.position.y = 1.42;

    g.add(body, b1, b2, topCap);
    this.enableShadows(g, true, true);
    return g;
  }

  private makeStoneWall(): THREE.Group {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.98, 1.44, 0.96)),
      this.stoneMat
    );
    base.position.y = 0.72;

    const plinth = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.02, 0.22, 1.02)),
      this.darkStoneMat
    );
    plinth.position.y = 0.11;

    const battlement = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.0, 0.18, 1.0)),
      this.darkStoneMat
    );
    battlement.position.y = 1.5;

    g.add(base, plinth, battlement);
    this.enableShadows(g, true, true);
    return g;
  }

  private makeFloor(isStone: boolean): THREE.Group {
    const g = new THREE.Group();
    const mat = isStone ? this.stoneMat : this.woodMat;
    const trimMat = isStone ? this.darkStoneMat : this.darkWoodMat;

    const slab = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.96, 0.1, 0.96)), mat);
    slab.position.y = 0.05;
    const rim = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.98, 0.05, 0.98)), trimMat);
    rim.position.y = 0.025;

    g.add(rim, slab);
    this.enableShadows(g, false, true);
    return g;
  }

  private makeDoorWood(): THREE.Group {
    const g = new THREE.Group();

    // Batente esquerdo, direito e verga superior
    const jambGeo = this.trackGeo(new THREE.BoxGeometry(0.11, 1.44, 0.26));
    const leftJamb = new THREE.Mesh(jambGeo, this.darkWoodMat);
    leftJamb.position.set(-0.43, 0.72, 0);
    const rightJamb = new THREE.Mesh(jambGeo, this.darkWoodMat);
    rightJamb.position.set(0.43, 0.72, 0);
    const lintel = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.98, 0.14, 0.3)),
      this.darkWoodMat
    );
    lintel.position.set(0, 1.44, 0);
    g.add(leftJamb, rightJamb, lintel);

    // Folha da porta articulada na dobradiça esquerda (x = -0.37)
    const leafPivot = new THREE.Group();
    leafPivot.position.set(-0.37, 0, 0);
    leafPivot.userData.animRole = 'doorLeaf';

    const panel = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.74, 1.32, 0.11)),
      this.woodMat
    );
    panel.position.set(0.37, 0.66, 0);
    leafPivot.add(panel);

    const strapGeo = this.trackGeo(new THREE.BoxGeometry(0.54, 0.07, 0.13));
    const s1 = new THREE.Mesh(strapGeo, this.ironMat);
    s1.position.set(0.28, 1.0, 0);
    const s2 = new THREE.Mesh(strapGeo, this.ironMat);
    s2.position.set(0.28, 0.35, 0);
    leafPivot.add(s1, s2);

    const handle = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.07, 0.12, 0.16)),
      this.goldMat
    );
    handle.position.set(0.66, 0.66, 0);
    leafPivot.add(handle);

    g.add(leafPivot);
    this.enableShadows(g, true, true);
    return g;
  }

  private makeChestWood(): THREE.Group {
    const g = new THREE.Group();

    const body = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.74, 0.38, 0.52)),
      this.woodMat
    );
    body.position.y = 0.19;

    const lid = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.26, 0.26, 0.74, 8, 1, false, 0, Math.PI)),
      this.darkWoodMat
    );
    lid.rotation.z = Math.PI / 2;
    lid.rotation.y = Math.PI / 2;
    lid.position.y = 0.38;

    const strapGeo = this.trackGeo(new THREE.BoxGeometry(0.08, 0.42, 0.55));
    const st1 = new THREE.Mesh(strapGeo, this.ironMat);
    st1.position.set(-0.24, 0.21, 0);
    const st2 = new THREE.Mesh(strapGeo, this.ironMat);
    st2.position.set(0.24, 0.21, 0);

    const clasp = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.11, 0.14, 0.06)),
      this.goldMat
    );
    clasp.position.set(0, 0.34, 0.27);

    g.add(body, lid, st1, st2, clasp);
    this.enableShadows(g, true, true);
    return g;
  }

  private makeCampfire(): THREE.Group {
    const g = new THREE.Group();

    const stoneGeo = this.trackGeo(new THREE.DodecahedronGeometry(0.11, 0));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const st = new THREE.Mesh(stoneGeo, this.darkStoneMat);
      st.position.set(Math.cos(a) * 0.33, 0.07, Math.sin(a) * 0.33);
      g.add(st);
    }

    const logGeo = this.trackGeo(new THREE.CylinderGeometry(0.055, 0.06, 0.52, 6));
    const log1 = new THREE.Mesh(logGeo, this.darkWoodMat);
    log1.rotation.z = Math.PI / 2;
    log1.rotation.y = 0.55;
    log1.position.y = 0.08;

    const log2 = new THREE.Mesh(logGeo, this.darkWoodMat);
    log2.rotation.z = Math.PI / 2;
    log2.rotation.y = -0.55;
    log2.position.y = 0.12;
    g.add(log1, log2);

    const embers = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.22, 0.25, 0.08, 8)),
      this.emberMat
    );
    embers.position.y = 0.04;
    g.add(embers);

    const flame = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.16, 0.44, 6)),
      this.flameMat
    );
    flame.position.y = 0.32;
    flame.userData.animRole = 'flame';
    flame.castShadow = false;
    g.add(flame);

    this.enableShadows(g, true, true);
    flame.castShadow = false;
    return g;
  }

  private makeTorch(): THREE.Group {
    const g = new THREE.Group();

    const base = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 0.14, 6)),
      this.darkStoneMat
    );
    base.position.y = 0.07;

    const shaft = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 0.92, 6)),
      this.darkWoodMat
    );
    shaft.position.y = 0.52;

    const cup = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.11, 0.07, 0.14, 6)),
      this.ironMat
    );
    cup.position.y = 0.98;

    const flame = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.1, 0.28, 6)),
      this.flameMat
    );
    flame.position.y = 1.16;
    flame.userData.animRole = 'flame';

    g.add(base, shaft, cup, flame);
    this.enableShadows(g, true, true);
    flame.castShadow = false;
    return g;
  }

  private makeFarmPlot(): THREE.Group {
    const g = new THREE.Group();

    const border = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.96, 0.12, 0.96)),
      this.darkWoodMat
    );
    border.position.y = 0.06;

    const soil = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.84, 0.13, 0.84)),
      this.soilMat
    );
    soil.position.y = 0.07;
    g.add(border, soil);

    const ridgeGeo = this.trackGeo(new THREE.BoxGeometry(0.76, 0.06, 0.16));
    for (let r = -1; r <= 1; r++) {
      const ridge = new THREE.Mesh(ridgeGeo, this.soilMat);
      ridge.position.set(0, 0.14, r * 0.25);
      g.add(ridge);
    }

    this.enableShadows(g, false, true);
    return g;
  }

  private makeStairsUp(): THREE.Group {
    const g = new THREE.Group();
    const stepGeo = this.trackGeo(new THREE.BoxGeometry(0.74, 0.14, 0.19));
    for (let i = 0; i < 5; i++) {
      const h = (i + 1) * 0.14;
      const step = new THREE.Mesh(stepGeo, i % 2 === 0 ? this.stoneMat : this.darkStoneMat);
      step.position.set(0, h - 0.07, 0.36 - i * 0.18);
      g.add(step);
    }

    const railGeo = this.trackGeo(new THREE.BoxGeometry(0.08, 0.72, 0.92));
    const railL = new THREE.Mesh(railGeo, this.darkWoodMat);
    railL.position.set(-0.4, 0.36, 0);
    const railR = new THREE.Mesh(railGeo, this.darkWoodMat);
    railR.position.set(0.4, 0.36, 0);
    g.add(railL, railR);

    const post = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.11, 0.96, 0.11)),
      this.darkWoodMat
    );
    post.position.set(0.4, 0.48, -0.38);
    const lantern = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.14, 0.16, 0.14)),
      this.lanternGlowMat
    );
    lantern.position.set(0.4, 1.02, -0.38);
    lantern.userData.animRole = 'flame';
    g.add(post, lantern);

    this.enableShadows(g, true, true);
    return g;
  }

  private makeStairsDown(): THREE.Group {
    const g = new THREE.Group();

    const hole = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.74, 0.04, 0.74)),
      this.abyssMat
    );
    hole.position.y = 0.025;
    g.add(hole);

    // Moldura de pedra em volta do fosso
    const curbHGeo = this.trackGeo(new THREE.BoxGeometry(0.94, 0.12, 0.12));
    const curbN = new THREE.Mesh(curbHGeo, this.darkStoneMat);
    curbN.position.set(0, 0.06, -0.41);
    const curbVGeo = this.trackGeo(new THREE.BoxGeometry(0.12, 0.12, 0.88));
    const curbW = new THREE.Mesh(curbVGeo, this.darkStoneMat);
    curbW.position.set(-0.41, 0.06, 0);
    const curbE = new THREE.Mesh(curbVGeo, this.darkStoneMat);
    curbE.position.set(0.41, 0.06, 0);
    g.add(curbN, curbW, curbE);

    // Degraus descendentes para o vão
    const stepGeo = this.trackGeo(new THREE.BoxGeometry(0.68, 0.07, 0.16));
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(stepGeo, this.stoneMat);
      s.position.set(0, 0.09 - i * 0.025, 0.28 - i * 0.18);
      g.add(s);
    }

    const ironRailGeo = this.trackGeo(new THREE.BoxGeometry(0.05, 0.34, 0.82));
    const rL = new THREE.Mesh(ironRailGeo, this.ironMat);
    rL.position.set(-0.39, 0.22, 0);
    const rR = new THREE.Mesh(ironRailGeo, this.ironMat);
    rR.position.set(0.39, 0.22, 0);
    g.add(rL, rR);

    this.enableShadows(g, true, true);
    return g;
  }

  private makeRamp(up: boolean): THREE.Group {
    const g = new THREE.Group();
    const slabGeo = this.trackGeo(new THREE.BoxGeometry(0.84, 0.14, 0.3));
    const matA = up ? this.stoneMat : this.soilMat;
    const matB = this.darkStoneMat;
    for (let i = 0; i < 3; i++) {
      const slab = new THREE.Mesh(slabGeo, i === 1 ? matB : matA);
      const yStep = up ? (i + 1) * 0.12 : (3 - i) * 0.11;
      slab.position.set(0, yStep - 0.06, 0.3 - i * 0.29);
      g.add(slab);
    }

    const boulderGeo = this.trackGeo(new THREE.DodecahedronGeometry(0.13, 0));
    const b1 = new THREE.Mesh(boulderGeo, this.darkStoneMat);
    b1.position.set(-0.4, 0.12, -0.2);
    const b2 = new THREE.Mesh(boulderGeo, this.darkStoneMat);
    b2.position.set(0.4, 0.12, 0.2);
    g.add(b1, b2);

    this.enableShadows(g, true, true);
    return g;
  }

  private makePitHole(): THREE.Group {
    const g = new THREE.Group();
    const abyss = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.36, 0.38, 0.05, 12)),
      this.abyssMat
    );
    abyss.position.y = 0.03;
    g.add(abyss);

    const rimStoneGeo = this.trackGeo(new THREE.DodecahedronGeometry(0.11, 0));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const stone = new THREE.Mesh(rimStoneGeo, i % 2 === 0 ? this.darkStoneMat : this.stoneMat);
      stone.position.set(Math.cos(a) * 0.38, 0.07, Math.sin(a) * 0.38);
      stone.scale.set(1.1, 0.72, 1.1);
      g.add(stone);
    }

    this.enableShadows(g, false, true);
    return g;
  }

  private makeCaveCrystal(): THREE.Group {
    const g = new THREE.Group();
    const rockBase = new THREE.Mesh(
      this.trackGeo(new THREE.DodecahedronGeometry(0.3, 0)),
      this.darkStoneMat
    );
    rockBase.scale.set(1.15, 0.55, 1.15);
    rockBase.position.y = 0.14;
    g.add(rockBase);

    const mainShard = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.14, 0.88, 6)),
      this.crystalCyanMat
    );
    mainShard.position.set(0, 0.54, 0);

    const sideShardGeo = this.trackGeo(new THREE.ConeGeometry(0.095, 0.58, 6));
    const s1 = new THREE.Mesh(sideShardGeo, this.crystalCyanMat);
    s1.position.set(-0.18, 0.38, 0.1);
    s1.rotation.set(0.24, 0.3, 0.35);

    const s2 = new THREE.Mesh(sideShardGeo, this.crystalCyanMat);
    s2.position.set(0.18, 0.35, -0.08);
    s2.rotation.set(-0.22, -0.4, -0.34);

    const s3 = new THREE.Mesh(sideShardGeo, this.crystalCyanMat);
    s3.position.set(0.06, 0.32, 0.19);
    s3.rotation.set(0.32, 0.1, -0.16);

    g.add(mainShard, s1, s2, s3);
    this.enableShadows(g, true, true);
    return g;
  }

  private makeFurnTable(): THREE.Group {
    const g = new THREE.Group();
    const legGeo = this.trackGeo(new THREE.BoxGeometry(0.09, 0.52, 0.09));
    const offsets: [number, number][] = [
      [-0.28, -0.22],
      [0.28, -0.22],
      [-0.28, 0.22],
      [0.28, 0.22],
    ];
    for (const [lx, lz] of offsets) {
      const leg = new THREE.Mesh(legGeo, this.darkWoodMat);
      leg.position.set(lx, 0.26, lz);
      g.add(leg);
    }
    const top = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.76, 0.09, 0.6)),
      this.woodMat
    );
    top.position.y = 0.54;
    g.add(top);

    const mug = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.06, 0.055, 0.12, 8)),
      this.goldMat
    );
    mug.position.set(0.18, 0.64, 0.05);
    const scroll = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.22, 0.025, 0.16)),
      this.pillowMat
    );
    scroll.position.set(-0.14, 0.6, -0.04);
    scroll.rotation.y = 0.25;
    g.add(mug, scroll);

    this.enableShadows(g, true, true);
    return g;
  }

  private makeFurnBed(): THREE.Group {
    const g = new THREE.Group();
    const frame = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.76, 0.24, 0.88)),
      this.darkWoodMat
    );
    frame.position.y = 0.14;
    const headboard = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.78, 0.56, 0.1)),
      this.darkWoodMat
    );
    headboard.position.set(0, 0.3, -0.39);
    const pillow = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.56, 0.1, 0.22)),
      this.pillowMat
    );
    pillow.position.set(0, 0.3, -0.22);
    const blanket = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.7, 0.12, 0.54)),
      this.blanketRedMat
    );
    blanket.position.set(0, 0.29, 0.14);

    g.add(frame, headboard, pillow, blanket);
    this.enableShadows(g, true, true);
    return g;
  }

  private makeFurnAnvil(): THREE.Group {
    const g = new THREE.Group();
    const stump = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.26, 0.29, 0.34, 8)),
      this.darkWoodMat
    );
    stump.position.y = 0.17;
    const waist = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.32, 0.18, 0.26)),
      this.ironMat
    );
    waist.position.y = 0.42;
    const topBlock = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.62, 0.18, 0.32)),
      this.silverMat
    );
    topBlock.position.y = 0.58;
    const horn = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.11, 0.26, 6)),
      this.silverMat
    );
    horn.rotation.z = -Math.PI / 2;
    horn.position.set(0.39, 0.58, 0);

    g.add(stump, waist, topBlock, horn);
    this.enableShadows(g, true, true);
    return g;
  }

  private makeFurnAltar(): THREE.Group {
    const g = new THREE.Group();
    const step = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.86, 0.12, 0.72)),
      this.darkStoneMat
    );
    step.position.y = 0.06;
    const altarBody = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.68, 0.52, 0.52)),
      this.indigoMat
    );
    altarBody.position.y = 0.38;
    const cloth = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.22, 0.54, 0.56)),
      this.goldMat
    );
    cloth.position.y = 0.38;
    const relic = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(0.14, 0)),
      this.lanternGlowMat
    );
    relic.position.y = 0.8;
    relic.userData.animRole = 'flame';

    g.add(step, altarBody, cloth, relic);
    this.enableShadows(g, true, true);
    return g;
  }

  private makeFurnShelf(): THREE.Group {
    const g = new THREE.Group();
    const back = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.82, 1.18, 0.34)),
      this.darkWoodMat
    );
    back.position.set(0, 0.59, -0.06);
    g.add(back);

    const plankGeo = this.trackGeo(new THREE.BoxGeometry(0.76, 0.06, 0.36));
    for (let s = 0; s < 3; s++) {
      const plank = new THREE.Mesh(plankGeo, this.woodMat);
      plank.position.set(0, 0.24 + s * 0.36, 0.02);
      g.add(plank);
    }

    const bookA = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 0.2, 0.16)),
      this.blanketRedMat
    );
    bookA.position.set(-0.2, 0.72, 0.08);
    const bookB = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 0.2, 0.16)),
      this.indigoMat
    );
    bookB.position.set(0.02, 0.72, 0.08);
    const potion = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.06, 0.07, 0.16, 6)),
      this.crystalCyanMat
    );
    potion.position.set(0.22, 1.06, 0.08);

    g.add(bookA, bookB, potion);
    this.enableShadows(g, true, true);
    return g;
  }

  private makeFloorChest(rarity: 'common' | 'rare' | 'epic', opened: boolean): THREE.Group {
    const g = new THREE.Group();
    const trimMat = opened
      ? this.darkStoneMat
      : rarity === 'epic'
      ? this.epicPurpleMat
      : rarity === 'rare'
      ? this.rareBlueMat
      : this.goldMat;

    const baseMat = opened ? this.darkWoodMat : rarity === 'epic' ? this.indigoMat : this.woodMat;

    const body = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.74, 0.36, 0.52)),
      baseMat
    );
    body.position.y = 0.18;
    g.add(body);

    const lid = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.26, 0.26, 0.74, 8, 1, false, 0, Math.PI)),
      opened ? this.abyssMat : trimMat
    );
    lid.rotation.z = Math.PI / 2;
    lid.rotation.y = Math.PI / 2;
    if (opened) {
      lid.rotation.x = -Math.PI * 0.42;
      lid.position.set(0, 0.46, -0.2);
    } else {
      lid.position.set(0, 0.36, 0);
    }
    g.add(lid);

    const clasp = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.12, 0.14, 0.06)),
      trimMat
    );
    clasp.position.set(0, 0.32, 0.27);
    g.add(clasp);

    this.enableShadows(g, true, true);
    return g;
  }

  private makeWellChasm(): THREE.Group {
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.49, 0.44, 1.4, 12)),
      this.abyssMat
    );
    shaft.position.y = -0.68;
    g.add(shaft);
    const lip = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.46, 0.06, 6, 12)),
      this.darkStoneMat
    );
    lip.rotation.x = Math.PI / 2;
    lip.position.y = 0.04;
    g.add(lip);
    return g;
  }

  private makeWellRim(): THREE.Group {
    const g = new THREE.Group();
    const kerb = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.96, 0.14, 0.96)),
      this.stoneMat
    );
    kerb.position.y = 0.05;
    const trim = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.86, 0.06, 0.86)),
      this.darkStoneMat
    );
    trim.position.y = 0.13;
    g.add(kerb, trim);
    this.enableShadows(g, true, true);
    return g;
  }

  private makeDungeonBedrock(): THREE.Group {
    const g = new THREE.Group();
    const slab = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.96, 0.16, 0.96)),
      this.indigoMat
    );
    slab.position.y = 0.04;
    const rune = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(0.18, 0)),
      this.epicPurpleMat
    );
    rune.scale.set(1.2, 0.35, 1.2);
    rune.position.y = 0.15;
    g.add(slab, rune);
    this.enableShadows(g, false, true);
    return g;
  }

  private makeBridgeAnchor(): THREE.Group {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.32, 0.38, 0.12, 8)),
      this.darkStoneMat
    );
    base.position.y = 0.06;
    const post = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.56, 8)),
      this.goldMat
    );
    post.position.y = 0.36;
    const cap = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.14, 8, 6)),
      this.goldMat
    );
    cap.position.y = 0.66;
    const ring = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.15, 0.035, 6, 12)),
      this.ironMat
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.44;
    g.add(base, post, cap, ring);
    this.enableShadows(g, true, true);
    return g;
  }

  private makeDungeonBridge(): THREE.Group {
    const g = new THREE.Group();
    const beamA = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.98, 0.09, 0.14)),
      this.darkWoodMat
    );
    beamA.position.set(0, -0.02, -0.34);
    const beamB = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.98, 0.09, 0.14)),
      this.darkWoodMat
    );
    beamB.position.set(0, -0.02, 0.34);
    g.add(beamA, beamB);

    const plankGeo = this.trackGeo(new THREE.BoxGeometry(0.26, 0.07, 0.88));
    for (let i = -1; i <= 1; i++) {
      const plank = new THREE.Mesh(plankGeo, this.woodMat);
      plank.position.set(i * 0.31, 0.03, 0);
      g.add(plank);
    }

    const ropePostGeo = this.trackGeo(new THREE.CylinderGeometry(0.035, 0.04, 0.36, 6));
    const postCoords: [number, number][] = [
      [-0.4, -0.4],
      [0.4, -0.4],
      [-0.4, 0.4],
      [0.4, 0.4],
    ];
    for (const [px, pz] of postCoords) {
      const p = new THREE.Mesh(ropePostGeo, this.darkWoodMat);
      p.position.set(px, 0.21, pz);
      g.add(p);
    }
    const railGeo = this.trackGeo(new THREE.BoxGeometry(0.96, 0.035, 0.035));
    const railN = new THREE.Mesh(railGeo, this.strawMat);
    railN.position.set(0, 0.36, -0.4);
    const railS = new THREE.Mesh(railGeo, this.strawMat);
    railS.position.set(0, 0.36, 0.4);
    g.add(railN, railS);

    this.enableShadows(g, true, true);
    return g;
  }

  private makeDungeonStairsDown(): THREE.Group {
    const g = new THREE.Group();
    const rim = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.96, 0.16, 0.96)),
      this.darkStoneMat
    );
    rim.position.y = 0.04;
    const frame = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.76, 0.1, 0.76)),
      this.abyssMat
    );
    frame.position.y = 0.09;
    g.add(rim, frame);

    const stepGeo = this.trackGeo(new THREE.BoxGeometry(0.58, 0.08, 0.16));
    for (let i = 0; i < 4; i++) {
      const st = new THREE.Mesh(stepGeo, i === 0 ? this.epicPurpleMat : this.stoneMat);
      st.position.set(0, 0.14 - i * 0.07, -0.24 + i * 0.16);
      g.add(st);
    }
    const beacon = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(0.11, 0)),
      this.epicPurpleMat
    );
    beacon.position.set(0.36, 0.36, -0.36);
    beacon.userData.animRole = 'flame';
    g.add(beacon);

    this.enableShadows(g, true, true);
    return g;
  }

  private makeDungeonTeleport(): THREE.Group {
    const g = new THREE.Group();
    const pad = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.42, 0.46, 0.1, 12)),
      this.indigoMat
    );
    pad.position.y = 0.05;
    const ring = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.32, 0.045, 6, 16)),
      this.crystalCyanMat
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.12;
    const core = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(0.14, 0)),
      this.crystalCyanMat
    );
    core.position.y = 0.42;
    core.userData.animRole = 'flame';
    g.add(pad, ring, core);

    this.enableShadows(g, true, true);
    return g;
  }

  private makeArenaGate(): THREE.Group {
    const g = new THREE.Group();
    const pillarGeo = this.trackGeo(new THREE.BoxGeometry(0.18, 1.32, 0.22));
    const pLeft = new THREE.Mesh(pillarGeo, this.darkStoneMat);
    pLeft.position.set(-0.38, 0.66, 0);
    const pRight = new THREE.Mesh(pillarGeo, this.darkStoneMat);
    pRight.position.set(0.38, 0.66, 0);
    const barGeo = this.trackGeo(new THREE.BoxGeometry(0.68, 0.08, 0.08));
    for (let i = 0; i < 3; i++) {
      const bar = new THREE.Mesh(barGeo, this.emberMat);
      bar.position.set(0, 0.28 + i * 0.34, 0);
      bar.userData.animRole = 'arenaBar';
      g.add(bar);
    }
    const arch = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.98, 0.16, 0.24)),
      this.darkStoneMat
    );
    arch.position.set(0, 1.32, 0);
    g.add(pLeft, pRight, arch);
    this.enableShadows(g, true, true);
    return g;
  }

  private makeAirPocket(): THREE.Group {
    const g = new THREE.Group();
    const rim = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.42, 0.48, 0.12, 10)),
      this.darkStoneMat
    );
    rim.position.y = 0.06;

    const nozzle = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.26, 0.34, 0.14, 10)),
      this.indigoMat
    );
    nozzle.position.y = 0.17;

    const domeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 1.4,
        roughness: 0.18,
        metalness: 0.1,
        transparent: true,
        opacity: 0.72,
      })
    );
    const dome = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.3, 12, 10)),
      domeMat
    );
    dome.position.y = 0.36;

    const bubbleCoords: Array<[number, number, number, number]> = [
      [0, 0.74, 0, 0.08],
      [-0.14, 0.88, 0.08, 0.055],
      [0.13, 0.98, -0.06, 0.045],
    ];
    for (const [bx, by, bz, br] of bubbleCoords) {
      const bubble = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(br, 8, 8)),
        this.crystalCyanMat
      );
      bubble.position.set(bx, by, bz);
      bubble.userData.animRole = 'flame';
      g.add(bubble);
    }

    g.add(rim, nozzle, dome);
    this.enableShadows(g, true, true);
    return g;
  }

  private makeOxygenMushroom(): THREE.Group {
    const g = new THREE.Group();
    const rockBase = new THREE.Mesh(
      this.trackGeo(new THREE.DodecahedronGeometry(0.28, 0)),
      this.darkStoneMat
    );
    rockBase.scale.set(1.15, 0.42, 0.9);
    rockBase.position.y = 0.1;
    g.add(rockBase);

    const stemMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.82,
        metalness: 0.04,
      })
    );
    const capMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2dd4bf,
        emissive: 0x0d9488,
        emissiveIntensity: 1.35,
        roughness: 0.38,
        metalness: 0.08,
      })
    );

    const shrooms: Array<{ x: number; z: number; h: number; r: number }> = [
      { x: 0, z: 0, h: 0.44, r: 0.24 },
      { x: -0.22, z: 0.08, h: 0.3, r: 0.16 },
      { x: 0.21, z: -0.06, h: 0.26, r: 0.14 },
    ];
    for (const s of shrooms) {
      const stem = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(s.r * 0.26, s.r * 0.34, s.h, 7)),
        stemMat
      );
      stem.position.set(s.x, 0.1 + s.h * 0.5, s.z);
      const cap = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(s.r, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58)),
        capMat
      );
      cap.position.set(s.x, 0.1 + s.h, s.z);
      g.add(stem, cap);
    }

    const spore = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(0.055, 0)),
      this.crystalCyanMat
    );
    spore.position.set(0.05, 0.72, 0.08);
    spore.userData.animRole = 'flame';
    g.add(spore);

    this.enableShadows(g, true, true);
    return g;
  }

  private makeRope(): THREE.Group {
    const g = new THREE.Group();
    const strand = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 1.02, 8)),
      this.strawMat
    );
    strand.position.y = 0.5;
    g.add(strand);

    for (const ky of [0.18, 0.5, 0.82]) {
      const knot = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.08, 0.03, 6, 10)),
        this.woodMat
      );
      knot.rotation.x = Math.PI / 2;
      knot.position.y = ky;
      g.add(knot);
    }

    this.enableShadows(g, true, false);
    return g;
  }

  private makeUpdraft(): THREE.Group {
    const g = new THREE.Group();
    const swirlMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.15,
        transparent: true,
        opacity: 0.52,
        roughness: 0.25,
      })
    );
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.24 + (i % 2) * 0.06, 0.028, 6, 14)),
        swirlMat
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 0.18 + i * 0.22, 0);
      ring.userData.animRole = 'flame';
      g.add(ring);
    }
    return g;
  }

  private makeLootbox(): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.68, 0.42, 0.52)),
      this.woodMat
    );
    body.position.y = 0.21;
    const lid = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.72, 0.14, 0.56)),
      this.darkWoodMat
    );
    lid.position.y = 0.48;
    const trim = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.74, 0.06, 0.58)),
      this.goldMat
    );
    trim.position.y = 0.41;
    const lock = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.14, 0.16, 0.08)),
      this.goldMat
    );
    lock.position.set(0, 0.36, 0.27);
    const gem = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(0.075, 0)),
      this.crystalCyanMat
    );
    gem.position.set(0, 0.63, 0);
    gem.userData.animRole = 'flame';

    g.add(body, lid, trim, lock, gem);
    this.enableShadows(g, true, true);
    return g;
  }

  /* PATCH 5.0 ETAPA A.4: Modelos de automação desativados e preservados para o futuro
  private makeMiningRod(): THREE.Group {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.84, 0.18, 0.84)),
      this.darkStoneMat
    );
    base.position.y = 0.09;
    const frame = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.56, 0.42, 0.56)),
      this.ironMat
    );
    frame.position.y = 0.39;
    const drill = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.2, 0.46, 8)),
      this.crystalCyanMat
    );
    drill.rotation.x = Math.PI;
    drill.position.y = 0.28;
    const pylon = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 0.55, 8)),
      this.goldMat
    );
    pylon.position.set(0.22, 0.72, -0.18);
    const beacon = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(0.1, 0)),
      this.crystalCyanMat
    );
    beacon.position.set(0.22, 1.04, -0.18);
    beacon.userData.animRole = 'flame';

    g.add(base, frame, drill, pylon, beacon);
    this.enableShadows(g, true, true);
    return g;
  }

  private makeRoboticArm(): THREE.Group {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.32, 0.38, 0.16, 10)),
      this.ironMat
    );
    base.position.y = 0.08;
    const turret = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 0.24, 8)),
      this.goldMat
    );
    turret.position.y = 0.28;
    const armLower = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.12, 0.46, 0.12)),
      this.ironMat
    );
    armLower.position.set(0.06, 0.52, 0);
    armLower.rotation.z = -0.35;
    const armUpper = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.42, 0.1, 0.1)),
      this.silverMat
    );
    armUpper.position.set(0.28, 0.72, 0);
    const claw = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.14, 0.16, 0.18)),
      this.goldMat
    );
    claw.position.set(0.48, 0.68, 0);

    g.add(base, turret, armLower, armUpper, claw);
    this.enableShadows(g, true, true);
    return g;
  }

  private makePowerPlant(): THREE.Group {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.92, 0.26, 0.92)),
      this.darkStoneMat
    );
    base.position.y = 0.13;
    const furnace = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.46, 0.44, 0.52)),
      this.ironMat
    );
    furnace.position.set(-0.14, 0.48, 0);
    const core = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.24, 0.22, 0.08)),
      this.emberMat
    );
    core.position.set(-0.14, 0.42, 0.26);
    core.userData.animRole = 'flame';
    const solarPanel = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.44, 0.06, 0.62)),
      this.rareBlueMat
    );
    solarPanel.position.set(0.22, 0.66, 0.04);
    solarPanel.rotation.z = -0.32;
    const stack = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.09, 0.12, 0.65, 8)),
      this.ironMat
    );
    stack.position.set(-0.22, 0.88, -0.14);

    g.add(base, furnace, core, solarPanel, stack);
    this.enableShadows(g, true, true);
    return g;
  }
  */

  public dispose() {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.templates.clear();
    this.chestTemplates.clear();
  }
}
