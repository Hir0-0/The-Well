/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * modelLoader3D.ts - Loader real de assets 3D Crocotile3D (.obj + .mtl + PNG dataURL)
 * com normalização automática de pivô (min.y = 0, centro XZ = 0), cache por versão e
 * fallback automático para modelos procedurais multi-parte (zero 404).
 */

import * as THREE from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';
import { CustomModel3D, Model3DManager, Model3DSlotId } from '../renderCommon/game/models3d';
import { ProceduralModelPack3D } from './proceduralModels3D';
import type { ProceduralTexturePack25D } from './proceduralTextures';

const TRANSPARENT_1X1_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=';

const _bbox = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();

interface CachedCustomTemplate {
  versionSignature: string;
  group: THREE.Group;
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

export class ModelLoader3D {
  private readonly proceduralPack: ProceduralModelPack3D;
  private readonly customCache: Map<string, CachedCustomTemplate> = new Map();
  private readonly maxAnisotropy: number;
  private lastKnownVersion = -1;

  constructor(textures: ProceduralTexturePack25D, maxAnisotropy: number) {
    this.proceduralPack = new ProceduralModelPack3D(textures);
    this.maxAnisotropy = maxAnisotropy;
  }

  public hasCustomModel(slot: Model3DSlotId): boolean {
    return !!Model3DManager.getInstance().getModelForSlot(slot);
  }

  /**
   * Instancia um modelo 3D pronto para cena (custom Crocotile3D se vinculado ao slot,
   * ou modelo procedural multi-parte como fallback padrão).
   */
  public instantiate(slot: Model3DSlotId): THREE.Group {
    const manager = Model3DManager.getInstance();
    if (this.lastKnownVersion !== manager.version) {
      this.pruneStaleCustomCache(manager);
      this.lastKnownVersion = manager.version;
    }

    const custom = manager.getModelForSlot(slot);
    if (custom) {
      const tpl = this.getOrBuildCustomTemplate(custom);
      if (tpl) {
        const clone = tpl.clone(true);
        // Se for porta customizada sem folha marcada, envolve em pivô de dobradiça na borda esquerda
        if (slot === 'struct_door_wood') {
          let hasDoorLeaf = false;
          clone.traverse((o) => {
            if (o.userData?.animRole === 'doorLeaf') hasDoorLeaf = true;
          });
          if (!hasDoorLeaf) {
            const pivotWrapper = new THREE.Group();
            const hinge = new THREE.Group();
            hinge.position.set(-0.4, 0, 0);
            hinge.userData.animRole = 'doorLeaf';
            clone.position.x += 0.4;
            hinge.add(clone);
            pivotWrapper.add(hinge);
            return pivotWrapper;
          }
        }
        return clone;
      }
    }

    return this.proceduralPack.instantiate(slot) || new THREE.Group();
  }

  public instantiateFloorChest(rarity: 'common' | 'rare' | 'epic', opened: boolean): THREE.Group {
    const custom = Model3DManager.getInstance().getModelForSlot('struct_chest_wood');
    if (custom && !opened) {
      const tpl = this.getOrBuildCustomTemplate(custom);
      if (tpl) return tpl.clone(true);
    }
    return this.proceduralPack.instantiateFloorChest(rarity, opened);
  }

  private getOrBuildCustomTemplate(custom: CustomModel3D): THREE.Group | null {
    const sig = `${custom.id}:${custom.scaleMultiplier}:${custom.yOffset}:${custom.rotYDeg}:${custom.objText.length}:${custom.mtlText?.length ?? 0}:${custom.pngDataUrl?.length ?? 0}`;
    const cached = this.customCache.get(custom.id);
    if (cached && cached.versionSignature === sig) {
      return cached.group;
    }

    if (cached) {
      this.disposeCachedEntry(cached);
      this.customCache.delete(custom.id);
    }

    try {
      const built = this.parseCrocotileBundle(custom);
      this.customCache.set(custom.id, {
        versionSignature: sig,
        group: built.group,
        disposables: built.disposables,
      });
      return built.group;
    } catch (err) {
      console.warn(`[ModelLoader3D] Falha ao carregar .obj "${custom.name}":`, err);
      return null;
    }
  }

  private parseCrocotileBundle(custom: CustomModel3D): {
    group: THREE.Group;
    disposables: CachedCustomTemplate['disposables'];
  } {
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const loadingManager = new THREE.LoadingManager();
    loadingManager.setURLModifier((url) => {
      if (url.startsWith('data:')) return url;
      if (custom.pngDataUrl) return custom.pngDataUrl;
      return TRANSPARENT_1X1_PNG;
    });

    let pngTexture: THREE.Texture | null = null;
    if (custom.pngDataUrl && typeof Image !== 'undefined') {
      const img = new Image();
      img.src = custom.pngDataUrl;
      pngTexture = new THREE.Texture(img);
      pngTexture.colorSpace = THREE.SRGBColorSpace;
      pngTexture.magFilter = THREE.NearestFilter;
      pngTexture.minFilter = THREE.LinearMipmapLinearFilter;
      pngTexture.anisotropy = Math.min(4, this.maxAnisotropy);
      if (img.complete) {
        pngTexture.needsUpdate = true;
      } else {
        img.onload = () => {
          if (pngTexture) pngTexture.needsUpdate = true;
        };
      }
      textures.push(pngTexture);
    }

    const objLoader = new OBJLoader(loadingManager);
    if (custom.mtlText && custom.mtlText.trim().length > 0) {
      const mtlLoader = new MTLLoader(loadingManager);
      const materialCreator = mtlLoader.parse(custom.mtlText, '');
      materialCreator.preload();
      objLoader.setMaterials(materialCreator);
    }

    const rawGroup = objLoader.parse(custom.objText);

    // Normaliza materiais & sombras (aplica PNG caso .mtl não exista ou não tenha mapa)
    rawGroup.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      if (mesh.geometry) {
        geometries.push(mesh.geometry);
      }

      const applyTextureFixes = (mat: THREE.Material): THREE.Material => {
        const std = mat as THREE.MeshStandardMaterial & { map?: THREE.Texture | null };
        if (pngTexture && !std.map) {
          std.map = pngTexture;
        }
        if (std.map) {
          std.map.colorSpace = THREE.SRGBColorSpace;
          std.map.magFilter = THREE.NearestFilter;
          std.map.anisotropy = Math.min(4, this.maxAnisotropy);
          std.map.needsUpdate = true;
        }
        std.needsUpdate = true;
        materials.push(mat);
        return mat;
      };

      if (Array.isArray(mesh.material)) {
        if (mesh.material.length === 0) {
          const fallback = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: pngTexture || undefined,
            roughness: 0.78,
            metalness: 0.06,
          });
          materials.push(fallback);
          mesh.material = fallback;
        } else {
          mesh.material = mesh.material.map(applyTextureFixes);
        }
      } else if (mesh.material) {
        mesh.material = applyTextureFixes(mesh.material);
      } else {
        const fallback = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: pngTexture || undefined,
          roughness: 0.78,
          metalness: 0.06,
        });
        materials.push(fallback);
        mesh.material = fallback;
      }
    });

    // Normalização de escala, rotação e pivô centro-base (min.y = 0)
    rawGroup.updateMatrixWorld(true);
    _bbox.setFromObject(rawGroup);
    if (!_bbox.isEmpty()) {
      _bbox.getSize(_size);
      _bbox.getCenter(_center);
      const maxHorizontal = Math.max(0.001, _size.x, _size.z, _size.y * 0.5);
      const baseScale = (0.94 / maxHorizontal) * custom.scaleMultiplier;

      rawGroup.position.set(
        -_center.x * baseScale,
        -_bbox.min.y * baseScale + custom.yOffset,
        -_center.z * baseScale
      );
      rawGroup.scale.setScalar(baseScale);
    }

    const wrapper = new THREE.Group();
    wrapper.rotation.y = THREE.MathUtils.degToRad(custom.rotYDeg || 0);
    wrapper.add(rawGroup);

    // Se for slot de árvore, marca para leve balanço procedural no vento
    if (
      custom.targetSlot === 'tree_oak' ||
      custom.targetSlot === 'tree_pine' ||
      custom.targetSlot === 'fruit_tree'
    ) {
      wrapper.userData.animRole = 'sway';
    }

    return {
      group: wrapper,
      disposables: { geometries, materials, textures },
    };
  }

  private pruneStaleCustomCache(manager: Model3DManager) {
    for (const [id, entry] of this.customCache.entries()) {
      const model = manager.getModel(id);
      if (!model) {
        this.disposeCachedEntry(entry);
        this.customCache.delete(id);
      }
    }
  }

  private disposeCachedEntry(entry: CachedCustomTemplate) {
    for (const g of entry.disposables.geometries) g.dispose();
    for (const m of entry.disposables.materials) m.dispose();
    for (const t of entry.disposables.textures) t.dispose();
  }

  public dispose() {
    for (const entry of this.customCache.values()) {
      this.disposeCachedEntry(entry);
    }
    this.customCache.clear();
    this.proceduralPack.dispose();
  }
}
