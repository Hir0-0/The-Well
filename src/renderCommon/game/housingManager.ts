/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * housingManager.ts - Sistema de Propriedades Compráveis, Descanso em Cama e Hearthstone.
 */

import type { Player } from './player';
import type { GameEngine } from './engine';
import { WORLD_CONFIG } from './data/worldConfig';
import { SoundManager } from './audio';

export interface PropertyDefinition {
  id: string;
  name: string;
  settlementId: string;
  settlementName: string;
  z: number;
  priceGold: number;
  isOwned: boolean;
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  signTileX: number;
  signTileY: number;
  bedTileX: number;
  bedTileY: number;
  description: string;
}

const INITIAL_PROPERTIES: PropertyDefinition[] = [
  {
    id: 'prop_porto_cottage',
    name: 'Chalé do Porto Sul',
    settlementId: 'settlement_porto_seguro',
    settlementName: 'Porto Seguro',
    z: 0,
    priceGold: 12,
    isOwned: false,
    bounds: { minX: 43, maxX: 48, minY: 59, maxY: 64 },
    signTileX: 43,
    signTileY: 58,
    bedTileX: 45,
    bedTileY: 61,
    description: 'Residência acolhedora próxima ao Entreposto de Barnaby. Protege contra clima e permite dormir até o amanhecer.',
  },
  {
    id: 'prop_porto_villa',
    name: 'Solar da Praça Real',
    settlementId: 'settlement_porto_seguro',
    settlementName: 'Porto Seguro',
    z: 0,
    priceGold: 35,
    isOwned: false,
    bounds: { minX: 53, maxX: 58, minY: 42, maxY: 47 },
    signTileX: 53,
    signTileY: 48,
    bedTileX: 55,
    bedTileY: 44,
    description: 'Ampla residência nobre ao lado do Ateliê Alquímico no coração da capital.',
  },
  {
    id: 'prop_grimhold_hall',
    name: 'Alojamento dos Forjadores',
    settlementId: 'settlement_grimhold',
    settlementName: 'Vila da Forja de Grimhold',
    z: 0,
    priceGold: 22,
    isOwned: false,
    bounds: { minX: 168, maxX: 174, minY: 53, maxY: 58 },
    signTileX: 168,
    signTileY: 52,
    bedTileX: 171,
    bedTileY: 55,
    description: 'Casa reforçada com pedra vulcânica no setor leste de Grimhold.',
  },
  {
    id: 'prop_aethel_lodge',
    name: 'Refúgio das Folhas Altas',
    settlementId: 'settlement_aethelgard',
    settlementName: 'Santuário de Aethelgard',
    z: 0,
    priceGold: 20,
    isOwned: false,
    bounds: { minX: 48, maxX: 54, minY: 162, maxY: 167 },
    signTileX: 48,
    signTileY: 161,
    bedTileX: 51,
    bedTileY: 164,
    description: 'Cabana serena erguida entre os bosques druídicos do sul.',
  },
  {
    id: 'prop_borda_inn',
    name: 'Estalagem da Borda Abissal',
    settlementId: 'settlement_borda_poco',
    settlementName: 'Vila da Borda do Poço',
    z: 0,
    priceGold: 8,
    isOwned: false,
    bounds: { minX: 122, maxX: 128, minY: 53, maxY: 58 },
    signTileX: 122,
    signTileY: 52,
    bedTileX: 124,
    bedTileY: 56,
    description: 'Quarto fortificado à beira do Poço Ancestral. Restaura 100% de Vida, Mana, Estamina e Oxigênio e marca seu checkpoint de superfície.',
  },
];

export class HousingManager {
  public properties: Map<string, PropertyDefinition> = new Map();
  public readonly recallCooldownSec: number = 960;
  public lastRecallTimeSec: number = -9999;

  constructor() {
    for (const p of INITIAL_PROPERTIES) {
      this.properties.set(p.id, { ...p, bounds: { ...p.bounds } });
    }
  }

  public isInsideOwnedHouse(x: number, y: number, z: number): PropertyDefinition | null {
    for (const prop of this.properties.values()) {
      if (!prop.isOwned || prop.z !== z) continue;
      if (x >= prop.bounds.minX && x <= prop.bounds.maxX && y >= prop.bounds.minY && y <= prop.bounds.maxY) {
        return prop;
      }
    }
    return null;
  }

  public getNearbyBedProperty(x: number, y: number, z: number, maxDist: number = 1.8): PropertyDefinition | null {
    for (const prop of this.properties.values()) {
      if (prop.z !== z) continue;
      if (Math.hypot(x - prop.bedTileX, y - prop.bedTileY) <= maxDist) {
        return prop;
      }
    }
    return null;
  }

  public getNearbyProperty(x: number, y: number, z: number, maxDist: number = 2.2): PropertyDefinition | null {
    for (const prop of this.properties.values()) {
      if (prop.z !== z) continue;
      if (Math.hypot(x - prop.signTileX, y - prop.signTileY) <= maxDist) {
        return prop;
      }
    }
    return null;
  }

  public buyProperty(propertyId: string, player: Player): { success: boolean; message: string } {
    const prop = this.properties.get(propertyId);
    if (!prop) return { success: false, message: 'Propriedade não encontrada.' };
    if (prop.isOwned) return { success: false, message: `Você já é dono de ${prop.name}.` };

    const costCopper = prop.priceGold * 10000;
    if (!player.removeMoney(costCopper)) {
      return { success: false, message: `Ouro insuficiente! ${prop.name} custa ${prop.priceGold} Ouro.` };
    }

    prop.isOwned = true;
    player.addItem('hearthstone_item', 1);
    SoundManager.playLevelUp();
    return {
      success: true,
      message: `🏠 Parabéns! Você comprou "${prop.name}" em ${prop.settlementName} e recebeu uma Pedra de Retorno!`,
    };
  }

  public sleepInBed(propertyId: string, player: Player, engine: GameEngine): { success: boolean; message: string } {
    const prop = this.properties.get(propertyId);
    if (!prop || !prop.isOwned) {
      return { success: false, message: 'Você só pode dormir em camas de propriedades suas.' };
    }

    // Avança o tempo até o próximo amanhecer
    const cycle = WORLD_CONFIG.cycleDurationSec;
    const remainder = engine.totalTimeSec % cycle;
    const advance = remainder > 30 ? cycle - remainder + 20 : cycle + 20;
    engine.totalTimeSec += advance;
    engine.worldTimeSec = engine.totalTimeSec % cycle;

    player.survival.hp = player.survival.maxHp;
    player.survival.mp = player.survival.maxMp;
    player.survival.stamina = player.survival.maxStamina;
    player.survival.oxygen = player.survival.maxOxygen;
    player.survival.temperature = 24;
    player.rimCheckpointPos = { x: prop.bedTileX, y: prop.bedTileY + 1, z: prop.z };

    SoundManager.playConsume();
    engine.addLog(`💤 Você dormiu confortavelmente em "${prop.name}". Amanheceu e Vida/Mana/Estamina/O2 foram restaurados!`, 'info');
    engine.combatManager.addFloatingText(player.renderX + 0.5, player.renderY - 0.3, '💤 +100% REVIGORADO', '#38bdf8', engine.worldTimeSec);
    return { success: true, message: 'Descanso completo!' };
  }

  public recallToHome(player: Player, engine: GameEngine): { success: boolean; message: string } {
    const owned = Array.from(this.properties.values()).find((p) => p.isOwned);
    if (!owned) {
      return { success: false, message: 'Compre uma residência antes de usar a Pedra de Retorno!' };
    }
    const elapsed = engine.totalTimeSec - this.lastRecallTimeSec;
    if (elapsed < this.recallCooldownSec) {
      const rem = Math.ceil(this.recallCooldownSec - elapsed);
      return { success: false, message: `Pedra de Retorno em recarga (${rem}s restantes).` };
    }

    this.lastRecallTimeSec = engine.totalTimeSec;
    player.z = owned.z;
    player.buildingFloor = 0;
    player.activeBuildingId = null;
    player.setPosition(owned.bedTileX, owned.bedTileY + 1, owned.z);
    SoundManager.playLevelUp();
    engine.addLog(`🏠 Pedra de Retorno ativada! Teleportado para "${owned.name}" em ${owned.settlementName}.`, 'info');
    engine.combatManager.addFloatingText(player.renderX + 0.5, player.renderY - 0.3, '✨ RETORNO!', '#a855f7', engine.worldTimeSec);
    return { success: true, message: `Teleportado para ${owned.name}.` };
  }

  public serialize() {
    return {
      ownedIds: Array.from(this.properties.values()).filter((p) => p.isOwned).map((p) => p.id),
      lastRecallTimeSec: this.lastRecallTimeSec,
    };
  }

  public deserialize(data: any) {
    if (!data) return;
    if (Array.isArray(data.ownedIds)) {
      const owned = new Set<string>(data.ownedIds);
      for (const prop of this.properties.values()) {
        prop.isOwned = owned.has(prop.id);
      }
    }
    if (typeof data.lastRecallTimeSec === 'number') {
      this.lastRecallTimeSec = data.lastRecallTimeSec;
    }
  }
}
