/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * worldEventManager.ts - Eventos Mundiais Dinâmicos e Evento de Fenda (Patch 5.2 Etapa C).
 * O Evento de Fenda substitui o antigo World Boss:
 * - Spawn aleatório em áreas selvagens do Overworld e em salas fechadas na Dungeon (nunca em cidades).
 * - Cronômetro regressivo de 5 minutos (300s).
 * - Portal físico interagível no mapa (2.5D + 2D).
 * - 4 Waves consecutivas de sobrevivência.
 * - Baú Exclusivo da Fenda ao completar as 4 waves antes do tempo acabar.
 */

import type { Player } from './player';
import type { GameEngine } from './engine';
import type { MobInstance } from './mobs';
import { SoundManager } from './audio';
import { ITEMS } from './data/itemData';

export type WorldEventType =
  | 'rare_vein'
  | 'meteor_shower'
  | 'traveling_merchant'
  | 'wolf_pack_hunt'
  | 'caravan_distress'
  | 'bandit_raid'
  | 'mystic_blizzard'
  | 'rift_event';

export type RiftPhase = 'portal_waiting' | 'in_progress' | 'chest_ready' | 'claimed';

export interface RiftEventMeta {
  phase: RiftPhase;
  currentWave: number; // 0 = aguardando ativação, 1..4 = wave ativa
  totalWaves: 4;
  waveMobsAlive: number;
  waveMobsTotal: number;
  totalDurationSec: number;
  locationLabel: string;
  isDungeonRift: boolean;
}

export interface WorldEventSnapshot {
  id: string;
  type: WorldEventType;
  title: string;
  description: string;
  icon: string;
  tileX: number;
  tileY: number;
  z: number;
  wellId?: string | null;
  dungeonFloor?: number;
  remainingSec: number;
  completed: boolean;
  isBlizzardActive: boolean;
  rift?: RiftEventMeta;
}

const RIFT_DURATION_SEC = 300; // 5 minutos para completar as 4 waves
const RIFT_CHEST_GRACE_SEC = 120; // 2 minutos para coletar o baú exclusivo após concluir as 4 waves
const RIFT_WAVE_DELAY_SEC = 1.6;

export class WorldEventManager {
  public activeEvent: WorldEventSnapshot | null = null;
  public isBlizzardActive: boolean = false;
  public timeUntilNextEventSec: number = 195;
  private eventEndsAtTotalSec: number = 0;
  private nextWaveDelaySec: number = 0;

  public tick(
    dt: number,
    totalTimeSec: number,
    px: number,
    py: number,
    pz: number,
    engine: GameEngine
  ) {
    const ev = this.activeEvent;

    if (ev && !ev.completed) {
      const rem = Math.max(0, this.eventEndsAtTotalSec - totalTimeSec);
      ev.remainingSec = Math.round(rem);

      // Lógica dedicada do Evento de Fenda (C.2 / C.3 / C.4 / C.5)
      if (ev.type === 'rift_event' && ev.rift) {
        const sameDimension =
          (engine.player.activeWellId ?? null) === (ev.wellId ?? null) &&
          (engine.player.dungeonFloor ?? 0) === (ev.dungeonFloor ?? 0) &&
          (engine.player.z ?? 0) === ev.z;

        // Se o jogador se aproximar bem do portal físico em espera, ativa a Fenda automaticamente
        if (ev.rift.phase === 'portal_waiting' && sameDimension) {
          const dist = Math.hypot(engine.player.renderX - ev.tileX, engine.player.renderY - ev.tileY);
          if (dist <= 2.3) {
            this.activateRiftPortal(engine, totalTimeSec);
          }
        }

        if (ev.rift.phase === 'in_progress') {
          const alive = this.countAliveRiftMobs(ev.id, engine);
          ev.rift.waveMobsAlive = alive;

          if (alive === 0) {
            if (ev.rift.currentWave < ev.rift.totalWaves) {
              if (this.nextWaveDelaySec <= 0) {
                this.nextWaveDelaySec = RIFT_WAVE_DELAY_SEC;
                engine.addLog(
                  `🌀 Wave ${ev.rift.currentWave}/${ev.rift.totalWaves} derrotada! Prepare-se para a próxima onda...`,
                  'combat'
                );
              } else {
                this.nextWaveDelaySec -= dt;
                if (this.nextWaveDelaySec <= 0) {
                  this.nextWaveDelaySec = 0;
                  this.spawnRiftWave(ev, ev.rift.currentWave + 1, engine);
                }
              }
            } else {
              this.completeRiftWaves(ev, totalTimeSec, engine);
            }
          }
        }
      }

      if (rem <= 0) {
        if (ev.type === 'rift_event') {
          this.cleanupRiftMobs(ev.id, engine);
          if (ev.rift?.phase === 'chest_ready') {
            engine.addLog('🌀 O Baú da Fenda não foi coletado a tempo e se dissipou no éter.', 'info');
          } else {
            engine.addLog(
              '⏳ Tempo esgotado! A Fenda Dimensional colapsou antes que todas as 4 waves fossem derrotadas.',
              'info'
            );
          }
        } else {
          engine.addLog(`🌍 O evento "${ev.title}" se dissipou.`, 'info');
        }
        this.activeEvent = null;
        this.isBlizzardActive = false;
        this.nextWaveDelaySec = 0;
        this.timeUntilNextEventSec = 200 + Math.floor(Math.random() * 90);
      }
    } else {
      this.isBlizzardActive = false;
      this.nextWaveDelaySec = 0;
      this.timeUntilNextEventSec -= dt;
      if (this.timeUntilNextEventSec <= 0) {
        const inDungeon = (engine.player.dungeonFloor ?? 0) > 0 && !!engine.player.activeWellId;
        // Dentro da Dungeon apenas o Evento de Fenda spawna autonomamente; no Overworld pode sortear Fenda ou outros eventos
        this.triggerRandomEvent(
          totalTimeSec,
          px,
          py,
          pz,
          engine,
          inDungeon ? 'rift_event' : undefined
        );
        this.timeUntilNextEventSec = 220 + Math.floor(Math.random() * 90);
      }
    }
  }

  public onMobKilled(mob: MobInstance, engine: GameEngine) {
    const ev = this.activeEvent;
    if (!ev || ev.completed || ev.type !== 'rift_event' || !ev.rift) return;
    if (mob.riftEventId !== ev.id) return;

    const alive = this.countAliveRiftMobs(ev.id, engine);
    ev.rift.waveMobsAlive = alive;
    if (alive === 0 && ev.rift.phase === 'in_progress') {
      if (ev.rift.currentWave >= ev.rift.totalWaves) {
        this.completeRiftWaves(ev, engine.totalTimeSec, engine);
      } else {
        this.nextWaveDelaySec = RIFT_WAVE_DELAY_SEC;
        engine.combatManager.addFloatingText(
          ev.tileX + 0.5,
          ev.tileY - 0.5,
          `✓ WAVE ${ev.rift.currentWave}/4 LIMPA!`,
          '#c084fc',
          engine.worldTimeSec
        );
      }
    }
  }

  private countAliveRiftMobs(riftId: string, engine: GameEngine): number {
    let count = 0;
    for (const m of engine.mobManager.mobs.values()) {
      if (m.riftEventId === riftId && m.currentHp > 0) {
        count++;
      }
    }
    return count;
  }

  private cleanupRiftMobs(riftId: string, engine: GameEngine) {
    for (const [uid, m] of Array.from(engine.mobManager.mobs.entries())) {
      if (m.riftEventId === riftId) {
        engine.mobManager.removeMob(uid);
      }
    }
  }

  /**
   * C.1: Encontra uma posição selvagem fora de cidades/safe zones no Overworld
   * ou uma sala fechada/câmara interna dentro de O Poço.
   */
  private findRiftSpawnLocation(
    px: number,
    py: number,
    pz: number,
    engine: GameEngine
  ): {
    x: number;
    y: number;
    z: number;
    wellId: string | null;
    dungeonFloor: number;
    locationLabel: string;
    isDungeonRift: boolean;
  } | null {
    const inDungeon = (engine.player.dungeonFloor ?? 0) > 0 && !!engine.player.activeWellId;

    // 1) Spawn em Sala Fechada na Dungeon (O Poço)
    if (inDungeon && engine.player.activeWellId) {
      const wellId = engine.player.activeWellId;
      const floor = engine.player.dungeonFloor;
      if (engine.world.wellDungeon.isPacified(wellId)) {
        return null; // Poço pacificado virou extensão segura da cidade
      }
      const layout = engine.world.wellDungeon.getFloorLayout(wellId, floor);
      const candidates = layout.islands
        .filter((isl) => {
          if (isl.id === 0) return false; // Evita entrada imediata
          if (layout.isBossArena && isl.isExit) return false;
          // Preferir plataformas/salas fechadas com largura >= 3 e chão sólido abaixo
          const sx = isl.cx;
          const sy = isl.cy;
          if (!engine.world.wellDungeon.isWalkable(wellId, floor, sx, sy)) return false;
          const hasFloor =
            engine.world.wellDungeon.isSolidBlock(wellId, floor, sx, sy + 1) ||
            engine.world.wellDungeon.isOneWayPlatform(wellId, floor, sx, sy + 1);
          const nearAirPocket = engine.world.wellDungeon.isNearAirPocket(wellId, floor, sx, sy, 2);
          return hasFloor && !nearAirPocket;
        })
        .sort((a, b) => {
          const da = Math.hypot(a.cx - px, a.cy - py);
          const db = Math.hypot(b.cx - px, b.cy - py);
          // Prioriza uma sala fechada próxima (6..24 tiles) para ser alcançável dentro do cronômetro
          const scoreA = Math.abs(da - 12);
          const scoreB = Math.abs(db - 12);
          return scoreA - scoreB;
        });

      const chosen = candidates[Math.floor(Math.random() * Math.min(3, candidates.length))];
      if (chosen) {
        const ch =
          layout.verticalChambers.find((c) => chosen.cy >= c.minY && chosen.cy <= c.maxY) ||
          layout.verticalChambers[0];
        return {
          x: chosen.cx,
          y: chosen.cy,
          z: 0,
          wellId,
          dungeonFloor: floor,
          locationLabel: ch ? `${ch.name} · Andar ${floor}` : `Sala Fechada · Andar ${floor}`,
          isDungeonRift: true,
        };
      }
      return null;
    }

    // 2) Spawn em Área Selvagem do Overworld (NUNCA em cidades ou safe zones!)
    const ez = Math.max(0, pz);
    const isWildValid = (cx: number, cy: number): boolean => {
      if (engine.world.isSolid(cx, cy, ez)) return false;
      if (engine.world.isSafeZone(cx, cy)) return false;
      if (engine.world.settlementManager.getSettlementAtTile(cx, cy, ez)) return false;
      // Garantir área aberta de pelo menos 3x3 em volta do portal para as waves
      let openNeighbors = 0;
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          if (ox === 0 && oy === 0) continue;
          if (!engine.world.isSolid(cx + ox, cy + oy, ez)) openNeighbors++;
        }
      }
      return openNeighbors >= 5;
    };

    // Primeiro tenta num raio próximo (10..24 tiles); se jogador estiver numa cidade, amplia o raio até achar área selvagem (24..58 tiles)
    const rings: Array<[number, number, number]> = [
      [10, 24, 36],
      [24, 42, 40],
      [42, 64, 40],
    ];
    for (const [minR, maxR, tries] of rings) {
      for (let i = 0; i < tries; i++) {
        const ang = Math.random() * Math.PI * 2;
        const r = minR + Math.random() * (maxR - minR);
        const cx = Math.round(px + Math.cos(ang) * r);
        const cy = Math.round(py + Math.sin(ang) * r);
        if (isWildValid(cx, cy)) {
          const biome = engine.world.getBiomeInfo(cx, cy, ez);
          return {
            x: cx,
            y: cy,
            z: ez,
            wellId: null,
            dungeonFloor: 0,
            locationLabel: `Área Selvagem · ${biome.name}`,
            isDungeonRift: false,
          };
        }
      }
    }

    return null;
  }

  public triggerRandomEvent(
    totalTimeSec: number,
    px: number,
    py: number,
    pz: number,
    engine: GameEngine,
    forcedType?: WorldEventType
  ): WorldEventSnapshot | null {
    // Limpa mobs de qualquer fenda anterior antes de iniciar um novo evento
    if (this.activeEvent?.type === 'rift_event') {
      this.cleanupRiftMobs(this.activeEvent.id, engine);
    }

    const inDungeon = (engine.player.dungeonFloor ?? 0) > 0 && !!engine.player.activeWellId;
    const pool: WorldEventType[] = inDungeon
      ? ['rift_event']
      : [
          'rift_event',
          'rift_event', // Maior peso para o novo Evento de Fenda
          'rare_vein',
          'meteor_shower',
          'traveling_merchant',
          'wolf_pack_hunt',
          'bandit_raid',
          'mystic_blizzard',
        ];
    const type: WorldEventType = forcedType || pool[Math.floor(Math.random() * pool.length)];

    // C.1 + C.2 + C.3: Evento de Fenda (substitui o World Boss)
    if (type === 'rift_event') {
      const loc = this.findRiftSpawnLocation(px, py, pz, engine);
      if (!loc) {
        engine.addLog(
          '🌀 Nenhuma área selvagem ou sala fechada válida encontrada para abrir uma Fenda Dimensional aqui.',
          'info'
        );
        return null;
      }

      this.eventEndsAtTotalSec = totalTimeSec + RIFT_DURATION_SEC;
      this.isBlizzardActive = false;
      this.nextWaveDelaySec = 0;

      this.activeEvent = {
        id: `rift_${Date.now()}`,
        type: 'rift_event',
        title: 'Fenda Dimensional',
        description:
          'Um portal instável rasgou a realidade! Aproxime-se ou interaja [E] para enfrentar 4 waves e conquistar o Baú Exclusivo da Fenda.',
        icon: '🌀',
        tileX: loc.x,
        tileY: loc.y,
        z: loc.z,
        wellId: loc.wellId,
        dungeonFloor: loc.dungeonFloor,
        remainingSec: RIFT_DURATION_SEC,
        completed: false,
        isBlizzardActive: false,
        rift: {
          phase: 'portal_waiting',
          currentWave: 0,
          totalWaves: 4,
          waveMobsAlive: 0,
          waveMobsTotal: 0,
          totalDurationSec: RIFT_DURATION_SEC,
          locationLabel: loc.locationLabel,
          isDungeonRift: loc.isDungeonRift,
        },
      };

      SoundManager.playThunder();
      engine.addLog(
        `🌀 FENDA DIMENSIONAL ABERTA em ${loc.locationLabel} (${loc.x}, ${loc.y})! Você tem 5:00 para selar as 4 waves e reivindicar o Baú Exclusivo!`,
        'combat'
      );
      return { ...this.activeEvent, rift: { ...this.activeEvent.rift! } };
    }

    // Demais eventos mundiais (somente Overworld)
    if (inDungeon) return null;

    let ex = px + (Math.random() < 0.5 ? 6 : -6);
    let ey = py + (Math.random() < 0.5 ? 5 : -5);
    const ez = Math.max(0, pz);
    for (let attempt = 0; attempt < 16; attempt++) {
      const cx = px + Math.round((Math.random() - 0.5) * 14);
      const cy = py + Math.round((Math.random() - 0.5) * 14);
      const needsWild = type === 'wolf_pack_hunt' || type === 'bandit_raid';
      if (!engine.world.isSolid(cx, cy, ez) && (!needsWild || !engine.world.isSafeZone(cx, cy))) {
        ex = cx;
        ey = cy;
        break;
      }
    }

    const durationSec = 150;
    this.eventEndsAtTotalSec = totalTimeSec + durationSec;
    this.isBlizzardActive = type === 'mystic_blizzard';

    const metaMap: Record<Exclude<WorldEventType, 'rift_event'>, { title: string; description: string; icon: string }> = {
      rare_vein: {
        title: 'Veio Nobre de Gemas',
        description: 'Um filão cintilante de rubis, safiras e ouro emergiu do solo!',
        icon: '💎',
      },
      meteor_shower: {
        title: 'Queda de Meteoro Estelar',
        description: 'Um fragmento celeste incandescente caiu nas proximidades.',
        icon: '☄️',
      },
      traveling_merchant: {
        title: 'Mercador Nômade das Relíquias',
        description: 'Um comerciante itinerante ergueu acampamento próximo!',
        icon: '🎪',
      },
      wolf_pack_hunt: {
        title: 'Alcateia em Caçada',
        description: 'Lobos sombrios estão rondando a região em grupo!',
        icon: '🐺',
      },
      caravan_distress: {
        title: 'Caravana em Apuros',
        description: 'Mercadores na estrada pedem reforços contra saqueadores.',
        icon: '🚐',
      },
      bandit_raid: {
        title: 'Incursão de Salteadores',
        description: 'Bandoleiros cercaram a área buscando espólios.',
        icon: '⚔️',
      },
      mystic_blizzard: {
        title: 'Nevasca Mística',
        description: 'Ventos glaciais arcanos congelam a região por alguns minutos.',
        icon: '❄️',
      },
    };

    const meta = metaMap[type];
    this.activeEvent = {
      id: `ev_${Date.now()}`,
      type,
      title: meta.title,
      description: meta.description,
      icon: meta.icon,
      tileX: ex,
      tileY: ey,
      z: ez,
      wellId: null,
      dungeonFloor: 0,
      remainingSec: durationSec,
      completed: false,
      isBlizzardActive: this.isBlizzardActive,
    };

    if (type === 'wolf_pack_hunt') {
      for (let i = 0; i < 3; i++) {
        engine.mobManager.createMob('wild_wolf', ex + (i - 1), ey, ez);
      }
    } else if (type === 'bandit_raid' || type === 'caravan_distress') {
      for (let i = 0; i < 2; i++) {
        engine.mobManager.createMob('bandit_raider', ex + i, ey, ez);
      }
    }

    engine.addLog(`${meta.icon} EVENTO MUNDIAL: ${meta.title} em (${ex}, ${ey}, Z:${ez})!`, 'info');
    return { ...this.activeEvent };
  }

  /**
   * C.3 / C.4: Ativa o portal físico da Fenda e inicia a Wave 1/4.
   */
  public activateRiftPortal(engine: GameEngine, _totalTimeSec?: number): boolean {
    const ev = this.activeEvent;
    if (!ev || ev.completed || ev.type !== 'rift_event' || !ev.rift) return false;
    if (ev.rift.phase !== 'portal_waiting') return false;

    ev.rift.phase = 'in_progress';
    SoundManager.playThunder();
    engine.combatManager.addFloatingText(
      ev.tileX + 0.5,
      ev.tileY - 0.5,
      '🌀 FENDA ATIVADA!',
      '#e879f9',
      engine.worldTimeSec
    );
    engine.addLog(
      '🌀 Você rompeu o selo da Fenda Dimensional! Sobreviva às 4 waves antes que o cronômetro zere!',
      'combat'
    );
    this.spawnRiftWave(ev, 1, engine);
    return true;
  }

  private spawnRiftWave(ev: WorldEventSnapshot, waveNum: number, engine: GameEngine) {
    if (!ev.rift) return;
    ev.rift.currentWave = waveNum;

    const isDungeon = ev.rift.isDungeonRift && !!ev.wellId && (ev.dungeonFloor ?? 0) > 0;
    const overworldWaves: Record<number, string[]> = {
      1: ['goblin_scout', 'wild_wolf', 'bandit_raider'],
      2: ['bandit_raider', 'giant_spider', 'cave_skeleton', 'desert_outlaw'],
      3: ['corsair_renegade', 'desert_outlaw', 'brown_bear', 'bandit_raider'],
      4: ['boss_crypt_lich', 'corsair_renegade', 'cave_skeleton'],
    };
    const dungeonWaves: Record<number, string[]> = {
      1: ['abyss_crawler', 'cave_bat', 'giant_spider'],
      2: ['giant_spider', 'poco_dune_stalker', 'abyss_crawler', 'cave_bat'],
      3: ['poco_frost_wraith', 'poco_magma_hound', 'poco_dune_stalker', 'abyss_crawler'],
      4: ['poco_magma_hound', 'poco_frost_wraith', 'giant_spider', 'cave_bat'],
    };

    const mobIds = (isDungeon ? dungeonWaves[waveNum] : overworldWaves[waveNum]) || overworldWaves[1];
    let spawned = 0;

    for (let i = 0; i < mobIds.length; i++) {
      const mobId = mobIds[i];
      let sx = ev.tileX;
      let sy = ev.tileY;

      if (isDungeon && ev.wellId && ev.dungeonFloor) {
        const offsets = [-2, -1, 1, 2, 0, -3, 3];
        for (const ox of offsets) {
          const cx = ev.tileX + ox;
          const cy = ev.tileY;
          if (engine.world.wellDungeon.isWalkable(ev.wellId, ev.dungeonFloor, cx, cy)) {
            sx = cx;
            sy = cy;
            break;
          }
        }
      } else {
        const ang = (i / Math.max(1, mobIds.length)) * Math.PI * 2 + waveNum * 0.6;
        for (const rad of [2, 3, 1, 4]) {
          const cx = Math.round(ev.tileX + Math.cos(ang) * rad);
          const cy = Math.round(ev.tileY + Math.sin(ang) * rad);
          if (!engine.world.isSolid(cx, cy, ev.z)) {
            sx = cx;
            sy = cy;
            break;
          }
        }
      }

      const mob = engine.mobManager.createMob(mobId, sx, sy, ev.z, {
        wellId: isDungeon ? ev.wellId ?? null : null,
        dungeonFloor: isDungeon ? ev.dungeonFloor ?? 0 : 0,
        riftEventId: ev.id,
        riftWave: waveNum,
      });

      if (mob) {
        mob.isAggro = true;
        mob.behaviorState = 'hunting';
        // No 4º wave da Dungeon, o primeiro inimigo atua como Campeão da Fenda (HP reforçado)
        if (waveNum === 4 && i === 0 && !mob.def.isBoss) {
          mob.currentHp = Math.round(mob.currentHp * 1.65);
        }
        spawned++;
      }
    }

    ev.rift.waveMobsTotal = spawned;
    ev.rift.waveMobsAlive = spawned;

    SoundManager.playThunder();
    engine.combatManager.addFloatingText(
      ev.tileX + 0.5,
      ev.tileY - 0.55,
      waveNum === 4 ? '🔥 WAVE FINAL 4/4!' : `⚡ WAVE ${waveNum}/4!`,
      waveNum === 4 ? '#f43f5e' : '#c084fc',
      engine.worldTimeSec
    );
    engine.addLog(
      waveNum === 4
        ? `🔥 FENDA — WAVE FINAL (4/4): O Campeão da Fenda e sua guarda emergiram do portal!`
        : `⚡ FENDA — WAVE ${waveNum}/4: ${spawned} criaturas dimensionais saíram do portal!`,
      'combat'
    );
  }

  private completeRiftWaves(ev: WorldEventSnapshot, totalTimeSec: number, engine: GameEngine) {
    if (!ev.rift || ev.rift.phase === 'chest_ready' || ev.rift.phase === 'claimed') return;
    ev.rift.phase = 'chest_ready';
    ev.rift.waveMobsAlive = 0;
    this.nextWaveDelaySec = 0;
    // Concede pelo menos 2 minutos para o jogador abrir o Baú Exclusivo da Fenda
    this.eventEndsAtTotalSec = Math.max(this.eventEndsAtTotalSec, totalTimeSec + RIFT_CHEST_GRACE_SEC);
    ev.remainingSec = Math.round(this.eventEndsAtTotalSec - totalTimeSec);
    ev.title = 'Baú Exclusivo da Fenda';
    ev.description = 'Todas as 4 waves foram derrotadas! Interaja [E] com o Baú da Fenda para coletar sua recompensa exclusiva.';
    ev.icon = '🎁';

    SoundManager.playLevelUp();
    engine.combatManager.addFloatingText(
      ev.tileX + 0.5,
      ev.tileY - 0.5,
      '🎁 BAÚ DA FENDA!',
      '#facc15',
      engine.worldTimeSec
    );
    engine.addLog(
      `🏆 FENDA DIMENSIONAL SELADA! Todas as 4 waves derrotadas! Um Baú Exclusivo da Fenda surgiu em (${ev.tileX}, ${ev.tileY}) — pressione [E] para abrir!`,
      'harvest'
    );
  }

  /**
   * C.3 / C.5: Interação [E] com o Portal da Fenda (inicia waves) ou Baú Exclusivo da Fenda (abre loot exclusivo).
   */
  public interactWithRift(player: Player, engine: GameEngine): boolean {
    const ev = this.activeEvent;
    if (!ev || ev.completed || ev.type !== 'rift_event' || !ev.rift) return false;
    if ((player.activeWellId ?? null) !== (ev.wellId ?? null)) return false;
    if ((player.dungeonFloor ?? 0) !== (ev.dungeonFloor ?? 0)) return false;
    if ((player.z ?? 0) !== ev.z) return false;

    const dist = Math.hypot(player.renderX - ev.tileX, player.renderY - ev.tileY);
    if (dist > 3.0) return false;

    if (ev.rift.phase === 'portal_waiting') {
      return this.activateRiftPortal(engine, engine.totalTimeSec);
    }

    if (ev.rift.phase === 'in_progress') {
      engine.addLog(
        `🌀 A Fenda está ativa na Wave ${ev.rift.currentWave}/${ev.rift.totalWaves} (${ev.rift.waveMobsAlive} inimigo(s) restante(s))! Derrote todos antes do tempo acabar!`,
        'combat'
      );
      return true;
    }

    if (ev.rift.phase === 'chest_ready') {
      return this.claimRiftChest(player, ev, engine);
    }

    return false;
  }

  private claimRiftChest(player: Player, ev: WorldEventSnapshot, engine: GameEngine): boolean {
    if (!ev.rift || ev.rift.phase !== 'chest_ready') return false;

    const shardQty = 2 + Math.floor(Math.random() * 3); // 2..4 Fragmentos da Fenda
    const exclusiveGearId = Math.random() < 0.5 ? 'rift_blade' : 'rift_aegis';
    const rewards: Array<{ itemId: string; quantity: number }> = [
      { itemId: exclusiveGearId, quantity: 1 },
      { itemId: 'rift_shard', quantity: shardQty },
      { itemId: 'rift_elixir', quantity: 2 },
      { itemId: 'ruby_gem', quantity: 1 },
      { itemId: 'sapphire_gem', quantity: 1 },
    ];

    const overflow: Array<{ itemId: string; quantity: number }> = [];
    for (const r of rewards) {
      const ok = player.addItem(r.itemId, r.quantity);
      if (!ok) overflow.push(r);
      engine.questManager.onHarvestItem(r.itemId, r.quantity);
    }

    if (overflow.length > 0) {
      const now = engine.combatManager.combatNowSec || engine.totalTimeSec;
      engine.combatManager.groundLoots.push({
        id: `rift_chest_overflow_${Date.now()}`,
        tileX: ev.tileX,
        tileY: ev.tileY,
        z: ev.z,
        wellId: ev.wellId ?? null,
        dungeonFloor: ev.dungeonFloor ?? 0,
        items: overflow,
        createdAtSec: now,
        expiresAtSec: now + 900,
        isPlayerCorpse: false,
        name: 'Tesouro da Fenda',
      });
    }

    const copperReward = 3500 + (ev.dungeonFloor ?? 0) * 180;
    const xpReward = 220 + (ev.dungeonFloor ?? 0) * 15;
    player.addMoney(copperReward);
    player.progression.skillPointsAvailable += 1;
    const leveled = player.survival.addXp(xpReward);
    if (leveled) {
      player.progression.onLevelUp();
      engine.addLog(`★ LEVEL UP! Você alcançou o nível ${player.survival.level}!`, 'info');
    }
    engine.factionManager.modifyReputation('faction_porto_seguro', 25, 'Selamento de Fenda Dimensional');
    engine.achievementManager.recordBossKilled();
    engine.tutorialManager.checkRedemption(player, engine, true);

    ev.rift.phase = 'claimed';
    ev.completed = true;
    this.activeEvent = null;
    this.timeUntilNextEventSec = 210 + Math.floor(Math.random() * 90);

    SoundManager.playLevelUp();
    const summary = rewards.map((r) => `${r.quantity}x ${ITEMS[r.itemId]?.name || r.itemId}`).join(', ');
    engine.combatManager.addFloatingText(
      ev.tileX + 0.5,
      ev.tileY - 0.5,
      '🎁 +LOOT EXCLUSIVO DA FENDA!',
      '#facc15',
      engine.worldTimeSec
    );
    engine.addLog(
      `🎁 BAÚ EXCLUSIVO DA FENDA ABERTO! Recompensas: ${summary}, +${Math.round(copperReward / 100)} Prata, +${xpReward} XP e +1 Ponto de Habilidade!`,
      'harvest'
    );
    return true;
  }

  public harvestRareVein(player: Player, engine: GameEngine): boolean {
    const ev = this.activeEvent;
    if (!ev || ev.completed) return false;
    if (ev.type !== 'rare_vein' && ev.type !== 'meteor_shower') return false;
    if ((player.dungeonFloor ?? 0) > 0) return false;
    if ((player.z ?? 0) !== ev.z) return false;
    if (Math.hypot(player.tileX - ev.tileX, player.tileY - ev.tileY) > 2.4) return false;

    ev.completed = true;
    if (ev.type === 'meteor_shower') {
      player.addItem('iron_ore', 4);
      player.addItem('gold_ore', 2);
      player.addItem('ruby_gem', 1);
      engine.addLog('☄️ Você minerou o Meteoro Estelar (+4 Ferro, +2 Ouro, +1 Rubi)!', 'harvest');
    } else {
      player.addItem('ruby_gem', 1);
      player.addItem('sapphire_gem', 1);
      player.addItem('gold_ore', 2);
      engine.addLog('💎 Você extraiu o Veio Nobre (+1 Rubi, +1 Safira, +2 Ouro)!', 'harvest');
    }
    player.survival.addXp(65);
    SoundManager.playPickaxeHit();
    engine.combatManager.addFloatingText(ev.tileX + 0.5, ev.tileY - 0.3, '+GEMAS RARAS!', '#38bdf8', engine.worldTimeSec);
    return true;
  }

  public getSnapshot(totalTimeSec: number): WorldEventSnapshot | null {
    if (!this.activeEvent || this.activeEvent.completed) return null;
    return {
      ...this.activeEvent,
      rift: this.activeEvent.rift ? { ...this.activeEvent.rift } : undefined,
      remainingSec: Math.max(0, Math.round(this.eventEndsAtTotalSec - totalTimeSec)),
      isBlizzardActive: this.isBlizzardActive,
    };
  }

  public serialize() {
    return {
      activeEvent: this.activeEvent
        ? {
            ...this.activeEvent,
            rift: this.activeEvent.rift ? { ...this.activeEvent.rift } : undefined,
          }
        : null,
      isBlizzardActive: this.isBlizzardActive,
      timeUntilNextEventSec: this.timeUntilNextEventSec,
      eventEndsAtTotalSec: this.eventEndsAtTotalSec,
    };
  }

  public deserialize(data: any) {
    if (!data) return;
    // Compatibilidade com saves antigos: ignora o antigo tipo 'world_boss' substituído pela Fenda
    if (data.activeEvent && data.activeEvent.type === 'world_boss') {
      this.activeEvent = null;
    } else {
      this.activeEvent = data.activeEvent
        ? {
            ...data.activeEvent,
            rift: data.activeEvent.rift ? { ...data.activeEvent.rift } : undefined,
          }
        : null;
    }
    this.isBlizzardActive = !!data.isBlizzardActive;
    if (typeof data.timeUntilNextEventSec === 'number') this.timeUntilNextEventSec = data.timeUntilNextEventSec;
    if (typeof data.eventEndsAtTotalSec === 'number') this.eventEndsAtTotalSec = data.eventEndsAtTotalSec;
  }
}
