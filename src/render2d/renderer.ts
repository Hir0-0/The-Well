/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * renderer.ts - Renderizador Canvas 2D completo: tiles, estruturas de jogadores,
 * agricultura em estágios, fogueiras iluminadas, mobs, textos flutuantes e ciclo dia/noite.
 */

import { WorldManager } from '../renderCommon/game/world';
import { Player } from '../renderCommon/game/player';
import { TileType, WORLD_CONFIG } from '../renderCommon/game/data/worldConfig';
import { MobManager, MobInstance } from '../renderCommon/game/mobs';
import { CombatManager, GroundLoot, FloatingText, CombatSpark } from '../renderCommon/game/combat';
import { HarvestingManager } from '../renderCommon/game/harvesting';
import { BuildingManager } from '../renderCommon/game/building';
import { FarmingManager } from '../renderCommon/game/farming';
import { SpriteManager } from '../renderCommon/game/sprites';
import { NpcManager, MerchantNPC } from '../renderCommon/game/npcManager';
import type { AmbientNpcManager } from '../renderCommon/game/ambientNpcManager';
import { HousingManager } from '../renderCommon/game/housingManager';
import { WorldEventManager } from '../renderCommon/game/worldEventManager';
import { WeatherSnapshot } from '../renderCommon/game/weatherManager';
import type { EcosystemManager } from '../renderCommon/game/ecosystemManager';
import type { MercenaryManager } from '../renderCommon/game/mercenaryManager';
import {
  getActiveQuestBoards,
  getActiveUpgradeShops,
  getActiveFactionEnvoys,
  getActivePublicBeds,
} from '../renderCommon/game/diegeticWorld';
import { GameRegistry } from '../renderCommon/game/data/customRegistry';
import type { IRenderer, RenderMode } from '../renderCommon/renderConfig';
import { getDungeonBiomeForFloor, getDungeonLightingState } from '../renderCommon/world/wellDungeon';
import { drawLayeredCharacterFrame, DEFAULT_CHARACTER_APPEARANCE } from '../renderCommon/game/characterAppearance';
import { ELEMENT_META } from '../renderCommon/game/elements';

export class GameRenderer implements IRenderer {
  public readonly mode: RenderMode = '2d';
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  public readonly tileSize: number = WORLD_CONFIG.tileSize;

  public cameraX: number = 0;
  public cameraY: number = 0;
  private cameraLerpFactor: number = 0.15;
  private lightCanvas: HTMLCanvasElement | null = null;

  // Frame-level animation LUTs for zero-allocation animated tiles (Patch 1.6 Etapa D)
  private animTick: number = 0;
  private frameCrystalPulse: number = 0.85;
  private frameHerbGlow: number = 0.85;
  private readonly waterWaveLut: readonly number[] = [0, 2, 0, -2];
  private readonly swayLut: readonly number[] = [0, 1, 0, -1];
  private currentArenaLocked: boolean = false;

  // Patch 5.3 Etapa 3: Screen Shake (Game Feel / Juice)
  private shakeIntensity: number = 0;
  private shakeRemainingSec: number = 0;
  private shakeDurationSec: number = 0.2;
  private lastRenderMs: number = performance.now();

  public triggerScreenShake(intensity: number, durationSec: number = 0.18) {
    if (intensity <= 0 || durationSec <= 0) return;
    if (intensity >= this.shakeIntensity || this.shakeRemainingSec <= 0.02) {
      this.shakeIntensity = Math.min(16, intensity);
      this.shakeDurationSec = Math.max(0.06, durationSec);
      this.shakeRemainingSec = this.shakeDurationSec;
    }
  }

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Falha ao obter contexto Canvas 2D');
    this.ctx = context;
    this.ctx.imageSmoothingEnabled = false;
  }

  public updateCamera(player: Player, dt: number) {
    const targetCamX = (player.renderX + 0.5) * this.tileSize;
    const targetCamY = (player.renderY + 0.5) * this.tileSize;

    const blend = 1 - Math.pow(1 - this.cameraLerpFactor, dt * 60);
    this.cameraX += (targetCamX - this.cameraX) * blend;
    this.cameraY += (targetCamY - this.cameraY) * blend;
  }

  public snapCamera(player: Player) {
    this.cameraX = (player.renderX + 0.5) * this.tileSize;
    this.cameraY = (player.renderY + 0.5) * this.tileSize;
  }

  public resize(width: number, height: number) {
    const safeW = Math.floor(width);
    const safeH = Math.floor(height);
    if (safeW <= 0 || safeH <= 0) return;
    if (this.canvas.width !== safeW || this.canvas.height !== safeH) {
      this.canvas.width = safeW;
      this.canvas.height = safeH;
      this.ctx.imageSmoothingEnabled = false;
    }
  }

  public render(
    world: WorldManager,
    player: Player,
    mobManager: MobManager,
    combatManager: CombatManager,
    harvestingManager: HarvestingManager,
    buildingManager: BuildingManager,
    farmingManager: FarmingManager,
    worldTimeSec: number,
    gameTime: number,
    npcManager?: NpcManager,
    buildingPreview?: { tileX: number; tileY: number; isValid: boolean; structureType: string; isDemolish?: boolean } | null,
    housingManager?: HousingManager,
    worldEventManager?: WorldEventManager,
    weather?: WeatherSnapshot,
    ecosystem?: EcosystemManager,
    isNight?: boolean,
    ambientNpcManager?: AmbientNpcManager,
    mercenaryManager?: MercenaryManager
  ) {
    const ctx = this.ctx;
    const width = this.canvas.width;
    const height = this.canvas.height;
    if (width <= 0 || height <= 0) return;
    const tileSize = this.tileSize;

    // Precompute frame animation values once per frame (zero trig inside 1,300+ tile loop)
    this.animTick = Math.floor(gameTime * 5);
    this.frameCrystalPulse = Math.sin(gameTime * 4) * 0.15 + 0.85;
    this.frameHerbGlow = Math.sin(gameTime * 3) * 0.15 + 0.85;

    ctx.fillStyle = '#11161d';
    ctx.fillRect(0, 0, width, height);

    const nowMs = performance.now();
    const renderDt = Math.min(0.1, Math.max(0.001, (nowMs - this.lastRenderMs) / 1000));
    this.lastRenderMs = nowMs;

    let shakeOffX = 0;
    let shakeOffY = 0;
    if (this.shakeRemainingSec > 0) {
      this.shakeRemainingSec = Math.max(0, this.shakeRemainingSec - renderDt);
      const decay = this.shakeDurationSec > 0 ? this.shakeRemainingSec / this.shakeDurationSec : 0;
      const mag = this.shakeIntensity * decay;
      shakeOffX = Math.round((Math.random() * 2 - 1) * mag);
      shakeOffY = Math.round((Math.random() * 2 - 1) * mag);
      if (this.shakeRemainingSec <= 0) {
        this.shakeIntensity = 0;
      }
    }

    const screenCenterX = Math.floor(width / 2);
    const screenCenterY = Math.floor(height / 2);

    const originScreenX = screenCenterX - this.cameraX + shakeOffX;
    const originScreenY = screenCenterY - this.cameraY + shakeOffY;

    // Viewport Culling
    const startTileX = Math.floor((-originScreenX) / tileSize) - 1;
    const endTileX = Math.ceil((width - originScreenX) / tileSize) + 1;
    const startTileY = Math.floor((-originScreenY) / tileSize) - 1;
    const endTileY = Math.ceil((height - originScreenY) / tileSize) + 1;

    const playerZ = player.z ?? 0;
    const playerFloor = player.buildingFloor ?? 0;
    const isInWellDungeon = (world.activeDungeonFloor ?? 0) > 0 && !!world.activeWellId;
    this.currentArenaLocked =
      isInWellDungeon && world.wellDungeon.isArenaLocked(world.activeWellId!, world.activeDungeonFloor);

    if (isInWellDungeon) {
      const dBiome = getDungeonBiomeForFloor(world.activeDungeonFloor);
      ctx.fillStyle = dBiome.abyssFogHex;
      ctx.fillRect(0, 0, width, height);

      // A.4: Silhuetas nebulosas das ilhas do andar imediatamente inferior (floor + 1) no abismo
      const ghosts = world.wellDungeon.getLowerFloorPreview(world.activeWellId!, world.activeDungeonFloor);
      if (ghosts.length > 0) {
        ctx.save();
        ctx.globalAlpha = 0.24;
        for (const g of ghosts) {
          const gx = Math.floor(originScreenX + (g.cx + 0.5) * tileSize);
          const gy = Math.floor(originScreenY + (g.cy + 0.5) * tileSize);
          ctx.fillStyle = g.color;
          ctx.beginPath();
          ctx.arc(gx, gy, Math.max(12, g.radius * tileSize * 0.85), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 1. Renderizar tiles do terreno (em Z>=0 mantém o terreno inferior visível ao redor das montanhas locais)
    for (let ty = startTileY; ty <= endTileY; ty++) {
      for (let tx = startTileX; tx <= endTileX; tx++) {
        const screenX = Math.floor(originScreenX + tx * tileSize);
        const screenY = Math.floor(originScreenY + ty * tileSize);
        const key = `${tx},${ty}`;

        if (playerZ >= 0) {
          const vis = world.getVisibleTileAt(tx, ty, playerZ);
          if (isInWellDungeon && vis.tile === TileType.DUNGEON_VOID) {
            continue; // Deixa o abismo visível
          }
          const wellDepKey = isInWellDungeon
            ? `well:${world.activeWellId}:${world.activeDungeonFloor}:${tx},${ty}`
            : key;
          if (
            isInWellDungeon &&
            vis.tile === TileType.OXYGEN_MUSHROOM &&
            harvestingManager.depletedNodes.has(wellDepKey)
          ) {
            continue;
          }
          if (!isInWellDungeon && vis.tileZ === 0 && harvestingManager.depletedNodes.has(key)) {
            this.drawDepletedResource(ctx, screenX, screenY);
          } else {
            this.drawTile(ctx, vis.tile, screenX, screenY, tx, ty, gameTime, ecosystem, isNight);
          }

          // Sombra de profundidade atmosférica para terreno mais baixo visível ao redor de montanhas
          if (!isInWellDungeon && vis.isLowerTerrain && playerZ > vis.tileZ) {
            const depthAlpha = Math.min(0.45, (playerZ - vis.tileZ) * 0.065);
            ctx.fillStyle = `rgba(12, 20, 38, ${depthAlpha})`;
            ctx.fillRect(screenX, screenY, tileSize, tileSize);
          }

          // Paredes estilo Tibia nas bordas dos degraus de montanha locais
          const colMeta = world.getTile25DColumnMeta(tx, ty);
          if (colMeta.elevation > 0 && (vis.tileZ === colMeta.elevation || vis.tile === TileType.MOUNTAIN_ROCK)) {
            if (colMeta.hasCliffSouth) {
              const wallH = colMeta.cliffDropSouth > 1 ? 11 : 8;
              ctx.fillStyle = colMeta.cliffDropSouth > 1 ? '#334155' : '#475569';
              ctx.fillRect(screenX, screenY + tileSize - wallH, tileSize, wallH);
              // Estratificação rochosa em blocos
              ctx.fillStyle = '#1e293b';
              ctx.fillRect(screenX, screenY + tileSize - 2, tileSize, 2);
              ctx.fillRect(screenX + 10, screenY + tileSize - wallH, 1, wallH);
              ctx.fillRect(screenX + 22, screenY + tileSize - wallH, 1, wallH);
              // Borda luminosa superior do penhasco
              ctx.fillStyle = 'rgba(226, 232, 240, 0.36)';
              ctx.fillRect(screenX, screenY + tileSize - wallH, tileSize, 1.5);
            }
            if (colMeta.hasCliffEast) {
              ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
              ctx.fillRect(screenX + tileSize - 3, screenY, 3, tileSize);
            }
            if (colMeta.hasCliffWest) {
              ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
              ctx.fillRect(screenX, screenY, 2, tileSize);
            }
          }

          // Sombra projetada no terreno imediatamente ao sul de uma parede de montanha
          const northElev = world.getTileElevation(tx, ty - 1);
          if (northElev > vis.elevation) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
            ctx.fillRect(screenX, screenY, tileSize, 5);
          }
        } else {
          const tile = world.getTile(tx, ty, playerZ);
          this.drawTile(ctx, tile, screenX, screenY, tx, ty, gameTime, ecosystem, isNight);
        }
      }
    }

    if (playerFloor === 0 && !isInWellDungeon) {
      // 2. Renderizar estruturas construídas pelo jogador (Pisos, Canteiros, Fogueiras, Paredes, Baús)
      this.renderPlayerStructures(ctx, buildingManager, farmingManager, originScreenX, originScreenY, gameTime, playerZ, world, player, ecosystem);

      // 2.1 Renderizar Fogo Ativo se espalhando em plantas (Patch 1.6 Etapa C)
      if (ecosystem && playerZ >= 0) {
        this.renderActiveFires(ctx, ecosystem, originScreenX, originScreenY, gameTime, startTileX, endTileX, startTileY, endTileY);
      }

      // 2.5 Renderizar Propriedades Compráveis, Placas e Camas (Patch 1.3 Etapa C)
      if (housingManager) {
        this.renderHousingProperties(ctx, housingManager, originScreenX, originScreenY, gameTime, playerZ, player, world);
      }

      // 2.6 Renderizar Eventos Mundiais no Terreno (Veio Nobre / Acampamento Nômade)
      if (worldEventManager) {
        this.renderWorldEventsTerrain(ctx, worldEventManager, originScreenX, originScreenY, gameTime, playerZ, player, world);
      }

      // 3. Renderizar espólios e lápides no chão (Overworld)
      this.renderGroundLoots(
        ctx,
        combatManager.groundLoots,
        originScreenX,
        originScreenY,
        gameTime,
        playerZ,
        null,
        0
      );

      // 4. Renderizar NPCs Ambiente (Patch 1.6 Etapa B) e Comerciantes
      if (ambientNpcManager) {
        this.renderAmbientNpcs(
          ctx,
          ambientNpcManager,
          originScreenX,
          originScreenY,
          gameTime,
          playerZ,
          player,
          world,
          startTileX,
          endTileX,
          startTileY,
          endTileY
        );
      }
      if (npcManager) {
        this.renderMerchants(ctx, npcManager, originScreenX, originScreenY, gameTime, playerZ, player, world);
      }
      this.renderDiegeticWorldProps(ctx, world, housingManager, originScreenX, originScreenY, gameTime, playerZ, player);
      if (mercenaryManager) {
        this.renderMercenaries(ctx, mercenaryManager, originScreenX, originScreenY, gameTime, playerZ, player);
      }
    } else if (playerFloor === 0 && isInWellDungeon) {
      // B.5: Bases de Produção Abissais instaladas neste andar de O Poço
      const bases = world.wellDungeon.getProductionBasesOnFloor(world.activeWellId!, world.activeDungeonFloor);
      for (const b of bases) {
        const bx = Math.floor(originScreenX + b.tileX * tileSize);
        const by = Math.floor(originScreenY + b.tileY * tileSize);
        ctx.save();
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bx + 16, by + 16, 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#065f46';
        ctx.beginPath();
        ctx.moveTo(bx + 16, by + 6);
        ctx.lineTo(bx + 26, by + 23);
        ctx.lineTo(bx + 6, by + 23);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.fillRect(bx + 14, by + 17, 4, 6);
        ctx.font = 'bold 9px Tahoma, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#a7f3d0';
        ctx.fillText('BASE', bx + 16, by + 3);
        ctx.restore();
      }

      // Patch 5.2 Etapa C: Renderizar Portal / Baú da Fenda dentro de O Poço
      if (worldEventManager) {
        this.renderWorldEventsTerrain(ctx, worldEventManager, originScreenX, originScreenY, gameTime, playerZ, player, world);
      }

      // 3. Renderizar habitantes/mercador da Extensão da Cidade (quando Poço pacificado no Andar 1) e espólios no Poço
      if (ambientNpcManager) {
        this.renderAmbientNpcs(
          ctx,
          ambientNpcManager,
          originScreenX,
          originScreenY,
          gameTime,
          playerZ,
          player,
          world,
          startTileX,
          endTileX,
          startTileY,
          endTileY
        );
      }
      if (npcManager) {
        this.renderMerchants(ctx, npcManager, originScreenX, originScreenY, gameTime, playerZ, player, world);
      }
      if (mercenaryManager) {
        this.renderMercenaries(ctx, mercenaryManager, originScreenX, originScreenY, gameTime, playerZ, player);
      }
      this.renderGroundLoots(
        ctx,
        combatManager.groundLoots,
        originScreenX,
        originScreenY,
        gameTime,
        playerZ,
        world.activeWellId ?? null,
        world.activeDungeonFloor
      );
    } else if (playerFloor > 0) {
      // Sombra atmosférica cobrindo a cidade abaixo quando dentro do 2º / 3º andar
      ctx.fillStyle = 'rgba(4, 9, 19, 0.72)';
      ctx.fillRect(0, 0, width, height);

      const flData = world.settlementManager.getBuildingFloorData(
        player.tileX,
        player.tileY,
        playerZ,
        playerFloor,
        player.activeBuildingId
      );
      if (flData) {
        const b = flData.building;
        const fl = flData.floor;
        const bWorldX = Math.floor(player.tileX / 100) * 100 + b.x;
        const bWorldY = Math.floor(player.tileY / 100) * 100 + b.y;
        const bScreenX = Math.floor(originScreenX + bWorldX * tileSize);
        const bScreenY = Math.floor(originScreenY + bWorldY * tileSize);

        for (let ly = 0; ly < fl.height; ly++) {
          for (let lx = 0; lx < fl.width; lx++) {
            const tile = fl.grid[ly * fl.width + lx] as TileType;
            const wx = bWorldX + lx;
            const wy = bWorldY + ly;
            const sx = Math.floor(originScreenX + wx * tileSize);
            const sy = Math.floor(originScreenY + wy * tileSize);
            this.drawTile(ctx, tile, sx, sy, wx, wy, gameTime, ecosystem, isNight);
          }
        }

        // Borda arquitetônica do andar superior + faixa de nome
        ctx.strokeStyle = b.roofColor || '#f59e0b';
        ctx.lineWidth = 2;
        ctx.strokeRect(bScreenX, bScreenY, fl.width * tileSize, fl.height * tileSize);

        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fillRect(bScreenX, bScreenY - 16, Math.min(220, fl.width * tileSize), 14);
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 9px "Segoe UI", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`${b.name} · ${playerFloor + 1}º Andar`, bScreenX + 5, bScreenY - 6);

        // Mobília interna (mesa, cama, bigorna, estante, altar)
        for (const furn of fl.furnitureLocals || []) {
          const fx = Math.floor(originScreenX + (bWorldX + furn.x) * tileSize);
          const fy = Math.floor(originScreenY + (bWorldY + furn.y) * tileSize);
          if (furn.kind === 'bed') {
            ctx.fillStyle = '#78350f';
            ctx.fillRect(fx + 5, fy + 6, 22, 20);
            ctx.fillStyle = '#e11d48';
            ctx.fillRect(fx + 7, fy + 12, 18, 12);
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(fx + 8, fy + 7, 16, 5);
          } else if (furn.kind === 'anvil') {
            ctx.fillStyle = '#334155';
            ctx.fillRect(fx + 7, fy + 12, 18, 12);
            ctx.fillStyle = '#64748b';
            ctx.fillRect(fx + 5, fy + 9, 22, 6);
          } else if (furn.kind === 'altar') {
            ctx.fillStyle = '#312e81';
            ctx.fillRect(fx + 6, fy + 8, 20, 16);
            ctx.fillStyle = '#facc15';
            ctx.fillRect(fx + 14, fy + 10, 4, 10);
          } else if (furn.kind === 'shelf') {
            ctx.fillStyle = '#713f12';
            ctx.fillRect(fx + 5, fy + 5, 22, 20);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(fx + 8, fy + 8, 5, 6);
            ctx.fillStyle = '#f43f5e';
            ctx.fillRect(fx + 16, fy + 8, 5, 6);
          } else {
            ctx.fillStyle = '#92400e';
            ctx.fillRect(fx + 6, fy + 8, 20, 15);
            ctx.fillStyle = '#b45309';
            ctx.fillRect(fx + 8, fy + 10, 16, 11);
          }
        }

        // Baú de Andar Superior (comum/raro/épico)
        if (fl.chestLocal) {
          const ch = fl.chestLocal;
          const cx = Math.floor(originScreenX + (bWorldX + ch.x) * tileSize);
          const cy = Math.floor(originScreenY + (bWorldY + ch.y) * tileSize);
          ctx.fillStyle = ch.opened ? '#57534e' : ch.rarity === 'epic' ? '#a855f7' : ch.rarity === 'rare' ? '#0ea5e9' : '#d97706';
          ctx.fillRect(cx + 6, cy + 10, 20, 14);
          ctx.strokeStyle = ch.opened ? '#a8a29e' : '#fef08a';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(cx + 6, cy + 10, 20, 14);
          ctx.fillStyle = ch.opened ? '#44403c' : '#facc15';
          ctx.fillRect(cx + 14, cy + 15, 4, 4);
        }
      }
    }

    const combatClockSec = combatManager.combatNowSec > 0 ? combatManager.combatNowSec : worldTimeSec;

    // 5. Renderizar Criaturas e Mobs na camada Z, dimensão e andar interno do jogador
    this.renderMobs(ctx, mobManager, combatManager.targetMobUid, originScreenX, originScreenY, gameTime, combatClockSec, playerZ, world, playerFloor);

    // 6. Renderizar Jogador + cabo do Grappling Hook
    const playerScreenX = Math.floor(originScreenX + player.renderX * tileSize);
    const playerScreenY = Math.floor(originScreenY + player.renderY * tileSize);
    if (player.grappleAnim && player.grappleAnim.active) {
      const gx0 = originScreenX + (player.renderX + 0.5) * tileSize;
      const gy0 = originScreenY + (player.renderY + 0.5) * tileSize;
      const gx1 = originScreenX + (player.grappleAnim.hookX ?? (player.grappleAnim.targetX + 0.5)) * tileSize;
      const gy1 = originScreenY + (player.grappleAnim.hookY ?? (player.grappleAnim.targetY + 0.5)) * tileSize;
      ctx.save();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(gx0, gy0);
      ctx.lineTo(gx1, gy1);
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(gx1, gy1, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    this.drawPlayer(ctx, player, playerScreenX, playerScreenY, gameTime, false, false, isInWellDungeon);

    // Patch 5.3 Etapa 2: Anel de Escudo Elemental de Cristalização ao redor do jogador
    if (combatManager.playerElementalShieldHp > 0 && combatManager.playerElementalShieldRemainingSec > 0) {
      ctx.save();
      const pulse = 0.65 + Math.sin(gameTime * 6) * 0.25;
      ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(playerScreenX + 16, playerScreenY + 16, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.12)';
      ctx.fill();
      ctx.restore();
    }

    // 7. Renderizar Cursor Indicator de Construção / Demolição (Patch 1.3 Etapa B)
    if (buildingPreview) {
      this.renderBuildingCursor(ctx, buildingPreview, originScreenX, originScreenY);
    }

    // 7.5. Renderizar Projéteis (incluindo gravidade lateral no Poço)
    this.renderProjectiles(ctx, combatManager.projectiles, originScreenX, originScreenY, combatClockSec, playerZ);

    // 7.8. Renderizar Partículas de Faísca de Impacto (Patch 5.3 Etapa 3)
    this.renderSparks(ctx, combatManager.sparks, originScreenX, originScreenY, combatClockSec);

    // 8. Renderizar Textos Flutuantes (usa relógio 1x local de combate)
    this.renderFloatingTexts(ctx, combatManager.floatingTexts, originScreenX, originScreenY, combatClockSec);

    // 9. Ciclo Dia/Noite com iluminação de postes, fogueiras e lanternas de patrulha
    this.renderDayNightAndLights(
      ctx,
      world,
      player,
      buildingManager,
      originScreenX,
      originScreenY,
      worldTimeSec,
      width,
      height,
      gameTime,
      ambientNpcManager,
      ecosystem
    );

    // 10. Clima Dinâmico & Eventos Climáticos (Chuva, Tempestade, Neblina, Neve, Nevasca)
    if (weather && !weather.isShelteredUnderground) {
      this.renderWeatherOverlay(ctx, width, height, gameTime, weather);
    } else if (worldEventManager && worldEventManager.isBlizzardActive) {
      this.renderBlizzardOverlay(ctx, width, height, gameTime);
    }
  }

  // Renderiza estruturas colocadas e plantações
  private renderPlayerStructures(
    ctx: CanvasRenderingContext2D,
    buildingManager: BuildingManager,
    farmingManager: FarmingManager,
    originX: number,
    originY: number,
    gameTime: number,
    playerZ: number = 0,
    world?: WorldManager,
    player?: Player,
    ecosystem?: EcosystemManager
  ) {
    if (playerZ < 0) return;
    const s = this.tileSize;

    for (const [, struct] of buildingManager.structures.entries()) {
      const structElev = world ? world.getTileElevation(struct.tileX, struct.tileY) : 0;
      if (structElev > playerZ) continue;
      const sx = Math.floor(originX + struct.tileX * s);
      const sy = Math.floor(originY + struct.tileY * s);
      const needsAlpha = structElev < playerZ;
      if (needsAlpha) {
        ctx.save();
        ctx.globalAlpha = Math.max(0.48, 1 - (playerZ - structElev) * 0.1);
      }

      if (struct.structureType === 'campfire') {
        // Pedras ao redor da fogueira
        ctx.fillStyle = '#6b7280';
        ctx.beginPath();
        ctx.arc(sx + 16, sy + 20, 10, 0, Math.PI * 2);
        ctx.fill();
        // Lenha
        ctx.fillStyle = '#451a03';
        ctx.fillRect(sx + 10, sy + 18, 12, 4);
        // Fogo animado
        const flameHeight = Math.sin(gameTime * 10) * 3;
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(sx + 10, sy + 20);
        ctx.lineTo(sx + 16, sy + 8 + flameHeight);
        ctx.lineTo(sx + 22, sy + 20);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(sx + 13, sy + 20);
        ctx.lineTo(sx + 16, sy + 12 + flameHeight);
        ctx.lineTo(sx + 19, sy + 20);
        ctx.closePath();
        ctx.fill();
      } else if (struct.structureType === 'farm_plot') {
        // Canteiro de terra arada com sombreamento dinâmico de fertilidade (Patch 1.6 Etapa C)
        const fertility = ecosystem ? ecosystem.getSoilFertility(struct.tileX, struct.tileY) : 100;
        ctx.fillStyle = fertility < 40 ? '#8b6b4d' : fertility < 70 ? '#6b482c' : '#4a2d18';
        ctx.fillRect(sx + 1, sy + 1, s - 2, s - 2);
        ctx.fillStyle = fertility < 40 ? '#6e5035' : fertility < 70 ? '#4a2e19' : '#2f1b0d';
        ctx.fillRect(sx + 3, sy + 6, s - 6, 2);
        ctx.fillRect(sx + 3, sy + 14, s - 6, 2);
        ctx.fillRect(sx + 3, sy + 22, s - 6, 2);

        if (player && Math.abs(player.tileX - struct.tileX) <= 3 && Math.abs(player.tileY - struct.tileY) <= 3) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
          ctx.fillRect(sx + 2, sy + 2, 22, 9);
          ctx.fillStyle = fertility < 40 ? '#fca5a5' : fertility < 70 ? '#fde047' : '#86efac';
          ctx.font = 'bold 8px monospace';
          ctx.textAlign = 'left';
          ctx.fillText(`${fertility}%`, sx + 3, sy + 9);
        }

        // Se houver plantação semeada neste canteiro
        const crop = farmingManager.getCropAt(struct.tileX, struct.tileY);
        if (crop) {
          if (crop.stage === 0) {
            // Sementes
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(sx + 8, sy + 8, 2, 2);
            ctx.fillRect(sx + 20, sy + 12, 2, 2);
            ctx.fillRect(sx + 14, sy + 20, 2, 2);
          } else if (crop.stage === 1) {
            // Broto
            ctx.fillStyle = '#84cc16';
            ctx.fillRect(sx + 15, sy + 14, 2, 8);
            ctx.fillRect(sx + 12, sy + 12, 4, 2);
          } else if (crop.stage === 2) {
            // Em crescimento
            ctx.fillStyle = '#65a30d';
            ctx.fillRect(sx + 10, sy + 10, 3, 16);
            ctx.fillRect(sx + 18, sy + 8, 3, 18);
          } else if (crop.stage === 3) {
            // Trigo maduro dourado
            const sway = Math.sin(gameTime * 3) * 1.5;
            ctx.fillStyle = '#ca8a04';
            ctx.fillRect(sx + 8 + sway, sy + 10, 3, 18);
            ctx.fillRect(sx + 15 - sway, sy + 6, 4, 22);
            ctx.fillRect(sx + 22 + sway, sy + 10, 3, 18);
            // Espigas de trigo
            ctx.fillStyle = '#fde047';
            ctx.fillRect(sx + 7 + sway, sy + 6, 5, 6);
            ctx.fillRect(sx + 14 - sway, sy + 2, 6, 7);
            ctx.fillRect(sx + 21 + sway, sy + 6, 5, 6);
          }
        }
      } else if (struct.structureType === 'wall') {
        // Parede de Madeira
        ctx.fillStyle = '#663e18';
        ctx.fillRect(sx, sy, s, s);
        ctx.fillStyle = '#44260b';
        ctx.fillRect(sx + 8, sy, 2, s);
        ctx.fillRect(sx + 18, sy, 2, s);
      } else if (struct.structureType === 'wall_stone') {
        // Parede de Pedra Talhada
        ctx.fillStyle = '#475569';
        ctx.fillRect(sx, sy, s, s);
        ctx.fillStyle = '#334155';
        ctx.fillRect(sx, sy + 10, s, 2);
        ctx.fillRect(sx, sy + 21, s, 2);
        ctx.fillRect(sx + 15, sy, 2, 10);
        ctx.fillRect(sx + 8, sy + 10, 2, 11);
        ctx.fillRect(sx + 24, sy + 10, 2, 11);
        ctx.fillRect(sx + 16, sy + 21, 2, 11);
      } else if (struct.structureType === 'floor') {
        // Piso de Madeira
        ctx.fillStyle = '#9b683a';
        ctx.fillRect(sx, sy, s, s);
        ctx.fillStyle = '#6d4520';
        ctx.fillRect(sx, sy + 10, s, 1);
        ctx.fillRect(sx, sy + 20, s, 1);
      } else if (struct.structureType === 'floor_stone') {
        // Piso de Paralelepípedo
        ctx.fillStyle = '#64748b';
        ctx.fillRect(sx, sy, s, s);
        ctx.fillStyle = '#475569';
        ctx.strokeRect(sx + 2, sy + 2, 12, 12);
        ctx.strokeRect(sx + 16, sy + 2, 14, 12);
        ctx.strokeRect(sx + 2, sy + 16, 14, 14);
        ctx.strokeRect(sx + 18, sy + 16, 12, 14);
      } else if (struct.structureType === 'fence') {
        // Cerca de Madeira
        ctx.fillStyle = '#78350f';
        ctx.fillRect(sx + 4, sy + 8, 4, 20);
        ctx.fillRect(sx + 24, sy + 8, 4, 20);
        ctx.fillRect(sx, sy + 12, s, 3);
        ctx.fillRect(sx, sy + 20, s, 3);
      } else if (struct.structureType === 'door_wood') {
        // Porta de Madeira Funcional (Aberta / Fechada)
        if (struct.isOpen) {
          // Aberta: Moldura vazia com folha rebatida no batente
          ctx.fillStyle = 'rgba(30, 41, 59, 0.4)';
          ctx.fillRect(sx, sy, s, s);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(sx, sy, 4, s); // Batente esquerdo
          ctx.fillRect(sx + s - 4, sy, 4, s); // Batente direito
          ctx.fillRect(sx + 4, sy, 5, s); // Folha da porta rebatida
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(sx + 7, sy + 14, 2, 3); // Maçaneta
        } else {
          // Fechada: Sólida com ripas e maçaneta dourada
          ctx.fillStyle = '#854d0e';
          ctx.fillRect(sx, sy, s, s);
          ctx.fillStyle = '#593206';
          ctx.fillRect(sx + 2, sy + 2, s - 4, s - 4);
          ctx.fillStyle = '#854d0e';
          ctx.fillRect(sx + 5, sy + 4, 9, s - 8);
          ctx.fillRect(sx + 18, sy + 4, 9, s - 8);
          // Fechadura / Maçaneta
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(sx + 23, sy + 16, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (struct.structureType === 'chest_wood') {
        // Baú de Madeira Clássico (40 Slots)
        ctx.fillStyle = '#78350f';
        ctx.fillRect(sx + 4, sy + 6, 24, 20);
        // Ferragens e cantoneiras
        ctx.fillStyle = '#d97706';
        ctx.fillRect(sx + 4, sy + 6, 24, 4);
        ctx.fillRect(sx + 4, sy + 14, 24, 2);
        ctx.fillStyle = '#451a03';
        ctx.fillRect(sx + 6, sy + 10, 20, 4);
        // Fechadura central dourada
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(sx + 14, sy + 13, 4, 5);
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(sx + 15, sy + 15, 2, 2);
      } else if (struct.structureType === 'torch') {
        // Tocha Fixa de Parede
        ctx.fillStyle = '#78350f';
        ctx.fillRect(sx + 14, sy + 14, 4, 14);
        ctx.fillStyle = '#475569';
        ctx.fillRect(sx + 12, sy + 18, 8, 3); // Braçadeira de ferro
        // Fogo da tocha
        const flick = Math.sin(gameTime * 12) * 2;
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(sx + 16, sy + 11 + flick * 0.5, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(sx + 16, sy + 11 + flick * 0.5, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      /* PATCH 5.0 ETAPA A.4: Automação desativada (render 2D preservado em comentário)
      else if (struct.structureType === 'mining_rod') {
        ctx.fillStyle = '#334155';
        ctx.fillRect(sx + 5, sy + 18, 22, 10);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(sx + 9, sy + 6, 14, 14);
        const drillSpin = struct.isPowered && !struct.isBroken ? Math.sin(gameTime * 14) * 2 : 0;
        ctx.fillStyle = struct.isBroken ? '#ef4444' : struct.isPowered ? '#22d3ee' : '#94a3b8';
        ctx.fillRect(sx + 13 + drillSpin * 0.4, sy + 14, 6, 14);
        ctx.beginPath();
        ctx.arc(sx + 16, sy + 10, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (struct.structureType === 'robotic_arm') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(sx + 6, sy + 20, 20, 8);
        const armSwing = struct.isPowered && !struct.isBroken ? Math.sin(gameTime * 4) * 5 : 0;
        ctx.strokeStyle = struct.isBroken ? '#ef4444' : struct.isPowered ? '#f59e0b' : '#94a3b8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sx + 16, sy + 22);
        ctx.lineTo(sx + 16 + armSwing, sy + 12);
        ctx.lineTo(sx + 22 + armSwing, sy + 8);
        ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(sx + 20 + armSwing, sy + 6, 5, 5);
      } else if (struct.structureType === 'power_plant') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(sx + 4, sy + 10, 24, 18);
        ctx.fillStyle = struct.isBroken ? '#7f1d1d' : struct.powerSource === 'solar' ? '#0284c7' : '#334155';
        ctx.fillRect(sx + 6, sy + 6, 16, 11);
        ctx.strokeStyle = '#93c5fd';
        ctx.lineWidth = 1;
        ctx.strokeRect(sx + 6, sy + 6, 16, 11);
        ctx.fillStyle = struct.powerSource === 'coal' ? '#f97316' : struct.isPowered ? '#38bdf8' : '#475569';
        ctx.fillRect(sx + 23, sy + 5, 5, 13);
      }
      */

      if (needsAlpha) {
        ctx.restore();
      }
    }
  }

  // Renderiza incêndios florestais / chamas se espalhando em flora (Patch 1.6 Etapa C)
  private renderActiveFires(
    ctx: CanvasRenderingContext2D,
    ecosystem: EcosystemManager,
    originX: number,
    originY: number,
    gameTime: number,
    startTileX: number,
    endTileX: number,
    startTileY: number,
    endTileY: number
  ) {
    if (ecosystem.activeFires.size === 0) return;
    const s = this.tileSize;
    for (const fire of ecosystem.activeFires.values()) {
      if (fire.x < startTileX || fire.x > endTileX || fire.y < startTileY || fire.y > endTileY) continue;
      const sx = Math.floor(originX + fire.x * s);
      const sy = Math.floor(originY + fire.y * s);
      const flicker = Math.sin(gameTime * 13 + fire.x * 1.7 + fire.y * 2.3) * 3;
      const pulse = 0.25 + Math.abs(Math.sin(gameTime * 7 + fire.x)) * 0.2;

      // Brilho de brasa no chão
      ctx.fillStyle = `rgba(234, 88, 12, ${pulse})`;
      ctx.fillRect(sx + 2, sy + 4, s - 4, s - 6);

      // Língua de fogo externa
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(sx + 6, sy + 26);
      ctx.lineTo(sx + 12, sy + 6 + flicker);
      ctx.lineTo(sx + 17, sy + 14);
      ctx.lineTo(sx + 22, sy + 5 - flicker * 0.7);
      ctx.lineTo(sx + 27, sy + 26);
      ctx.closePath();
      ctx.fill();

      // Núcleo amarelo incandescente
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(sx + 10, sy + 25);
      ctx.lineTo(sx + 16, sy + 11 + flicker * 0.5);
      ctx.lineTo(sx + 22, sy + 25);
      ctx.closePath();
      ctx.fill();

      // Fumaça e faíscas subindo
      const smokeY = (gameTime * 18 + fire.x * 5) % 14;
      ctx.fillStyle = 'rgba(71, 85, 105, 0.45)';
      ctx.beginPath();
      ctx.arc(sx + 16 + Math.sin(gameTime * 5 + fire.y) * 3, sy + 6 - smokeY, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Renderiza indicador visual do cursor (verde = válido, vermelho = inválido, ou martelo de demolição)
  private renderBuildingCursor(
    ctx: CanvasRenderingContext2D,
    preview: { tileX: number; tileY: number; isValid: boolean; structureType: string; isDemolish?: boolean },
    originX: number,
    originY: number
  ) {
    const s = this.tileSize;
    const sx = Math.floor(originX + preview.tileX * s);
    const sy = Math.floor(originY + preview.tileY * s);

    if (preview.isDemolish) {
      // Modo Demolição: Moldura pontilhada carmesim com ícone de martelo
      ctx.fillStyle = 'rgba(239, 68, 68, 0.3)';
      ctx.fillRect(sx, sy, s, s);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(sx, sy, s, s);
      ctx.setLineDash([]);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔨', sx + 16, sy + 20);
      return;
    }

    if (preview.isValid) {
      // Válido: Verde suave translúcido com borda nítida
      ctx.fillStyle = 'rgba(34, 197, 94, 0.35)';
      ctx.fillRect(sx, sy, s, s);
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 1, sy + 1, s - 2, s - 2);

      // Ícone sutil ou sigla da peça
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      const label = preview.structureType === 'wall_stone' ? 'PED' :
                    preview.structureType === 'floor_stone' ? 'CALÇ' :
                    preview.structureType === 'door_wood' ? 'PORT' :
                    preview.structureType === 'chest_wood' ? 'BAÚ' :
                    preview.structureType === 'torch' ? 'LUZ' : 'OK';
                    /* PATCH 5.0 A.4: preview.structureType === 'mining_rod' ? 'SOND' : ... */
      ctx.fillText(label, sx + 16, sy + 20);
    } else {
      // Inválido: Vermelho translúcido com contorno e cruz de obstrução
      ctx.fillStyle = 'rgba(239, 68, 68, 0.4)';
      ctx.fillRect(sx, sy, s, s);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 1, sy + 1, s - 2, s - 2);

      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx + 8, sy + 8);
      ctx.lineTo(sx + s - 8, sy + s - 8);
      ctx.moveTo(sx + s - 8, sy + 8);
      ctx.lineTo(sx + 8, sy + s - 8);
      ctx.stroke();
    }
  }

  private drawDepletedResource(ctx: CanvasRenderingContext2D, x: number, y: number) {
    const s = this.tileSize;
    ctx.fillStyle = '#3f7c32';
    ctx.fillRect(x, y, s, s);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(x + 10, y + 18, 12, 8);
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.ellipse(x + 16, y + 18, 6, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private renderGroundLoots(
    ctx: CanvasRenderingContext2D,
    loots: GroundLoot[],
    originX: number,
    originY: number,
    gameTime: number,
    playerZ: number = 0,
    activeWellId: string | null = null,
    dungeonFloor: number = 0
  ) {
    const s = this.tileSize;
    const bounce = Math.sin(gameTime * 4) * 1.5;

    for (const loot of loots) {
      if ((loot.z ?? 0) !== playerZ) continue;
      if ((loot.wellId ?? null) !== activeWellId) continue;
      if ((loot.dungeonFloor ?? 0) !== dungeonFloor) continue;

      const lx = Math.floor(originX + loot.tileX * s);
      const ly = Math.floor(originY + loot.tileY * s + bounce);

      if (loot.isPlayerCorpse) {
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.arc(lx + 16, ly + 14, 8, Math.PI, 0);
        ctx.lineTo(lx + 24, ly + 26);
        ctx.lineTo(lx + 8, ly + 26);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(lx + 14, ly + 12, 4, 8);
        ctx.fillRect(lx + 12, ly + 14, 8, 3);
      } else {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(lx + 9, ly + 15, 14, 12);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(lx + 11, ly + 12, 10, 4);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(lx + 14, ly + 17, 4, 4);
      }
    }
  }

  private renderMerchants(
    ctx: CanvasRenderingContext2D,
    npcManager: NpcManager,
    originX: number,
    originY: number,
    gameTime: number,
    playerZ: number,
    player: Player,
    world?: WorldManager
  ) {
    const s = this.tileSize;

    const activeWellId = world?.activeWellId ?? null;
    const activeDungeonFloor = world?.activeDungeonFloor ?? 0;

    for (const npc of npcManager.merchants.values()) {
      if ((npc.wellId ?? null) !== activeWellId || (npc.dungeonFloor ?? 0) !== activeDungeonFloor) continue;
      const npcZ = npc.z ?? 0;
      const visibleBelow =
        activeDungeonFloor === 0 &&
        playerZ > 0 &&
        npcZ >= 0 &&
        npcZ < playerZ &&
        (!world || world.getTileElevation(npc.tileX, npc.tileY) === npcZ);
      if (npcZ !== playerZ && !visibleBelow) continue;
      if (visibleBelow) {
        ctx.save();
        ctx.globalAlpha = Math.max(0.48, 1 - (playerZ - npcZ) * 0.1);
      }

      const rx = npc.renderX ?? npc.tileX;
      const ry = npc.renderY ?? npc.tileY;
      const walkBob = npc.isMoving ? Math.sin(gameTime * 14) * 1.5 : 0;
      const nx = Math.floor(originX + rx * s);
      const ny = Math.floor(originY + ry * s + walkBob);

      // Sombra redonda no chão
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(nx + 16, ny + 28 - walkBob, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      const customNpcSprite = GameRegistry.npcSprites[npc.id];
      const drawnCustomNpc = customNpcSprite
        ? SpriteManager.getInstance().drawSprite(ctx, customNpcSprite, nx, ny, s, s, gameTime, !!npc.isMoving)
        : false;

      if (!drawnCustomNpc) {
        // Botas (alternância ao caminhar)
        const legLift = npc.isMoving ? Math.sin(gameTime * 16) * 2 : 0;
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(nx + 10, ny + 24 + legLift, 4, 6);
        ctx.fillRect(nx + 18, ny + 24 - legLift, 4, 6);

        // Túnica / Vestimenta principal
        ctx.fillStyle = npc.color;
        ctx.fillRect(nx + 9, ny + 13, 14, 12);

        // Avental / Detalhe secundário
        ctx.fillStyle = npc.secondaryColor;
        ctx.fillRect(nx + 12, ny + 15, 8, 9);

        // Cinto com fivela dourada
        ctx.fillStyle = '#451a03';
        ctx.fillRect(nx + 9, ny + 20, 14, 2);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(nx + 15, ny + 19, 3, 3);

        // Cabeça / Rosto
        ctx.fillStyle = '#fed7aa';
        ctx.fillRect(nx + 11, ny + 5, 10, 8);

        // Cabelo / Chapéu específico por papel
        if (npc.role === 'blacksmith') {
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(nx + 10, ny + 4, 12, 3);
          ctx.fillRect(nx + 20, ny + 6, 2, 4);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(nx + 11, ny + 10, 10, 4);
        } else if (npc.role === 'alchemist') {
          ctx.fillStyle = '#581c87';
          ctx.beginPath();
          ctx.moveTo(nx + 9, ny + 8);
          ctx.lineTo(nx + 16, ny + 1);
          ctx.lineTo(nx + 23, ny + 8);
          ctx.closePath();
          ctx.fill();
        } else if (npc.role === 'general') {
          ctx.fillStyle = '#92400e';
          ctx.fillRect(nx + 9, ny + 3, 14, 3);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(nx + 20, ny + 1, 2, 4);
        } else if (npc.role === 'herbalist') {
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(nx + 10, ny + 4, 12, 2);
          ctx.fillRect(nx + 12, ny + 3, 3, 2);
          ctx.fillRect(nx + 18, ny + 3, 3, 2);
        }

        // Olhos
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(nx + 13, ny + 8, 2, 2);
        ctx.fillRect(nx + 17, ny + 8, 2, 2);

        // Ferramenta / Símbolo na mão
        if (npc.role === 'blacksmith') {
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(nx + 5, ny + 14, 4, 5);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(nx + 6, ny + 18, 2, 6);
        } else if (npc.role === 'alchemist') {
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(nx + 23, ny + 16, 4, 5);
        } else if (npc.role === 'herbalist') {
          ctx.fillStyle = '#4ade80';
          ctx.fillRect(nx + 5, ny + 15, 3, 6);
        }
      }

      // Plaquinha de Identificação
      ctx.font = 'bold 9px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';

      const roleBadges: Record<string, { label: string; color: string }> = {
        blacksmith: { label: '⚔ Thorin', color: '#f59e0b' },
        alchemist: { label: '🧪 Elyria', color: '#c084fc' },
        general: { label: '📦 Barnaby', color: '#fb923c' },
        herbalist: { label: '🌿 Silas', color: '#4ade80' },
      };
      const routineSuffix =
        npc.routineState === 'resting'
          ? ' 💤'
          : npc.routineState === 'sheltering'
          ? ' ☔'
          : npc.routineState === 'patrolling'
          ? ' 🚶'
          : '';
      const badge =
        npc.id === 'npc_nomad_exotic'
          ? { label: '🐫 Tariq Nômade', color: '#e879f9' }
          : roleBadges[npc.role]
          ? { label: `${roleBadges[npc.role].label}${routineSuffix}`, color: roleBadges[npc.role].color }
          : { label: `${npc.name.split(' ')[0]}${routineSuffix}`, color: '#facc15' };

      ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
      ctx.fillRect(nx - 22, ny - 14, 76, 12);
      ctx.strokeStyle = badge.color;
      ctx.lineWidth = 1;
      ctx.strokeRect(nx - 22, ny - 14, 76, 12);

      ctx.fillStyle = badge.color;
      ctx.fillText(badge.label, nx + 16, ny - 5);

      // Balão de Fala Reativo estilo Tibia (Patch 1.3 Etapa C)
      if (npc.activeSpeech && npc.activeSpeech.text) {
        const speechText = npc.activeSpeech.text;
        ctx.font = 'bold 10px "Segoe UI", sans-serif';
        const textWidth = Math.min(220, ctx.measureText(speechText).width);
        const boxW = textWidth + 14;
        const boxH = 18;
        const boxX = Math.floor(nx + 16 - boxW / 2);
        const boxY = Math.floor(ny - 38);

        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1;
        ctx.strokeRect(boxX, boxY, boxW, boxH);

        // Pontinha do balão
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(nx + 13, boxY + boxH);
        ctx.lineTo(nx + 19, boxY + boxH);
        ctx.lineTo(nx + 16, boxY + boxH + 4);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = npc.activeSpeech.color || '#fef08a';
        ctx.textAlign = 'center';
        ctx.fillText(speechText, nx + 16, boxY + 12, 212);
      }

      // Indicador flutuante de interação [E] se o jogador estiver adjacente
      const dist = Math.abs(player.tileX - npc.tileX) + Math.abs(player.tileY - npc.tileY);
      if (dist <= 1) {
        const bounce = Math.sin(gameTime * 6) * 2;
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 9px monospace';
        const promptY = npc.activeSpeech ? ny - 45 : ny - 18;
        ctx.fillText('💬 [E]', nx + 16, promptY + bounce);
      }
      if (visibleBelow) {
        ctx.restore();
      }
    }
  }

  // Renderiza 50+ NPCs ambiente não-interativos com viewport culling e sprites por papel (Patch 1.6 - Etapa B)
  private renderAmbientNpcs(
    ctx: CanvasRenderingContext2D,
    ambientNpcManager: AmbientNpcManager,
    originX: number,
    originY: number,
    gameTime: number,
    playerZ: number,
    player: Player,
    world: WorldManager,
    startTileX: number,
    endTileX: number,
    startTileY: number,
    endTileY: number
  ) {
    const s = this.tileSize;
    const roleLabelShort: Record<string, string> = {
      guard: '🛡 Guarda',
      porter: '📦 Carregador',
      artisan: '🔨 Artesão',
      farmer: '🌾 Camponês',
      scholar: '📜 Erudito',
      noble: '👑 Nobre',
      citizen: '🧑 Cidadão',
      caravan_escort: '🐫 Escolta',
    };

    const activeWellId = world.activeWellId ?? null;
    const activeDungeonFloor = world.activeDungeonFloor ?? 0;

    for (const npc of ambientNpcManager.npcs.values()) {
      if ((npc.wellId ?? null) !== activeWellId || (npc.dungeonFloor ?? 0) !== activeDungeonFloor) continue;
      const rx = npc.renderX ?? npc.tileX;
      const ry = npc.renderY ?? npc.tileY;
      if (rx < startTileX - 1 || rx > endTileX + 1 || ry < startTileY - 1 || ry > endTileY + 1) {
        continue;
      }

      const npcZ = npc.z ?? 0;
      const visibleBelow =
        activeDungeonFloor === 0 &&
        playerZ > 0 &&
        npcZ >= 0 &&
        npcZ < playerZ &&
        world.getTileElevation(npc.tileX, npc.tileY) === npcZ;
      if (npcZ !== playerZ && !visibleBelow) continue;

      ctx.save();
      if (visibleBelow) {
        ctx.globalAlpha = Math.max(0.45, 1 - (playerZ - npcZ) * 0.1);
      }

      const walkBob = npc.isMoving ? Math.sin(gameTime * 13) * 1.4 : 0;
      const nx = Math.floor(originX + rx * s);
      const ny = Math.floor(originY + ry * s + walkBob);

      // Sombra no chão
      ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
      ctx.beginPath();
      ctx.ellipse(nx + 16, ny + 28 - walkBob, 8, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      const customSpriteId = GameRegistry.npcSprites[npc.id] || GameRegistry.npcSprites[`ambient_${npc.role}`];
      const drawnCustom = customSpriteId
        ? SpriteManager.getInstance().drawSprite(ctx, customSpriteId, nx, ny, s, s, gameTime, !!npc.isMoving)
        : false;

      if (!drawnCustom) {
        const legLift = npc.isMoving ? Math.sin(gameTime * 15) * 1.8 : 0;
        // Botas / Pernas
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(nx + 11, ny + 23 + legLift, 4, 6);
        ctx.fillRect(nx + 17, ny + 23 - legLift, 4, 6);

        // Corpo / Túnica
        ctx.fillStyle = npc.primaryColor;
        ctx.fillRect(nx + 10, ny + 13, 12, 11);

        // Detalhe secundário (avental / faixa / capa)
        ctx.fillStyle = npc.secondaryColor;
        if (npc.role === 'noble') {
          ctx.fillRect(nx + 8, ny + 13, 3, 11);
          ctx.fillRect(nx + 21, ny + 13, 3, 11);
          ctx.fillRect(nx + 14, ny + 14, 4, 8);
        } else if (npc.role === 'guard') {
          ctx.fillRect(nx + 11, ny + 14, 10, 4);
          ctx.fillStyle = '#475569';
          ctx.fillRect(nx + 10, ny + 19, 12, 2);
        } else {
          ctx.fillRect(nx + 13, ny + 15, 6, 7);
        }

        // Cabeça
        ctx.fillStyle = npc.skinColor;
        ctx.fillRect(nx + 11, ny + 6, 10, 7);

        // Olhos
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(nx + 13, ny + 9, 1.5, 1.5);
        ctx.fillRect(nx + 17, ny + 9, 1.5, 1.5);

        // Adereço por papel
        if (npc.role === 'guard') {
          // Elmo e lança
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(nx + 10, ny + 4, 12, 4);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(nx + 23, ny + 5, 2, 21);
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(nx + 22, ny + 2, 4, 4);
        } else if (npc.role === 'farmer') {
          // Chapéu de palha
          ctx.fillStyle = '#eab308';
          ctx.fillRect(nx + 8, ny + 5, 16, 2);
          ctx.fillRect(nx + 11, ny + 3, 10, 3);
        } else if (npc.role === 'scholar') {
          // Capuz e livro
          ctx.fillStyle = npc.primaryColor;
          ctx.fillRect(nx + 10, ny + 4, 12, 3);
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(nx + 6, ny + 16, 4, 5);
        } else if (npc.role === 'noble') {
          // Boina com pluma
          ctx.fillStyle = '#9f1239';
          ctx.fillRect(nx + 10, ny + 4, 12, 3);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(nx + 20, ny + 2, 3, 3);
        } else if (npc.role === 'artisan') {
          // Cabelo + martelo
          ctx.fillStyle = npc.hairColor;
          ctx.fillRect(nx + 11, ny + 4, 10, 3);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(nx + 5, ny + 15, 4, 3);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(nx + 6, ny + 18, 2, 5);
        } else if (npc.role === 'caravan_escort') {
          // Mochila de viagem e capuz
          ctx.fillStyle = '#78350f';
          ctx.fillRect(nx + 6, ny + 14, 4, 8);
          ctx.fillStyle = npc.hairColor;
          ctx.fillRect(nx + 10, ny + 4, 12, 3);
        } else {
          ctx.fillStyle = npc.hairColor;
          ctx.fillRect(nx + 11, ny + 4, 10, 3);
        }

        // Caixa carregada pelo carregador / escolta
        if (npc.carryingCrate) {
          ctx.fillStyle = '#b45309';
          ctx.fillRect(nx + 19, ny + 15, 7, 7);
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 1;
          ctx.strokeRect(nx + 19, ny + 15, 7, 7);
        }

        // Lanterna acesa à noite (guardas e escoltas)
        if (npc.hasLantern) {
          ctx.fillStyle = '#facc15';
          ctx.fillRect(nx + 5, ny + 16, 3, 4);
          ctx.fillStyle = 'rgba(250, 204, 21, 0.32)';
          ctx.beginPath();
          ctx.arc(nx + 6.5, ny + 18, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Micro tag discreta apenas quando bem próximo ao jogador (sem poluir a tela)
      const dist = Math.hypot(player.tileX - rx, player.tileY - ry);
      if (dist <= 3.2 && !npc.activeSpeech) {
        const tag = `${roleLabelShort[npc.role] || 'Cidadão'} (${npc.name})`;
        ctx.font = '9px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        const tw = ctx.measureText(tag).width + 8;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fillRect(Math.floor(nx + 16 - tw / 2), ny - 12, Math.ceil(tw), 11);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(tag, nx + 16, ny - 4);
      }

      // Fala ambiente sutil e esparsa
      if (npc.activeSpeech && npc.activeSpeech.text) {
        const speechText = npc.activeSpeech.text;
        ctx.font = '10px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        const textWidth = Math.min(200, ctx.measureText(speechText).width);
        const boxW = textWidth + 12;
        const boxH = 16;
        const boxX = Math.floor(nx + 16 - boxW / 2);
        const boxY = Math.floor(ny - 24);

        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
        ctx.lineWidth = 1;
        ctx.strokeRect(boxX, boxY, boxW, boxH);
        ctx.fillStyle = npc.activeSpeech.color || '#e2e8f0';
        ctx.fillText(speechText, nx + 16, boxY + 11, 194);
      }

      ctx.restore();
    }
  }

  // Renderiza propriedades imobiliárias compráveis, placas e camas (Patch 1.3 - Etapa C)
  private renderHousingProperties(
    ctx: CanvasRenderingContext2D,
    housingManager: HousingManager,
    originX: number,
    originY: number,
    gameTime: number,
    playerZ: number,
    player: Player,
    world?: WorldManager
  ) {
    const s = this.tileSize;

    for (const prop of housingManager.properties.values()) {
      const visibleBelow =
        playerZ > 0 &&
        prop.z >= 0 &&
        prop.z < playerZ &&
        (!world || world.getTileElevation(prop.signTileX, prop.signTileY) === prop.z);
      if (prop.z !== playerZ && !visibleBelow) continue;
      if (visibleBelow) {
        ctx.save();
        ctx.globalAlpha = Math.max(0.5, 1 - (playerZ - prop.z) * 0.1);
      }

      const minSx = Math.floor(originX + prop.bounds.minX * s);
      const minSy = Math.floor(originY + prop.bounds.minY * s);
      const areaW = (prop.bounds.maxX - prop.bounds.minX + 1) * s;
      const areaH = (prop.bounds.maxY - prop.bounds.minY + 1) * s;

      // Demarcação sutil do terreno residencial
      if (prop.isOwned) {
        ctx.fillStyle = 'rgba(234, 179, 8, 0.08)';
        ctx.fillRect(minSx, minSy, areaW, areaH);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(minSx, minSy, areaW, areaH);
        ctx.setLineDash([]);
      } else {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(minSx, minSy, areaW, areaH);
        ctx.setLineDash([]);
      }

      // 1. Placa Imobiliária na entrada da casa
      const signX = Math.floor(originX + prop.signTileX * s);
      const signY = Math.floor(originY + prop.signTileY * s);

      // Sombra
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(signX + 16, signY + 28, 8, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Poste e tábua da placa
      ctx.fillStyle = '#78350f';
      ctx.fillRect(signX + 14, signY + 16, 4, 12);
      ctx.fillStyle = prop.isOwned ? '#065f46' : '#92400e';
      ctx.fillRect(signX + 5, signY + 7, 22, 11);
      ctx.strokeStyle = prop.isOwned ? '#34d399' : '#fbbf24';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(signX + 5, signY + 7, 22, 11);

      // Etiqueta da placa
      ctx.font = 'bold 8px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = prop.isOwned ? '#6ee7b7' : '#fde047';
      ctx.fillText(prop.isOwned ? '🔑 CASA' : `🏠 ${prop.priceGold}G`, signX + 16, signY + 15);

      const distSign = Math.hypot(player.tileX - prop.signTileX, player.tileY - prop.signTileY);
      if (distSign <= 2.2) {
        const bounce = Math.sin(gameTime * 6) * 2;
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 9px monospace';
        ctx.fillText(prop.isOwned ? '[E] Gerenciar' : `[E] Comprar (${prop.priceGold} Ouro)`, signX + 16, signY - 4 + bounce);
      }

      // 2. Cama de Descanso dentro da casa
      const bedX = Math.floor(originX + prop.bedTileX * s);
      const bedY = Math.floor(originY + prop.bedTileY * s);

      // Estrutura de madeira da cama
      ctx.fillStyle = '#78350f';
      ctx.fillRect(bedX + 4, bedY + 5, 24, 22);
      // Colchão e cobertor
      ctx.fillStyle = prop.isOwned ? '#0284c7' : '#64748b';
      ctx.fillRect(bedX + 6, bedY + 11, 20, 14);
      // Travesseiro
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(bedX + 7, bedY + 7, 18, 5);
      // Cabeceira
      ctx.fillStyle = '#451a03';
      ctx.fillRect(bedX + 4, bedY + 4, 24, 3);

      const distBed = Math.hypot(player.tileX - prop.bedTileX, player.tileY - prop.bedTileY);
      if (distBed <= 2.2) {
        const bounce = Math.sin(gameTime * 6) * 2;
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 9px monospace';
        const canSleepBed = prop.isOwned || prop.id === 'prop_borda_inn';
        ctx.fillText(canSleepBed ? '💤 [E] Dormir & Salvar' : '🔒 Cama Privada', bedX + 16, bedY - 4 + bounce);
      }
      if (visibleBelow) {
        ctx.restore();
      }
    }
  }

  private renderDiegeticWorldProps(
    ctx: CanvasRenderingContext2D,
    world: WorldManager,
    housingManager: HousingManager | undefined,
    originX: number,
    originY: number,
    gameTime: number,
    playerZ: number,
    player: Player
  ) {
    if (playerZ !== 0) return;
    const s = this.tileSize;
    const bounce = Math.sin(gameTime * 5.5) * 2;

    // 1. Camas Públicas de Save (Estalagens & Acampamentos da Borda)
    const beds = getActivePublicBeds(world, player.tileX, player.tileY, playerZ);
    for (const bed of beds) {
      if (bed.id === 'bed_borda_inn' && housingManager?.properties.has('prop_borda_inn')) continue;
      if (Math.hypot(bed.tileX - player.renderX, bed.tileY - player.renderY) > 26) continue;
      const bx = Math.floor(originX + bed.tileX * s);
      const by = Math.floor(originY + bed.tileY * s);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(bx + 4, by + 5, 24, 22);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(bx + 6, by + 11, 20, 14);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(bx + 7, by + 7, 18, 5);
      ctx.fillStyle = '#451a03';
      ctx.fillRect(bx + 4, by + 4, 24, 3);
      if (Math.hypot(player.tileX - bed.tileX, player.tileY - bed.tileY) <= 2.3) {
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('💤 [E] Dormir & Salvar', bx + 16, by - 4 + bounce);
      }
    }

    // 2. Murais de Madeira (Quest Board D.3)
    const boards = getActiveQuestBoards(world, player.tileX, player.tileY, playerZ);
    for (const board of boards) {
      if (Math.hypot(board.tileX - player.renderX, board.tileY - player.renderY) > 28) continue;
      const qx = Math.floor(originX + board.tileX * s);
      const qy = Math.floor(originY + board.tileY * s);
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(qx + 16, qy + 28, 12, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#451a03';
      ctx.fillRect(qx + 4, qy + 6, 4, 22);
      ctx.fillRect(qx + 24, qy + 6, 4, 22);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(qx + 3, qy + 6, 26, 15);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(qx + 6, qy + 9, 6, 8);
      ctx.fillRect(qx + 14, qy + 8, 7, 9);
      ctx.fillRect(qx + 22, qy + 10, 5, 6);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(qx + 8, qy + 9, 2, 2);
      ctx.font = 'bold 9px Tahoma, sans-serif';
      ctx.textAlign = 'center';
      const dist = Math.hypot(player.tileX - board.tileX, player.tileY - board.tileY);
      ctx.fillStyle = dist <= 2.6 ? '#fde047' : '#fed7aa';
      ctx.fillText(dist <= 2.6 ? '🪵 [E] Mural de Missões' : '🪵 Mural', qx + 16, qy - 3 + (dist <= 2.6 ? bounce : 0));
    }

    // 3. Bancada Física da Loja de Upgrades (D.2)
    const stands = getActiveUpgradeShops(world, player.tileX, player.tileY, playerZ);
    for (const stand of stands) {
      if (Math.hypot(stand.tileX - player.renderX, stand.tileY - player.renderY) > 28) continue;
      const sx = Math.floor(originX + stand.tileX * s);
      const sy = Math.floor(originY + stand.tileY * s);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(sx + 3, sy + 14, 26, 14);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(sx + 6, sy + 5, 7, 13);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(sx + 8, sy + 3, 3, 2);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(sx + 17, sy + 10, 9, 6);
      ctx.font = 'bold 9px Tahoma, sans-serif';
      ctx.textAlign = 'center';
      const dist = Math.hypot(player.tileX - stand.tileX, player.tileY - stand.tileY);
      ctx.fillStyle = dist <= 2.6 ? '#38bdf8' : '#7dd3fc';
      ctx.fillText(dist <= 2.6 ? '🫧 [E] Loja de Upgrades' : '🫧 Upgrades Poço', sx + 16, sy - 4 + (dist <= 2.6 ? bounce : 0));
    }

    // 4. Emissários de Facções ao lado do Mural (D.4)
    const envoys = getActiveFactionEnvoys(world, player.tileX, player.tileY, playerZ);
    for (const envoy of envoys) {
      if (Math.hypot(envoy.tileX - player.renderX, envoy.tileY - player.renderY) > 26) continue;
      const ex = Math.floor(originX + envoy.tileX * s);
      const ey = Math.floor(originY + envoy.tileY * s);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(ex + 16, ey + 28, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = envoy.color;
      ctx.fillRect(ex + 9, ey + 12, 14, 14);
      ctx.fillStyle = envoy.secondaryColor;
      ctx.fillRect(ex + 9, ey + 15, 14, 3);
      ctx.fillStyle = '#fed7aa';
      ctx.fillRect(ex + 11, ey + 4, 10, 8);
      ctx.fillStyle = envoy.secondaryColor;
      ctx.fillRect(ex + 10, ey + 2, 12, 3);
      ctx.font = 'bold 9px Tahoma, sans-serif';
      ctx.textAlign = 'center';
      const dist = Math.hypot(player.tileX - envoy.tileX, player.tileY - envoy.tileY);
      ctx.fillStyle = dist <= 2.4 ? '#fde047' : '#cbd5e1';
      ctx.fillText(dist <= 2.4 ? `📜 [E] ${envoy.name}` : envoy.name, ex + 16, ey - 4 + (dist <= 2.4 ? bounce : 0));
    }
  }

  private renderMercenaries(
    ctx: CanvasRenderingContext2D,
    mercenaryManager: MercenaryManager,
    originX: number,
    originY: number,
    gameTime: number,
    playerZ: number,
    player: Player
  ) {
    const s = this.tileSize;
    const bounce = Math.sin(gameTime * 5.5) * 2;
    for (const merc of mercenaryManager.mercenaries.values()) {
      if ((merc.z ?? 0) !== playerZ) continue;
      if ((merc.wellId ?? null) !== (player.activeWellId ?? null)) continue;
      if ((merc.dungeonFloor ?? 0) !== (player.dungeonFloor ?? 0)) continue;
      if (Math.hypot(merc.renderX - player.renderX, merc.renderY - player.renderY) > 26) continue;

      const mx = Math.floor(originX + merc.renderX * s);
      const my = Math.floor(originY + merc.renderY * s);
      const step = merc.isMoving ? Math.sin(gameTime * 11) * 1.5 : 0;

      ctx.save();
      if (merc.incapacitated) ctx.globalAlpha = 0.45;
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(mx + 16, my + 28, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = merc.def.color;
      ctx.fillRect(mx + 9, my + 12 + step, 14, 14);
      ctx.fillStyle = merc.def.secondaryColor;
      ctx.fillRect(mx + 9, my + 16 + step, 14, 3);
      ctx.fillStyle = '#fed7aa';
      ctx.fillRect(mx + 11, my + 4 + step, 10, 8);
      ctx.fillStyle = merc.def.secondaryColor;
      ctx.fillRect(mx + 10, my + 2 + step, 12, 3);

      if (merc.hired) {
        const hpRatio = Math.max(0, Math.min(1, merc.hp / Math.max(1, merc.def.maxHp)));
        ctx.fillStyle = '#000000';
        ctx.fillRect(mx + 4, my - 5, 24, 4);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(mx + 5, my - 4, Math.round(22 * hpRatio), 2);
      }

      ctx.font = 'bold 9px Tahoma, sans-serif';
      ctx.textAlign = 'center';
      const dist = Math.hypot(player.tileX - merc.renderX, player.tileY - merc.renderY);
      const label = merc.hired
        ? `⚔ ${merc.def.name.split(' ')[0]}`
        : dist <= 2.4
        ? `⚔ [E] Contratar ${merc.def.name.split(' ')[0]}`
        : `⚔ ${merc.def.name.split(' ')[0]}`;
      ctx.fillStyle = merc.hired ? '#7dd3fc' : dist <= 2.4 ? '#fde047' : '#e2e8f0';
      ctx.fillText(label, mx + 16, my - (merc.hired ? 8 : 4) + (!merc.hired && dist <= 2.4 ? bounce : 0));
      ctx.restore();
    }
  }

  // Renderiza elementos físicos de Eventos Mundiais (Veio de Gemas e Acampamento Nômade)
  private renderWorldEventsTerrain(
    ctx: CanvasRenderingContext2D,
    worldEventManager: WorldEventManager,
    originX: number,
    originY: number,
    gameTime: number,
    playerZ: number,
    player: Player,
    world?: WorldManager
  ) {
    const ev = worldEventManager.activeEvent;
    if (!ev || ev.completed) return;
    if ((ev.wellId ?? null) !== (player.activeWellId ?? null) || (ev.dungeonFloor ?? 0) !== (player.dungeonFloor ?? 0)) {
      return;
    }
    const visibleBelow =
      playerZ > 0 &&
      ev.z >= 0 &&
      ev.z < playerZ &&
      (!world || world.getTileElevation(ev.tileX, ev.tileY) === ev.z);
    if (ev.z !== playerZ && !visibleBelow) return;

    const s = this.tileSize;
    const ex = Math.floor(originX + ev.tileX * s);
    const ey = Math.floor(originY + ev.tileY * s);

    if (ev.type === 'rare_vein') {
      // Halo pulsante mágico no chão
      const pulse = 0.25 + Math.sin(gameTime * 5) * 0.12;
      ctx.fillStyle = `rgba(56, 189, 248, ${pulse})`;
      ctx.beginPath();
      ctx.arc(ex + 16, ey + 16, 20, 0, Math.PI * 2);
      ctx.fill();

      // Rocha matriz escura
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(ex + 4, ey + 26);
      ctx.lineTo(ex + 10, ey + 10);
      ctx.lineTo(ex + 22, ey + 8);
      ctx.lineTo(ex + 28, ey + 26);
      ctx.closePath();
      ctx.fill();

      // Cristais de Rubi e Safira cintilantes
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(ex + 10, ey + 12, 5, 8);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ex + 17, ey + 10, 5, 9);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(ex + 13, ey + 18, 6, 4);

      const dist = Math.hypot(player.tileX - ev.tileX, player.tileY - ev.tileY);
      const bounce = Math.sin(gameTime * 6) * 2;
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = dist <= 2.4 ? '#38bdf8' : '#bae6fd';
      ctx.fillText(dist <= 2.4 ? '💎 [E] Minerar Gemas!' : '💎 Veio Nobre', ex + 16, ey - 6 + bounce);
    } else if (ev.type === 'traveling_merchant') {
      // Tenda colorida do Mercador Nômade ao lado esquerdo (tileX - 1)
      const tx = ex - s;
      const ty = ey;
      ctx.fillStyle = '#6b21a8';
      ctx.beginPath();
      ctx.moveTo(tx + 2, ty + 28);
      ctx.lineTo(tx + 16, ty + 4);
      ctx.lineTo(tx + 30, ty + 28);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(tx + 11, ty + 28);
      ctx.lineTo(tx + 16, ty + 14);
      ctx.lineTo(tx + 21, ty + 28);
      ctx.closePath();
      ctx.fill();
    } else if (ev.type === 'meteor_shower') {
      // Cratera fumegante com minério estelar incandescente
      const pulse = 0.28 + Math.sin(gameTime * 6) * 0.14;
      ctx.fillStyle = `rgba(249, 115, 22, ${pulse})`;
      ctx.beginPath();
      ctx.arc(ex + 16, ey + 16, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.ellipse(ex + 16, ey + 18, 14, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ea580c';
      ctx.fillRect(ex + 9, ey + 10, 14, 12);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(ex + 12, ey + 12, 5, 5);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(ex + 17, ey + 15, 4, 4);

      const dist = Math.hypot(player.tileX - ev.tileX, player.tileY - ev.tileY);
      const bounce = Math.sin(gameTime * 6) * 2;
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = dist <= 2.4 ? '#fb923c' : '#fed7aa';
      ctx.fillText(dist <= 2.4 ? '☄ [E] Minerar Meteoro!' : '☄ Meteoro', ex + 16, ey - 6 + bounce);
    } else if (ev.type === 'rift_event' && ev.rift) {
      const dist = Math.hypot(player.tileX - ev.tileX, player.tileY - ev.tileY);
      const bounce = Math.sin(gameTime * 5.5) * 2.5;
      const cx = ex + 16;
      const cy = ey + 14;
      ctx.save();
      if (ev.rift.phase === 'chest_ready') {
        // Halo dourado-violeta do Baú Exclusivo da Fenda
        const pulse = 0.28 + Math.sin(gameTime * 6) * 0.14;
        ctx.fillStyle = `rgba(245, 158, 11, ${pulse})`;
        ctx.beginPath();
        ctx.arc(cx, cy + 2, 22, 0, Math.PI * 2);
        ctx.fill();

        // Baú de obsidiana com faixas douradas
        ctx.fillStyle = '#1e1b4b';
        ctx.fillRect(ex + 5, ey + 10, 22, 16);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(ex + 5, ey + 10, 22, 3);
        ctx.fillRect(ex + 8, ey + 10, 3, 16);
        ctx.fillRect(ex + 21, ey + 10, 3, 16);
        // Fechadura magenta brilhante
        ctx.fillStyle = '#e879f9';
        ctx.fillRect(ex + 14, ey + 15, 4, 5);

        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = dist <= 3.0 ? '#fde047' : '#f5d0fe';
        ctx.fillText(dist <= 3.0 ? '🎁 [E] Abrir Baú da Fenda!' : '🎁 Baú da Fenda', cx, ey - 6 + bounce);
      } else {
        // Portal Físico Dimensional girando
        const isActive = ev.rift.phase === 'in_progress';
        const auraR = 22 + Math.sin(gameTime * (isActive ? 7 : 4)) * 3;
        ctx.fillStyle = isActive ? 'rgba(244, 63, 94, 0.24)' : 'rgba(192, 132, 252, 0.24)';
        ctx.beginPath();
        ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
        ctx.fill();

        // Monólitos laterais de obsidiana
        ctx.fillStyle = '#1e1b4b';
        ctx.fillRect(ex + 2, ey + 2, 5, 26);
        ctx.fillRect(ex + 25, ey + 2, 5, 26);

        // Anel externo neon e vórtice giratório
        ctx.strokeStyle = isActive ? '#fb7185' : '#e879f9';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 11, 14, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = isActive ? 'rgba(136, 19, 55, 0.85)' : 'rgba(88, 28, 135, 0.85)';
        ctx.beginPath();
        ctx.ellipse(cx, cy, 8, 11, 0, 0, Math.PI * 2);
        ctx.fill();

        // Espiral interna rotativa
        ctx.strokeStyle = '#f0abfc';
        ctx.lineWidth = 1.6;
        const rot = gameTime * (isActive ? 5 : 2.5);
        ctx.beginPath();
        ctx.arc(cx, cy, 5, rot, rot + Math.PI * 1.25);
        ctx.stroke();

        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = isActive ? '#fda4af' : dist <= 3.0 ? '#f0abfc' : '#e9d5ff';
        const label = isActive
          ? `🌀 Wave ${ev.rift.currentWave}/${ev.rift.totalWaves} (${ev.rift.waveMobsAlive})`
          : dist <= 3.0
          ? '🌀 [E] Ativar Fenda!'
          : '🌀 Portal da Fenda';
        ctx.fillText(label, cx, ey - 6 + bounce);
      }
      ctx.restore();
    }
  }

  // Renderiza efeitos climáticos dinâmicos (Patch 1.4 - Etapa D)
  private renderWeatherOverlay(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    gameTime: number,
    weather: WeatherSnapshot
  ) {
    if (weather.type === 'blizzard') {
      this.renderBlizzardOverlay(ctx, width, height, gameTime);
      return;
    }

    ctx.save();
    if (weather.type === 'cloudy') {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.fillRect(0, 0, width, height);
    } else if (weather.type === 'rain' || weather.type === 'storm') {
      const isStorm = weather.type === 'storm';
      ctx.fillStyle = isStorm ? 'rgba(15, 23, 42, 0.24)' : 'rgba(30, 58, 138, 0.12)';
      ctx.fillRect(0, 0, width, height);

      // Gotas diagonais
      const dropCount = isStorm ? 95 : 55;
      ctx.strokeStyle = isStorm ? 'rgba(186, 230, 253, 0.52)' : 'rgba(147, 197, 253, 0.42)';
      ctx.lineWidth = isStorm ? 1.4 : 1;
      ctx.beginPath();
      for (let i = 0; i < dropCount; i++) {
        const speed = isStorm ? 540 : 380;
        const x = (i * 173.1 + gameTime * 110) % (width + 60) - 30;
        const y = (i * 97.7 + gameTime * speed) % (height + 40) - 20;
        ctx.moveTo(x, y);
        ctx.lineTo(x - (isStorm ? 6 : 3), y + (isStorm ? 14 : 10));
      }
      ctx.stroke();

      // Clarão de relâmpago
      if (isStorm && weather.lightningFlash > 0.02) {
        ctx.fillStyle = `rgba(224, 242, 254, ${weather.lightningFlash * 0.42})`;
        ctx.fillRect(0, 0, width, height);
      }
    } else if (weather.type === 'fog') {
      ctx.fillStyle = 'rgba(203, 213, 225, 0.22)';
      ctx.fillRect(0, 0, width, height);
      // Faixas sutis de névoa derivando
      for (let i = 0; i < 6; i++) {
        const bandY = ((i * 150 + Math.sin(gameTime * 0.4 + i) * 20) % height);
        const bandX = ((gameTime * (14 + i * 3) + i * 240) % (width + 320)) - 220;
        ctx.fillStyle = 'rgba(241, 245, 249, 0.12)';
        ctx.beginPath();
        ctx.ellipse(bandX, bandY, 180, 34, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (weather.type === 'snow') {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.08)';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = 'rgba(248, 250, 252, 0.7)';
      for (let i = 0; i < 42; i++) {
        const sx = (i * 211.3 + gameTime * (32 + (i % 4) * 8)) % (width + 20);
        const sy = (i * 139.7 + gameTime * (65 + (i % 5) * 12)) % (height + 20);
        ctx.beginPath();
        ctx.arc(sx - 10, sy - 10, 1.4 + (i % 2) * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Renderiza partículas de neve e névoa gélida durante Nevasca Mística
  private renderBlizzardOverlay(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    gameTime: number
  ) {
    ctx.save();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.14)';
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = 'rgba(240, 249, 255, 0.75)';
    for (let i = 0; i < 65; i++) {
      const seedX = (i * 197.3 + gameTime * (90 + (i % 5) * 20)) % (width + 40);
      const seedY = (i * 131.7 + gameTime * (140 + (i % 7) * 25)) % (height + 40);
      const r = 1.5 + (i % 3) * 0.8;
      ctx.beginPath();
      ctx.arc(seedX - 20, seedY - 20, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderSparks(
    ctx: CanvasRenderingContext2D,
    sparks: CombatSpark[],
    originX: number,
    originY: number,
    nowSec: number
  ) {
    if (!sparks || sparks.length === 0) return;
    const s = this.tileSize;
    ctx.save();
    for (const sp of sparks) {
      const age = Math.max(0, nowSec - sp.createdAt);
      const t = Math.min(1, age / Math.max(0.05, sp.lifeTimeSec));
      const sx = originX + sp.x * s;
      const sy = originY + sp.y * s;
      const alpha = Math.max(0, 1 - t);
      const radius = Math.max(1, sp.size * (1 - t * 0.55));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderMobs(
    ctx: CanvasRenderingContext2D,
    mobManager: MobManager,
    targetUid: string | null,
    originX: number,
    originY: number,
    gameTime: number,
    worldTimeSec: number,
    playerZ: number = 0,
    world?: WorldManager,
    playerFloor: number = 0
  ) {
    const s = this.tileSize;

    const activeWellId = world?.activeWellId ?? null;
    const activeDungeonFloor = world?.activeDungeonFloor ?? 0;

    for (const [uid, mob] of mobManager.mobs.entries()) {
      const mobFloor = mob.buildingFloor ?? 0;
      if (mobFloor !== playerFloor) continue;
      if ((mob.wellId ?? null) !== activeWellId || (mob.dungeonFloor ?? 0) !== activeDungeonFloor) continue;
      const visibleBelow =
        playerFloor === 0 &&
        playerZ > 0 &&
        mob.z >= 0 &&
        mob.z < playerZ &&
        (!world || world.getTileElevation(mob.tileX, mob.tileY) === mob.z);
      if (mob.z !== playerZ && !visibleBelow) continue;
      if (visibleBelow) {
        ctx.save();
        ctx.globalAlpha = Math.max(0.48, 1 - (playerZ - mob.z) * 0.1);
      }

      const mx = Math.floor(originX + mob.renderX * s);
      const my = Math.floor(originY + mob.renderY * s);

      // 1. Círculo Telegrafado de Ataque Elemental AoE de Chefe
      if (mob.telegraphStartWorldSec !== undefined && mob.telegraphDurationSec !== undefined) {
        const elapsed = Math.max(0, worldTimeSec - mob.telegraphStartWorldSec);
        const duration = Math.max(0.2, mob.telegraphDurationSec);
        if (elapsed <= duration + 0.1) {
          const progress = Math.min(1, Math.max(0, elapsed / duration));
          const tx = Math.floor(originX + ((mob.telegraphX ?? mob.tileX) + 0.5) * s);
          const ty = Math.floor(originY + ((mob.telegraphY ?? mob.tileY) + 0.5) * s);
          const radiusPx = (mob.telegraphRadius ?? mob.def.aoeRadius ?? 2.5) * s;
          const color = mob.telegraphColor || '#ef4444';

          ctx.save();
          ctx.fillStyle = color;
          ctx.globalAlpha = 0.16 + progress * 0.24;
          ctx.beginPath();
          ctx.arc(tx, ty, radiusPx, 0, Math.PI * 2);
          ctx.fill();

          // Onda interna de preenchimento mostrando iminência do impacto
          ctx.globalAlpha = 0.35;
          ctx.beginPath();
          ctx.arc(tx, ty, radiusPx * progress, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = 0.9;
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.arc(tx, ty, radiusPx, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }

      // 2. Aura pulsante de Chefe Regional / World Boss
      if (mob.def.isBoss) {
        const pulse = 0.35 + Math.sin(gameTime * 5) * 0.15;
        const auraRadius = mob.def.isWorldBoss ? 26 : 20;
        ctx.save();
        ctx.strokeStyle = mob.def.isWorldBoss ? `rgba(220, 38, 38, ${pulse + 0.25})` : `rgba(245, 158, 11, ${pulse + 0.2})`;
        ctx.lineWidth = mob.def.isWorldBoss ? 3 : 2;
        ctx.beginPath();
        ctx.arc(mx + 16, my + 16, auraRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.beginPath();
      ctx.ellipse(mx + 16, my + 28, mob.def.isBoss ? 12 : 8, mob.def.isBoss ? 6 : 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Colchetes vermelhos [ ]
      if (uid === targetUid) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(mx + 4, my + 2);
        ctx.lineTo(mx - 2, my + 2);
        ctx.lineTo(mx - 2, my + 30);
        ctx.lineTo(mx + 4, my + 30);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(mx + 28, my + 2);
        ctx.lineTo(mx + 34, my + 2);
        ctx.lineTo(mx + 34, my + 30);
        ctx.lineTo(mx + 28, my + 30);
        ctx.stroke();
      }

      const isHitFlash = (mob.hitFlashUntilSec ?? 0) > worldTimeSec;
      const recoilY = isHitFlash ? -2 : 0;
      if (mob.def.isBoss || mob.isOffspring) {
        const scale = (mob.def.isBoss ? (mob.def.isWorldBoss ? 1.55 : 1.35) : 0.78) * (isHitFlash ? 1.07 : 1);
        ctx.save();
        ctx.translate(mx + 16, my + 16 + recoilY);
        ctx.scale(scale, scale);
        ctx.translate(-(mx + 16), -(my + 16));
        this.drawMobSprite(ctx, mob, mx, my, gameTime);
        ctx.restore();
      } else {
        this.drawMobSprite(ctx, mob, mx, my + recoilY, gameTime);
      }
      if (isHitFlash) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
        ctx.beginPath();
        ctx.arc(mx + 16, my + 16 + recoilY, mob.def.isBoss ? 19 : 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 2.5 Aura de Doença Contagiosa ou Defesa Maternal (Patch 1.6 Etapa C)
      if (mob.isDiseased) {
        ctx.save();
        ctx.strokeStyle = 'rgba(163, 230, 53, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(mx + 16, my + 16, 15, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 2.6 Efeitos visuais de Congelamento e Queimadura (Patch 5.3 Etapa 2)
      if ((mob.frozenUntilSec ?? 0) > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(103, 232, 249, 0.28)';
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 1.6;
        ctx.fillRect(mx + 3, my + 2, 26, 28);
        ctx.strokeRect(mx + 3, my + 2, 26, 28);
        ctx.restore();
      }
      if ((mob.burnUntilSec ?? 0) > 0) {
        ctx.save();
        ctx.fillStyle = '#fb923c';
        for (let f = 0; f < 3; f++) {
          const ang = gameTime * 5 + f * 2.1;
          const fx = mx + 16 + Math.cos(ang) * 10;
          const fy = my + 12 + Math.sin(ang * 1.4) * 8;
          ctx.beginPath();
          ctx.arc(fx, fy, 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Barra de vida
      const barY = mob.def.isBoss ? my - 10 : my - 3;
      if (mob.def.id !== 'training_dummy') {
        const hpPercent = Math.max(0, Math.min(1, mob.currentHp / mob.def.maxHp));
        const barWidth = mob.def.isBoss ? 38 : 24;
        const barX = mx + 16 - Math.floor(barWidth / 2);

        ctx.fillStyle = '#000000';
        ctx.fillRect(barX - 1, barY - 1, barWidth + 2, mob.def.isBoss ? 6 : 5);

        let hpColor = '#22c55e';
        if (mob.def.isWorldBoss) hpColor = '#dc2626';
        else if (hpPercent < 0.25) hpColor = '#dc2626';
        else if (hpPercent < 0.5) hpColor = '#eab308';

        ctx.fillStyle = hpColor;
        ctx.fillRect(barX, barY, Math.round(barWidth * hpPercent), mob.def.isBoss ? 4 : 3);
      }

      // Patch 5.3 Etapa 2: Ícone de Aura Elemental + indicadores de Congelado/Veneno/Defesa acima da barra de HP
      const activeAura = mob.elementalAura;
      const isFrozenVisual = (mob.frozenUntilSec ?? 0) > 0;
      const hasDefDebuff = (mob.defenseDebuffUntilSec ?? 0) > 0;
      const poisonCount = mob.poisonStacks ?? 0;
      if (activeAura || isFrozenVisual || hasDefDebuff || poisonCount > 0) {
        const meta = activeAura ? ELEMENT_META[activeAura.element] : null;
        const badgeY = barY - 19;
        const badgeX = mx + 16;
        ctx.save();
        if (meta || isFrozenVisual) {
          ctx.fillStyle = isFrozenVisual ? 'rgba(22, 78, 99, 0.92)' : meta!.badgeBg;
          ctx.strokeStyle = isFrozenVisual ? '#67e8f9' : meta!.borderColor;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(badgeX, badgeY, 8.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.font = '10px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#ffffff';
          ctx.fillText(isFrozenVisual ? '🧊' : meta!.icon, badgeX, badgeY + 0.5);
        }
        if (poisonCount > 0) {
          ctx.font = 'bold 8px Tahoma, sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#bef264';
          ctx.fillText(`☠️x${poisonCount}`, badgeX + 10, badgeY);
        }
        if (hasDefDebuff) {
          ctx.font = 'bold 8px Tahoma, sans-serif';
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#a5b4fc';
          ctx.fillText('-DEF', badgeX - 10, badgeY);
        }
        ctx.restore();
      }

      ctx.font = mob.def.isBoss ? 'bold 10px Tahoma, sans-serif' : 'bold 9px Tahoma, sans-serif';
      ctx.textAlign = 'center';
      const labelY = mob.def.isBoss ? my - 14 : my - 6;
      const diseaseCue = mob.isDiseased ? '☣️ ' : '';
      const packCue =
        mob.def.isBoss
          ? ''
          : mob.behaviorState === 'defending'
          ? '🛡️ '
          : mob.behaviorState === 'migrating'
          ? '🧭 '
          : mob.behaviorState === 'fleeing'
          ? '💨 '
          : mob.packRole === 'alpha'
          ? '🐺 '
          : '';
      const prefix = mob.def.isWorldBoss
        ? `🐉 [F${mob.bossPhase || 1}] `
        : mob.def.isBoss
        ? `👑 [F${mob.bossPhase || 1}] `
        : mob.isLootSlime
        ? '💰 '
        : `${diseaseCue}${packCue}`;
      const displayName = `${prefix}${mob.def.name}`;
      ctx.fillStyle = '#000000';
      ctx.fillText(displayName, mx + 16, labelY - 1);
      ctx.fillStyle = mob.def.isWorldBoss
        ? '#fca5a5'
        : mob.def.isBoss
        ? '#fde047'
        : mob.isLootSlime
        ? '#facc15'
        : mob.isDiseased
        ? '#bef264'
        : mob.behaviorState === 'defending'
        ? '#fb923c'
        : mob.isAggro
        ? '#f87171'
        : mob.behaviorState === 'migrating'
        ? '#fbbf24'
        : '#e2e8f0';
      ctx.fillText(displayName, mx + 16, labelY);
      if (visibleBelow) {
        ctx.restore();
      }
    }
  }

  private drawMobSprite(
    ctx: CanvasRenderingContext2D,
    mob: MobInstance,
    x: number,
    y: number,
    gameTime: number,
    ignoreCustomSprite: boolean = false
  ) {
    const def = mob.def;
    const canonicalMobId = mob.mobId || def.id;
    const canonicalDef = GameRegistry.mobs[canonicalMobId] || def;
    const resolvedSpritePath = canonicalDef.spritePath || def.spritePath;
    const resolvedSpriteId = canonicalDef.customSpriteId || def.customSpriteId || (resolvedSpritePath ? `tibia_path_${canonicalMobId}` : undefined);

    // Se o mob possui sprite real do Tibia (spritePath ou customSpriteId), ignora 100% o fallback procedural
    if (!ignoreCustomSprite && (resolvedSpritePath || resolvedSpriteId)) {
      const spriteId = resolvedSpriteId!;
      if (resolvedSpritePath && !SpriteManager.getInstance().getSprite(spriteId)) {
        SpriteManager.getInstance().registerSprite(
          {
            id: spriteId,
            name: canonicalDef.name,
            category: 'mob',
            type: 'single',
            frameWidth: 32,
            frameHeight: 32,
            frameCount: 1,
            columns: 1,
            rows: 1,
            fps: 6,
            loop: true,
            dataUrl: resolvedSpritePath,
            isPreset: true,
          },
          false
        );
      }
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      SpriteManager.getInstance().drawSprite(
        ctx,
        spriteId,
        x,
        y,
        this.tileSize,
        this.tileSize,
        gameTime,
        mob.isMoving
      );
      ctx.restore();
      return;
    }

    const bounce = mob.isMoving ? Math.sin(mob.walkCycleTimer * 4) * 2 : 0;

    switch (def.id) {
      case 'training_dummy': {
        ctx.fillStyle = '#5c3a1e';
        ctx.fillRect(x + 14, y + 18, 4, 12);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(x + 10, y + 6, 12, 14);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(x + 14, y + 10, 4, 4);
        break;
      }

      case 'green_slime': {
        const squish = Math.sin(gameTime * 5) * 1.5;
        ctx.fillStyle = '#16a34a';
        ctx.beginPath();
        ctx.ellipse(x + 16, y + 20 + bounce, 10 + squish, 8 - squish, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.ellipse(x + 14, y + 18 + bounce, 4, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000000';
        ctx.fillRect(x + 12, y + 17 + bounce, 2, 2);
        ctx.fillRect(x + 18, y + 17 + bounce, 2, 2);
        break;
      }

      case 'loot_slime': {
        const squish = Math.sin(gameTime * 6) * 1.8;
        const pulse = 0.55 + 0.35 * Math.sin(gameTime * 5);
        ctx.save();
        const auraGrad = ctx.createRadialGradient(x + 16, y + 19 + bounce, 3, x + 16, y + 19 + bounce, 18);
        auraGrad.addColorStop(0, `rgba(250, 204, 21, ${pulse.toFixed(2)})`);
        auraGrad.addColorStop(0.55, `rgba(192, 132, 252, ${(pulse * 0.65).toFixed(2)})`);
        auraGrad.addColorStop(1, 'rgba(147, 51, 234, 0)');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(x + 16, y + 19 + bounce, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#9333ea';
        ctx.beginPath();
        ctx.ellipse(x + 16, y + 20 + bounce, 11 + squish, 8.5 - squish, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#d8b4fe';
        ctx.beginPath();
        ctx.ellipse(x + 13, y + 17 + bounce, 4.5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        // Tesouro dourado brilhante dentro do Loot Slime
        ctx.fillStyle = '#fde047';
        ctx.fillRect(x + 13, y + 19 + bounce, 6, 5);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(x + 11, y + 16 + bounce, 2, 2);
        ctx.fillRect(x + 19, y + 16 + bounce, 2, 2);
        break;
      }

      case 'wild_rabbit': {
        ctx.fillStyle = '#d6d3d1';
        ctx.beginPath();
        ctx.ellipse(x + 16, y + 21 + bounce, 7, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e7e5e4';
        ctx.fillRect(x + 13, y + 10 + bounce, 2, 7);
        ctx.fillRect(x + 17, y + 10 + bounce, 2, 7);
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(x + 15, y + 19 + bounce, 2, 2);
        break;
      }

      case 'wild_wolf': {
        ctx.fillStyle = '#3f3f46';
        ctx.fillRect(x + 8, y + 14 + bounce, 16, 10);
        ctx.fillStyle = '#52525b';
        ctx.fillRect(x + 18, y + 10 + bounce, 9, 8);
        ctx.fillRect(x + 25, y + 13 + bounce, 4, 4);
        ctx.fillStyle = '#27272a';
        ctx.fillRect(x + 20, y + 6 + bounce, 3, 5);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(x + 23, y + 12 + bounce, 2, 2);
        ctx.fillStyle = '#27272a';
        ctx.fillRect(x + 9, y + 24, 3, 5);
        ctx.fillRect(x + 19, y + 24, 3, 5);
        break;
      }

      case 'cave_skeleton': {
        ctx.fillStyle = '#e5e7eb';
        ctx.fillRect(x + 12, y + 7 + bounce, 8, 7);
        ctx.fillStyle = '#111827';
        ctx.fillRect(x + 13, y + 10 + bounce, 2, 2);
        ctx.fillRect(x + 17, y + 10 + bounce, 2, 2);
        ctx.fillStyle = '#9ca3af';
        ctx.fillRect(x + 14, y + 14 + bounce, 4, 9);
        ctx.fillRect(x + 11, y + 16 + bounce, 10, 2);
        ctx.fillRect(x + 11, y + 19 + bounce, 10, 2);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(x + 22, y + 10 + bounce, 2, 14);
        break;
      }

      case 'brown_bear': {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(x + 6, y + 12 + bounce, 20, 14);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(x + 18, y + 8 + bounce, 10, 10);
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(x + 24, y + 10 + bounce, 2, 2);
        break;
      }

      case 'giant_spider': {
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.ellipse(x + 16, y + 18 + bounce, 8, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(x + 14, y + 16 + bounce, 2, 2);
        ctx.fillRect(x + 18, y + 16 + bounce, 2, 2);
        ctx.strokeStyle = '#27272a';
        ctx.lineWidth = 1.5;
        // Pernas de aranha
        ctx.beginPath();
        ctx.moveTo(x + 10, y + 16);
        ctx.lineTo(x + 4, y + 10);
        ctx.moveTo(x + 22, y + 16);
        ctx.lineTo(x + 28, y + 10);
        ctx.stroke();
        break;
      }

      case 'goblin_scout': {
        ctx.fillStyle = '#65a30d';
        ctx.fillRect(x + 11, y + 10 + bounce, 10, 10);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(x + 13, y + 12 + bounce, 2, 2);
        ctx.fillRect(x + 17, y + 12 + bounce, 2, 2);
        ctx.fillStyle = '#854d0e';
        ctx.fillRect(x + 10, y + 20, 12, 6);
        break;
      }

      default: {
        const primary = def.spriteColor || '#a855f7';
        const secondary = def.secondaryColor || '#64748b';
        const eye = def.eyeColor || '#facc15';

        if (def.archetype === 'quadruped' || def.archetype === 'beast') {
          // Corpo de quadrúpede / fera
          ctx.fillStyle = primary;
          ctx.fillRect(x + 6, y + 12 + bounce, 20, 12);
          ctx.fillStyle = secondary;
          ctx.fillRect(x + 18, y + 8 + bounce, 9, 9);
          // Focinho e orelhas
          ctx.fillRect(x + 25, y + 11 + bounce, 4, 4);
          ctx.fillRect(x + 19, y + 5 + bounce, 3, 4);
          // Galhada ou chifres por espécie
          if (def.id === 'forest_deer' || def.id === 'mountain_elk' || def.id === 'tundra_reindeer') {
            ctx.fillStyle = '#fde68a';
            ctx.fillRect(x + 20, y + 2 + bounce, 2, 4);
            ctx.fillRect(x + 18, y + 2 + bounce, 5, 1.5);
            ctx.fillRect(x + 24, y + 1 + bounce, 2, 4);
          } else if (def.id === 'mountain_goat' || def.id === 'prairie_bison') {
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(x + 18, y + 4 + bounce, 4, 2);
            ctx.fillRect(x + 23, y + 4 + bounce, 3, 2);
          }
          // Olho brilhante
          ctx.fillStyle = eye;
          ctx.fillRect(x + 23, y + 10 + bounce, 2, 2);
          // 4 patas
          ctx.fillStyle = secondary;
          ctx.fillRect(x + 8, y + 24, 3, 5);
          ctx.fillRect(x + 13, y + 24, 3, 5);
          ctx.fillRect(x + 18, y + 24, 3, 5);
          ctx.fillRect(x + 23, y + 24, 3, 5);
        } else if (def.archetype === 'avian') {
          const flap = Math.sin(gameTime * 8 + (mob.tileX || 0)) * 2.5;
          ctx.fillStyle = primary;
          ctx.beginPath();
          ctx.ellipse(x + 16, y + 18 + bounce, 7, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          // Asas batendo
          ctx.fillStyle = secondary;
          ctx.fillRect(x + 4, y + 14 + flap, 9, 4);
          ctx.fillRect(x + 19, y + 14 - flap, 9, 4);
          // Bico e olhos
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(x + 21, y + 16 + bounce, 4, 2);
          ctx.fillStyle = eye;
          ctx.fillRect(x + 18, y + 15 + bounce, 2, 2);
        } else if (def.archetype === 'reptile') {
          // Corpo alongado escamado + cauda
          ctx.fillStyle = primary;
          ctx.fillRect(x + 7, y + 15 + bounce, 18, 7);
          ctx.fillRect(x + 3, y + 17 + bounce, 5, 3);
          ctx.fillStyle = secondary;
          ctx.fillRect(x + 10, y + 14 + bounce, 12, 3);
          ctx.fillStyle = eye;
          ctx.fillRect(x + 22, y + 16 + bounce, 2, 2);
          ctx.fillStyle = secondary;
          ctx.fillRect(x + 9, y + 22, 3, 4);
          ctx.fillRect(x + 19, y + 22, 3, 4);
        } else if (def.archetype === 'arachnid') {
          // Tórax e abdômen segmentado + 6 patas
          ctx.fillStyle = primary;
          ctx.beginPath();
          ctx.ellipse(x + 15, y + 18 + bounce, 7, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = secondary;
          ctx.fillRect(x + 18, y + 15 + bounce, 5, 5);
          ctx.fillStyle = eye;
          ctx.fillRect(x + 20, y + 16 + bounce, 2, 2);
          ctx.strokeStyle = secondary;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x + 10, y + 16); ctx.lineTo(x + 4, y + 12);
          ctx.moveTo(x + 10, y + 19); ctx.lineTo(x + 4, y + 23);
          ctx.moveTo(x + 20, y + 16); ctx.lineTo(x + 27, y + 12);
          ctx.moveTo(x + 20, y + 19); ctx.lineTo(x + 27, y + 23);
          ctx.stroke();
        } else if (def.archetype === 'humanoid') {
          // Tronco humanoide
          ctx.fillStyle = primary;
          ctx.fillRect(x + 11, y + 12 + bounce, 10, 11);
          // Cabeça
          ctx.fillStyle = secondary;
          ctx.fillRect(x + 12, y + 5 + bounce, 8, 7);
          // Olhos
          ctx.fillStyle = eye;
          ctx.fillRect(x + 13, y + 7 + bounce, 2, 2);
          ctx.fillRect(x + 17, y + 7 + bounce, 2, 2);
          // Pernas
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(x + 12, y + 23, 3, 6);
          ctx.fillRect(x + 17, y + 23, 3, 6);
          // Arma
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(x + 22, y + 10 + bounce, 2, 13);
        } else if (def.archetype === 'slime') {
          const squish = Math.sin(gameTime * 4) * 2;
          ctx.fillStyle = primary;
          ctx.beginPath();
          ctx.ellipse(x + 16, y + 20 + bounce, 10 + squish, 8 - squish, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = secondary;
          ctx.beginPath();
          ctx.ellipse(x + 14, y + 18 + bounce, 4, 3, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = eye;
          ctx.fillRect(x + 12, y + 17 + bounce, 2, 2);
          ctx.fillRect(x + 18, y + 17 + bounce, 2, 2);
        } else if (def.archetype === 'critter') {
          ctx.fillStyle = primary;
          ctx.beginPath();
          ctx.ellipse(x + 16, y + 20 + bounce, 8, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = secondary;
          ctx.fillRect(x + 13, y + 11 + bounce, 2, 6);
          ctx.fillRect(x + 17, y + 11 + bounce, 2, 6);
          ctx.fillStyle = eye;
          ctx.fillRect(x + 14, y + 18 + bounce, 2, 2);
          ctx.fillRect(x + 18, y + 18 + bounce, 2, 2);
        } else if (def.archetype === 'demon') {
          ctx.fillStyle = primary;
          ctx.fillRect(x + 8, y + 10 + bounce, 16, 14);
          // Chifres
          ctx.fillStyle = secondary;
          ctx.fillRect(x + 7, y + 5 + bounce, 3, 6);
          ctx.fillRect(x + 22, y + 5 + bounce, 3, 6);
          // Olhos incandescentes
          ctx.fillStyle = eye;
          ctx.fillRect(x + 11, y + 13 + bounce, 3, 3);
          ctx.fillRect(x + 18, y + 13 + bounce, 3, 3);
          // Garras
          ctx.fillStyle = secondary;
          ctx.fillRect(x + 9, y + 24, 4, 5);
          ctx.fillRect(x + 19, y + 24, 4, 5);
        } else {
          // Sprite padrão estilizado
          ctx.fillStyle = primary;
          ctx.fillRect(x + 8, y + 8 + bounce, 16, 16);
          ctx.fillStyle = secondary;
          ctx.fillRect(x + 10, y + 10 + bounce, 12, 12);
          ctx.fillStyle = eye;
          ctx.fillRect(x + 12, y + 12 + bounce, 2, 2);
          ctx.fillRect(x + 18, y + 12 + bounce, 2, 2);
        }
      }
    }
  }

  private renderFloatingTexts(
    ctx: CanvasRenderingContext2D,
    texts: FloatingText[],
    originX: number,
    originY: number,
    nowSec: number
  ) {
    const s = this.tileSize;
    ctx.textAlign = 'center';

    for (const t of texts) {
      const age = Math.max(0, nowSec - t.createdAt);
      const progress = Math.min(1, age / Math.max(0.1, t.lifeTimeSec));
      const lift = progress * 26;
      const alpha = Math.max(0, 1 - progress * progress);

      const isEmphasized =
        t.text.includes('CRIT') ||
        t.text.includes('★') ||
        t.text.includes('!') ||
        t.text.startsWith('⚡') ||
        t.text.startsWith('🔥') ||
        t.text.startsWith('❄️') ||
        t.text.startsWith('🧊') ||
        t.text.startsWith('🪨');
      const pop = progress < 0.16 ? 1 + (1 - progress / 0.16) * (isEmphasized ? 0.38 : 0.2) : 1;

      const sx = Math.floor(originX + t.worldX * s);
      const sy = Math.floor(originY + t.worldY * s - lift);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(sx, sy);
      ctx.scale(pop, pop);
      ctx.font = isEmphasized ? '900 14px "Segoe UI", sans-serif' : 'bold 12px "Segoe UI", sans-serif';
      ctx.lineWidth = isEmphasized ? 3 : 2;
      ctx.strokeStyle = '#000000';
      ctx.strokeText(t.text, 0, 0);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, 0, 0);
      ctx.restore();
    }
  }

  private drawTile(
    ctx: CanvasRenderingContext2D,
    tile: TileType,
    x: number,
    y: number,
    tx: number,
    ty: number,
    gameTime: number,
    ecosystem?: EcosystemManager,
    isNight?: boolean,
    ignoreCustomSprite: boolean = false
  ) {
    const s = this.tileSize;
    const customTileSprite = !ignoreCustomSprite ? GameRegistry.tileSprites[tile] : undefined;
    if (customTileSprite) {
      const drawn = SpriteManager.getInstance().drawSprite(ctx, customTileSprite, x, y, s, s, gameTime, false);
      if (drawn) return;
    }

    switch (tile) {
      case TileType.GRASS: {
        ctx.fillStyle = '#3f7c32';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#4c933c';
        ctx.fillRect(x + 4, y + 6, 2, 4);
        ctx.fillRect(x + 20, y + 18, 3, 3);
        ctx.fillStyle = '#326627';
        ctx.fillRect(x + 12, y + 24, 2, 3);
        break;
      }

      case TileType.TALL_GRASS: {
        const sway = this.swayLut[(this.animTick + (tx >> 1) + ty) & 3];
        ctx.fillStyle = '#356e29';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#428834';
        ctx.fillRect(x + 6 + sway, y + 4, 3, 10);
        ctx.fillRect(x + 18 + sway, y + 8, 3, 12);
        ctx.fillRect(x + 24 - sway, y + 16, 2, 8);
        ctx.fillStyle = '#26511d';
        ctx.fillRect(x + 9, y + 14, 2, 2);
        break;
      }

      case TileType.GRASS_LUSH: {
        ctx.fillStyle = '#4aa33c';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#5ec24e';
        ctx.fillRect(x + 5, y + 7, 3, 4);
        ctx.fillRect(x + 19, y + 14, 3, 4);
        ctx.fillStyle = '#3b8830';
        ctx.fillRect(x + 11, y + 22, 4, 2);
        break;
      }

      case TileType.GRASS_CLOVER: {
        ctx.fillStyle = '#358c3c';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(x + 7, y + 9, 3, 3);
        ctx.fillRect(x + 21, y + 20, 3, 3);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(x + 8, y + 10, 1, 1);
        ctx.fillRect(x + 22, y + 21, 1, 1);
        break;
      }

      case TileType.GRASS_WILD: {
        ctx.fillStyle = '#688c34';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#84a842';
        ctx.fillRect(x + 4, y + 12, 3, 5);
        ctx.fillRect(x + 18, y + 6, 3, 5);
        ctx.fillStyle = '#a3a83b';
        ctx.fillRect(x + 24, y + 20, 2, 4);
        break;
      }

      case TileType.GRASS_MOSSY: {
        ctx.fillStyle = '#2e6e3e';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#1f522d';
        ctx.fillRect(x + 4, y + 5, 7, 5);
        ctx.fillRect(x + 17, y + 18, 8, 6);
        ctx.fillStyle = '#4d7c0f';
        ctx.fillRect(x + 14, y + 8, 4, 3);
        break;
      }

      case TileType.GRASS_SHRUB: {
        ctx.fillStyle = '#2f6b28';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#1f541d';
        ctx.beginPath();
        ctx.arc(x + 11, y + 18, 6, 0, Math.PI * 2);
        ctx.arc(x + 21, y + 15, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#428834';
        ctx.fillRect(x + 9, y + 14, 4, 3);
        ctx.fillRect(x + 19, y + 12, 3, 2);
        break;
      }

      case TileType.SAND_DUNES: {
        ctx.fillStyle = '#c7a45a';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#dec282';
        ctx.fillRect(x + 2, y + 8, 22, 3);
        ctx.fillRect(x + 8, y + 21, 20, 3);
        ctx.fillStyle = '#a68542';
        ctx.fillRect(x + 2, y + 11, 22, 2);
        ctx.fillRect(x + 8, y + 24, 20, 2);
        break;
      }

      case TileType.SNOW_DRIFT: {
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(x + 4, y + 12, 16, 3);
        ctx.fillRect(x + 12, y + 24, 14, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 6, y + 9, 14, 3);
        break;
      }

      case TileType.COBBLESTONE: {
        ctx.fillStyle = '#6b7280';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#4b5563';
        ctx.fillRect(x, y + 10, s, 2);
        ctx.fillRect(x, y + 21, s, 2);
        ctx.fillRect(x + 10, y, 2, 10);
        ctx.fillRect(x + 22, y + 10, 2, 11);
        ctx.fillRect(x + 12, y + 21, 2, 11);
        ctx.fillStyle = '#9ca3af';
        ctx.fillRect(x + 2, y + 2, 6, 2);
        ctx.fillRect(x + 14, y + 12, 6, 2);
        break;
      }

      case TileType.DIRT_PATH: {
        ctx.fillStyle = '#8a6238';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#6b4c2b';
        ctx.fillRect(x + 6, y + 8, 4, 3);
        ctx.fillRect(x + 20, y + 16, 3, 3);
        ctx.fillStyle = '#a17849';
        ctx.fillRect(x + 14, y + 24, 2, 2);
        break;
      }

      case TileType.WATER: {
        // Patch 5.2 (B.4): Água translúcida com gradiente de profundidade, crista ondulada e cáusticas
        const phase = gameTime * 3.2 + tx * 0.9 + ty * 0.4;
        const crestOffset = Math.sin(phase) * 2.2;
        const grad = ctx.createLinearGradient(x, y, x, y + s);
        grad.addColorStop(0, 'rgba(56, 189, 248, 0.72)');
        grad.addColorStop(0.55, 'rgba(14, 116, 184, 0.78)');
        grad.addColorStop(1, 'rgba(12, 74, 138, 0.84)');
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, s, s);
        // Crista ondulada luminosa
        ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
        ctx.fillRect(x, y + Math.max(0, Math.round(2 + crestOffset * 0.5)), s, 2);
        // Cáusticas animadas
        const wave = this.waterWaveLut[(this.animTick + ((tx + ty) & 3)) & 3];
        ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
        ctx.fillRect(x + 3 + wave, y + 11, 12, 2);
        ctx.fillRect(x + 15 - wave, y + 22, 11, 2);
        break;
      }

      case TileType.DEEP_WATER: {
        const phase = gameTime * 2.4 + tx * 0.7;
        const wave = this.waterWaveLut[(this.animTick + ((tx * 2 + ty) & 3)) & 3];
        const grad = ctx.createLinearGradient(x, y, x, y + s);
        grad.addColorStop(0, 'rgba(14, 74, 134, 0.82)');
        grad.addColorStop(1, 'rgba(7, 36, 76, 0.9)');
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
        ctx.fillRect(x + 5 + wave, y + 10 + Math.round(Math.sin(phase)), 16, 2);
        ctx.fillRect(x + 8 - wave, y + 23, 12, 2);
        break;
      }

      case TileType.WATERFALL: {
        // Patch 5.2 (B.4): Queda d'água / cachoeira vertical translúcida com filetes animados
        const scroll = (gameTime * 36 + tx * 7) % s;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.44)';
        ctx.fillRect(x + 3, y, s - 6, s);
        ctx.fillStyle = 'rgba(186, 230, 253, 0.68)';
        for (let k = 0; k < 3; k++) {
          const sx = x + 6 + k * 8;
          const sy = y + ((scroll + k * 11) % s);
          ctx.fillRect(sx, sy, 3, Math.min(9, y + s - sy));
        }
        ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
        ctx.fillRect(x + 5, y + ((scroll * 1.3) % (s - 4)), 2, 4);
        ctx.fillRect(x + s - 9, y + (((scroll * 1.3) + 14) % (s - 4)), 2, 4);
        break;
      }

      case TileType.SAND: {
        ctx.fillStyle = '#d6b876';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#c5a45e';
        ctx.fillRect(x + 5, y + 9, 2, 2);
        ctx.fillRect(x + 22, y + 14, 2, 2);
        ctx.fillRect(x + 11, y + 24, 2, 2);
        break;
      }

      case TileType.WOOD_FLOOR: {
        ctx.fillStyle = '#9b683a';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#6d4520';
        ctx.fillRect(x, y + 8, s, 1);
        ctx.fillRect(x, y + 16, s, 1);
        ctx.fillRect(x, y + 24, s, 1);
        break;
      }

      case TileType.STONE_WALL: {
        ctx.fillStyle = '#4b5563';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#374151';
        ctx.fillRect(x, y, s, s - 4);
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(x, y + s - 4, s, 4);
        ctx.fillStyle = '#111827';
        ctx.fillRect(x, y + 8, s, 1);
        ctx.fillRect(x, y + 18, s, 1);
        ctx.fillStyle = '#6b7280';
        ctx.fillRect(x, y, s, 2);
        break;
      }

      case TileType.WOOD_WALL: {
        ctx.fillStyle = '#663e18';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#44260b';
        ctx.fillRect(x + 8, y, 2, s);
        ctx.fillRect(x + 18, y, 2, s);
        break;
      }

      case TileType.MOUNTAIN_ROCK: {
        ctx.fillStyle = '#4a505b';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#323740';
        ctx.beginPath();
        ctx.moveTo(x + 4, y + s - 2);
        ctx.lineTo(x + 16, y + 4);
        ctx.lineTo(x + 28, y + s - 2);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case TileType.TREE_OAK: {
        ctx.fillStyle = '#3f7c32';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#5c3a1e';
        ctx.fillRect(x + 12, y + 16, 8, 14);
        ctx.fillStyle = '#1e5e22';
        ctx.beginPath();
        ctx.arc(x + 16, y + 12, 12, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case TileType.TREE_PINE: {
        ctx.fillStyle = '#3f7c32';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#4a2f17';
        ctx.fillRect(x + 13, y + 20, 6, 10);
        ctx.fillStyle = '#134017';
        ctx.beginPath();
        ctx.moveTo(x + 16, y + 2);
        ctx.lineTo(x + 28, y + 22);
        ctx.lineTo(x + 4, y + 22);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case TileType.ORE_STONE: {
        ctx.fillStyle = '#3f7c32';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#6b7280';
        ctx.fillRect(x + 6, y + 8, 20, 18);
        break;
      }

      case TileType.ORE_COPPER: {
        ctx.fillStyle = '#3f7c32';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#6b7280';
        ctx.fillRect(x + 6, y + 8, 20, 18);
        ctx.fillStyle = '#ca6f3a';
        ctx.fillRect(x + 10, y + 11, 6, 4);
        break;
      }

      case TileType.ORE_IRON: {
        ctx.fillStyle = '#3f7c32';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#575f6d';
        ctx.fillRect(x + 6, y + 8, 20, 18);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 10, y + 13, 2, 2);
        break;
      }

      case TileType.BUSH: {
        ctx.fillStyle = '#3f7c32';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#286b24';
        ctx.beginPath();
        ctx.arc(x + 16, y + 18, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(x + 12, y + 14, 3, 3);
        ctx.fillRect(x + 18, y + 16, 3, 3);
        break;
      }

      case TileType.WELL: {
        ctx.fillStyle = '#6b7280';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#374151';
        ctx.beginPath();
        ctx.arc(x + 16, y + 16, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2563eb';
        ctx.beginPath();
        ctx.arc(x + 16, y + 16, 7, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case TileType.STREET_LAMP: {
        ctx.fillStyle = '#6b7280';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(x + 14, y + 12, 4, 18);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(x + 12, y + 4, 8, 9);
        if (isNight) {
          const flick = this.swayLut[(this.animTick + tx) & 3];
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(x + 14, y + 6 + (flick > 0 ? 1 : 0), 4, 5);
        }
        break;
      }

      case TileType.FLOWER_RED: {
        ctx.fillStyle = '#3f7c32';
        ctx.fillRect(x, y, s, s);
        // Pétalas vermelhas
        ctx.fillStyle = '#e11d48';
        ctx.beginPath();
        ctx.arc(x + 10, y + 12, 4, 0, Math.PI * 2);
        ctx.arc(x + 22, y + 18, 5, 0, Math.PI * 2);
        ctx.arc(x + 14, y + 24, 3.5, 0, Math.PI * 2);
        ctx.fill();
        // Centro amarelo
        ctx.fillStyle = '#fde047';
        ctx.fillRect(x + 9, y + 11, 2, 2);
        ctx.fillRect(x + 21, y + 17, 2, 2);
        ctx.fillRect(x + 13, y + 23, 2, 2);
        break;
      }

      case TileType.FLOWER_BLUE: {
        ctx.fillStyle = '#3f7c32';
        ctx.fillRect(x, y, s, s);
        // Pétalas azuis
        ctx.fillStyle = '#2563eb';
        ctx.beginPath();
        ctx.arc(x + 12, y + 14, 4, 0, Math.PI * 2);
        ctx.arc(x + 20, y + 10, 3.5, 0, Math.PI * 2);
        ctx.arc(x + 18, y + 22, 4.5, 0, Math.PI * 2);
        ctx.fill();
        // Miolo branco
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 11, y + 13, 2, 2);
        ctx.fillRect(x + 19, y + 9, 2, 2);
        ctx.fillRect(x + 17, y + 21, 2, 2);
        break;
      }

      case TileType.WILD_MUSHROOM: {
        ctx.fillStyle = '#3f7c32';
        ctx.fillRect(x, y, s, s);
        // Hastes
        ctx.fillStyle = '#f3f4f6';
        ctx.fillRect(x + 10, y + 16, 3, 8);
        ctx.fillRect(x + 20, y + 14, 4, 10);
        // Chapéus
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.arc(x + 11, y + 15, 6, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(x + 22, y + 13, 7, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 20, y + 10, 2, 2);
        ctx.fillRect(x + 24, y + 11, 1.5, 1.5);
        break;
      }

      case TileType.FERN: {
        ctx.fillStyle = '#356e29';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#15803d';
        // Folhagem de samambaia estilizada
        ctx.beginPath();
        ctx.moveTo(x + 6, y + 26);
        ctx.lineTo(x + 16, y + 6);
        ctx.lineTo(x + 26, y + 26);
        ctx.lineTo(x + 20, y + 26);
        ctx.lineTo(x + 16, y + 12);
        ctx.lineTo(x + 12, y + 26);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#166534';
        ctx.fillRect(x + 15, y + 12, 2, 14);
        break;
      }

      case TileType.CACTUS: {
        ctx.fillStyle = '#d6b876';
        ctx.fillRect(x, y, s, s);
        // Tronco do cacto
        ctx.fillStyle = '#15803d';
        ctx.fillRect(x + 12, y + 6, 8, 22);
        // Braço esquerdo
        ctx.fillRect(x + 6, y + 12, 6, 4);
        ctx.fillRect(x + 6, y + 8, 4, 6);
        // Braço direito
        ctx.fillRect(x + 20, y + 15, 6, 4);
        ctx.fillRect(x + 22, y + 11, 4, 6);
        // Espinhos
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(x + 15, y + 10, 2, 1);
        ctx.fillRect(x + 15, y + 18, 2, 1);
        break;
      }

      case TileType.REEDS: {
        const wave = this.waterWaveLut[(this.animTick + ((tx + ty) & 3)) & 3];
        const sway = this.swayLut[(this.animTick + tx) & 3];
        ctx.fillStyle = '#2c73b0';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#4993d1';
        ctx.fillRect(x + 5 + wave, y + 25, 14, 2);
        // Hastes
        ctx.fillStyle = '#65a30d';
        ctx.fillRect(x + 8 + sway, y + 8, 2, 20);
        ctx.fillRect(x + 16 + sway, y + 4, 2, 24);
        ctx.fillRect(x + 24, y + 10, 2, 18);
        // Pontas castanhas (cattails)
        ctx.fillStyle = '#78350f';
        ctx.fillRect(x + 7 + sway, y + 6, 4, 7);
        ctx.fillRect(x + 15 + sway, y + 3, 4, 8);
        ctx.fillRect(x + 23, y + 8, 4, 6);
        break;
      }

      case TileType.FALLEN_LOG: {
        ctx.fillStyle = '#3f7c32';
        ctx.fillRect(x, y, s, s);
        // Tronco caído
        ctx.fillStyle = '#78350f';
        ctx.fillRect(x + 4, y + 12, 24, 9);
        ctx.fillStyle = '#451a03';
        ctx.fillRect(x + 4, y + 12, 3, 9);
        ctx.fillRect(x + 12, y + 14, 8, 2);
        ctx.fillRect(x + 18, y + 18, 6, 2);
        break;
      }

      case TileType.DRY_LEAVES: {
        ctx.fillStyle = '#3f7c32';
        ctx.fillRect(x, y, s, s);
        // Folhas caídas alaranjadas e castanhas
        ctx.fillStyle = '#c2410c';
        ctx.fillRect(x + 6, y + 8, 4, 3);
        ctx.fillRect(x + 18, y + 14, 5, 3);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(x + 10, y + 20, 4, 4);
        ctx.fillRect(x + 22, y + 6, 3, 3);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(x + 14, y + 10, 3, 2);
        break;
      }

      case TileType.MOSS_STONE: {
        ctx.fillStyle = '#3f7c32';
        ctx.fillRect(x, y, s, s);
        // Pedra arredondada
        ctx.fillStyle = '#6b7280';
        ctx.beginPath();
        ctx.ellipse(x + 16, y + 18, 11, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        // Mancha de musgo
        ctx.fillStyle = '#4d7c0f';
        ctx.beginPath();
        ctx.ellipse(x + 14, y + 15, 6, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      // ==========================================
      // TILES DE Z-LEVELS (Patch 1.1 - Etapa B)
      // ==========================================

      case TileType.STAIRS_UP: {
        // Escada de pedra para subir (Z -> Z+1)
        ctx.fillStyle = '#334155';
        ctx.fillRect(x, y, s, s);
        // Degraus horizontais ascendentes
        const steps = [
          { yOff: 24, h: 6, col: '#475569', high: '#64748b' },
          { yOff: 17, h: 6, col: '#64748b', high: '#94a3b8' },
          { yOff: 10, h: 6, col: '#94a3b8', high: '#cbd5e1' },
          { yOff: 3, h: 6, col: '#cbd5e1', high: '#f1f5f9' },
        ];
        for (const st of steps) {
          ctx.fillStyle = st.col;
          ctx.fillRect(x + 4, y + st.yOff, 24, st.h);
          ctx.fillStyle = st.high;
          ctx.fillRect(x + 4, y + st.yOff, 24, 1.5);
        }
        // Corrimão lateral
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x + 2, y + 2, 2, 28);
        ctx.fillRect(x + 28, y + 2, 2, 28);
        // Seta discreta dourada indicando subida
        ctx.fillStyle = '#f59e0b';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('▲', x + 16, y + 22);
        break;
      }

      case TileType.STAIRS_DOWN: {
        // Escada de pedra para descer ao subsolo (Z -> Z-1)
        ctx.fillStyle = '#3f7c32';
        ctx.fillRect(x, y, s, s);
        // Abertura retangular escura
        ctx.fillStyle = '#090d16';
        ctx.fillRect(x + 3, y + 3, 26, 26);
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 3, y + 3, 26, 26);
        // Degraus descendo para a escuridão
        const downSteps = [
          { yOff: 6, h: 4, col: '#64748b' },
          { yOff: 11, h: 4, col: '#475569' },
          { yOff: 16, h: 4, col: '#334155' },
          { yOff: 21, h: 4, col: '#1e293b' },
        ];
        for (const st of downSteps) {
          ctx.fillStyle = st.col;
          ctx.fillRect(x + 6, y + st.yOff, 20, st.h);
        }
        // Seta discreta ciano indicando descida
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('▼', x + 16, y + 15);
        break;
      }

      case TileType.RAMP_UP: {
        // Rampa natural de subida (terreno inclinado para platô)
        ctx.fillStyle = '#655345';
        ctx.fillRect(x, y, s, s);
        // Linhas de relevo ascendente
        ctx.fillStyle = '#78716c';
        ctx.fillRect(x, y + 16, s, 16);
        ctx.fillStyle = '#a8a29e';
        ctx.fillRect(x, y + 24, s, 8);
        // Pedrinhas de atrito na rampa
        ctx.fillStyle = '#e7e5e4';
        ctx.fillRect(x + 6, y + 8, 3, 2);
        ctx.fillRect(x + 20, y + 14, 3, 2);
        ctx.fillRect(x + 10, y + 22, 4, 2);
        // Seta de subida
        ctx.fillStyle = '#d6d3d1';
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('▲', x + 16, y + 18);
        break;
      }

      case TileType.RAMP_DOWN: {
        // Rampa natural de descida do platô
        ctx.fillStyle = '#a8a29e';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#78716c';
        ctx.fillRect(x, y + 8, s, 24);
        ctx.fillStyle = '#57534e';
        ctx.fillRect(x, y + 20, s, 12);
        ctx.fillStyle = '#e7e5e4';
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('▼', x + 16, y + 18);
        break;
      }

      case TileType.PIT_HOLE: {
        // Buraco no chão / Fenda que causa queda para Z-1
        ctx.fillStyle = '#3f7c32';
        ctx.fillRect(x, y, s, s);
        // Borda rachada e escura
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.ellipse(x + 16, y + 16, 12, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        // Abismo central negro profundo
        ctx.fillStyle = '#020617';
        ctx.beginPath();
        ctx.ellipse(x + 16, y + 16, 8, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        // Rachaduras ao redor
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 4, y + 16);
        ctx.lineTo(x + 8, y + 15);
        ctx.moveTo(x + 24, y + 16);
        ctx.lineTo(x + 28, y + 17);
        ctx.stroke();
        break;
      }

      case TileType.CAVE_FLOOR: {
        // Chão de pedra de caverna subterrânea
        ctx.fillStyle = '#293548';
        ctx.fillRect(x, y, s, s);
        // Seixos e textura de rocha
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x + 4, y + 6, 4, 3);
        ctx.fillRect(x + 18, y + 14, 5, 4);
        ctx.fillRect(x + 10, y + 22, 6, 3);
        ctx.fillStyle = '#38475e';
        ctx.fillRect(x + 8, y + 12, 3, 2);
        ctx.fillRect(x + 22, y + 24, 4, 2);
        break;
      }

      case TileType.CAVE_WALL: {
        // Parede de rocha maciça de caverna (basalto com relevo)
        ctx.fillStyle = '#161f2e';
        ctx.fillRect(x, y, s, s);
        // Facetas de rocha
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
        ctx.fillStyle = '#243044';
        ctx.fillRect(x + 4, y + 4, 10, 10);
        ctx.fillRect(x + 16, y + 16, 10, 10);
        // Sombra inferior
        ctx.fillStyle = '#080d1a';
        ctx.fillRect(x, y + s - 3, s, 3);
        break;
      }

      case TileType.CAVE_CRYSTAL: {
        // Chão de caverna com cristal bioluminescente
        ctx.fillStyle = '#293548';
        ctx.fillRect(x, y, s, s);
        // Pulso animado do cristal (precalculado por frame)
        const pulse = this.frameCrystalPulse;
        // Aura suave ciano
        ctx.fillStyle = `rgba(6, 182, 212, ${0.3 * pulse})`;
        ctx.beginPath();
        ctx.arc(x + 16, y + 16, 11 * pulse, 0, Math.PI * 2);
        ctx.fill();
        // Cristal central pontiagudo
        ctx.fillStyle = '#06b6d4';
        ctx.beginPath();
        ctx.moveTo(x + 16, y + 4);
        ctx.lineTo(x + 22, y + 24);
        ctx.lineTo(x + 10, y + 24);
        ctx.closePath();
        ctx.fill();
        // Cristais laterais menores
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.moveTo(x + 10, y + 10);
        ctx.lineTo(x + 14, y + 24);
        ctx.lineTo(x + 6, y + 24);
        ctx.closePath();
        ctx.fill();
        // Brilho facetado branco
        ctx.fillStyle = '#cffafe';
        ctx.fillRect(x + 15, y + 8, 2, 10);
        break;
      }

      case TileType.MOUNTAIN_PEAK: {
        // Platô e pico de montanha (granito cinza com neve)
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(x, y, s, s);
        // Fendas de pedra
        ctx.fillStyle = '#64748b';
        ctx.fillRect(x + 3, y + 8, 12, 2);
        ctx.fillRect(x + 16, y + 20, 10, 2);
        // Manchas de geada e neve
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(x + 6, y + 12, 6, 4);
        ctx.fillRect(x + 20, y + 6, 7, 5);
        ctx.fillRect(x + 14, y + 24, 5, 3);
        break;
      }

      case TileType.ORE_GOLD: {
        // Veio de ouro subterrâneo
        ctx.fillStyle = '#293548';
        ctx.fillRect(x, y, s, s);
        // Rocha base
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x + 5, y + 6, 22, 20);
        // Pepitas brilhantes de ouro
        ctx.fillStyle = '#facc15';
        ctx.fillRect(x + 9, y + 10, 4, 4);
        ctx.fillRect(x + 17, y + 14, 5, 4);
        ctx.fillRect(x + 11, y + 18, 4, 4);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(x + 10, y + 11, 2, 2);
        ctx.fillRect(x + 18, y + 15, 2, 2);
        break;
      }

      case TileType.SNOW_GROUND: {
        // Neve ártica da Tundra com flocos e sombras azuladas
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(x + 3, y + 8, 8, 2);
        ctx.fillRect(x + 18, y + 20, 10, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 6, y + 4, 4, 2);
        ctx.fillRect(x + 22, y + 12, 3, 2);
        ctx.fillRect(x + 10, y + 25, 5, 2);
        break;
      }

      case TileType.ICE_CRYSTAL: {
        // Cristal Arcano de Gelo sobre neve
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(x, y, s, s);
        const icePulse = this.frameCrystalPulse;
        ctx.fillStyle = `rgba(56, 189, 248, ${0.28 * icePulse})`;
        ctx.beginPath();
        ctx.arc(x + 16, y + 17, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.moveTo(x + 16, y + 4);
        ctx.lineTo(x + 23, y + 25);
        ctx.lineTo(x + 9, y + 25);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(x + 14, y + 8, 3, 14);
        break;
      }

      case TileType.SWAMP_MUD: {
        // Lama pantanosa escura com poças musgosas
        ctx.fillStyle = '#363b22';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#252916';
        ctx.beginPath();
        ctx.ellipse(x + 10, y + 12, 6, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(x + 22, y + 22, 5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4d5c2b';
        ctx.fillRect(x + 16, y + 6, 4, 2);
        ctx.fillRect(x + 6, y + 24, 5, 2);
        break;
      }

      case TileType.TOXIC_HERB: {
        // Erva Venenosa em solo pantanoso
        ctx.fillStyle = '#363b22';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.arc(x + 16, y + 18, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#84cc16';
        ctx.fillRect(x + 11, y + 10, 3, 8);
        ctx.fillRect(x + 16, y + 8, 3, 10);
        ctx.fillRect(x + 20, y + 12, 3, 6);
        ctx.fillStyle = '#a3e635';
        ctx.fillRect(x + 12, y + 10, 2, 2);
        ctx.fillRect(x + 17, y + 8, 2, 2);
        break;
      }

      case TileType.FRUIT_TREE: {
        ctx.fillStyle = '#3f7c32';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#5c3a1e';
        ctx.fillRect(x + 13, y + 17, 6, 12);
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.arc(x + 16, y + 13, 11, 0, Math.PI * 2);
        ctx.fill();
        if (!ecosystem?.isFruitTreeDepleted(tx, ty)) {
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(x + 10, y + 10, 4, 4);
          ctx.fillRect(x + 18, y + 8, 4, 4);
          ctx.fillRect(x + 14, y + 15, 4, 4);
          ctx.fillStyle = '#fecaca';
          ctx.fillRect(x + 11, y + 11, 1.5, 1.5);
          ctx.fillRect(x + 19, y + 9, 1.5, 1.5);
        }
        break;
      }

      case TileType.MEDICINAL_HERB: {
        ctx.fillStyle = '#3f7c32';
        ctx.fillRect(x, y, s, s);
        const herbGlow = this.frameHerbGlow;
        ctx.fillStyle = `rgba(16, 185, 129, ${0.22 * herbGlow})`;
        ctx.beginPath();
        ctx.arc(x + 16, y + 18, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#10b981';
        ctx.fillRect(x + 11, y + 12, 3, 12);
        ctx.fillRect(x + 16, y + 10, 3, 14);
        ctx.fillRect(x + 20, y + 14, 3, 10);
        ctx.fillStyle = '#a7f3d0';
        ctx.fillRect(x + 12, y + 11, 2, 2);
        ctx.fillRect(x + 17, y + 9, 2, 2);
        break;
      }

      case TileType.THORN_SNAPPER: {
        ctx.fillStyle = '#356e29';
        ctx.fillRect(x, y, s, s);
        const snapped = ecosystem?.isThornSnapped(tx, ty);
        ctx.fillStyle = snapped ? '#7f1d1d' : '#991b1b';
        ctx.beginPath();
        ctx.arc(x + 16, y + 17, snapped ? 6 : 9, 0, Math.PI * 2);
        ctx.fill();
        if (!snapped) {
          ctx.fillStyle = '#fda4af';
          ctx.fillRect(x + 10, y + 13, 2, 4);
          ctx.fillRect(x + 15, y + 11, 2, 4);
          ctx.fillRect(x + 20, y + 13, 2, 4);
          ctx.fillStyle = '#f43f5e';
          ctx.fillRect(x + 14, y + 16, 4, 3);
        } else {
          ctx.fillStyle = '#450a0a';
          ctx.fillRect(x + 12, y + 16, 8, 2);
        }
        break;
      }

      case TileType.MOONFLOWER: {
        ctx.fillStyle = '#2e6e3e';
        ctx.fillRect(x, y, s, s);
        if (isNight) {
          const bloomPulse = Math.sin(gameTime * 3.2 + tx) * 0.15 + 0.85;
          ctx.fillStyle = `rgba(99, 102, 241, ${0.35 * bloomPulse})`;
          ctx.beginPath();
          ctx.arc(x + 16, y + 16, 12 * bloomPulse, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#818cf8';
          ctx.beginPath();
          ctx.arc(x + 16, y + 16, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e0e7ff';
          ctx.fillRect(x + 14, y + 14, 4, 4);
        } else {
          ctx.fillStyle = '#312e81';
          ctx.fillRect(x + 15, y + 17, 2, 8);
          ctx.fillStyle = '#6366f1';
          ctx.beginPath();
          ctx.ellipse(x + 16, y + 14, 3, 5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case TileType.WELL_CHASM: {
        ctx.fillStyle = '#03060f';
        ctx.fillRect(x, y, s, s);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, s - 2, s - 2);
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(x + 16, y + 16, 10, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case TileType.WELL_RIM: {
        ctx.fillStyle = '#64748b';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#475569';
        ctx.fillRect(x + 2, y + 2, s - 4, 4);
        ctx.fillRect(x + 2, y + s - 6, s - 4, 4);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(x + 4, y + 8, 8, 5);
        ctx.fillRect(x + 18, y + 18, 9, 5);
        break;
      }

      case TileType.DUNGEON_VOID: {
        break;
      }

      case TileType.DUNGEON_BEDROCK: {
        ctx.fillStyle = '#1e1b4b';
        ctx.fillRect(x, y, s, s);
        ctx.strokeStyle = '#6366f1';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 3, y + 3, s - 6, s - 6);
        ctx.fillStyle = '#a855f7';
        ctx.fillRect(x + 12, y + 12, 8, 8);
        break;
      }

      case TileType.BRIDGE_ANCHOR: {
        ctx.fillStyle = '#475569';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.arc(x + 16, y + 16, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(x + 16, y + 16, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 12, y + 12, 8, 8);
        break;
      }

      case TileType.DUNGEON_BRIDGE: {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(x + 3, y + 4, s - 6, 5);
        ctx.fillRect(x + 3, y + 13, s - 6, 5);
        ctx.fillRect(x + 3, y + 22, s - 6, 5);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(x + 2, y + 1, s - 4, 2);
        ctx.fillRect(x + 2, y + s - 3, s - 4, 2);
        break;
      }

      case TileType.DUNGEON_STAIRS_DOWN: {
        ctx.fillStyle = '#1e1b4b';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#4c1d95';
        ctx.fillRect(x + 4, y + 4, s - 8, 5);
        ctx.fillStyle = '#6d28d9';
        ctx.fillRect(x + 6, y + 11, s - 12, 5);
        ctx.fillStyle = '#8b5cf6';
        ctx.fillRect(x + 8, y + 18, s - 16, 5);
        ctx.fillStyle = '#e9d5ff';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('▼', x + 16, y + 29);
        break;
      }

      case TileType.DUNGEON_TELEPORT: {
        const pulse = this.frameCrystalPulse;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(x, y, s, s);
        ctx.strokeStyle = `rgba(34, 211, 238, ${pulse})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(x + 16, y + 16, 11, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#06b6d4';
        ctx.beginPath();
        ctx.arc(x + 16, y + 16, 5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case TileType.DUNGEON_ARENA_GATE: {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#475569';
        ctx.fillRect(x, y, 5, s);
        ctx.fillRect(x + s - 5, y, 5, s);
        if (this.currentArenaLocked) {
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(x + 6, y + 6, 4, s - 12);
          ctx.fillRect(x + 14, y + 6, 4, s - 12);
          ctx.fillRect(x + 22, y + 6, 4, s - 12);
          ctx.fillStyle = '#fca5a5';
          ctx.fillRect(x + 5, y + 14, s - 10, 4);
        } else {
          ctx.fillStyle = '#10b981';
          ctx.fillRect(x + 6, y + 2, 3, s - 4);
          ctx.fillRect(x + s - 9, y + 2, 3, s - 4);
          ctx.fillStyle = 'rgba(52, 211, 153, 0.25)';
          ctx.fillRect(x + 9, y + 4, s - 18, s - 8);
        }
        break;
      }

      case TileType.AIR_POCKET: {
        // Patch 5.2 (B.5): Aura do bolsão de ar perfeitamente centralizada no tile
        const pulse = this.frameCrystalPulse;
        const cx = x + s * 0.5;
        const cy = y + s * 0.5;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x + 5, y + s - 6, s - 10, 5);
        ctx.strokeStyle = `rgba(125, 211, 252, ${0.7 * pulse})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `rgba(56, 189, 248, ${0.34 * pulse})`;
        ctx.beginPath();
        ctx.arc(cx, cy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(Math.round(cx - 3), Math.round(cy - 9), 3, 3);
        ctx.fillRect(Math.round(cx + 2), Math.round(cy - 12), 2, 2);
        break;
      }

      case TileType.OXYGEN_MUSHROOM: {
        const glow = this.frameHerbGlow;
        ctx.fillStyle = `rgba(45, 212, 191, ${0.3 * glow})`;
        ctx.beginPath();
        ctx.arc(x + 16, y + 19, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(x + 14, y + 17, 4, 13);
        ctx.fillRect(x + 8, y + 21, 3, 9);
        ctx.fillStyle = '#14b8a6';
        ctx.beginPath();
        ctx.arc(x + 16, y + 17, 8, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#5eead4';
        ctx.beginPath();
        ctx.arc(x + 9, y + 21, 4.5, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#ccfbf1';
        ctx.fillRect(x + 14, y + 12, 2, 2);
        ctx.fillRect(x + 18, y + 13, 2, 2);
        break;
      }

      case TileType.ROPE: {
        ctx.fillStyle = '#a16207';
        ctx.fillRect(x + 14, y, 4, s);
        ctx.fillStyle = '#eab308';
        for (let ry = 4; ry < s; ry += 8) {
          ctx.fillRect(x + 13, y + ry, 6, 3);
        }
        break;
      }

      case TileType.UPDRAFT: {
        const drift = (gameTime * 24) % 16;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.fillRect(x + 4, y, s - 8, s);
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 9, y + s - drift);
        ctx.lineTo(x + 12, y + s - drift - 10);
        ctx.moveTo(x + 21, y + s - ((drift + 8) % 16));
        ctx.lineTo(x + 19, y + s - ((drift + 8) % 16) - 10);
        ctx.stroke();
        break;
      }

      case TileType.LOOTBOX: {
        ctx.fillStyle = '#92400e';
        ctx.fillRect(x + 5, y + 10, s - 10, 18);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(x + 4, y + 14, s - 8, 3);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 5, y + 10, s - 10, 18);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(x + 14, y + 16, 4, 5);
        break;
      }

      default: {
        ctx.fillStyle = '#3f7c32';
        ctx.fillRect(x, y, s, s);
      }
    }
  }

  private renderProjectiles(
    ctx: CanvasRenderingContext2D,
    projectiles: Array<{
      kind: string;
      startX: number;
      startY: number;
      targetX: number;
      targetY: number;
      z: number;
      color: string;
      createdAt: number;
      durationSec: number;
      isGravityLateral?: boolean;
      x?: number;
      y?: number;
      fromMob?: boolean;
    }>,
    originX: number,
    originY: number,
    nowSec: number,
    playerZ: number
  ) {
    const ts = WORLD_CONFIG.tileSize;
    for (const p of projectiles) {
      if (p.z !== playerZ) continue;
      let px: number;
      let py: number;
      if (p.isGravityLateral && p.x !== undefined && p.y !== undefined) {
        px = originX + p.x * ts;
        py = originY + p.y * ts;
      } else {
        const prog = Math.min(1, Math.max(0, (nowSec - p.createdAt) / Math.max(0.05, p.durationSec)));
        px = originX + (p.startX + (p.targetX - p.startX) * prog + 0.5) * ts;
        py = originY + (p.startY + (p.targetY - p.startY) * prog + 0.5) * ts;
      }
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(px, py, p.kind === 'fireball' ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      if (p.fromMob) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    player: Player,
    x: number,
    y: number,
    gameTime: number = 0,
    ignoreCustomSprite: boolean = false,
    hideName: boolean = false,
    isLateralDungeon: boolean = false
  ) {
    if (!isLateralDungeon || player.isGrounded) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(x + 16, y + 29, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const flipLateral = isLateralDungeon && player.facing === 'left';

    if (!ignoreCustomSprite && GameRegistry.playerSpriteId) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (flipLateral) {
        ctx.translate(x + 16, 0);
        ctx.scale(-1, 1);
        ctx.translate(-(x + 16), 0);
      }
      SpriteManager.getInstance().drawSprite(
        ctx,
        GameRegistry.playerSpriteId,
        x,
        y,
        this.tileSize,
        this.tileSize,
        gameTime,
        player.isMoving
      );
      ctx.restore();
      if (!hideName) {
        ctx.font = 'bold 11px Tahoma, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000000';
        ctx.fillText(player.name, x + 16, y - 5);
        ctx.fillStyle = '#6ee7b7';
        ctx.fillText(player.name, x + 16, y - 5);
      }
      return;
    }

    const frame = player.isMoving ? (player.walkStepFrame === 2 ? 2 : player.walkStepFrame === 1 ? 1 : 0) : 0;
    const hasIronArmor = player.equipment.armor?.itemId === 'iron_chestplate';
    const hasHelmet = player.equipment.helmet?.itemId === 'iron_helmet';
    const dir8 = isLateralDungeon
      ? 2
      : player.facing === 'down'
      ? 0
      : player.facing === 'right'
      ? 2
      : player.facing === 'up'
      ? 4
      : 6;

    ctx.save();
    if (flipLateral) {
      ctx.translate(x + 16, 0);
      ctx.scale(-1, 1);
      ctx.translate(-(x + 16), 0);
    }
    drawLayeredCharacterFrame(ctx, x, y, player.appearance || DEFAULT_CHARACTER_APPEARANCE, dir8, frame, {
      hasIronArmor,
      hasIronHelmet: hasHelmet,
      drawShadow: false,
      drawWeapon: false,
    });
    ctx.restore();

    // Nome
    if (!hideName) {
      ctx.font = 'bold 11px Tahoma, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000000';
      ctx.fillText(player.name, x + 16, y - 5);
      ctx.fillStyle = '#6ee7b7';
      ctx.fillText(player.name, x + 16, y - 5);
    }
  }

  private renderDayNightAndLights(
    ctx: CanvasRenderingContext2D,
    world: WorldManager,
    player: Player,
    buildingManager: BuildingManager,
    originScreenX: number,
    originScreenY: number,
    worldTimeSec: number,
    width: number,
    height: number,
    gameTime: number,
    ambientNpcManager?: AmbientNpcManager,
    ecosystem?: EcosystemManager
  ) {
    const cycleSec = WORLD_CONFIG.cycleDurationSec;
    const curTime = worldTimeSec % cycleSec;

    const periods = WORLD_CONFIG.periods;
    let activePeriod = periods[0];
    let nextPeriod = periods[1];
    let factor = 0;

    for (let i = 0; i < periods.length; i++) {
      const p = periods[i];
      if (curTime >= p.startSec && curTime < p.endSec) {
        activePeriod = p;
        nextPeriod = periods[(i + 1) % periods.length];
        const span = p.endSec - p.startSec;
        factor = (curTime - p.startSec) / span;
        break;
      }
    }

    let blend = 0;
    if (factor > 0.8) {
      blend = (factor - 0.8) / 0.2;
    }

    const c1 = activePeriod.color;
    const c2 = nextPeriod.color;
    let r = Math.round(c1[0] + (c2[0] - c1[0]) * blend);
    let g = Math.round(c1[1] + (c2[1] - c1[1]) * blend);
    let b = Math.round(c1[2] + (c2[2] - c1[2]) * blend);
    let alpha = c1[3] + (c2[3] - c1[3]) * blend;

    // Ajuste de atmosfera por Z-Level Local (-3 Abismo a +10 Cume Supremo) ou O Poço
    const playerZ = player.z ?? 0;
    if ((world.activeDungeonFloor ?? 0) > 0) {
      const dl = getDungeonLightingState(world.activeDungeonFloor, worldTimeSec);
      r = dl.overlayR;
      g = dl.overlayG;
      b = dl.overlayB;
      alpha = dl.overlayAlpha;
    } else if (playerZ < 0) {
      // Subsolo / Caverna Profunda / Abismo: escuridão contínua iluminada por tochas e cristais
      const depthIdx = Math.abs(playerZ); // 1, 2 ou 3
      r = Math.max(2, 8 - depthIdx * 2);
      g = Math.max(4, 12 - depthIdx * 2);
      b = Math.max(14, 28 - depthIdx * 4);
      alpha = Math.min(0.97, 0.90 + depthIdx * 0.025);
    } else if (playerZ > 0) {
      // Montanha local (+1 a +10): atmosfera elevada com claridade progressiva
      alpha = Math.min(alpha, Math.max(0.35, 0.72 - playerZ * 0.045));
    }

    if (alpha <= 0.02 || width <= 0 || height <= 0) return;

    const safeW = Math.floor(width);
    const safeH = Math.floor(height);
    if (safeW <= 0 || safeH <= 0) return;

    if (!this.lightCanvas) {
      this.lightCanvas = document.createElement('canvas');
    }
    const lightCanvas = this.lightCanvas;
    if (lightCanvas.width !== safeW) lightCanvas.width = safeW;
    if (lightCanvas.height !== safeH) lightCanvas.height = safeH;
    if (lightCanvas.width <= 0 || lightCanvas.height <= 0) return;

    const lctx = lightCanvas.getContext('2d');
    if (!lctx) return;

    ctx.save();
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, safeW, safeH);
    lctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
    lctx.fillRect(0, 0, safeW, safeH);
    lctx.globalCompositeOperation = 'destination-out';

    // 1. Tocha do jogador
    const playerScreenX = originScreenX + (player.renderX + 0.5) * this.tileSize;
    const playerScreenY = originScreenY + (player.renderY + 0.5) * this.tileSize;

    const playerTorchGrad = lctx.createRadialGradient(
      playerScreenX, playerScreenY, 15,
      playerScreenX, playerScreenY, 115
    );
    playerTorchGrad.addColorStop(0, 'rgba(0, 0, 0, 1.0)');
    playerTorchGrad.addColorStop(0.65, 'rgba(0, 0, 0, 0.65)');
    playerTorchGrad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');

    lctx.fillStyle = playerTorchGrad;
    lctx.beginPath();
    lctx.arc(playerScreenX, playerScreenY, 115, 0, Math.PI * 2);
    lctx.fill();

    // 2. Postes de iluminação e cristais na camada atual do jogador
    const nearLights = world.getLightsNear(player.renderX, player.renderY, 22, playerZ);
    for (const lamp of nearLights) {
      const lx = originScreenX + (lamp.x + 0.5) * this.tileSize;
      const ly = originScreenY + (lamp.y + 0.5) * this.tileSize;

      const lampGrad = lctx.createRadialGradient(lx, ly, 10, lx, ly, lamp.radius);
      lampGrad.addColorStop(0, 'rgba(0, 0, 0, 1.0)');
      lampGrad.addColorStop(0.6, 'rgba(0, 0, 0, 0.55)');
      lampGrad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');

      lctx.fillStyle = lampGrad;
      lctx.beginPath();
      lctx.arc(lx, ly, lamp.radius, 0, Math.PI * 2);
      lctx.fill();
    }

    // 3. Fogueiras dos jogadores
    const campfireLights = buildingManager.getCampfireLights();
    for (const fire of campfireLights) {
      const fx = originScreenX + (fire.x + 0.5) * this.tileSize;
      const fy = originScreenY + (fire.y + 0.5) * this.tileSize;
      const flicker = Math.sin(gameTime * 8) * 8;

      const fireGrad = lctx.createRadialGradient(fx, fy, 15, fx, fy, fire.radius + flicker);
      fireGrad.addColorStop(0, 'rgba(0, 0, 0, 1.0)');
      fireGrad.addColorStop(0.7, 'rgba(0, 0, 0, 0.7)');
      fireGrad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');

      lctx.fillStyle = fireGrad;
      lctx.beginPath();
      lctx.arc(fx, fy, fire.radius + flicker, 0, Math.PI * 2);
      lctx.fill();
    }

    // 4. Lanternas móveis dos guardas noturnos e escoltas de caravana
    if (ambientNpcManager && playerZ >= 0) {
      for (const npc of ambientNpcManager.npcs.values()) {
        if (!npc.hasLantern || (npc.z ?? 0) !== playerZ) continue;
        const rx = npc.renderX ?? npc.tileX;
        const ry = npc.renderY ?? npc.tileY;
        if (Math.hypot(rx - player.renderX, ry - player.renderY) > 24) continue;
        const lx = originScreenX + (rx + 0.5) * this.tileSize;
        const ly = originScreenY + (ry + 0.5) * this.tileSize;
        const grad = lctx.createRadialGradient(lx, ly, 8, lx, ly, 68);
        grad.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
        grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.45)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
        lctx.fillStyle = grad;
        lctx.beginPath();
        lctx.arc(lx, ly, 68, 0, Math.PI * 2);
        lctx.fill();
      }
    }

    // 5. Luz dinâmica de incêndios florestais (Patch 1.6 Etapa C)
    if (ecosystem && playerZ >= 0 && ecosystem.activeFires.size > 0) {
      for (const fire of ecosystem.activeFires.values()) {
        if (Math.hypot(fire.x - player.renderX, fire.y - player.renderY) > 24) continue;
        const fx = originScreenX + (fire.x + 0.5) * this.tileSize;
        const fy = originScreenY + (fire.y + 0.5) * this.tileSize;
        const rad = 75 + Math.sin(gameTime * 10 + fire.x) * 9;
        const fGrad = lctx.createRadialGradient(fx, fy, 10, fx, fy, rad);
        fGrad.addColorStop(0, 'rgba(0, 0, 0, 0.96)');
        fGrad.addColorStop(0.6, 'rgba(0, 0, 0, 0.52)');
        fGrad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
        lctx.fillStyle = fGrad;
        lctx.beginPath();
        lctx.arc(fx, fy, rad, 0, Math.PI * 2);
        lctx.fill();
      }
    }

    ctx.drawImage(lightCanvas, 0, 0);
    ctx.restore();
  }

  // Preview procedural padrão para comparação lado a lado no Editor [F1] (Patch 1.6 Etapa D)
  public renderProceduralPreview(
    ctx: CanvasRenderingContext2D,
    category: 'character' | 'mob' | 'tile',
    targetId: string | number,
    size: number = 64,
    gameTime: number = 0,
    npcMeta?: { role?: string; color?: string; secondaryColor?: string }
  ) {
    if (size <= 0) return;
    this.animTick = Math.floor(gameTime * 5);
    this.frameCrystalPulse = Math.sin(gameTime * 4) * 0.15 + 0.85;
    this.frameHerbGlow = Math.sin(gameTime * 3) * 0.15 + 0.85;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, size, size);
    const scale = size / this.tileSize;
    ctx.scale(scale, scale);

    if (category === 'tile') {
      this.drawTile(ctx, Number(targetId) as TileType, 0, 0, 0, 0, gameTime, undefined, false, true);
    } else if (category === 'mob') {
      const def = GameRegistry.mobs[String(targetId)];
      if (def) {
        const dummyMob: MobInstance = {
          uid: 'preview',
          mobId: def.id,
          def,
          tileX: 0,
          tileY: 0,
          z: 0,
          renderX: 0,
          renderY: 0,
          isMoving: false,
          moveProgress: 1,
          startTileX: 0,
          startTileY: 0,
          targetTileX: 0,
          targetTileY: 0,
          currentHp: def.maxHp,
          lastAttackSec: 0,
          isAggro: false,
          walkCycleTimer: 0,
        };
        this.drawMobSprite(ctx, dummyMob, 0, 0, gameTime, true);
      }
    } else if (category === 'character') {
      if (targetId === '__player__') {
        const dummyPlayer = {
          name: 'Herói',
          facing: 'down',
          isMoving: false,
          walkStepFrame: 0,
          equipment: {},
          appearance: DEFAULT_CHARACTER_APPEARANCE,
        } as unknown as Player;
        this.drawPlayer(ctx, dummyPlayer, 0, 0, gameTime, true, true);
      } else {
        const bodyColor = npcMeta?.color || '#b45309';
        const trimColor = npcMeta?.secondaryColor || '#f59e0b';
        ctx.fillStyle = '#451a03';
        ctx.fillRect(10, 24, 4, 6);
        ctx.fillRect(18, 24, 4, 6);
        ctx.fillStyle = bodyColor;
        ctx.fillRect(9, 13, 14, 12);
        ctx.fillStyle = trimColor;
        ctx.fillRect(12, 15, 8, 9);
        ctx.fillStyle = '#fed7aa';
        ctx.fillRect(11, 5, 10, 8);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(13, 8, 2, 2);
        ctx.fillRect(17, 8, 2, 2);
      }
    }

    ctx.restore();
  }
}
