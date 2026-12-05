/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * crafting.ts - Motor de crafting integrado dinamicamente ao GameRegistry.
 */

import { Player } from './player';
import { CraftingRecipe, ProfessionType } from './data/recipeData';
import { ITEMS } from './data/itemData';
import { GameRegistry } from './data/customRegistry';
import { SoundManager } from './audio';

export interface IngredientStatus {
  itemId: string;
  name: string;
  required: number;
  has: number;
  ok: boolean;
}

export interface CanCraftResult {
  canCraft: boolean;
  missing: string[];
  ingredientsStatus: IngredientStatus[];
  requiredLevel: number;
  currentLevel: number;
  hasRequiredLevel: boolean;
  finalSuccessChance: number;
}

export interface CraftResult {
  success: boolean;
  message: string;
  resultItemId?: string;
  resultQuantity?: number;
  xpGained?: number;
  professionLeveledUp?: boolean;
}

export class CraftingManager {
  // Lista receitas dinâmicas cadastradas no GameRegistry
  public getRecipesByProfession(prof: ProfessionType): CraftingRecipe[] {
    return GameRegistry.recipes.filter((r) => r.profession === prof);
  }

  // Verifica detalhadamente se o jogador pode fabricar a receita
  public canCraft(player: Player, recipe: CraftingRecipe): CanCraftResult {
    const missing: string[] = [];
    const profSkill = player.progression.professions[recipe.profession];
    const currentLevel = profSkill ? profSkill.level : 1;
    // Patch 5.4 Etapa 7.1: Crafting livre sem trava de nível (nível concede bônus de chance de sucesso)
    const hasRequiredLevel = true;

    const ingredientsStatus: IngredientStatus[] = [];

    for (const ing of recipe.ingredients) {
      // Contar quantidade total do item no inventário
      let totalQty = 0;
      for (const item of player.inventory) {
        if (item && item.itemId === ing.itemId) {
          totalQty += item.quantity;
        }
      }

      const itemDef = GameRegistry.items[ing.itemId] || ITEMS[ing.itemId];
      const name = itemDef ? itemDef.name : ing.itemId;
      const ok = totalQty >= ing.quantity;

      if (!ok) {
        missing.push(`${ing.quantity - totalQty}x ${name}`);
      }

      ingredientsStatus.push({
        itemId: ing.itemId,
        name,
        required: ing.quantity,
        has: totalQty,
        ok,
      });
    }

    const profLevelBonus = Math.max(0, (currentLevel - 1) * 0.04);
    const statBonus = player.progression.getCraftingSuccessBonus();
    const finalSuccessChance = Math.min(0.99, Math.max(0.2, recipe.baseSuccessRate + profLevelBonus + statBonus));

    return {
      canCraft: missing.length === 0,
      missing,
      ingredientsStatus,
      requiredLevel: recipe.requiredLevel,
      currentLevel,
      hasRequiredLevel,
      finalSuccessChance,
    };
  }

  public craft(player: Player, recipe: CraftingRecipe): CraftResult {
    const check = this.canCraft(player, recipe);
    if (!check.canCraft) {
      return {
        success: false,
        message: `Não foi possível criar ${recipe.name}: ${check.missing.join(', ')}.`,
      };
    }

    const roll = Math.random();
    const isSuccess = roll <= check.finalSuccessChance;

    if (isSuccess) {
      for (const ing of recipe.ingredients) {
        player.removeItem(ing.itemId, ing.quantity);
      }

      player.addItem(recipe.resultItemId, recipe.resultQuantity);
      player.survival.addXp(recipe.xpReward);
      const profLeveled = player.progression.addProfessionXp(recipe.profession, recipe.xpReward);

      const resultDef = GameRegistry.items[recipe.resultItemId] || ITEMS[recipe.resultItemId];
      const resultName = resultDef ? resultDef.name : recipe.name;

      SoundManager.playCraft();

      return {
        success: true,
        message: `Sucesso! Você fabricou ${recipe.resultQuantity}x ${resultName} (+${recipe.xpReward} XP).`,
        resultItemId: recipe.resultItemId,
        resultQuantity: recipe.resultQuantity,
        xpGained: recipe.xpReward,
        professionLeveledUp: profLeveled,
      };
    } else {
      for (const ing of recipe.ingredients) {
        const lost = Math.ceil(ing.quantity * 0.5);
        player.removeItem(ing.itemId, lost);
      }

      return {
        success: false,
        message: `Falha na confecção de ${recipe.name}! Metade dos materiais foi perdida no processo.`,
      };
    }
  }
}
