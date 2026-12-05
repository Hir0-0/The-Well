/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * settlementManager.ts - Gerenciamento de Assentamentos, Edifícios Multi-Andar e Prosperidade.
 */

import {
  CANONICAL_SETTLEMENTS,
  SettlementDefinition,
  SettlementBuilding,
  BuildingFloorData,
  SETTLEMENT_TYPE_INFO,
} from './data/settlementData';
import { WORLD_CONFIG, TileType } from './data/worldConfig';
import { ensureBuildingMultiFloorData } from '../world/organicSettlement';
import type { NpcManager, MerchantRole } from './npcManager';
import type { BuildingManager } from './building';
import type { AmbientNpcManager } from './ambientNpcManager';
import type { WorldManager } from './world';
import type { WellEntrance } from '../world/wellDungeon';

export interface SettlementDefenseStatus {
  settlementId: string;
  settlementName: string;
  chunkX: number;
  chunkY: number;
  nearestWellId: string;
  nearestWellName: string;
  distanceToWell: number;
  wallCount: number;
  guardCount: number;
  defenseScore: number;
  isDefended: boolean;
  prosperity: number;
}

export class SettlementManager {
  public settlements: Map<string, SettlementDefinition> = new Map();

  constructor() {
    this.seedCanonical();
  }

  private seedCanonical() {
    this.settlements.clear();
    for (const raw of CANONICAL_SETTLEMENTS) {
      const seed = (raw.chunkX * 73856093) ^ (raw.chunkY * 19349663) ^ 2026;
      const buildings = raw.buildings.map((b, i) => ensureBuildingMultiFloorData(b, seed + i * 31));
      this.settlements.set(raw.id, {
        ...raw,
        buildings,
        merchantIds: [...raw.merchantIds],
      });
    }
  }

  public static getBuildingDoorSpot(
    b: SettlementBuilding,
    chunkBaseX: number,
    chunkBaseY: number
  ): { x: number; y: number } {
    const bx = chunkBaseX + b.x;
    const by = chunkBaseY + b.y;
    if (b.doorSide === 'north') return { x: bx + Math.floor(b.width / 2), y: by - 1 };
    if (b.doorSide === 'south') return { x: bx + Math.floor(b.width / 2), y: by + b.height };
    if (b.doorSide === 'west') return { x: bx - 1, y: by + Math.floor(b.height / 2) };
    return { x: bx + b.width, y: by + Math.floor(b.height / 2) };
  }

  public isNearAnySettlementDoor(wx: number, wy: number, z: number = 0, radius: number = 1): boolean {
    const cs = WORLD_CONFIG.chunkSize;
    const cx = Math.floor(wx / cs);
    const cy = Math.floor(wy / cs);
    for (const s of this.settlements.values()) {
      if (s.chunkX !== cx || s.chunkY !== cy || s.zLevel !== z) continue;
      const baseX = s.chunkX * cs;
      const baseY = s.chunkY * cs;
      for (const b of s.buildings) {
        const door = SettlementManager.getBuildingDoorSpot(b, baseX, baseY);
        if (Math.max(Math.abs(wx - door.x), Math.abs(wy - door.y)) <= radius) {
          return true;
        }
      }
    }
    return false;
  }

  public registerSettlementMerchants(npcManager: NpcManager) {
    const roleSpecs: Record<string, { role: MerchantRole; title: string; color: string; secondary: string; stock: string[] }> = {
      blacksmith: {
        role: 'blacksmith',
        title: 'Ferreiro Regional',
        color: '#9a3412',
        secondary: '#f59e0b',
        stock: ['iron_sword', 'copper_pickaxe', 'copper_axe', 'leather_armor', 'iron_ore'],
      },
      alchemist: {
        role: 'alchemist',
        title: 'Alquimista Regional',
        color: '#581c87',
        secondary: '#c084fc',
        stock: ['healing_potion_minor', 'mana_potion', 'moon_nectar', 'herbs'],
      },
      herbalist: {
        role: 'herbalist',
        title: 'Herbalista Regional',
        color: '#166534',
        secondary: '#4ade80',
        stock: ['herbs', 'regen_leaf', 'wild_berries', 'wild_apple'],
      },
      general: {
        role: 'general',
        title: 'Comerciante Geral',
        color: '#92400e',
        secondary: '#fbbf24',
        stock: ['bread', 'healing_potion_minor', 'wheat_seeds', 'wall_torch_item'],
      },
    };

    for (const s of this.settlements.values()) {
      const baseX = s.chunkX * 100;
      const baseY = s.chunkY * 100;
      const centerWorldX = baseX + s.centerX;
      const centerWorldY = baseY + s.centerY;

      for (let i = 0; i < s.merchantIds.length; i++) {
        const mId = s.merchantIds[i];
        if (npcManager.merchants.has(mId)) continue;
        const b = s.buildings[i % Math.max(1, s.buildings.length)];
        const spec = roleSpecs[b?.purpose || 'general'] || roleSpecs.general;

        // Patch 5.3 Etapa 1: Posicionar lojistas regionais 2 tiles ao lado da porta do prédio (NUNCA no tile exato da porta)
        let mx = centerWorldX + (i % 2 === 0 ? 2 : -2);
        let my = centerWorldY + 2;
        if (b) {
          const door = SettlementManager.getBuildingDoorSpot(b, baseX, baseY);
          if (b.doorSide === 'north' || b.doorSide === 'south') {
            const sideSign = door.x <= centerWorldX ? 1 : -1;
            mx = door.x + sideSign * 2;
            my = door.y;
          } else {
            const sideSign = door.y <= centerWorldY ? 1 : -1;
            mx = door.x;
            my = door.y + sideSign * 2;
          }
        }

        const prettyName = mId
          .replace(/^npc_/, '')
          .split('_')
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ');
        npcManager.registerMerchant({
          id: mId,
          name: prettyName,
          title: spec.title,
          role: spec.role,
          factionId: s.factionId,
          settlementId: s.id,
          tileX: mx,
          tileY: my,
          z: s.zLevel,
          homeX: mx,
          homeY: my,
          color: spec.color,
          secondaryColor: spec.secondary,
          dialogue: `Saudações de ${s.name}! Temos artigos de qualidade para viajantes.`,
          funds: 5500,
          inventory: spec.stock.map((itemId) => ({ itemId, quantity: 4, maxStock: 8, demandFactor: 1.0 })),
        });
      }
    }
  }

  public getSettlementsInChunk(cx: number, cy: number, z: number = 0): SettlementDefinition[] {
    const out: SettlementDefinition[] = [];
    for (const s of this.settlements.values()) {
      if (s.chunkX === cx && s.chunkY === cy && s.zLevel === z) {
        out.push(s);
      }
    }
    return out;
  }

  public getSettlementAtTile(wx: number, wy: number, z: number = 0): SettlementDefinition | null {
    const cs = WORLD_CONFIG.chunkSize;
    const cx = Math.floor(wx / cs);
    const cy = Math.floor(wy / cs);
    const lx = ((wx % cs) + cs) % cs;
    const ly = ((wy % cs) + cs) % cs;

    for (const s of this.settlements.values()) {
      if (s.chunkX !== cx || s.chunkY !== cy || s.zLevel !== z) continue;
      if (Math.hypot(lx - s.centerX, ly - s.centerY) <= s.radius + 2) {
        return s;
      }
    }
    return null;
  }

  public checkDiscovery(px: number, py: number, pz: number): SettlementDefinition | null {
    const s = this.getSettlementAtTile(px, py, pz);
    if (s && !s.discovered) {
      s.discovered = true;
      return s;
    }
    return null;
  }

  public registerProceduralRimVillage(well: WellEntrance): SettlementDefinition | null {
    if (!well || well.id === 'well_1_0') return null;
    const id = `settlement_rim_${well.id}`;
    const existing = this.settlements.get(id);
    if (existing) {
      existing.discovered = true;
      return existing;
    }
    const cs = WORLD_CONFIG.chunkSize;
    const lx = ((well.centerX % cs) + cs) % cs;
    const ly = ((well.centerY % cs) + cs) % cs;
    const hutX = Math.max(2, lx - 9);
    const hutY = Math.max(2, ly - 2);
    const settlement: SettlementDefinition = {
      id,
      name: `Refúgio da Borda (${well.name})`,
      type: 'camp',
      factionId: 'faction_porto_seguro',
      chunkX: well.chunkX,
      chunkY: well.chunkY,
      zLevel: 0,
      centerX: lx,
      centerY: ly,
      radius: 10,
      prosperity: 45,
      growthStage: 1,
      population: 28,
      description: 'Acampamento fortificado erguido na borda de um Poço Abissal com abrigo, suprimentos e vigias.',
      discovered: true,
      buildings: [
        {
          id: `rim_hut_${well.id}`,
          name: 'Abrigo dos Mergulhadores',
          x: hutX,
          y: hutY,
          width: 6,
          height: 5,
          wallType: TileType.WOOD_WALL,
          floorType: TileType.WOOD_FLOOR,
          doorSide: 'east',
          purpose: 'general',
          floors: 1,
        },
      ],
      merchantIds: [`npc_rim_${well.id}`],
    };
    this.settlements.set(id, settlement);
    return settlement;
  }

  public getBuildingAt(wx: number, wy: number, z: number = 0): SettlementBuilding | null {
    const cs = WORLD_CONFIG.chunkSize;
    const cx = Math.floor(wx / cs);
    const cy = Math.floor(wy / cs);
    const lx = ((wx % cs) + cs) % cs;
    const ly = ((wy % cs) + cs) % cs;

    for (const s of this.settlements.values()) {
      if (s.chunkX !== cx || s.chunkY !== cy || s.zLevel !== z) continue;
      for (const b of s.buildings) {
        if (lx >= b.x && lx < b.x + b.width && ly >= b.y && ly < b.y + b.height) {
          return b;
        }
      }
    }
    return null;
  }

  public getBuildingById(id: string): { settlement: SettlementDefinition; building: SettlementBuilding } | null {
    for (const s of this.settlements.values()) {
      const b = s.buildings.find((item) => item.id === id);
      if (b) return { settlement: s, building: b };
    }
    return null;
  }

  public getBuildingFloorData(
    wx: number,
    wy: number,
    z: number,
    floorIndex: number,
    activeBuildingId?: string | null
  ): {
    settlement: SettlementDefinition;
    building: SettlementBuilding;
    floor: BuildingFloorData;
    localX: number;
    localY: number;
  } | null {
    const cs = WORLD_CONFIG.chunkSize;
    const cx = Math.floor(wx / cs);
    const cy = Math.floor(wy / cs);
    const lx = ((wx % cs) + cs) % cs;
    const ly = ((wy % cs) + cs) % cs;

    if (activeBuildingId) {
      const found = this.getBuildingById(activeBuildingId);
      if (found && found.settlement.chunkX === cx && found.settlement.chunkY === cy && found.settlement.zLevel === z) {
        const b = found.building;
        const fl = b.floorGrids?.[floorIndex];
        const bx = lx - b.x;
        const by = ly - b.y;
        if (fl && bx >= 0 && by >= 0 && bx < fl.width && by < fl.height) {
          return { settlement: found.settlement, building: b, floor: fl, localX: bx, localY: by };
        }
        return null;
      }
    }

    for (const s of this.settlements.values()) {
      if (s.chunkX !== cx || s.chunkY !== cy || s.zLevel !== z) continue;
      for (const b of s.buildings) {
        if (lx >= b.x && lx < b.x + b.width && ly >= b.y && ly < b.y + b.height) {
          const fl = b.floorGrids?.[floorIndex];
          if (!fl) return null;
          return {
            settlement: s,
            building: b,
            floor: fl,
            localX: lx - b.x,
            localY: ly - b.y,
          };
        }
      }
    }
    return null;
  }

  public addProsperity(
    settlementId: string,
    amount: number
  ): { leveledUp: boolean; stageChanged: boolean; newStage: number; message?: string } {
    const s = this.settlements.get(settlementId);
    if (!s) return { leveledUp: false, stageChanged: false, newStage: 0 };
    s.prosperity = Math.max(0, Math.min(100, s.prosperity + amount));
    const targetStage = s.prosperity >= 85 ? 3 : s.prosperity >= 60 ? 2 : s.prosperity >= 30 ? 1 : 0;
    if (targetStage > s.growthStage) {
      s.growthStage = targetStage;
      s.population += 20;
      return {
        leveledUp: true,
        stageChanged: true,
        newStage: targetStage,
        message: `🏛 ${s.name} prosperou para o estágio ${targetStage}!`,
      };
    }
    return { leveledUp: false, stageChanged: false, newStage: s.growthStage };
  }

  public advanceDailyGrowth(_day: number): string[] {
    const news: string[] = [];
    for (const s of this.settlements.values()) {
      if (s.prosperity >= 50 && s.population < 800 && Math.random() < 0.35) {
        s.population += 2;
      }
    }
    return news;
  }

  public evaluateSettlementDefense(
    settlement: SettlementDefinition,
    buildingManager: BuildingManager,
    ambientNpcManager: AmbientNpcManager,
    nearestWell: WellEntrance,
    distanceToWell: number
  ): SettlementDefenseStatus {
    const cs = WORLD_CONFIG.chunkSize;
    const scx = settlement.chunkX * cs + settlement.centerX;
    const scy = settlement.chunkY * cs + settlement.centerY;
    const defenseRadius = settlement.radius + 10;

    let wallCount = SETTLEMENT_TYPE_INFO[settlement.type]?.hasWalls ? 6 : 0;
    for (const st of buildingManager.structures.values()) {
      if (st.structureType !== 'wall' && st.structureType !== 'wall_stone' && st.structureType !== 'fence') continue;
      if (Math.hypot(st.tileX - scx, st.tileY - scy) <= defenseRadius) {
        wallCount++;
      }
    }

    let guardCount = 0;
    for (const npc of ambientNpcManager.npcs.values()) {
      if (npc.role !== 'guard' || (npc.z ?? 0) !== settlement.zLevel) continue;
      if (
        npc.settlementId === settlement.id ||
        Math.hypot(npc.tileX - scx, npc.tileY - scy) <= defenseRadius + 8
      ) {
        guardCount++;
      }
    }

    const defenseScore = wallCount + guardCount * 3;
    const isDefended = (wallCount >= 3 && guardCount >= 2) || defenseScore >= 12;

    return {
      settlementId: settlement.id,
      settlementName: settlement.name,
      chunkX: settlement.chunkX,
      chunkY: settlement.chunkY,
      nearestWellId: nearestWell.id,
      nearestWellName: nearestWell.name,
      distanceToWell: Math.round(distanceToWell),
      wallCount,
      guardCount,
      defenseScore,
      isDefended,
      prosperity: settlement.prosperity,
    };
  }

  public getThreatenedSettlements(
    world: WorldManager,
    buildingManager: BuildingManager,
    ambientNpcManager: AmbientNpcManager,
    maxWellDistance: number = 95
  ): SettlementDefenseStatus[] {
    const cs = WORLD_CONFIG.chunkSize;
    const list: SettlementDefenseStatus[] = [];

    for (const s of this.settlements.values()) {
      if (s.zLevel !== 0) continue;
      const scx = s.chunkX * cs + s.centerX;
      const scy = s.chunkY * cs + s.centerY;
      const nearest = world.wellDungeon.getNearestWells(scx, scy, 0)[0] || world.wellDungeon.getNearestWells(scx, scy, 1)[0];
      if (!nearest) continue;
      if (world.wellDungeon.isPacified(nearest.id)) continue;
      const dist = Math.hypot(nearest.centerX - scx, nearest.centerY - scy);
      if (dist > maxWellDistance) continue;
      list.push(this.evaluateSettlementDefense(s, buildingManager, ambientNpcManager, nearest, dist));
    }

    list.sort((a, b) => a.distanceToWell - b.distanceToWell);
    return list;
  }

  public toSnapshots(): SettlementDefinition[] {
    return Array.from(this.settlements.values()).map((s) => ({
      ...s,
      buildings: s.buildings.map((b) => ({ ...b })),
      merchantIds: [...s.merchantIds],
    }));
  }

  public serialize() {
    return Array.from(this.settlements.values()).map((s) => ({
      id: s.id,
      prosperity: s.prosperity,
      growthStage: s.growthStage,
      population: s.population,
      discovered: s.discovered,
      openedChests: s.buildings.flatMap((b) =>
        (b.floorGrids || [])
          .filter((f) => f.chestLocal?.opened)
          .map((f) => `${b.id}:${f.floorIndex}`)
      ),
    }));
  }

  public deserialize(saved: any[]) {
    if (!Array.isArray(saved)) return;
    for (const item of saved) {
      const s = this.settlements.get(item.id);
      if (!s) continue;
      if (typeof item.prosperity === 'number') s.prosperity = item.prosperity;
      if (typeof item.growthStage === 'number') s.growthStage = item.growthStage;
      if (typeof item.population === 'number') s.population = item.population;
      if (typeof item.discovered === 'boolean') s.discovered = item.discovered;
      if (Array.isArray(item.openedChests)) {
        const openedSet = new Set<string>(item.openedChests);
        for (const b of s.buildings) {
          for (const f of b.floorGrids || []) {
            if (f.chestLocal && openedSet.has(`${b.id}:${f.floorIndex}`)) {
              f.chestLocal.opened = true;
            }
          }
        }
      }
    }
  }
}
