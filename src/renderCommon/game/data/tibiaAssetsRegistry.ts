/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * tibiaAssetsRegistry.ts - Registro central 100% 32x32 Pixel Art dos assets visuais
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

export interface TibiaCharSpriteMeta {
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

/**
 * Resolve o caminho de uma sprite isométrica 32x32 gerada em `public/assets/tibia_iso/`.
 */
export function resolveIsoAssetUrl(relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, '');
  const base = (typeof import.meta !== 'undefined' && (import.meta as any).env?.BASE_URL) || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}assets/tibia_iso/${clean}`;
}

// Listas sincronizadas automaticamente por `scripts/generate_iso_sprites_gemini.py --sync-registry`.
// Assets presentes aqui usam automaticamente `public/assets/tibia_iso/` (32x32 single-frame nítido);
// os demais fazem fallback seguro para `public/assets/tibia/` sem gerar 404.
/* ISO_READY_START */
export const ISO_READY_MOBS: ReadonlySet<string> = new Set([
  'boss_poco_coracao',
  'cave_skeleton',
  'giant_spider',
  'goblin_scout',
  'wild_wolf',
]);
export const ISO_READY_CHARS: ReadonlySet<string> = new Set([
  'npc_blacksmith',
  'player_knight',
]);
export const ISO_READY_ITEMS: ReadonlySet<string> = new Set([
  'sunfire_blade',
]);
export const ISO_READY_TERRAIN: ReadonlySet<string> = new Set([
  'grass',
  'stone_wall',
]);
/* ISO_READY_END */

export function resolveItemAssetUrl(itemId: string): string {
  return ISO_READY_ITEMS.has(itemId)
    ? resolveIsoAssetUrl(`items/${itemId}.png`)
    : resolveTibiaAssetUrl(`items/${itemId}.png`);
}

export function resolveTerrainAssetUrl(terrainId: string): string {
  return ISO_READY_TERRAIN.has(terrainId)
    ? resolveIsoAssetUrl(`terrain/${terrainId}.png`)
    : resolveTibiaAssetUrl(`terrain/${terrainId}.png`);
}

export function getTibiaMobSpriteId(mobId: string): string {
  return mobId.startsWith('tibia_') ? `tibia_mob_${mobId.slice(6)}` : `tibia_mob_${mobId}`;
}

export function getTibiaItemSpriteId(itemId: string): string {
  return `tibia_item_${itemId}`;
}

export function getTibiaCharSpriteId(charId: string): string {
  return `tibia_char_${charId}`;
}

function makeMobMeta(
  mobId: string,
  frameCount: number = 3,
  fps: number = 6
): TibiaMobSpriteMeta {
  const useIso = ISO_READY_MOBS.has(mobId);
  const resolvedFrames = useIso ? 1 : frameCount;
  return {
    spriteId: getTibiaMobSpriteId(mobId),
    label: useIso ? `Tibia Iso 32x32: ${mobId}` : `Tibia 32x32: ${mobId}`,
    url: useIso ? resolveIsoAssetUrl(`${mobId}.png`) : resolveTibiaAssetUrl(`mobs/${mobId}.png`),
    frameWidth: 32,
    frameHeight: 32,
    frameCount: resolvedFrames,
    columns: resolvedFrames,
    rows: 1,
    fps: useIso ? 1 : fps,
  };
}

function makeCharMeta(charId: string, frameCount: number = 3, fps: number = 7): TibiaCharSpriteMeta {
  const useIso = ISO_READY_CHARS.has(charId);
  const resolvedFrames = useIso ? 1 : frameCount;
  return {
    spriteId: getTibiaCharSpriteId(charId),
    label: useIso ? `Tibia Iso Char 32x32: ${charId}` : `Tibia Char 32x32: ${charId}`,
    url: useIso
      ? resolveIsoAssetUrl(`characters/${charId}.png`)
      : resolveTibiaAssetUrl(`characters/${charId}.png`),
    frameWidth: 32,
    frameHeight: 32,
    frameCount: resolvedFrames,
    columns: resolvedFrames,
    rows: 1,
    fps: useIso ? 1 : fps,
  };
}

// ============================================================================
// 1. MOBS 32x32 PADRONIZADOS (22 mobs Tibia + 66 mobs nativos de mobData.ts = 88)
// ============================================================================

export const TIBIA_MOB_SPRITE_META = {
  // --- 22 Mobs Clássicos de tibiaData.ts ---
  tibia_rat: makeMobMeta('tibia_rat', 3, 6),
  cave_rat: makeMobMeta('cave_rat', 3, 6),
  tibia_troll: makeMobMeta('tibia_troll', 3, 6),
  tibia_scarab: makeMobMeta('tibia_scarab', 3, 7),
  tibia_minotaur: makeMobMeta('tibia_minotaur', 3, 6),
  tibia_poison_spider: makeMobMeta('tibia_poison_spider', 3, 8),
  tibia_rotworm: makeMobMeta('tibia_rotworm', 6, 7),
  tibia_slime: makeMobMeta('tibia_slime', 6, 6),
  tibia_orc: makeMobMeta('tibia_orc', 3, 6),
  tibia_yeti: makeMobMeta('tibia_yeti', 3, 5),
  tibia_ghoul: makeMobMeta('tibia_ghoul', 3, 5),
  tibia_mummy: makeMobMeta('tibia_mummy', 3, 5),
  tibia_beholder: makeMobMeta('tibia_beholder', 3, 6),
  tibia_fire_devil: makeMobMeta('tibia_fire_devil', 3, 7),
  tibia_dragon: makeMobMeta('tibia_dragon', 3, 6),
  tibia_cyclops: makeMobMeta('tibia_cyclops', 3, 5),
  tibia_vampire: makeMobMeta('tibia_vampire', 3, 7),
  tibia_demon_skeleton: makeMobMeta('tibia_demon_skeleton', 3, 6),
  tibia_necromancer: makeMobMeta('tibia_necromancer', 3, 6),
  tibia_dragon_lord: makeMobMeta('tibia_dragon_lord', 3, 6),
  tibia_warlock: makeMobMeta('tibia_warlock', 3, 6),
  tibia_demon: makeMobMeta('tibia_demon', 3, 6),

  // --- 66 Mobs Nativos de mobData.ts (100% 32x32 Tibia Pixel Art) ---
  training_dummy: makeMobMeta('training_dummy', 1, 1),
  green_slime: makeMobMeta('green_slime', 3, 6),
  wild_rabbit: makeMobMeta('wild_rabbit', 3, 7),
  wild_wolf: makeMobMeta('wild_wolf', 3, 7),
  cave_skeleton: makeMobMeta('cave_skeleton', 3, 6),
  brown_bear: makeMobMeta('brown_bear', 3, 5),
  giant_spider: makeMobMeta('giant_spider', 3, 7),
  goblin_scout: makeMobMeta('goblin_scout', 3, 6),
  bandit_raider: makeMobMeta('bandit_raider', 3, 6),
  desert_outlaw: makeMobMeta('desert_outlaw', 3, 6),
  corsair_renegade: makeMobMeta('corsair_renegade', 3, 6),
  boss_crypt_lich: makeMobMeta('boss_crypt_lich', 3, 6),
  boss_frost_giant: makeMobMeta('boss_frost_giant', 3, 5),
  boss_sand_leviathan: makeMobMeta('boss_sand_leviathan', 3, 6),
  boss_swamp_hydra: makeMobMeta('boss_swamp_hydra', 3, 6),
  world_boss_ignis: makeMobMeta('world_boss_ignis', 3, 6),
  forest_deer: makeMobMeta('forest_deer', 3, 6),
  meadow_sheep: makeMobMeta('meadow_sheep', 3, 5),
  wild_boar: makeMobMeta('wild_boar', 3, 6),
  red_fox: makeMobMeta('red_fox', 3, 7),
  forest_squirrel: makeMobMeta('forest_squirrel', 3, 7),
  meadow_pheasant: makeMobMeta('meadow_pheasant', 3, 6),
  prairie_bison: makeMobMeta('prairie_bison', 3, 5),
  dire_owl: makeMobMeta('dire_owl', 3, 6),
  honey_badger: makeMobMeta('honey_badger', 3, 6),
  mountain_elk: makeMobMeta('mountain_elk', 3, 6),
  snow_hare: makeMobMeta('snow_hare', 3, 7),
  arctic_fox: makeMobMeta('arctic_fox', 3, 7),
  tundra_reindeer: makeMobMeta('tundra_reindeer', 3, 6),
  ice_lynx: makeMobMeta('ice_lynx', 3, 7),
  mountain_goat: makeMobMeta('mountain_goat', 3, 6),
  golden_eagle: makeMobMeta('golden_eagle', 2, 7),
  alpine_marmot: makeMobMeta('alpine_marmot', 3, 6),
  dire_cougar: makeMobMeta('dire_cougar', 3, 7),
  desert_gazelle: makeMobMeta('desert_gazelle', 3, 7),
  dune_camel: makeMobMeta('dune_camel', 3, 5),
  sand_scorpion: makeMobMeta('sand_scorpion', 3, 7),
  desert_fennec: makeMobMeta('desert_fennec', 3, 7),
  dune_lizard: makeMobMeta('dune_lizard', 3, 6),
  swamp_frog: makeMobMeta('swamp_frog', 5, 6),
  marsh_heron: makeMobMeta('marsh_heron', 3, 6),
  swamp_croc: makeMobMeta('swamp_croc', 3, 6),
  bog_turtle: makeMobMeta('bog_turtle', 3, 5),
  moss_beetle: makeMobMeta('moss_beetle', 3, 6),
  coast_crab: makeMobMeta('coast_crab', 3, 6),
  river_otter: makeMobMeta('river_otter', 3, 6),
  cave_bat: makeMobMeta('cave_bat', 3, 8),
  blind_salamander: makeMobMeta('blind_salamander', 3, 6),
  loot_slime: makeMobMeta('loot_slime', 3, 4),
  abyss_crawler: makeMobMeta('abyss_crawler', 3, 7),
  poco_greenshell: makeMobMeta('poco_greenshell', 3, 5),
  poco_dune_scarab: makeMobMeta('poco_dune_scarab', 3, 7),
  poco_frost_mite: makeMobMeta('poco_frost_mite', 3, 6),
  poco_dune_stalker: makeMobMeta('poco_dune_stalker', 3, 7),
  poco_frost_wraith: makeMobMeta('poco_frost_wraith', 3, 6),
  poco_magma_hound: makeMobMeta('poco_magma_hound', 2, 7),
  boss_poco_verde: makeMobMeta('boss_poco_verde', 3, 6),
  boss_poco_deserto: makeMobMeta('boss_poco_deserto', 3, 6),
  boss_poco_pantano: makeMobMeta('boss_poco_pantano', 3, 6),
  boss_poco_tundra: makeMobMeta('boss_poco_tundra', 3, 5),
  boss_poco_cripta: makeMobMeta('boss_poco_cripta', 3, 6),
  boss_poco_vulcao: makeMobMeta('boss_poco_vulcao', 3, 5),
  boss_poco_cristal: makeMobMeta('boss_poco_cristal', 3, 6),
  boss_poco_ruinas: makeMobMeta('boss_poco_ruinas', 3, 6),
  boss_poco_rubi: makeMobMeta('boss_poco_rubi', 3, 6),
  boss_poco_coracao: makeMobMeta('boss_poco_coracao', 3, 6),
} as const satisfies Record<string, TibiaMobSpriteMeta>;

export type TibiaMobAssetKey = keyof typeof TIBIA_MOB_SPRITE_META;

export const TIBIA_MOB_ASSETS: Record<TibiaMobAssetKey, string> = Object.fromEntries(
  Object.entries(TIBIA_MOB_SPRITE_META).map(([k, v]) => [k, v.url])
) as Record<TibiaMobAssetKey, string>;

// ============================================================================
// 2. PERSONAGENS & NPCs 32x32 (public/assets/tibia/characters/)
// ============================================================================

export const TIBIA_CHAR_SPRITE_META = {
  player_knight: makeCharMeta('player_knight', 3, 7),
  player_mage: makeCharMeta('player_mage', 3, 7),
  player_hunter: makeCharMeta('player_hunter', 3, 7),
  player_citizen: makeCharMeta('player_citizen', 3, 7),
  npc_merchant: makeCharMeta('npc_merchant', 3, 6),
  npc_blacksmith: makeCharMeta('npc_blacksmith', 3, 6),
  npc_alchemist: makeCharMeta('npc_alchemist', 3, 6),
  npc_guard: makeCharMeta('npc_guard', 3, 6),
} as const satisfies Record<string, TibiaCharSpriteMeta>;

export type TibiaCharAssetKey = keyof typeof TIBIA_CHAR_SPRITE_META;

export const TIBIA_CHAR_ASSETS: Record<TibiaCharAssetKey, string> = Object.fromEntries(
  Object.entries(TIBIA_CHAR_SPRITE_META).map(([k, v]) => [k, v.url])
) as Record<TibiaCharAssetKey, string>;

// ============================================================================
// 3. ITENS 32x32 (44 Tibia + 105 Nativos de itemData.ts = 149 ícones 32x32)
// ============================================================================

export const TIBIA_ITEM_ASSETS = {
  // --- 44 Itens Clássicos de tibiaData.ts ---
  tibia_cheese: resolveItemAssetUrl('tibia_cheese'),
  tibia_meat: resolveItemAssetUrl('tibia_meat'),
  tibia_ham: resolveItemAssetUrl('tibia_ham'),
  tibia_dragon_ham: resolveItemAssetUrl('tibia_dragon_ham'),
  tibia_life_fluid: resolveItemAssetUrl('tibia_life_fluid'),
  tibia_mana_fluid: resolveItemAssetUrl('tibia_mana_fluid'),
  tibia_gold_coin: resolveItemAssetUrl('tibia_gold_coin'),
  tibia_scarab_coin: resolveItemAssetUrl('tibia_scarab_coin'),
  tibia_small_emerald: resolveItemAssetUrl('tibia_small_emerald'),
  tibia_short_sword: resolveItemAssetUrl('tibia_short_sword'),
  tibia_mace: resolveItemAssetUrl('tibia_mace'),
  tibia_katana: resolveItemAssetUrl('tibia_katana'),
  tibia_spike_sword: resolveItemAssetUrl('tibia_spike_sword'),
  tibia_broadsword: resolveItemAssetUrl('tibia_broadsword'),
  tibia_battle_hammer: resolveItemAssetUrl('tibia_battle_hammer'),
  tibia_halberd: resolveItemAssetUrl('tibia_halberd'),
  tibia_two_handed_sword: resolveItemAssetUrl('tibia_two_handed_sword'),
  tibia_fire_sword: resolveItemAssetUrl('tibia_fire_sword'),
  tibia_skull_staff: resolveItemAssetUrl('tibia_skull_staff'),
  tibia_giant_sword: resolveItemAssetUrl('tibia_giant_sword'),
  tibia_magic_sword: resolveItemAssetUrl('tibia_magic_sword'),
  tibia_brass_helmet: resolveItemAssetUrl('tibia_brass_helmet'),
  tibia_viking_helmet: resolveItemAssetUrl('tibia_viking_helmet'),
  tibia_steel_helmet: resolveItemAssetUrl('tibia_steel_helmet'),
  tibia_crown_helmet: resolveItemAssetUrl('tibia_crown_helmet'),
  tibia_royal_helmet: resolveItemAssetUrl('tibia_royal_helmet'),
  tibia_demon_helmet: resolveItemAssetUrl('tibia_demon_helmet'),
  tibia_brass_armor: resolveItemAssetUrl('tibia_brass_armor'),
  tibia_scale_armor: resolveItemAssetUrl('tibia_scale_armor'),
  tibia_plate_armor: resolveItemAssetUrl('tibia_plate_armor'),
  tibia_knight_armor: resolveItemAssetUrl('tibia_knight_armor'),
  tibia_crown_armor: resolveItemAssetUrl('tibia_crown_armor'),
  tibia_golden_armor: resolveItemAssetUrl('tibia_golden_armor'),
  tibia_magic_plate_armor: resolveItemAssetUrl('tibia_magic_plate_armor'),
  tibia_brass_shield: resolveItemAssetUrl('tibia_brass_shield'),
  tibia_plate_shield: resolveItemAssetUrl('tibia_plate_shield'),
  tibia_battle_shield: resolveItemAssetUrl('tibia_battle_shield'),
  tibia_dwarven_shield: resolveItemAssetUrl('tibia_dwarven_shield'),
  tibia_beholder_shield: resolveItemAssetUrl('tibia_beholder_shield'),
  tibia_guardian_shield: resolveItemAssetUrl('tibia_guardian_shield'),
  tibia_dragon_shield: resolveItemAssetUrl('tibia_dragon_shield'),
  tibia_tower_shield: resolveItemAssetUrl('tibia_tower_shield'),
  tibia_vampire_shield: resolveItemAssetUrl('tibia_vampire_shield'),
  tibia_mastermind_shield: resolveItemAssetUrl('tibia_mastermind_shield'),
} as const;

export type TibiaItemAssetKey = keyof typeof TIBIA_ITEM_ASSETS;

export const NATIVE_ITEM_TIBIA_IDS = [
  'wood_log',
  'raw_stone',
  'iron_ore',
  'copper_ore',
  'coal',
  'herbs',
  'plant_fiber',
  'leather',
  'bone',
  'wheat',
  'raw_fish',
  'plank',
  'stone_brick',
  'iron_bar',
  'copper_bar',
  'flour',
  'string',
  'slime_goo',
  'wolf_pelt',
  'spider_silk',
  'wheat_seeds',
  'wooden_sword',
  'iron_sword',
  'battle_axe',
  'hunting_bow',
  'apprentice_staff',
  'stone_axe',
  'copper_axe',
  'iron_axe',
  'stone_pickaxe',
  'copper_pickaxe',
  'iron_pickaxe',
  'iron_sickle',
  'leather_helmet',
  'leather_armor',
  'iron_helmet',
  'iron_chestplate',
  'wooden_shield',
  'wooden_wall_item',
  'wooden_floor_item',
  'campfire_item',
  'farm_plot_item',
  'wooden_fence_item',
  'stone_wall_item',
  'stone_floor_item',
  'wooden_door_item',
  'wooden_chest_item',
  'wall_torch_item',
  'wooden_chair',
  'wooden_table',
  'wall_torch',
  'flower_pot',
  'banner_red',
  'healing_potion_minor',
  'healing_potion_greater',
  'mana_potion',
  'stamina_elixir',
  'warmth_brew',
  'wild_berries',
  'bread',
  'cooked_meat',
  'fish_stew',
  'wolf_meat',
  'wheat_beer',
  'berry_wine',
  'herbal_tea',
  'witch_brew',
  'skill_manual_power_strike',
  'skill_manual_shield_wall',
  'skill_manual_quick_snipe',
  'skill_manual_first_aid',
  'skill_manual_second_wind',
  'skill_manual_arcane_spark',
  'skill_manual_fireball',
  'skill_manual_ice_shard',
  'skill_manual_poison_dart',
  'skill_manual_lightning',
  'hearthstone_item',
  'ruby_gem',
  'sapphire_gem',
  'gold_ore',
  'ice_crystal_item',
  'speed_ring',
  'house_bed_item',
  'crown_of_ancients',
  'frostbite_greataxe',
  'sunfire_blade',
  'venom_fang_shield',
  'dragonscale_armor',
  'dragon_heart',
  'toxic_herb_item',
  'wild_apple',
  'regen_leaf',
  'thorn_resin',
  'moon_nectar',
  'grappling_hook',
  'dungeon_bridge_kit',
  'dungeon_stairs_kit',
  'dungeon_base_kit',
  'dungeon_rope_kit',
  'abyssal_aether_crystal',
  'rift_shard',
  'rift_blade',
  'rift_aegis',
  'rift_elixir',
] as const;

export const NATIVE_ITEM_TIBIA_ASSETS: Record<string, string> = Object.fromEntries(
  NATIVE_ITEM_TIBIA_IDS.map((id) => [id, resolveItemAssetUrl(id)])
);

// ============================================================================
// 4. UI, STATUS E SPRITESHEETS COPIADOS DOS PROTÓTIPOS HTML5/PHASER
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

export const TIBIA_TERRAIN_ASSETS = {
  grass: resolveTerrainAssetUrl('grass'),
  grass_mossy: resolveTerrainAssetUrl('grass_mossy'),
  dirt: resolveTerrainAssetUrl('dirt'),
  mud: resolveTerrainAssetUrl('mud'),
  cobblestone: resolveTerrainAssetUrl('cobblestone'),
  stone_wall: resolveTerrainAssetUrl('stone_wall'),
  sand: resolveTerrainAssetUrl('sand'),
  snow: resolveTerrainAssetUrl('snow'),
  ice: resolveTerrainAssetUrl('ice'),
  swamp: resolveTerrainAssetUrl('swamp'),
  water: resolveTerrainAssetUrl('water'),
  deep_water: resolveTerrainAssetUrl('deep_water'),
  wood_floor: resolveTerrainAssetUrl('wood_floor'),
  wood_wall: resolveTerrainAssetUrl('wood_wall'),
  cave_floor: resolveTerrainAssetUrl('cave_floor'),
  cave_wall: resolveTerrainAssetUrl('cave_wall'),
  mountain_rock: resolveTerrainAssetUrl('mountain_rock'),
  bedrock: resolveTerrainAssetUrl('bedrock'),
  lava: resolveTerrainAssetUrl('lava'),
} as const;

export type TibiaTerrainAssetKey = keyof typeof TIBIA_TERRAIN_ASSETS;

export function getTibiaTerrainSpriteId(key: TibiaTerrainAssetKey): string {
  return `tibia_tile_${key}`;
}

export const TIBIA_ASSETS = {
  mobs: TIBIA_MOB_ASSETS,
  characters: TIBIA_CHAR_ASSETS,
  items: { ...TIBIA_ITEM_ASSETS, ...NATIVE_ITEM_TIBIA_ASSETS },
  terrain: TIBIA_TERRAIN_ASSETS,
  ui: TIBIA_UI_ASSETS,
  status: TIBIA_STATUS_ASSETS,
  sheets: TIBIA_SHEET_ASSETS,
} as const;

let _tibiaSpritesRegistered = false;

/**
 * Registra todos os sprites 32x32 de Mobs (88), Personagens (8), Itens (149) e Terreno (19) do Tibia
 * no SpriteManager nativo do The Well como presets (sem poluir o localStorage).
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
        type: meta.frameCount > 1 ? 'sheet' : 'single',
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

  for (const meta of Object.values(TIBIA_CHAR_SPRITE_META)) {
    manager.registerSprite(
      {
        id: meta.spriteId,
        name: meta.label,
        category: 'character',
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

  const allItems: Record<string, string> = {
    ...TIBIA_ITEM_ASSETS,
    ...NATIVE_ITEM_TIBIA_ASSETS,
  };
  for (const [itemKey, url] of Object.entries(allItems)) {
    manager.registerSprite(
      {
        id: getTibiaItemSpriteId(itemKey),
        name: `Tibia 32x32 Item: ${itemKey}`,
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

  for (const [terrainKey, url] of Object.entries(TIBIA_TERRAIN_ASSETS) as Array<[TibiaTerrainAssetKey, string]>) {
    manager.registerSprite(
      {
        id: getTibiaTerrainSpriteId(terrainKey),
        name: `Tibia 32x32 Tile: ${terrainKey}`,
        category: 'tile',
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

/**
 * Mapa imutável e determinístico de sprites exclusivas de todos os Bosses (Regionais, World Boss e Arena do Poço).
 * Cada Boss possui um spriteId único e fixo que nunca pode ser alterado por aleatoriedade ou overrides em cache.
 */
export const BOSS_FIXED_SPRITE_META: Readonly<Record<string, TibiaMobSpriteMeta>> = Object.freeze({
  boss_crypt_lich: TIBIA_MOB_SPRITE_META.boss_crypt_lich,
  boss_frost_giant: TIBIA_MOB_SPRITE_META.boss_frost_giant,
  boss_sand_leviathan: TIBIA_MOB_SPRITE_META.boss_sand_leviathan,
  boss_swamp_hydra: TIBIA_MOB_SPRITE_META.boss_swamp_hydra,
  world_boss_ignis: TIBIA_MOB_SPRITE_META.world_boss_ignis,
  boss_poco_verde: TIBIA_MOB_SPRITE_META.boss_poco_verde,
  boss_poco_deserto: TIBIA_MOB_SPRITE_META.boss_poco_deserto,
  boss_poco_pantano: TIBIA_MOB_SPRITE_META.boss_poco_pantano,
  boss_poco_tundra: TIBIA_MOB_SPRITE_META.boss_poco_tundra,
  boss_poco_cripta: TIBIA_MOB_SPRITE_META.boss_poco_cripta,
  boss_poco_vulcao: TIBIA_MOB_SPRITE_META.boss_poco_vulcao,
  boss_poco_cristal: TIBIA_MOB_SPRITE_META.boss_poco_cristal,
  boss_poco_ruinas: TIBIA_MOB_SPRITE_META.boss_poco_ruinas,
  boss_poco_rubi: TIBIA_MOB_SPRITE_META.boss_poco_rubi,
  boss_poco_coracao: TIBIA_MOB_SPRITE_META.boss_poco_coracao,
});

export function isFixedBossMobId(mobId: string): boolean {
  return Object.prototype.hasOwnProperty.call(BOSS_FIXED_SPRITE_META, mobId);
}

/**
 * Resolve de forma 100% determinística a metadata de sprite para qualquer mob ou boss a partir do `mobId`.
 * Bosses sempre retornam sua entrada fixa e imutável em BOSS_FIXED_SPRITE_META.
 */
export function resolveCanonicalMobSpriteMeta(mobId: string): TibiaMobSpriteMeta | undefined {
  if (isFixedBossMobId(mobId)) {
    return BOSS_FIXED_SPRITE_META[mobId];
  }
  const table = TIBIA_MOB_SPRITE_META as Record<string, TibiaMobSpriteMeta>;
  return table[mobId];
}

/**
 * Garante que a sprite determinística de um mob/boss esteja registrada no SpriteManager com
 * as dimensões e colunas corretas da spritesheet, evitando registro acidental como `single` (1 coluna).
 */
export function ensureMobSpriteRegistered(
  mobId: string,
  mobName: string,
  fallbackSpriteId?: string,
  fallbackSpritePath?: string
): string | undefined {
  registerTibiaSprites();
  const manager = SpriteManager.getInstance();
  const canonicalMeta = resolveCanonicalMobSpriteMeta(mobId);
  if (canonicalMeta) {
    if (!manager.getSprite(canonicalMeta.spriteId)) {
      manager.registerSprite(
        {
          id: canonicalMeta.spriteId,
          name: canonicalMeta.label,
          category: 'mob',
          type: canonicalMeta.frameCount > 1 ? 'sheet' : 'single',
          frameWidth: canonicalMeta.frameWidth,
          frameHeight: canonicalMeta.frameHeight,
          frameCount: canonicalMeta.frameCount,
          columns: canonicalMeta.columns,
          rows: canonicalMeta.rows,
          fps: canonicalMeta.fps,
          loop: true,
          dataUrl: canonicalMeta.url,
          isPreset: true,
        },
        false
      );
    }
    return canonicalMeta.spriteId;
  }

  const resolvedId = fallbackSpriteId || (fallbackSpritePath ? `tibia_path_${mobId}` : undefined);
  if (resolvedId && fallbackSpritePath && !manager.getSprite(resolvedId)) {
    manager.registerSprite(
      {
        id: resolvedId,
        name: mobName,
        category: 'mob',
        type: 'sheet',
        frameWidth: 32,
        frameHeight: 32,
        frameCount: 1,
        columns: 1,
        rows: 1,
        fps: 6,
        loop: true,
        dataUrl: fallbackSpritePath,
        isPreset: true,
      },
      false
    );
  }
  return resolvedId;
}

