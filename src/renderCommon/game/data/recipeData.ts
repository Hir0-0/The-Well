/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * recipeData.ts - Catálogo completo de receitas de crafting (≥30 receitas)
 * organizadas pelas 7 profissões upáveis simultaneamente.
 */

export type ProfessionType =
  | 'carpentry'
  | 'blacksmithing'
  | 'alchemy'
  | 'cooking'
  | 'brewing'
  | 'witchcraft'
  | 'construction';

export interface RecipeIngredient {
  itemId: string;
  quantity: number;
}

export interface CraftingRecipe {
  id: string;
  name: string;
  profession: ProfessionType;
  requiredLevel: number;
  ingredients: RecipeIngredient[];
  resultItemId: string;
  resultQuantity: number;
  baseSuccessRate: number; // Ex: 0.85 = 85%
  xpReward: number;
  minZ?: number;
  maxZ?: number;
}

export const RECIPES: CraftingRecipe[] = [
  // === CARPINTARIA (7 Receitas) ===
  {
    id: 'rec_plank',
    name: 'Tábuas de Carvalho',
    profession: 'carpentry',
    requiredLevel: 1,
    ingredients: [{ itemId: 'wood_log', quantity: 1 }],
    resultItemId: 'plank',
    resultQuantity: 2,
    baseSuccessRate: 0.95,
    xpReward: 10,
  },
  {
    id: 'rec_string',
    name: 'Corda Trançada',
    profession: 'carpentry',
    requiredLevel: 1,
    ingredients: [{ itemId: 'plant_fiber', quantity: 3 }],
    resultItemId: 'string',
    resultQuantity: 1,
    baseSuccessRate: 0.90,
    xpReward: 8,
  },
  {
    id: 'rec_hunting_bow',
    name: 'Arco de Caçador',
    profession: 'carpentry',
    requiredLevel: 2,
    ingredients: [
      { itemId: 'plank', quantity: 3 },
      { itemId: 'string', quantity: 2 },
    ],
    resultItemId: 'hunting_bow',
    resultQuantity: 1,
    baseSuccessRate: 0.85,
    xpReward: 25,
  },
  {
    id: 'rec_wooden_shield',
    name: 'Escudo de Carvalho',
    profession: 'carpentry',
    requiredLevel: 2,
    ingredients: [
      { itemId: 'plank', quantity: 4 },
      { itemId: 'leather', quantity: 1 },
    ],
    resultItemId: 'wooden_shield',
    resultQuantity: 1,
    baseSuccessRate: 0.85,
    xpReward: 30,
  },
  {
    id: 'rec_apprentice_staff',
    name: 'Cajado do Aprendiz',
    profession: 'carpentry',
    requiredLevel: 3,
    ingredients: [
      { itemId: 'wood_log', quantity: 2 },
      { itemId: 'herbs', quantity: 2 },
    ],
    resultItemId: 'apprentice_staff',
    resultQuantity: 1,
    baseSuccessRate: 0.80,
    xpReward: 35,
  },
  {
    id: 'rec_wooden_chair',
    name: 'Cadeira de Taberna',
    profession: 'carpentry',
    requiredLevel: 1,
    ingredients: [{ itemId: 'plank', quantity: 3 }],
    resultItemId: 'wooden_chair',
    resultQuantity: 1,
    baseSuccessRate: 0.90,
    xpReward: 15,
  },
  {
    id: 'rec_wooden_table',
    name: 'Mesa Rústica',
    profession: 'carpentry',
    requiredLevel: 2,
    ingredients: [{ itemId: 'plank', quantity: 5 }],
    resultItemId: 'wooden_table',
    resultQuantity: 1,
    baseSuccessRate: 0.85,
    xpReward: 22,
  },

  // === FERRARIA (7 Receitas) ===
  {
    id: 'rec_copper_bar',
    name: 'Barra de Cobre',
    profession: 'blacksmithing',
    requiredLevel: 1,
    ingredients: [{ itemId: 'copper_ore', quantity: 2 }],
    resultItemId: 'copper_bar',
    resultQuantity: 1,
    baseSuccessRate: 0.90,
    xpReward: 15,
  },
  {
    id: 'rec_iron_bar',
    name: 'Barra de Ferro',
    profession: 'blacksmithing',
    requiredLevel: 1,
    ingredients: [{ itemId: 'iron_ore', quantity: 2 }],
    resultItemId: 'iron_bar',
    resultQuantity: 1,
    baseSuccessRate: 0.85,
    xpReward: 20,
  },
  {
    id: 'rec_iron_axe',
    name: 'Machado de Ferro',
    profession: 'blacksmithing',
    requiredLevel: 2,
    ingredients: [
      { itemId: 'iron_bar', quantity: 3 },
      { itemId: 'plank', quantity: 1 },
    ],
    resultItemId: 'iron_axe',
    resultQuantity: 1,
    baseSuccessRate: 0.80,
    xpReward: 40,
  },
  {
    id: 'rec_iron_pickaxe',
    name: 'Picareta de Ferro',
    profession: 'blacksmithing',
    requiredLevel: 2,
    ingredients: [
      { itemId: 'iron_bar', quantity: 3 },
      { itemId: 'plank', quantity: 1 },
    ],
    resultItemId: 'iron_pickaxe',
    resultQuantity: 1,
    baseSuccessRate: 0.80,
    xpReward: 40,
  },
  {
    id: 'rec_iron_sickle',
    name: 'Foice de Colheita',
    profession: 'blacksmithing',
    requiredLevel: 2,
    ingredients: [
      { itemId: 'iron_bar', quantity: 2 },
      { itemId: 'plank', quantity: 1 },
    ],
    resultItemId: 'iron_sickle',
    resultQuantity: 1,
    baseSuccessRate: 0.85,
    xpReward: 35,
  },
  {
    id: 'rec_iron_sword',
    name: 'Espada Longa de Ferro',
    profession: 'blacksmithing',
    requiredLevel: 3,
    ingredients: [
      { itemId: 'iron_bar', quantity: 4 },
      { itemId: 'leather', quantity: 1 },
    ],
    resultItemId: 'iron_sword',
    resultQuantity: 1,
    baseSuccessRate: 0.75,
    xpReward: 55,
  },
  {
    id: 'rec_iron_chestplate',
    name: 'Peitoral de Ferro',
    profession: 'blacksmithing',
    requiredLevel: 4,
    ingredients: [
      { itemId: 'iron_bar', quantity: 6 },
      { itemId: 'leather', quantity: 2 },
    ],
    resultItemId: 'iron_chestplate',
    resultQuantity: 1,
    baseSuccessRate: 0.70,
    xpReward: 70,
  },

  // === ALQUIMIA ===
  {
    id: 'rec_healing_potion_minor',
    name: 'Poção de Cura Menor',
    profession: 'alchemy',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'herbs', quantity: 2 },
      { itemId: 'wild_berries', quantity: 2 },
    ],
    resultItemId: 'healing_potion_minor',
    resultQuantity: 1,
    baseSuccessRate: 0.90,
    xpReward: 18,
  },
  {
    id: 'rec_healing_potion_greater',
    name: 'Poção de Cura Maior',
    profession: 'alchemy',
    requiredLevel: 3,
    ingredients: [
      { itemId: 'healing_potion_minor', quantity: 2 },
      { itemId: 'slime_goo', quantity: 1 },
    ],
    resultItemId: 'healing_potion_greater',
    resultQuantity: 1,
    baseSuccessRate: 0.75,
    xpReward: 45,
  },
  {
    id: 'rec_mana_potion',
    name: 'Elixir de Mana Azul',
    profession: 'alchemy',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'herbs', quantity: 2 },
      { itemId: 'slime_goo', quantity: 1 },
    ],
    resultItemId: 'mana_potion',
    resultQuantity: 1,
    baseSuccessRate: 0.85,
    xpReward: 25,
  },
  {
    id: 'rec_stamina_elixir',
    name: 'Tônico Revigorante',
    profession: 'alchemy',
    requiredLevel: 2,
    ingredients: [
      { itemId: 'wild_berries', quantity: 3 },
      { itemId: 'herbs', quantity: 1 },
    ],
    resultItemId: 'stamina_elixir',
    resultQuantity: 1,
    baseSuccessRate: 0.85,
    xpReward: 22,
  },
  {
    id: 'rec_warmth_brew',
    name: 'Caldo das Chamas',
    profession: 'alchemy',
    requiredLevel: 2,
    ingredients: [
      { itemId: 'herbs', quantity: 2 },
      { itemId: 'copper_bar', quantity: 1 },
    ],
    resultItemId: 'warmth_brew',
    resultQuantity: 1,
    baseSuccessRate: 0.80,
    xpReward: 30,
  },

  // === CULINÁRIA (5 Receitas) ===
  {
    id: 'rec_flour',
    name: 'Moagem de Trigo (Farinha)',
    profession: 'cooking',
    requiredLevel: 1,
    ingredients: [{ itemId: 'wheat', quantity: 2 }],
    resultItemId: 'flour',
    resultQuantity: 2,
    baseSuccessRate: 0.95,
    xpReward: 8,
  },
  {
    id: 'rec_bread',
    name: 'Pão de Centeio Assado',
    profession: 'cooking',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'flour', quantity: 2 },
      { itemId: 'wheat', quantity: 1 },
    ],
    resultItemId: 'bread',
    resultQuantity: 2,
    baseSuccessRate: 0.90,
    xpReward: 20,
  },
  {
    id: 'rec_cooked_meat',
    name: 'Carne Grelhada na Brasa',
    profession: 'cooking',
    requiredLevel: 1,
    ingredients: [{ itemId: 'wolf_meat', quantity: 1 }],
    resultItemId: 'cooked_meat',
    resultQuantity: 1,
    baseSuccessRate: 0.90,
    xpReward: 15,
  },
  {
    id: 'rec_fish_stew',
    name: 'Ensopado de Pescador',
    profession: 'cooking',
    requiredLevel: 2,
    ingredients: [
      { itemId: 'raw_fish', quantity: 1 },
      { itemId: 'herbs', quantity: 1 },
    ],
    resultItemId: 'fish_stew',
    resultQuantity: 1,
    baseSuccessRate: 0.85,
    xpReward: 25,
  },
  {
    id: 'rec_seeds',
    name: 'Extração de Sementes de Trigo',
    profession: 'cooking',
    requiredLevel: 1,
    ingredients: [{ itemId: 'wheat', quantity: 1 }],
    resultItemId: 'wheat_seeds',
    resultQuantity: 3,
    baseSuccessRate: 0.98,
    xpReward: 5,
  },

  // === BREWING (4 Receitas) ===
  {
    id: 'rec_wheat_beer',
    name: 'Caneca de Cerveja de Trigo',
    profession: 'brewing',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'wheat', quantity: 3 },
      { itemId: 'herbs', quantity: 1 },
    ],
    resultItemId: 'wheat_beer',
    resultQuantity: 1,
    baseSuccessRate: 0.85,
    xpReward: 22,
  },
  {
    id: 'rec_berry_wine',
    name: 'Vinho Tinto de Bagas',
    profession: 'brewing',
    requiredLevel: 2,
    ingredients: [
      { itemId: 'wild_berries', quantity: 4 },
      { itemId: 'herbs', quantity: 1 },
    ],
    resultItemId: 'berry_wine',
    resultQuantity: 1,
    baseSuccessRate: 0.80,
    xpReward: 30,
  },
  {
    id: 'rec_herbal_tea',
    name: 'Chá Quente Calmante',
    profession: 'brewing',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'herbs', quantity: 3 },
    ],
    resultItemId: 'herbal_tea',
    resultQuantity: 1,
    baseSuccessRate: 0.90,
    xpReward: 15,
  },
  {
    id: 'rec_witch_brew',
    name: 'Elixir da Bruxa Oculta',
    profession: 'brewing',
    requiredLevel: 3,
    ingredients: [
      { itemId: 'herbal_tea', quantity: 1 },
      { itemId: 'slime_goo', quantity: 1 },
      { itemId: 'bone', quantity: 1 },
    ],
    resultItemId: 'witch_brew',
    resultQuantity: 1,
    baseSuccessRate: 0.70,
    xpReward: 50,
  },

  // === WITCHCRAFT (3 Receitas) ===
  {
    id: 'rec_leather',
    name: 'Tratamento de Couro',
    profession: 'witchcraft',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'wolf_pelt', quantity: 1 },
      { itemId: 'herbs', quantity: 1 },
    ],
    resultItemId: 'leather',
    resultQuantity: 2,
    baseSuccessRate: 0.90,
    xpReward: 20,
  },
  {
    id: 'rec_leather_armor',
    name: 'Gibão de Couro',
    profession: 'witchcraft',
    requiredLevel: 2,
    ingredients: [
      { itemId: 'leather', quantity: 4 },
      { itemId: 'string', quantity: 2 },
    ],
    resultItemId: 'leather_armor',
    resultQuantity: 1,
    baseSuccessRate: 0.80,
    xpReward: 40,
  },
  {
    id: 'rec_battle_axe',
    name: 'Machado de Batalha Rúnico',
    profession: 'witchcraft',
    requiredLevel: 3,
    ingredients: [
      { itemId: 'iron_bar', quantity: 3 },
      { itemId: 'bone', quantity: 2 },
      { itemId: 'plank', quantity: 1 },
    ],
    resultItemId: 'battle_axe',
    resultQuantity: 1,
    baseSuccessRate: 0.75,
    xpReward: 60,
  },

  // === CONSTRUÇÃO (5 Receitas) ===
  {
    id: 'rec_wooden_wall',
    name: 'Mural de Madeira',
    profession: 'construction',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'wood_log', quantity: 2 },
      { itemId: 'plank', quantity: 2 },
    ],
    resultItemId: 'wooden_wall_item',
    resultQuantity: 1,
    baseSuccessRate: 0.95,
    xpReward: 18,
  },
  {
    id: 'rec_wooden_floor',
    name: 'Piso de Tábuas',
    profession: 'construction',
    requiredLevel: 1,
    ingredients: [{ itemId: 'plank', quantity: 2 }],
    resultItemId: 'wooden_floor_item',
    resultQuantity: 2,
    baseSuccessRate: 0.95,
    xpReward: 12,
  },
  {
    id: 'rec_campfire',
    name: 'Fogueira de Acampamento',
    profession: 'construction',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'raw_stone', quantity: 3 },
      { itemId: 'wood_log', quantity: 2 },
    ],
    resultItemId: 'campfire_item',
    resultQuantity: 1,
    baseSuccessRate: 0.95,
    xpReward: 25,
  },
  {
    id: 'rec_farm_plot',
    name: 'Canteiro de Cultivo',
    profession: 'construction',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'raw_stone', quantity: 2 },
      { itemId: 'plank', quantity: 2 },
    ],
    resultItemId: 'farm_plot_item',
    resultQuantity: 1,
    baseSuccessRate: 0.90,
    xpReward: 20,
  },
  {
    id: 'rec_wooden_fence',
    name: 'Cerca de Madeira',
    profession: 'construction',
    requiredLevel: 1,
    ingredients: [{ itemId: 'plank', quantity: 2 }],
    resultItemId: 'wooden_fence_item',
    resultQuantity: 2,
    baseSuccessRate: 0.95,
    xpReward: 10,
  },
  {
    id: 'rec_stone_wall',
    name: 'Parede de Pedra Talhada',
    profession: 'construction',
    requiredLevel: 2,
    ingredients: [{ itemId: 'raw_stone', quantity: 4 }],
    resultItemId: 'stone_wall_item',
    resultQuantity: 1,
    baseSuccessRate: 0.90,
    xpReward: 20,
  },
  {
    id: 'rec_stone_floor',
    name: 'Piso de Paralelepípedo',
    profession: 'construction',
    requiredLevel: 1,
    ingredients: [{ itemId: 'raw_stone', quantity: 2 }],
    resultItemId: 'stone_floor_item',
    resultQuantity: 1,
    baseSuccessRate: 0.95,
    xpReward: 12,
  },
  {
    id: 'rec_wooden_door',
    name: 'Porta de Madeira Funcional',
    profession: 'construction',
    requiredLevel: 2,
    ingredients: [
      { itemId: 'plank', quantity: 3 },
      { itemId: 'iron_bar', quantity: 1 },
    ],
    resultItemId: 'wooden_door_item',
    resultQuantity: 1,
    baseSuccessRate: 0.90,
    xpReward: 25,
  },
  {
    id: 'rec_wooden_chest',
    name: 'Baú de Carvalho (40 Slots)',
    profession: 'construction',
    requiredLevel: 2,
    ingredients: [
      { itemId: 'plank', quantity: 4 },
      { itemId: 'iron_bar', quantity: 1 },
    ],
    resultItemId: 'wooden_chest_item',
    resultQuantity: 1,
    baseSuccessRate: 0.85,
    xpReward: 35,
  },
  {
    id: 'rec_wall_torch',
    name: 'Tocha Fixa de Parede',
    profession: 'construction',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'wood_log', quantity: 1 },
      { itemId: 'coal', quantity: 1 },
    ],
    resultItemId: 'wall_torch_item',
    resultQuantity: 2,
    baseSuccessRate: 0.95,
    xpReward: 10,
  },

  /* === PATCH 5.0 ETAPA A.4: AUTOMAÇÃO INDUSTRIAL DESATIVADA ===
  {
    id: 'rec_mining_rod',
    name: 'Sonda Mineradora (Mining Rod)',
    profession: 'construction',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'iron_bar', quantity: 2 },
      { itemId: 'copper_bar', quantity: 1 },
      { itemId: 'raw_stone', quantity: 2 },
    ],
    resultItemId: 'mining_rod_item',
    resultQuantity: 1,
    baseSuccessRate: 0.92,
    xpReward: 55,
  },
  {
    id: 'rec_robotic_arm',
    name: 'Braço Robótico (Robotic Arm)',
    profession: 'construction',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'iron_bar', quantity: 1 },
      { itemId: 'copper_bar', quantity: 2 },
      { itemId: 'plank', quantity: 1 },
    ],
    resultItemId: 'robotic_arm_item',
    resultQuantity: 1,
    baseSuccessRate: 0.92,
    xpReward: 50,
  },
  {
    id: 'rec_power_plant',
    name: 'Usina de Energia (Power Plant)',
    profession: 'construction',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'copper_bar', quantity: 2 },
      { itemId: 'iron_bar', quantity: 2 },
      { itemId: 'coal', quantity: 2 },
    ],
    resultItemId: 'power_plant_item',
    resultQuantity: 1,
    baseSuccessRate: 0.90,
    xpReward: 70,
  },
  */
  {
    id: 'rec_grappling_hook',
    name: 'Grappling Hook (Gancho Abissal)',
    profession: 'blacksmithing',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'iron_bar', quantity: 2 },
      { itemId: 'string', quantity: 3 },
    ],
    resultItemId: 'grappling_hook',
    resultQuantity: 1,
    baseSuccessRate: 0.95,
    xpReward: 40,
  },
  {
    id: 'rec_dungeon_bridge_kit',
    name: 'Ponte Suspensa de Âncora',
    profession: 'construction',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'plank', quantity: 4 },
      { itemId: 'plant_fiber', quantity: 4 },
    ],
    resultItemId: 'dungeon_bridge_kit',
    resultQuantity: 2,
    baseSuccessRate: 0.95,
    xpReward: 24,
  },
  {
    id: 'rec_dungeon_stairs_kit',
    name: 'Escada de Descida do Poço',
    profession: 'construction',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'plank', quantity: 4 },
      { itemId: 'raw_stone', quantity: 4 },
    ],
    resultItemId: 'dungeon_stairs_kit',
    resultQuantity: 1,
    baseSuccessRate: 0.95,
    xpReward: 30,
  },
  {
    id: 'rec_dungeon_base_kit',
    name: 'Base de Produção Abissal',
    profession: 'construction',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'plank', quantity: 4 },
      { itemId: 'raw_stone', quantity: 4 },
      { itemId: 'iron_bar', quantity: 1 },
    ],
    resultItemId: 'dungeon_base_kit',
    resultQuantity: 1,
    baseSuccessRate: 0.95,
    xpReward: 40,
  },
  {
    id: 'rec_dungeon_rope_kit',
    name: 'Corda de Escalada Abissal',
    profession: 'construction',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'string', quantity: 2 },
      { itemId: 'plant_fiber', quantity: 2 },
    ],
    resultItemId: 'dungeon_rope_kit',
    resultQuantity: 3,
    baseSuccessRate: 0.96,
    xpReward: 16,
  },

  // === PATCH 5.4 ETAPA 7.3: 10 NOVAS RECEITAS DE PROGRESSÃO E UTILIDADE ===
  {
    id: 'rec_copper_axe',
    name: 'Machado de Cobre',
    profession: 'blacksmithing',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'copper_bar', quantity: 2 },
      { itemId: 'plank', quantity: 1 },
    ],
    resultItemId: 'copper_axe',
    resultQuantity: 1,
    baseSuccessRate: 0.92,
    xpReward: 26,
  },
  {
    id: 'rec_copper_pickaxe',
    name: 'Picareta de Cobre',
    profession: 'blacksmithing',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'copper_bar', quantity: 2 },
      { itemId: 'plank', quantity: 1 },
    ],
    resultItemId: 'copper_pickaxe',
    resultQuantity: 1,
    baseSuccessRate: 0.92,
    xpReward: 26,
  },
  {
    id: 'rec_iron_helmet',
    name: 'Elmo de Ferro',
    profession: 'blacksmithing',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'iron_bar', quantity: 4 },
      { itemId: 'leather', quantity: 1 },
    ],
    resultItemId: 'iron_helmet',
    resultQuantity: 1,
    baseSuccessRate: 0.85,
    xpReward: 48,
  },
  {
    id: 'rec_leather_helmet',
    name: 'Capacete de Couro',
    profession: 'witchcraft',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'leather', quantity: 2 },
      { itemId: 'string', quantity: 1 },
    ],
    resultItemId: 'leather_helmet',
    resultQuantity: 1,
    baseSuccessRate: 0.90,
    xpReward: 28,
  },
  {
    id: 'rec_stone_brick',
    name: 'Tijolo de Pedra',
    profession: 'construction',
    requiredLevel: 1,
    ingredients: [{ itemId: 'raw_stone', quantity: 3 }],
    resultItemId: 'stone_brick',
    resultQuantity: 2,
    baseSuccessRate: 0.96,
    xpReward: 14,
  },
  {
    id: 'rec_wall_torch_decor',
    name: 'Tocha de Suporte',
    profession: 'construction',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'plank', quantity: 1 },
      { itemId: 'coal', quantity: 1 },
    ],
    resultItemId: 'wall_torch',
    resultQuantity: 2,
    baseSuccessRate: 0.95,
    xpReward: 14,
  },
  {
    id: 'rec_flower_pot',
    name: 'Vaso com Flores',
    profession: 'carpentry',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'raw_stone', quantity: 2 },
      { itemId: 'herbs', quantity: 2 },
    ],
    resultItemId: 'flower_pot',
    resultQuantity: 1,
    baseSuccessRate: 0.95,
    xpReward: 16,
  },
  {
    id: 'rec_banner_red',
    name: 'Estandarte Escarlate',
    profession: 'carpentry',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'plank', quantity: 2 },
      { itemId: 'spider_silk', quantity: 2 },
      { itemId: 'wild_berries', quantity: 2 },
    ],
    resultItemId: 'banner_red',
    resultQuantity: 1,
    baseSuccessRate: 0.90,
    xpReward: 24,
  },
  {
    id: 'rec_house_bed',
    name: 'Cama de Carvalho Macio',
    profession: 'carpentry',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'plank', quantity: 6 },
      { itemId: 'wolf_pelt', quantity: 3 },
      { itemId: 'string', quantity: 2 },
    ],
    resultItemId: 'house_bed_item',
    resultQuantity: 1,
    baseSuccessRate: 0.90,
    xpReward: 42,
  },
  {
    id: 'rec_healing_potion_regen',
    name: 'Poção de Cura Maior (Erva-Estrela)',
    profession: 'alchemy',
    requiredLevel: 1,
    ingredients: [
      { itemId: 'regen_leaf', quantity: 2 },
      { itemId: 'herbs', quantity: 2 },
    ],
    resultItemId: 'healing_potion_greater',
    resultQuantity: 1,
    baseSuccessRate: 0.88,
    xpReward: 38,
  },
];

// Helper: Retorna nomes das receitas em que um determinado item é ingrediente
export function getItemRecipeUsage(itemId: string, customRecipes?: CraftingRecipe[]): string[] {
  const pool = customRecipes && customRecipes.length > 0 ? customRecipes : RECIPES;
  const usedIn: string[] = [];
  for (const r of pool) {
    if (r.ingredients.some((ing) => ing.itemId === itemId)) {
      usedIn.push(r.name);
    }
  }
  return usedIn;
}

