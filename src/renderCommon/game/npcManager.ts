/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * npcManager.ts - Comerciantes Fixos, Viajantes das Estradas e Rotinas Dia/Noite/Clima.
 */

import { ITEMS } from './data/itemData';
import { GameRegistry } from './data/customRegistry';
import { calculateItemPrice, formatCurrency } from './data/economy';
import type { Player } from './player';
import type { WorldManager } from './world';
import type { WeatherType } from './weatherManager';
import type { RoadGraph } from '../world/roadNetwork';
import type { WellEntrance } from '../world/wellDungeon';

export type MerchantRole = 'blacksmith' | 'alchemist' | 'general' | 'herbalist' | 'nomad';

export interface MerchantInventorySlot {
  itemId: string;
  quantity: number;
  stock: number;
  maxStock: number;
  buyPrice: number;
  sellPrice: number;
  demandFactor?: number;
}

export interface MerchantNPC {
  id: string;
  name: string;
  title: string;
  role: MerchantRole;
  factionId: string;
  settlementId: string;
  tileX: number;
  tileY: number;
  z: number;
  homeX: number;
  homeY: number;
  color: string;
  secondaryColor: string;
  dialogue: string;
  funds: number;
  sellMargin?: number;
  inventory: Partial<MerchantInventorySlot>[];
  renderX?: number;
  renderY?: number;
  startTileX?: number;
  startTileY?: number;
  targetTileX?: number;
  targetTileY?: number;
  moveProgress?: number;
  moveSpeed?: number;
  facing?: 'up' | 'down' | 'left' | 'right';
  isMoving?: boolean;
  routineState?: 'working' | 'resting' | 'sheltering' | 'patrolling';
  activeSpeech?: { text: string; expiresAtSec: number; color?: string } | null;
  wellId?: string | null;
  dungeonFloor?: number;
}

export interface MerchantSnapshot extends Omit<MerchantNPC, 'inventory'> {
  inventory: MerchantInventorySlot[];
  sellMargin: number;
}

export interface FactionRimUpgradeDef {
  id: 'oxygen_tank' | 'rope_mastery' | 'grapple_winch' | 'abyssal_boots';
  name: string;
  icon: string;
  merchantId: string;
  factionId: string;
  maxTier: number;
  tierCostsCopper: number[];
  description: string;
  effectPerTier: string;
}

export const FACTION_RIM_UPGRADES: FactionRimUpgradeDef[] = [
  {
    id: 'oxygen_tank',
    name: 'Tanque de Oxigênio Pressurizado',
    icon: '🫧',
    merchantId: 'npc_borda_diver',
    factionId: 'faction_alquimistas_radicais',
    maxTier: 4,
    tierCostsCopper: [150, 350, 700, 1200],
    description: 'Cilindro alquímico selado para mergulhos profundos nas Salas Verticais de O Poço.',
    effectPerTier: '+35 O2 Máx e -10% consumo de O2 por nível',
  },
  {
    id: 'rope_mastery',
    name: 'Cordas Reforçadas & Mosquetões',
    icon: '🪢',
    merchantId: 'npc_borda_rigger',
    factionId: 'faction_mineiros_profundos',
    maxTier: 3,
    tierCostsCopper: [140, 320, 650],
    description: 'Trama mineral dos Escavadores Sombrios para descidas longas e escalada eficiente.',
    effectPerTier: '+3m de alcance na Corda e -18% gasto de Estamina ao escalar',
  },
  {
    id: 'grapple_winch',
    name: 'Guincho de Gancho Abissal',
    icon: '⚓',
    merchantId: 'npc_borda_rigger',
    factionId: 'faction_mineiros_profundos',
    maxTier: 2,
    tierCostsCopper: [220, 520],
    description: 'Catraca de alta tensão para alcançar prateleiras distantes com o Grappling Hook.',
    effectPerTier: '+2 tiles de alcance no Grappling Hook por nível',
  },
  {
    id: 'abyssal_boots',
    name: 'Botas de Basalto & Nado',
    icon: '🥾',
    merchantId: 'npc_borda_forger',
    factionId: 'faction_ferro_rubro',
    maxTier: 3,
    tierCostsCopper: [180, 420, 820],
    description: 'Solado cravado e barbatanas retráteis forjadas pelo Clã do Ferro Rubro.',
    effectPerTier: '+30% aderência no Gelo, +18% velocidade na Água, +0.35s antes de plataformas de Fogo racharem',
  },
];

const STARTER_MERCHANTS: MerchantNPC[] = [
  {
    id: 'npc_blacksmith',
    name: 'Thorin Forja-Forte',
    title: 'Mestre Ferreiro',
    role: 'blacksmith',
    factionId: 'faction_porto_seguro',
    settlementId: 'settlement_porto_seguro',
    tileX: 45,
    tileY: 45,
    z: 0,
    homeX: 45,
    homeY: 45,
    color: '#9a3412',
    secondaryColor: '#f59e0b',
    dialogue: 'Minério bom e aço temperado são o que separam um vivo de um cadáver.',
    funds: 5000,
    routineState: 'working',
    inventory: [
      { itemId: 'iron_sword', quantity: 2, maxStock: 3, demandFactor: 1.0 },
      { itemId: 'copper_pickaxe', quantity: 2, maxStock: 4, demandFactor: 1.0 },
      { itemId: 'copper_axe', quantity: 2, maxStock: 4, demandFactor: 1.0 },
      { itemId: 'wooden_shield', quantity: 3, maxStock: 5, demandFactor: 1.0 },
      { itemId: 'leather_armor', quantity: 2, maxStock: 3, demandFactor: 1.0 },
      { itemId: 'iron_ore', quantity: 8, maxStock: 12, demandFactor: 1.0 },
    ],
  },
  {
    id: 'npc_alchemist',
    name: 'Elyria Véu-Lunar',
    title: 'Alquimista Real',
    role: 'alchemist',
    factionId: 'faction_porto_seguro',
    settlementId: 'settlement_porto_seguro',
    tileX: 56,
    tileY: 45,
    z: 0,
    homeX: 56,
    homeY: 45,
    color: '#581c87',
    secondaryColor: '#c084fc',
    dialogue: 'Elixires puros e pergaminhos antigos esperam pelos sábios.',
    funds: 6500,
    routineState: 'working',
    inventory: [
      { itemId: 'healing_potion_minor', quantity: 6, maxStock: 10, demandFactor: 1.0 },
      { itemId: 'mana_potion', quantity: 5, maxStock: 8, demandFactor: 1.0 },
      { itemId: 'herbs', quantity: 8, maxStock: 12, demandFactor: 1.0 },
      { itemId: 'coal', quantity: 6, maxStock: 12, demandFactor: 1.0 },
      { itemId: 'moon_nectar', quantity: 3, maxStock: 5, demandFactor: 1.0 },
    ],
  },
  {
    id: 'npc_general',
    name: 'Barnaby Mercador',
    title: 'Negociante Geral',
    role: 'general',
    factionId: 'faction_porto_seguro',
    settlementId: 'settlement_porto_seguro',
    tileX: 45,
    tileY: 55,
    z: 0,
    homeX: 45,
    homeY: 55,
    color: '#92400e',
    secondaryColor: '#fbbf24',
    dialogue: 'Provisões, sementes, poções e ferramentas! Compro tudo o que você colher!',
    funds: 8000,
    routineState: 'working',
    inventory: [
      { itemId: 'bread', quantity: 8, maxStock: 12, demandFactor: 1.0 },
      { itemId: 'healing_potion_minor', quantity: 6, maxStock: 10, demandFactor: 1.0 },
      { itemId: 'wheat_seeds', quantity: 12, maxStock: 20, demandFactor: 1.0 },
      { itemId: 'wall_torch_item', quantity: 6, maxStock: 10, demandFactor: 1.0 },
      { itemId: 'wooden_chest_item', quantity: 2, maxStock: 4, demandFactor: 1.0 },
      { itemId: 'coal', quantity: 8, maxStock: 14, demandFactor: 1.0 },
    ],
  },
  {
    id: 'npc_herbalist',
    name: 'Silas Raiz-Verde',
    title: 'Botânico Curandeiro',
    role: 'herbalist',
    factionId: 'faction_porto_seguro',
    settlementId: 'settlement_porto_seguro',
    tileX: 56,
    tileY: 55,
    z: 0,
    homeX: 56,
    homeY: 55,
    color: '#166534',
    secondaryColor: '#4ade80',
    dialogue: 'A floresta cura quem a respeita. Traga folhas raras e eu pagarei bem.',
    funds: 4200,
    routineState: 'working',
    inventory: [
      { itemId: 'herbs', quantity: 8, maxStock: 12, demandFactor: 1.0 },
      { itemId: 'regen_leaf', quantity: 5, maxStock: 8, demandFactor: 1.0 },
      { itemId: 'wild_apple', quantity: 8, maxStock: 12, demandFactor: 1.0 },
      { itemId: 'wild_berries', quantity: 10, maxStock: 15, demandFactor: 1.0 },
    ],
  },
  {
    id: 'npc_borda_rigger',
    name: 'Kaelen Cordame',
    title: 'Mestre Cordoeiro · Escavadores Sombrios',
    role: 'general',
    factionId: 'faction_mineiros_profundos',
    settlementId: 'settlement_borda_poco',
    tileX: 114,
    tileY: 44,
    z: 0,
    homeX: 114,
    homeY: 44,
    color: '#57534e',
    secondaryColor: '#f59e0b',
    dialogue: 'Os Escavadores Sombrios vendem as melhores cordas, guinchos e pontes da borda!',
    funds: 7500,
    routineState: 'working',
    inventory: [
      { itemId: 'dungeon_rope_kit', quantity: 8, maxStock: 14, demandFactor: 1.0 },
      { itemId: 'dungeon_bridge_kit', quantity: 5, maxStock: 8, demandFactor: 1.0 },
      { itemId: 'dungeon_stairs_kit', quantity: 4, maxStock: 8, demandFactor: 1.0 },
      { itemId: 'grappling_hook', quantity: 2, maxStock: 3, demandFactor: 1.0 },
      { itemId: 'copper_pickaxe', quantity: 2, maxStock: 4, demandFactor: 1.0 },
      { itemId: 'wall_torch_item', quantity: 6, maxStock: 10, demandFactor: 1.0 },
    ],
  },
  {
    id: 'npc_borda_diver',
    name: 'Mira Fôlego-Fundo',
    title: 'Transmutadora de O2 · Sociedade Alquímica',
    role: 'alchemist',
    factionId: 'faction_alquimistas_radicais',
    settlementId: 'settlement_borda_poco',
    tileX: 127,
    tileY: 44,
    z: 0,
    homeX: 127,
    homeY: 44,
    color: '#0f766e',
    secondaryColor: '#38bdf8',
    dialogue: 'Tanques pressurizados e elixires da Sociedade garantem fôlego até nos andares de magma!',
    funds: 7000,
    routineState: 'working',
    inventory: [
      { itemId: 'healing_potion_greater', quantity: 4, maxStock: 8, demandFactor: 1.0 },
      { itemId: 'healing_potion_minor', quantity: 8, maxStock: 12, demandFactor: 1.0 },
      { itemId: 'mana_potion', quantity: 6, maxStock: 10, demandFactor: 1.0 },
      { itemId: 'bread', quantity: 10, maxStock: 16, demandFactor: 1.0 },
      { itemId: 'herbs', quantity: 8, maxStock: 12, demandFactor: 1.0 },
      { itemId: 'moon_nectar', quantity: 4, maxStock: 6, demandFactor: 1.0 },
    ],
  },
  {
    id: 'npc_borda_forger',
    name: 'Bram Malha-de-Basalto',
    title: 'Artífice da Borda · Clã Ferro Rubro',
    role: 'blacksmith',
    factionId: 'faction_ferro_rubro',
    settlementId: 'settlement_borda_poco',
    tileX: 114,
    tileY: 52,
    z: 0,
    homeX: 114,
    homeY: 52,
    color: '#991b1b',
    secondaryColor: '#fb923c',
    dialogue: 'Aço e botas de basalto do Ferro Rubro para vencer geleiras, lagoas e plataformas em chamas!',
    funds: 8200,
    routineState: 'working',
    inventory: [
      { itemId: 'iron_sword', quantity: 2, maxStock: 4, demandFactor: 1.0 },
      { itemId: 'wooden_shield', quantity: 3, maxStock: 5, demandFactor: 1.0 },
      { itemId: 'leather_armor', quantity: 2, maxStock: 4, demandFactor: 1.0 },
      { itemId: 'copper_pickaxe', quantity: 3, maxStock: 5, demandFactor: 1.0 },
      { itemId: 'iron_ore', quantity: 10, maxStock: 16, demandFactor: 1.0 },
    ],
  },
];

export class NpcManager {
  public merchants: Map<string, MerchantNPC> = new Map();
  private lastRestockDay: number = 1;
  private wanderAccumSec: number = 0;

  constructor() {
    for (const m of STARTER_MERCHANTS) {
      this.registerMerchant({
        ...m,
        renderX: m.tileX,
        renderY: m.tileY,
        inventory: m.inventory.map((s) => ({ ...s })),
      });
    }
  }

  public registerMerchant(npc: MerchantNPC) {
    if (!this.merchants.has(npc.id)) {
      this.merchants.set(npc.id, {
        ...npc,
        renderX: npc.renderX ?? npc.tileX,
        renderY: npc.renderY ?? npc.tileY,
        startTileX: npc.tileX,
        startTileY: npc.tileY,
        targetTileX: npc.tileX,
        targetTileY: npc.tileY,
        moveProgress: 0,
        moveSpeed: npc.moveSpeed ?? 2.1,
        facing: npc.facing ?? 'down',
        isMoving: false,
        routineState: npc.routineState || 'working',
      });
    }
  }

  public registerRoadTravelers(roadGraph: RoadGraph) {
    if (!roadGraph || roadGraph.edges.length === 0) return;
    const edge = roadGraph.edges[0];
    const fromNode = roadGraph.nodes.find((n) => n.id === edge.fromId);
    const toNode = roadGraph.nodes.find((n) => n.id === edge.toId);
    if (!fromNode || !toNode) return;

    const midX = Math.round((fromNode.worldX + toNode.worldX) / 2);
    const midY = Math.round((fromNode.worldY + toNode.worldY) / 2);
    this.registerMerchant({
      id: 'npc_nomad_exotic',
      name: 'Tariq das Caravanas',
      title: 'Mercador Itinerante',
      role: 'nomad',
      factionId: 'faction_sol_dourado',
      settlementId: 'road',
      tileX: midX,
      tileY: midY,
      z: 0,
      homeX: midX,
      homeY: midY,
      color: '#6b21a8',
      secondaryColor: '#f59e0b',
      dialogue: 'Viajo pelas grandes estradas ligando todas as cidades!',
      funds: 9500,
      routineState: 'patrolling',
      inventory: [
        { itemId: 'ruby_gem', quantity: 2, maxStock: 3, demandFactor: 1.0 },
        { itemId: 'sapphire_gem', quantity: 2, maxStock: 3, demandFactor: 1.0 },
        { itemId: 'iron_sword', quantity: 1, maxStock: 2, demandFactor: 1.0 },
        { itemId: 'healing_potion_minor', quantity: 4, maxStock: 6, demandFactor: 1.0 },
      ],
    });
  }

  public registerPacifiedWellMerchant(wellId: string, wellName: string, entryX: number, entryY: number) {
    const id = `npc_pacified_${wellId}`;
    if (this.merchants.has(id)) return;
    const tx = entryX - 1;
    const ty = entryY + 1;
    this.registerMerchant({
      id,
      name: 'Lyra Abissal',
      title: `Intendente da Extensão (${wellName})`,
      role: 'general',
      factionId: 'faction_porto_seguro',
      settlementId: 'settlement_porto_seguro',
      tileX: tx,
      tileY: ty,
      z: 0,
      homeX: tx,
      homeY: ty,
      wellId,
      dungeonFloor: 1,
      color: '#5b21b6',
      secondaryColor: '#facc15',
      dialogue: `Com ${wellName} pacificado, a cidade se expandiu até aqui! Negócio aberto para exploradores.`,
      funds: 12000,
      routineState: 'working',
      inventory: [
        { itemId: 'healing_potion_minor', quantity: 6, maxStock: 10, demandFactor: 1.0 },
        { itemId: 'dungeon_bridge_kit', quantity: 4, maxStock: 6, demandFactor: 1.0 },
        { itemId: 'dungeon_stairs_kit', quantity: 3, maxStock: 6, demandFactor: 1.0 },
        { itemId: 'coal', quantity: 8, maxStock: 12, demandFactor: 1.0 },
        { itemId: 'bread', quantity: 8, maxStock: 12, demandFactor: 1.0 },
      ],
    });
  }

  public registerRimCampMerchant(well: WellEntrance) {
    if (!well || well.id === 'well_1_0') return;
    const id = `npc_rim_${well.id}`;
    if (this.merchants.has(id)) return;
    const tx = well.centerX - 5;
    const ty = well.centerY + 2;
    this.registerMerchant({
      id,
      name: 'Vigia da Borda',
      title: `Suprimentos de ${well.name}`,
      role: 'general',
      factionId: 'faction_porto_seguro',
      settlementId: `settlement_rim_${well.id}`,
      tileX: tx,
      tileY: ty,
      z: 0,
      homeX: tx,
      homeY: ty,
      color: '#0f766e',
      secondaryColor: '#fbbf24',
      dialogue: `Bem-vindo ao Refúgio de ${well.name}! Precisa de cordas ou poções antes de descer?`,
      funds: 5000,
      routineState: 'working',
      inventory: [
        { itemId: 'dungeon_rope_kit', quantity: 6, maxStock: 10, demandFactor: 1.0 },
        { itemId: 'dungeon_bridge_kit', quantity: 3, maxStock: 6, demandFactor: 1.0 },
        { itemId: 'dungeon_stairs_kit', quantity: 2, maxStock: 4, demandFactor: 1.0 },
        { itemId: 'healing_potion_minor', quantity: 6, maxStock: 10, demandFactor: 1.0 },
        { itemId: 'bread', quantity: 8, maxStock: 12, demandFactor: 1.0 },
      ],
    });
  }

  public clearPacifiedMerchants() {
    for (const [id, m] of Array.from(this.merchants.entries())) {
      if ((m.dungeonFloor ?? 0) > 0 || id.startsWith('npc_pacified_')) {
        this.merchants.delete(id);
      }
    }
  }

  public getMerchantAt(
    x: number,
    y: number,
    z: number = 0,
    wellId: string | null = null,
    dungeonFloor: number = 0
  ): MerchantNPC | null {
    for (const m of this.merchants.values()) {
      if (
        (m.z ?? 0) === z &&
        (m.wellId ?? null) === (wellId ?? null) &&
        (m.dungeonFloor ?? 0) === dungeonFloor &&
        ((m.tileX === x && m.tileY === y) ||
          (m.isMoving && m.targetTileX === x && m.targetTileY === y))
      ) {
        return m;
      }
    }
    return null;
  }

  public getNearbyMerchant(
    x: number,
    y: number,
    z: number = 0,
    radius: number = 2.0,
    wellId: string | null = null,
    dungeonFloor: number = 0
  ): MerchantNPC | null {
    let best: MerchantNPC | null = null;
    let bestDist = radius + 1;
    for (const m of this.merchants.values()) {
      if ((m.z ?? 0) !== z) continue;
      if ((m.wellId ?? null) !== (wellId ?? null) || (m.dungeonFloor ?? 0) !== dungeonFloor) continue;
      const mx = m.renderX ?? m.tileX;
      const my = m.renderY ?? m.tileY;
      const d = Math.hypot(mx - x, my - y);
      if (d <= radius && d < bestDist) {
        bestDist = d;
        best = m;
      }
    }
    return best;
  }

  public isNpcSolid(
    x: number,
    y: number,
    z: number = 0,
    wellId: string | null = null,
    dungeonFloor: number = 0
  ): boolean {
    return this.getMerchantAt(x, y, z, wellId, dungeonFloor) !== null;
  }

  private isTileOccupiedByOtherMerchant(
    x: number,
    y: number,
    z: number,
    wellId: string | null,
    dungeonFloor: number,
    excludeId: string
  ): boolean {
    for (const other of this.merchants.values()) {
      if (other.id === excludeId) continue;
      if ((other.z ?? 0) !== z) continue;
      if ((other.wellId ?? null) !== (wellId ?? null) || (other.dungeonFloor ?? 0) !== dungeonFloor) continue;
      if (other.tileX === x && other.tileY === y) return true;
      if (other.isMoving && other.targetTileX === x && other.targetTileY === y) return true;
    }
    return false;
  }

  /**
   * Patch 5.3 Etapa 1: Bump-swap / desvio suave — faz o lojista recuar 1 tile livre
   * quando o jogador empurra contra ele por >0.22s para nunca travar portas ou corredores.
   */
  public tryNudgeMerchantAside(
    x: number,
    y: number,
    z: number,
    wellId: string | null,
    dungeonFloor: number,
    playerX: number,
    playerY: number,
    world: WorldManager,
    isStructureSolid: (tx: number, ty: number) => boolean,
    isTileOccupiedByOther?: (tx: number, ty: number, tz: number) => boolean
  ): boolean {
    const npc = this.getMerchantAt(x, y, z, wellId, dungeonFloor);
    if (!npc) return false;

    const pushDx = Math.sign(x - playerX);
    const pushDy = Math.sign(y - playerY);
    const candidateDirs: Array<[number, number]> = [];
    if (pushDx !== 0) {
      candidateDirs.push([0, 1], [0, -1], [pushDx, 0], [-pushDx, 0]);
    } else if (pushDy !== 0) {
      candidateDirs.push([1, 0], [-1, 0], [0, pushDy], [0, -pushDy]);
    } else {
      candidateDirs.push([1, 0], [-1, 0], [0, 1], [0, -1]);
    }

    for (const [dx, dy] of candidateDirs) {
      const nx = npc.tileX + dx;
      const ny = npc.tileY + dy;
      if (nx === playerX && ny === playerY) continue;
      if (this.isTileOccupiedByOtherMerchant(nx, ny, z, wellId, dungeonFloor, npc.id)) continue;
      if (isTileOccupiedByOther && isTileOccupiedByOther(nx, ny, z)) continue;
      if ((npc.dungeonFloor ?? 0) === 0 && world.settlementManager.isNearAnySettlementDoor(nx, ny, z, 1)) continue;

      const walkable =
        npc.wellId && (npc.dungeonFloor ?? 0) > 0
          ? world.wellDungeon.isWalkable(npc.wellId, npc.dungeonFloor!, nx, ny)
          : !world.isSolid(nx, ny, z) && !isStructureSolid(nx, ny);
      if (!walkable) continue;

      npc.startTileX = npc.renderX ?? npc.tileX;
      npc.startTileY = npc.renderY ?? npc.tileY;
      npc.tileX = nx;
      npc.tileY = ny;
      npc.targetTileX = nx;
      npc.targetTileY = ny;
      npc.moveProgress = 0;
      npc.moveSpeed = 3.6;
      npc.isMoving = true;
      npc.facing = dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up';
      return true;
    }
    return false;
  }

  public triggerSpeech(id: string, text: string, nowSec: number, durationSec: number = 3.5, color?: string) {
    const npc = this.merchants.get(id);
    if (!npc) return;
    npc.activeSpeech = { text, expiresAtSec: nowSec + durationSec, color };
  }

  public buyItem(
    npcId: string,
    itemId: string,
    quantity: number,
    player: Player,
    priceModifier: number = 1.0,
    isEmbargoed: boolean = false,
    economyDiscount: number = 0
  ): { success: boolean; message: string; costCopper: number } {
    if (isEmbargoed) {
      return { success: false, message: 'Esta facção impôs embargo comercial contra você!', costCopper: 0 };
    }
    const npc = this.merchants.get(npcId);
    if (!npc) return { success: false, message: 'Comerciante não encontrado.', costCopper: 0 };
    const slot = npc.inventory.find((i) => i.itemId === itemId);
    if (!slot || (slot.quantity ?? 0) < quantity) {
      return { success: false, message: 'Estoque insuficiente na loja.', costCopper: 0 };
    }

    const def = GameRegistry.items[itemId] || ITEMS[itemId];
    const effectiveMod = priceModifier * Math.max(0.55, 1 - economyDiscount);
    const isSurfaceMerchant = (npc.dungeonFloor ?? 0) === 0;
    const unitPrice = calculateItemPrice(
      itemId,
      effectiveMod,
      slot.demandFactor ?? 1.0,
      0,
      false,
      def?.basePrice,
      isSurfaceMerchant
    );
    const totalCost = Math.max(1, unitPrice * quantity);

    if (!player.removeMoney(totalCost)) {
      return { success: false, message: 'Moedas insuficientes!', costCopper: 0 };
    }
    if (!player.addItem(itemId, quantity)) {
      player.addMoney(totalCost);
      return { success: false, message: 'Mochila cheia!', costCopper: 0 };
    }

    slot.quantity = Math.max(0, (slot.quantity ?? 0) - quantity);
    slot.stock = slot.quantity;
    npc.funds += totalCost;
    return {
      success: true,
      message: `Comprou ${quantity}x ${def?.name || itemId}.`,
      costCopper: totalCost,
    };
  }

  public sellItem(
    npcId: string,
    slotIndex: number,
    quantity: number,
    player: Player,
    priceModifier: number = 1.0,
    isEmbargoed: boolean = false,
    economySellBonus: number = 0
  ): { success: boolean; message: string; earnedCopper: number } {
    if (isEmbargoed) {
      return { success: false, message: 'Esta facção recusa comprar itens seus devido à má reputação.', earnedCopper: 0 };
    }
    const npc = this.merchants.get(npcId);
    if (!npc) return { success: false, message: 'Comerciante não encontrado.', earnedCopper: 0 };
    const item = player.inventory[slotIndex];
    if (!item || item.quantity < quantity) {
      return { success: false, message: 'Quantidade inválida para venda.', earnedCopper: 0 };
    }

    const def = GameRegistry.items[item.itemId] || ITEMS[item.itemId];
    const effectiveMod = priceModifier * (1 + Math.max(0, economySellBonus));
    const isSurfaceMerchant = (npc.dungeonFloor ?? 0) === 0;
    const unitPrice = calculateItemPrice(
      item.itemId,
      effectiveMod,
      1.0,
      0,
      true,
      def?.basePrice,
      isSurfaceMerchant
    );
    const earned = Math.max(1, unitPrice * quantity);

    // Patch 5.3 Etapa 1: Verificar e debitar fundos do lojista ao comprar do jogador
    if (npc.funds < earned) {
      return {
        success: false,
        message: `${npc.name} não possui fundos suficientes (disponível: ${formatCurrency(npc.funds)}, necessário: ${formatCurrency(earned)}).`,
        earnedCopper: 0,
      };
    }

    if (!player.removeFromSlot(slotIndex, quantity)) {
      return { success: false, message: 'Quantidade inválida para venda.', earnedCopper: 0 };
    }
    player.addMoney(earned);
    npc.funds = Math.max(0, npc.funds - earned);

    const existing = npc.inventory.find((s) => s.itemId === item.itemId);
    if (existing) {
      existing.quantity = (existing.quantity ?? 0) + quantity;
      existing.stock = existing.quantity;
    } else {
      npc.inventory.push({ itemId: item.itemId, quantity, stock: quantity, maxStock: 10, demandFactor: 1.0 });
    }

    return {
      success: true,
      message: `Vendeu ${quantity}x ${def?.name || item.itemId}.`,
      earnedCopper: earned,
    };
  }

  public update(
    dt: number,
    px: number,
    py: number,
    pz: number,
    totalTimeSec: number,
    periodName: string,
    _playerTemp: number,
    _getRep: (factionId: string) => number,
    world: WorldManager,
    isStructureSolid: (x: number, y: number) => boolean,
    weatherType: WeatherType,
    playerWellId: string | null = null,
    playerDungeonFloor: number = 0,
    isTileOccupiedByOther?: (x: number, y: number, z: number) => boolean
  ) {
    this.wanderAccumSec += dt;
    const isNight = periodName === 'Noite' || periodName === 'Madrugada';
    const isHarshWeather = weatherType === 'storm' || weatherType === 'blizzard';

    for (const npc of this.merchants.values()) {
      if (npc.activeSpeech && totalTimeSec >= npc.activeSpeech.expiresAtSec) {
        npc.activeSpeech = null;
      }

      if (isHarshWeather && (npc.dungeonFloor ?? 0) === 0) {
        npc.routineState = 'sheltering';
      } else if (isNight) {
        npc.routineState = npc.role === 'nomad' ? 'patrolling' : (npc.dungeonFloor ?? 0) > 0 ? 'working' : 'resting';
      } else {
        npc.routineState = npc.role === 'nomad' ? 'patrolling' : 'working';
      }

      // Patch 5.3 Etapa 1: Interpolação suave (sem teleporte instantâneo)
      if (npc.isMoving) {
        const startX = npc.startTileX ?? npc.tileX;
        const startY = npc.startTileY ?? npc.tileY;
        const targetX = npc.targetTileX ?? npc.tileX;
        const targetY = npc.targetTileY ?? npc.tileY;
        const speed = npc.moveSpeed ?? 2.1;
        npc.moveProgress = (npc.moveProgress ?? 0) + dt * speed;
        if (npc.moveProgress >= 1) {
          npc.tileX = targetX;
          npc.tileY = targetY;
          npc.renderX = targetX;
          npc.renderY = targetY;
          npc.startTileX = targetX;
          npc.startTileY = targetY;
          npc.moveProgress = 0;
          npc.moveSpeed = 2.1;
          npc.isMoving = false;
        } else {
          npc.renderX = startX + (targetX - startX) * npc.moveProgress;
          npc.renderY = startY + (targetY - startY) * npc.moveProgress;
        }
      } else {
        npc.renderX = npc.tileX;
        npc.renderY = npc.tileY;
      }
    }

    if (this.wanderAccumSec >= 3.2) {
      this.wanderAccumSec = 0;
      for (const npc of this.merchants.values()) {
        if (npc.isMoving) continue;
        if ((npc.z ?? 0) !== pz) continue;
        if ((npc.wellId ?? null) !== (playerWellId ?? null) || (npc.dungeonFloor ?? 0) !== playerDungeonFloor) continue;
        if (Math.hypot(npc.tileX - px, npc.tileY - py) > 28) continue;
        if (npc.routineState === 'resting' || npc.routineState === 'sheltering') continue;
        if (Math.random() > 0.35) continue;

        const dirs: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        const startIdx = Math.floor(Math.random() * dirs.length);
        for (let attempt = 0; attempt < dirs.length; attempt++) {
          const d = dirs[(startIdx + attempt) % dirs.length];
          const nx = npc.tileX + d[0];
          const ny = npc.tileY + d[1];
          if (Math.hypot(nx - npc.homeX, ny - npc.homeY) > 2) continue;
          // Impede escolher tile ocupado pelo jogador, por outros NPCs ou dentro de raio 1 de qualquer porta
          if (nx === px && ny === py) continue;
          if (this.isTileOccupiedByOtherMerchant(nx, ny, npc.z ?? 0, npc.wellId ?? null, npc.dungeonFloor ?? 0, npc.id)) {
            continue;
          }
          if (isTileOccupiedByOther && isTileOccupiedByOther(nx, ny, npc.z ?? 0)) continue;
          if ((npc.dungeonFloor ?? 0) === 0 && world.settlementManager.isNearAnySettlementDoor(nx, ny, npc.z ?? 0, 1)) {
            continue;
          }

          const walkable =
            npc.wellId && (npc.dungeonFloor ?? 0) > 0
              ? world.wellDungeon.isWalkable(npc.wellId, npc.dungeonFloor!, nx, ny)
              : !world.isSolid(nx, ny, npc.z) && !isStructureSolid(nx, ny);
          if (walkable) {
            npc.startTileX = npc.tileX;
            npc.startTileY = npc.tileY;
            npc.targetTileX = nx;
            npc.targetTileY = ny;
            npc.moveProgress = 0;
            npc.moveSpeed = 2.1;
            npc.isMoving = true;
            npc.facing = d[0] > 0 ? 'right' : d[0] < 0 ? 'left' : d[1] > 0 ? 'down' : 'up';
            break;
          }
        }
      }
    }
  }

  public checkDailyRestock(day: number) {
    if (day <= this.lastRestockDay) return;
    this.lastRestockDay = day;
    for (const npc of this.merchants.values()) {
      npc.funds = Math.max(npc.funds, 6000);
      for (const slot of npc.inventory) {
        const cap = slot.maxStock ?? 8;
        const cur = slot.quantity ?? 0;
        if (cur < cap) {
          slot.quantity = Math.min(cap, cur + 2);
          slot.stock = slot.quantity;
        }
      }
    }
  }

  public getRoutineSummary() {
    let working = 0;
    let resting = 0;
    let sheltering = 0;
    let patrolling = 0;
    for (const npc of this.merchants.values()) {
      if (npc.routineState === 'resting') resting++;
      else if (npc.routineState === 'sheltering') sheltering++;
      else if (npc.routineState === 'patrolling') patrolling++;
      else working++;
    }
    return { working, resting, sheltering, patrolling };
  }

  public toSnapshots(): MerchantSnapshot[] {
    return Array.from(this.merchants.values()).map((m) => {
      const margin = m.sellMargin ?? 0.65;
      return {
        ...m,
        sellMargin: margin,
        inventory: m.inventory.map((s) => {
          const itemId = s.itemId || 'wood_log';
          const qty = s.quantity ?? s.stock ?? 0;
          const maxStock = s.maxStock ?? Math.max(qty, 8);
          const def = GameRegistry.items[itemId] || ITEMS[itemId];
          const base = def?.basePrice ?? calculateItemPrice(itemId, 1.0, s.demandFactor ?? 1.0, 0, false);
          const scarceMult = qty > 0 && qty <= 2 ? 1.25 : 1.0;
          return {
            itemId,
            quantity: qty,
            stock: qty,
            maxStock,
            demandFactor: s.demandFactor ?? 1.0,
            buyPrice: s.buyPrice ?? Math.max(1, Math.round(base * (s.demandFactor ?? 1.0) * scarceMult)),
            sellPrice: s.sellPrice ?? Math.max(1, Math.round(base * margin)),
          };
        }),
      };
    });
  }

  public serialize(): MerchantNPC[] {
    return this.toSnapshots();
  }

  public deserialize(saved: MerchantNPC[]) {
    if (!Array.isArray(saved)) return;
    const starterById = new Map<string, MerchantNPC>(STARTER_MERCHANTS.map((s) => [s.id, s]));
    for (const m of saved) {
      if (!m || !m.id) continue;
      const canonical = starterById.get(m.id);
      const homeX = canonical ? canonical.homeX : m.homeX;
      const homeY = canonical ? canonical.homeY : m.homeY;
      const useCanonicalPos =
        !!canonical && Math.hypot((m.tileX ?? homeX) - homeX, (m.tileY ?? homeY) - homeY) >= 1.5;
      const tx = useCanonicalPos ? homeX : m.tileX;
      const ty = useCanonicalPos ? homeY : m.tileY;
      this.merchants.set(m.id, {
        ...m,
        homeX,
        homeY,
        tileX: tx,
        tileY: ty,
        renderX: tx,
        renderY: ty,
        startTileX: tx,
        startTileY: ty,
        targetTileX: tx,
        targetTileY: ty,
        moveProgress: 0,
        moveSpeed: m.moveSpeed ?? 2.1,
        isMoving: false,
        inventory: Array.isArray(m.inventory) ? m.inventory.map((s) => ({ ...s })) : [],
      });
    }
  }
}
