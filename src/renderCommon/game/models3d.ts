/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * models3d.ts - Registro unificado de customização 2.5D/3D:
 * 1) Modelos 3D (.obj + .mtl + PNG estilo Crocotile3D) para TODOS os tiles de terreno,
 *    água, paredes, árvores, marcos, flora e construções do jogador.
 * 2) Overrides de Sprites 2D (PNG / Aseprite) para TODOS os billboards (herói, mobs,
 *    NPCs, loots, projéteis), plantas cross-plane e textura animada da água.
 */

import { TILE_DEFINITIONS, TileType } from './data/worldConfig';
import { MOBS } from './data/mobData';
import { GameRegistry } from './data/customRegistry';

export type Model3DSlotId =
  | 'tree_oak'
  | 'tree_pine'
  | 'fruit_tree'
  | 'well'
  | 'street_lamp'
  | 'wood_fence'
  | 'training_dummy'
  | 'ore_vein'
  | 'struct_wall'
  | 'struct_wall_stone'
  | 'struct_floor'
  | 'struct_floor_stone'
  | 'struct_fence'
  | 'struct_door_wood'
  | 'struct_chest_wood'
  | 'struct_campfire'
  | 'struct_torch'
  | 'struct_farm_plot'
  /* PATCH 5.0 ETAPA A.4: Automação desativada
  | 'struct_mining_rod'
  | 'struct_robotic_arm'
  | 'struct_power_plant'
  */
  | 'furn_table'
  | 'furn_bed'
  | 'furn_anvil'
  | 'furn_altar'
  | 'furn_shelf'
  | `tile_${number}`;

export type Model3DCategory =
  | 'Construções'
  | 'Mobília Interior'
  | 'Árvores & Marcos'
  | 'Terreno & Solo'
  | 'Água & Caverna'
  | 'Paredes & Rochas'
  | 'Flora & Decoração';

export interface Model3DSlotMeta {
  id: Model3DSlotId;
  label: string;
  category: Model3DCategory;
}

function classifyTileCategory(tileId: TileType): Model3DCategory {
  if (
    tileId === TileType.WATER ||
    tileId === TileType.DEEP_WATER ||
    tileId === TileType.CAVE_FLOOR ||
    tileId === TileType.CAVE_WALL ||
    tileId === TileType.CAVE_CRYSTAL ||
    tileId === TileType.STAIRS_UP ||
    tileId === TileType.STAIRS_DOWN ||
    tileId === TileType.PIT_HOLE ||
    tileId === TileType.WELL_CHASM ||
    tileId === TileType.DUNGEON_VOID ||
    tileId === TileType.DUNGEON_STAIRS_DOWN ||
    tileId === TileType.DUNGEON_TELEPORT ||
    tileId === TileType.AIR_POCKET ||
    tileId === TileType.UPDRAFT ||
    tileId === TileType.WATERFALL
  ) {
    return 'Água & Caverna';
  }
  if (
    tileId === TileType.BRIDGE_ANCHOR ||
    tileId === TileType.DUNGEON_BRIDGE ||
    tileId === TileType.DUNGEON_ARENA_GATE ||
    tileId === TileType.ROPE ||
    tileId === TileType.LOOTBOX
  ) {
    return 'Construções';
  }
  if (
    tileId === TileType.MOUNTAIN_ROCK ||
    tileId === TileType.STONE_WALL ||
    tileId === TileType.WOOD_WALL ||
    tileId === TileType.ORE_STONE ||
    tileId === TileType.ORE_COPPER ||
    tileId === TileType.ORE_IRON ||
    tileId === TileType.ORE_GOLD ||
    tileId === TileType.ICE_CRYSTAL ||
    tileId === TileType.MOSS_STONE ||
    tileId === TileType.WELL_RIM ||
    tileId === TileType.DUNGEON_BEDROCK
  ) {
    return 'Paredes & Rochas';
  }
  if (
    tileId === TileType.TREE_OAK ||
    tileId === TileType.TREE_PINE ||
    tileId === TileType.FRUIT_TREE ||
    tileId === TileType.WELL ||
    tileId === TileType.STREET_LAMP ||
    tileId === TileType.WOOD_FENCE ||
    tileId === TileType.TRAINING_DUMMY
  ) {
    return 'Árvores & Marcos';
  }
  if (
    tileId === TileType.TALL_GRASS ||
    tileId === TileType.BUSH ||
    tileId === TileType.FLOWER_RED ||
    tileId === TileType.FLOWER_BLUE ||
    tileId === TileType.WILD_MUSHROOM ||
    tileId === TileType.FERN ||
    tileId === TileType.CACTUS ||
    tileId === TileType.REEDS ||
    tileId === TileType.FALLEN_LOG ||
    tileId === TileType.DRY_LEAVES ||
    tileId === TileType.TOXIC_HERB ||
    tileId === TileType.MEDICINAL_HERB ||
    tileId === TileType.THORN_SNAPPER ||
    tileId === TileType.MOONFLOWER ||
    tileId === TileType.OXYGEN_MUSHROOM
  ) {
    return 'Flora & Decoração';
  }
  return 'Terreno & Solo';
}

const BASE_SLOTS: Model3DSlotMeta[] = [
  { id: 'struct_wall', label: 'Construção: Parede de Madeira', category: 'Construções' },
  { id: 'struct_wall_stone', label: 'Construção: Parede de Pedra', category: 'Construções' },
  { id: 'struct_floor', label: 'Construção: Piso de Madeira', category: 'Construções' },
  { id: 'struct_floor_stone', label: 'Construção: Piso de Pedra', category: 'Construções' },
  { id: 'struct_fence', label: 'Construção: Cerca', category: 'Construções' },
  { id: 'struct_door_wood', label: 'Construção: Porta de Madeira', category: 'Construções' },
  { id: 'struct_chest_wood', label: 'Construção: Baú de Madeira', category: 'Construções' },
  { id: 'struct_campfire', label: 'Construção: Fogueira', category: 'Construções' },
  { id: 'struct_torch', label: 'Construção: Tocha', category: 'Construções' },
  { id: 'struct_farm_plot', label: 'Construção: Canteiro / Plantação', category: 'Construções' },
  /* PATCH 5.0 ETAPA A.4: Automação desativada
  { id: 'struct_mining_rod', label: 'Automação: Sonda Mineradora (Mining Rod)', category: 'Construções' },
  { id: 'struct_robotic_arm', label: 'Automação: Braço Robótico (Robotic Arm)', category: 'Construções' },
  { id: 'struct_power_plant', label: 'Automação: Usina de Energia (Power Plant)', category: 'Construções' },
  */
  { id: 'furn_table', label: 'Mobília 2º/3º Andar: Mesa de Madeira', category: 'Mobília Interior' },
  { id: 'furn_bed', label: 'Mobília 2º/3º Andar: Cama', category: 'Mobília Interior' },
  { id: 'furn_anvil', label: 'Mobília 2º/3º Andar: Bigorna', category: 'Mobília Interior' },
  { id: 'furn_altar', label: 'Mobília 2º/3º Andar: Altar Sagrado', category: 'Mobília Interior' },
  { id: 'furn_shelf', label: 'Mobília 2º/3º Andar: Estante / Poções', category: 'Mobília Interior' },
  { id: 'tree_oak', label: 'Árvore: Carvalho (Padrão)', category: 'Árvores & Marcos' },
  { id: 'tree_pine', label: 'Árvore: Pinheiro (Padrão)', category: 'Árvores & Marcos' },
  { id: 'fruit_tree', label: 'Árvore Frutífera (Padrão)', category: 'Árvores & Marcos' },
  { id: 'well', label: 'Marco: Poço da Vila', category: 'Árvores & Marcos' },
  { id: 'street_lamp', label: 'Marco: Poste de Luz', category: 'Árvores & Marcos' },
  { id: 'wood_fence', label: 'Marco: Cerca do Mundo', category: 'Árvores & Marcos' },
  { id: 'training_dummy', label: 'Marco: Boneco de Treino', category: 'Árvores & Marcos' },
  { id: 'ore_vein', label: 'Minérios (Genérico)', category: 'Paredes & Rochas' },
];

const TILE_SLOTS: Model3DSlotMeta[] = (Object.values(TILE_DEFINITIONS) as Array<{ id: TileType; name: string }>)
  .sort((a, b) => a.id - b.id)
  .map((t) => ({
    id: `tile_${t.id}` as Model3DSlotId,
    label: `Tile #${t.id}: ${t.name}`,
    category: classifyTileCategory(t.id),
  }));

export const MODEL_3D_SLOTS: Model3DSlotMeta[] = [...BASE_SLOTS, ...TILE_SLOTS];

export type Asset2DCategory =
  | 'Herói & NPCs'
  | 'Mobs & Chefes'
  | 'Itens & Projéteis'
  | 'Flora Cross-Plane & Água';

export interface Asset2DSlotMeta {
  id: string;
  label: string;
  category: Asset2DCategory;
}

const STATIC_2D_SLOTS: Asset2DSlotMeta[] = [
  { id: 'sprite_player', label: 'Herói (Jogador Principal)', category: 'Herói & NPCs' },
  { id: 'npc_blacksmith', label: 'Comerciante: Ferreiro (Thorin)', category: 'Herói & NPCs' },
  { id: 'npc_alchemist', label: 'Comerciante: Alquimista (Elyria)', category: 'Herói & NPCs' },
  { id: 'npc_general', label: 'Comerciante: Mercador Geral', category: 'Herói & NPCs' },
  { id: 'npc_herbalist', label: 'Comerciante: Herbalista', category: 'Herói & NPCs' },
  { id: 'npc_nomad', label: 'Comerciante: Nômade das Estradas', category: 'Herói & NPCs' },
  { id: 'ambient_guard', label: 'NPC Urbano: Guarda da Cidade', category: 'Herói & NPCs' },
  { id: 'ambient_porter', label: 'NPC Urbano: Carregador', category: 'Herói & NPCs' },
  { id: 'ambient_artisan', label: 'NPC Urbano: Artesão', category: 'Herói & NPCs' },
  { id: 'ambient_farmer', label: 'NPC Urbano: Fazendeiro', category: 'Herói & NPCs' },
  { id: 'ambient_scholar', label: 'NPC Urbano: Erudito', category: 'Herói & NPCs' },
  { id: 'ambient_noble', label: 'NPC Urbano: Nobre', category: 'Herói & NPCs' },
  { id: 'ambient_citizen', label: 'NPC Urbano: Cidadão', category: 'Herói & NPCs' },
  { id: 'ambient_caravan_escort', label: 'NPC Estrada: Escolta de Caravana', category: 'Herói & NPCs' },

  { id: 'loot_bag', label: 'Item no Chão: Bolsa de Espólios', category: 'Itens & Projéteis' },
  { id: 'loot_rare', label: 'Item no Chão: Baú / Relíquia Rara', category: 'Itens & Projéteis' },
  { id: 'loot_corpse', label: 'Item no Chão: Lápide do Jogador', category: 'Itens & Projéteis' },
  { id: 'proj_arrow', label: 'Projétil: Flecha (Disparo Rápido)', category: 'Itens & Projéteis' },
  { id: 'proj_fireball', label: 'Projétil: Bola de Fogo', category: 'Itens & Projéteis' },
  { id: 'proj_ice_shard', label: 'Projétil: Estilhaço Glacial', category: 'Itens & Projéteis' },
  { id: 'proj_slash', label: 'Efeito 2D: Corte de Espada / Golpe', category: 'Itens & Projéteis' },
  { id: 'proj_spark', label: 'Efeito 2D: Impacto de Ataque', category: 'Itens & Projéteis' },

  { id: 'flora_tall_grass', label: 'Cross-Plane: Grama Alta', category: 'Flora Cross-Plane & Água' },
  { id: 'flora_flower_red', label: 'Cross-Plane: Flores Vermelhas', category: 'Flora Cross-Plane & Água' },
  { id: 'flora_flower_blue', label: 'Cross-Plane: Flores Azuis', category: 'Flora Cross-Plane & Água' },
  { id: 'flora_fern', label: 'Cross-Plane: Samambaia', category: 'Flora Cross-Plane & Água' },
  { id: 'flora_bush', label: 'Cross-Plane: Arbusto com Bagas', category: 'Flora Cross-Plane & Água' },
  { id: 'flora_mushroom', label: 'Cross-Plane: Cogumelos Silvestres', category: 'Flora Cross-Plane & Água' },
  { id: 'flora_reeds', label: 'Cross-Plane: Juncos Aquáticos', category: 'Flora Cross-Plane & Água' },
  { id: 'flora_medicinal', label: 'Cross-Plane: Erva Medicinal', category: 'Flora Cross-Plane & Água' },
  { id: 'flora_toxic', label: 'Cross-Plane: Erva Peçonhenta', category: 'Flora Cross-Plane & Água' },
  { id: 'flora_moonflower', label: 'Cross-Plane: Flor Lunar Noturna', category: 'Flora Cross-Plane & Água' },
  { id: 'flora_thorn', label: 'Cross-Plane: Espinheiro Reativo', category: 'Flora Cross-Plane & Água' },
  { id: 'flora_cactus', label: 'Cross-Plane: Cacto Árido', category: 'Flora Cross-Plane & Água' },
  { id: 'flora_crop_sprout', label: 'Cross-Plane: Broto de Plantação', category: 'Flora Cross-Plane & Água' },
  { id: 'flora_crop_mature', label: 'Cross-Plane: Plantação Madura', category: 'Flora Cross-Plane & Água' },
  { id: 'flora_clover', label: 'Cross-Plane: Trevos / Grama Viçosa', category: 'Flora Cross-Plane & Água' },
  { id: 'flora_water_ripple', label: 'Cross-Plane: Ondas / Espuma na Água', category: 'Flora Cross-Plane & Água' },
  { id: 'water_surface', label: 'Textura da Água (Tile Superfície)', category: 'Flora Cross-Plane & Água' },
];

export function getAll2DAssetSlots(): Asset2DSlotMeta[] {
  const mobMap = { ...MOBS, ...GameRegistry.mobs };
  const mobSlots: Asset2DSlotMeta[] = Object.values(mobMap).map((m) => ({
    id: `mob_${m.id}`,
    label: `Criatura: ${m.name} (${m.id})`,
    category: 'Mobs & Chefes',
  }));
  return [...STATIC_2D_SLOTS, ...mobSlots];
}

export interface CustomModel3D {
  id: string;
  name: string;
  targetSlot: Model3DSlotId;
  objText: string;
  mtlText?: string;
  pngDataUrl?: string;
  pngFileName?: string;
  scaleMultiplier: number;
  yOffset: number;
  rotYDeg: number;
  createdAt: number;
}

const STORAGE_KEY = 'tibia_custom_models_3d_v1';
const STORAGE_KEY_2D = 'tibia_custom_25d_sprites_v1';

export class Model3DManager {
  private static instance: Model3DManager | null = null;
  private models: Map<string, CustomModel3D> = new Map();
  private slotBindings: Map<Model3DSlotId, string> = new Map();
  private sprite2DOverrides: Map<string, string> = new Map();
  public version: number = 1;
  public spriteVersion: number = 1;

  private constructor() {
    this.loadFromStorage();
  }

  public static getInstance(): Model3DManager {
    if (!Model3DManager.instance) {
      Model3DManager.instance = new Model3DManager();
    }
    return Model3DManager.instance;
  }

  private loadFromStorage() {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (item && item.id && item.objText && item.targetSlot) {
              this.models.set(item.id, item);
              this.slotBindings.set(item.targetSlot, item.id);
            }
          }
        }
      }
      const raw2d = localStorage.getItem(STORAGE_KEY_2D);
      if (raw2d) {
        const parsed2d = JSON.parse(raw2d);
        if (parsed2d && typeof parsed2d === 'object') {
          for (const [k, v] of Object.entries(parsed2d)) {
            if (typeof v === 'string' && v.length > 0) {
              this.sprite2DOverrides.set(k, v);
            }
          }
        }
      }
    } catch {
      // ignora armazenamento corrompido
    }
  }

  private persist() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(this.models.values())));
    } catch {
      // ignora erro de cota
    }
  }

  private persist2D() {
    if (typeof localStorage === 'undefined') return;
    try {
      const obj: Record<string, string> = {};
      for (const [k, v] of this.sprite2DOverrides.entries()) obj[k] = v;
      localStorage.setItem(STORAGE_KEY_2D, JSON.stringify(obj));
    } catch {
      // ignora erro de cota
    }
  }

  public registerModel(model: CustomModel3D): CustomModel3D {
    const clean: CustomModel3D = {
      ...model,
      scaleMultiplier: Math.max(0.1, Math.min(5, Number(model.scaleMultiplier) || 1)),
      yOffset: Math.max(-2, Math.min(3, Number(model.yOffset) || 0)),
      rotYDeg: Number(model.rotYDeg) || 0,
    };
    this.models.set(clean.id, clean);
    this.slotBindings.set(clean.targetSlot, clean.id);
    this.version++;
    this.persist();
    return clean;
  }

  public bindSlot(slot: Model3DSlotId, modelId: string | null) {
    if (!modelId) {
      this.slotBindings.delete(slot);
    } else if (this.models.has(modelId)) {
      const m = this.models.get(modelId)!;
      m.targetSlot = slot;
      this.slotBindings.set(slot, modelId);
    }
    this.version++;
    this.persist();
  }

  public deleteModel(id: string): boolean {
    const existing = this.models.get(id);
    if (!existing) return false;
    this.models.delete(id);
    for (const [slot, boundId] of this.slotBindings.entries()) {
      if (boundId === id) {
        this.slotBindings.delete(slot);
      }
    }
    this.version++;
    this.persist();
    return true;
  }

  public getModel(id: string): CustomModel3D | undefined {
    return this.models.get(id);
  }

  public getModelForSlot(slot: Model3DSlotId): CustomModel3D | undefined {
    const id = this.slotBindings.get(slot);
    if (!id) return undefined;
    return this.models.get(id);
  }

  public getAllModels(): CustomModel3D[] {
    return Array.from(this.models.values()).sort((a, b) => b.createdAt - a.createdAt);
  }

  public getAllBindings(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [k, v] of this.slotBindings.entries()) {
      out[k] = v;
    }
    return out;
  }

  // Overrides de Sprites 2D para TODOS os assets do modo 2.5D
  public setSprite2DOverride(slotId: string, spriteId: string | null) {
    if (!spriteId) {
      this.sprite2DOverrides.delete(slotId);
    } else {
      this.sprite2DOverrides.set(slotId, spriteId);
    }
    this.spriteVersion++;
    this.persist2D();
  }

  public getSprite2DOverride(slotId: string): string | undefined {
    return this.sprite2DOverrides.get(slotId);
  }

  public getAllSprite2DOverrides(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [k, v] of this.sprite2DOverrides.entries()) {
      out[k] = v;
    }
    return out;
  }
}
