// ============================================================================
// TIBIA SURVIVAL 2D - DADOS DE ASSENTAMENTOS PROCEDURAIS (PATCH 1.2 ETAPA D)
// 8 Tipos de Assentamento, Layouts Arquitetônicos e Matriz Temática por Facção
// ============================================================================

import { TileType } from './worldConfig';

export type SettlementType =
  | 'metropolis'   // Metrópole (Capital imperial, muralhas duplas, 4 comerciantes)
  | 'city'         // Cidade (Polo comercial murado com 4 lojas)
  | 'town'         // Vila (Povoado fortificado com paliçada e 3 lojas)
  | 'village'      // Vilarejo (Comunidade rural aberta com 2 lojas)
  | 'camp'         // Acampamento (Tendas nômades, fogueira e 1-2 comerciantes)
  | 'outpost'      // Posto Avançado (Forte de vigia / mineração fortificado)
  | 'ruin'         // Ruínas Antigas (Monumentos caídos, 1 mercador de relíquias)
  | 'sanctuary';   // Santuário Sagrado (Templo ritual, druidas e ervas)

export type CityArchetype = 'lsystems' | 'grid' | 'ruin';

export type DistrictTag =
  | 'Market'
  | 'Residential'
  | 'Industrial'
  | 'Ruins'
  | 'DungeonEntrance'
  | 'Noble';

export type InteriorMethod = 'wfc' | 'ca' | 'drunkard' | 'prefab';

export interface BuildingFloorData {
  floorIndex: number; // 0 = Térreo, 1 = 2º Andar, 2 = 3º Andar (Ático)
  width: number;
  height: number;
  grid: number[]; // TileType[] de tamanho width * height (serializável e leve)
  stairUpLocal?: { x: number; y: number };
  stairDownLocal?: { x: number; y: number };
  chestLocal?: { x: number; y: number; opened?: boolean; rarity: 'common' | 'rare' | 'epic' };
  furnitureLocals?: Array<{ x: number; y: number; kind: 'table' | 'bed' | 'anvil' | 'shelf' | 'altar' }>;
  miniBossSpawnLocal?: { x: number; y: number; mobId: string };
}

export interface CityGeneratorConfig {
  factionArchetypes: Record<string, CityArchetype>;
  streetWidth: number;      // 2..4 tiles
  parcelMinSize: number;    // 6..9 tiles
  parcelMaxSize: number;    // 9..12 tiles
  manualDistrictTags: Record<string, DistrictTag>; // chave: `${settlementId}:${quadrant}` ou `${cx},${cy}`
}

export const DEFAULT_FACTION_ARCHETYPES: Record<string, CityArchetype> = {
  faction_porto_seguro: 'lsystems',
  faction_ferro_rubro: 'grid',
  faction_druidas_nevoeiro: 'lsystems',
  faction_sol_dourado: 'lsystems',
  faction_cinzas_arcanas: 'lsystems',
  faction_corsarios_marfim: 'ruin',
  faction_cavaleiros_aurora: 'grid',
  faction_mineiros_profundos: 'grid',
  faction_guardioes_pantano: 'ruin',
  faction_nomades_vento: 'lsystems',
  faction_eremitas_gelo: 'lsystems',
  faction_sindicato_ladroes: 'ruin',
  faction_alquimistas_radicais: 'lsystems',
  faction_cacadores_selva: 'lsystems',
  faction_cultistas_abismo: 'ruin',
  faction_escavadores_sombrios: 'grid',
};

export const DEFAULT_CITY_GENERATOR_CONFIG: CityGeneratorConfig = {
  factionArchetypes: { ...DEFAULT_FACTION_ARCHETYPES },
  streetWidth: 3,
  parcelMinSize: 6,
  parcelMaxSize: 11,
  manualDistrictTags: {},
};

export function cloneCityGeneratorConfig(cfg: CityGeneratorConfig): CityGeneratorConfig {
  return {
    factionArchetypes: { ...cfg.factionArchetypes },
    streetWidth: Math.max(2, Math.min(4, Math.round(cfg.streetWidth))),
    parcelMinSize: Math.max(6, Math.min(9, Math.round(cfg.parcelMinSize))),
    parcelMaxSize: Math.max(9, Math.min(12, Math.round(cfg.parcelMaxSize))),
    manualDistrictTags: { ...cfg.manualDistrictTags },
  };
}

export type SettlementBuildingShape =
  | 'rect'
  | 'l_north_east'
  | 'l_south_west'
  | 'courtyard'
  | 'octagonal';

export interface SettlementBuilding {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  wallType: TileType;
  floorType: TileType;
  doorSide: 'north' | 'south' | 'east' | 'west';
  purpose: 'blacksmith' | 'alchemist' | 'general' | 'herbalist' | 'inn' | 'house' | 'temple' | 'watchtower' | 'castle';
  shape?: SettlementBuildingShape;
  districtTag?: DistrictTag;
  baseZ?: number;          // Elevação do distrito (0, +1, +2)
  floors?: number;         // 1..3 andares internos
  roofColor?: string;
  interiorMethod?: InteriorMethod;
  floorGrids?: BuildingFloorData[];
}

export interface SettlementDefinition {
  id: string;
  name: string;
  type: SettlementType;
  factionId: string;
  chunkX: number;
  chunkY: number;
  zLevel: number; // -1 (cavernas), 0 (superfície), +1 (platô montanhoso)
  centerX: number;
  centerY: number;
  radius: number;
  prosperity: number;   // 0 a 100
  growthStage: number;  // 0: rudimentar, 1: estabelecido, 2: próspero, 3: florescente
  population: number;
  description: string;
  siteReason?: string;
  archetype?: CityArchetype;
  hasHighDistrict?: boolean;
  discovered: boolean;
  buildings: SettlementBuilding[];
  merchantIds: string[];
}

export interface SettlementTypeInfo {
  type: SettlementType;
  label: string;
  badge: string;
  minPop: number;
  maxPop: number;
  baseRadius: number;
  hasWalls: boolean;
  color: string;
}

export const SETTLEMENT_TYPE_INFO: Record<SettlementType, SettlementTypeInfo> = {
  metropolis: {
    type: 'metropolis',
    label: 'Metrópole Imperial',
    badge: '🏛 METRÓPOLE',
    minPop: 350,
    maxPop: 800,
    baseRadius: 24,
    hasWalls: true,
    color: '#3b82f6',
  },
  city: {
    type: 'city',
    label: 'Cidade Comercial',
    badge: '🏙 CIDADE',
    minPop: 180,
    maxPop: 350,
    baseRadius: 18,
    hasWalls: true,
    color: '#0ea5e9',
  },
  town: {
    type: 'town',
    label: 'Vila Fortificada',
    badge: '🏘 VILA',
    minPop: 90,
    maxPop: 180,
    baseRadius: 14,
    hasWalls: true,
    color: '#10b981',
  },
  village: {
    type: 'village',
    label: 'Vilarejo Rural',
    badge: '🏡 VILAREJO',
    minPop: 40,
    maxPop: 90,
    baseRadius: 11,
    hasWalls: false,
    color: '#84cc16',
  },
  camp: {
    type: 'camp',
    label: 'Acampamento Nômade',
    badge: '⛺ ACAMPAMENTO',
    minPop: 15,
    maxPop: 40,
    baseRadius: 8,
    hasWalls: false,
    color: '#f59e0b',
  },
  outpost: {
    type: 'outpost',
    label: 'Posto Avançado de Guarda',
    badge: '🛡 POSTO AVANÇADO',
    minPop: 25,
    maxPop: 65,
    baseRadius: 12,
    hasWalls: true,
    color: '#f97316',
  },
  ruin: {
    type: 'ruin',
    label: 'Ruínas Antigas',
    badge: '🏺 RUÍNAS',
    minPop: 5,
    maxPop: 20,
    baseRadius: 12,
    hasWalls: false,
    color: '#94a3b8',
  },
  sanctuary: {
    type: 'sanctuary',
    label: 'Santuário Sagrado',
    badge: '✨ SANTUÁRIO',
    minPop: 20,
    maxPop: 55,
    baseRadius: 10,
    hasWalls: false,
    color: '#a855f7',
  },
};

// ============================================================================
// ASSENTAMENTOS CANÔNICOS DE SETOR (Garantidos nos primeiros setores do mundo)
// ============================================================================
export const CANONICAL_SETTLEMENTS: SettlementDefinition[] = [
  // 1. Capital Inicial: Porto Seguro (Chunk 0, 0)
  {
    id: 'settlement_porto_seguro',
    name: 'Metrópole de Porto Seguro',
    type: 'metropolis',
    factionId: 'faction_porto_seguro',
    chunkX: 0,
    chunkY: 0,
    zLevel: 0,
    centerX: 50,
    centerY: 50,
    radius: 22,
    prosperity: 75,
    growthStage: 2,
    population: 480,
    description: 'A joia marítima e coração econômico do continente. Protegida por sólidas muralhas e patrulhas da Guarda Real.',
    discovered: true,
    buildings: [
      {
        id: 'ps_forge',
        name: 'Forja do Martelo Rubro',
        x: 39,
        y: 38,
        width: 8,
        height: 7,
        wallType: TileType.STONE_WALL,
        floorType: TileType.WOOD_FLOOR,
        doorSide: 'south',
        purpose: 'blacksmith',
      },
      {
        id: 'ps_alchemy',
        name: 'Ateliê Alquímico de Elyria',
        x: 54,
        y: 38,
        width: 8,
        height: 7,
        wallType: TileType.STONE_WALL,
        floorType: TileType.WOOD_FLOOR,
        doorSide: 'south',
        purpose: 'alchemist',
      },
      {
        id: 'ps_market',
        name: 'Entreposto Geral de Barnaby',
        x: 39,
        y: 56,
        width: 8,
        height: 7,
        wallType: TileType.WOOD_WALL,
        floorType: TileType.WOOD_FLOOR,
        doorSide: 'north',
        purpose: 'general',
      },
      {
        id: 'ps_herbal',
        name: 'Estalagem & Botica de Silas',
        x: 54,
        y: 56,
        width: 8,
        height: 7,
        wallType: TileType.WOOD_WALL,
        floorType: TileType.WOOD_FLOOR,
        doorSide: 'north',
        purpose: 'herbalist',
        floors: 2,
      },
    ],
    merchantIds: ['npc_blacksmith', 'npc_alchemist', 'npc_general', 'npc_herbalist'],
  },

  // 2. Setor Leste (Chunk 1, 0): Vila das Forjas de Grimhold (Clã do Ferro Rubro)
  {
    id: 'settlement_grimhold',
    name: 'Vila da Forja de Grimhold',
    type: 'city',
    factionId: 'faction_ferro_rubro',
    chunkX: 1,
    chunkY: 0,
    zLevel: 0,
    centerX: 66,
    centerY: 50,
    radius: 16,
    prosperity: 60,
    growthStage: 1,
    population: 230,
    description: 'Baluarte dos forjadores do Ferro Rubro. O som de bigornas e o cheiro de carvão mineral dominam o ar.',
    discovered: false,
    buildings: [
      {
        id: 'gh_forge_master',
        name: 'Grande Fundição Vulcânica',
        x: 58,
        y: 38,
        width: 9,
        height: 8,
        wallType: TileType.STONE_WALL,
        floorType: TileType.COBBLESTONE,
        doorSide: 'south',
        purpose: 'blacksmith',
      },
      {
        id: 'gh_provisions',
        name: 'Armazém de Mantimentos dos Mineradores',
        x: 74,
        y: 45,
        width: 8,
        height: 7,
        wallType: TileType.WOOD_WALL,
        floorType: TileType.WOOD_FLOOR,
        doorSide: 'west',
        purpose: 'general',
      },
      {
        id: 'gh_barracks',
        name: 'Quartel dos Rompedores de Rocha',
        x: 58,
        y: 58,
        width: 10,
        height: 7,
        wallType: TileType.STONE_WALL,
        floorType: TileType.WOOD_FLOOR,
        doorSide: 'north',
        purpose: 'inn',
      },
    ],
    merchantIds: ['npc_grimhold_smith', 'npc_grimhold_merchant'],
  },

  // 3. Setor Sul (Chunk 0, 1): Bosque Sagrado de Aethelgard (Círculo Esmeralda dos Druidas)
  {
    id: 'settlement_aethelgard',
    name: 'Santuário de Aethelgard',
    type: 'sanctuary',
    factionId: 'faction_druidas_nevoeiro',
    chunkX: 0,
    chunkY: 1,
    zLevel: 0,
    centerX: 50,
    centerY: 50,
    radius: 15,
    prosperity: 55,
    growthStage: 1,
    population: 75,
    description: 'Comunidade druídica mística oculta entre copas ancestrais. Aqui as ervas medicinais e elixires curam qualquer mal.',
    discovered: false,
    buildings: [
      {
        id: 'aeth_temple',
        name: 'Clareira dos Anciãos',
        x: 45,
        y: 42,
        width: 10,
        height: 9,
        wallType: TileType.WOOD_WALL,
        floorType: TileType.WOOD_FLOOR,
        doorSide: 'south',
        purpose: 'temple',
      },
      {
        id: 'aeth_herbal',
        name: 'Ateliê das Folhas Vivas',
        x: 35,
        y: 52,
        width: 7,
        height: 6,
        wallType: TileType.WOOD_WALL,
        floorType: TileType.WOOD_FLOOR,
        doorSide: 'east',
        purpose: 'herbalist',
      },
      {
        id: 'aeth_elixir',
        name: 'Alquimia da Seiva Pura',
        x: 58,
        y: 52,
        width: 7,
        height: 6,
        wallType: TileType.WOOD_WALL,
        floorType: TileType.WOOD_FLOOR,
        doorSide: 'west',
        purpose: 'alchemist',
      },
    ],
    merchantIds: ['npc_druid_elora', 'npc_druid_herbalist'],
  },

  // 4. Setor Oeste (Chunk -1, 0): Bazar Dourado de Al-Zahra (Sultões do Oásis)
  {
    id: 'settlement_al_zahra',
    name: 'Bazar das Mil Especiarias de Al-Zahra',
    type: 'town',
    factionId: 'faction_sol_dourado',
    chunkX: -1,
    chunkY: 0,
    zLevel: 0,
    centerX: 50,
    centerY: 50,
    radius: 16,
    prosperity: 68,
    growthStage: 2,
    population: 160,
    description: 'Posto de comércio das caravanas do deserto. Riquezas, tecidos finos, gemas e barganhas exóticas sob tendas de seda.',
    discovered: false,
    buildings: [
      {
        id: 'zahra_market',
        name: 'Grande Tenda do Grão-Bazar',
        x: 43,
        y: 40,
        width: 10,
        height: 8,
        wallType: TileType.WOOD_WALL,
        floorType: TileType.COBBLESTONE,
        doorSide: 'south',
        purpose: 'general',
      },
      {
        id: 'zahra_jewels',
        name: 'Ourivesaria do Sol',
        x: 35,
        y: 52,
        width: 8,
        height: 7,
        wallType: TileType.STONE_WALL,
        floorType: TileType.WOOD_FLOOR,
        doorSide: 'north',
        purpose: 'blacksmith',
      },
    ],
    merchantIds: ['npc_oasis_rashid', 'npc_oasis_alchemist'],
  },

  // 5. Setor Norte (Chunk 0, -1): Acampamento dos Corsários da Costa (Corsários de Marfim)
  {
    id: 'settlement_corsairs_cove',
    name: 'Enseada dos Corsários de Marfim',
    type: 'camp',
    factionId: 'faction_corsarios_marfim',
    chunkX: 0,
    chunkY: -1,
    zLevel: 0,
    centerX: 50,
    centerY: 50,
    radius: 14,
    prosperity: 42,
    growthStage: 0,
    population: 35,
    description: 'Refúgio de saqueadores marítimos e marinheiros foras-da-lei. Compram armas contrabandeadas e vendem tesouros.',
    discovered: false,
    buildings: [
      {
        id: 'corsair_den',
        name: 'Tenda do Capitão Pirata',
        x: 44,
        y: 44,
        width: 8,
        height: 7,
        wallType: TileType.WOOD_WALL,
        floorType: TileType.WOOD_FLOOR,
        doorSide: 'south',
        purpose: 'general',
      },
    ],
    merchantIds: ['npc_corsair_trader'],
  },

  // 6. Setor Nordeste (Chunk 1, -1): Cidadela Arcana de Cinzas (Magos de Cinzas)
  {
    id: 'settlement_ash_spire',
    name: 'Baluarte dos Magos de Cinzas',
    type: 'outpost',
    factionId: 'faction_cinzas_arcanas',
    chunkX: 1,
    chunkY: -1,
    zLevel: 0,
    centerX: 50,
    centerY: 50,
    radius: 14,
    prosperity: 50,
    growthStage: 1,
    population: 45,
    description: 'Torre de pedra negra e altares encantados onde alquimistas do fogo transmutam reagentes raros e essências.',
    discovered: false,
    buildings: [
      {
        id: 'ash_laboratory',
        name: 'Laboratório de Transmutação Ígnea',
        x: 44,
        y: 42,
        width: 9,
        height: 8,
        wallType: TileType.STONE_WALL,
        floorType: TileType.WOOD_FLOOR,
        doorSide: 'south',
        purpose: 'alchemist',
      },
    ],
    merchantIds: ['npc_ash_mage'],
  },

  // 7. Subsolo Profundo Z = -1 (Chunk 1, 0, Z = -1): Reduto Subterrâneo de Khaz-Drak
  {
    id: 'settlement_khaz_drak',
    name: 'Posto Subterrâneo de Khaz-Drak (Z = -1)',
    type: 'town',
    factionId: 'faction_escavadores_sombrios',
    chunkX: 1,
    chunkY: 0,
    zLevel: -1,
    centerX: 50,
    centerY: 50,
    radius: 16,
    prosperity: 58,
    growthStage: 1,
    population: 110,
    description: 'Enclave esculpido na rocha viva das cavernas profundas. Mineiros veteranos negociam gemas raras e ligas resistentes.',
    discovered: false,
    buildings: [
      {
        id: 'kd_smith',
        name: 'Forja do Abismo Rochoso',
        x: 43,
        y: 43,
        width: 8,
        height: 7,
        wallType: TileType.STONE_WALL,
        floorType: TileType.CAVE_FLOOR,
        doorSide: 'south',
        purpose: 'blacksmith',
      },
    ],
    merchantIds: ['npc_underground_miner'],
  },

  // 8. Vila da Borda do Poço (Chunk 1, 0 — ao redor do Poço Ancestral em lx=32, ly=48)
  {
    id: 'settlement_borda_poco',
    name: 'Vila da Borda do Poço',
    type: 'village',
    factionId: 'faction_porto_seguro',
    chunkX: 1,
    chunkY: 0,
    zLevel: 0,
    centerX: 21,
    centerY: 48,
    radius: 11,
    prosperity: 64,
    growthStage: 1,
    population: 85,
    description: 'Povoado estratégico erguido na borda do Poço Ancestral. Mergulhadores, cordoeiros e boticários mantêm o acampamento vivo para quem desce e retorna do abismo.',
    discovered: true,
    buildings: [
      {
        id: 'bp_dive_guild',
        name: 'Guilda dos Mergulhadores do Poço',
        x: 13,
        y: 38,
        width: 7,
        height: 6,
        wallType: TileType.WOOD_WALL,
        floorType: TileType.WOOD_FLOOR,
        doorSide: 'south',
        purpose: 'general',
        floors: 2,
      },
      {
        id: 'bp_gear_forge',
        name: 'Loja de Upgrades do Poço',
        x: 13,
        y: 53,
        width: 7,
        height: 6,
        wallType: TileType.STONE_WALL,
        floorType: TileType.COBBLESTONE,
        doorSide: 'north',
        purpose: 'blacksmith',
        floors: 2,
      },
      {
        id: 'bp_oxygen_apothecary',
        name: 'Botica de Sais & Oxigênio',
        x: 22,
        y: 38,
        width: 7,
        height: 6,
        wallType: TileType.WOOD_WALL,
        floorType: TileType.WOOD_FLOOR,
        doorSide: 'south',
        purpose: 'alchemist',
        floors: 2,
      },
      {
        id: 'bp_rim_inn',
        name: 'Estalagem da Borda Abissal',
        x: 22,
        y: 53,
        width: 7,
        height: 6,
        wallType: TileType.WOOD_WALL,
        floorType: TileType.WOOD_FLOOR,
        doorSide: 'north',
        purpose: 'inn',
        floors: 2,
      },
    ],
    merchantIds: ['npc_borda_rigger', 'npc_borda_diver', 'npc_borda_forger'],
  },
];
