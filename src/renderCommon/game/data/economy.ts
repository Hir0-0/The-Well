/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * economy.ts - Sistema monetário trimonéfico (Cobre, Prata, Ouro) e cálculo de preços dinâmicos.
 */

export interface WalletState {
  copper: number; // 0 a 99
  silver: number; // 0 a 99
  gold: number;   // 0 a 999999
}

export const COMMODITY_BASE_PRICES: Record<string, number> = {
  // Recursos brutos
  wood: 3,
  stone: 2,
  clay: 3,
  fiber: 2,

  // Minérios e metais
  copper_ore: 5,
  iron_ore: 8,
  gold_ore: 40,
  iron_bar: 22,
  gold_bar: 110,

  // Agricultura e alimentos
  wheat: 4,
  wheat_seeds: 2,
  baked_bread: 12,
  wild_berries: 2,
  cooked_meat: 16,
  raw_meat: 6,

  // Ferramentas e itens de exploração
  wooden_sword: 15,
  stone_axe: 25,
  stone_pickaxe: 25,
  iron_sword: 120,
  iron_axe: 140,
  iron_pickaxe: 140,
  torch: 8,
  campfire_item: 18,

  // Armaduras
  iron_helmet: 180,
  iron_chestplate: 250,
  iron_shield: 210,
  leather_armor: 75,

  // === PATCH 3.0 ETAPA E: ITENS DA DUNGEON, GEMAS, KITS E TROFÉUS DE BOSS ===
  coal: 12,
  ruby_gem: 150,
  sapphire_gem: 220,
  abyssal_aether_crystal: 480,
  toxic_herb_item: 18,
  regen_leaf: 14,
  thorn_resin: 16,
  moon_nectar: 28,
  grappling_hook: 180,
  dungeon_bridge_kit: 40,
  dungeon_stairs_kit: 55,
  dungeon_base_kit: 65,
  /* PATCH 5.0 A.4: Automação desativada
  mining_rod_item: 95,
  robotic_arm_item: 85,
  power_plant_item: 140,
  */
  skill_manual_power_strike: 120,
  skill_manual_shield_wall: 120,
  skill_manual_quick_snipe: 130,
  skill_manual_first_aid: 100,
  skill_manual_second_wind: 140,
  skill_manual_arcane_spark: 160,
  skill_manual_fireball: 220,
  skill_manual_ice_shard: 200,
  skill_manual_poison_dart: 180,
  skill_manual_lightning: 300,
  crown_of_ancients: 1500,
  frostbite_greataxe: 1600,
  sunfire_blade: 1550,
  venom_fang_shield: 1500,
  dragonscale_armor: 2500,
  dragon_heart: 1200,
};

export const DUNGEON_COMMODITIES = new Set<string>([
  'abyssal_aether_crystal',
  'ruby_gem',
  'sapphire_gem',
  'gold_ore',
  'gold_bar',
  'coal',
  'toxic_herb_item',
  'moon_nectar',
  'crown_of_ancients',
  'frostbite_greataxe',
  'sunfire_blade',
  'venom_fang_shield',
  'dragonscale_armor',
  'dragon_heart',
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
]);

export function isDungeonCommodity(itemId: string): boolean {
  return DUNGEON_COMMODITIES.has(itemId);
}

/**
 * Converte carteira para valor escalar em cobres
 */
export function walletToCopper(wallet: WalletState): number {
  return (wallet.gold || 0) * 10000 + (wallet.silver || 0) * 100 + (wallet.copper || 0);
}

/**
 * Converte valor total em cobres para carteira com conversão automática 1:100
 */
export function copperToWallet(totalCopper: number): WalletState {
  const safeCopper = Math.max(0, Math.floor(totalCopper));
  const gold = Math.floor(safeCopper / 10000);
  const remainingAfterGold = safeCopper % 10000;
  const silver = Math.floor(remainingAfterGold / 100);
  const copper = remainingAfterGold % 100;

  return { gold, silver, copper };
}

/**
 * Formata valor em string legível com ícones monetários
 */
export function formatCurrency(value: number | WalletState): string {
  const w = typeof value === 'number' ? copperToWallet(value) : value;
  const parts: string[] = [];
  if (w.gold > 0) parts.push(`${w.gold}🟡`);
  if (w.silver > 0) parts.push(`${w.silver}⚪`);
  parts.push(`${w.copper}🟤`);
  return parts.join(' ');
}

/**
 * Calcula preço final considerando multiplicador da facção, oferta/procura, reputação (-100 a +100)
 * e bônus de demanda na superfície (+35%) para itens exóticos da dungeon (Patch 3.0 Etapa E.5).
 */
export function calculateItemPrice(
  itemId: string,
  factionMultiplier: number = 1.0,
  localSupplyDemand: number = 1.0,
  reputation: number = 0,
  isPlayerSelling: boolean = false,
  fallbackBasePrice?: number,
  isSurfaceMerchant: boolean = true
): number {
  const base = COMMODITY_BASE_PRICES[itemId] ?? fallbackBasePrice ?? 5;

  // Reputação: +100 rep = -15% preço compra / +15% preço venda
  //            -100 rep = +25% preço compra / -25% preço venda
  const clampedRep = Math.max(-100, Math.min(100, reputation));
  let repMultiplier = 1.0;
  if (!isPlayerSelling) {
    // Comprando do NPC
    repMultiplier = clampedRep >= 0
      ? 1.0 - (clampedRep / 100) * 0.15
      : 1.0 + (Math.abs(clampedRep) / 100) * 0.25;
  } else {
    // Vendendo para o NPC
    repMultiplier = clampedRep >= 0
      ? 1.0 + (clampedRep / 100) * 0.15
      : 1.0 - (Math.abs(clampedRep) / 100) * 0.25;
  }

  // Margem comercial: venda do jogador paga 50% da cotação
  const typeMargin = isPlayerSelling ? 0.50 : 1.00;
  // Bônus de exportação para superfície: mercadores do Overworld pagam +35% por relíquias/minérios de O Poço
  const surfaceDungeonBonus = isPlayerSelling && isSurfaceMerchant && isDungeonCommodity(itemId) ? 1.35 : 1.00;

  const rawPrice = base * factionMultiplier * localSupplyDemand * repMultiplier * typeMargin * surfaceDungeonBonus;
  return Math.max(1, Math.round(rawPrice));
}
