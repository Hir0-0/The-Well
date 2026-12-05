/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * building.ts - Sistema de construção reformulado (Patch 1.3 Etapa B).
 * Fogueiras e tochas emitem luz dinâmica e calor.
 * Portas de madeira abrem e fecham (mudando colisão).
 * Baús de madeira possuem 40 slots persistentes para estocagem.
 * Paredes e pisos de madeira e pedra com eliminação total de overlap.
 */

import { WorldManager } from './world';
import { TileType } from './data/worldConfig';
import { InventoryItem } from './data/itemData';
import type { Player } from './player';
import type { SkillTreeBonuses } from './skillTree8x8';

export type StructureType =
  | 'campfire'
  | 'farm_plot'
  | 'wall'
  | 'floor'
  | 'fence'
  | 'wall_stone'
  | 'floor_stone'
  | 'door_wood'
  | 'chest_wood'
  | 'torch';
  /* PATCH 5.0 ETAPA A.4: Automação desativada temporariamente
  | 'mining_rod'
  | 'robotic_arm'
  | 'power_plant'
  */

export interface PlacedStructure {
  id: string;
  tileX: number;
  tileY: number;
  structureType: StructureType;
  createdAtSec: number;
  isOpen?: boolean; // Para portas de madeira
  chestItems?: (InventoryItem | null)[]; // 40 slots para baús
  /* PATCH 5.0 ETAPA A.4: Campos de automação preservados para uso futuro
  durability?: number;
  maxDurability?: number;
  isBroken?: boolean;
  isPowered?: boolean;
  powerSource?: 'solar' | 'coal' | 'none';
  fuelCoal?: number;
  fuelTimerSec?: number;
  workProgressSec?: number;
  minedCount?: number;
  outputBuffer?: Array<{ itemId: string; quantity: number }>;
  */
}

/* PATCH 5.0 ETAPA A.4: Automação desativada
export interface AutomationSummary {
  totalMachines: number;
  activeCount: number;
  brokenCount: number;
  miningRods: number;
  roboticArms: number;
  powerPlants: number;
  bufferedOres: number;
}

export function isAutomationType(type: StructureType): boolean {
  return type === 'mining_rod' || type === 'robotic_arm' || type === 'power_plant';
}
*/

export class BuildingManager {
  public structures: Map<string, PlacedStructure> = new Map();
  public visualVersion: number = 0;

  // Coloca uma estrutura no mundo com validação anti-overlap absoluta
  public placeStructure(
    tileX: number,
    tileY: number,
    type: StructureType,
    world: WorldManager,
    nowSec: number,
    durabilityMult: number = 1
  ): boolean {
    if (world.activeDungeonFloor > 0) return false;
    const key = `${tileX},${tileY}`;

    // REGRA DE OURO B.2: Não permitir NENHUM overlap de estruturas no mesmo tile
    if (this.structures.has(key)) return false;

    // Não colocar estruturas sólidas sobre sólidos prévios (rochas, árvores, águas profundas)
    const isFloor = type === 'floor' || type === 'floor_stone';
    if (!isFloor && world.isSolid(tileX, tileY)) {
      return false;
    }

    const structure: PlacedStructure = {
      id: `struct_${tileX}_${tileY}_${Date.now()}`,
      tileX,
      tileY,
      structureType: type,
      createdAtSec: nowSec,
    };

    if (type === 'door_wood') {
      structure.isOpen = false; // Porta começa fechada (sólida)
    }

    if (type === 'chest_wood') {
      structure.chestItems = new Array(40).fill(null); // Capacidade de 40 slots
    }

    /* PATCH 5.0 ETAPA A.4: Automação desativada
    if (type === 'mining_rod') {
      const maxDur = Math.max(20, Math.round(20 * durabilityMult));
      structure.maxDurability = maxDur;
      structure.durability = maxDur;
      structure.isBroken = false;
      structure.isPowered = false;
      structure.workProgressSec = 0;
      structure.minedCount = 0;
      structure.outputBuffer = [];
    } else if (type === 'robotic_arm') {
      const maxDur = Math.max(40, Math.round(40 * durabilityMult));
      structure.maxDurability = maxDur;
      structure.durability = maxDur;
      structure.isBroken = false;
      structure.isPowered = false;
      structure.workProgressSec = 0;
    } else if (type === 'power_plant') {
      const maxDur = Math.max(35, Math.round(35 * durabilityMult));
      structure.maxDurability = maxDur;
      structure.durability = maxDur;
      structure.isBroken = false;
      structure.isPowered = true;
      structure.powerSource = 'solar';
      structure.fuelCoal = 0;
      structure.fuelTimerSec = 0;
      structure.workProgressSec = 0;
    }
    */
    void durabilityMult;

    this.structures.set(key, structure);
    this.visualVersion++;
    return true;
  }

  // Remove / Desconstrói uma estrutura no tile especificado
  public removeStructure(tileX: number, tileY: number): PlacedStructure | null {
    const key = `${tileX},${tileY}`;
    const existing = this.structures.get(key);
    if (!existing) return null;

    this.structures.delete(key);
    this.visualVersion++;
    return existing;
  }

  // Alterna o estado da porta (abre/fecha)
  public toggleDoor(tileX: number, tileY: number): { toggled: boolean; isOpen: boolean } {
    const key = `${tileX},${tileY}`;
    const s = this.structures.get(key);
    if (!s || s.structureType !== 'door_wood') {
      return { toggled: false, isOpen: false };
    }
    s.isOpen = !s.isOpen;
    return { toggled: true, isOpen: s.isOpen };
  }

  // Acessa itens de um baú de 40 slots
  public getChestItems(tileX: number, tileY: number): (InventoryItem | null)[] | null {
    const key = `${tileX},${tileY}`;
    const s = this.structures.get(key);
    if (!s || s.structureType !== 'chest_wood') return null;

    if (!Array.isArray(s.chestItems) || s.chestItems.length !== 40) {
      const fixed = new Array(40).fill(null);
      if (Array.isArray(s.chestItems)) {
        s.chestItems.forEach((it, idx) => {
          if (idx < 40) fixed[idx] = it;
        });
      }
      s.chestItems = fixed;
    }

    return s.chestItems;
  }

  // Atualiza um slot de baú
  public setChestSlot(tileX: number, tileY: number, slotIndex: number, item: InventoryItem | null): boolean {
    const items = this.getChestItems(tileX, tileY);
    if (!items || slotIndex < 0 || slotIndex >= 40) return false;
    items[slotIndex] = item;
    return true;
  }

  // Obtém estrutura presente no tile
  public getStructureAt(tileX: number, tileY: number): PlacedStructure | undefined {
    return this.structures.get(`${tileX},${tileY}`);
  }

  // Verifica se a estrutura neste tile é sólida (bloqueia movimento)
  public isStructureSolid(tileX: number, tileY: number): boolean {
    const s = this.structures.get(`${tileX},${tileY}`);
    if (!s) return false;

    // Portas só bloqueiam passagem quando FECHADAS
    if (s.structureType === 'door_wood') {
      return !s.isOpen;
    }

    return (
      s.structureType === 'wall' ||
      s.structureType === 'wall_stone' ||
      s.structureType === 'fence' ||
      s.structureType === 'chest_wood'
      /* PATCH 5.0 ETAPA A.4: Automação desativada
      || s.structureType === 'mining_rod'
      || s.structureType === 'robotic_arm'
      || s.structureType === 'power_plant'
      */
    );
  }

  /* PATCH 5.0 ETAPA A.4: Simulação e gestão de automação desativadas via comentário para uso futuro
  private addToChest(chest: PlacedStructure, itemId: string, quantity: number): boolean {
    if (!Array.isArray(chest.chestItems)) {
      chest.chestItems = new Array(40).fill(null);
    }
    for (let i = 0; i < 40; i++) {
      const slot = chest.chestItems[i];
      if (slot && slot.itemId === itemId) {
        slot.quantity += quantity;
        return true;
      }
    }
    const emptyIdx = chest.chestItems.findIndex((c) => !c);
    if (emptyIdx >= 0) {
      chest.chestItems[emptyIdx] = {
        id: `auto_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        itemId,
        quantity,
      };
      return true;
    }
    return false;
  }

  private pullFromChest(chest: PlacedStructure, itemId: string, quantity: number): boolean {
    if (!Array.isArray(chest.chestItems)) return false;
    for (let i = 0; i < 40; i++) {
      const slot = chest.chestItems[i];
      if (slot && slot.itemId === itemId && slot.quantity >= quantity) {
        slot.quantity -= quantity;
        if (slot.quantity <= 0) chest.chestItems[i] = null;
        return true;
      }
    }
    return false;
  }

  private detectMineableOre(world: WorldManager, x: number, y: number): string {
    const dirs = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [-1, -1], [1, -1], [-1, 1],
    ];
    for (const [dx, dy] of dirs) {
      const t = world.getTile(x + dx, y + dy, 0);
      if (t === TileType.ORE_GOLD) return 'gold_ore';
      if (t === TileType.ORE_IRON) return 'iron_ore';
      if (t === TileType.ORE_COPPER) return 'copper_ore';
    }
    const roll = Math.abs((x * 37 + y * 91) % 10);
    if (roll < 3) return 'iron_ore';
    if (roll < 6) return 'copper_ore';
    if (roll < 8) return 'coal';
    return 'raw_stone';
  }

  public updateAutomation(...) { ... }
  public repairAutomationStructure(...) { ... }
  public refuelPowerPlant(...) { ... }
  public collectMiningRodBuffer(...) { ... }
  public getAutomationSummary() { ... }
  */

  // Serializa todas as estruturas para persistência no save
  public serialize(): PlacedStructure[] {
    return Array.from(this.structures.values()).map((s) => ({
      ...s,
      chestItems: s.chestItems ? s.chestItems.map((i) => (i ? { ...i } : null)) : undefined,
    }));
  }

  // Desserializa estruturas salvas
  public deserialize(list: PlacedStructure[]): void {
    this.structures.clear();
    if (!Array.isArray(list)) return;
    for (const s of list) {
      if (s && typeof s.tileX === 'number' && typeof s.tileY === 'number') {
        if (s.structureType === 'chest_wood' && (!s.chestItems || s.chestItems.length !== 40)) {
          const filled = new Array(40).fill(null);
          if (Array.isArray(s.chestItems)) {
            s.chestItems.forEach((it, idx) => {
              if (idx < 40) filled[idx] = it;
            });
          }
          s.chestItems = filled;
        }
        this.structures.set(`${s.tileX},${s.tileY}`, s);
      }
    }
  }

  // Verifica se o jogador está próximo a uma fogueira ou tocha acesa
  public isNearCampfire(playerX: number, playerY: number): boolean {
    for (const [, s] of this.structures.entries()) {
      if (s.structureType === 'campfire') {
        const dist = Math.hypot(s.tileX - playerX, s.tileY - playerY);
        if (dist <= 3.5) return true;
      } else if (s.structureType === 'torch') {
        const dist = Math.hypot(s.tileX - playerX, s.tileY - playerY);
        if (dist <= 2.5) return true;
      }
    }
    return false;
  }

  // Obtém lista de luzes dinâmicas de fogueiras e tochas à noite
  public getCampfireLights(): Array<{ x: number; y: number; radius: number; intensity: number; color: string }> {
    const lights: Array<{ x: number; y: number; radius: number; intensity: number; color: string }> = [];
    for (const [, s] of this.structures.entries()) {
      if (s.structureType === 'campfire') {
        lights.push({
          x: s.tileX,
          y: s.tileY,
          radius: 140,
          intensity: 1.0,
          color: '#f97316',
        });
      } else if (s.structureType === 'torch') {
        lights.push({
          x: s.tileX,
          y: s.tileY,
          radius: 110,
          intensity: 0.9,
          color: '#f59e0b',
        });
      }
    }
    return lights;
  }
}

