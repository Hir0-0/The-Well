// ============================================================================
// TIBIA SURVIVAL 2D - SISTEMA DE FACÇÕES CANÔNICAS (PATCH 1.2 ETAPA C)
// 5 Grandes Facções + 10 Médias Facções
// Raça, Bioma Predominante, Filosofia, Religião, Líder e Matriz de Relações
// ============================================================================

export type DiplomaticRelation = 'allied' | 'friendly' | 'neutral' | 'rival' | 'war';
export type FactionCategory = 'major' | 'minor';

export interface FactionDefinition {
  id: string;
  name: string;
  shortName: string;
  category: FactionCategory;
  race: string;
  primaryBiome: string;
  zLevelPreference: string;
  philosophy: string;
  religion: string;
  leader: string;
  description: string;
  color: string;
  bannerIcon: string;
  initialRelations: Record<string, DiplomaticRelation>;
}

export const FACTIONS: Record<string, FactionDefinition> = {
  // ══════════════════════════════════════════════════════════════════════════
  // AS 5 GRANDES FACÇÕES DO CONTINENTE
  // ══════════════════════════════════════════════════════════════════════════
  faction_porto_seguro: {
    id: 'faction_porto_seguro',
    name: 'Ordem de Porto Seguro',
    shortName: 'Porto Seguro',
    category: 'major',
    race: 'Humanos',
    primaryBiome: 'Costas & Planícies Centrais',
    zLevelPreference: 'Z = 0 (Superfície)',
    philosophy: 'Ordem civil, comércio justo, colonização pacífica e defesa mútua.',
    religion: 'Fé na Luz Solar e nos Faróis Guias',
    leader: 'Grão-Mestre Valerius o Justo',
    description: 'A fundação da civilização no continente de Porto Seguro. Mantêm as muralhas, as patrulhas e as leis mercantis da capital.',
    color: '#3b82f6',
    bannerIcon: '🏰',
    initialRelations: {
      faction_ferro_rubro: 'allied',
      faction_druidas_nevoeiro: 'friendly',
      faction_sol_dourado: 'friendly',
      faction_cinzas_arcanas: 'neutral',
      faction_corsarios_marfim: 'war',
      faction_cultistas_abismo: 'war',
      faction_sindicato_ladroes: 'rival',
    },
  },

  faction_ferro_rubro: {
    id: 'faction_ferro_rubro',
    name: 'Clã do Ferro Rubro',
    shortName: 'Ferro Rubro',
    category: 'major',
    race: 'Anões das Montanhas',
    primaryBiome: 'Montanhas & Subsolo',
    zLevelPreference: 'Z ≤ 0 e Z > 0 (Picos e Minas)',
    philosophy: 'Honra forjada no fogo, maestria em metalurgia e defesa inabalável das jazidas ancestrais.',
    religion: 'Culto aos Ancestrais da Rocha e ao Deus da Forja Torag',
    leader: 'Alto-Rei Thorgar Barba-de-Carvão',
    description: 'Mestres inigualáveis de mineração e forja. Fornecem o melhor aço, armaduras pesadas e maquinários para as capitais vizinhas.',
    color: '#ef4444',
    bannerIcon: '⚒',
    initialRelations: {
      faction_porto_seguro: 'allied',
      faction_mineiros_profundos: 'friendly',
      faction_druidas_nevoeiro: 'neutral',
      faction_cinzas_arcanas: 'rival',
      faction_cultistas_abismo: 'war',
    },
  },

  faction_druidas_nevoeiro: {
    id: 'faction_druidas_nevoeiro',
    name: 'Círculo Esmeralda dos Druidas',
    shortName: 'Círculo Esmeralda',
    category: 'major',
    race: 'Elfos Silvestres & Guardiões',
    primaryBiome: 'Florestas Ancestrais & Bosques',
    zLevelPreference: 'Z = 0 (Cúpulas Verdes)',
    philosophy: 'Harmonia absoluta com a flora, ciclos da seiva e repúdio à exploração predatória da mata.',
    religion: 'Culto à Deusa Mãe da Seiva e Espíritos da Terra',
    leader: 'Arquidruida Thalorien Folha-de-Orvalho',
    description: 'Guardiões das matas profundas. Dominam ervas místicas, agricultura mágica e feitiços primordiais da terra.',
    color: '#10b981',
    bannerIcon: '🍃',
    initialRelations: {
      faction_porto_seguro: 'friendly',
      faction_cacadores_selva: 'friendly',
      faction_ferro_rubro: 'neutral',
      faction_cinzas_arcanas: 'war',
      faction_sol_dourado: 'neutral',
    },
  },

  faction_sol_dourado: {
    id: 'faction_sol_dourado',
    name: 'Sultões do Oásis Dourado',
    shortName: 'Oásis Dourado',
    category: 'major',
    race: 'Humanos Nômades & Mercadores',
    primaryBiome: 'Desertos, Dunas & Oásis',
    zLevelPreference: 'Z = 0 (Rotas Caravaneiras)',
    philosophy: 'Mercantilismo sagrado: onde há comércio e água pura, há paz duradoura e prosperidade.',
    religion: 'Culto ao Sol Radiante e aos Rios Celestiais',
    leader: 'Grão-Vizir Malik Al-Mansur',
    description: 'Comandantes das caravanas mais ricas do mundo. Financiam rotas, compram especiarias raras e emprestam moedas de ouro a reis.',
    color: '#f59e0b',
    bannerIcon: '☀️',
    initialRelations: {
      faction_porto_seguro: 'friendly',
      faction_corsarios_marfim: 'neutral',
      faction_nomades_vento: 'friendly',
      faction_cinzas_arcanas: 'neutral',
      faction_sindicato_ladroes: 'rival',
    },
  },

  faction_cinzas_arcanas: {
    id: 'faction_cinzas_arcanas',
    name: 'Corte dos Magos de Cinzas',
    shortName: 'Magos de Cinzas',
    category: 'major',
    race: 'Altos Elfos & Arquimagos',
    primaryBiome: 'Picos Gelados & Terras Vulcânicas',
    zLevelPreference: 'Z > 0 (Torres Elevadas)',
    philosophy: 'O conhecimento arcano puro supera quaisquer leis morais ou limites naturais.',
    religion: 'Ordem Racional da Centelha Primordial',
    leader: 'Magíster Archon Vaelith',
    description: 'Confraria de eruditos arcanos que manipulam o éter, alquimia proibida e runas de destruição massiva.',
    color: '#8b5cf6',
    bannerIcon: '🔮',
    initialRelations: {
      faction_druidas_nevoeiro: 'war',
      faction_ferro_rubro: 'rival',
      faction_alquimistas_radicais: 'friendly',
      faction_porto_seguro: 'neutral',
      faction_cultistas_abismo: 'rival',
    },
  },

  // ══════════════════════════════════════════════════════════════════════════
  // AS 10 MÉDIAS FACÇÕES E GUILDAS REGIONAIS
  // ══════════════════════════════════════════════════════════════════════════
  faction_corsarios_marfim: {
    id: 'faction_corsarios_marfim',
    name: 'Corsários da Costa de Marfim',
    shortName: 'Corsários de Marfim',
    category: 'minor',
    race: 'Mistos (Marinheiros e Renegados)',
    primaryBiome: 'Arquipélagos & Ilhas Costeiras',
    zLevelPreference: 'Z = 0 (Águas e Enseadas)',
    philosophy: 'Liberdade absoluta nas marés, pilhagem de caravanas marítimas e fraternidade entre renegados.',
    religion: 'Culto ao Leviatã das Profundezas',
    leader: 'Capitã Morgana "Olho-de-Ágata"',
    description: 'Bando de piratas e contrabandistas que controlam rotas litorâneas e compram mercadorias ilegais.',
    color: '#06b6d4',
    bannerIcon: '⚓',
    initialRelations: {
      faction_porto_seguro: 'war',
      faction_sol_dourado: 'neutral',
      faction_sindicato_ladroes: 'friendly',
    },
  },

  faction_cavaleiros_aurora: {
    id: 'faction_cavaleiros_aurora',
    name: 'Vanguarda da Aurora Sagrada',
    shortName: 'Vanguarda da Aurora',
    category: 'minor',
    race: 'Humanos Paladinos',
    primaryBiome: 'Planícies & Clareiras',
    zLevelPreference: 'Z = 0 (Fortalezas)',
    philosophy: 'Extermínio de mortos-vivos, demônios e proteção implacável de peregrinos indefesos.',
    religion: 'Igreja da Primeira Alvorada',
    leader: 'Comandante Aurelia Luminosa',
    description: 'Guerreiros sagrados que caçam feras corrompidas durante o crepúsculo e purificam santuários.',
    color: '#eab308',
    bannerIcon: '🛡',
    initialRelations: {
      faction_porto_seguro: 'allied',
      faction_cultistas_abismo: 'war',
      faction_sindicato_ladroes: 'war',
    },
  },

  faction_mineiros_profundos: {
    id: 'faction_mineiros_profundos',
    name: 'Guilda dos Escavadores Sombrios',
    shortName: 'Escavadores Sombrios',
    category: 'minor',
    race: 'Anões & Mineiros Resistentes',
    primaryBiome: 'Cavernas Subterrâneas e Minas',
    zLevelPreference: 'Z = -2 a Z = -1 (Profundezas)',
    philosophy: 'O valor da vida reside no metal extraído do abismo mais escuro do mundo.',
    religion: 'Culto ao Coração de Basalto',
    leader: 'Mestre-Escavador Brokk Martelada',
    description: 'Trabalhadores implacáveis que escavam onde ninguém ousa entrar. Ricos em pedras preciosas e ferro bruto.',
    color: '#78716c',
    bannerIcon: '⛏',
    initialRelations: {
      faction_ferro_rubro: 'friendly',
      faction_cultistas_abismo: 'war',
      faction_porto_seguro: 'neutral',
    },
  },

  faction_guardioes_pantano: {
    id: 'faction_guardioes_pantano',
    name: 'Clã dos Sapadores do Pântano',
    shortName: 'Sapadores do Pântano',
    category: 'minor',
    race: 'Homens-Lagarto & Povo das Águas',
    primaryBiome: 'Pântanos Nebulosos & Charcos',
    zLevelPreference: 'Z = 0 (Lodaçais)',
    philosophy: 'Sobrevivência do mais adaptado e defesa territorial feroz dos brejos sagrados.',
    religion: 'Espíritos Ancestrais dos Anfíbios',
    leader: 'Xamã Krazz Escama-Cinza',
    description: 'Tribo antiga do pântano mestre em venenos, ervas de atordoamento e emboscadas com zarabatanas.',
    color: '#84cc16',
    bannerIcon: '🦎',
    initialRelations: {
      faction_druidas_nevoeiro: 'neutral',
      faction_porto_seguro: 'rival',
      faction_alquimistas_radicais: 'friendly',
    },
  },

  faction_nomades_vento: {
    id: 'faction_nomades_vento',
    name: 'Cavaleiros do Vento Uivante',
    shortName: 'Cavaleiros do Vento',
    category: 'minor',
    race: 'Humanos Nômades das Estepes',
    primaryBiome: 'Campos Abertos & Pradarias',
    zLevelPreference: 'Z = 0 (Planícies)',
    philosophy: 'Velocidade, arcos longos e a liberdade de cavalgar onde as muralhas não existem.',
    religion: 'Espírito dos Quatro Ventos',
    leader: 'Senhora do Arco Suraia',
    description: 'Arqueiros nômades exímios. Oferecem proteção rápida a caravanas que cruzam as planícies selvagens.',
    color: '#a855f7',
    bannerIcon: '🏹',
    initialRelations: {
      faction_sol_dourado: 'friendly',
      faction_cacadores_selva: 'friendly',
      faction_porto_seguro: 'neutral',
    },
  },

  faction_eremitas_gelo: {
    id: 'faction_eremitas_gelo',
    name: 'Eremitas da Montanha Congelada',
    shortName: 'Eremitas do Gelo',
    category: 'minor',
    race: 'Monges Humanos & Gigantes Pacíficos',
    primaryBiome: 'Picos Glaciais & Tundras',
    zLevelPreference: 'Z = +1 a Z = +2 (Platôs Glaciais)',
    philosophy: 'Ascetismo, meditação no frio extremo e contemplação do silêncio eterno.',
    religion: 'Doutrina da Geada Silenciosa',
    leader: 'Monge Ancião Kaelen',
    description: 'Monges pacíficos que vivem em mosteiros nas altitudes. Guardam ervas raras de gelo e chás fortificantes.',
    color: '#38bdf8',
    bannerIcon: '❄',
    initialRelations: {
      faction_porto_seguro: 'neutral',
      faction_druidas_nevoeiro: 'friendly',
      faction_cinzas_arcanas: 'neutral',
    },
  },

  faction_sindicato_ladroes: {
    id: 'faction_sindicato_ladroes',
    name: 'Sindicato dos Olhos Noturnos',
    shortName: 'Olhos Noturnos',
    category: 'minor',
    race: 'Ladrões e Espiões Urbanos',
    primaryBiome: 'Ruínas, Becos & Subsolos Urbanos',
    zLevelPreference: 'Z = -1 (Esgotos e Criptas)',
    philosophy: 'Toda informação tem um preço; todo cofre possui uma fechadura vulnerável.',
    religion: 'Sem religião formal; oferendas à Dama da Sombra',
    leader: 'A Sombra Silenciosa (Mestre Oculto)',
    description: 'Rede subterrânea de espiões, informantes e batedores de carteira com agentes em cada metrópole.',
    color: '#64748b',
    bannerIcon: '🗡',
    initialRelations: {
      faction_porto_seguro: 'rival',
      faction_corsarios_marfim: 'friendly',
      faction_cavaleiros_aurora: 'war',
      faction_sol_dourado: 'rival',
    },
  },

  faction_alquimistas_radicais: {
    id: 'faction_alquimistas_radicais',
    name: 'Sociedade dos Transmutadores',
    shortName: 'Transmutadores',
    category: 'minor',
    race: 'Alquimistas & Pesquisadores Renegados',
    primaryBiome: 'Vilas Isoladas & Pântanos',
    zLevelPreference: 'Z = 0 (Laboratórios Secretos)',
    philosophy: 'A mutação da matéria é o próximo degrau da evolução dos mortais.',
    religion: 'Culto à Pedra Filosofal',
    leader: 'Doutora Helga Van-Krauss',
    description: 'Pesquisadores audaciosos que fabricam elixires voláteis, pólvora e catalisadores proibidos pela capital.',
    color: '#d946ef',
    bannerIcon: '⚗',
    initialRelations: {
      faction_cinzas_arcanas: 'friendly',
      faction_guardioes_pantano: 'friendly',
      faction_porto_seguro: 'rival',
    },
  },

  faction_cacadores_selva: {
    id: 'faction_cacadores_selva',
    name: 'Irmandade dos Rastreadores',
    shortName: 'Rastreadores da Selva',
    category: 'minor',
    race: 'Caçadores Mistos & Homens-Fera',
    primaryBiome: 'Florestas Densas & Selvas Tropicais',
    zLevelPreference: 'Z = 0 (Acampamentos Móveis)',
    philosophy: 'O respeito à presa e a honra da caçada sustentam a sobrevivência da matilha.',
    religion: 'Espírito do Lobo Primordial',
    leader: 'Mestre-Rastreador Vorn Garras-de-Aço',
    description: 'Caçadores de monstros gigantes e coletores de couros reforçados, dentes de feras e venenos paralisantes.',
    color: '#ca8a04',
    bannerIcon: '🐺',
    initialRelations: {
      faction_druidas_nevoeiro: 'friendly',
      faction_nomades_vento: 'friendly',
      faction_porto_seguro: 'neutral',
    },
  },

  faction_cultistas_abismo: {
    id: 'faction_cultistas_abismo',
    name: 'Pacto dos Sussurros do Abismo',
    shortName: 'Sussurros do Abismo',
    category: 'minor',
    race: 'Fanáticos Corrompidos & Cultistas',
    primaryBiome: 'Fendas Abissais & Criptas Profundas',
    zLevelPreference: 'Z ≤ -2 (Abismo Escuro)',
    philosophy: 'A entropia e o vazio primordial consumirão toda a criação sobre a superfície.',
    religion: 'Adoração aos Antigos Deuses Adormecidos',
    leader: 'Alto-Sacerdote Malakor o Cego',
    description: 'Seita sinistra nas profundezas de Z=-3. Extremamente hostis a qualquer forasteiro que desça suas escadarias.',
    color: '#4c1d95',
    bannerIcon: '👁',
    initialRelations: {
      faction_porto_seguro: 'war',
      faction_ferro_rubro: 'war',
      faction_cavaleiros_aurora: 'war',
      faction_mineiros_profundos: 'war',
      faction_cinzas_arcanas: 'rival',
    },
  },
};

export interface PlayerReputationTier {
  name: string;
  min: number;
  max: number;
  color: string;
  textColor: string;
  priceModifier: number; // 0.80 = -20% desconto, 1.15 = +15% taxa
  attitude: 'hostile' | 'suspicious' | 'neutral' | 'friendly' | 'exalted';
  canTrade: boolean;
  badge: string;
}

export const REPUTATION_TIERS: PlayerReputationTier[] = [
  {
    name: 'Exaltado / Herói',
    min: 75,
    max: 100,
    color: '#facc15',
    textColor: 'text-yellow-400',
    priceModifier: 0.80, // -20% desconto em compras, +15% na venda
    attitude: 'exalted',
    canTrade: true,
    badge: '👑 EXALTADO (-20% Preço)',
  },
  {
    name: 'Amigável',
    min: 25,
    max: 74,
    color: '#38bdf8',
    textColor: 'text-sky-400',
    priceModifier: 0.90, // -10% desconto
    attitude: 'friendly',
    canTrade: true,
    badge: '🤝 AMIGÁVEL (-10% Preço)',
  },
  {
    name: 'Neutro',
    min: -24,
    max: 24,
    color: '#94a3b8',
    textColor: 'text-neutral-400',
    priceModifier: 1.00, // Preço padrão
    attitude: 'neutral',
    canTrade: true,
    badge: '⚖ NEUTRO (Preço Normal)',
  },
  {
    name: 'Desconfiado',
    min: -49,
    max: -25,
    color: '#fb923c',
    textColor: 'text-orange-400',
    priceModifier: 1.20, // +20% sobretaxa
    attitude: 'suspicious',
    canTrade: true,
    badge: '⚠ DESCONFIADO (+20% Preço)',
  },
  {
    name: 'Hostil / Inimigo',
    min: -100,
    max: -50,
    color: '#ef4444',
    textColor: 'text-rose-500',
    priceModifier: 2.00,
    attitude: 'hostile',
    canTrade: false,
    badge: '⚔ HOSTIL (Comércio Recusado)',
  },
];

export function getReputationTier(reputation: number): PlayerReputationTier {
  const clamped = Math.max(-100, Math.min(100, reputation));
  for (const tier of REPUTATION_TIERS) {
    if (clamped >= tier.min && clamped <= tier.max) {
      return tier;
    }
  }
  return REPUTATION_TIERS[2]; // Neutro
}
