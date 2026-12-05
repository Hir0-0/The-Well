/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * diegeticWorld.ts - Patch 5.1 Etapa D:
 * Definições físicas e localizações no mundo 2D/2.5D de elementos diegéticos:
 * - Murais de Madeira (Quest Boards & Caravanas) (D.3)
 * - NPCs Emissários de Facções ao lado do Mural (D.4)
 * - Lojas Físicas de Upgrades do Poço no Andar 0 (D.2)
 * - Camas de Save na Vila da Borda, Porto Seguro e Acampamentos da Borda (D.6)
 */

import type { WorldManager } from './world';

export interface DiegeticQuestBoard {
  id: string;
  settlementId: string;
  name: string;
  tileX: number;
  tileY: number;
  z: number;
  subtitle: string;
}

export interface DiegeticUpgradeShopStand {
  id: string;
  settlementId: string;
  name: string;
  tileX: number;
  tileY: number;
  doorX: number;
  doorY: number;
  z: number;
}

export interface DiegeticFactionEnvoy {
  id: string;
  name: string;
  title: string;
  factionId: string;
  boardId: string;
  tileX: number;
  tileY: number;
  z: number;
  color: string;
  secondaryColor: string;
  dialogue: string;
  defaultTab: 'quests' | 'caravans' | 'factions';
}

export interface DiegeticPublicBed {
  id: string;
  name: string;
  settlementName: string;
  tileX: number;
  tileY: number;
  z: number;
  isFreeInnBed: boolean;
}

export const STATIC_QUEST_BOARDS: DiegeticQuestBoard[] = [
  {
    id: 'board_borda_poco',
    settlementId: 'settlement_borda_poco',
    name: 'Mural de Madeira da Borda',
    tileX: 121,
    tileY: 46,
    z: 0,
    subtitle: 'Missões, Caravanas & Contratos de Exploração do Poço',
  },
  {
    id: 'board_porto_seguro',
    settlementId: 'settlement_porto_seguro',
    name: 'Mural Cívico de Porto Seguro',
    tileX: 46,
    tileY: 48,
    z: 0,
    subtitle: 'Editais de Missões, Caravanas e Facções',
  },
];

export const STATIC_UPGRADE_SHOPS: DiegeticUpgradeShopStand[] = [
  {
    id: 'upgrades_borda_poco',
    settlementId: 'settlement_borda_poco',
    name: 'Loja de Upgrades do Poço',
    tileX: 116,
    tileY: 55,
    doorX: 116,
    doorY: 53,
    z: 0,
  },
];

export const FACTION_ENVOY_NPCS: DiegeticFactionEnvoy[] = [
  {
    id: 'envoy_mineiros',
    name: 'Emissário Korr',
    title: 'Escavadores Sombrios · Contratos do Poço',
    factionId: 'faction_mineiros_profundos',
    boardId: 'board_borda_poco',
    tileX: 119,
    tileY: 46,
    z: 0,
    color: '#44403c',
    secondaryColor: '#f59e0b',
    dialogue: 'Temos contratos de escavação para os primeiros andares de O Poço. Confira o Mural ou aceite direto conosco!',
    defaultTab: 'caravans',
  },
  {
    id: 'envoy_alquimistas',
    name: 'Emissária Vespera',
    title: 'Sociedade Alquímica · Expedições de O2',
    factionId: 'faction_alquimistas_radicais',
    boardId: 'board_borda_poco',
    tileX: 123,
    tileY: 46,
    z: 0,
    color: '#0f766e',
    secondaryColor: '#38bdf8',
    dialogue: 'A Sociedade financia cápsulas de O2 e expedições profundas até o Andar 20. Sua reputação define o pagamento!',
    defaultTab: 'factions',
  },
  {
    id: 'envoy_ferro',
    name: 'Capitã Brasa',
    title: 'Clã Ferro Rubro · Forjas & Escoltas',
    factionId: 'faction_ferro_rubro',
    boardId: 'board_borda_poco',
    tileX: 121,
    tileY: 45,
    z: 0,
    color: '#991b1b',
    secondaryColor: '#fb923c',
    dialogue: 'Minério extraído do Poço vale ouro em Grimhold. Pegue um contrato abissal no Mural ao lado!',
    defaultTab: 'caravans',
  },
  {
    id: 'envoy_porto',
    name: 'Emissário Valen',
    title: 'Ordem de Porto Seguro · Editais Reais',
    factionId: 'faction_porto_seguro',
    boardId: 'board_porto_seguro',
    tileX: 45,
    tileY: 48,
    z: 0,
    color: '#1e3a8a',
    secondaryColor: '#facc15',
    dialogue: 'Os editais da Guarda Real e rotas de caravanas ficam afixados neste Mural de Madeira.',
    defaultTab: 'factions',
  },
];

export const STATIC_PUBLIC_BEDS: DiegeticPublicBed[] = [
  {
    id: 'bed_borda_inn',
    name: 'Cama da Estalagem da Borda',
    settlementName: 'Vila da Borda do Poço (Andar 0)',
    tileX: 126,
    tileY: 56,
    z: 0,
    isFreeInnBed: true,
  },
  {
    id: 'bed_porto_seguro',
    name: 'Cama da Estalagem & Botica',
    settlementName: 'Porto Seguro',
    tileX: 57,
    tileY: 59,
    z: 0,
    isFreeInnBed: true,
  },
];

export function getActiveQuestBoards(
  world: WorldManager,
  nearX: number,
  nearY: number,
  z: number = 0
): DiegeticQuestBoard[] {
  if (z !== 0) return [];
  const result: DiegeticQuestBoard[] = [...STATIC_QUEST_BOARDS];
  const wells = world.wellDungeon.getNearestWells(nearX, nearY, 3);
  for (const w of wells) {
    if (w.id === 'well_1_0') continue;
    const bx = w.centerX - 4;
    const by = w.centerY - 2;
    if (!result.some((b) => Math.hypot(b.tileX - bx, b.tileY - by) < 5)) {
      result.push({
        id: `board_rim_${w.id}`,
        settlementId: `settlement_rim_${w.id}`,
        name: `Mural do Refúgio (${w.name})`,
        tileX: bx,
        tileY: by,
        z: 0,
        subtitle: 'Contratos do Poço & Facções',
      });
    }
  }
  return result;
}

export function getActiveUpgradeShops(
  world: WorldManager,
  nearX: number,
  nearY: number,
  z: number = 0
): DiegeticUpgradeShopStand[] {
  if (z !== 0) return [];
  const result: DiegeticUpgradeShopStand[] = [...STATIC_UPGRADE_SHOPS];
  const wells = world.wellDungeon.getNearestWells(nearX, nearY, 3);
  for (const w of wells) {
    if (w.id === 'well_1_0') continue;
    const sx = w.centerX - 7;
    const sy = w.centerY - 1;
    if (!result.some((s) => Math.hypot(s.tileX - sx, s.tileY - sy) < 6)) {
      result.push({
        id: `upgrades_rim_${w.id}`,
        settlementId: `settlement_rim_${w.id}`,
        name: `Oficina de Upgrades (${w.name})`,
        tileX: sx,
        tileY: sy,
        doorX: sx + 1,
        doorY: sy,
        z: 0,
      });
    }
  }
  return result;
}

export function getActiveFactionEnvoys(
  world: WorldManager,
  nearX: number,
  nearY: number,
  z: number = 0
): DiegeticFactionEnvoy[] {
  if (z !== 0) return [];
  const result: DiegeticFactionEnvoy[] = [...FACTION_ENVOY_NPCS];
  const wells = world.wellDungeon.getNearestWells(nearX, nearY, 2);
  for (const w of wells) {
    if (w.id === 'well_1_0') continue;
    const ex = w.centerX - 3;
    const ey = w.centerY - 2;
    result.push({
      id: `envoy_rim_${w.id}`,
      name: 'Emissário da Borda',
      title: 'Contratos & Facções do Poço',
      factionId: 'faction_mineiros_profundos',
      boardId: `board_rim_${w.id}`,
      tileX: ex,
      tileY: ey,
      z: 0,
      color: '#334155',
      secondaryColor: '#38bdf8',
      dialogue: `Expedições para ${w.name} são registradas no Mural de Madeira ao lado.`,
      defaultTab: 'caravans',
    });
  }
  return result;
}

export function getActivePublicBeds(
  world: WorldManager,
  nearX: number,
  nearY: number,
  z: number = 0
): DiegeticPublicBed[] {
  if (z !== 0) return [];
  const result: DiegeticPublicBed[] = [...STATIC_PUBLIC_BEDS];
  const wells = world.wellDungeon.getNearestWells(nearX, nearY, 2);
  for (const w of wells) {
    if (w.id === 'well_1_0') continue;
    result.push({
      id: `bed_rim_${w.id}`,
      name: `Cama de Acampamento (${w.name})`,
      settlementName: `Refúgio de ${w.name}`,
      tileX: w.centerX - 7,
      tileY: w.centerY + 2,
      z: 0,
      isFreeInnBed: true,
    });
  }
  return result;
}
