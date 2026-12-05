/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * caravanData.ts - Catálogo data-driven de contratos de caravana comercial e missões de facção.
 * Conecta assentamentos canônicos e procedurais através de rotas de risco e recompensas substanciais.
 */

export type CaravanRiskLevel = 'baixo' | 'médio' | 'alto' | 'extremo';

export interface CaravanContract {
  id: string;
  title: string;
  factionId: string; // Facção contratante / originária
  targetFactionId: string; // Facção do assentamento de destino
  originSettlementId: string;
  destinationSettlementId: string;
  destinationName: string;
  destX: number;
  destY: number;
  destZ: number;
  cargoName: string;
  cargoWeightKg: number;
  cargoDescription: string;
  riskLevel: CaravanRiskLevel;
  rewardCopper: number; // Total pago em moedas de cobre (convertidas em prata/ouro automaticamente)
  rewardReputation: number; // Reputação ganha com a facção de destino (+15 a +30)
  prosperityBonus: number; // Prosperidade acrescentada ao assentamento de destino (+8% a +15%)
  loreSnippet: string;
  icon: string;
  minPlayerLevel?: number;
  minReputation?: number;
  // Patch 3.0 Etapa E.3: Contratos de escolta dentro de andares específicos de O Poço
  destWellId?: string;
  destDungeonFloor?: number;
}

export interface ActiveCaravanState {
  contract: CaravanContract;
  cargoHealth: number; // 0 a 100% de integridade da carga
  acceptedAtTimeSec: number;
  ambushTimerSec: number;
  distanceAtStart: number;
  isEscorted?: boolean; // Escolta pessoal com bônus de pagamento e reputação (Patch 1.3 - Etapa C)
}

export interface FactionMission {
  id: string;
  factionId: string;
  title: string;
  description: string;
  requiredItemId?: string;
  requiredItemQty?: number;
  requiredMobId?: string;
  requiredMobQty?: number;
  rewardCopper: number;
  rewardReputation: number;
  hint: string;
}

// Contratos de Caravana Canônicos entre as Cidades do Mundo
export const CANONICAL_CARAVANS: CaravanContract[] = [
  {
    id: 'caravan_porto_to_grimhold',
    title: 'Caravana de Lingotes para a Forja Rubra',
    factionId: 'faction_porto_seguro',
    targetFactionId: 'faction_ferro_rubro',
    originSettlementId: 'settlement_porto_seguro',
    destinationSettlementId: 'settlement_grimhold',
    destinationName: 'Grimhold (Bastião de Basalto)',
    destX: 146,
    destY: 42,
    destZ: 0,
    cargoName: 'Engradado de Ferramentas Navais e Provisões',
    cargoWeightKg: 18,
    cargoDescription: 'Ferramentas de aço forjado e mantimentos secos encomendados pelos mineiros e ferreiros de Grimhold.',
    riskLevel: 'médio',
    rewardCopper: 350, // 3 Pratas e 50 Cobres
    rewardReputation: 20,
    prosperityBonus: 10,
    loreSnippet: 'Os mineiros de ferro de Grimhold pagam regiamente por mantimentos costeiros frescos.',
    icon: '⚒️',
    minReputation: -20,
  },
  {
    id: 'caravan_grimhold_to_porto',
    title: 'Envio de Minérios Nobres da Cripta',
    factionId: 'faction_ferro_rubro',
    targetFactionId: 'faction_porto_seguro',
    originSettlementId: 'settlement_grimhold',
    destinationSettlementId: 'settlement_porto_seguro',
    destinationName: 'Porto Seguro (Capital Portuária)',
    destX: 48,
    destY: 50,
    destZ: 0,
    cargoName: 'Baú Pesado de Minérios de Basalto e Ferro',
    cargoWeightKg: 24,
    cargoDescription: 'Pedras raras e ferro de alta pureza extraídos das fendas vulcânicas de Grimhold.',
    riskLevel: 'médio',
    rewardCopper: 400, // 4 Pratas
    rewardReputation: 18,
    prosperityBonus: 8,
    loreSnippet: 'Os artífices de Porto Seguro necessitam desesperadamente de ferro novo para reforçar as muralhas.',
    icon: '🛡️',
    minReputation: -20,
  },
  {
    id: 'caravan_porto_to_aethelgard',
    title: 'Caravana Sagrada para o Bosque dos Druidas',
    factionId: 'faction_porto_seguro',
    targetFactionId: 'faction_druidas_nevoeiro',
    originSettlementId: 'settlement_porto_seguro',
    destinationSettlementId: 'settlement_aethelgard',
    destinationName: 'Aethelgard (Refúgio Esmeralda)',
    destX: 52,
    destY: 148,
    destZ: 0,
    cargoName: 'Fardos de Tecido e Sementes Tratadas',
    cargoWeightKg: 14,
    cargoDescription: 'Vestes de linho, sal marinho e grãos selecionados para os cultivadores de Aethelgard.',
    riskLevel: 'baixo',
    rewardCopper: 280,
    rewardReputation: 22,
    prosperityBonus: 12,
    loreSnippet: 'Uma rota tranquila pelas planícies, embora salteadores oportunistas vigiem os bosques.',
    icon: '🌿',
    minReputation: -30,
  },
  {
    id: 'caravan_aethelgard_to_alzahra',
    title: 'Expedição das Dunas para o Sultanato',
    factionId: 'faction_druidas_nevoeiro',
    targetFactionId: 'faction_sol_dourado',
    originSettlementId: 'settlement_aethelgard',
    destinationSettlementId: 'settlement_al_zahra',
    destinationName: 'Al-Zahra (Oásis da Seda)',
    destX: 154,
    destY: 152,
    destZ: 0,
    cargoName: 'Filtros de Ervas Medicinais e Bálsamos de Seiva',
    cargoWeightKg: 16,
    cargoDescription: 'Unguentos refrescantes vitais para os mercadores que enfrentam o sol inclemente do deserto.',
    riskLevel: 'alto',
    rewardCopper: 650, // 6 Pratas e 50 Cobres
    rewardReputation: 25,
    prosperityBonus: 14,
    loreSnippet: 'Atravessar o calor escaldante atrai incursores do deserto que cobiçam remédios e água.',
    icon: '☀️',
    minReputation: -10,
  },
  {
    id: 'caravan_porto_to_khazdrak',
    title: 'Descida Subterrânea para a Cidadela Anã',
    factionId: 'faction_porto_seguro',
    targetFactionId: 'faction_escavadores_sombrios',
    originSettlementId: 'settlement_porto_seguro',
    destinationSettlementId: 'settlement_khaz_drak',
    destinationName: 'Khaz-Drak (Cidadela dos Abismos)',
    destX: 146,
    destY: 44,
    destZ: -1,
    cargoName: 'Barris de Óleo de Iluminação e Pão Duro',
    cargoWeightKg: 22,
    cargoDescription: 'Óleo para tochas subterrâneas e alimentos imperecíveis para os guardiões das cavernas escuras.',
    riskLevel: 'extremo',
    rewardCopper: 950, // Quase 1 Moeda de Ouro!
    rewardReputation: 30,
    prosperityBonus: 15,
    loreSnippet: 'Requer descer as escadas da Cripta dos Antigos até a camada Z=-1. Esqueletos e ladrões patrulham as trevas.',
    icon: '💎',
    minReputation: 0,
  },
  {
    id: 'caravan_alzahra_to_corsairs',
    title: 'Contrato das Areias para a Enseada Pirata',
    factionId: 'faction_sol_dourado',
    targetFactionId: 'faction_corsarios_costa',
    originSettlementId: 'settlement_al_zahra',
    destinationSettlementId: 'settlement_corsairs_cove',
    destinationName: 'Enseada dos Corsários',
    destX: -46,
    destY: 52,
    destZ: 0,
    cargoName: 'Baú Oculto de Especiarias e Ouro Falso',
    cargoWeightKg: 20,
    cargoDescription: 'Cargas valiosas que os bucaneiros da costa pretendem contrabandear pelos mares livres.',
    riskLevel: 'alto',
    rewardCopper: 700,
    rewardReputation: 25,
    prosperityBonus: 12,
    loreSnippet: 'Uma rota perigosa da fronteira leste até o litoral oeste. Salteadores e corsários renegados cercam o caminho.',
    icon: '🏴‍☠️',
    minReputation: -40,
  },
  // === PATCH 3.0 ETAPA E.3: CARAVANAS DE ESCOLTA PARA ANDARES DE O POÇO ===
  {
    id: 'caravan_poco_floor5',
    title: 'Escolta de Suprimentos · Andar 5 de O Poço',
    factionId: 'faction_porto_seguro',
    targetFactionId: 'faction_escavadores_sombrios',
    originSettlementId: 'settlement_porto_seguro',
    destinationSettlementId: 'settlement_porto_seguro',
    destinationName: 'Posto Avançado do Poço (Andar 5)',
    destX: 0,
    destY: 0,
    destZ: 0,
    destDungeonFloor: 5,
    cargoName: 'Caixas de Cordas, Picaretas e Rações Abissais',
    cargoWeightKg: 14,
    cargoDescription: 'Suprimentos essenciais destinados aos pioneiros acampados nas ilhas superiores do Andar 5 de O Poço.',
    riskLevel: 'médio',
    rewardCopper: 520,
    rewardReputation: 24,
    prosperityBonus: 12,
    loreSnippet: 'Desça até o Andar 5 de qualquer Poço e entregue na plataforma de chegada ou acampamento da ilha inicial.',
    icon: '🕳️',
    minReputation: -30,
  },
  {
    id: 'caravan_poco_floor10',
    title: 'Expedição à Arena do Guardião · Andar 10',
    factionId: 'faction_ferro_rubro',
    targetFactionId: 'faction_druidas_nevoeiro',
    originSettlementId: 'settlement_grimhold',
    destinationSettlementId: 'settlement_porto_seguro',
    destinationName: 'Santuário da Fronteira · Poço Andar 10',
    destX: 0,
    destY: 0,
    destZ: 0,
    destDungeonFloor: 10,
    cargoName: 'Selos Rúnicos e Antídotos da Expedição',
    cargoWeightKg: 16,
    cargoDescription: 'Relíquias estabilizadoras solicitadas pelos batedores no Andar 10 (Arena do Guardião Silvestre).',
    riskLevel: 'alto',
    rewardCopper: 880,
    rewardReputation: 30,
    prosperityBonus: 15,
    loreSnippet: 'Atravesse os primeiros 10 andares abissais e alcance a zona segura da Arena do Andar 10.',
    icon: '⚔️',
    minReputation: -15,
  },
  {
    id: 'caravan_poco_floor20',
    title: 'Comboio das Dunas Subterrâneas · Andar 20',
    factionId: 'faction_sol_dourado',
    targetFactionId: 'faction_porto_seguro',
    originSettlementId: 'settlement_al_zahra',
    destinationSettlementId: 'settlement_porto_seguro',
    destinationName: 'Acampamento Faraônico · Poço Andar 20',
    destX: 0,
    destY: 0,
    destZ: 0,
    destDungeonFloor: 20,
    cargoName: 'Ânforas Solares e Cristais de Refrigeração',
    cargoWeightKg: 20,
    cargoDescription: 'Equipamentos caríssimos encomendados para suportar o calor do bioma Deserto no Andar 20.',
    riskLevel: 'extremo',
    rewardCopper: 1350,
    rewardReputation: 35,
    prosperityBonus: 18,
    loreSnippet: 'Rota de altíssimo risco rumo ao Andar 20 do Poço. Exige preparo contra emboscadas e o Faraó das Dunas.',
    icon: '☀️',
    minReputation: 0,
  },
  // === PATCH 5.0 ETAPA D.4: CONTRATOS DA VILA DA BORDA DO POÇO ===
  {
    id: 'caravan_borda_floor1',
    title: 'Vila da Borda · Suprimento da Câmara Inicial',
    factionId: 'faction_mineiros_profundos',
    targetFactionId: 'faction_mineiros_profundos',
    originSettlementId: 'settlement_borda_poco',
    destinationSettlementId: 'settlement_borda_poco',
    destinationName: 'Bolsão de Entrada · O Poço Andar 1',
    destX: 0,
    destY: 3,
    destZ: 0,
    destDungeonFloor: 1,
    cargoName: 'Fardos de Corda e Pinos de Ancoragem',
    cargoWeightKg: 10,
    cargoDescription: 'Contrato rápido da Guilda da Borda: leve equipamentos de escalada até a entrada do Andar 1.',
    riskLevel: 'baixo',
    rewardCopper: 260,
    rewardReputation: 18,
    prosperityBonus: 8,
    loreSnippet: 'Desça ao Andar 1 do Poço com o kit dos Escavadores Sombrios e fortaleça a Vila da Borda.',
    icon: '🪢',
    minReputation: -30,
  },
  {
    id: 'caravan_borda_floor3',
    title: 'Vila da Borda · Cápsulas de Oxigênio (Andar 3)',
    factionId: 'faction_alquimistas_radicais',
    targetFactionId: 'faction_alquimistas_radicais',
    originSettlementId: 'settlement_borda_poco',
    destinationSettlementId: 'settlement_borda_poco',
    destinationName: 'Posto das Lagoas · O Poço Andar 3',
    destX: 0,
    destY: 3,
    destZ: 0,
    destDungeonFloor: 3,
    cargoName: 'Cilindros de Sais Respiratórios',
    cargoWeightKg: 12,
    cargoDescription: 'Encomenda dos Transmutadores para abastecer os batedores no Andar 3 de O Poço.',
    riskLevel: 'médio',
    rewardCopper: 420,
    rewardReputation: 22,
    prosperityBonus: 10,
    loreSnippet: 'Atravesse as três Salas Verticais e entregue as cápsulas no Andar 3.',
    icon: '🫧',
    minReputation: -25,
  },
  {
    id: 'caravan_borda_to_grimhold',
    title: 'Vila da Borda · Aço para Grimhold',
    factionId: 'faction_ferro_rubro',
    targetFactionId: 'faction_ferro_rubro',
    originSettlementId: 'settlement_borda_poco',
    destinationSettlementId: 'settlement_grimhold',
    destinationName: 'Grimhold (Setor Leste da Borda)',
    destX: 166,
    destY: 50,
    destZ: 0,
    cargoName: 'Relíquias e Minérios Extraídos do Poço',
    cargoWeightKg: 15,
    cargoDescription: 'Transporte minérios recém-chegados da Vila da Borda até as forjas vizinhas de Grimhold.',
    riskLevel: 'baixo',
    rewardCopper: 310,
    rewardReputation: 18,
    prosperityBonus: 10,
    loreSnippet: 'Uma rota curta entre a borda do Poço Ancestral e a cidadela de Grimhold.',
    icon: '⚒️',
    minReputation: -30,
  },
];

// Missões Cívicas e Especiais de Facção
export const FACTION_MISSIONS: FactionMission[] = [
  {
    id: 'fquest_porto_patrol',
    factionId: 'faction_porto_seguro',
    title: 'Defesa das Estradas Costeiras',
    description: 'Elimine os salteadores que montam emboscadas nas caravanas fora de Porto Seguro.',
    requiredMobId: 'bandit_raider',
    requiredMobQty: 3,
    rewardCopper: 250,
    rewardReputation: 15,
    hint: 'Derrote 3 Salteadores de Estrada ao redor dos limites da vila.',
  },
  {
    id: 'fquest_ferro_ore',
    factionId: 'faction_ferro_rubro',
    title: 'Matéria-Prima para as Grandes Forjas',
    description: 'Os ferreiros de Grimhold precisam de 6 minérios brutos para forjar novas chapas de defesa.',
    requiredItemId: 'raw_stone',
    requiredItemQty: 6,
    rewardCopper: 180,
    rewardReputation: 18,
    hint: 'Minere pedregulhos ou pedras brutas e entregue aos ferreiros.',
  },
  {
    id: 'fquest_druidas_herbs',
    factionId: 'faction_druidas_nevoeiro',
    title: 'Dádivas da Mãe Raiz',
    description: 'Os herbalistas de Aethelgard requerem 5 cogumelos e frutas silvestres para produzir poções curativas.',
    requiredItemId: 'wild_berries',
    requiredItemQty: 5,
    rewardCopper: 150,
    rewardReputation: 20,
    hint: 'Colete frutas silvestres ou cogumelos nos arbustos da floresta.',
  },
];
