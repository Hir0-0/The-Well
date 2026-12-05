/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * questData.ts - Catálogo completo de missões guiadas para o tutorial e sobrevivência.
 * Cobre 100% das mecânicas fundamentais: locomoção, coleta de alimentos/fome, corte de árvores,
 * mineração, confecção nas 7 profissões, combate corpo a corpo, agricultura e exploração de masmorra.
 */

export type QuestCategory = 'tutorial' | 'survival' | 'crafting' | 'exploration' | 'combat';

export interface QuestReward {
  xp?: number;
  copper?: number;
  items?: Array<{ itemId: string; quantity: number }>;
  statPoints?: number;
  description: string;
}

export interface QuestObjective {
  id: string;
  description: string;
  current: number;
  required: number;
  completed: boolean;
}

export interface QuestDefinition {
  id: string;
  title: string;
  chapter: string;
  category: QuestCategory;
  description: string;
  hint: string;
  requiredQuestId?: string;
  objectives: QuestObjective[];
  rewards: QuestReward;
  minZ?: number;
  maxZ?: number;
}

export const INITIAL_QUESTS: QuestDefinition[] = [
  // === CAPÍTULO 1: TUTORIAL RÁPIDO EM PORTO SEGURO (PATCH 5.4) ===
  {
    id: 'quest_1_talk_npc',
    title: 'Conversa com o Herbalista',
    chapter: 'Capítulo 1: Primeiros Passos',
    category: 'tutorial',
    description: 'Bem-vindo a Porto Seguro! Visite Silas Raiz-Verde, o Botânico Curandeiro da vila, para conhecer os suprimentos locais e ervas medicinais.',
    hint: 'Aproxime-se de Silas Raiz-Verde (Herbalista na praça de Porto Seguro) e pressione [E] para conversar.',
    objectives: [
      { id: 'talk_silas', description: 'Fale com Silas Raiz-Verde (Herbalista)', current: 0, required: 1, completed: false }
    ],
    rewards: {
      xp: 35,
      copper: 40,
      description: '+35 XP e 40 Cobre'
    }
  },
  {
    id: 'quest_2_collect_herbs',
    title: 'Colheita de Ervas Silvestres',
    chapter: 'Capítulo 1: Primeiros Passos',
    category: 'survival',
    requiredQuestId: 'quest_1_talk_npc',
    description: 'Ervas Silvestres são a base das poções de cura. Colha 3x Ervas em flores, arbustos, samambaias ou cogumelos ao redor de Porto Seguro.',
    hint: 'Aproxime-se de flores, arbustos ou ervas fora da praça e pressione [E] para colher.',
    objectives: [
      { id: 'collect_herbs', description: 'Colete 3x Ervas Silvestres', current: 0, required: 3, completed: false }
    ],
    rewards: {
      xp: 45,
      copper: 45,
      items: [{ itemId: 'wild_berries', quantity: 4 }],
      description: '+45 XP, 45 Cobre e 4x Bagas Vermelhas'
    }
  },
  {
    id: 'quest_3_equip_weapon',
    title: 'Armado para o Primeiro Combate',
    chapter: 'Capítulo 1: Primeiros Passos',
    category: 'combat',
    requiredQuestId: 'quest_2_collect_herbs',
    description: 'Prepare seu armamento abrindo a Mochila [I] para equipar sua espada e derrote 1 Slime Verdejante nas planícies próximas.',
    hint: 'Pressione [I], clique na sua arma para equipar no slot de combate e use [Tab] ou clique em um Slime para atacar.',
    objectives: [
      { id: 'equip_weapon', description: 'Equipe uma arma no slot de equipamento [I]', current: 0, required: 1, completed: false },
      { id: 'defeat_slime', description: 'Derrote 1 Slime Verdejante', current: 0, required: 1, completed: false }
    ],
    rewards: {
      xp: 55,
      copper: 45,
      items: [{ itemId: 'wild_berries', quantity: 2 }],
      description: '+55 XP, 45 Cobre e 2x Bagas Vermelhas'
    }
  },
  {
    id: 'quest_4_craft_potion',
    title: 'Primeira Poção Alquímica',
    chapter: 'Capítulo 1: Primeiros Passos',
    category: 'crafting',
    requiredQuestId: 'quest_3_equip_weapon',
    description: 'Com ervas e bagas na mochila, abra a Bancada de Ofícios [K] e destile sua primeira Poção de Cura Menor na aba Alquimia.',
    hint: 'Pressione [K], escolha a aba Alquimia e fabrique 1x Poção de Cura Menor (2x Ervas + 2x Bagas).',
    objectives: [
      { id: 'craft_potion', description: 'Fabrique 1x Poção de Cura na Bancada [K]', current: 0, required: 1, completed: false }
    ],
    rewards: {
      xp: 65,
      copper: 50,
      items: [{ itemId: 'dungeon_rope_kit', quantity: 2 }],
      description: '+65 XP, 50 Cobre e 2x Cordas de Escalada'
    }
  },
  {
    id: 'quest_5_descend_well',
    title: 'A Descida ao Poço',
    chapter: 'Capítulo 1: Primeiros Passos',
    category: 'exploration',
    requiredQuestId: 'quest_4_craft_potion',
    description: 'Você dominou os fundamentos! Siga para leste até a Vila da Borda do Poço e desça ao Andar 1 para iniciar sua expedição abissal.',
    hint: 'Consulte o Mapa [M], caminhe para leste até o Poço e pressione [E] na entrada/escada para descer ao Andar 1.',
    objectives: [
      { id: 'descend_well_1', description: 'Desça ao Andar 1 do Poço', current: 0, required: 1, completed: false }
    ],
    rewards: {
      xp: 100,
      copper: 70,
      statPoints: 2,
      description: '+100 XP, 70 Cobre e +2 Pontos de Atributo'
    }
  },

  // === CAPÍTULO 2: OFÍCIO E CONSTRUÇÃO ===
  {
    id: 'quest_6_campfire',
    title: 'Calor Noturno: A Fogueira',
    chapter: 'Capítulo 2: Ofício e Abrigo',
    category: 'crafting',
    requiredQuestId: 'quest_5_descend_well',
    description: 'Durante a noite e madrugada, a temperatura corporal cai vertiginosamente. Construa uma fogueira para aquecer o corpo (+8°C) e duplicar a regeneração de estamina.',
    hint: 'Pressione [B] para abrir o Modo de Construção e escolha Fogueira (requer 3x Madeira + 2x Pedra).',
    objectives: [
      { id: 'build_campfire', description: 'Construa uma Fogueira no terreno', current: 0, required: 1, completed: false }
    ],
    rewards: {
      xp: 60,
      items: [{ itemId: 'wood_log', quantity: 5 }],
      description: '+60 XP de Construção e 5x Toras de Madeira'
    }
  },
  {
    id: 'quest_7_farming',
    title: 'Agricultura de Subsistência',
    chapter: 'Capítulo 2: Ofício e Abrigo',
    category: 'survival',
    requiredQuestId: 'quest_6_campfire',
    description: 'A verdadeira independência de um sobrevivente reside na terra arada. Prepare um canteiro fértil e cultive trigo.',
    hint: 'Pressione [B] para construir um Canteiro de Trigo (ou use a Horta da Vila em X:52, Y:48) e semeie com sementes.',
    objectives: [
      { id: 'harvest_wheat', description: 'Colha 1 feixe de Trigo maduro', current: 0, required: 1, completed: false }
    ],
    rewards: {
      xp: 55,
      items: [{ itemId: 'wheat_seeds', quantity: 4 }],
      description: '+55 XP de Culinária e 4x Sementes de Trigo'
    }
  },
  {
    id: 'quest_8_baking',
    title: 'Pão Caseiro Dourado',
    chapter: 'Capítulo 2: Ofício e Abrigo',
    category: 'crafting',
    requiredQuestId: 'quest_7_farming',
    description: 'O trigo colhido pode ser transformado em pães caseiros deliciosos que recuperam uma grande quantidade de fome e estamina.',
    hint: 'Abra a bancada [K], selecione a aba Culinária e fabrique Pão Caseiro usando o trigo colhido.',
    objectives: [
      { id: 'craft_bread', description: 'Asse 1x Pão Caseiro na aba Culinária', current: 0, required: 1, completed: false }
    ],
    rewards: {
      xp: 65,
      items: [{ itemId: 'bread', quantity: 2 }],
      description: '+65 XP de Culinária e 2x Pães Caseiros'
    }
  },

  // === CAPÍTULO 3: COMBATE, ALQUIMIA E EXPLORAÇÃO ===
  {
    id: 'quest_9_weapon',
    title: 'Armado para o Perigo',
    chapter: 'Capítulo 3: Domínio e Exploração',
    category: 'combat',
    requiredQuestId: 'quest_8_baking',
    description: 'As terras selvagens além das muralhas da vila são povoadas por lobos, goblins e esqueletos. Prepare seu armamento de combate.',
    hint: 'Abra a mochila [I], equipe uma arma (Espada ou Machado) no slot de combate.',
    objectives: [
      { id: 'equip_weapon', description: 'Equipe uma arma no slot de equipamento', current: 0, required: 1, completed: false }
    ],
    rewards: {
      xp: 50,
      items: [{ itemId: 'leather_armor', quantity: 1 }],
      description: '+50 XP de Combate e 1x Peitoral de Couro Protetor'
    }
  },
  {
    id: 'quest_10_combat',
    title: 'Batismo em Batalha',
    chapter: 'Capítulo 3: Domínio e Exploração',
    category: 'combat',
    requiredQuestId: 'quest_9_weapon',
    description: 'Treine seus golpes contra o Boneco de Treino no pátio da vila ou aventure-se contra um Slime selvagem nas planícies.',
    hint: 'Clique no alvo com o mouse para focar a mira de combate (ou use Tab para mirar no monstro mais próximo).',
    objectives: [
      { id: 'defeat_mob', description: 'Derrote 1 alvo ou criatura em combate', current: 0, required: 1, completed: false }
    ],
    rewards: {
      xp: 80,
      items: [{ itemId: 'iron_ore', quantity: 3 }],
      description: '+80 XP de Combate e 3x Minérios de Ferro'
    }
  },
  {
    id: 'quest_11_alchemy',
    title: 'A Botica do Alquimista',
    chapter: 'Capítulo 3: Domínio e Exploração',
    category: 'crafting',
    requiredQuestId: 'quest_10_combat',
    description: 'Ferimentos de combate podem ser curados instantaneamente com elixires alquímicos. Fabrique sua primeira poção de vida.',
    hint: 'Abra a bancada [K], acesse a aba Alquimia e destile uma Poção de Vida Pequena.',
    objectives: [
      { id: 'craft_potion', description: 'Fabrique 1x Poção de Vida na Alquimia', current: 0, required: 1, completed: false }
    ],
    rewards: {
      xp: 75,
      items: [{ itemId: 'healing_potion_minor', quantity: 1 }],
      description: '+75 XP de Alquimia e 1x Poção de Vida Pequena bônus'
    }
  },
  {
    id: 'quest_12_crypt',
    title: 'Expedição à Cripta dos Antigos',
    chapter: 'Capítulo 3: Domínio e Exploração',
    category: 'exploration',
    requiredQuestId: 'quest_11_alchemy',
    description: 'Ao norte da vila, além do grande rio e das montanhas, fica a Cripta dos Antigos (X:50, Y:15). Aventure-se nas terras bravias e prove que sobreviveu aos 10 dias.',
    hint: 'Pressione [M] para consultar o mapa mundi e caminhe para o norte até cruzar a coordenada Y <= 30.',
    objectives: [
      { id: 'reach_north', description: 'Alcance as Terras Selvagens do Norte (Y <= 30)', current: 0, required: 1, completed: false }
    ],
    rewards: {
      xp: 150,
      statPoints: 5,
      description: '+150 XP Geral, 5 Pontos de Atributos Livres e Título de Guardião'
    }
  }
];
