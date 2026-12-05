/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ambientNpcManager.ts - Vida Urbana & Estradas (Patch 1.6 - Etapa B).
 * - 50+ NPCs ambiente não-interativos distribuídos por cidades, distritos e estradas.
 * - Papéis: guard, porter, artisan, farmer, scholar, noble, citizen, caravan_escort.
 * - Rotinas por distrito, ciclo dia/noite (vigília com lanternas vs descanso) e clima severo (abrigo).
 * - Simulação em 2 camadas (60 FPS próximo ao jogador, leve em background) para zero queda de FPS.
 */

import type { WorldManager } from './world';
import type { SettlementDefinition, SettlementBuilding, DistrictTag } from './data/settlementData';
import type { WeatherType } from './weatherManager';
import { sampleRoadEdgeWaypoints } from '../world/roadNetwork';

export type AmbientNpcRole =
  | 'guard'
  | 'porter'
  | 'artisan'
  | 'farmer'
  | 'scholar'
  | 'noble'
  | 'citizen'
  | 'caravan_escort';

export type AmbientRoutineState =
  | 'working'
  | 'walking'
  | 'patrolling'
  | 'resting'
  | 'sheltering'
  | 'traveling';

export interface AmbientNpc {
  id: string;
  name: string;
  role: AmbientNpcRole;
  settlementId: string;
  factionId: string;
  districtTag: DistrictTag | 'Road';
  tileX: number;
  tileY: number;
  z: number;
  renderX: number;
  renderY: number;
  facing: 'up' | 'down' | 'left' | 'right';
  homeX: number;
  homeY: number;
  workX: number;
  workY: number;
  patrolPoints: Array<{ x: number; y: number }>;
  patrolIndex: number;
  patrolDir: 1 | -1;
  routineState: AmbientRoutineState;
  routineLabel: string;
  primaryColor: string;
  secondaryColor: string;
  hairColor: string;
  skinColor: string;
  carryingCrate?: boolean;
  hasLantern?: boolean;
  isMoving: boolean;
  moveProgress: number;
  startTileX: number;
  startTileY: number;
  targetTileX: number;
  targetTileY: number;
  moveSpeed: number;
  waitUntilSec: number;
  bgAccumSec: number;
  activeSpeech?: { text: string; expiresAtSec: number; color?: string } | null;
  lastSpeechAtSec?: number;
  wellId?: string | null;
  dungeonFloor?: number;
}

export interface AmbientRoutineSummary {
  total: number;
  working: number;
  walking: number;
  patrolling: number;
  resting: number;
  sheltering: number;
  traveling: number;
}

const FIRST_NAMES = [
  'Alden', 'Bram', 'Cora', 'Darian', 'Elara', 'Fenn', 'Garrick', 'Helena',
  'Ivo', 'Jora', 'Kael', 'Lina', 'Merek', 'Nora', 'Orin', 'Petra',
  'Quin', 'Rowan', 'Soren', 'Talia', 'Ulric', 'Vera', 'Wren', 'Yara',
];

const ROLE_COLORS: Record<AmbientNpcRole, Array<{ primary: string; secondary: string }>> = {
  guard: [
    { primary: '#334155', secondary: '#cbd5e1' },
    { primary: '#1e3a8a', secondary: '#94a3b8' },
  ],
  porter: [
    { primary: '#92400e', secondary: '#d97706' },
    { primary: '#78350f', secondary: '#b45309' },
  ],
  artisan: [
    { primary: '#7c2d12', secondary: '#fb923c' },
    { primary: '#475569', secondary: '#f59e0b' },
  ],
  farmer: [
    { primary: '#3f6212', secondary: '#a3e635' },
    { primary: '#65a30d', secondary: '#fde047' },
  ],
  scholar: [
    { primary: '#4c1d95', secondary: '#a78bfa' },
    { primary: '#1e40af', secondary: '#38bdf8' },
  ],
  noble: [
    { primary: '#881337', secondary: '#facc15' },
    { primary: '#581c87', secondary: '#fde047' },
  ],
  citizen: [
    { primary: '#0f766e', secondary: '#5eead4' },
    { primary: '#0369a1', secondary: '#7dd3fc' },
    { primary: '#713f12', secondary: '#fde68a' },
    { primary: '#4b5563', secondary: '#d1d5db' },
  ],
  caravan_escort: [
    { primary: '#854d0e', secondary: '#facc15' },
    { primary: '#166534', secondary: '#fbbf24' },
  ],
};

const ROLE_CHATTER: Record<AmbientNpcRole, string[]> = {
  guard: [
    'Muralhas seguras e portões sob vigília.',
    'Mantenha a lâmina embainhada na praça.',
    'Patrulha concluída no perímetro sul.',
  ],
  porter: [
    'Esses caixotes de minério pesam uma tonelada!',
    'Mais suprimentos chegando para o mercado.',
    'Comércio aquecido hoje em toda a cidade!',
  ],
  artisan: [
    'O fole não para enquanto houver pedido de aço.',
    'Madeira curada e ferro batido de primeira.',
    'Mais uma remessa pronta para entrega.',
  ],
  farmer: [
    'As mudas estão respondendo bem ao solo.',
    'Precisamos levar estas ervas antes do pôr do sol.',
    'Colheita farta garante pão na mesa.',
  ],
  scholar: [
    'Os registros antigos apontam veios profundos...',
    'Curioso padrão geométrico nestas pedras.',
    'Estudando os mapas das rotas comerciais.',
  ],
  noble: [
    'Os impostos do distrito estão em ordem.',
    'As caravanas trazem sedas finas do oeste.',
    'A ordem mantém a prosperidade urbana.',
  ],
  citizen: [
    'Que movimento bom na feira hoje!',
    'Ouvi dizer que há baús nos andares altos...',
    'As estradas parecem bem mais movimentadas.',
  ],
  caravan_escort: [
    'Rota limpa até o próximo entreposto!',
    'Cuidado com bandidos fora da estrada pavimentada.',
    'Carga escoltada e inventário conferido.',
  ],
};

function hashInt(seed: number): number {
  let h = (seed | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return Math.abs(h ^ (h >>> 16));
}

function getDoorSpot(b: SettlementBuilding, chunkBaseX: number, chunkBaseY: number): { x: number; y: number } {
  const bx = chunkBaseX + b.x;
  const by = chunkBaseY + b.y;
  if (b.doorSide === 'north') return { x: bx + Math.floor(b.width / 2), y: by - 1 };
  if (b.doorSide === 'south') return { x: bx + Math.floor(b.width / 2), y: by + b.height };
  if (b.doorSide === 'west') return { x: bx - 1, y: by + Math.floor(b.height / 2) };
  return { x: bx + b.width, y: by + Math.floor(b.height / 2) };
}

/**
 * Patch 5.3 Etapa 1: Desloca âncoras de casa/trabalho 2 tiles para longe das portas,
 * evitando engarrafamento nas entradas dos prédios.
 */
function getAnchorAwayFromDoor(
  b: SettlementBuilding,
  chunkBaseX: number,
  chunkBaseY: number,
  slotIndex: number
): { x: number; y: number } {
  const door = getDoorSpot(b, chunkBaseX, chunkBaseY);
  const lateralSign = slotIndex % 2 === 0 ? 1 : -1;
  if (b.doorSide === 'north') return { x: door.x + lateralSign * 2, y: door.y - 1 };
  if (b.doorSide === 'south') return { x: door.x + lateralSign * 2, y: door.y + 1 };
  if (b.doorSide === 'west') return { x: door.x - 1, y: door.y + lateralSign * 2 };
  return { x: door.x + 1, y: door.y + lateralSign * 2 };
}

function findSafeLoadedTile(
  world: WorldManager,
  targetX: number,
  targetY: number,
  z: number
): { x: number; y: number } {
  const cx = Math.floor(targetX / 100);
  const cy = Math.floor(targetY / 100);
  if (!world.hasChunk(cx, cy)) {
    return { x: targetX, y: targetY };
  }
  if (!world.isSolid(targetX, targetY, z)) {
    return { x: targetX, y: targetY };
  }
  for (let r = 1; r <= 5; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const nx = targetX + dx;
        const ny = targetY + dy;
        const ncx = Math.floor(nx / 100);
        const ncy = Math.floor(ny / 100);
        if (!world.hasChunk(ncx, ncy) || !world.isSolid(nx, ny, z)) {
          return { x: nx, y: ny };
        }
      }
    }
  }
  return { x: targetX, y: targetY };
}

export class AmbientNpcManager {
  public npcs: Map<string, AmbientNpc> = new Map();
  private populatedSettlements: Set<string> = new Set();
  private lastGlobalSpeechAtSec: number = -999;
  private maxTotalNpcs: number = 140;

  public clear() {
    this.npcs.clear();
    this.populatedSettlements.clear();
  }

  public seedFromWorld(world: WorldManager) {
    this.clear();

    // 1. Povoar todos os assentamentos conhecidos (Porto Seguro recebe 22 cidadãos, demais 4..12)
    for (const s of world.settlementManager.settlements.values()) {
      this.populateSettlement(s, world);
    }

    // 2. Povoar escoltas de caravana circulando nas estradas inter-cidades (Z=0)
    const graph = world.getRoadGraph();
    const sortedEdges = [...graph.edges].sort((a, b) => {
      const rank = (t: string) => (t === 'primary' ? 0 : t === 'secondary' ? 1 : 2);
      return rank(a.tier) - rank(b.tier) || a.lengthTiles - b.lengthTiles;
    });

    const targetEscorts = Math.min(14, sortedEdges.length);
    for (let i = 0; i < targetEscorts; i++) {
      const edge = sortedEdges[i];
      const waypoints = sampleRoadEdgeWaypoints(edge, graph.nodesById, 6);
      if (waypoints.length < 3) continue;

      const startIdx = Math.min(waypoints.length - 2, Math.max(1, Math.floor((waypoints.length * ((i % 3) + 1)) / 4)));
      const startPt = waypoints[startIdx];
      const safeStart = findSafeLoadedTile(world, startPt.x, startPt.y, 0);
      const h = hashInt(i * 7919 + waypoints.length * 31);
      const palette = ROLE_COLORS.caravan_escort[h % ROLE_COLORS.caravan_escort.length];

      const id = `ambient_caravan_${edge.id}_${i}`;
      const npc: AmbientNpc = {
        id,
        name: `Escolta ${FIRST_NAMES[h % FIRST_NAMES.length]}`,
        role: 'caravan_escort',
        settlementId: edge.fromId,
        factionId: graph.nodesById[edge.fromId]?.factionId || 'faction_porto_seguro',
        districtTag: 'Road',
        tileX: safeStart.x,
        tileY: safeStart.y,
        z: 0,
        renderX: safeStart.x,
        renderY: safeStart.y,
        facing: 'right',
        homeX: waypoints[0].x,
        homeY: waypoints[0].y,
        workX: waypoints[waypoints.length - 1].x,
        workY: waypoints[waypoints.length - 1].y,
        patrolPoints: waypoints,
        patrolIndex: Math.min(waypoints.length - 1, startIdx + 1),
        patrolDir: i % 2 === 0 ? 1 : -1,
        routineState: 'traveling',
        routineLabel: 'Escoltando caravana na estrada',
        primaryColor: palette.primary,
        secondaryColor: palette.secondary,
        hairColor: h % 2 === 0 ? '#451a03' : '#1e293b',
        skinColor: h % 3 === 0 ? '#f1c27d' : '#fed7aa',
        carryingCrate: i % 2 === 0,
        hasLantern: false,
        isMoving: false,
        moveProgress: 0,
        startTileX: safeStart.x,
        startTileY: safeStart.y,
        targetTileX: safeStart.x,
        targetTileY: safeStart.y,
        moveSpeed: 2.1,
        waitUntilSec: 0,
        bgAccumSec: (i * 0.13) % 0.75,
        activeSpeech: null,
        lastSpeechAtSec: -60,
      };
      this.npcs.set(npc.id, npc);
    }
  }

  public syncDiscoveredSettlements(world: WorldManager) {
    if (this.npcs.size >= this.maxTotalNpcs) return;
    for (const s of world.settlementManager.settlements.values()) {
      if (!this.populatedSettlements.has(s.id)) {
        this.populateSettlement(s, world);
        if (this.npcs.size >= this.maxTotalNpcs) break;
      }
    }
  }

  private populateSettlement(s: SettlementDefinition, world: WorldManager) {
    if (this.populatedSettlements.has(s.id)) return;
    this.populatedSettlements.add(s.id);

    const countByType: Record<string, number> = {
      metropolis: 22,
      city: 12,
      town: 10,
      sanctuary: 8,
      outpost: 7,
      village: 7,
      camp: 6,
      ruin: 4,
    };
    const desiredCount = s.id === 'settlement_porto_seguro' ? 22 : (countByType[s.type] ?? 6);
    const baseX = s.chunkX * 100;
    const baseY = s.chunkY * 100;
    const cx = baseX + s.centerX;
    const cy = baseY + s.centerY;
    const rad = Math.max(6, Math.min(18, Math.floor(s.radius * 0.72)));

    // Âncoras a partir das portas dos edifícios do assentamento
    const buildingDoors = (s.buildings || []).map((b) => ({
      building: b,
      door: getDoorSpot(b, baseX, baseY),
    }));

    const rolePool: AmbientNpcRole[] =
      s.id === 'settlement_porto_seguro'
        ? [
            'guard', 'guard', 'guard', 'guard',
            'porter', 'porter', 'porter', 'porter',
            'artisan', 'artisan', 'artisan',
            'farmer', 'farmer', 'farmer',
            'scholar', 'scholar',
            'noble', 'noble',
            'citizen', 'citizen', 'citizen', 'citizen',
          ]
        : s.type === 'outpost'
        ? ['guard', 'guard', 'guard', 'artisan', 'porter', 'citizen', 'scholar']
        : s.type === 'sanctuary'
        ? ['scholar', 'scholar', 'farmer', 'farmer', 'guard', 'citizen', 'artisan', 'noble']
        : s.type === 'ruin'
        ? ['scholar', 'scholar', 'guard', 'citizen']
        : ['guard', 'guard', 'porter', 'porter', 'artisan', 'farmer', 'citizen', 'citizen', 'noble', 'scholar', 'citizen', 'artisan'];

    for (let i = 0; i < desiredCount; i++) {
      if (this.npcs.size >= this.maxTotalNpcs) break;

      const h = hashInt(i * 4999 + cx * 37 + cy * 91 + s.id.length * 13);
      const role = rolePool[i % rolePool.length];
      const paletteList = ROLE_COLORS[role];
      const palette = paletteList[h % paletteList.length];

      // Define distrito e rota coerente com o papel
      let districtTag: DistrictTag = 'Residential';
      if (role === 'guard') districtTag = 'Noble';
      else if (role === 'porter') districtTag = 'Market';
      else if (role === 'artisan') districtTag = 'Industrial';
      else if (role === 'scholar') districtTag = s.type === 'ruin' ? 'Ruins' : 'Noble';
      else if (role === 'noble') districtTag = 'Noble';

      // Escolhe porta de prédio como abrigo/lar e ponto de trabalho
      const anchorEntry = buildingDoors.length > 0 ? buildingDoors[i % buildingDoors.length] : null;
      const altEntry = buildingDoors.length > 1 ? buildingDoors[(i + 1) % buildingDoors.length] : anchorEntry;

      let workX = cx + ((h % 7) - 3);
      let workY = cy + (((h >> 3) % 7) - 3);
      let homeX = cx + (((h >> 5) % 9) - 4);
      let homeY = cy + (((h >> 7) % 9) - 4);

      if (anchorEntry) {
        const homeAnchor = getAnchorAwayFromDoor(anchorEntry.building, baseX, baseY, i);
        const workBuilding = altEntry ? altEntry.building : anchorEntry.building;
        const workAnchor = getAnchorAwayFromDoor(workBuilding, baseX, baseY, i + 1);
        homeX = homeAnchor.x;
        homeY = homeAnchor.y;
        workX = workAnchor.x;
        workY = workAnchor.y;
      }

      // Pontos de patrulha / passeio pelas ruas
      let patrolPoints: Array<{ x: number; y: number }>;
      if (role === 'guard') {
        const ring = Math.max(5, Math.min(13, rad - 2));
        if (i % 4 === 0) {
          patrolPoints = [
            { x: cx - 4, y: cy - ring },
            { x: cx + 4, y: cy - ring },
            { x: cx + 4, y: cy - 4 },
            { x: cx - 4, y: cy - 4 },
          ];
        } else if (i % 4 === 1) {
          patrolPoints = [
            { x: cx - 4, y: cy + ring },
            { x: cx + 4, y: cy + ring },
            { x: cx + 4, y: cy + 4 },
            { x: cx - 4, y: cy + 4 },
          ];
        } else if (i % 4 === 2) {
          patrolPoints = [
            { x: cx + ring, y: cy - 4 },
            { x: cx + ring, y: cy + 4 },
            { x: cx + 5, y: cy + 4 },
            { x: cx + 5, y: cy - 4 },
          ];
        } else {
          patrolPoints = [
            { x: cx - ring, y: cy - 4 },
            { x: cx - ring, y: cy + 4 },
            { x: cx - 5, y: cy + 4 },
            { x: cx - 5, y: cy - 4 },
          ];
        }
      } else if (role === 'porter') {
        patrolPoints = [
          { x: homeX, y: homeY },
          { x: cx - 2, y: cy + ((i % 2 === 0) ? 2 : -2) },
          { x: workX, y: workY },
          { x: cx + 2, y: cy },
        ];
      } else if (role === 'farmer') {
        const fx = cx + ((i % 2 === 0) ? 6 : -6);
        const fy = cy + ((i % 3 === 0) ? 7 : -7);
        patrolPoints = [
          { x: fx, y: fy },
          { x: fx + 3, y: fy },
          { x: fx + 3, y: fy + 2 },
          { x: workX, y: workY },
        ];
      } else {
        const ox = ((h % 11) - 5);
        const oy = (((h >> 4) % 11) - 5);
        patrolPoints = [
          { x: homeX, y: homeY },
          { x: cx + ox, y: cy + oy },
          { x: cx - Math.sign(ox || 1) * 3, y: cy + Math.sign(oy || 1) * 3 },
          { x: workX, y: workY },
        ];
      }

      // Garante segurança do tile inicial sem forçar carregamento de chunks distantes
      const initialPt = patrolPoints[i % patrolPoints.length];
      const safeStart = findSafeLoadedTile(world, initialPt.x, initialPt.y, s.zLevel);
      const safeHome = findSafeLoadedTile(world, homeX, homeY, s.zLevel);
      const safeWork = findSafeLoadedTile(world, workX, workY, s.zLevel);

      const id = `ambient_${s.id}_${i}_${role}`;
      const npc: AmbientNpc = {
        id,
        name: FIRST_NAMES[(h + i) % FIRST_NAMES.length],
        role,
        settlementId: s.id,
        factionId: s.factionId,
        districtTag,
        tileX: safeStart.x,
        tileY: safeStart.y,
        z: s.zLevel,
        renderX: safeStart.x,
        renderY: safeStart.y,
        facing: (['down', 'left', 'right', 'up'] as const)[h % 4],
        homeX: safeHome.x,
        homeY: safeHome.y,
        workX: safeWork.x,
        workY: safeWork.y,
        patrolPoints,
        patrolIndex: (i + 1) % patrolPoints.length,
        patrolDir: 1,
        routineState: role === 'guard' ? 'patrolling' : role === 'artisan' || role === 'farmer' ? 'working' : 'walking',
        routineLabel: role === 'guard' ? 'Patrulhando distrito' : role === 'porter' ? 'Transportando carga' : 'Em atividade urbana',
        primaryColor: palette.primary,
        secondaryColor: palette.secondary,
        hairColor: h % 4 === 0 ? '#92400e' : h % 4 === 1 ? '#1e293b' : h % 4 === 2 ? '#cbd5e1' : '#78350f',
        skinColor: h % 3 === 0 ? '#f1c27d' : '#fed7aa',
        carryingCrate: role === 'porter',
        hasLantern: false,
        isMoving: false,
        moveProgress: 0,
        startTileX: safeStart.x,
        startTileY: safeStart.y,
        targetTileX: safeStart.x,
        targetTileY: safeStart.y,
        moveSpeed: role === 'porter' ? 1.55 : role === 'guard' ? 1.85 : 1.7 + (h % 4) * 0.1,
        waitUntilSec: (i % 5) * 0.4,
        bgAccumSec: (i * 0.11) % 0.75,
        activeSpeech: null,
        lastSpeechAtSec: -60,
      };
      this.npcs.set(id, npc);
    }
  }

  public populatePacifiedWell(
    wellId: string,
    wellName: string,
    floor: number,
    entryX: number,
    entryY: number,
    world: WorldManager
  ) {
    const key = `well_extension_${wellId}_${floor}`;
    if (this.populatedSettlements.has(key)) return;
    this.populatedSettlements.add(key);

    const roles: Array<{ role: AmbientNpcRole; ox: number; oy: number; label: string }> = [
      { role: 'guard', ox: 1, oy: 0, label: `Guarda da Extensão (${wellName})` },
      { role: 'scholar', ox: 0, oy: 2, label: `Erudito do Poço Pacificado` },
      { role: 'artisan', ox: -1, oy: 2, label: `Artesão das Rochas Abissais` },
      { role: 'citizen', ox: 2, oy: 1, label: `Morador de ${wellName}` },
    ];

    for (let i = 0; i < roles.length; i++) {
      const r = roles[i];
      let sx = entryX + r.ox;
      let sy = entryY + r.oy;
      if (!world.wellDungeon.isWalkable(wellId, floor, sx, sy)) {
        sx = entryX;
        sy = entryY + 1;
      }
      const p2 = world.wellDungeon.isWalkable(wellId, floor, sx + 1, sy) ? { x: sx + 1, y: sy } : { x: sx, y: sy };
      const p3 = world.wellDungeon.isWalkable(wellId, floor, sx, sy + 1) ? { x: sx, y: sy + 1 } : { x: sx, y: sy };
      const h = hashInt(i * 4099 + wellId.length * 131 + floor);
      const palette = ROLE_COLORS[r.role][h % ROLE_COLORS[r.role].length];
      const id = `ambient_well_${wellId}_${floor}_${i}`;

      this.npcs.set(id, {
        id,
        name: `${FIRST_NAMES[h % FIRST_NAMES.length]} (Poço)`,
        role: r.role,
        settlementId: 'settlement_porto_seguro',
        factionId: 'faction_porto_seguro',
        districtTag: 'DungeonEntrance',
        tileX: sx,
        tileY: sy,
        z: 0,
        wellId,
        dungeonFloor: floor,
        renderX: sx,
        renderY: sy,
        facing: 'down',
        homeX: sx,
        homeY: sy,
        workX: p2.x,
        workY: p2.y,
        patrolPoints: [{ x: sx, y: sy }, p2, p3],
        patrolIndex: 1,
        patrolDir: 1,
        routineState: r.role === 'guard' ? 'patrolling' : 'working',
        routineLabel: r.label,
        primaryColor: palette.primary,
        secondaryColor: palette.secondary,
        hairColor: h % 2 === 0 ? '#cbd5e1' : '#92400e',
        skinColor: '#f1c27d',
        carryingCrate: false,
        hasLantern: false,
        isMoving: false,
        moveProgress: 0,
        startTileX: sx,
        startTileY: sy,
        targetTileX: sx,
        targetTileY: sy,
        moveSpeed: 1.5,
        waitUntilSec: i * 0.5,
        bgAccumSec: 0,
        activeSpeech: null,
        lastSpeechAtSec: -60,
      });
    }
  }

  public clearPacifiedWellNpcs() {
    for (const [id, npc] of Array.from(this.npcs.entries())) {
      if ((npc.dungeonFloor ?? 0) > 0 || id.startsWith('ambient_well_')) {
        this.npcs.delete(id);
      }
    }
    for (const k of Array.from(this.populatedSettlements)) {
      if (k.startsWith('well_extension_')) {
        this.populatedSettlements.delete(k);
      }
    }
  }

  public getAmbientNpcAt(
    worldX: number,
    worldY: number,
    z: number,
    wellId: string | null = null,
    dungeonFloor: number = 0
  ): AmbientNpc | null {
    for (const npc of this.npcs.values()) {
      if (
        npc.z === z &&
        (npc.wellId ?? null) === (wellId ?? null) &&
        (npc.dungeonFloor ?? 0) === dungeonFloor &&
        ((npc.tileX === worldX && npc.tileY === worldY) ||
          (npc.isMoving && npc.targetTileX === worldX && npc.targetTileY === worldY))
      ) {
        return npc;
      }
    }
    return null;
  }

  public isTileOccupied(
    worldX: number,
    worldY: number,
    z: number,
    wellId: string | null = null,
    dungeonFloor: number = 0,
    excludeId?: string
  ): boolean {
    for (const other of this.npcs.values()) {
      if (excludeId && other.id === excludeId) continue;
      if (
        other.z === z &&
        (other.wellId ?? null) === (wellId ?? null) &&
        (other.dungeonFloor ?? 0) === dungeonFloor &&
        ((other.tileX === worldX && other.tileY === worldY) ||
          (other.isMoving && other.targetTileX === worldX && other.targetTileY === worldY))
      ) {
        return true;
      }
    }
    return false;
  }

  public getRoutineSummary(): AmbientRoutineSummary {
    let total = 0;
    let working = 0;
    let walking = 0;
    let patrolling = 0;
    let resting = 0;
    let sheltering = 0;
    let traveling = 0;

    for (const npc of this.npcs.values()) {
      total++;
      if (npc.routineState === 'working') working++;
      else if (npc.routineState === 'walking') walking++;
      else if (npc.routineState === 'patrolling') patrolling++;
      else if (npc.routineState === 'resting') resting++;
      else if (npc.routineState === 'sheltering') sheltering++;
      else if (npc.routineState === 'traveling') traveling++;
    }

    return { total, working, walking, patrolling, resting, sheltering, traveling };
  }

  public update(
    dt: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    timeSec: number,
    periodName: string,
    weatherType: WeatherType,
    world: WorldManager,
    isTileBlockedByBuilding?: (x: number, y: number) => boolean,
    playerWellId: string | null = null,
    playerDungeonFloor: number = 0,
    isTileBlockedByNpc?: (x: number, y: number, z: number) => boolean
  ) {
    const isNight = periodName === 'Noite' || periodName === 'Madrugada';
    const isSevereWeather = weatherType === 'storm' || weatherType === 'blizzard';

    for (const npc of this.npcs.values()) {
      if (npc.activeSpeech && timeSec >= npc.activeSpeech.expiresAtSec) {
        npc.activeSpeech = null;
      }

      // 1. Determinar rotina por papel, clima e ciclo dia/noite
      let goalX = npc.tileX;
      let goalY = npc.tileY;

      if (isSevereWeather && npc.role !== 'guard' && npc.role !== 'caravan_escort') {
        npc.routineState = 'sheltering';
        npc.routineLabel = weatherType === 'blizzard' ? 'Abrigado da nevasca' : 'Abrigado da tempestade';
        npc.hasLantern = false;
        goalX = npc.homeX;
        goalY = npc.homeY;
      } else if (isNight && npc.role !== 'guard' && npc.role !== 'caravan_escort') {
        npc.routineState = 'resting';
        npc.routineLabel = 'Descansando em casa';
        npc.hasLantern = false;
        goalX = npc.homeX;
        goalY = npc.homeY;
      } else if (npc.role === 'caravan_escort') {
        npc.routineState = 'traveling';
        npc.hasLantern = isNight;
        npc.routineLabel = isNight ? 'Comboio noturno na estrada' : 'Comboio comercial na estrada';
        const pt = npc.patrolPoints[npc.patrolIndex] || { x: npc.homeX, y: npc.homeY };
        goalX = pt.x;
        goalY = pt.y;
        if (Math.abs(npc.tileX - goalX) <= 1 && Math.abs(npc.tileY - goalY) <= 1) {
          let nextIdx = npc.patrolIndex + npc.patrolDir;
          if (nextIdx >= npc.patrolPoints.length || nextIdx < 0) {
            npc.patrolDir = npc.patrolDir === 1 ? -1 : 1;
            nextIdx = Math.max(0, Math.min(npc.patrolPoints.length - 1, npc.patrolIndex + npc.patrolDir));
          }
          npc.patrolIndex = nextIdx;
        }
      } else if (npc.role === 'guard') {
        npc.routineState = 'patrolling';
        npc.hasLantern = isNight;
        npc.routineLabel = isNight ? 'Vigia noturna com lanterna' : 'Patrulhando distrito';
        const pt = npc.patrolPoints[npc.patrolIndex] || { x: npc.workX, y: npc.workY };
        goalX = pt.x;
        goalY = pt.y;
        if (npc.tileX === goalX && npc.tileY === goalY && timeSec >= npc.waitUntilSec) {
          npc.patrolIndex = (npc.patrolIndex + 1) % Math.max(1, npc.patrolPoints.length);
          npc.waitUntilSec = timeSec + 1.2;
        }
      } else {
        npc.hasLantern = false;
        const pt = npc.patrolPoints[npc.patrolIndex] || { x: npc.workX, y: npc.workY };
        goalX = pt.x;
        goalY = pt.y;
        npc.routineState =
          npc.role === 'artisan' || npc.role === 'farmer' || npc.role === 'porter'
            ? npc.patrolIndex % 2 === 0
              ? 'working'
              : 'walking'
            : 'walking';
        npc.routineLabel =
          npc.role === 'porter'
            ? 'Transportando mercadorias'
            : npc.role === 'artisan'
            ? 'Trabalhando na oficina'
            : npc.role === 'farmer'
            ? 'Cuidando da lavoura'
            : npc.role === 'scholar'
            ? 'Estudando o distrito'
            : npc.role === 'noble'
            ? 'Circulando pelo bairro alto'
            : 'Caminhando pela cidade';

        if (npc.tileX === goalX && npc.tileY === goalY && timeSec >= npc.waitUntilSec) {
          npc.patrolIndex = (npc.patrolIndex + 1) % Math.max(1, npc.patrolPoints.length);
          npc.waitUntilSec = timeSec + (npc.role === 'artisan' ? 3.0 : 1.8);
        }
      }

      const sameDimension =
        (npc.wellId ?? null) === (playerWellId ?? null) &&
        (npc.dungeonFloor ?? 0) === playerDungeonFloor;
      const distToPlayer = sameDimension ? Math.hypot(playerX - npc.tileX, playerY - npc.tileY) : 9999;

      // 2. Camada Próxima (<= 45 tiles): interpolação suave 60 FPS + colisão + fala ocasional
      if (sameDimension && distToPlayer <= 45) {
        if (npc.isMoving) {
          npc.moveProgress += dt * npc.moveSpeed;
          if (npc.moveProgress >= 1) {
            npc.tileX = npc.targetTileX;
            npc.tileY = npc.targetTileY;
            npc.renderX = npc.tileX;
            npc.renderY = npc.tileY;
            npc.isMoving = false;
            npc.moveProgress = 0;
          } else {
            npc.renderX = npc.startTileX + (npc.targetTileX - npc.startTileX) * npc.moveProgress;
            npc.renderY = npc.startTileY + (npc.targetTileY - npc.startTileY) * npc.moveProgress;
          }
        } else if (timeSec >= npc.waitUntilSec && (npc.tileX !== goalX || npc.tileY !== goalY)) {
          this.stepNearNpcToward(
            npc,
            goalX,
            goalY,
            playerX,
            playerY,
            playerZ,
            world,
            isTileBlockedByBuilding,
            timeSec,
            isTileBlockedByNpc
          );
        }

        // Fala sutil e esparsa quando o jogador passa perto (sem exigir clique ou modal)
        if (
          npc.z === playerZ &&
          distToPlayer <= 6.5 &&
          timeSec - this.lastGlobalSpeechAtSec >= 7.5 &&
          timeSec - (npc.lastSpeechAtSec ?? -60) >= 32
        ) {
          const pool = ROLE_CHATTER[npc.role];
          const text = (npc.dungeonFloor ?? 0) > 0
            ? 'Este Poço agora faz parte da cidade — seguro e produtivo!'
            : isSevereWeather
            ? 'Melhor buscar abrigo antes que o temporal piore!'
            : isNight && npc.role === 'guard'
            ? 'Lanterna acesa e olhos abertos até o amanhecer.'
            : pool[Math.floor(Math.random() * pool.length)];

          npc.activeSpeech = {
            text,
            expiresAtSec: timeSec + 3.6,
            color: npc.role === 'guard' ? '#93c5fd' : npc.role === 'caravan_escort' ? '#fde047' : '#e2e8f0',
          };
          npc.lastSpeechAtSec = timeSec;
          this.lastGlobalSpeechAtSec = timeSec;
        }
      } else {
        // 3. Camada Background (> 45 tiles ou outra dimensão): atualização leve sem carregar chunks
        if (npc.isMoving) {
          npc.tileX = npc.targetTileX;
          npc.tileY = npc.targetTileY;
          npc.isMoving = false;
          npc.moveProgress = 0;
        }
        npc.renderX = npc.tileX;
        npc.renderY = npc.tileY;
        if ((npc.dungeonFloor ?? 0) > 0) continue;

        npc.bgAccumSec += dt;
        if (npc.bgAccumSec >= 0.75) {
          npc.bgAccumSec = 0;
          if (timeSec >= npc.waitUntilSec && (npc.tileX !== goalX || npc.tileY !== goalY)) {
            const dx = goalX - npc.tileX;
            const dy = goalY - npc.tileY;
            let stepX = 0;
            let stepY = 0;
            if (Math.abs(dx) >= Math.abs(dy)) {
              stepX = Math.sign(dx);
            } else {
              stepY = Math.sign(dy);
            }
            const nx = npc.tileX + stepX;
            const ny = npc.tileY + stepY;
            const ncx = Math.floor(nx / 100);
            const ncy = Math.floor(ny / 100);
            // Patch 5.3 Etapa 1: Respeitar isTileBlockedByBuilding também na camada background
            const blocked =
              (world.hasChunk(ncx, ncy) && world.isSolid(nx, ny, npc.z)) ||
              (npc.z === 0 && !!isTileBlockedByBuilding && isTileBlockedByBuilding(nx, ny));
            if (!blocked) {
              npc.facing = stepX > 0 ? 'right' : stepX < 0 ? 'left' : stepY > 0 ? 'down' : 'up';
              npc.tileX = nx;
              npc.tileY = ny;
              npc.renderX = nx;
              npc.renderY = ny;
            } else if (npc.patrolPoints.length > 1) {
              npc.patrolIndex = (npc.patrolIndex + 1) % npc.patrolPoints.length;
            }
          }
        }
      }
    }
  }

  private stepNearNpcToward(
    npc: AmbientNpc,
    goalX: number,
    goalY: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    world: WorldManager,
    isTileBlockedByBuilding: ((x: number, y: number) => boolean) | undefined,
    timeSec: number,
    isTileBlockedByNpc?: (x: number, y: number, z: number) => boolean
  ) {
    const dx = goalX - npc.tileX;
    const dy = goalY - npc.tileY;
    if (dx === 0 && dy === 0) return;

    const canStepTile = (tx: number, ty: number): boolean => {
      if (npc.z === playerZ && tx === playerX && ty === playerY) return false;
      if (npc.wellId && (npc.dungeonFloor ?? 0) > 0) {
        if (!world.wellDungeon.isWalkable(npc.wellId, npc.dungeonFloor!, tx, ty)) return false;
      } else {
        const cx = Math.floor(tx / 100);
        const cy = Math.floor(ty / 100);
        if (world.hasChunk(cx, cy) && world.isSolid(tx, ty, npc.z)) return false;
        if (npc.z === 0 && isTileBlockedByBuilding && isTileBlockedByBuilding(tx, ty)) return false;
      }
      // Patch 5.3 Etapa 1: Anti-empilhamento entre NPCs ambiente e lojistas
      if (this.isTileOccupied(tx, ty, npc.z, npc.wellId ?? null, npc.dungeonFloor ?? 0, npc.id)) return false;
      if (isTileBlockedByNpc && isTileBlockedByNpc(tx, ty, npc.z)) return false;
      return true;
    };

    const commitStep = (nx: number, ny: number) => {
      const sdx = nx - npc.tileX;
      const sdy = ny - npc.tileY;
      npc.facing = sdx > 0 ? 'right' : sdx < 0 ? 'left' : sdy > 0 ? 'down' : 'up';
      npc.startTileX = npc.tileX;
      npc.startTileY = npc.tileY;
      npc.targetTileX = nx;
      npc.targetTileY = ny;
      npc.isMoving = true;
      npc.moveProgress = 0;
    };

    const candidates: Array<{ x: number; y: number }> = [];
    if (Math.abs(dx) >= Math.abs(dy)) {
      if (dx !== 0) candidates.push({ x: npc.tileX + Math.sign(dx), y: npc.tileY });
      if (dy !== 0) candidates.push({ x: npc.tileX, y: npc.tileY + Math.sign(dy) });
    } else {
      if (dy !== 0) candidates.push({ x: npc.tileX, y: npc.tileY + Math.sign(dy) });
      if (dx !== 0) candidates.push({ x: npc.tileX + Math.sign(dx), y: npc.tileY });
    }

    // 1. Tentar passo direto guloso
    for (const c of candidates) {
      if (canStepTile(c.x, c.y)) {
        commitStep(c.x, c.y);
        return;
      }
    }

    // 2. Patch 5.3 Etapa 1: Pathfinding BFS leve (limite 24 nós) ao redor de paredes/estruturas
    const startKey = `${npc.tileX},${npc.tileY}`;
    const visited = new Set<string>([startKey]);
    interface BfsNode {
      x: number;
      y: number;
      firstX: number;
      firstY: number;
      distToGoal: number;
    }
    const queue: BfsNode[] = [];
    const dirs: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    for (const [ox, oy] of dirs) {
      const nx = npc.tileX + ox;
      const ny = npc.tileY + oy;
      if (!canStepTile(nx, ny)) continue;
      const key = `${nx},${ny}`;
      visited.add(key);
      queue.push({
        x: nx,
        y: ny,
        firstX: nx,
        firstY: ny,
        distToGoal: Math.abs(goalX - nx) + Math.abs(goalY - ny),
      });
    }

    let bestNode: BfsNode | null = null;
    let expanded = 0;
    const MAX_BFS_NODES = 24;

    while (queue.length > 0 && expanded < MAX_BFS_NODES) {
      // Ordenação leve estilo Best-First/A* sobre fronteira curta
      let pickIdx = 0;
      for (let i = 1; i < queue.length; i++) {
        if (queue[i].distToGoal < queue[pickIdx].distToGoal) pickIdx = i;
      }
      const cur = queue.splice(pickIdx, 1)[0];
      expanded++;

      if (!bestNode || cur.distToGoal < bestNode.distToGoal) {
        bestNode = cur;
      }
      if (cur.x === goalX && cur.y === goalY) {
        commitStep(cur.firstX, cur.firstY);
        return;
      }

      for (const [ox, oy] of dirs) {
        const nx = cur.x + ox;
        const ny = cur.y + oy;
        const key = `${nx},${ny}`;
        if (visited.has(key)) continue;
        if (!canStepTile(nx, ny)) continue;
        visited.add(key);
        queue.push({
          x: nx,
          y: ny,
          firstX: cur.firstX,
          firstY: cur.firstY,
          distToGoal: Math.abs(goalX - nx) + Math.abs(goalY - ny),
        });
      }
    }

    if (bestNode) {
      commitStep(bestNode.firstX, bestNode.firstY);
      return;
    }

    // Se totalmente bloqueado, aguarda breve pausa e avança próximo ponto da rota
    npc.waitUntilSec = timeSec + 1.4;
    if (npc.patrolPoints.length > 1) {
      npc.patrolIndex = (npc.patrolIndex + 1) % npc.patrolPoints.length;
    }
  }
}
