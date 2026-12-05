/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * elements.ts - Patch 5.3 Etapa 2:
 * Sistema Elemental de 7 Elementos (fire, air, water, earth, lightning, ice, poison)
 * e 10 Reações Elementais (+ Estilhaço em alvos Congelados).
 * Projetado com temporizadores finitos e proteção anti-loop para impedir DoTs infinitos.
 */

export type ElementType =
  | 'fire'
  | 'air'
  | 'water'
  | 'earth'
  | 'lightning'
  | 'ice'
  | 'poison';

export type ElementalReactionId =
  | 'vaporize'
  | 'melt'
  | 'overload'
  | 'toxic_combustion'
  | 'freeze'
  | 'electrified'
  | 'superconduct'
  | 'contagion'
  | 'swirl'
  | 'crystallize'
  | 'shatter'
  | 'water_lightning_chain'
  | 'fire_gas_explosion';

export type EnvironmentalMedium = 'water' | 'gas' | 'ice';

export interface EnvironmentalInteractionResult {
  id: 'water_lightning_chain' | 'fire_gas_explosion';
  medium: EnvironmentalMedium;
  triggerElement: ElementType;
  namePt: string;
  nameEn: string;
  name: string;
  icon: string;
  color: string;
  damageMultiplier: number;
  bonusDamage: number;
  aoeRadius: number;
  aoeDamageRatio: number;
  chainTargets?: number;
  chainRadius?: number;
  chainDamageRatio?: number;
  knockbackTiles?: number;
  dissipatesMediumSec?: number;
}

export interface ElementMeta {
  id: ElementType;
  namePt: string;
  nameEn: string;
  name: string;
  shortLabel: string;
  color: string;
  icon: string;
  badgeBg: string;
  borderColor: string;
}

export const ALL_ELEMENTS: readonly ElementType[] = [
  'fire',
  'air',
  'water',
  'earth',
  'lightning',
  'ice',
  'poison',
] as const;

export const ELEMENT_META: Record<ElementType, ElementMeta> = {
  fire: {
    id: 'fire',
    namePt: 'Fogo',
    nameEn: 'Fire',
    name: 'Fogo',
    shortLabel: 'FOGO',
    color: '#f97316',
    icon: '🔥',
    badgeBg: 'rgba(124, 45, 18, 0.90)',
    borderColor: '#fb923c',
  },
  air: {
    id: 'air',
    namePt: 'Ar',
    nameEn: 'Air',
    name: 'Ar',
    shortLabel: 'AR',
    color: '#2dd4bf',
    icon: '🌪️',
    badgeBg: 'rgba(19, 78, 74, 0.90)',
    borderColor: '#5eead4',
  },
  water: {
    id: 'water',
    namePt: 'Água',
    nameEn: 'Water',
    name: 'Água',
    shortLabel: 'ÁGUA',
    color: '#38bdf8',
    icon: '💧',
    badgeBg: 'rgba(12, 74, 110, 0.90)',
    borderColor: '#7dd3fc',
  },
  earth: {
    id: 'earth',
    namePt: 'Terra',
    nameEn: 'Earth',
    name: 'Terra',
    shortLabel: 'TERRA',
    color: '#facc15',
    icon: '🪨',
    badgeBg: 'rgba(113, 63, 18, 0.90)',
    borderColor: '#fde047',
  },
  lightning: {
    id: 'lightning',
    namePt: 'Raio',
    nameEn: 'Lightning',
    name: 'Raio',
    shortLabel: 'RAIO',
    color: '#c084fc',
    icon: '⚡',
    badgeBg: 'rgba(88, 28, 135, 0.90)',
    borderColor: '#d8b4fe',
  },
  ice: {
    id: 'ice',
    namePt: 'Gelo',
    nameEn: 'Ice',
    name: 'Gelo',
    shortLabel: 'GELO',
    color: '#67e8f9',
    icon: '❄️',
    badgeBg: 'rgba(22, 78, 99, 0.90)',
    borderColor: '#a5f3fc',
  },
  poison: {
    id: 'poison',
    namePt: 'Veneno',
    nameEn: 'Poison',
    name: 'Veneno',
    shortLabel: 'VENENO',
    color: '#84cc16',
    icon: '☠️',
    badgeBg: 'rgba(54, 83, 20, 0.90)',
    borderColor: '#bef264',
  },
};

export interface ElementalAura {
  element: ElementType;
  appliedAtSec: number;
  expiresAtSec: number;
}

export interface ElementalReactionResult {
  id: ElementalReactionId;
  namePt: string;
  nameEn: string;
  name: string;
  icon: string;
  color: string;
  damageMultiplier: number;
  bonusDamage: number;
  consumesAura: boolean;
  aoeRadius?: number;
  aoeDamageRatio?: number;
  knockbackTiles?: number;
  consumePoisonStacks?: boolean;
  freezeSecMob?: number;
  bossSlowPct?: number;
  bossSlowSec?: number;
  chainTargets?: number;
  chainRadius?: number;
  chainDamageRatio?: number;
  defenseDebuffPct?: number;
  defenseDebuffSec?: number;
  spreadPoisonRadius?: number;
  swirlSpreadElement?: ElementType;
  swirlRadius?: number;
  shieldMaxHpPct?: number;
  shieldDurationSec?: number;
  isShatter?: boolean;
}

export const ELEMENTAL_AURA_DURATION_SEC = 8.0;
export const MAX_POISON_STACKS = 5;
export const BURN_DURATION_SEC = 4.0;
export const POISON_DURATION_SEC = 6.0;
export const DOT_TICK_INTERVAL_SEC = 1.0;
export const MAX_DOT_DAMAGE_PER_TICK = 160;

/**
 * Resolve as 10 reações elementais (+ Estilhaço em alvos Congelados)
 * entre uma aura elemental existente no mob e o elemento recém-aplicado.
 */
export function resolveElementalReaction(
  existing: ElementType | null | undefined,
  incoming: ElementType,
  poisonStacks: number = 0,
  isFrozen: boolean = false,
  environmentalMedium?: EnvironmentalMedium | null
): ElementalReactionResult | null {
  // Patch 5.5 (TAREFA 14): Interações Elementais no Ambiente (water + lightning / fire + gas)
  if (environmentalMedium) {
    const envReaction = resolveEnvironmentalInteraction(environmentalMedium, incoming);
    if (envReaction) {
      return {
        id: envReaction.id,
        namePt: envReaction.namePt,
        nameEn: envReaction.nameEn,
        name: envReaction.name,
        icon: envReaction.icon,
        color: envReaction.color,
        damageMultiplier: envReaction.damageMultiplier,
        bonusDamage: envReaction.bonusDamage,
        consumesAura: true,
        aoeRadius: envReaction.aoeRadius,
        aoeDamageRatio: envReaction.aoeDamageRatio,
        chainTargets: envReaction.chainTargets,
        chainRadius: envReaction.chainRadius,
        chainDamageRatio: envReaction.chainDamageRatio,
        knockbackTiles: envReaction.knockbackTiles,
      };
    }
  }

  // Estilhaço (Terra contra alvo Congelado -> 2.0x mesmo que a aura tenha sido consumida pelo Congelamento)
  if (incoming === 'earth' && isFrozen) {
    return {
      id: 'shatter',
      namePt: 'Estilhaço',
      nameEn: 'Shatter',
      name: 'ESTILHAÇO',
      icon: '💥🧊',
      color: '#67e8f9',
      damageMultiplier: 2.0,
      bonusDamage: 0,
      consumesAura: true,
      isShatter: true,
    };
  }

  if (!existing || existing === incoming) {
    return null;
  }

  const hasPair = (a: ElementType, b: ElementType) =>
    (existing === a && incoming === b) || (existing === b && incoming === a);

  // 1. fire + water -> Vaporização (1.6x)
  if (hasPair('fire', 'water')) {
    return {
      id: 'vaporize',
      namePt: 'Vaporização',
      nameEn: 'Vaporize',
      name: 'VAPORIZAÇÃO',
      icon: '💨',
      color: '#38bdf8',
      damageMultiplier: 1.6,
      bonusDamage: 0,
      consumesAura: true,
    };
  }

  // 2. fire + ice -> Derretimento (1.8x)
  if (hasPair('fire', 'ice')) {
    return {
      id: 'melt',
      namePt: 'Derretimento',
      nameEn: 'Melt',
      name: 'DERRETIMENTO',
      icon: '🌋',
      color: '#fb923c',
      damageMultiplier: 1.8,
      bonusDamage: 0,
      consumesAura: true,
    };
  }

  // 3. fire + lightning -> Sobrecarga (AoE 2.5 + knockback)
  if (hasPair('fire', 'lightning')) {
    return {
      id: 'overload',
      namePt: 'Sobrecarga',
      nameEn: 'Overload',
      name: 'SOBRECARGA',
      icon: '💥',
      color: '#f43f5e',
      damageMultiplier: 1.25,
      bonusDamage: 12,
      consumesAura: true,
      aoeRadius: 2.5,
      aoeDamageRatio: 0.85,
      knockbackTiles: 2,
    };
  }

  // 4. fire + poison -> Combustão Tóxica (explode acúmulos de veneno)
  if (hasPair('fire', 'poison')) {
    const safeStacks = Math.max(1, Math.min(MAX_POISON_STACKS, Math.floor(poisonStacks) || 1));
    return {
      id: 'toxic_combustion',
      namePt: 'Combustão Tóxica',
      nameEn: 'Toxic Combustion',
      name: 'COMBUSTÃO TÓXICA',
      icon: '🔥☠️',
      color: '#a3e635',
      damageMultiplier: 1.35 + safeStacks * 0.15,
      bonusDamage: safeStacks * 10,
      consumesAura: true,
      consumePoisonStacks: true,
      aoeRadius: 2.5,
      aoeDamageRatio: 0.7,
    };
  }

  // 5. water + ice -> Congelamento (2.2s mob / slow 50% boss)
  if (hasPair('water', 'ice')) {
    return {
      id: 'freeze',
      namePt: 'Congelamento',
      nameEn: 'Freeze',
      name: 'CONGELAMENTO',
      icon: '🧊',
      color: '#67e8f9',
      damageMultiplier: 1.15,
      bonusDamage: 6,
      consumesAura: true,
      freezeSecMob: 2.2,
      bossSlowPct: 0.5,
      bossSlowSec: 3.5,
    };
  }

  // 6. water + lightning -> Eletrificado (salta até 3 mobs)
  if (hasPair('water', 'lightning')) {
    return {
      id: 'electrified',
      namePt: 'Eletrificado',
      nameEn: 'Electrified',
      name: 'ELETRIFICADO',
      icon: '⚡💧',
      color: '#c084fc',
      damageMultiplier: 1.2,
      bonusDamage: 8,
      consumesAura: true,
      chainTargets: 3,
      chainRadius: 4.0,
      chainDamageRatio: 0.6,
    };
  }

  // 7. ice + lightning -> Supercondutor (AoE + -40% defesa por 6s)
  if (hasPair('ice', 'lightning')) {
    return {
      id: 'superconduct',
      namePt: 'Supercondutor',
      nameEn: 'Superconduct',
      name: 'SUPERCONDUTOR',
      icon: '❄️⚡',
      color: '#818cf8',
      damageMultiplier: 1.2,
      bonusDamage: 8,
      consumesAura: true,
      aoeRadius: 2.5,
      aoeDamageRatio: 0.65,
      defenseDebuffPct: 0.4,
      defenseDebuffSec: 6.0,
    };
  }

  // 8. water + poison -> Contágio (espalha veneno)
  if (hasPair('water', 'poison')) {
    return {
      id: 'contagion',
      namePt: 'Contágio',
      nameEn: 'Contagion',
      name: 'CONTÁGIO',
      icon: '💧☠️',
      color: '#4ade80',
      damageMultiplier: 1.15,
      bonusDamage: 6,
      consumesAura: true,
      spreadPoisonRadius: 3.2,
      aoeRadius: 3.2,
      aoeDamageRatio: 0.35,
    };
  }

  // 9. air + qualquer -> Redemoinho (espalha elemento em 3 tiles)
  if (incoming === 'air' || existing === 'air') {
    const absorbed = incoming === 'air' ? existing : incoming;
    return {
      id: 'swirl',
      namePt: `Redemoinho (${ELEMENT_META[absorbed].namePt})`,
      nameEn: `Swirl (${ELEMENT_META[absorbed].nameEn})`,
      name: `REDEMOINHO (${ELEMENT_META[absorbed].shortLabel})`,
      icon: '🌪️',
      color: '#2dd4bf',
      damageMultiplier: 1.25,
      bonusDamage: 8,
      consumesAura: true,
      aoeRadius: 3.0,
      swirlRadius: 3.0,
      aoeDamageRatio: 0.7,
      swirlSpreadElement: absorbed,
    };
  }

  // 10. earth + qualquer -> Cristalização (+15% MaxHP escudo)
  if (incoming === 'earth' || existing === 'earth') {
    return {
      id: 'crystallize',
      namePt: 'Cristalização',
      nameEn: 'Crystallize',
      name: 'CRISTALIZAÇÃO',
      icon: '🪨🛡️',
      color: '#facc15',
      damageMultiplier: 1.15,
      bonusDamage: 6,
      consumesAura: true,
      shieldMaxHpPct: 0.15,
      shieldDurationSec: 10.0,
    };
  }

  return null;
}

/**
 * Infere afinidade elemental opcional a partir do ID de uma arma/item equipado.
 */
export function inferWeaponElement(itemId?: string | null): ElementType | null {
  if (!itemId) return null;
  const id = itemId.toLowerCase();
  if (
    id.includes('sunfire') ||
    id.includes('fire') ||
    id.includes('flame') ||
    id.includes('magma') ||
    id.includes('ruby') ||
    id.includes('ember')
  ) {
    return 'fire';
  }
  if (id.includes('frostbite') || id.includes('frost') || id.includes('ice') || id.includes('glac')) {
    return 'ice';
  }
  if (id.includes('water') || id.includes('aqua') || id.includes('hydro') || id.includes('sapphire') || id.includes('tidal')) {
    return 'water';
  }
  if (
    id.includes('rift_blade') ||
    id.includes('thunder') ||
    id.includes('lightning') ||
    id.includes('volt') ||
    id.includes('storm')
  ) {
    return 'lightning';
  }
  if (id.includes('venom') || id.includes('poison') || id.includes('toxic') || id.includes('hydra')) {
    return 'poison';
  }
  if (id.includes('wind') || id.includes('gale') || id.includes('zephyr')) {
    return 'air';
  }
  if (id.includes('earth') || id.includes('stone_hammer') || id.includes('battle_axe') || id.includes('basalt')) {
    return 'earth';
  }
  return null;
}

/**
 * Mapeia o bossElement legado para um dos 7 elementos canônicos.
 */
export function mapBossElementToElementType(bossElement?: string): ElementType | null {
  if (!bossElement) return null;
  if (bossElement === 'fire' || bossElement === 'cataclysm') return 'fire';
  if (bossElement === 'frost') return 'ice';
  if (bossElement === 'poison') return 'poison';
  if (bossElement === 'necrotic') return 'lightning';
  return null;
}

/**
 * Patch 5.5 (TAREFA 14): Interações Elementais no Ambiente.
 * - water + lightning -> Choque em Cadeia (propaga descarga elétrica por corpos d'água até 5 alvos).
 * - fire + gas -> Explosão AoE (detona nuvens de gás tóxico em raio 4.2 com alto dano e knockback).
 */
export function resolveEnvironmentalInteraction(
  medium: EnvironmentalMedium | null | undefined,
  incoming: ElementType
): EnvironmentalInteractionResult | null {
  if (!medium) return null;

  // water + lightning -> Choque em Cadeia
  if (medium === 'water' && incoming === 'lightning') {
    return {
      id: 'water_lightning_chain',
      medium: 'water',
      triggerElement: 'lightning',
      namePt: 'Choque em Cadeia',
      nameEn: 'Chain Shock',
      name: 'CHOQUE EM CADEIA',
      icon: '⚡🌊',
      color: '#38bdf8',
      damageMultiplier: 1.45,
      bonusDamage: 14,
      aoeRadius: 5.5,
      aoeDamageRatio: 0.72,
      chainTargets: 5,
      chainRadius: 5.5,
      chainDamageRatio: 0.72,
    };
  }

  // fire + gas -> Explosão AoE
  if (medium === 'gas' && incoming === 'fire') {
    return {
      id: 'fire_gas_explosion',
      medium: 'gas',
      triggerElement: 'fire',
      namePt: 'Explosão de Gás',
      nameEn: 'Gas Explosion',
      name: 'EXPLOSÃO DE GÁS',
      icon: '💥🔥',
      color: '#f97316',
      damageMultiplier: 1.85,
      bonusDamage: 24,
      aoeRadius: 4.2,
      aoeDamageRatio: 1.0,
      knockbackTiles: 2,
      dissipatesMediumSec: 8.0,
    };
  }

  return null;
}

/**
 * Detecta o meio ambiental (água ou gás tóxico) a partir do ID de tile e contexto do bioma.
 * Compatível com TileType numérico: WATER(4), DEEP_WATER(5), WATERFALL(69), SWAMP_MUD(42), TOXIC_HERB(43).
 */
export function detectEnvironmentalMediumAt(
  tileId: number,
  dungeonBiomeId?: string | null,
  tileY?: number
): EnvironmentalMedium | null {
  if (tileId === 4 || tileId === 5 || tileId === 69) {
    return 'water';
  }
  if (tileId === 42 || tileId === 43) {
    return 'gas';
  }
  if (
    dungeonBiomeId &&
    (dungeonBiomeId === 'poco_pantano' ||
      dungeonBiomeId === 'poco_cripta' ||
      dungeonBiomeId === 'poco_coracao') &&
    typeof tileY === 'number' &&
    tileY >= 12 &&
    tileY % 10 >= 8
  ) {
    return 'gas';
  }
  return null;
}

export interface EnvironmentalTargetRef {
  id: string;
  x: number;
  y: number;
  isWet?: boolean;
}

/**
 * Calcula a propagação de alvos para water + lightning (choque em cadeia)
 * ou fire + gas (explosão AoE radial) sem risco de recursão infinita.
 */
export function computeEnvironmentalReactionHits(
  interaction: EnvironmentalInteractionResult,
  originX: number,
  originY: number,
  baseDamage: number,
  candidates: EnvironmentalTargetRef[],
  excludeId?: string
): Array<{ targetId: string; damage: number; stepIndex: number; knockbackTiles: number }> {
  const safeBase = Math.max(1, Math.round(baseDamage));

  if (interaction.id === 'water_lightning_chain') {
    const maxTargets = interaction.chainTargets ?? 5;
    const radius = interaction.chainRadius ?? 5.5;
    const ratio = interaction.chainDamageRatio ?? 0.72;
    const visited = new Set<string>(excludeId ? [excludeId] : []);
    const hits: Array<{ targetId: string; damage: number; stepIndex: number; knockbackTiles: number }> = [];
    let curX = originX;
    let curY = originY;

    for (let step = 0; step < maxTargets; step++) {
      let best: EnvironmentalTargetRef | null = null;
      let bestScore = Infinity;
      for (const c of candidates) {
        if (visited.has(c.id)) continue;
        const dist = Math.hypot(c.x - curX, c.y - curY);
        if (dist > radius) continue;
        // Prioriza alvos molhados / em contato com água
        const score = c.isWet ? dist * 0.65 : dist;
        if (score < bestScore) {
          bestScore = score;
          best = c;
        }
      }
      if (!best) break;
      visited.add(best.id);
      const decay = Math.pow(0.88, step);
      const wetBonus = best.isWet ? 1.2 : 1.0;
      const dmg = Math.max(
        4,
        Math.round((safeBase * ratio + interaction.bonusDamage * 0.5) * decay * wetBonus)
      );
      hits.push({ targetId: best.id, damage: dmg, stepIndex: step, knockbackTiles: 0 });
      curX = best.x;
      curY = best.y;
    }
    return hits;
  }

  // fire + gas -> Explosão AoE radial
  const radius = interaction.aoeRadius;
  const hits: Array<{ targetId: string; damage: number; stepIndex: number; knockbackTiles: number }> = [];
  for (const c of candidates) {
    if (excludeId && c.id === excludeId) continue;
    const dist = Math.hypot(c.x - originX, c.y - originY);
    if (dist > radius) continue;
    const falloff = Math.max(0.55, 1 - (dist / Math.max(0.5, radius)) * 0.4);
    const dmg = Math.max(
      8,
      Math.round((safeBase * interaction.damageMultiplier + interaction.bonusDamage) * interaction.aoeDamageRatio * falloff)
    );
    hits.push({
      targetId: c.id,
      damage: dmg,
      stepIndex: 0,
      knockbackTiles: interaction.knockbackTiles ?? 2,
    });
  }
  return hits;
}
