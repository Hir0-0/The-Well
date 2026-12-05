/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * levelUpDraft.ts - Patch 5.3 Etapa 3:
 * Sistema de Level Up estilo Roguelike com Draft de 3 Cartas (comuns, raras e épicas),
 * re-roll gratuito por nível e bônus passivos permanentes persistidos no save.
 */

import type { ElementType } from './elements';
import type { ProgressionStats } from './progression';

export type DraftCardRarity = 'common' | 'rare' | 'epic';
export type DraftCardCategory = 'elemental' | 'combat' | 'survival' | 'skill';

export interface DraftCardEffect {
  statBonus?: Partial<ProgressionStats>;
  maxHpBonus?: number;
  maxMpBonus?: number;
  maxStaminaBonus?: number;
  maxOxygenBonus?: number;
  skillPointsBonus?: number;
  elementalMasteryBonus?: number; // ex: +0.15 => +15% dano de reações elementais
  critChanceBonus?: number;       // ex: +0.04 => +4% chance crítica
  flatAttackBonus?: number;
  flatDefenseBonus?: number;
  lifestealPct?: number;          // ex: +0.04 => 4% roubo de vida em acertos
  moveSpeedBonus?: number;        // ex: +0.05 => +5% velocidade
  unlockSkillId?: string;         // opcional: desbloqueia uma skill elemental ainda bloqueada
}

export interface LevelUpDraftCard {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  effectSummary: string;
  icon: string;
  rarity: DraftCardRarity;
  category: DraftCardCategory;
  accentColor: string;
  element?: ElementType;
  effects: DraftCardEffect;
}

export interface PendingLevelUpDraft {
  levelReached: number;
  cards: LevelUpDraftCard[];
  rerollsLeft: number;
  queuedLevels: number;
}

export interface DraftPassiveBonuses {
  elementalReactionMult: number;
  critChanceBonus: number;
  flatAttackBonus: number;
  flatDefenseBonus: number;
  lifestealPct: number;
  moveSpeedBonus: number;
  oxygenMaxBonus: number;
  pickedCardIds: string[];
}

export function createDefaultDraftPassiveBonuses(): DraftPassiveBonuses {
  return {
    elementalReactionMult: 1.0,
    critChanceBonus: 0,
    flatAttackBonus: 0,
    flatDefenseBonus: 0,
    lifestealPct: 0,
    moveSpeedBonus: 0,
    oxygenMaxBonus: 0,
    pickedCardIds: [],
  };
}

export const DRAFT_CARD_POOL: LevelUpDraftCard[] = [
  // === COMBATE ===
  {
    id: 'draft_iron_edge',
    title: 'Lâmina Temperada',
    subtitle: 'Maestria Marcial',
    description: 'Seus golpes básicos e habilidades ganham peso e penetração extra.',
    effectSummary: '+3 Ataque Base · +2 Força',
    icon: '⚔️',
    rarity: 'common',
    category: 'combat',
    accentColor: '#f97316',
    effects: { flatAttackBonus: 3, statBonus: { strength: 2 } },
  },
  {
    id: 'draft_keen_eye',
    title: 'Olhar do Caçador',
    subtitle: 'Precisão Letal',
    description: 'Identifica pontos vitais em criaturas e chefes com maior frequência.',
    effectSummary: '+5% Chance Crítica · +2 Destreza',
    icon: '🎯',
    rarity: 'common',
    category: 'combat',
    accentColor: '#facc15',
    effects: { critChanceBonus: 0.05, statBonus: { dexterity: 2 } },
  },
  {
    id: 'draft_bulwark_heart',
    title: 'Couraça Inabalável',
    subtitle: 'Defesa Pesada',
    description: 'Fortalece sua postura defensiva contra golpes físicos e projéteis abissais.',
    effectSummary: '+2 Defesa · +20 HP Máx · +1 Vitalidade',
    icon: '🛡️',
    rarity: 'common',
    category: 'combat',
    accentColor: '#38bdf8',
    effects: { flatDefenseBonus: 2, maxHpBonus: 20, statBonus: { vitality: 1 } },
  },
  {
    id: 'draft_blood_oath',
    title: 'Pacto Carmesim',
    subtitle: 'Vampirismo de Batalha',
    description: 'Parte do dano causado a monstros restaura sua vitalidade em combate.',
    effectSummary: '+5% Roubo de Vida · +2 Ataque Base',
    icon: '🩸',
    rarity: 'rare',
    category: 'combat',
    accentColor: '#ef4444',
    effects: { lifestealPct: 0.05, flatAttackBonus: 2 },
  },
  {
    id: 'draft_warlord_fury',
    title: 'Fúria do Conquistador',
    subtitle: 'Força Épica',
    description: 'Eleva drasticamente seu poder ofensivo e letalidade contra Chefes.',
    effectSummary: '+6 Ataque Base · +7% Crítico · +3 Força',
    icon: '👑',
    rarity: 'epic',
    category: 'combat',
    accentColor: '#f59e0b',
    effects: { flatAttackBonus: 6, critChanceBonus: 0.07, statBonus: { strength: 3 } },
  },

  // === ELEMENTAL ===
  {
    id: 'draft_pyro_catalyst',
    title: 'Catalisador Ígneo',
    subtitle: 'Maestria de Fogo',
    description: 'Amplifica reações de Vaporização, Derretimento, Sobrecarga e Combustão Tóxica.',
    effectSummary: '+18% Dano Elemental · +2 Inteligência',
    icon: '🔥',
    rarity: 'rare',
    category: 'elemental',
    accentColor: '#f97316',
    element: 'fire',
    effects: { elementalMasteryBonus: 0.18, statBonus: { intelligence: 2 } },
  },
  {
    id: 'draft_frost_resonance',
    title: 'Ressonância Glacial',
    subtitle: 'Maestria de Gelo',
    description: 'Aprimora reservas arcanas e potencializa Congelamento, Derretimento e Supercondutor.',
    effectSummary: '+15% Dano Elemental · +15 MP Máx · +2 Inteligência',
    icon: '❄️',
    rarity: 'rare',
    category: 'elemental',
    accentColor: '#67e8f9',
    element: 'ice',
    effects: { elementalMasteryBonus: 0.15, maxMpBonus: 15, statBonus: { intelligence: 2 } },
  },
  {
    id: 'draft_storm_conduit',
    title: 'Condutor de Tempestade',
    subtitle: 'Maestria de Raio',
    description: 'Canaliza descargas elétricas de Eletrificado e Supercondutor com mais precisão.',
    effectSummary: '+18% Dano Elemental · +4% Crítico · +10 MP Máx',
    icon: '⚡',
    rarity: 'rare',
    category: 'elemental',
    accentColor: '#c084fc',
    element: 'lightning',
    effects: { elementalMasteryBonus: 0.18, critChanceBonus: 0.04, maxMpBonus: 10 },
  },
  {
    id: 'draft_venom_alembic',
    title: 'Alambique Peçonhento',
    subtitle: 'Maestria de Veneno',
    description: 'Potencializa reações de Contágio e Combustão Tóxica em grupos de inimigos.',
    effectSummary: '+16% Dano Elemental · +2 Destreza · +2 Sorte',
    icon: '☠️',
    rarity: 'common',
    category: 'elemental',
    accentColor: '#84cc16',
    element: 'poison',
    effects: { elementalMasteryBonus: 0.16, statBonus: { dexterity: 2, luck: 2 } },
  },
  {
    id: 'draft_geo_bastion',
    title: 'Bastião Telúrico',
    subtitle: 'Maestria de Terra',
    description: 'Fortalece Cristalização e golpes de Estilhaço em inimigos congelados.',
    effectSummary: '+15% Dano Elemental · +3 Defesa · +25 HP Máx',
    icon: '🪨',
    rarity: 'rare',
    category: 'elemental',
    accentColor: '#facc15',
    element: 'earth',
    effects: { elementalMasteryBonus: 0.15, flatDefenseBonus: 3, maxHpBonus: 25 },
  },
  {
    id: 'draft_zephyr_step',
    title: 'Passos do Zéfiro',
    subtitle: 'Maestria de Ar',
    description: 'Aumenta sua mobilidade e amplia o poder de Redemoinho elemental.',
    effectSummary: '+6% Velocidade · +15% Dano Elemental · +15 Estamina',
    icon: '🌪️',
    rarity: 'common',
    category: 'elemental',
    accentColor: '#2dd4bf',
    element: 'air',
    effects: { moveSpeedBonus: 0.06, elementalMasteryBonus: 0.15, maxStaminaBonus: 15 },
  },
  {
    id: 'draft_prismatic_nexus',
    title: 'Nexo Prismático',
    subtitle: 'Sintonia dos 7 Elementos',
    description: 'Domínio supremo de todos os elementos: reações causam dano devastador.',
    effectSummary: '+30% Dano Elemental · +20 MP · +2 Pontos 8x8',
    icon: '✨',
    rarity: 'epic',
    category: 'elemental',
    accentColor: '#e879f9',
    effects: { elementalMasteryBonus: 0.3, maxMpBonus: 20, skillPointsBonus: 2 },
  },

  // === SOBREVIVÊNCIA & POÇO ===
  {
    id: 'draft_abyssal_lungs',
    title: 'Pulmões Abissais',
    subtitle: 'Sobrevivência no Poço',
    description: 'Adapta sua respiração às profundezas, aumentando a reserva máxima de O₂.',
    effectSummary: '+25 O₂ Máximo · +2 Sobrevivência · +15 Estamina',
    icon: '🫧',
    rarity: 'rare',
    category: 'survival',
    accentColor: '#38bdf8',
    effects: { maxOxygenBonus: 25, maxStaminaBonus: 15, statBonus: { survival: 2 } },
  },
  {
    id: 'draft_vital_surge',
    title: 'Sangue de Titã',
    subtitle: 'Vigor Extremo',
    description: 'Expande sua vida máxima e acelera sua resistência em expedições longas.',
    effectSummary: '+35 HP Máx · +2 Vitalidade · +1 Defesa',
    icon: '❤️',
    rarity: 'common',
    category: 'survival',
    accentColor: '#fb7185',
    effects: { maxHpBonus: 35, flatDefenseBonus: 1, statBonus: { vitality: 2 } },
  },
  {
    id: 'draft_explorer_stride',
    title: 'Instinto de Explorador',
    subtitle: 'Agilidade e Fortuna',
    description: 'Movimenta-se com fluidez por plataformas do Poço e aumenta a sorte em saques.',
    effectSummary: '+8% Velocidade · +3 Sorte · +20 Estamina',
    icon: '🧭',
    rarity: 'common',
    category: 'survival',
    accentColor: '#34d399',
    effects: { moveSpeedBonus: 0.08, maxStaminaBonus: 20, statBonus: { luck: 3 } },
  },
  {
    id: 'draft_arcane_wellspring',
    title: 'Fonte Arcana',
    subtitle: 'Reserva Mística',
    description: 'Amplia significativamente sua Mana máxima e concede pontos extras na Matriz 8x8.',
    effectSummary: '+25 MP Máx · +2 Inteligência · +2 Pontos 8x8',
    icon: '🔮',
    rarity: 'rare',
    category: 'survival',
    accentColor: '#a855f7',
    effects: { maxMpBonus: 25, skillPointsBonus: 2, statBonus: { intelligence: 2 } },
  },
  {
    id: 'draft_abyss_veteran',
    title: 'Sobrevivente do Abismo',
    subtitle: 'Resiliência Épica',
    description: 'Treinamento completo para descer aos andares mais profundos d’O Poço.',
    effectSummary: '+40 HP · +35 O₂ · +3 Defesa · +5% Roubo de Vida',
    icon: '🕳️',
    rarity: 'epic',
    category: 'survival',
    accentColor: '#22d3ee',
    effects: { maxHpBonus: 40, maxOxygenBonus: 35, flatDefenseBonus: 3, lifestealPct: 0.05 },
  },

  // === HABILIDADES / PERÍCIAS ===
  {
    id: 'draft_prodigy_scroll',
    title: 'Sabedoria do Prodígio',
    subtitle: 'Evolução da Matriz 8x8',
    description: 'Concede pontos extras imediatos para investir na sua Árvore de Perícias 8x8.',
    effectSummary: '+4 Pontos de Perícia 8x8 · +2 Artes · +2 Ofício',
    icon: '📜',
    rarity: 'rare',
    category: 'skill',
    accentColor: '#fbbf24',
    effects: { skillPointsBonus: 4, statBonus: { arts: 2, crafting: 2 } },
  },
];

const SKILL_UNLOCK_DRAFT_CARDS: Array<{
  skillId: string;
  title: string;
  icon: string;
  element?: ElementType;
  accentColor: string;
  desc: string;
}> = [
  {
    skillId: 'fireball',
    title: 'Despertar: Bola de Fogo',
    icon: '🔥',
    element: 'fire',
    accentColor: '#f97316',
    desc: 'Desbloqueia imediatamente a habilidade ativa Bola de Fogo (Fogo em área).',
  },
  {
    skillId: 'ice_shard',
    title: 'Despertar: Estilhaço Glacial',
    icon: '❄️',
    element: 'ice',
    accentColor: '#67e8f9',
    desc: 'Desbloqueia imediatamente a habilidade ativa Estilhaço Glacial (Gelo à distância).',
  },
  {
    skillId: 'lightning_storm',
    title: 'Despertar: Relâmpago',
    icon: '⚡',
    element: 'lightning',
    accentColor: '#c084fc',
    desc: 'Desbloqueia imediatamente Relâmpago Tempestuoso (Raio em corrente).',
  },
  {
    skillId: 'poison_dart',
    title: 'Despertar: Dardo Peçonhento',
    icon: '☠️',
    element: 'poison',
    accentColor: '#84cc16',
    desc: 'Desbloqueia imediatamente Dardo Peçonhento (Veneno acumulável até 5x).',
  },
  {
    skillId: 'tidal_pulse',
    title: 'Despertar: Pulso Abissal',
    icon: '💧',
    element: 'water',
    accentColor: '#38bdf8',
    desc: 'Desbloqueia imediatamente Pulso Abissal (Água para combos de reação).',
  },
  {
    skillId: 'gale_wave',
    title: 'Despertar: Vendaval',
    icon: '🌪️',
    element: 'air',
    accentColor: '#2dd4bf',
    desc: 'Desbloqueia imediatamente Vendaval Renovador (Ar AoE + Estamina).',
  },
  {
    skillId: 'power_strike',
    title: 'Despertar: Golpe Devastador',
    icon: '🪨',
    element: 'earth',
    accentColor: '#facc15',
    desc: 'Desbloqueia imediatamente Golpe Devastador (Terra / Estilhaço 2.0x).',
  },
];

/**
 * Sorteia 3 cartas distintas para o Draft de Level Up Roguelike,
 * garantindo variedade de categorias e oferecendo raridades ponderadas pelo nível.
 */
export function rollLevelUpDraftCards(options: {
  level: number;
  inWellDungeon: boolean;
  unlockedSkillIds: Set<string>;
  excludeIds?: string[];
}): LevelUpDraftCard[] {
  const excluded = new Set(options.excludeIds || []);
  const candidates: Array<{ card: LevelUpDraftCard; weight: number }> = [];

  const epicBonusWeight = Math.min(1.6, 0.55 + options.level * 0.06);

  for (const card of DRAFT_CARD_POOL) {
    if (excluded.has(card.id)) continue;
    let weight = card.rarity === 'common' ? 3.2 : card.rarity === 'rare' ? 2.1 : 1.0 * epicBonusWeight;
    if (options.inWellDungeon && card.category === 'survival') {
      weight *= 1.35;
    }
    candidates.push({ card, weight });
  }

  // Ocasionalmente inclui uma carta épica de Despertar Elemental para skills ainda bloqueadas
  const lockedSkills = SKILL_UNLOCK_DRAFT_CARDS.filter(
    (s) => !options.unlockedSkillIds.has(s.skillId) && !excluded.has(`unlock_${s.skillId}`)
  );
  if (lockedSkills.length > 0) {
    const pick = lockedSkills[Math.floor(Math.random() * lockedSkills.length)];
    candidates.push({
      card: {
        id: `unlock_${pick.skillId}`,
        title: pick.title,
        subtitle: 'Arte Elemental Ativa',
        description: pick.desc,
        effectSummary: `Desbloqueia Skill Ativa · +10% Dano Elemental`,
        icon: pick.icon,
        rarity: 'epic',
        category: 'skill',
        accentColor: pick.accentColor,
        element: pick.element,
        effects: {
          unlockSkillId: pick.skillId,
          elementalMasteryBonus: 0.1,
        },
      },
      weight: options.unlockedSkillIds.size < 2 ? 2.6 : 1.1,
    });
  }

  const picked: LevelUpDraftCard[] = [];
  const usedCategories = new Set<DraftCardCategory>();

  for (let slot = 0; slot < 3 && candidates.length > 0; slot++) {
    // Favorece diversidade de categorias nos 3 cards
    let totalWeight = 0;
    const adjusted = candidates.map((entry) => {
      const catMult = usedCategories.has(entry.card.category) ? 0.45 : 1.0;
      const w = Math.max(0.05, entry.weight * catMult);
      totalWeight += w;
      return { entry, w };
    });

    let roll = Math.random() * totalWeight;
    let chosenIdx = 0;
    for (let i = 0; i < adjusted.length; i++) {
      roll -= adjusted[i].w;
      if (roll <= 0) {
        chosenIdx = i;
        break;
      }
    }

    const chosen = candidates.splice(chosenIdx, 1)[0];
    picked.push(chosen.card);
    usedCategories.add(chosen.card.category);
  }

  return picked;
}
