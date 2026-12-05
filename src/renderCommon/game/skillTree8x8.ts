/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * skillTree8x8.ts - PATCH 3.0 ETAPA C (C.1, C.2, C.3):
 * Matriz 8x8 estilo Forager com Fog of War (revela adjacentes ao comprar),
 * 4 Quadrantes (Indústria, Economia/Bancos, Forrageamento, Magia/Combate),
 * preservando integralmente os 8 Stats Base, Perícias de Combate e Profissões.
 */

import type { ProgressionManager } from './progression';

export type SkillQuadrant = 'industry' | 'economy' | 'foraging' | 'magic';

export type SkillPerkKind =
  // Indústria (Automação)
  | 'auto_durability'
  | 'mining_speed'
  | 'arm_speed'
  | 'power_radius'
  | 'coal_efficiency'
  // Economia (Bancos & Comércio)
  | 'bank_interest'
  | 'shop_discount'
  | 'sell_bonus'
  | 'coin_drops'
  | 'caravan_payout'
  // Forrageamento (Coleta & Exploração)
  | 'gather_yield'
  | 'double_herb'
  | 'move_speed'
  | 'carry_weight'
  | 'stamina_save'
  // Magia (Combate & Habilidades Ativas)
  | 'skill_damage'
  | 'cooldown_red'
  | 'crit_chance'
  | 'mp_regen'
  | 'attack_scale';

export interface SkillTreeNodeDef {
  id: string;
  row: number;
  col: number;
  quadrant: SkillQuadrant;
  title: string;
  description: string;
  icon: string;
  perkKind: SkillPerkKind;
  perkValue: number;
  cost: number;
  tier: number;
}

export interface SkillTreeNodeSnapshot extends SkillTreeNodeDef {
  revealed: boolean;
  purchased: boolean;
  canPurchase: boolean;
}

export interface SkillTreeBonuses {
  // Indústria (C.5)
  automationDurabilityMult: number;
  miningSpeedMult: number;
  armTransferSpeedMult: number;
  powerRadiusBonus: number;
  coalSaveChance: number;
  // Economia (C.2 + Bancos)
  bankInterestRate: number;
  shopBuyDiscount: number;
  shopSellBonus: number;
  extraCoinDropPct: number;
  caravanPayoutBonus: number;
  // Forrageamento (C.2)
  gatherExtraChance: number;
  doubleHerbChance: number;
  moveSpeedMult: number;
  carryWeightBonus: number;
  staminaSaveMult: number;
  // Magia / Combate (C.2)
  skillDamageMult: number;
  cooldownReduction: number;
  critChanceBonus: number;
  mpRegenPerSec: number;
  attackDamageMult: number;
}

export interface SkillTreeSnapshot {
  nodes: SkillTreeNodeSnapshot[];
  revealedCount: number;
  purchasedCount: number;
  totalNodes: number;
  bonuses: SkillTreeBonuses;
  quadrantCounts: Record<SkillQuadrant, { purchased: number; total: number }>;
}

const CENTER_COORDS: ReadonlyArray<[number, number]> = [
  [3, 3],
  [3, 4],
  [4, 3],
  [4, 4],
];

/* PATCH 5.0 ETAPA A.4: Automação desativada — bônus de máquinas preservados em comentário
const INDUSTRY_TEMPLATES_AUTOMATION = [
  { title: 'Engrenagem Reforçada', desc: '+12% durabilidade máxima em máquinas de automação.', icon: '⚙️', kind: 'auto_durability', value: 0.12 },
  { title: 'Broca Profunda', desc: '+15% velocidade de mineração nas Sondas Mineradoras.', icon: '⛏️', kind: 'mining_speed', value: 0.15 },
  { title: 'Servomotor Ágil', desc: '+18% cadência dos Braços Robóticos.', icon: '🦾', kind: 'arm_speed', value: 0.18 },
  { title: 'Rede de Alta Tensão', desc: '+1 tile de alcance de energia das Usinas Elétricas.', icon: '⚡', kind: 'power_radius', value: 1 },
  { title: 'Fornalha Otimizada', desc: '+8% chance de não gastar Carvão ao gerar energia.', icon: '🪨', kind: 'coal_efficiency', value: 0.08 },
];
*/
const INDUSTRY_TEMPLATES: Array<{
  title: string;
  desc: string;
  icon: string;
  kind: SkillPerkKind;
  value: number;
}> = [
  { title: 'Picareta Reforçada', desc: '+10% chance de minério/madeira extra na coleta manual.', icon: '⛏️', kind: 'gather_yield', value: 0.10 },
  { title: 'Mochila de Escavação', desc: '+5 kg capacidade de carga máxima nas expedições.', icon: '🎒', kind: 'carry_weight', value: 5 },
  { title: 'Fôlego de Minerador', desc: '-6% consumo de estamina em corridas e escavações.', icon: '💨', kind: 'stamina_save', value: 0.06 },
  { title: 'Impacto Pesado', desc: '+5% dano físico base com ferramentas e armas.', icon: '⚒️', kind: 'attack_scale', value: 0.05 },
  { title: 'Passo Firme na Rocha', desc: '+4% velocidade de movimento em terrenos e túneis.', icon: '🥾', kind: 'move_speed', value: 0.04 },
];

const ECONOMY_TEMPLATES: Array<{
  title: string;
  desc: string;
  icon: string;
  kind: SkillPerkKind;
  value: number;
}> = [
  { title: 'Rendimento Bancário', desc: '+2% juros diários compostos no Banco Cívico.', icon: '🏦', kind: 'bank_interest', value: 0.02 },
  { title: 'Pechincha Mercantil', desc: '-3% nos preços de compra em comerciantes.', icon: '🏷️', kind: 'shop_discount', value: 0.03 },
  { title: 'Avaliador Real', desc: '+5% no valor de venda dos seus itens.', icon: '💰', kind: 'sell_bonus', value: 0.05 },
  { title: 'Saque Dourado', desc: '+10% moedas extras ao derrotar monstros.', icon: '🪙', kind: 'coin_drops', value: 0.10 },
  { title: 'Ações de Caravana', desc: '+8% recompensa em contratos de Caravana.', icon: '🐪', kind: 'caravan_payout', value: 0.08 },
];

const FORAGING_TEMPLATES: Array<{
  title: string;
  desc: string;
  icon: string;
  kind: SkillPerkKind;
  value: number;
}> = [
  { title: 'Mão Firme', desc: '+10% chance de recurso extra na coleta manual.', icon: '🌿', kind: 'gather_yield', value: 0.10 },
  { title: 'Botânica Abundante', desc: '+12% chance de dobrar ervas, cogumelos e frutas.', icon: '🍓', kind: 'double_herb', value: 0.12 },
  { title: 'Passos Ligeiros', desc: '+4% velocidade de movimento no terreno.', icon: '🥾', kind: 'move_speed', value: 0.04 },
  { title: 'Mochila Reforçada', desc: '+5 kg capacidade de carga máxima.', icon: '🎒', kind: 'carry_weight', value: 5 },
  { title: 'Fôlego Silvestre', desc: '-6% consumo de estamina ao correr e minerar.', icon: '💨', kind: 'stamina_save', value: 0.06 },
];

const MAGIC_TEMPLATES: Array<{
  title: string;
  desc: string;
  icon: string;
  kind: SkillPerkKind;
  value: number;
}> = [
  { title: 'Amplificação Arcana', desc: '+8% dano e cura das Skills de Boss [1–6].', icon: '✨', kind: 'skill_damage', value: 0.08 },
  { title: 'Canalização Veloz', desc: '-5% tempo de recarga das habilidades ativas.', icon: '⏳', kind: 'cooldown_red', value: 0.05 },
  { title: 'Olho de Falcão', desc: '+3% chance de Golpe Crítico (1.75x) em combate.', icon: '🎯', kind: 'crit_chance', value: 0.03 },
  { title: 'Fonte de Mana', desc: '+0.35 MP/s de regeneração passiva contínua.', icon: '🔷', kind: 'mp_regen', value: 0.35 },
  { title: 'Lâmina Rúnica', desc: '+5% dano base de ataques físicos.', icon: '⚔️', kind: 'attack_scale', value: 0.05 },
];

function getQuadrant(row: number, col: number): SkillQuadrant {
  if (row < 4 && col < 4) return 'industry';
  if (row < 4 && col >= 4) return 'economy';
  if (row >= 4 && col < 4) return 'foraging';
  return 'magic';
}

function buildMatrixNodes(): SkillTreeNodeDef[] {
  const nodes: SkillTreeNodeDef[] = [];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const q = getQuadrant(row, col);
      const localIdx = (row % 4) * 4 + (col % 4);
      const distCenter = Math.max(Math.abs(row - 3.5), Math.abs(col - 3.5));
      const tier = Math.max(1, Math.min(4, Math.ceil(distCenter)));
      const templates =
        q === 'industry'
          ? INDUSTRY_TEMPLATES
          : q === 'economy'
          ? ECONOMY_TEMPLATES
          : q === 'foraging'
          ? FORAGING_TEMPLATES
          : MAGIC_TEMPLATES;
      const tpl = templates[localIdx % templates.length];
      nodes.push({
        id: `st_${row}_${col}`,
        row,
        col,
        quadrant: q,
        title: `${tpl.title} ${tier > 1 ? `T${tier}` : ''}`.trim(),
        description: tpl.desc,
        icon: tpl.icon,
        perkKind: tpl.kind,
        perkValue: tpl.value,
        cost: 1,
        tier,
      });
    }
  }
  return nodes;
}

export const SKILL_TREE_NODES: SkillTreeNodeDef[] = buildMatrixNodes();

export class SkillTree8x8Manager {
  public revealedIds: Set<string> = new Set();
  public purchasedIds: Set<string> = new Set();
  private nodeById: Map<string, SkillTreeNodeDef> = new Map();

  constructor() {
    for (const n of SKILL_TREE_NODES) {
      this.nodeById.set(n.id, n);
    }
    this.resetFog();
  }

  public resetFog() {
    this.revealedIds.clear();
    this.purchasedIds.clear();
    for (const [r, c] of CENTER_COORDS) {
      this.revealedIds.add(`st_${r}_${c}`);
    }
  }

  public isRevealed(row: number, col: number): boolean {
    return this.revealedIds.has(`st_${row}_${col}`);
  }

  public isPurchased(row: number, col: number): boolean {
    return this.purchasedIds.has(`st_${row}_${col}`);
  }

  public canPurchase(row: number, col: number, availablePoints: number): boolean {
    const id = `st_${row}_${col}`;
    const node = this.nodeById.get(id);
    if (!node) return false;
    if (this.purchasedIds.has(id)) return false;
    if (!this.revealedIds.has(id)) return false;
    return availablePoints >= node.cost;
  }

  public purchaseNode(
    row: number,
    col: number,
    progression: ProgressionManager
  ): { success: boolean; message: string; newlyRevealed: string[] } {
    const id = `st_${row}_${col}`;
    const node = this.nodeById.get(id);
    if (!node) {
      return { success: false, message: 'Nó inválido na matriz 8x8.', newlyRevealed: [] };
    }
    if (this.purchasedIds.has(id)) {
      return { success: false, message: `${node.title} já foi desbloqueado.`, newlyRevealed: [] };
    }
    if (!this.revealedIds.has(id)) {
      return {
        success: false,
        message: 'Este nó está oculto pelo Fog of War. Desbloqueie um nó adjacente primeiro!',
        newlyRevealed: [],
      };
    }
    if (progression.skillPointsAvailable < node.cost) {
      return {
        success: false,
        message: `Pontos de Skill insuficientes (precisa de ${node.cost}, disponível ${progression.skillPointsAvailable}). Suba de nível ou derrote Bosses!`,
        newlyRevealed: [],
      };
    }

    progression.skillPointsAvailable -= node.cost;
    this.purchasedIds.add(id);

    const newlyRevealed: string[] = [];
    const dirs: Array<[number, number]> = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (const [dr, dc] of dirs) {
      const nr = row + dr;
      const nc = col + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const nid = `st_${nr}_${nc}`;
        if (!this.revealedIds.has(nid)) {
          this.revealedIds.add(nid);
          newlyRevealed.push(nid);
        }
      }
    }

    return {
      success: true,
      message: `✨ Nó "${node.title}" desbloqueado! ${
        newlyRevealed.length > 0 ? `(${newlyRevealed.length} nó(s) adjacente(s) revelado(s) do Fog of War!)` : ''
      }`,
      newlyRevealed,
    };
  }

  public computeBonuses(): SkillTreeBonuses {
    const bonuses: SkillTreeBonuses = {
      automationDurabilityMult: 1,
      miningSpeedMult: 1,
      armTransferSpeedMult: 1,
      powerRadiusBonus: 0,
      coalSaveChance: 0,
      bankInterestRate: 0.04, // Base 4% ao dia no Banco Cívico; sobe até +30% com Economia
      shopBuyDiscount: 0,
      shopSellBonus: 0,
      extraCoinDropPct: 0,
      caravanPayoutBonus: 0,
      gatherExtraChance: 0,
      doubleHerbChance: 0,
      moveSpeedMult: 1,
      carryWeightBonus: 0,
      staminaSaveMult: 1,
      skillDamageMult: 1,
      cooldownReduction: 0,
      critChanceBonus: 0,
      mpRegenPerSec: 0,
      attackDamageMult: 1,
    };

    for (const id of this.purchasedIds) {
      const node = this.nodeById.get(id);
      if (!node) continue;
      switch (node.perkKind) {
        case 'auto_durability':
          bonuses.automationDurabilityMult += node.perkValue;
          break;
        case 'mining_speed':
          bonuses.miningSpeedMult += node.perkValue;
          break;
        case 'arm_speed':
          bonuses.armTransferSpeedMult += node.perkValue;
          break;
        case 'power_radius':
          bonuses.powerRadiusBonus += node.perkValue;
          break;
        case 'coal_efficiency':
          bonuses.coalSaveChance = Math.min(0.65, bonuses.coalSaveChance + node.perkValue);
          break;
        case 'bank_interest':
          bonuses.bankInterestRate = Math.min(0.30, bonuses.bankInterestRate + node.perkValue);
          break;
        case 'shop_discount':
          bonuses.shopBuyDiscount = Math.min(0.35, bonuses.shopBuyDiscount + node.perkValue);
          break;
        case 'sell_bonus':
          bonuses.shopSellBonus = Math.min(0.50, bonuses.shopSellBonus + node.perkValue);
          break;
        case 'coin_drops':
          bonuses.extraCoinDropPct += node.perkValue;
          break;
        case 'caravan_payout':
          bonuses.caravanPayoutBonus += node.perkValue;
          break;
        case 'gather_yield':
          bonuses.gatherExtraChance = Math.min(0.85, bonuses.gatherExtraChance + node.perkValue);
          break;
        case 'double_herb':
          bonuses.doubleHerbChance = Math.min(0.85, bonuses.doubleHerbChance + node.perkValue);
          break;
        case 'move_speed':
          bonuses.moveSpeedMult += node.perkValue;
          break;
        case 'carry_weight':
          bonuses.carryWeightBonus += node.perkValue;
          break;
        case 'stamina_save':
          bonuses.staminaSaveMult = Math.max(0.55, bonuses.staminaSaveMult - node.perkValue);
          break;
        case 'skill_damage':
          bonuses.skillDamageMult += node.perkValue;
          break;
        case 'cooldown_red':
          bonuses.cooldownReduction = Math.min(0.45, bonuses.cooldownReduction + node.perkValue);
          break;
        case 'crit_chance':
          bonuses.critChanceBonus = Math.min(0.45, bonuses.critChanceBonus + node.perkValue);
          break;
        case 'mp_regen':
          bonuses.mpRegenPerSec += node.perkValue;
          break;
        case 'attack_scale':
          bonuses.attackDamageMult += node.perkValue;
          break;
      }
    }

    return bonuses;
  }

  public getSnapshot(availablePoints: number): SkillTreeSnapshot {
    const quadrantCounts: Record<SkillQuadrant, { purchased: number; total: number }> = {
      industry: { purchased: 0, total: 16 },
      economy: { purchased: 0, total: 16 },
      foraging: { purchased: 0, total: 16 },
      magic: { purchased: 0, total: 16 },
    };

    const nodes: SkillTreeNodeSnapshot[] = SKILL_TREE_NODES.map((n) => {
      const revealed = this.revealedIds.has(n.id);
      const purchased = this.purchasedIds.has(n.id);
      if (purchased) {
        quadrantCounts[n.quadrant].purchased += 1;
      }
      return {
        ...n,
        revealed,
        purchased,
        canPurchase: revealed && !purchased && availablePoints >= n.cost,
      };
    });

    return {
      nodes,
      revealedCount: this.revealedIds.size,
      purchasedCount: this.purchasedIds.size,
      totalNodes: SKILL_TREE_NODES.length,
      bonuses: this.computeBonuses(),
      quadrantCounts,
    };
  }

  public serialize(): { revealedIds: string[]; purchasedIds: string[] } {
    return {
      revealedIds: Array.from(this.revealedIds),
      purchasedIds: Array.from(this.purchasedIds),
    };
  }

  public deserialize(data: any) {
    this.resetFog();
    if (!data || typeof data !== 'object') return;
    if (Array.isArray(data.revealedIds)) {
      for (const id of data.revealedIds) {
        if (typeof id === 'string' && this.nodeById.has(id)) {
          this.revealedIds.add(id);
        }
      }
    }
    if (Array.isArray(data.purchasedIds)) {
      for (const id of data.purchasedIds) {
        if (typeof id === 'string' && this.nodeById.has(id)) {
          this.purchasedIds.add(id);
          this.revealedIds.add(id);
        }
      }
    }
  }
}
