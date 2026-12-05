/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * tibiaAssetsRegistry.ts - Registro central de URLs e metadados dos assets visuais
 * migrados dos repositórios do Tibia (Tibia 7.40 + protótipos HTML5/Phaser) para `public/assets/tibia/`.
 */

import { SpriteManager } from '../sprites';

export interface TibiaMobSpriteMeta {
  spriteId: string;
  label: string;
  url: string;
  frameWidth: number;
  frameHeight: number;
  frameCount: number;
  columns: number;
  rows: number;
  fps: number;
}

export interface TibiaItemSpriteMeta {
  spriteId: string;
  label: string;
  url: string;
}

/**
 * Resolve o caminho de um asset dentro de `public/assets/tibia/` de forma compatível
 * tanto com `vite dev` quanto com deploys em subpath ou `base: './'` no GitHub Pages.
 */
export function resolveTibiaAssetUrl(relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, '');
  const base = (typeof import.meta !== 'undefined' && (import.meta as any).env?.BASE_URL) || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}assets/tibia/${clean}`;
}

// ============================================================================
// 1. MOBS CLÁSSICOS DO TIBIA 7.4 (22 spritesheets animados em public/assets/tibia/mobs/)
// ============================================================================

export const TIBIA_MOB_SPRITE_META = {
  tibia_rat: {
    spriteId: 'tibia_mob_rat',
    label: 'Tibia Rat (3 frames)',
    url: resolveTibiaAssetUrl('mobs/tibia_rat.png'),
    frameWidth: 32,
    frameHeight: 32,
    frameCount: 3,
    columns: 3,
    rows: 1,
    fps: 6,
  },
  cave_rat: {
    spriteId: 'tibia_mob_cave_rat',
    label: 'Tibia Cave Rat (3 frames)',
    url: resolveTibiaAssetUrl('mobs/cave_rat.png'),
    frameWidth: 32,
    frameHeight: 32,
    frameCount: 3,
    columns: 3,
    rows: 1,
    fps: 6,
  },
  tibia_troll: {
    spriteId: 'tibia_mob_troll',
    label: 'Tibia Troll (3 frames)',
    url: resolveTibiaAssetUrl('mobs/tibia_troll.png'),
    frameWidth: 32,
    frameHeight: 32,
    frameCount: 3,
    columns: 3,
    rows: 1,
    fps: 6,
  },
  tibia_scarab: {
    spriteId: 'tibia_mob_scarab',
    label: 'Tibia Scarab (3 frames)',
    url: resolveTibiaAssetUrl('mobs/tibia_scarab.png'),
    frameWidth: 32,
    frameHeight: 32,
    frameCount: 3,
    columns: 3,
    rows: 1,
    fps: 7,
  },
  tibia_minotaur: {
    spriteId: 'tibia_mob_minotaur',
    label: 'Tibia Minotaur (3 frames)',
    url: resolveTibiaAssetUrl('mobs/tibia_minotaur.png'),
    frameWidth: 32,
    frameHeight: 32,
    frameCount: 3,
    columns: 3,
    rows: 1,
    fps: 6,
  },
  tibia_poison_spider: {
    spriteId: 'tibia_mob_poison_spider',
    label: 'Tibia Poison Spider (3 frames)',
    url: resolveTibiaAssetUrl('mobs/tibia_poison_spider.png'),
    frameWidth: 32,
    frameHeight: 32,
    frameCount: 3,
    columns: 3,
    rows: 1,
    fps: 8,
  },
  tibia_rotworm: {
    spriteId: 'tibia_mob_rotworm',
    label: 'Tibia Rotworm (6 frames)',
    url: resolveTibiaAssetUrl('mobs/tibia_rotworm.png'),
    frameWidth: 32,
    frameHeight: 32,
    frameCount: 6,
    columns: 6,
    rows: 1,
    fps: 7,
  },
  tibia_slime: {
    spriteId: 'tibia_mob_slime',
    label: 'Tibia Slime (6 frames)',
    url: resolveTibiaAssetUrl('mobs/tibia_slime.png'),
    frameWidth: 32,
    frameHeight: 32,
    frameCount: 6,
    columns: 6,
    rows: 1,
    fps: 6,
  },
  tibia_orc: {
    spriteId: 'tibia_mob_orc',
    label: 'Tibia Orc (3 frames)',
    url: resolveTibiaAssetUrl('mobs/tibia_orc.png'),
    frameWidth: 32,
    frameHeight: 32,
    frameCount: 3,
    columns: 3,
    rows: 1,
    fps: 6,
  },
  tibia_yeti: {
    spriteId: 'tibia_mob_yeti',
    label: 'Tibia Yeti (64x64, 3 frames)',
    url: resolveTibiaAssetUrl('mobs/tibia_yeti.png'),
    frameWidth: 64,
    frameHeight: 64,
    frameCount: 3,
    columns: 3,
    rows: 1,
    fps: 5,
  },
  tibia_ghoul: {
    spriteId: 'tibia_mob_ghoul',
    label: 'Tibia Ghoul (3 frames)',
    url: resolveTibiaAssetUrl('mobs/tibia_ghoul.png'),
    frameWidth: 32,
    frameHeight: 32,
    frameCount: 3,
    columns: 3,
    rows: 1,
    fps: 5,
  },
  tibia_mummy: {
    spriteId: 'tibia_mob_mummy',
    label: 'Tibia Mummy (3 frames)',
    url: resolveTibiaAssetUrl('mobs/tibia_mummy.png'),
    frameWidth: 32,
    frameHeight: 32,
    frameCount: 3,
    columns: 3,
    rows: 1,
    fps: 5,
  },
  tibia_beholder: {
    spriteId: 'tibia_mob_beholder',
    label: 'Tibia Beholder (64x64, 3 frames)',
    url: resolveTibiaAssetUrl('mobs/tibia_beholder.png'),
    frameWidth: 64,
    frameHeight: 64,
    frameCount: 3,
    columns: 3,
    rows: 1,
    fps: 6,
  },
  tibia_fire_devil: {
    spriteId: 'tibia_mob_fire_devil',
    label: 'Tibia Fire Devil (3 frames)',
    url: resolveTibiaAssetUrl('mobs/tibia_fire_devil.png'),
    frameWidth: 32,
    frameHeight: 32,
    frameCount: 3,
    columns: 3,
    rows: 1,
    fps: 7,
  },
  tibia_dragon: {
    spriteId: 'tibia_mob_dragon',
    label: 'Tibia Dragon (64x64, 3 frames)',
    url: resolveTibiaAssetUrl('mobs/tibia_dragon.png'),
    frameWidth: 64,
    frameHeight: 64,
    frameCount: 3,
    columns: 3,
    rows: 1,
    fps: 6,
  },
  tibia_cyclops: {
    spriteId: 'tibia_mob_cyclops',
    label: 'Tibia Cyclops (64x64, 3 frames)',
    url: resolveTibiaAssetUrl('mobs/tibia_cyclops.png'),
    frameWidth: 64,
    frameHeight: 64,
    frameCount: 3,
    columns: 3,
    rows: 1,
    fps: 5,
  },
  tibia_vampire: {
    spriteId: 'tibia_mob_vampire',
    label: 'Tibia Vampire (3 frames)',
    url: resolveTibiaAssetUrl('mobs/tibia_vampire.png'),
    frameWidth: 32,
    frameHeight: 32,
    frameCount: 3,
    columns: 3,
    rows: 1,
    fps: 7,
  },
  tibia_demon_skeleton: {
    spriteId: 'tibia_mob_demon_skeleton',
    label: 'Tibia Demon Skeleton (3 frames)',
    url: resolveTibiaAssetUrl('mobs/tibia_demon_skeleton.png'),
    frameWidth: 32,
    frameHeight: 32,
    frameCount: 3,
    columns: 3,
    rows: 1,
    fps: 6,
  },
  tibia_necromancer: {
    spriteId: 'tibia_mob_necromancer',
    label: 'Tibia Necromancer (3 frames)',
    url: resolveTibiaAssetUrl('mobs/tibia_necromancer.png'),
    frameWidth: 32,
    frameHeight: 32,
    frameCount: 3,
    columns: 3,
    rows: 1,
    fps: 6,
  },
  tibia_dragon_lord: {
    spriteId: 'tibia_mob_dragon_lord',
    label: 'Tibia Dragon Lord (64x64, 3 frames)',
    url: resolveTibiaAssetUrl('mobs/tibia_dragon_lord.png'),
    frameWidth: 64,
    frameHeight: 64,
    frameCount: 3,
    columns: 3,
    rows: 1,
    fps: 6,
  },
  tibia_warlock: {
    spriteId: 'tibia_mob_warlock',
    label: 'Tibia Warlock (3 frames)',
    url: resolveTibiaAssetUrl('mobs/tibia_warlock.png'),
    frameWidth: 32,
    frameHeight: 32,
    frameCount: 3,
    columns: 3,
    rows: 1,
    fps: 6,
  },
  tibia_demon: {
    spriteId: 'tibia_mob_demon',
    label: 'Tibia Demon (64x64, 3 frames)',
    url: resolveTibiaAssetUrl('mobs/tibia_demon.png'),
    frameWidth: 64,
    frameHeight: 64,
    frameCount: 3,
    columns: 3,
    rows: 1,
    fps: 6,
  },
} as const satisfies Record<string, TibiaMobSpriteMeta>;

export type TibiaMobAssetKey = keyof typeof TIBIA_MOB_SPRITE_META;

export const TIBIA_MOB_ASSETS: Record<TibiaMobAssetKey, string> = {
  tibia_rat: TIBIA_MOB_SPRITE_META.tibia_rat.url,
  cave_rat: TIBIA_MOB_SPRITE_META.cave_rat.url,
  tibia_troll: TIBIA_MOB_SPRITE_META.tibia_troll.url,
  tibia_scarab: TIBIA_MOB_SPRITE_META.tibia_scarab.url,
  tibia_minotaur: TIBIA_MOB_SPRITE_META.tibia_minotaur.url,
  tibia_poison_spider: TIBIA_MOB_SPRITE_META.tibia_poison_spider.url,
  tibia_rotworm: TIBIA_MOB_SPRITE_META.tibia_rotworm.url,
  tibia_slime: TIBIA_MOB_SPRITE_META.tibia_slime.url,
  tibia_orc: TIBIA_MOB_SPRITE_META.tibia_orc.url,
  tibia_yeti: TIBIA_MOB_SPRITE_META.tibia_yeti.url,
  tibia_ghoul: TIBIA_MOB_SPRITE_META.tibia_ghoul.url,
  tibia_mummy: TIBIA_MOB_SPRITE_META.tibia_mummy.url,
  tibia_beholder: TIBIA_MOB_SPRITE_META.tibia_beholder.url,
  tibia_fire_devil: TIBIA_MOB_SPRITE_META.tibia_fire_devil.url,
  tibia_dragon: TIBIA_MOB_SPRITE_META.tibia_dragon.url,
  tibia_cyclops: TIBIA_MOB_SPRITE_META.tibia_cyclops.url,
  tibia_vampire: TIBIA_MOB_SPRITE_META.tibia_vampire.url,
  tibia_demon_skeleton: TIBIA_MOB_SPRITE_META.tibia_demon_skeleton.url,
  tibia_necromancer: TIBIA_MOB_SPRITE_META.tibia_necromancer.url,
  tibia_dragon_lord: TIBIA_MOB_SPRITE_META.tibia_dragon_lord.url,
  tibia_warlock: TIBIA_MOB_SPRITE_META.tibia_warlock.url,
  tibia_demon: TIBIA_MOB_SPRITE_META.tibia_demon.url,
};

// ============================================================================
// 2. ITENS CLÁSSICOS DO TIBIA 7.4 (44 ícones 32x32 em public/assets/tibia/items/)
// ============================================================================

export const TIBIA_ITEM_ASSETS = {
  // Consumíveis (6)
  tibia_cheese: resolveTibiaAssetUrl('items/tibia_cheese.png'),
  tibia_meat: resolveTibiaAssetUrl('items/tibia_meat.png'),
  tibia_ham: resolveTibiaAssetUrl('items/tibia_ham.png'),
  tibia_dragon_ham: resolveTibiaAssetUrl('items/tibia_dragon_ham.png'),
  tibia_life_fluid: resolveTibiaAssetUrl('items/tibia_life_fluid.png'),
  tibia_mana_fluid: resolveTibiaAssetUrl('items/tibia_mana_fluid.png'),

  // Tesouros e Moedas (3)
  tibia_gold_coin: resolveTibiaAssetUrl('items/tibia_gold_coin.png'),
  tibia_scarab_coin: resolveTibiaAssetUrl('items/tibia_scarab_coin.png'),
  tibia_small_emerald: resolveTibiaAssetUrl('items/tibia_small_emerald.png'),

  // Armas (12)
  tibia_short_sword: resolveTibiaAssetUrl('items/tibia_short_sword.png'),
  tibia_mace: resolveTibiaAssetUrl('items/tibia_mace.png'),
  tibia_katana: resolveTibiaAssetUrl('items/tibia_katana.png'),
  tibia_spike_sword: resolveTibiaAssetUrl('items/tibia_spike_sword.png'),
  tibia_broadsword: resolveTibiaAssetUrl('items/tibia_broadsword.png'),
  tibia_battle_hammer: resolveTibiaAssetUrl('items/tibia_battle_hammer.png'),
  tibia_halberd: resolveTibiaAssetUrl('items/tibia_halberd.png'),
  tibia_two_handed_sword: resolveTibiaAssetUrl('items/tibia_two_handed_sword.png'),
  tibia_fire_sword: resolveTibiaAssetUrl('items/tibia_fire_sword.png'),
  tibia_skull_staff: resolveTibiaAssetUrl('items/tibia_skull_staff.png'),
  tibia_giant_sword: resolveTibiaAssetUrl('items/tibia_giant_sword.png'),
  tibia_magic_sword: resolveTibiaAssetUrl('items/tibia_magic_sword.png'),

  // Elmos (6)
  tibia_brass_helmet: resolveTibiaAssetUrl('items/tibia_brass_helmet.png'),
  tibia_viking_helmet: resolveTibiaAssetUrl('items/tibia_viking_helmet.png'),
  tibia_steel_helmet: resolveTibiaAssetUrl('items/tibia_steel_helmet.png'),
  tibia_crown_helmet: resolveTibiaAssetUrl('items/tibia_crown_helmet.png'),
  tibia_royal_helmet: resolveTibiaAssetUrl('items/tibia_royal_helmet.png'),
  tibia_demon_helmet: resolveTibiaAssetUrl('items/tibia_demon_helmet.png'),

  // Armaduras (7)
  tibia_brass_armor: resolveTibiaAssetUrl('items/tibia_brass_armor.png'),
  tibia_scale_armor: resolveTibiaAssetUrl('items/tibia_scale_armor.png'),
  tibia_plate_armor: resolveTibiaAssetUrl('items/tibia_plate_armor.png'),
  tibia_knight_armor: resolveTibiaAssetUrl('items/tibia_knight_armor.png'),
  tibia_crown_armor: resolveTibiaAssetUrl('items/tibia_crown_armor.png'),
  tibia_golden_armor: resolveTibiaAssetUrl('items/tibia_golden_armor.png'),
  tibia_magic_plate_armor: resolveTibiaAssetUrl('items/tibia_magic_plate_armor.png'),

  // Escudos (10)
  tibia_brass_shield: resolveTibiaAssetUrl('items/tibia_brass_shield.png'),
  tibia_plate_shield: resolveTibiaAssetUrl('items/tibia_plate_shield.png'),
  tibia_battle_shield: resolveTibiaAssetUrl('items/tibia_battle_shield.png'),
  tibia_dwarven_shield: resolveTibiaAssetUrl('items/tibia_dwarven_shield.png'),
  tibia_beholder_shield: resolveTibiaAssetUrl('items/tibia_beholder_shield.png'),
  tibia_guardian_shield: resolveTibiaAssetUrl('items/tibia_guardian_shield.png'),
  tibia_dragon_shield: resolveTibiaAssetUrl('items/tibia_dragon_shield.png'),
  tibia_tower_shield: resolveTibiaAssetUrl('items/tibia_tower_shield.png'),
  tibia_vampire_shield: resolveTibiaAssetUrl('items/tibia_vampire_shield.png'),
  tibia_mastermind_shield: resolveTibiaAssetUrl('items/tibia_mastermind_shield.png'),
} as const;

export type TibiaItemAssetKey = keyof typeof TIBIA_ITEM_ASSETS;

export function getTibiaItemSpriteId(itemId: TibiaItemAssetKey): string {
  return `tibia_item_${itemId}`;
}

// ============================================================================
// 3. UI, STATUS E SPRITESHEETS COPIADOS DOS PROTÓTIPOS HTML5/PHASER
// ============================================================================

export const TIBIA_UI_ASSETS = {
  armor: resolveTibiaAssetUrl('ui/armor.png'),
  backpack: resolveTibiaAssetUrl('ui/backpack.png'),
  boots: resolveTibiaAssetUrl('ui/boots.png'),
  head: resolveTibiaAssetUrl('ui/head.png'),
  iconKey: resolveTibiaAssetUrl('ui/icon-key.png'),
  iconsAtlas: resolveTibiaAssetUrl('ui/icons.png'),
  itemSlot: resolveTibiaAssetUrl('ui/item.png'),
  leftHand: resolveTibiaAssetUrl('ui/left.png'),
  legs: resolveTibiaAssetUrl('ui/legs.png'),
  quiver: resolveTibiaAssetUrl('ui/quiver.png'),
  rightHand: resolveTibiaAssetUrl('ui/right.png'),
  ring: resolveTibiaAssetUrl('ui/ring.png'),
  shoulder: resolveTibiaAssetUrl('ui/shoulder.png'),
  skulls: resolveTibiaAssetUrl('ui/skulls.png'),
} as const;

export const TIBIA_STATUS_ASSETS = {
  bleeding: resolveTibiaAssetUrl('status/status-bleeding.png'),
  burning: resolveTibiaAssetUrl('status/status-burning.png'),
  combat: resolveTibiaAssetUrl('status/status-combat.png'),
  drunk: resolveTibiaAssetUrl('status/status-drunk.png'),
  electrified: resolveTibiaAssetUrl('status/status-electrified.png'),
  haste: resolveTibiaAssetUrl('status/status-haste.png'),
  hungry: resolveTibiaAssetUrl('status/status-hungry.png'),
  invisible: resolveTibiaAssetUrl('status/status-invisible.png'),
  magicShield: resolveTibiaAssetUrl('status/status-magic-shield.png'),
  poisoned: resolveTibiaAssetUrl('status/status-poisoned.png'),
  protectionZone: resolveTibiaAssetUrl('status/status-protection-zone.png'),
} as const;

export const TIBIA_SHEET_ASSETS = {
  creatures: resolveTibiaAssetUrl('sheets/creatures.png'),
  sprites: resolveTibiaAssetUrl('sheets/sprites.png'),
  spritesAtlasJson: resolveTibiaAssetUrl('sheets/sprites.json'),
  atlas: resolveTibiaAssetUrl('sheets/atlas.png'),
} as const;

export const TIBIA_ASSETS = {
  mobs: TIBIA_MOB_ASSETS,
  items: TIBIA_ITEM_ASSETS,
  ui: TIBIA_UI_ASSETS,
  status: TIBIA_STATUS_ASSETS,
  sheets: TIBIA_SHEET_ASSETS,
} as const;

let _tibiaSpritesRegistered = false;

/**
 * Registra todos os sprites de Mobs e Itens do Tibia no SpriteManager nativo do The Well
 * como presets (não persiste no localStorage, evitando sobrecarga de cota).
 */
export function registerTibiaSprites(): void {
  if (_tibiaSpritesRegistered) return;
  _tibiaSpritesRegistered = true;

  const manager = SpriteManager.getInstance();

  for (const meta of Object.values(TIBIA_MOB_SPRITE_META)) {
    manager.registerSprite(
      {
        id: meta.spriteId,
        name: meta.label,
        category: 'mob',
        type: 'sheet',
        frameWidth: meta.frameWidth,
        frameHeight: meta.frameHeight,
        frameCount: meta.frameCount,
        columns: meta.columns,
        rows: meta.rows,
        fps: meta.fps,
        loop: true,
        dataUrl: meta.url,
        isPreset: true,
      },
      false
    );
  }

  for (const [itemKey, url] of Object.entries(TIBIA_ITEM_ASSETS) as Array<[TibiaItemAssetKey, string]>) {
    manager.registerSprite(
      {
        id: getTibiaItemSpriteId(itemKey),
        name: `Tibia Item: ${itemKey}`,
        category: 'item',
        type: 'single',
        frameWidth: 32,
        frameHeight: 32,
        frameCount: 1,
        columns: 1,
        rows: 1,
        fps: 1,
        loop: false,
        dataUrl: url,
        isPreset: true,
      },
      false
    );
  }
}
