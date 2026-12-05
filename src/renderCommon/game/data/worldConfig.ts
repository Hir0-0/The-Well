/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * worldConfig.ts - Configurações fundamentais do mundo, seeds e ciclo dia/noite.
 * Arquitetura data-driven para RPG Survival 2D estilo Tibia.
 */

export interface WorldSeeds {
  seed_bioma: number;
  seed_floresta: number;
  seed_montanha: number;
  seed_rio: number;
  seed_recursos: number;
  seed_mobs: number;
  seed_estruturas: number;
  seed_cidade: number;
}

/**
 * Gera um conjunto único de 8 seeds aleatórias usando Date.now() + Math.random().
 * Usado em toda inicialização de Novo Jogo para garantir um mundo diferente a cada partida.
 */
export function createRandomWorldSeeds(): WorldSeeds {
  const timeSalt = Date.now() & 0x7fffffff;
  const roll = (salt: number): number =>
    (((timeSalt ^ Math.floor(Math.random() * 0x7fffffff) ^ Math.imul(salt, 2654435761)) >>> 0) %
      99_999_999) +
    1;
  return {
    seed_bioma: roll(1),
    seed_floresta: roll(2),
    seed_montanha: roll(3),
    seed_rio: roll(4),
    seed_recursos: roll(5),
    seed_mobs: roll(6),
    seed_estruturas: roll(7),
    seed_cidade: roll(8),
  };
}

export interface DayNightPeriod {
  id: 'morning' | 'afternoon' | 'evening' | 'dawn';
  name: 'Manhã' | 'Tarde' | 'Noite' | 'Madrugada';
  startSec: number;
  endSec: number;
  color: [number, number, number, number]; // [r, g, b, a]
  tempModifier: number; // Modificador térmico em graus Celsius
}

export interface WorldConfig {
  tileSize: number;
  chunkSize: number;
  cycleDurationSec: number; // 16 min = 960s
  periods: DayNightPeriod[];
  defaultSeeds: WorldSeeds;
  forestDensity: number;
  mountainThreshold: number;
  riverThreshold: number;
  resourceDensity: number;
  initialSafeZoneRadius: number; // Raio em tiles a partir de (50, 50) no chunk 0,0
}

export const WORLD_CONFIG: WorldConfig = {
  tileSize: 32,
  chunkSize: 100, // 100x100 tiles por chunk
  cycleDurationSec: 960, // 16 minutos (4 min = 240s por período)
  
  // 4 períodos de 4 minutos cada (240s cada)
  periods: [
    {
      id: 'morning',
      name: 'Manhã',
      startSec: 0,
      endSec: 240,
      color: [255, 185, 90, 0.12], // Tom dourado suave da aurora
      tempModifier: 0,
    },
    {
      id: 'afternoon',
      name: 'Tarde',
      startSec: 240,
      endSec: 480,
      color: [255, 255, 255, 0.0], // Luz natural sem filtro
      tempModifier: 4,
    },
    {
      id: 'evening',
      name: 'Noite',
      startSec: 480,
      endSec: 720,
      color: [12, 18, 52, 0.75], // Escuridão azulada clássica de RPG
      tempModifier: -5,
    },
    {
      id: 'dawn',
      name: 'Madrugada',
      startSec: 720,
      endSec: 960,
      color: [8, 12, 38, 0.88], // Madrugada fria e escura
      tempModifier: -8,
    },
  ],

  // 8 seeds independentes padrão para geração multi-camada
  defaultSeeds: {
    seed_bioma: 1337,
    seed_floresta: 4209,
    seed_montanha: 8812,
    seed_rio: 7123,
    seed_recursos: 5541,
    seed_mobs: 9924,
    seed_estruturas: 3141,
    seed_cidade: 2026,
  },

  forestDensity: 0.58,
  mountainThreshold: 0.68,
  riverThreshold: 0.05,
  resourceDensity: 0.45,
  initialSafeZoneRadius: 28, // Centro do chunk 0,0 é protegido
};

// Definição dos tipos de tiles
export enum TileType {
  GRASS = 0,
  TALL_GRASS = 1,
  DIRT_PATH = 2,
  COBBLESTONE = 3,
  WATER = 4,
  DEEP_WATER = 5,
  SAND = 6,
  WOOD_FLOOR = 7,
  STONE_WALL = 8,
  WOOD_WALL = 9,
  MOUNTAIN_ROCK = 10,
  TREE_OAK = 11,
  TREE_PINE = 12,
  ORE_STONE = 13,
  ORE_COPPER = 14,
  ORE_IRON = 15,
  BUSH = 16,
  WELL = 17,
  WOOD_FENCE = 18,
  STREET_LAMP = 19,
  TRAINING_DUMMY = 20,
  // Flora & Decorativos Expandidos (Patch 1.1 - Etapa A)
  FLOWER_RED = 21,
  FLOWER_BLUE = 22,
  WILD_MUSHROOM = 23,
  FERN = 24,
  CACTUS = 25,
  REEDS = 26,
  FALLEN_LOG = 27,
  DRY_LEAVES = 28,
  MOSS_STONE = 29,
  // Z-Levels: Transições e Ambientes (Patch 1.1 - Etapa B)
  STAIRS_UP = 30,       // Escada para subir (Z -> Z+1)
  STAIRS_DOWN = 31,     // Escada para descer (Z -> Z-1)
  RAMP_UP = 32,         // Rampa natural de subida (platô / montanha)
  RAMP_DOWN = 33,       // Rampa natural de descida
  PIT_HOLE = 34,        // Buraco no chão (queda para Z-1 com dano de queda)
  CAVE_FLOOR = 35,      // Chão de pedra de caverna subterrânea (Z = -1)
  CAVE_WALL = 36,       // Parede de rocha maciça de caverna (Z = -1)
  CAVE_CRYSTAL = 37,    // Cristal bioluminescente de caverna (Z = -1)
  MOUNTAIN_PEAK = 38,   // Chão de platô rochoso / pico de montanha (Z = 1)
  ORE_GOLD = 39,        // Veio de ouro subterrâneo (Z = -1)
  // Profundidade de Biomas (Patch 1.3 - Etapa D)
  SNOW_GROUND = 40,     // Solo coberto de neve glacial (Tundra)
  ICE_CRYSTAL = 41,     // Cristal glacial minerável (Tundra)
  SWAMP_MUD = 42,       // Lama pantanosa que reduz velocidade (Pântano)
  TOXIC_HERB = 43,      // Erva peçonhenta coletável (Pântano)
  // Variações de Bloco WFC Nível 3 & Blend de Biomas (Patch 1.5 - Etapa A)
  GRASS_LUSH = 44,      // Grama viçosa clara
  GRASS_CLOVER = 45,    // Grama com trevos e flores miúdas
  GRASS_WILD = 46,      // Grama campestre amarelada
  GRASS_MOSSY = 47,     // Grama úmida musgosa
  GRASS_SHRUB = 48,     // Grama com arbusto rasteiro (transição para floresta)
  SAND_DUNES = 49,      // Dunas onduladas de areia
  SNOW_DRIFT = 50,      // Neve fofa / acumulada
  // Plantas Interativas do Ecossistema (Patch 1.5 - Etapa C)
  FRUIT_TREE = 51,      // Frutífera (Maçãs/Bagas renováveis sem derrubar a árvore)
  MEDICINAL_HERB = 52,  // Regenerativa (Erva-Estrela que se propaga em chuva/primavera)
  THORN_SNAPPER = 53,   // Comportamental (Planta Espinheiro reativa à proximidade)
  MOONFLOWER = 54,      // Comportamental (Flor Lunar que desabrocha e brilha à noite)
  // Patch 3.0 Etapa A — O Poço & Navegação de Dungeon Cônica
  WELL_CHASM = 55,          // Abertura física do Poço no Overworld
  WELL_RIM = 56,            // Borda de alvenaria ao redor do Poço
  DUNGEON_VOID = 57,        // Abismo vazio entre ilhas flutuantes (bloqueado)
  DUNGEON_BEDROCK = 58,     // Rocha-mãe indestrutível (núcleo da ilha)
  BRIDGE_ANCHOR = 59,       // Ponto de ancoragem nas bordas para pontes
  DUNGEON_BRIDGE = 60,      // Ponte construída entre âncoras sobre o abismo
  DUNGEON_STAIRS_DOWN = 61, // Escada construída para descida segura
  DUNGEON_TELEPORT = 62,    // Portal / Elevador rúnico de retorno ou subida
  // Patch 3.0 Etapa D — Arena de Boss trancável nos andares 10, 20... 100
  DUNGEON_ARENA_GATE = 63,  // Portão da Arena de Boss (tranca ao entrar, destrava ao derrotar o boss)
  // Patch 5.0 Etapa B — Bolsão de Ar e Cogumelo de O2 para exploração lateral em O Poço
  AIR_POCKET = 64,          // Bolsão de Ar luminoso que recarrega Oxigênio rapidamente
  OXYGEN_MUSHROOM = 65,     // Cogumelo bioluminescente que restaura +35 O2 ao coletar [E]
  // Patch 5.0 Etapa C — Cordas, Correntes de Ar e Caixas de Loot na caverna lateral
  ROPE = 66,                // Corda vertical escalável para subir e descer fossos
  UPDRAFT = 67,             // Corrente de ar ascendente que impulsiona o explorador para cima
  LOOTBOX = 68,             // Caixa de suprimentos e minérios coletável com [E]
  // Patch 5.2 Etapa B.4 — Quedas d'água subterrâneas no Poço
  WATERFALL = 69,           // Queda d'água animada conectando lagos e níveis da caverna
  // Patch 5.5 (TAREFA 8) — Perigos Ambientais no Poço
  DUNGEON_SPIKES = 70,      // Espinhos abissais no chão (causam dano de colisão)
  DUNGEON_STALACTITE = 71,  // Estalactite pendente no teto (desaba quando o jogador passa por baixo)
}

export interface TileDefinition {
  id: TileType;
  name: string;
  isSolid: boolean;
  isWater: boolean;
  colorFallback: string;
  minZ?: number;
  maxZ?: number;
}

export const TILE_DEFINITIONS: Record<TileType, TileDefinition> = {
  [TileType.GRASS]: { id: TileType.GRASS, name: 'Grama', isSolid: false, isWater: false, colorFallback: '#3a7d34', minZ: -3, maxZ: 3 },
  [TileType.TALL_GRASS]: { id: TileType.TALL_GRASS, name: 'Grama Alta', isSolid: false, isWater: false, colorFallback: '#2e6b28', minZ: -3, maxZ: 3 },
  [TileType.DIRT_PATH]: { id: TileType.DIRT_PATH, name: 'Caminho de Terra', isSolid: false, isWater: false, colorFallback: '#8b6942', minZ: -3, maxZ: 3 },
  [TileType.COBBLESTONE]: { id: TileType.COBBLESTONE, name: 'Paralelepípedo', isSolid: false, isWater: false, colorFallback: '#757575', minZ: -3, maxZ: 3 },
  [TileType.WATER]: { id: TileType.WATER, name: 'Água Rasa', isSolid: true, isWater: true, colorFallback: '#2e75b6', minZ: -3, maxZ: 3 },
  [TileType.DEEP_WATER]: { id: TileType.DEEP_WATER, name: 'Água Profunda', isSolid: true, isWater: true, colorFallback: '#1b4a78', minZ: -3, maxZ: 3 },
  [TileType.SAND]: { id: TileType.SAND, name: 'Areia da Praia', isSolid: false, isWater: false, colorFallback: '#d4bc78', minZ: -3, maxZ: 3 },
  [TileType.WOOD_FLOOR]: { id: TileType.WOOD_FLOOR, name: 'Chão de Tábuas', isSolid: false, isWater: false, colorFallback: '#9e6a38', minZ: -3, maxZ: 3 },
  [TileType.STONE_WALL]: { id: TileType.STONE_WALL, name: 'Parede de Pedra', isSolid: true, isWater: false, colorFallback: '#4a4a4a', minZ: -3, maxZ: 3 },
  [TileType.WOOD_WALL]: { id: TileType.WOOD_WALL, name: 'Parede de Madeira', isSolid: true, isWater: false, colorFallback: '#6d4522', minZ: -3, maxZ: 3 },
  [TileType.MOUNTAIN_ROCK]: { id: TileType.MOUNTAIN_ROCK, name: 'Muralha de Rocha', isSolid: true, isWater: false, colorFallback: '#555555', minZ: -3, maxZ: 3 },
  [TileType.TREE_OAK]: { id: TileType.TREE_OAK, name: 'Carvalho', isSolid: true, isWater: false, colorFallback: '#1d5e21', minZ: -3, maxZ: 3 },
  [TileType.TREE_PINE]: { id: TileType.TREE_PINE, name: 'Pinheiro', isSolid: true, isWater: false, colorFallback: '#16481a', minZ: -3, maxZ: 3 },
  [TileType.ORE_STONE]: { id: TileType.ORE_STONE, name: 'Veio de Pedra', isSolid: true, isWater: false, colorFallback: '#888888', minZ: -3, maxZ: 3 },
  [TileType.ORE_COPPER]: { id: TileType.ORE_COPPER, name: 'Veio de Cobre', isSolid: true, isWater: false, colorFallback: '#b86538', minZ: -3, maxZ: 3 },
  [TileType.ORE_IRON]: { id: TileType.ORE_IRON, name: 'Veio de Ferro', isSolid: true, isWater: false, colorFallback: '#a6a8b2', minZ: -3, maxZ: 3 },
  [TileType.BUSH]: { id: TileType.BUSH, name: 'Arbusto com Bagas', isSolid: false, isWater: false, colorFallback: '#417d38', minZ: -3, maxZ: 3 },
  [TileType.WELL]: { id: TileType.WELL, name: 'Poço d\'Água', isSolid: true, isWater: false, colorFallback: '#606060', minZ: -3, maxZ: 3 },
  [TileType.WOOD_FENCE]: { id: TileType.WOOD_FENCE, name: 'Cerca de Madeira', isSolid: true, isWater: false, colorFallback: '#82562d', minZ: -3, maxZ: 3 },
  [TileType.STREET_LAMP]: { id: TileType.STREET_LAMP, name: 'Poste de Luz', isSolid: true, isWater: false, colorFallback: '#d69e2e', minZ: -3, maxZ: 3 },
  [TileType.TRAINING_DUMMY]: { id: TileType.TRAINING_DUMMY, name: 'Boneco de Treino', isSolid: true, isWater: false, colorFallback: '#b08d57', minZ: -3, maxZ: 3 },
  // Novos Tiles de Flora Expandida
  [TileType.FLOWER_RED]: { id: TileType.FLOWER_RED, name: 'Flores Vermelhas', isSolid: false, isWater: false, colorFallback: '#e11d48', minZ: -3, maxZ: 3 },
  [TileType.FLOWER_BLUE]: { id: TileType.FLOWER_BLUE, name: 'Flores Azuis', isSolid: false, isWater: false, colorFallback: '#2563eb', minZ: -3, maxZ: 3 },
  [TileType.WILD_MUSHROOM]: { id: TileType.WILD_MUSHROOM, name: 'Cogumelos Silvestres', isSolid: false, isWater: false, colorFallback: '#b45309', minZ: -3, maxZ: 3 },
  [TileType.FERN]: { id: TileType.FERN, name: 'Samambaia Densa', isSolid: false, isWater: false, colorFallback: '#15803d', minZ: -3, maxZ: 3 },
  [TileType.CACTUS]: { id: TileType.CACTUS, name: 'Cacto Árido', isSolid: true, isWater: false, colorFallback: '#166534', minZ: -3, maxZ: 3 },
  [TileType.REEDS]: { id: TileType.REEDS, name: 'Juncos Aquáticos', isSolid: false, isWater: false, colorFallback: '#65a30d', minZ: -3, maxZ: 3 },
  [TileType.FALLEN_LOG]: { id: TileType.FALLEN_LOG, name: 'Tronco Caído', isSolid: false, isWater: false, colorFallback: '#78350f', minZ: -3, maxZ: 3 },
  [TileType.DRY_LEAVES]: { id: TileType.DRY_LEAVES, name: 'Folhas Secas', isSolid: false, isWater: false, colorFallback: '#c2410c', minZ: -3, maxZ: 3 },
  [TileType.MOSS_STONE]: { id: TileType.MOSS_STONE, name: 'Pedra com Musgo', isSolid: false, isWater: false, colorFallback: '#4d7c0f', minZ: -3, maxZ: 3 },
  // Z-Levels (Patch 1.1 & 1.4: 7 Camadas -3..+3)
  [TileType.STAIRS_UP]: { id: TileType.STAIRS_UP, name: 'Escadas para Subir', isSolid: false, isWater: false, colorFallback: '#94a3b8', minZ: -3, maxZ: 2 },
  [TileType.STAIRS_DOWN]: { id: TileType.STAIRS_DOWN, name: 'Escadas para Descer', isSolid: false, isWater: false, colorFallback: '#475569', minZ: -2, maxZ: 3 },
  [TileType.RAMP_UP]: { id: TileType.RAMP_UP, name: 'Rampa de Subida', isSolid: false, isWater: false, colorFallback: '#78716c', minZ: 0, maxZ: 2 },
  [TileType.RAMP_DOWN]: { id: TileType.RAMP_DOWN, name: 'Rampa de Descida', isSolid: false, isWater: false, colorFallback: '#57534e', minZ: 1, maxZ: 3 },
  [TileType.PIT_HOLE]: { id: TileType.PIT_HOLE, name: 'Buraco no Chão (Queda)', isSolid: false, isWater: false, colorFallback: '#0f172a', minZ: -2, maxZ: 3 },
  [TileType.CAVE_FLOOR]: { id: TileType.CAVE_FLOOR, name: 'Chão de Caverna', isSolid: false, isWater: false, colorFallback: '#334155', minZ: -3, maxZ: -1 },
  [TileType.CAVE_WALL]: { id: TileType.CAVE_WALL, name: 'Parede de Caverna', isSolid: true, isWater: false, colorFallback: '#1e293b', minZ: -3, maxZ: -1 },
  [TileType.CAVE_CRYSTAL]: { id: TileType.CAVE_CRYSTAL, name: 'Cristal Bioluminescente', isSolid: true, isWater: false, colorFallback: '#06b6d4', minZ: -3, maxZ: -1 },
  [TileType.MOUNTAIN_PEAK]: { id: TileType.MOUNTAIN_PEAK, name: 'Platô / Pico de Montanha', isSolid: false, isWater: false, colorFallback: '#cbd5e1', minZ: 1, maxZ: 3 },
  [TileType.ORE_GOLD]: { id: TileType.ORE_GOLD, name: 'Veio de Ouro', isSolid: true, isWater: false, colorFallback: '#eab308', minZ: -3, maxZ: 3 },
  [TileType.SNOW_GROUND]: { id: TileType.SNOW_GROUND, name: 'Neve Glacial', isSolid: false, isWater: false, colorFallback: '#e2e8f0', minZ: 0, maxZ: 3 },
  [TileType.ICE_CRYSTAL]: { id: TileType.ICE_CRYSTAL, name: 'Cristal Glacial', isSolid: true, isWater: false, colorFallback: '#38bdf8', minZ: 0, maxZ: 3 },
  [TileType.SWAMP_MUD]: { id: TileType.SWAMP_MUD, name: 'Lama Pantanosa', isSolid: false, isWater: false, colorFallback: '#3f4f26', minZ: 0, maxZ: 0 },
  [TileType.TOXIC_HERB]: { id: TileType.TOXIC_HERB, name: 'Erva Peçonhenta', isSolid: false, isWater: false, colorFallback: '#65a30d', minZ: 0, maxZ: 0 },
  [TileType.GRASS_LUSH]: { id: TileType.GRASS_LUSH, name: 'Grama Viçosa', isSolid: false, isWater: false, colorFallback: '#4aa33c', minZ: -3, maxZ: 3 },
  [TileType.GRASS_CLOVER]: { id: TileType.GRASS_CLOVER, name: 'Grama com Trevos', isSolid: false, isWater: false, colorFallback: '#358c3c', minZ: -3, maxZ: 3 },
  [TileType.GRASS_WILD]: { id: TileType.GRASS_WILD, name: 'Grama Campestre', isSolid: false, isWater: false, colorFallback: '#688c34', minZ: -3, maxZ: 3 },
  [TileType.GRASS_MOSSY]: { id: TileType.GRASS_MOSSY, name: 'Grama Musgosa', isSolid: false, isWater: false, colorFallback: '#2e6e3e', minZ: -3, maxZ: 3 },
  [TileType.GRASS_SHRUB]: { id: TileType.GRASS_SHRUB, name: 'Grama c/ Arbusto', isSolid: false, isWater: false, colorFallback: '#27632a', minZ: -3, maxZ: 3 },
  [TileType.SAND_DUNES]: { id: TileType.SAND_DUNES, name: 'Dunas Onduladas', isSolid: false, isWater: false, colorFallback: '#c7a45a', minZ: -3, maxZ: 10 },
  [TileType.SNOW_DRIFT]: { id: TileType.SNOW_DRIFT, name: 'Neve Acumulada', isSolid: false, isWater: false, colorFallback: '#f1f5f9', minZ: 0, maxZ: 10 },
  [TileType.FRUIT_TREE]: { id: TileType.FRUIT_TREE, name: 'Árvore Frutífera', isSolid: true, isWater: false, colorFallback: '#1f7a32', minZ: 0, maxZ: 10 },
  [TileType.MEDICINAL_HERB]: { id: TileType.MEDICINAL_HERB, name: 'Erva-Estrela Regenerativa', isSolid: false, isWater: false, colorFallback: '#10b981', minZ: 0, maxZ: 10 },
  [TileType.THORN_SNAPPER]: { id: TileType.THORN_SNAPPER, name: 'Espinheiro Reativo', isSolid: false, isWater: false, colorFallback: '#9f1239', minZ: 0, maxZ: 10 },
  [TileType.MOONFLOWER]: { id: TileType.MOONFLOWER, name: 'Flor Lunar Noturna', isSolid: false, isWater: false, colorFallback: '#38bdf8', minZ: 0, maxZ: 10 },
  [TileType.WELL_CHASM]: { id: TileType.WELL_CHASM, name: 'Fosso do Poço (Entrada)', isSolid: false, isWater: false, colorFallback: '#050811', minZ: 0, maxZ: 0 },
  [TileType.WELL_RIM]: { id: TileType.WELL_RIM, name: 'Borda do Poço', isSolid: false, isWater: false, colorFallback: '#64748b', minZ: 0, maxZ: 0 },
  [TileType.DUNGEON_VOID]: { id: TileType.DUNGEON_VOID, name: 'Abismo do Poço', isSolid: true, isWater: false, colorFallback: '#040711', minZ: 0, maxZ: 0 },
  [TileType.DUNGEON_BEDROCK]: { id: TileType.DUNGEON_BEDROCK, name: 'Bedrock Indestrutível', isSolid: false, isWater: false, colorFallback: '#1e1b4b', minZ: 0, maxZ: 0 },
  [TileType.BRIDGE_ANCHOR]: { id: TileType.BRIDGE_ANCHOR, name: 'Âncora de Ponte', isSolid: false, isWater: false, colorFallback: '#f59e0b', minZ: 0, maxZ: 0 },
  [TileType.DUNGEON_BRIDGE]: { id: TileType.DUNGEON_BRIDGE, name: 'Ponte Suspensa', isSolid: false, isWater: false, colorFallback: '#92400e', minZ: 0, maxZ: 0 },
  [TileType.DUNGEON_STAIRS_DOWN]: { id: TileType.DUNGEON_STAIRS_DOWN, name: 'Escada de Descida do Poço', isSolid: false, isWater: false, colorFallback: '#a855f7', minZ: 0, maxZ: 0 },
  [TileType.DUNGEON_TELEPORT]: { id: TileType.DUNGEON_TELEPORT, name: 'Portal Rúnico do Poço', isSolid: false, isWater: false, colorFallback: '#22d3ee', minZ: 0, maxZ: 0 },
  [TileType.DUNGEON_ARENA_GATE]: { id: TileType.DUNGEON_ARENA_GATE, name: 'Portão da Arena do Poço', isSolid: false, isWater: false, colorFallback: '#dc2626', minZ: 0, maxZ: 0 },
  [TileType.AIR_POCKET]: { id: TileType.AIR_POCKET, name: 'Bolsão de Ar (O2)', isSolid: false, isWater: false, colorFallback: '#38bdf8', minZ: 0, maxZ: 0 },
  [TileType.OXYGEN_MUSHROOM]: { id: TileType.OXYGEN_MUSHROOM, name: 'Cogumelo de Oxigênio', isSolid: false, isWater: false, colorFallback: '#2dd4bf', minZ: 0, maxZ: 0 },
  [TileType.ROPE]: { id: TileType.ROPE, name: 'Corda de Escalada', isSolid: false, isWater: false, colorFallback: '#d97706', minZ: 0, maxZ: 0 },
  [TileType.UPDRAFT]: { id: TileType.UPDRAFT, name: 'Corrente de Ar Ascendente', isSolid: false, isWater: false, colorFallback: '#bae6fd', minZ: 0, maxZ: 0 },
  [TileType.LOOTBOX]: { id: TileType.LOOTBOX, name: 'Caixa de Suprimentos', isSolid: false, isWater: false, colorFallback: '#f59e0b', minZ: 0, maxZ: 0 },
  [TileType.WATERFALL]: { id: TileType.WATERFALL, name: "Queda d'Água", isSolid: false, isWater: true, colorFallback: '#38bdf8', minZ: 0, maxZ: 0 },
  [TileType.DUNGEON_SPIKES]: { id: TileType.DUNGEON_SPIKES, name: 'Espinhos Abissais', isSolid: false, isWater: false, colorFallback: '#94a3b8', minZ: 0, maxZ: 0 },
  [TileType.DUNGEON_STALACTITE]: { id: TileType.DUNGEON_STALACTITE, name: 'Estalactite Instável', isSolid: false, isWater: false, colorFallback: '#64748b', minZ: 0, maxZ: 0 },
};
