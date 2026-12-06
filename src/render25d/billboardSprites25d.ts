/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * billboardSprites25d.ts - Atlas de Billboards 2D estilo Octopath / Aseprite com 8 direções
 * (S, SE, E, NE, N, NW, W, SW), 3 frames de caminhada, itens dropados, projéteis animados
 * e integração ao vivo com spritesheets customizados do SpriteManager.
 */

import * as THREE from 'three';
import { SpriteManager } from '../renderCommon/game/sprites';
import { Model3DManager } from '../renderCommon/game/models3d';
import { GameRegistry } from '../renderCommon/game/data/customRegistry';
import { MOBS } from '../renderCommon/game/data/mobData';
import {
  ensureMobSpriteRegistered,
  isFixedBossMobId,
} from '../renderCommon/game/data/tibiaAssetsRegistry';
import type { Player, Direction } from '../renderCommon/game/player';
import type { MobInstance } from '../renderCommon/game/mobs';
import type { MerchantNPC } from '../renderCommon/game/npcManager';
import type { AmbientNpc } from '../renderCommon/game/ambientNpcManager';
import type { CombatProjectile } from '../renderCommon/game/combat';
import type { DiegeticFactionEnvoy } from '../renderCommon/game/diegeticWorld';
import type { MercenaryState } from '../renderCommon/game/mercenaryManager';
import {
  appearanceSignature,
  buildCharacterAtlasCanvas,
} from '../renderCommon/game/characterAppearance';

/**
 * 0 = S (down), 1 = SE, 2 = E (right), 3 = NE, 4 = N (up), 5 = NW, 6 = W (left), 7 = SW
 */
export type Dir8 = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export function vectorToDir8(dx: number, dy: number, fallback: Direction = 'down'): Dir8 {
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) {
    if (fallback === 'down') return 0;
    if (fallback === 'right') return 2;
    if (fallback === 'up') return 4;
    return 6;
  }
  const angle = Math.atan2(dy, dx); // 0 = E, PI/2 = S, PI/-PI = W, -PI/2 = N
  // Mapeia ângulo para 0=S, 1=SE, 2=E, 3=NE, 4=N, 5=NW, 6=W, 7=SW
  const deg = (angle * 180) / Math.PI; // -180..180
  if (deg >= 67.5 && deg < 112.5) return 0; // S
  if (deg >= 22.5 && deg < 67.5) return 1; // SE
  if (deg >= -22.5 && deg < 22.5) return 2; // E
  if (deg >= -67.5 && deg < -22.5) return 3; // NE
  if (deg >= -112.5 && deg < -67.5) return 4; // N
  if (deg >= -157.5 && deg < -112.5) return 5; // NW
  if (deg >= 112.5 && deg < 157.5) return 7; // SW
  return 6; // W
}

export function resolvePlayerDir8(player: Player, targetMob?: MobInstance | null): Dir8 {
  if (targetMob && !player.isMoving) {
    const dx = targetMob.renderX - player.renderX;
    const dy = targetMob.renderY - player.renderY;
    if (Math.hypot(dx, dy) > 0.25) {
      return vectorToDir8(dx, dy, player.facing);
    }
  }
  return vectorToDir8(0, 0, player.facing);
}

export function resolveMobDir8(mob: MobInstance, player: Player): Dir8 {
  if (mob.isMoving) {
    return vectorToDir8(mob.targetTileX - mob.startTileX, mob.targetTileY - mob.startTileY, 'right');
  }
  if (mob.isAggro) {
    return vectorToDir8(player.renderX - mob.renderX, player.renderY - mob.renderY, 'right');
  }
  // Direção determinística (Leste = 2) para evitar variação visual aleatória entre mobs do mesmo tipo
  return 2;
}

export function resolveNpcDir8(
  isMoving: boolean | undefined,
  dx: number,
  dy: number,
  fallback: Direction = 'down'
): Dir8 {
  if (isMoving && (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01)) {
    return vectorToDir8(dx, dy, fallback);
  }
  return vectorToDir8(0, 0, fallback);
}

export interface SpriteSlotTarget {
  sprite: THREE.Sprite;
  slotTex: THREE.Texture;
  boundSourceKey?: string;
}

export function createPooledSpriteSlotTexture(): THREE.Texture {
  const tex = new THREE.Texture();
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  return tex;
}

export function applySpriteFrame(
  slot: SpriteSlotTarget,
  image: HTMLImageElement | HTMLCanvasElement,
  sourceKey: string,
  col: number,
  row: number,
  cols: number,
  rows: number,
  flipX: boolean = false
) {
  if (slot.boundSourceKey !== sourceKey) {
    // Em WebGL2 (Three.js r150+), gl.texStorage2D aloca dimensões imutáveis por THREE.Texture.
    // Mutar slotTex.source entre spritesheets de dimensões diferentes (ex.: 1x1, 64x32, 96x32, 192x32)
    // corrompe ou trava o textura na GPU. Criamos uma nova THREE.Texture apenas quando a origem muda.
    const prevTex = slot.slotTex;
    const freshTex = new THREE.Texture(image);
    freshTex.colorSpace = THREE.SRGBColorSpace;
    freshTex.magFilter = THREE.NearestFilter;
    freshTex.minFilter = THREE.NearestFilter;
    freshTex.wrapS = THREE.RepeatWrapping;
    freshTex.wrapT = THREE.ClampToEdgeWrapping;
    freshTex.generateMipmaps = false;
    freshTex.needsUpdate = true;

    slot.slotTex = freshTex;
    slot.boundSourceKey = sourceKey;
    const mat = slot.sprite.material as THREE.SpriteMaterial;
    mat.map = freshTex;
    mat.needsUpdate = true;
    prevTex.dispose();
  }

  const slotTex = slot.slotTex;
  const safeCols = Math.max(1, cols);
  const safeRows = Math.max(1, rows);
  const safeCol = ((col % safeCols) + safeCols) % safeCols;
  const safeRow = ((row % safeRows) + safeRows) % safeRows;
  const su = 1 / safeCols;
  const sv = 1 / safeRows;
  const u0 = safeCol * su;
  const v0 = 1 - (safeRow + 1) * sv;

  if (flipX) {
    slotTex.repeat.set(-su, sv);
    slotTex.offset.set(u0 + su, v0);
  } else {
    slotTex.repeat.set(su, sv);
    slotTex.offset.set(u0, v0);
  }
}

interface HumanoidStyle {
  bodyColor: string;
  trimColor: string;
  hairColor: string;
  skinColor: string;
  hasHelmet?: boolean;
  hasCape?: boolean;
  hatKind?: 'none' | 'helmet' | 'wizard' | 'straw' | 'beret' | 'hood' | 'crown';
  weaponKind?: 'none' | 'sword' | 'hammer' | 'staff' | 'spear' | 'book' | 'crate' | 'lantern';
}

export class BillboardSpriteBank25D {
  private readonly atlasCache: Map<string, THREE.CanvasTexture> = new Map();
  private readonly emptyTex: THREE.CanvasTexture;

  private readonly lootBagTex: THREE.CanvasTexture;
  private readonly lootCorpseTex: THREE.CanvasTexture;
  private readonly lootRareTex: THREE.CanvasTexture;
  private readonly projectileTextures: Record<CombatProjectile['kind'], THREE.CanvasTexture>;

  constructor() {
    const emptyCanvas = document.createElement('canvas');
    emptyCanvas.width = 1;
    emptyCanvas.height = 1;
    this.emptyTex = this.createCanvasTex(emptyCanvas);
    this.lootBagTex = this.buildLootTexture('bag');
    this.lootCorpseTex = this.buildLootTexture('corpse');
    this.lootRareTex = this.buildLootTexture('rare');
    this.projectileTextures = {
      arrow: this.buildProjectileAtlas('arrow'),
      fireball: this.buildProjectileAtlas('fireball'),
      ice_shard: this.buildProjectileAtlas('ice_shard'),
      slash: this.buildProjectileAtlas('slash'),
      spark: this.buildProjectileAtlas('spark'),
    };
  }

  private createCanvasTex(canvas: HTMLCanvasElement): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }

  public bindCustomOrProcedural(
    slot: SpriteSlotTarget,
    customSpriteId: string | undefined,
    fallbackAtlas: THREE.CanvasTexture | null,
    fallbackSourceKey: string,
    fallbackCols: number,
    fallbackRows: number,
    dir8: Dir8,
    isMoving: boolean,
    gameTime: number
  ): boolean {
    if (customSpriteId) {
      const sp = SpriteManager.getInstance().getSprite(customSpriteId);
      const img = SpriteManager.getInstance().getImage(customSpriteId);
      if (sp && img && img.complete && img.naturalWidth > 0) {
        const fw = Math.max(1, sp.frameWidth || 32);
        const fh = Math.max(1, sp.frameHeight || 32);
        const rows = Math.max(1, sp.rows || 1);
        const cols =
          (sp.columns || 1) <= 1 && rows <= 1 && img.naturalWidth > fw && img.naturalHeight <= fh
            ? Math.max(1, Math.floor(img.naturalWidth / fw))
            : Math.max(1, sp.columns || sp.frameCount || 1);
        const totalInRow = rows >= 8 ? cols : Math.max(cols, sp.frameCount || cols);
        const step = isMoving
          ? Math.max(0, Math.floor(Math.max(0, gameTime) * Math.max(2, sp.fps || 8))) % totalInRow
          : 0;
        const sourceKey = `custom:${customSpriteId}:${img.naturalWidth}x${img.naturalHeight}:${sp.dataUrl}`;

        if (rows >= 8) {
          applySpriteFrame(slot, img, sourceKey, step, dir8, cols, rows, false);
        } else {
          // Spritesheet horizontal de 1 linha: espelha para Oeste (NW, W, SW)
          const flipX = dir8 === 5 || dir8 === 6 || dir8 === 7;
          const col = step % cols;
          const row = Math.floor(step / cols) % rows;
          applySpriteFrame(slot, img, sourceKey, col, row, cols, rows, flipX);
        }
        return true;
      }
      // Se existe sprite do Tibia aguardando download e não há fallback procedural desejado,
      // retorna false sem fazer upload de textura 1x1 vazia.
      if (!fallbackAtlas) {
        return false;
      }
    }

    if (!fallbackAtlas) return false;

    const walkCol = isMoving ? 1 + (Math.max(0, Math.floor(Math.max(0, gameTime) * 8)) % 2) : 0;
    applySpriteFrame(
      slot,
      fallbackAtlas.image as HTMLCanvasElement,
      fallbackSourceKey,
      walkCol,
      dir8,
      fallbackCols,
      fallbackRows,
      false
    );
    return true;
  }

  public bindPlayer(slot: SpriteSlotTarget, player: Player, dir8: Dir8, gameTime: number): boolean {
    const overrideId =
      Model3DManager.getInstance().getSprite2DOverride('sprite_player') ||
      GameRegistry.playerSpriteId ||
      undefined;

    if (overrideId) {
      // Ignora completamente o fallback procedural quando existe sprite do Tibia/customizado
      return this.bindCustomOrProcedural(slot, overrideId, null, '', 1, 1, dir8, player.isMoving, gameTime);
    }

    const hasArmor = player.equipment.armor?.itemId === 'iron_chestplate';
    const hasHelmet = player.equipment.helmet?.itemId === 'iron_helmet';
    const sig = appearanceSignature(player.appearance);
    const key = `hero_${sig}_${hasArmor ? 'a' : 't'}_${hasHelmet ? 'h' : 'c'}`;
    let atlas = this.atlasCache.get(key);
    if (!atlas) {
      const canvas = buildCharacterAtlasCanvas(player.appearance, {
        hasIronArmor: hasArmor,
        hasIronHelmet: hasHelmet,
        drawShadow: true,
        drawWeapon: true,
      });
      atlas = this.createCanvasTex(canvas);
      this.atlasCache.set(key, atlas);
    }

    return this.bindCustomOrProcedural(slot, undefined, atlas, `atlas:${key}`, 3, 8, dir8, player.isMoving, gameTime);
  }

  public bindPlayerLateral(slot: SpriteSlotTarget, player: Player, gameTime: number): boolean {
    const overrideId =
      Model3DManager.getInstance().getSprite2DOverride('sprite_player') ||
      GameRegistry.playerSpriteId ||
      undefined;

    const flipX = player.facing === 'left';
    if (overrideId) {
      const sp = SpriteManager.getInstance().getSprite(overrideId);
      const img = SpriteManager.getInstance().getImage(overrideId);
      if (sp && img && img.complete && img.naturalWidth > 0) {
        const fw = Math.max(1, sp.frameWidth || 32);
        const fh = Math.max(1, sp.frameHeight || 32);
        const rows = Math.max(1, sp.rows || 1);
        const cols =
          (sp.columns || 1) <= 1 && rows <= 1 && img.naturalWidth > fw && img.naturalHeight <= fh
            ? Math.max(1, Math.floor(img.naturalWidth / fw))
            : Math.max(1, sp.columns || sp.frameCount || 1);
        const totalInRow = rows >= 8 ? cols : Math.max(cols, sp.frameCount || cols);
        const step = player.isMoving
          ? Math.max(0, Math.floor(Math.max(0, gameTime) * Math.max(2, sp.fps || 8))) % totalInRow
          : 0;
        const sourceKey = `custom:${overrideId}:${img.naturalWidth}x${img.naturalHeight}:${sp.dataUrl}`;
        if (rows >= 8) {
          applySpriteFrame(slot, img, sourceKey, step, 2, cols, rows, flipX);
        } else {
          applySpriteFrame(slot, img, sourceKey, step % cols, Math.floor(step / cols) % rows, cols, rows, flipX);
        }
        return true;
      }
      // Aguarda carregamento da sprite 32x32 do Tibia sem fazer upload de 1x1 ou piscar fallback procedural
      return false;
    }

    const hasArmor = player.equipment.armor?.itemId === 'iron_chestplate';
    const hasHelmet = player.equipment.helmet?.itemId === 'iron_helmet';
    const sig = appearanceSignature(player.appearance);
    const key = `hero_${sig}_${hasArmor ? 'a' : 't'}_${hasHelmet ? 'h' : 'c'}`;
    let atlas = this.atlasCache.get(key);
    if (!atlas) {
      const canvas = buildCharacterAtlasCanvas(player.appearance, {
        hasIronArmor: hasArmor,
        hasIronHelmet: hasHelmet,
        drawShadow: true,
        drawWeapon: true,
      });
      atlas = this.createCanvasTex(canvas);
      this.atlasCache.set(key, atlas);
    }

    const walkCol = player.isMoving ? 1 + (Math.max(0, Math.floor(Math.max(0, gameTime) * 8)) % 2) : 0;
    applySpriteFrame(slot, atlas.image as HTMLCanvasElement, `atlas:${key}`, walkCol, 2, 3, 8, flipX);
    return true;
  }

  public bindMerchant(slot: SpriteSlotTarget, npc: MerchantNPC, dir8: Dir8, gameTime: number) {
    const key = `merchant_${npc.role}_${npc.color}_${npc.secondaryColor}`;
    let atlas = this.atlasCache.get(key);
    if (!atlas) {
      atlas = this.buildHumanoidAtlas({
        bodyColor: npc.color,
        trimColor: npc.secondaryColor,
        hairColor: npc.role === 'blacksmith' ? '#78350f' : '#334155',
        skinColor: '#fed7aa',
        hasCape: npc.role === 'alchemist' || npc.role === 'nomad',
        hatKind:
          npc.role === 'alchemist'
            ? 'wizard'
            : npc.role === 'general'
            ? 'beret'
            : npc.role === 'herbalist'
            ? 'straw'
            : 'none',
        weaponKind: npc.role === 'blacksmith' ? 'hammer' : npc.role === 'alchemist' ? 'staff' : 'none',
      });
      this.atlasCache.set(key, atlas);
    }

    const overrideId =
      Model3DManager.getInstance().getSprite2DOverride(npc.id) ||
      GameRegistry.npcSprites[npc.id];

    this.bindCustomOrProcedural(
      slot,
      overrideId,
      atlas,
      `atlas:${key}`,
      3,
      8,
      dir8,
      !!npc.isMoving,
      gameTime
    );
  }

  public bindAmbientNpc(slot: SpriteSlotTarget, npc: AmbientNpc, dir8: Dir8, gameTime: number) {
    const key = `amb_${npc.role}_${npc.primaryColor}_${npc.secondaryColor}`;
    let atlas = this.atlasCache.get(key);
    if (!atlas) {
      atlas = this.buildHumanoidAtlas({
        bodyColor: npc.primaryColor,
        trimColor: npc.secondaryColor,
        hairColor: npc.hairColor || '#451a03',
        skinColor: npc.skinColor || '#fed7aa',
        hasCape: npc.role === 'noble',
        hatKind:
          npc.role === 'guard'
            ? 'helmet'
            : npc.role === 'farmer'
            ? 'straw'
            : npc.role === 'scholar'
            ? 'hood'
            : npc.role === 'noble'
            ? 'beret'
            : 'none',
        weaponKind:
          npc.role === 'guard'
            ? 'spear'
            : npc.role === 'scholar'
            ? 'book'
            : npc.carryingCrate
            ? 'crate'
            : npc.hasLantern
            ? 'lantern'
            : 'none',
      });
      this.atlasCache.set(key, atlas);
    }

    const m3d = Model3DManager.getInstance();
    const customId =
      m3d.getSprite2DOverride(`ambient_${npc.role}`) ||
      m3d.getSprite2DOverride(npc.id) ||
      GameRegistry.npcSprites[npc.id] ||
      GameRegistry.npcSprites[`ambient_${npc.role}`];
    this.bindCustomOrProcedural(slot, customId, atlas, `atlas:${key}`, 3, 8, dir8, npc.isMoving, gameTime);
  }

  public bindFactionEnvoy(slot: SpriteSlotTarget, envoy: DiegeticFactionEnvoy, dir8: Dir8, gameTime: number) {
    const key = `envoy_${envoy.id}_${envoy.color}_${envoy.secondaryColor}`;
    let atlas = this.atlasCache.get(key);
    if (!atlas) {
      atlas = this.buildHumanoidAtlas({
        bodyColor: envoy.color,
        trimColor: envoy.secondaryColor,
        hairColor: '#451a03',
        skinColor: '#fed7aa',
        hasCape: true,
        hatKind: envoy.factionId === 'faction_alquimistas_radicais' ? 'hood' : envoy.factionId === 'faction_ferro_rubro' ? 'helmet' : 'beret',
        weaponKind: envoy.factionId === 'faction_alquimistas_radicais' ? 'book' : envoy.factionId === 'faction_ferro_rubro' ? 'hammer' : 'spear',
      });
      this.atlasCache.set(key, atlas);
    }
    const customId =
      Model3DManager.getInstance().getSprite2DOverride(envoy.id) ||
      GameRegistry.npcSprites[envoy.id];
    this.bindCustomOrProcedural(slot, customId, atlas, `atlas:${key}`, 3, 8, dir8, false, gameTime);
  }

  public bindMercenary(slot: SpriteSlotTarget, merc: MercenaryState, dir8: Dir8, gameTime: number) {
    const key = `merc_${merc.def.id}_${merc.def.color}_${merc.def.secondaryColor}`;
    let atlas = this.atlasCache.get(key);
    if (!atlas) {
      atlas = this.buildHumanoidAtlas({
        bodyColor: merc.def.color,
        trimColor: merc.def.secondaryColor,
        hairColor: '#1e293b',
        skinColor: '#fed7aa',
        hasCape: merc.def.role === 'vanguard' || merc.def.role === 'arcanist',
        hatKind: merc.def.hatKind,
        weaponKind: merc.def.weaponKind,
      });
      this.atlasCache.set(key, atlas);
    }
    const customId =
      Model3DManager.getInstance().getSprite2DOverride(merc.def.id) ||
      GameRegistry.npcSprites[merc.def.id];
    this.bindCustomOrProcedural(slot, customId, atlas, `atlas:${key}`, 3, 8, dir8, merc.isMoving, gameTime);
  }

  public bindMob(slot: SpriteSlotTarget, mob: MobInstance, dir8: Dir8, gameTime: number): boolean {
    const canonicalId = mob.mobId || mob.def.id;
    const canonicalDef = MOBS[canonicalId] || GameRegistry.mobs[canonicalId] || mob.def;
    const isBoss = !!(canonicalDef.isBoss || canonicalDef.isWorldBoss || isFixedBossMobId(canonicalId));
    const spritePath = canonicalDef.spritePath || mob.def.spritePath;

    // Bosses possuem sprite 100% fixa e imutável; mobs comuns usam mapeamento determinístico por canonicalId.
    const editorOverride = isBoss
      ? undefined
      : Model3DManager.getInstance().getSprite2DOverride(`mob_${canonicalId}`);
    const resolvedId =
      editorOverride ||
      ensureMobSpriteRegistered(
        canonicalId,
        canonicalDef.name,
        isBoss ? canonicalDef.customSpriteId : canonicalDef.customSpriteId || mob.def.customSpriteId,
        spritePath
      );

    const isAnimated =
      mob.isMoving || canonicalId === 'green_slime' || canonicalId === 'loot_slime' || canonicalId === 'tibia_slime';

    if (resolvedId) {
      // Se existe sprite do Tibia (spritePath/customSpriteId), ignora 100% o fallback procedural
      return this.bindCustomOrProcedural(slot, resolvedId, null, '', 1, 1, dir8, isAnimated, gameTime);
    }

    // Fallback procedural APENAS se o mob não possuir spritePath nem customSpriteId (mods sem PNG)
    const key = `mob_${canonicalId}_${canonicalDef.spriteColor || '#ef4444'}_${isBoss ? 'boss' : 'n'}`;
    let atlas = this.atlasCache.get(key);
    if (!atlas) {
      atlas = this.buildMobAtlas(mob);
      this.atlasCache.set(key, atlas);
    }

    return this.bindCustomOrProcedural(slot, undefined, atlas, `atlas:${key}`, 3, 8, dir8, isAnimated, gameTime);
  }

  public bindLoot(slot: SpriteSlotTarget, isCorpse: boolean, isRare: boolean, gameTime: number = 0) {
    const tex = isCorpse ? this.lootCorpseTex : isRare ? this.lootRareTex : this.lootBagTex;
    const slotKey = isCorpse ? 'loot_corpse' : isRare ? 'loot_rare' : 'loot_bag';
    const customId = Model3DManager.getInstance().getSprite2DOverride(slotKey);
    if (customId) {
      this.bindCustomOrProcedural(slot, customId, tex, `loot:${slotKey}`, 1, 1, 0, true, gameTime);
      return;
    }
    applySpriteFrame(slot, tex.image as HTMLCanvasElement, `loot:${slotKey}`, 0, 0, 1, 1, false);
  }

  public bindProjectile(slot: SpriteSlotTarget, proj: CombatProjectile, progress: number) {
    const tex = this.projectileTextures[proj.kind] || this.projectileTextures.spark;
    const projKey = `proj:${proj.kind}`;
    const customId = Model3DManager.getInstance().getSprite2DOverride(`proj_${proj.kind}`);
    const dx = proj.targetX - proj.startX;
    if (customId) {
      const dir8: Dir8 = dx < -0.05 ? 6 : 2;
      this.bindCustomOrProcedural(slot, customId, tex, projKey, 4, 1, dir8, true, progress * 1.2);
      return;
    }
    const frame = Math.min(3, Math.max(0, Math.floor(progress * 4)));
    applySpriteFrame(slot, tex.image as HTMLCanvasElement, projKey, frame, 0, 4, 1, dx < -0.05);
  }

  private buildHumanoidAtlas(style: HumanoidStyle): THREE.CanvasTexture {
    const cw = 32;
    const ch = 32;
    const canvas = document.createElement('canvas');
    canvas.width = cw * 3;
    canvas.height = ch * 8;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    for (let dir = 0; dir < 8; dir++) {
      const d = dir as Dir8;
      const isBack = d === 3 || d === 4 || d === 5;
      const isSide = d === 2 || d === 6;
      const isDiag = d === 1 || d === 3 || d === 5 || d === 7;
      const faceXSign = d === 1 || d === 2 || d === 3 ? 1 : d === 5 || d === 6 || d === 7 ? -1 : 0;

      for (let frame = 0; frame < 3; frame++) {
        const ox = frame * cw;
        const oy = dir * ch;
        const bob = frame === 1 ? -1 : frame === 2 ? 0 : 0;
        const legA = frame === 1 ? -2 : frame === 2 ? 2 : 0;
        const legB = -legA;

        // Contorno sutil / sombra base nos pés
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(ox + 9, oy + 28, 14, 2);

        // Capa traseira visível quando não está de costas (ou cobrindo costas em N/NE/NW)
        if (style.hasCape && isBack) {
          ctx.fillStyle = '#991b1b';
          ctx.fillRect(ox + 9, oy + 12 + bob, 14, 13);
        }

        // Pernas / Botas
        ctx.fillStyle = '#451a03';
        if (isSide) {
          ctx.fillRect(ox + 13 + legA, oy + 23, 5, 6);
          ctx.fillRect(ox + 13 + legB, oy + 23, 5, 6);
        } else {
          ctx.fillRect(ox + 10, oy + 23 + (frame === 1 ? -1 : 0), 5, 6);
          ctx.fillRect(ox + 17, oy + 23 + (frame === 2 ? -1 : 0), 5, 6);
        }

        // Tronco / Armadura
        const torsoW = isSide ? 10 : isDiag ? 11 : 12;
        const torsoX = ox + Math.floor((32 - torsoW) / 2);
        ctx.fillStyle = style.bodyColor;
        ctx.fillRect(torsoX, oy + 13 + bob, torsoW, 11);

        // Detalhe peitoral / avental / fivela
        if (!isBack) {
          ctx.fillStyle = style.trimColor;
          ctx.fillRect(torsoX + Math.floor(torsoW / 2) - 2 + faceXSign, oy + 14 + bob, 4, 6);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(torsoX, oy + 21 + bob, torsoW, 2);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(torsoX + Math.floor(torsoW / 2) - 1 + faceXSign, oy + 21 + bob, 3, 2);
        } else if (style.hasCape) {
          ctx.fillStyle = '#b91c1c';
          ctx.fillRect(torsoX + 1, oy + 13 + bob, torsoW - 2, 11);
        }

        // Cabeça
        const headW = isSide ? 9 : 10;
        const headX = ox + Math.floor((32 - headW) / 2);
        ctx.fillStyle = style.skinColor;
        ctx.fillRect(headX, oy + 5 + bob, headW, 8);

        // Cabelo / Chapéu / Elmo
        if (style.hatKind === 'helmet') {
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(headX - 1, oy + 3 + bob, headW + 2, isBack ? 9 : 6);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(ox + 14, oy + 1 + bob, 4, 2);
          if (!isBack) {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(headX + 1 + (faceXSign > 0 ? 2 : 0), oy + 8 + bob, headW - 3, 2);
          }
        } else if (style.hatKind === 'wizard') {
          ctx.fillStyle = '#581c87';
          ctx.fillRect(headX - 2, oy + 5 + bob, headW + 4, 2);
          ctx.fillRect(headX + 1, oy + 2 + bob, headW - 2, 3);
          ctx.fillRect(ox + 14, oy + 0 + bob, 4, 2);
        } else if (style.hatKind === 'straw') {
          ctx.fillStyle = '#eab308';
          ctx.fillRect(headX - 3, oy + 5 + bob, headW + 6, 2);
          ctx.fillRect(headX + 1, oy + 3 + bob, headW - 2, 3);
        } else if (style.hatKind === 'beret') {
          ctx.fillStyle = '#9f1239';
          ctx.fillRect(headX - 1, oy + 3 + bob, headW + 2, 3);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(headX + headW - 2, oy + 2 + bob, 2, 3);
        } else if (style.hatKind === 'hood') {
          ctx.fillStyle = style.bodyColor;
          ctx.fillRect(headX - 1, oy + 3 + bob, headW + 2, isBack ? 9 : 4);
        } else {
          ctx.fillStyle = style.hairColor;
          ctx.fillRect(headX - 1, oy + 3 + bob, headW + 2, isBack ? 9 : 4);
        }

        // Olhos direcionais (invisíveis de costas)
        if (!isBack && style.hatKind !== 'helmet') {
          ctx.fillStyle = '#0f172a';
          if (isSide) {
            const eyeX = faceXSign > 0 ? headX + headW - 3 : headX + 1;
            ctx.fillRect(eyeX, oy + 8 + bob, 2, 2);
          } else {
            ctx.fillRect(headX + 2 + faceXSign, oy + 8 + bob, 2, 2);
            ctx.fillRect(headX + headW - 4 + faceXSign, oy + 8 + bob, 2, 2);
          }
        }

        // Arma / Adereço direcional
        const armX = faceXSign >= 0 ? torsoX + torsoW : torsoX - 3;
        if (style.weaponKind === 'sword') {
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(armX, oy + 9 + bob + (frame === 1 ? -1 : 0), 2, 10);
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(armX - 1, oy + 17 + bob, 4, 2);
        } else if (style.weaponKind === 'spear') {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(armX, oy + 6 + bob, 2, 20);
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(armX - 1, oy + 3 + bob, 4, 4);
        } else if (style.weaponKind === 'staff') {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(armX, oy + 7 + bob, 2, 19);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(armX - 1, oy + 5 + bob, 4, 3);
        } else if (style.weaponKind === 'hammer') {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(armX, oy + 12 + bob, 2, 10);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(armX - 2, oy + 10 + bob, 6, 4);
        } else if (style.weaponKind === 'lantern') {
          ctx.fillStyle = '#facc15';
          ctx.fillRect(armX - 1, oy + 15 + bob, 4, 5);
        }
      }
    }

    return this.createCanvasTex(canvas);
  }

  private buildMobAtlas(mob: MobInstance): THREE.CanvasTexture {
    const cw = 32;
    const ch = 32;
    const canvas = document.createElement('canvas');
    canvas.width = cw * 3;
    canvas.height = ch * 8;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    const id = mob.def.id;
    const arch = mob.def.archetype;
    const primary = mob.def.spriteColor || '#ef4444';
    const secondary = mob.def.secondaryColor || '#86efac';
    const eyeColor = mob.def.eyeColor || '#facc15';

    for (let dir = 0; dir < 8; dir++) {
      const d = dir as Dir8;
      const isBack = d === 3 || d === 4 || d === 5;
      const isSide = d === 2 || d === 6;
      const xSign = d === 1 || d === 2 || d === 3 ? 1 : d === 5 || d === 6 || d === 7 ? -1 : 0;

      for (let frame = 0; frame < 3; frame++) {
        const ox = frame * cw;
        const oy = dir * ch;
        const bob = frame === 1 ? -1 : frame === 2 ? 1 : 0;

        if (id === 'green_slime' || id === 'loot_slime' || arch === 'slime') {
          const sq = frame === 1 ? 2 : frame === 2 ? -1 : 0;
          if (id === 'loot_slime') {
            ctx.fillStyle = 'rgba(250, 204, 21, 0.38)';
            ctx.fillRect(ox + 4 - sq, oy + 12 + sq, 24 + sq * 2, 17 - sq);
          }
          ctx.fillStyle = primary;
          ctx.fillRect(ox + 6 - sq, oy + 14 + sq, 20 + sq * 2, 14 - sq);
          ctx.fillStyle = id === 'loot_slime' ? '#e9d5ff' : secondary;
          ctx.fillRect(ox + 9 - sq, oy + 16 + sq, 9, 4);
          if (id === 'loot_slime') {
            ctx.fillStyle = '#fde047';
            ctx.fillRect(ox + 13, oy + 20 + sq, 6, 5);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(ox + 14, oy + 15 + sq, 2, 2);
          }
          if (mob.def.isBoss) {
            ctx.fillStyle = '#facc15';
            ctx.fillRect(ox + 10, oy + 11 + sq, 12, 3);
          }
          if (!isBack) {
            ctx.fillStyle = id === 'loot_slime' ? '#fef08a' : mob.def.isBoss ? eyeColor : '#0f172a';
            ctx.fillRect(ox + 11 + xSign * 2, oy + 18 + sq, 2, 3);
            ctx.fillRect(ox + 18 + xSign * 2, oy + 18 + sq, 2, 3);
          }
        } else if (id === 'wild_rabbit' || arch === 'critter') {
          ctx.fillStyle = primary || '#e7e5e4';
          const bodyW = isSide ? 14 : 11;
          const bx = ox + Math.floor((32 - bodyW) / 2);
          ctx.fillRect(bx, oy + 16 + bob, bodyW, 10);
          ctx.fillStyle = secondary || '#d6d3d1';
          ctx.fillRect(ox + 12 + xSign * 2, oy + 8 + bob, 2, 8);
          ctx.fillRect(ox + 17 + xSign * 2, oy + 8 + bob, 2, 8);
          if (isBack) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(ox + 14, oy + 21 + bob, 4, 4);
          } else {
            ctx.fillStyle = mob.def.eyeColor || '#f43f5e';
            ctx.fillRect(ox + 15 + xSign * 3, oy + 18 + bob, 2, 2);
          }
        } else if (id === 'wild_wolf' || id === 'brown_bear' || arch === 'quadruped' || arch === 'beast') {
          const bodyW = isSide ? 18 : 13;
          const bx = ox + Math.floor((32 - bodyW) / 2);
          ctx.fillStyle = primary;
          ctx.fillRect(bx, oy + 13 + bob, bodyW, 10);
          ctx.fillStyle = secondary;
          ctx.fillRect(bx + 2, oy + 14 + bob, Math.max(4, bodyW - 6), 3);
          // Patas animadas
          ctx.fillStyle = '#1f2937';
          ctx.fillRect(bx + 1, oy + 23 + (frame === 1 ? -1 : 0), 3, 6);
          ctx.fillRect(bx + bodyW - 4, oy + 23 + (frame === 2 ? -1 : 0), 3, 6);
          // Cabeça + orelhas/chifres direcionais
          const headX = isSide ? (xSign > 0 ? bx + bodyW - 6 : bx - 2) : ox + 11;
          ctx.fillStyle = primary;
          ctx.fillRect(headX, oy + 9 + bob, 9, 8);
          ctx.fillRect(headX + 1, oy + 6 + bob, 2, 3);
          ctx.fillRect(headX + 6, oy + 6 + bob, 2, 3);
          if (mob.def.isBoss) {
            ctx.fillStyle = '#facc15';
            ctx.fillRect(headX, oy + 4 + bob, 9, 2);
          }
          if (!isBack) {
            ctx.fillStyle = eyeColor;
            ctx.fillRect(headX + 2 + xSign, oy + 12 + bob, 2, 2);
            if (!isSide) ctx.fillRect(headX + 5 + xSign, oy + 12 + bob, 2, 2);
          }
        } else if (id === 'giant_spider' || arch === 'arachnid') {
          ctx.fillStyle = primary === '#ef4444' ? '#1e1b4b' : primary;
          ctx.fillRect(ox + 10, oy + 14 + bob, 12, 10);
          ctx.fillStyle = secondary === '#86efac' ? '#4c1d95' : secondary;
          for (let l = 0; l < 4; l++) {
            const lift = (l + frame) % 2 === 0 ? -1 : 1;
            ctx.fillRect(ox + 5, oy + 13 + l * 3 + lift, 5, 2);
            ctx.fillRect(ox + 22, oy + 13 + l * 3 - lift, 5, 2);
          }
          if (mob.def.isBoss) {
            ctx.fillStyle = '#facc15';
            ctx.fillRect(ox + 11, oy + 10 + bob, 10, 3);
          }
          if (!isBack) {
            ctx.fillStyle = eyeColor || '#ef4444';
            ctx.fillRect(ox + 12 + xSign * 2, oy + 17 + bob, 2, 2);
            ctx.fillRect(ox + 18 + xSign * 2, oy + 17 + bob, 2, 2);
          }
        } else if (arch === 'reptile') {
          ctx.fillStyle = primary;
          ctx.fillRect(ox + 8, oy + 16 + bob, 15, 8);
          ctx.fillStyle = secondary;
          ctx.fillRect(ox + 10, oy + 13 + bob, 10, 4);
          ctx.fillRect(ox + (xSign < 0 ? 22 : 4), oy + 19 + bob, 5, 3);
          if (mob.def.isBoss) {
            ctx.fillStyle = '#facc15';
            ctx.fillRect(ox + 11, oy + 10 + bob, 8, 2);
          }
          if (!isBack) {
            ctx.fillStyle = eyeColor;
            ctx.fillRect(ox + 12 + xSign * 2, oy + 16 + bob, 2, 2);
            ctx.fillRect(ox + 17 + xSign * 2, oy + 16 + bob, 2, 2);
          }
        } else {
          // Esqueletos, Bandidos, Corsários, Chefes (forma humanoide/boss 8 direções)
          const isSkeleton = id.includes('skeleton') || id.includes('wraith');
          ctx.fillStyle = isSkeleton ? primary || '#e5e7eb' : primary;
          ctx.fillRect(ox + 10, oy + 13 + bob, 12, 11);
          ctx.fillStyle = '#1f2937';
          ctx.fillRect(ox + 10, oy + 23 + (frame === 1 ? -1 : 0), 4, 6);
          ctx.fillRect(ox + 18, oy + 23 + (frame === 2 ? -1 : 0), 4, 6);
          ctx.fillStyle = isSkeleton ? '#f8fafc' : '#fed7aa';
          ctx.fillRect(ox + 11, oy + 5 + bob, 10, 8);
          if (mob.def.isBoss) {
            ctx.fillStyle = '#facc15';
            ctx.fillRect(ox + 9, oy + 2 + bob, 14, 3);
            ctx.fillRect(ox + 9, oy + 0 + bob, 2, 3);
            ctx.fillRect(ox + 15, oy + 0 + bob, 2, 3);
            ctx.fillRect(ox + 21, oy + 0 + bob, 2, 3);
          }
          if (!isBack) {
            ctx.fillStyle = mob.def.isBoss ? eyeColor || '#ef4444' : '#0f172a';
            ctx.fillRect(ox + 13 + xSign, oy + 8 + bob, 2, 2);
            ctx.fillRect(ox + 17 + xSign, oy + 8 + bob, 2, 2);
          }
        }
      }
    }

    return this.createCanvasTex(canvas);
  }

  private buildLootTexture(kind: 'bag' | 'corpse' | 'rare'): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    if (kind === 'corpse') {
      ctx.fillStyle = '#475569';
      ctx.fillRect(9, 8, 14, 19);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(11, 6, 10, 19);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(15, 10, 2, 10);
      ctx.fillRect(12, 13, 8, 2);
    } else if (kind === 'rare') {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(7, 13, 18, 13);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(7, 13, 18, 3);
      ctx.fillRect(14, 17, 4, 4);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(10, 9, 3, 3);
      ctx.fillRect(19, 8, 2, 2);
    } else {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(9, 13, 14, 13);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(11, 14, 10, 10);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(12, 11, 8, 3);
    }

    return this.createCanvasTex(c);
  }

  private buildProjectileAtlas(kind: CombatProjectile['kind']): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 32;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    for (let f = 0; f < 4; f++) {
      const ox = f * 32;
      if (kind === 'arrow') {
        ctx.fillStyle = '#92400e';
        ctx.fillRect(ox + 6, 15, 18, 2);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(ox + 22, 13, 5, 6);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(ox + 4, 13, 4, 6);
      } else if (kind === 'fireball') {
        const r = 7 + (f % 2) * 2;
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(ox + 16, 16, r + 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(ox + 16, 16, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(ox + 16, 16, Math.max(3, r - 3), 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === 'ice_shard') {
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(ox + 7, 13, 18, 6);
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(ox + 11, 14, 12, 4);
      } else if (kind === 'slash') {
        ctx.strokeStyle = f % 2 === 0 ? '#fef08a' : '#f97316';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ox + 16, 16, 9 + f, -0.8, 1.4);
        ctx.stroke();
      } else {
        const rad = 4 + f * 2;
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(ox + 16, 16, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ox + 14, 14, 4, 4);
      }
    }

    return this.createCanvasTex(c);
  }

  public dispose() {
    for (const tex of this.atlasCache.values()) tex.dispose();
    this.atlasCache.clear();
    this.emptyTex.dispose();
    this.lootBagTex.dispose();
    this.lootCorpseTex.dispose();
    this.lootRareTex.dispose();
    for (const tex of Object.values(this.projectileTextures)) tex.dispose();
  }
}
