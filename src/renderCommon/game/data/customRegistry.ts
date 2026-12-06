/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * customRegistry.ts - Registro central data-driven dinâmico para modding e edição in-game.
 * Armazena itens, mobs, receitas, biomas, feitiços e alterações de chunk customizadas.
 */

import { ITEMS, ItemDefinition } from './itemData';
import { MOBS, MobDefinition } from './mobData';
import { RECIPES, CraftingRecipe } from './recipeData';
import { WORLD_CONFIG, WorldConfig, WorldSeeds, TileType } from './worldConfig';
import { COMMODITY_BASE_PRICES, DUNGEON_COMMODITIES } from './economy';
import {
  TIBIA_ITEMS,
  TIBIA_MOBS,
  TIBIA_COMMODITY_PRICES,
  TIBIA_DUNGEON_COMMODITY_IDS,
} from './tibiaData';
import {
  registerTibiaSprites,
  getTibiaTerrainSpriteId,
  resolveCanonicalMobSpriteMeta,
  isFixedBossMobId,
} from './tibiaAssetsRegistry';
import {
  DEFAULT_WFC_RULESETS,
  DEFAULT_WFC_HIERARCHY_CONFIG,
  WfcLayerKind,
  WfcRuleset,
  WfcHierarchyConfig,
  cloneWfcRulesets,
  cloneWfcHierarchyConfig,
  symmetrizeRuleset,
  symmetrizeMacroAdjacency,
} from '../../world/data/wfcRules';
import {
  CityGeneratorConfig,
  DEFAULT_CITY_GENERATOR_CONFIG,
  cloneCityGeneratorConfig,
} from './settlementData';
import {
  RoadGraphOverrides,
  DEFAULT_ROAD_GRAPH_OVERRIDES,
  cloneRoadGraphOverrides,
} from '../../world/roadNetwork';

// Mescla segura nos catálogos base para que módulos core (engine, combat, player, economy)
// reconheçam automaticamente os itens e mobs do Tibia sem sobrescrever arquivos core.
Object.assign(ITEMS, TIBIA_ITEMS);
Object.assign(MOBS, TIBIA_MOBS);
Object.assign(COMMODITY_BASE_PRICES, TIBIA_COMMODITY_PRICES);
for (const commodityId of TIBIA_DUNGEON_COMMODITY_IDS) {
  DUNGEON_COMMODITIES.add(commodityId);
}

export interface CustomSpell {
  id: string;
  name: string;
  description: string;
  type: 'damage' | 'heal' | 'buff';
  manaCost: number;
  cooldownSec: number;
  power: number; // Quantidade de dano, cura ou estamina
  effectColor: string;
}

export interface CustomBiome {
  id: string;
  name: string;
  description: string;
  primaryTile: number;
  secondaryTile: number;
  ambientTemp: number; // em °C
  allowedMobs: string[];
  treeType: number;
  dangerLevel: 'safe' | 'low' | 'medium' | 'high' | 'deadly';
  colorBadge: string;
}

export const DEFAULT_BIOMES: Record<string, CustomBiome> = {
  floresta_temperada: {
    id: 'floresta_temperada',
    name: 'Floresta Temperada',
    description: 'Bosque verdejante com clima ameno, carvalhos e fauna pacífica.',
    primaryTile: 0,
    secondaryTile: 1,
    ambientTemp: 22,
    allowedMobs: ['wild_rabbit', 'wild_wolf', 'green_slime'],
    treeType: 11,
    dangerLevel: 'low',
    colorBadge: '#22c55e',
  },
  tundra_gelada: {
    id: 'tundra_gelada',
    name: 'Tundra Glacial',
    description: 'Planície gélida com ventos congelantes, perigo constante de hipotermia.',
    primaryTile: 6,
    secondaryTile: 3,
    ambientTemp: 4,
    allowedMobs: ['wild_wolf', 'cave_skeleton'],
    treeType: 12,
    dangerLevel: 'high',
    colorBadge: '#38bdf8',
  },
  pantano_sombrio: {
    id: 'pantano_sombrio',
    name: 'Pântano dos Murmúrios',
    description: 'Águas lamacentas estagnadas, névoa espessa e criaturas viscosas.',
    primaryTile: 1,
    secondaryTile: 4,
    ambientTemp: 16,
    allowedMobs: ['green_slime', 'cave_rat', 'cave_skeleton'],
    treeType: 11,
    dangerLevel: 'medium',
    colorBadge: '#84cc16',
  },
  deserto_escaldante: {
    id: 'deserto_escaldante',
    name: 'Deserto do Sol Vermelho',
    description: 'Dunas de areia seca e calor extremo que drena estamina rapidamente e retarda a mana.',
    primaryTile: 6,
    secondaryTile: 2,
    ambientTemp: 38,
    allowedMobs: ['wild_wolf', 'cave_rat'],
    treeType: 16,
    dangerLevel: 'high',
    colorBadge: '#eab308',
  },
  terras_vulcanicas: {
    id: 'terras_vulcanicas',
    name: 'Terras Vulcânicas da Cripta',
    description: 'Cinzas, basalto e veios minerais densos infestados por guardiões sombrios.',
    primaryTile: 10,
    secondaryTile: 3,
    ambientTemp: 32,
    allowedMobs: ['cave_skeleton', 'cave_rat'],
    treeType: 15,
    dangerLevel: 'deadly',
    colorBadge: '#ef4444',
  },
};

export interface ModPackageJSON {
  version: number;
  name: string;
  exportedAt: string;
  items: Record<string, ItemDefinition>;
  mobs: Record<string, MobDefinition>;
  recipes: CraftingRecipe[];
  spells: Record<string, CustomSpell>;
  biomes?: Record<string, CustomBiome>;
  worldSeeds: WorldSeeds;
  chunkOverrides: Record<string, Record<string, number>>; // "cx,cy" => { "lx,ly": tileType }
  wfcRulesets?: Record<WfcLayerKind, WfcRuleset>;
  wfcHierarchyConfig?: WfcHierarchyConfig;
  cityConfig?: CityGeneratorConfig;
  roadGraphOverrides?: RoadGraphOverrides;
  playerSpriteId?: string;
  npcSprites?: Record<string, string>;
  tileSprites?: Record<number, string>;
}

const REGISTRY_STORAGE_KEY = 'tibia_survival_custom_registry_v1';

export class GameRegistry {
  public static items: Record<string, ItemDefinition> = { ...ITEMS, ...TIBIA_ITEMS };
  public static mobs: Record<string, MobDefinition> = { ...MOBS, ...TIBIA_MOBS };
  public static recipes: CraftingRecipe[] = [...RECIPES];
  public static biomes: Record<string, CustomBiome> = { ...DEFAULT_BIOMES };
  public static activeBiomeId: string = 'floresta_temperada';
  public static worldSeeds: WorldSeeds = { ...WORLD_CONFIG.defaultSeeds };
  public static chunkOverrides: Record<string, Record<string, number>> = {};
  public static wfcRulesets: Record<WfcLayerKind, WfcRuleset> = cloneWfcRulesets(DEFAULT_WFC_RULESETS);
  public static wfcHierarchyConfig: WfcHierarchyConfig = cloneWfcHierarchyConfig(DEFAULT_WFC_HIERARCHY_CONFIG);
  public static cityConfig: CityGeneratorConfig = cloneCityGeneratorConfig(DEFAULT_CITY_GENERATOR_CONFIG);
  public static roadGraphOverrides: RoadGraphOverrides = cloneRoadGraphOverrides(DEFAULT_ROAD_GRAPH_OVERRIDES);
  public static playerSpriteId: string = 'tibia_char_player_knight';
  public static npcSprites: Record<string, string> = {
    ambient_guard: 'tibia_char_npc_guard',
    ambient_farmer: 'tibia_char_player_citizen',
    ambient_noble: 'tibia_char_npc_merchant',
    ambient_scholar: 'tibia_char_player_mage',
  };
  public static tileSprites: Record<number, string> = {
    [TileType.GRASS]: getTibiaTerrainSpriteId('grass'),
    [TileType.GRASS_LUSH]: getTibiaTerrainSpriteId('grass_mossy'),
    [TileType.GRASS_CLOVER]: getTibiaTerrainSpriteId('grass_mossy'),
    [TileType.GRASS_WILD]: getTibiaTerrainSpriteId('grass'),
    [TileType.GRASS_MOSSY]: getTibiaTerrainSpriteId('grass_mossy'),
    [TileType.GRASS_SHRUB]: getTibiaTerrainSpriteId('grass_mossy'),
    [TileType.DIRT_PATH]: getTibiaTerrainSpriteId('dirt'),
    [TileType.COBBLESTONE]: getTibiaTerrainSpriteId('cobblestone'),
    [TileType.WATER]: getTibiaTerrainSpriteId('water'),
    [TileType.DEEP_WATER]: getTibiaTerrainSpriteId('deep_water'),
    [TileType.SAND]: getTibiaTerrainSpriteId('sand'),
    [TileType.SAND_DUNES]: getTibiaTerrainSpriteId('sand'),
    [TileType.WOOD_FLOOR]: getTibiaTerrainSpriteId('wood_floor'),
    [TileType.STONE_WALL]: getTibiaTerrainSpriteId('stone_wall'),
    [TileType.WOOD_WALL]: getTibiaTerrainSpriteId('wood_wall'),
    [TileType.MOUNTAIN_ROCK]: getTibiaTerrainSpriteId('mountain_rock'),
    [TileType.MOUNTAIN_PEAK]: getTibiaTerrainSpriteId('mountain_rock'),
    [TileType.CAVE_FLOOR]: getTibiaTerrainSpriteId('cave_floor'),
    [TileType.CAVE_WALL]: getTibiaTerrainSpriteId('cave_wall'),
    [TileType.SNOW_GROUND]: getTibiaTerrainSpriteId('snow'),
    [TileType.SNOW_DRIFT]: getTibiaTerrainSpriteId('snow'),
    [TileType.ICE_CRYSTAL]: getTibiaTerrainSpriteId('ice'),
    [TileType.SWAMP_MUD]: getTibiaTerrainSpriteId('swamp'),
    [TileType.DUNGEON_BEDROCK]: getTibiaTerrainSpriteId('bedrock'),
    [TileType.WELL_RIM]: getTibiaTerrainSpriteId('cobblestone'),
  };

  public static spells: Record<string, CustomSpell> = {
    arcane_bolt: {
      id: 'arcane_bolt',
      name: 'Raio Arcano',
      description: 'Dispara um projétil de energia concentrada que atinge o alvo selecionado.',
      type: 'damage',
      manaCost: 15,
      cooldownSec: 2.5,
      power: 28,
      effectColor: '#a855f7',
    },
    nature_heal: {
      id: 'nature_heal',
      name: 'Toque da Natureza',
      description: 'Canaliza a essência das florestas para regenerar vida instantaneamente.',
      type: 'heal',
      manaCost: 20,
      cooldownSec: 4.0,
      power: 45,
      effectColor: '#22c55e',
    },
    stamina_surge: {
      id: 'stamina_surge',
      name: 'Surgimento Vigoroso',
      description: 'Acelera a circulação sanguínea, restaurando estamina imediatamente.',
      type: 'buff',
      manaCost: 10,
      cooldownSec: 5.0,
      power: 50,
      effectColor: '#f59e0b',
    },
  };

  // Inicializa registrando presets de sprites do Tibia e carregando dados customizados do localStorage
  public static init() {
    registerTibiaSprites();
    this.loadFromStorage();
  }

  // Registra ou atualiza um Item
  public static saveItem(item: ItemDefinition) {
    this.items[item.id] = item;
    this.persist();
  }

  public static deleteItem(id: string) {
    delete this.items[id];
    this.persist();
  }

  // Registra ou atualiza um Mob
  public static saveMob(mob: MobDefinition) {
    const fixedMeta = isFixedBossMobId(mob.id) ? resolveCanonicalMobSpriteMeta(mob.id) : undefined;
    if (fixedMeta) {
      this.mobs[mob.id] = {
        ...mob,
        customSpriteId: fixedMeta.spriteId,
        spritePath: fixedMeta.url,
      };
    } else {
      this.mobs[mob.id] = mob;
    }
    this.persist();
  }

  public static deleteMob(id: string) {
    delete this.mobs[id];
    this.persist();
  }

  // Registra ou atualiza uma Receita
  public static saveRecipe(recipe: CraftingRecipe) {
    const idx = this.recipes.findIndex((r) => r.id === recipe.id);
    if (idx >= 0) {
      this.recipes[idx] = recipe;
    } else {
      this.recipes.push(recipe);
    }
    this.persist();
  }

  public static deleteRecipe(id: string) {
    this.recipes = this.recipes.filter((r) => r.id !== id);
    this.persist();
  }

  // Registra ou atualiza um Feitiço (Witchcraft)
  public static saveSpell(spell: CustomSpell) {
    this.spells[spell.id] = spell;
    this.persist();
  }

  public static deleteSpell(id: string) {
    delete this.spells[id];
    this.persist();
  }

  // Registra ou atualiza um Bioma Customizado
  public static saveBiome(biome: CustomBiome) {
    this.biomes[biome.id] = biome;
    this.persist();
  }

  public static deleteBiome(id: string) {
    delete this.biomes[id];
    this.persist();
  }

  public static setActiveBiome(id: string) {
    if (this.biomes[id]) {
      this.activeBiomeId = id;
      this.persist();
    }
  }

  public static getActiveBiome(): CustomBiome {
    return this.biomes[this.activeBiomeId] || DEFAULT_BIOMES.floresta_temperada;
  }

  // Pinta um tile em um chunk específico
  public static setChunkTile(worldX: number, worldY: number, tileType: number) {
    const size = WORLD_CONFIG.chunkSize;
    const cx = Math.floor(worldX / size);
    const cy = Math.floor(worldY / size);
    let lx = worldX % size;
    let ly = worldY % size;
    if (lx < 0) lx += size;
    if (ly < 0) ly += size;

    const chunkKey = `${cx},${cy}`;
    if (!this.chunkOverrides[chunkKey]) {
      this.chunkOverrides[chunkKey] = {};
    }
    this.chunkOverrides[chunkKey][`${lx},${ly}`] = tileType;
    this.persist();
  }

  // Salva um ruleset WFC customizado
  public static saveWfcRuleset(kind: WfcLayerKind, ruleset: WfcRuleset) {
    this.wfcRulesets[kind] = symmetrizeRuleset(ruleset);
    this.persist();
  }

  public static resetWfcRulesets() {
    this.wfcRulesets = cloneWfcRulesets(DEFAULT_WFC_RULESETS);
    this.wfcHierarchyConfig = cloneWfcHierarchyConfig(DEFAULT_WFC_HIERARCHY_CONFIG);
    this.persist();
  }

  public static saveWfcHierarchyConfig(cfg: WfcHierarchyConfig) {
    const cloned = cloneWfcHierarchyConfig(cfg);
    cloned.level1.biomeAdjacency = symmetrizeMacroAdjacency(cloned.level1.biomeAdjacency);
    this.wfcHierarchyConfig = cloned;
    this.persist();
  }

  public static saveCityConfig(cfg: CityGeneratorConfig) {
    this.cityConfig = cloneCityGeneratorConfig(cfg);
    this.persist();
  }

  public static saveRoadGraphOverrides(ov: RoadGraphOverrides) {
    this.roadGraphOverrides = cloneRoadGraphOverrides(ov);
    this.persist();
  }

  public static resetCityAndRoadConfig() {
    this.cityConfig = cloneCityGeneratorConfig(DEFAULT_CITY_GENERATOR_CONFIG);
    this.roadGraphOverrides = cloneRoadGraphOverrides(DEFAULT_ROAD_GRAPH_OVERRIDES);
    this.persist();
  }

  public static setPlayerSprite(spriteId: string) {
    this.playerSpriteId = spriteId;
    this.persist();
  }

  public static setNpcSprite(npcId: string, spriteId: string) {
    if (!spriteId) {
      delete this.npcSprites[npcId];
    } else {
      this.npcSprites[npcId] = spriteId;
    }
    this.persist();
  }

  public static setItemSprite(itemId: string, spriteId: string) {
    const item = this.items[itemId];
    if (!item) return;
    if (!spriteId) {
      delete item.customSpriteId;
    } else {
      item.customSpriteId = spriteId;
    }
    this.persist();
  }

  public static setTileSprite(tileId: number, spriteId: string) {
    if (!spriteId) {
      delete this.tileSprites[tileId];
    } else {
      this.tileSprites[tileId] = spriteId;
    }
    this.persist();
  }

  // Persiste no localStorage
  public static persist() {
    try {
      const data: ModPackageJSON = {
        version: 2,
        name: 'TibiaSurvival2D-CustomModPackage',
        exportedAt: new Date().toISOString(),
        items: this.items,
        mobs: this.mobs,
        recipes: this.recipes,
        spells: this.spells,
        biomes: this.biomes,
        worldSeeds: this.worldSeeds,
        chunkOverrides: this.chunkOverrides,
        wfcRulesets: this.wfcRulesets,
        wfcHierarchyConfig: this.wfcHierarchyConfig,
        cityConfig: this.cityConfig,
        roadGraphOverrides: this.roadGraphOverrides,
        playerSpriteId: this.playerSpriteId,
        npcSprites: this.npcSprites,
        tileSprites: this.tileSprites,
      };
      localStorage.setItem(REGISTRY_STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.error('Falha ao persistir custom registry no localStorage:', e);
    }
  }

  // Carrega do localStorage
  public static loadFromStorage(): boolean {
    try {
      const raw = localStorage.getItem(REGISTRY_STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as ModPackageJSON;
      if (parsed && parsed.items && parsed.mobs && parsed.recipes) {
        const mergedItems: Record<string, ItemDefinition> = { ...ITEMS, ...TIBIA_ITEMS, ...parsed.items };
        for (const [id, def] of Object.entries(mergedItems)) {
          const baseDef = ITEMS[id] || TIBIA_ITEMS[id as keyof typeof TIBIA_ITEMS];
          if (baseDef) {
            if (!def.customSpriteId && baseDef.customSpriteId) def.customSpriteId = baseDef.customSpriteId;
            if (!def.spritePath && baseDef.spritePath) def.spritePath = baseDef.spritePath;
          }
        }
        this.items = mergedItems;

        const mergedMobs: Record<string, MobDefinition> = { ...MOBS, ...TIBIA_MOBS, ...parsed.mobs };
        for (const [id, def] of Object.entries(mergedMobs)) {
          const baseDef = MOBS[id] || TIBIA_MOBS[id];
          const canonicalMeta = resolveCanonicalMobSpriteMeta(id);
          if (canonicalMeta) {
            mergedMobs[id] = {
              ...(baseDef || {}),
              ...def,
              customSpriteId: canonicalMeta.spriteId,
              spritePath: canonicalMeta.url,
            };
          } else if (baseDef) {
            mergedMobs[id] = {
              ...baseDef,
              ...def,
              customSpriteId: def.customSpriteId || baseDef.customSpriteId,
              spritePath: def.spritePath || baseDef.spritePath,
            };
          }
        }
        this.mobs = mergedMobs;

        this.recipes = parsed.recipes;
        if (parsed.spells) this.spells = { ...this.spells, ...parsed.spells };
        if (parsed.biomes) this.biomes = { ...DEFAULT_BIOMES, ...parsed.biomes };
        if (parsed.worldSeeds) this.worldSeeds = { ...this.worldSeeds, ...parsed.worldSeeds };
        if (parsed.chunkOverrides) this.chunkOverrides = parsed.chunkOverrides;
        if (typeof parsed.playerSpriteId === 'string' && parsed.playerSpriteId.length > 0) {
          this.playerSpriteId = parsed.playerSpriteId;
        }
        if (parsed.npcSprites) this.npcSprites = { ...this.npcSprites, ...parsed.npcSprites };
        if (parsed.tileSprites) {
          const loadedTiles: Record<number, string> = { ...this.tileSprites };
          for (const [tk, sv] of Object.entries(parsed.tileSprites)) {
            loadedTiles[Number(tk)] = sv;
          }
          this.tileSprites = loadedTiles;
        }
        if (parsed.wfcRulesets) {
          const base = cloneWfcRulesets(DEFAULT_WFC_RULESETS);
          for (const [k, rs] of Object.entries(parsed.wfcRulesets)) {
            if (rs && rs.rules) {
              base[k as WfcLayerKind] = symmetrizeRuleset(rs);
            }
          }
          this.wfcRulesets = base;
        }
        if (parsed.wfcHierarchyConfig) {
          const def = cloneWfcHierarchyConfig(DEFAULT_WFC_HIERARCHY_CONFIG);
          const p = parsed.wfcHierarchyConfig;
          if (p.level1) def.level1 = { ...def.level1, ...p.level1, biomeWeights: { ...def.level1.biomeWeights, ...p.level1.biomeWeights }, biomeAdjacency: symmetrizeMacroAdjacency({ ...def.level1.biomeAdjacency, ...p.level1.biomeAdjacency }) };
          if (p.level2) def.level2 = { ...def.level2, ...p.level2, miniAreasByBiome: { ...def.level2.miniAreasByBiome, ...p.level2.miniAreasByBiome } };
          if (p.level3) def.level3 = { ...def.level3, ...p.level3, variationSetsByBiome: { ...def.level3.variationSetsByBiome, ...p.level3.variationSetsByBiome } };
          this.wfcHierarchyConfig = def;
        }
        if (parsed.cityConfig) {
          this.cityConfig = cloneCityGeneratorConfig({
            ...DEFAULT_CITY_GENERATOR_CONFIG,
            ...parsed.cityConfig,
            factionArchetypes: {
              ...DEFAULT_CITY_GENERATOR_CONFIG.factionArchetypes,
              ...(parsed.cityConfig.factionArchetypes || {}),
            },
          });
        }
        if (parsed.roadGraphOverrides) {
          this.roadGraphOverrides = cloneRoadGraphOverrides(parsed.roadGraphOverrides);
        }
        return true;
      }
    } catch (e) {
      console.error('Erro ao ler custom registry do storage:', e);
    }
    return false;
  }

  // Exporta todo o conteúdo do jogo como arquivo JSON
  public static exportFullPackageJSON() {
    const data: ModPackageJSON = {
      version: 3,
      name: 'TibiaSurvival2D-FullContentPackage',
      exportedAt: new Date().toISOString(),
      items: this.items,
      mobs: this.mobs,
      recipes: this.recipes,
      spells: this.spells,
      biomes: this.biomes,
      worldSeeds: this.worldSeeds,
      chunkOverrides: this.chunkOverrides,
      wfcRulesets: this.wfcRulesets,
      wfcHierarchyConfig: this.wfcHierarchyConfig,
      cityConfig: this.cityConfig,
      roadGraphOverrides: this.roadGraphOverrides,
      playerSpriteId: this.playerSpriteId,
      npcSprites: this.npcSprites,
      tileSprites: this.tileSprites,
    };

    const jsonString = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    link.download = `tibia-mod-package-${ts}.json`;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  // Validação amigável para leigos e importação de pacote
  public static validateAndImportPackage(jsonStr: string): {
    success: boolean;
    message: string;
    details?: { items: number; mobs: number; recipes: number; biomes: number; spells: number };
  } {
    if (!jsonStr || jsonStr.trim() === '') {
      return { success: false, message: 'O texto do JSON está vazio. Cole o conteúdo de um pacote válido.' };
    }

    let data: ModPackageJSON;
    try {
      data = JSON.parse(jsonStr) as ModPackageJSON;
    } catch (err: any) {
      return {
        success: false,
        message: `Sintaxe JSON inválida: ${err.message || 'verifique chaves ou vírgulas extras no arquivo'}.`,
      };
    }

    if (!data || typeof data !== 'object') {
      return { success: false, message: 'O arquivo não é um objeto JSON válido.' };
    }

    const itemsCount = data.items ? Object.keys(data.items).length : 0;
    const mobsCount = data.mobs ? Object.keys(data.mobs).length : 0;
    const recipesCount = data.recipes ? data.recipes.length : 0;
    const biomesCount = data.biomes ? Object.keys(data.biomes).length : 0;
    const spellsCount = data.spells ? Object.keys(data.spells).length : 0;

    const wfcCount = data.wfcRulesets ? Object.keys(data.wfcRulesets).length : 0;

    if (itemsCount === 0 && mobsCount === 0 && recipesCount === 0 && biomesCount === 0 && spellsCount === 0 && wfcCount === 0) {
      return { success: false, message: 'Nenhum item, mob, receita, feitiço, bioma ou regra WFC encontrado no pacote.' };
    }

    // Mescla itens e valida chaves mínimas
    if (data.items) {
      for (const [id, itm] of Object.entries(data.items)) {
        if (!itm.name) itm.name = id;
        if (!itm.weight) itm.weight = 1;
        this.items[id] = itm;
      }
    }

    if (data.mobs) {
      for (const [id, m] of Object.entries(data.mobs)) {
        if (!m.name) m.name = id;
        if (!m.maxHp) m.maxHp = 50;
        const fixedMeta = isFixedBossMobId(id) ? resolveCanonicalMobSpriteMeta(id) : undefined;
        this.mobs[id] = fixedMeta
          ? { ...m, customSpriteId: fixedMeta.spriteId, spritePath: fixedMeta.url }
          : m;
      }
    }

    if (data.recipes) {
      for (const r of data.recipes) {
        const existIdx = this.recipes.findIndex((er) => er.id === r.id);
        if (existIdx >= 0) this.recipes[existIdx] = r;
        else this.recipes.push(r);
      }
    }

    if (data.spells) {
      for (const [id, s] of Object.entries(data.spells)) {
        this.spells[id] = s;
      }
    }

    if (data.biomes) {
      for (const [id, b] of Object.entries(data.biomes)) {
        this.biomes[id] = b;
      }
    }

    if (data.worldSeeds) {
      this.worldSeeds = { ...this.worldSeeds, ...data.worldSeeds };
    }

    if (data.chunkOverrides) {
      this.chunkOverrides = { ...this.chunkOverrides, ...data.chunkOverrides };
    }

    if (data.wfcRulesets) {
      for (const [k, rs] of Object.entries(data.wfcRulesets)) {
        if (rs && rs.rules) {
          this.wfcRulesets[k as WfcLayerKind] = symmetrizeRuleset(rs);
        }
      }
    }

    if (data.wfcHierarchyConfig) {
      this.saveWfcHierarchyConfig(data.wfcHierarchyConfig);
    }

    if (data.cityConfig) {
      this.saveCityConfig(data.cityConfig);
    }

    if (data.roadGraphOverrides) {
      this.saveRoadGraphOverrides(data.roadGraphOverrides);
    }

    if (typeof data.playerSpriteId === 'string') {
      this.playerSpriteId = data.playerSpriteId;
    }

    if (data.npcSprites) {
      this.npcSprites = { ...this.npcSprites, ...data.npcSprites };
    }

    if (data.tileSprites) {
      for (const [tk, sv] of Object.entries(data.tileSprites)) {
        this.tileSprites[Number(tk)] = sv;
      }
    }

    this.persist();

    return {
      success: true,
      message: `Pacote importado com sucesso! (+${itemsCount} itens, +${mobsCount} mobs, +${recipesCount} receitas, +${biomesCount} biomas, +${spellsCount} feitiços, +${wfcCount} WFC)`,
      details: {
        items: itemsCount,
        mobs: mobsCount,
        recipes: recipesCount,
        biomes: biomesCount,
        spells: spellsCount,
      },
    };
  }

  // Pacotes de Exemplo Prontos para Teste Imediato de Leigos
  public static getSamplePackage(type: 'nordic' | 'shadows'): ModPackageJSON {
    if (type === 'nordic') {
      return {
        version: 1,
        name: 'Expansão Terras Nórdicas',
        exportedAt: new Date().toISOString(),
        items: {
          frost_axe: {
            id: 'frost_axe',
            name: 'Machado Glacial',
            type: 'weapon',
            description: 'Lâmina forjada em gelo eterno. Congela as presas ao contato.',
            weight: 2.2,
            damage: [20, 32],
            iconColor: '#38bdf8',
            iconShape: 'axe',
            accentColor: '#e0f2fe',
          },
          polar_fur: {
            id: 'polar_fur',
            name: 'Pele de Urso Polar',
            type: 'material',
            description: 'Couro denso e quente, ideal para casacos térmicos.',
            weight: 1.5,
            iconColor: '#f1f5f9',
            iconShape: 'cloth',
          },
        },
        mobs: {
          polar_bear: {
            id: 'polar_bear',
            name: 'Urso Polar da Nevasca',
            maxHp: 180,
            damage: [16, 26],
            defense: 8,
            attackIntervalSec: 2.2,
            walkSpeed: 1.8,
            xp: 75,
            isAggressive: true,
            chaseRange: 7,
            allowedBiomes: ['tundra_gelada'],
            allowedPeriods: ['morning', 'afternoon', 'evening', 'dawn'],
            drops: [{ itemId: 'polar_fur', chance: 0.8, minQty: 1, maxQty: 2 }],
            spriteColor: '#f8fafc',
            eyeColor: '#0284c7',
            archetype: 'beast',
            secondaryColor: '#cbd5e1',
          },
        },
        recipes: [
          {
            id: 'rec_frost_axe',
            name: 'Machado Glacial',
            profession: 'blacksmithing',
            requiredLevel: 2,
            ingredients: [
              { itemId: 'iron_bar', quantity: 3 },
              { itemId: 'polar_fur', quantity: 2 },
            ],
            resultItemId: 'frost_axe',
            resultQuantity: 1,
            baseSuccessRate: 0.9,
            xpReward: 60,
          },
        ],
        spells: {
          blizzard_blast: {
            id: 'blizzard_blast',
            name: 'Golpe de Nevasca',
            description: 'Lança uma rajada de vento ártico no alvo.',
            type: 'damage',
            manaCost: 22,
            cooldownSec: 3.0,
            power: 42,
            effectColor: '#0ea5e9',
          },
        },
        biomes: {
          tundra_gelada: DEFAULT_BIOMES.tundra_gelada,
        },
        worldSeeds: { ...WORLD_CONFIG.defaultSeeds, seed_bioma: 9988 },
        chunkOverrides: {},
      };
    } else {
      return {
        version: 1,
        name: 'Expansão Cripta das Sombras',
        exportedAt: new Date().toISOString(),
        items: {
          shadow_scythe: {
            id: 'shadow_scythe',
            name: 'Foice das Trevas',
            type: 'weapon',
            description: 'Arma cerimonial que drena a essência dos vivos.',
            weight: 2.5,
            damage: [24, 38],
            iconColor: '#7e22ce',
            iconShape: 'sword',
            accentColor: '#c084fc',
          },
        },
        mobs: {
          crypt_wraith: {
            id: 'crypt_wraith',
            name: 'Espectro da Cripta',
            maxHp: 140,
            damage: [18, 28],
            defense: 5,
            attackIntervalSec: 1.8,
            walkSpeed: 2.3,
            xp: 90,
            isAggressive: true,
            chaseRange: 8,
            allowedBiomes: ['pantano_sombrio', 'terras_vulcanicas'],
            allowedPeriods: ['evening', 'dawn'],
            drops: [{ itemId: 'bone', chance: 0.9, minQty: 2, maxQty: 4 }],
            spriteColor: '#6b21a8',
            eyeColor: '#f43f5e',
            archetype: 'humanoid',
            secondaryColor: '#3b0764',
          },
        },
        recipes: [
          {
            id: 'rec_shadow_scythe',
            name: 'Foice das Trevas',
            profession: 'blacksmithing',
            requiredLevel: 3,
            ingredients: [
              { itemId: 'iron_bar', quantity: 4 },
              { itemId: 'bone', quantity: 6 },
            ],
            resultItemId: 'shadow_scythe',
            resultQuantity: 1,
            baseSuccessRate: 0.85,
            xpReward: 80,
          },
        ],
        spells: {
          life_drain: {
            id: 'life_drain',
            name: 'Dreno de Vida',
            description: 'Drena a força vital do inimigo para curar o conjurador.',
            type: 'heal',
            manaCost: 25,
            cooldownSec: 4.0,
            power: 38,
            effectColor: '#a21caf',
          },
        },
        biomes: {
          pantano_sombrio: DEFAULT_BIOMES.pantano_sombrio,
        },
        worldSeeds: { ...WORLD_CONFIG.defaultSeeds, seed_bioma: 6661 },
        chunkOverrides: {},
      };
    }
  }

  // Importa e valida pacote de modding completo (compatibilidade legada)
  public static importFullPackageJSON(jsonStr: string): boolean {
    const res = this.validateAndImportPackage(jsonStr);
    return res.success;
  }

  // Reseta para os dados originais de fábrica
  public static resetToFactoryDefaults() {
    localStorage.removeItem(REGISTRY_STORAGE_KEY);
    this.items = { ...ITEMS, ...TIBIA_ITEMS };
    this.mobs = { ...MOBS, ...TIBIA_MOBS };
    this.recipes = [...RECIPES];
    this.biomes = { ...DEFAULT_BIOMES };
    this.activeBiomeId = 'floresta_temperada';
    this.worldSeeds = { ...WORLD_CONFIG.defaultSeeds };
    this.chunkOverrides = {};
    this.wfcRulesets = cloneWfcRulesets(DEFAULT_WFC_RULESETS);
    this.wfcHierarchyConfig = cloneWfcHierarchyConfig(DEFAULT_WFC_HIERARCHY_CONFIG);
    this.cityConfig = cloneCityGeneratorConfig(DEFAULT_CITY_GENERATOR_CONFIG);
    this.roadGraphOverrides = cloneRoadGraphOverrides(DEFAULT_ROAD_GRAPH_OVERRIDES);
    this.playerSpriteId = '';
    this.npcSprites = {};
    this.tileSprites = {};
  }
}

// Inicia imediatamente
GameRegistry.init();
