/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * harvesting.ts - Coleta de recursos naturais, mineração, água no poço e flora interativa (Patch 1.5).
 */

import { TileType } from './data/worldConfig';
import { ITEMS, InventoryItem } from './data/itemData';
import { GameRegistry } from './data/customRegistry';
import type { Player } from './player';
import type { WorldManager } from './world';
import type { EcosystemManager } from './ecosystemManager';
import type { SkillTreeBonuses } from './skillTree8x8';

export interface ResourceInteractionPrompt {
  tileX: number;
  tileY: number;
  label: string;
  actionText: string;
  canInteract: boolean;
}

export interface HarvestResult {
  success: boolean;
  message: string;
  itemsGained: Array<{ itemId: string; quantity: number }>;
  xpGained: number;
}

export class HarvestingManager {
  public depletedNodes: Set<string> = new Set();
  public depletedWellOxygenKeys: Set<string> = new Set();
  private nodeRespawnAt: Map<string, number> = new Map();

  public resetWellOxygenMushrooms(wellId?: string): number {
    let cleared = 0;
    const prefix = wellId ? `well:${wellId}:` : 'well:';
    for (const key of Array.from(this.depletedWellOxygenKeys)) {
      if (key.startsWith(prefix)) {
        this.depletedWellOxygenKeys.delete(key);
        this.depletedNodes.delete(key);
        this.nodeRespawnAt.delete(key);
        cleared++;
      }
    }
    return cleared;
  }

  public getFrontTileCoords(player: Player): { x: number; y: number } {
    const dx = player.facing === 'left' ? -1 : player.facing === 'right' ? 1 : 0;
    const dy = player.facing === 'up' ? -1 : player.facing === 'down' ? 1 : 0;
    return { x: player.tileX + dx, y: player.tileY + dy };
  }

  private getTargetTile(player: Player, world: WorldManager): { tx: number; ty: number; tile: TileType } {
    const front = this.getFrontTileCoords(player);
    const z = player.z ?? 0;
    const frontTile = world.getTile(front.x, front.y, z);

    // Prioriza o tile à frente se for coletável/interagível; senão checa o próprio tile sob o pé (ex: erva, cogumelo, flor)
    if (this.isInteractableTile(frontTile)) {
      return { tx: front.x, ty: front.y, tile: frontTile };
    }
    const underTile = world.getTile(player.tileX, player.tileY, z);
    if (this.isInteractableTile(underTile)) {
      return { tx: player.tileX, ty: player.tileY, tile: underTile };
    }
    return { tx: front.x, ty: front.y, tile: frontTile };
  }

  private isInteractableTile(tile: TileType): boolean {
    return (
      tile === TileType.TREE_OAK ||
      tile === TileType.TREE_PINE ||
      tile === TileType.FRUIT_TREE ||
      tile === TileType.BUSH ||
      tile === TileType.ORE_STONE ||
      tile === TileType.ORE_COPPER ||
      tile === TileType.ORE_IRON ||
      tile === TileType.ORE_GOLD ||
      tile === TileType.CAVE_CRYSTAL ||
      tile === TileType.ICE_CRYSTAL ||
      tile === TileType.CACTUS ||
      tile === TileType.WILD_MUSHROOM ||
      tile === TileType.MEDICINAL_HERB ||
      tile === TileType.TOXIC_HERB ||
      tile === TileType.THORN_SNAPPER ||
      tile === TileType.MOONFLOWER ||
      tile === TileType.FLOWER_RED ||
      tile === TileType.FLOWER_BLUE ||
      tile === TileType.FERN ||
      tile === TileType.TALL_GRASS ||
      tile === TileType.OXYGEN_MUSHROOM ||
      tile === TileType.LOOTBOX
    );
  }

  public checkInteractionPrompt(
    player: Player,
    world: WorldManager,
    equipped: InventoryItem | null,
    ecosystem?: EcosystemManager,
    isNight: boolean = false
  ): ResourceInteractionPrompt | null {
    if ((player.buildingFloor ?? 0) > 0) return null;

    const { tx, ty, tile } = this.getTargetTile(player, world);
    const inWell = world.activeDungeonFloor > 0;
    const key = inWell ? `well:${world.activeWellId}:${world.activeDungeonFloor}:${tx},${ty}` : `${tx},${ty}`;
    if ((inWell || (player.z ?? 0) === 0) && this.depletedNodes.has(key)) return null;

    const eqDef = equipped ? GameRegistry.items[equipped.itemId] || ITEMS[equipped.itemId] : null;
    const toolType = eqDef?.toolType;

    switch (tile) {
      case TileType.TREE_OAK:
      case TileType.TREE_PINE:
        return {
          tileX: tx,
          tileY: ty,
          label: tile === TileType.TREE_OAK ? 'Carvalho' : 'Pinheiro',
          actionText: toolType === 'axe' ? '[E] Derrubar Árvore (Machado)' : '[E] Coletar Galhos (Machado recomendado)',
          canInteract: true,
        };
      case TileType.FRUIT_TREE: {
        const empty = ecosystem?.isFruitTreeDepleted(tx, ty);
        return {
          tileX: tx,
          tileY: ty,
          label: 'Árvore Frutífera',
          actionText: empty ? 'Frutos em regeneração...' : '[E] Colher Frutas Silvestres',
          canInteract: !empty,
        };
      }
      case TileType.ORE_STONE:
      case TileType.ORE_COPPER:
      case TileType.ORE_IRON:
      case TileType.ORE_GOLD:
      case TileType.CAVE_CRYSTAL:
      case TileType.ICE_CRYSTAL:
        return {
          tileX: tx,
          tileY: ty,
          label: 'Jazida Mineral',
          actionText: toolType === 'pickaxe' ? '[E] Minerar com Picareta' : 'Requer Picareta equipada para extração ideal',
          canInteract: true,
        };
      case TileType.BUSH:
        return { tileX: tx, tileY: ty, label: 'Arbusto com Bagas', actionText: '[E] Colher Frutas e Fibras', canInteract: true };
      case TileType.MEDICINAL_HERB:
        return { tileX: tx, tileY: ty, label: 'Erva-Estrela Regenerativa', actionText: '[E] Colher Erva Medicinal', canInteract: true };
      case TileType.TOXIC_HERB:
        return { tileX: tx, tileY: ty, label: 'Erva Peçonhenta', actionText: '[E] Colher Reagente Tóxico', canInteract: true };
      case TileType.MOONFLOWER:
        return {
          tileX: tx,
          tileY: ty,
          label: 'Flor Lunar',
          actionText: isNight ? '[E] Extrair Néctar Lunar Brilhante' : 'Desabrocha plenamente apenas à noite',
          canInteract: isNight,
        };
      case TileType.THORN_SNAPPER:
        return { tileX: tx, tileY: ty, label: 'Espinheiro Reativo', actionText: '[E] Podar Espinheiro', canInteract: true };
      case TileType.WILD_MUSHROOM:
        return { tileX: tx, tileY: ty, label: 'Cogumelos Silvestres', actionText: '[E] Colher Cogumelos', canInteract: true };
      case TileType.CACTUS:
        return { tileX: tx, tileY: ty, label: 'Cacto Árido', actionText: '[E] Coletar Polpa de Cacto', canInteract: true };
      case TileType.FLOWER_RED:
      case TileType.FLOWER_BLUE:
        return { tileX: tx, tileY: ty, label: 'Flor Silvestre', actionText: '[E] Colher Erva Medicinal', canInteract: true };
      case TileType.FERN:
      case TileType.TALL_GRASS:
        return { tileX: tx, tileY: ty, label: tile === TileType.FERN ? 'Samambaia Abissal' : 'Erva Alta', actionText: '[E] Colher Broto Comestível e Fibras', canInteract: true };
      case TileType.OXYGEN_MUSHROOM:
        return {
          tileX: tx,
          tileY: ty,
          label: 'Cogumelo de O2',
          actionText: '[E] Absorver Esporos de Oxigênio (+35 O2)',
          canInteract: true,
        };
      case TileType.LOOTBOX:
        return {
          tileX: tx,
          tileY: ty,
          label: 'Caixa de Suprimentos (Lootbox)',
          actionText: '[E] ou Clique para Abrir agora (Equipamento ou Recursos)',
          canInteract: true,
        };
      default:
        return null;
    }
  }

  public harvest(
    player: Player,
    world: WorldManager,
    equipped: InventoryItem | null,
    nowSec: number,
    ecosystem?: EcosystemManager,
    isNight: boolean = false,
    skillBonuses?: SkillTreeBonuses
  ): HarvestResult {
    const rawResult = this.performHarvest(player, world, equipped, nowSec, ecosystem, isNight);
    if (!rawResult.success || rawResult.itemsGained.length === 0 || !skillBonuses) {
      return rawResult;
    }

    const herbLikeIds = new Set(['wild_berries', 'wild_apple', 'herbs', 'regen_leaf', 'toxic_herb_item', 'moon_nectar', 'plant_fiber']);
    const itemsGained = rawResult.itemsGained.map((it) => {
      let qty = it.quantity;
      if (skillBonuses.gatherExtraChance > 0 && Math.random() < skillBonuses.gatherExtraChance) {
        qty += 1;
      }
      if (herbLikeIds.has(it.itemId) && skillBonuses.doubleHerbChance > 0 && Math.random() < skillBonuses.doubleHerbChance) {
        qty *= 2;
      }
      return { itemId: it.itemId, quantity: qty };
    });
    return { ...rawResult, itemsGained };
  }

  private performHarvest(
    player: Player,
    world: WorldManager,
    equipped: InventoryItem | null,
    nowSec: number,
    ecosystem?: EcosystemManager,
    isNight: boolean = false
  ): HarvestResult {
    if ((player.buildingFloor ?? 0) > 0) {
      return { success: false, message: '', itemsGained: [], xpGained: 0 };
    }

    const { tx, ty, tile } = this.getTargetTile(player, world);
    const inWell = world.activeDungeonFloor > 0 && !!world.activeWellId;
    const key = inWell ? `well:${world.activeWellId}:${world.activeDungeonFloor}:${tx},${ty}` : `${tx},${ty}`;
    if ((inWell || (player.z ?? 0) === 0) && this.depletedNodes.has(key)) {
      return { success: false, message: 'Este recurso já foi esgotado recentemente.', itemsGained: [], xpGained: 0 };
    }

    const eqDef = equipped ? GameRegistry.items[equipped.itemId] || ITEMS[equipped.itemId] : null;
    const toolType = eqDef?.toolType;
    const toolPower = eqDef?.toolPower ?? 1;

    const markDepleted = (respawnSec: number) => {
      if (inWell || (player.z ?? 0) === 0) {
        this.depletedNodes.add(key);
        this.nodeRespawnAt.set(key, nowSec + respawnSec);
      } else {
        world.setTile(tx, ty, TileType.CAVE_FLOOR, true, player.z);
      }
    };

    if (tile === TileType.FRUIT_TREE) {
      if (ecosystem?.isFruitTreeDepleted(tx, ty)) {
        return { success: false, message: 'Esta árvore frutífera ainda está regenerando seus frutos.', itemsGained: [], xpGained: 0 };
      }
      ecosystem?.markFruitTreeHarvested(tx, ty, nowSec);
      return {
        success: true,
        message: '🍎 Você colheu frutas frescas sem danificar a árvore!',
        itemsGained: [
          { itemId: 'wild_apple', quantity: 1 + (Math.random() < 0.5 ? 1 : 0) },
          { itemId: 'wild_berries', quantity: 2 },
        ],
        xpGained: 12,
      };
    }

    if (tile === TileType.TREE_OAK || tile === TileType.TREE_PINE) {
      const qty = toolType === 'axe' ? 2 + Math.floor(toolPower / 2) : 1;
      markDepleted(75);
      return {
        success: true,
        message: `Você derrubou a árvore e obteve ${qty}x Toras de Madeira e Fibras.`,
        itemsGained: [
          { itemId: 'wood_log', quantity: qty },
          { itemId: 'plant_fiber', quantity: 1 },
        ],
        xpGained: 15,
      };
    }

    if (
      tile === TileType.ORE_STONE ||
      tile === TileType.ORE_COPPER ||
      tile === TileType.ORE_IRON ||
      tile === TileType.ORE_GOLD ||
      tile === TileType.CAVE_CRYSTAL ||
      tile === TileType.ICE_CRYSTAL
    ) {
      const bonus = toolType === 'pickaxe' ? Math.max(1, Math.floor(toolPower / 2)) : 0;
      if (toolType !== 'pickaxe' && tile !== TileType.ORE_STONE) {
        return {
          success: false,
          message: 'Você precisa equipar uma Picareta para extrair este minério!',
          itemsGained: [],
          xpGained: 0,
        };
      }
      markDepleted(90);
      if (tile === TileType.ORE_STONE) {
        const items = [{ itemId: 'raw_stone', quantity: 2 + bonus }];
        if (Math.random() < 0.55) items.push({ itemId: 'coal', quantity: 1 });
        if (inWell && Math.random() < 0.3) items.push({ itemId: 'dungeon_stairs_kit', quantity: 1 });
        return {
          success: true,
          message: `Você quebrou a rocha e extraiu ${2 + bonus}x Pedras Brutas.`,
          itemsGained: items,
          xpGained: 14,
        };
      }
      if (tile === TileType.ORE_COPPER) {
        return {
          success: true,
          message: `Você minerou ${1 + bonus}x Minério de Cobre!`,
          itemsGained: [
            { itemId: 'copper_ore', quantity: 1 + bonus },
            { itemId: 'raw_stone', quantity: 1 },
          ],
          xpGained: 22,
        };
      }
      if (tile === TileType.ORE_IRON) {
        return {
          success: true,
          message: `Você minerou ${1 + bonus}x Minério de Ferro e Carvão!`,
          itemsGained: [
            { itemId: 'iron_ore', quantity: 1 + bonus },
            { itemId: 'coal', quantity: 1 },
            { itemId: 'raw_stone', quantity: 1 },
          ],
          xpGained: 28,
        };
      }
      if (tile === TileType.ORE_GOLD) {
        return {
          success: true,
          message: `✨ Você minerou ${1 + bonus}x Minério de Ouro Puro!`,
          itemsGained: [
            { itemId: 'gold_ore', quantity: 1 + bonus },
            ...(inWell ? [{ itemId: 'raw_stone', quantity: 1 }] : []),
          ],
          xpGained: 45,
        };
      }
      if (tile === TileType.ICE_CRYSTAL) {
        return {
          success: true,
          message: `❄️ Você extraiu ${1 + bonus}x Cristal Glacial!`,
          itemsGained: [
            { itemId: 'ice_crystal_item', quantity: 1 + bonus },
            ...(inWell ? [{ itemId: 'raw_stone', quantity: 1 }] : []),
          ],
          xpGained: 32,
        };
      }
      return {
        success: true,
        message: `💎 Você coletou Cristal Bioluminescente e Safira!`,
        itemsGained: [
          { itemId: 'sapphire_gem', quantity: 1 },
          { itemId: 'raw_stone', quantity: 1 },
        ],
        xpGained: 38,
      };
    }

    if (tile === TileType.BUSH) {
      markDepleted(50);
      return {
        success: true,
        message: 'Você colheu Frutas Silvestres, Ervas Silvestres, Fibras Vegetais e Sementes.',
        itemsGained: [
          { itemId: 'wild_berries', quantity: 2 },
          { itemId: 'herbs', quantity: 1 },
          { itemId: 'plant_fiber', quantity: 2 },
          { itemId: 'wheat_seeds', quantity: Math.random() < 0.55 ? 1 : 0 },
        ].filter((i) => i.quantity > 0),
        xpGained: 10,
      };
    }

    if (tile === TileType.MEDICINAL_HERB || tile === TileType.FLOWER_RED || tile === TileType.FLOWER_BLUE) {
      markDepleted(60);
      const isRegen = tile === TileType.MEDICINAL_HERB;
      return {
        success: true,
        message: isRegen
          ? '🌿 Você colheu Ervas Silvestres e Folha Regenerativa!'
          : '🌸 Você colheu Ervas Silvestres!',
        itemsGained: isRegen
          ? [
              { itemId: 'herbs', quantity: 2 },
              { itemId: 'regen_leaf', quantity: 1 },
            ]
          : [{ itemId: 'herbs', quantity: 2 }],
        xpGained: 12,
      };
    }

    if (tile === TileType.TOXIC_HERB) {
      markDepleted(65);
      return {
        success: true,
        message: '☠️ Você colheu Erva Peçonhenta com cuidado.',
        itemsGained: [{ itemId: 'toxic_herb_item', quantity: 2 }],
        xpGained: 14,
      };
    }

    if (tile === TileType.MOONFLOWER) {
      if (!isNight) {
        return {
          success: false,
          message: '🌙 A Flor Lunar está fechada sob a luz do dia. Retorne durante a Noite ou Madrugada!',
          itemsGained: [],
          xpGained: 0,
        };
      }
      markDepleted(80);
      return {
        success: true,
        message: '🌙✨ Você extraiu Néctar Lunar brilhante!',
        itemsGained: [{ itemId: 'moon_nectar', quantity: 2 }],
        xpGained: 26,
      };
    }

    if (tile === TileType.THORN_SNAPPER) {
      markDepleted(70);
      return {
        success: true,
        message: '🥀 Você podou o Espinheiro e coletou fibras resistentes.',
        itemsGained: [
          { itemId: 'plant_fiber', quantity: 3 },
          { itemId: 'toxic_herb_item', quantity: 1 },
        ],
        xpGained: 16,
      };
    }

    if (tile === TileType.WILD_MUSHROOM) {
      markDepleted(55);
      return {
        success: true,
        message: '🍄 Você colheu Cogumelos Silvestres comestíveis.',
        itemsGained: [{ itemId: 'wild_berries', quantity: 1 }, { itemId: 'herbs', quantity: 1 }],
        xpGained: 10,
      };
    }

    if (tile === TileType.CACTUS) {
      markDepleted(70);
      player.survival.eat(0, 15);
      return {
        success: true,
        message: '🌵 Você extraiu polpa refrescante e fibras do cacto (+15 Estamina).',
        itemsGained: [
          { itemId: 'plant_fiber', quantity: 2 },
          { itemId: 'wild_berries', quantity: 1 },
        ],
        xpGained: 12,
      };
    }

    if (tile === TileType.FERN || tile === TileType.TALL_GRASS) {
      markDepleted(55);
      return {
        success: true,
        message: '🌿 Você colheu brotos comestíveis, ervas silvestres e fibras vegetais.',
        itemsGained: [
          { itemId: 'wild_berries', quantity: 1 },
          { itemId: 'herbs', quantity: 1 },
          { itemId: 'plant_fiber', quantity: 2 },
        ],
        xpGained: 10,
      };
    }

    if (tile === TileType.OXYGEN_MUSHROOM) {
      // Etapa B.2: Cogumelos de O2 regeneram APENAS quando o jogador sai do poço ou morre
      if (inWell) {
        this.depletedNodes.add(key);
        this.depletedWellOxygenKeys.add(key);
        this.nodeRespawnAt.delete(key);
      } else {
        markDepleted(45);
      }
      player.survival.restoreOxygen(35);
      return {
        success: true,
        message: '🫧 Você absorveu os esporos do Cogumelo de O2 (+35 Oxigênio)! (Regenera ao sair do Poço ou morrer)',
        itemsGained: [],
        xpGained: 12,
      };
    }

    return { success: false, message: 'Nada coletável nesta direção.', itemsGained: [], xpGained: 0 };
  }

  public update(nowSec: number) {
    for (const [key, until] of this.nodeRespawnAt.entries()) {
      if (nowSec >= until && until - nowSec < 500) {
        this.depletedNodes.delete(key);
        this.nodeRespawnAt.delete(key);
      } else if (until - nowSec > 500) {
        // Wrap-around do ciclo dia/noite
        this.depletedNodes.delete(key);
        this.nodeRespawnAt.delete(key);
      }
    }
  }
}
