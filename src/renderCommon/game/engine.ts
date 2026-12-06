import { SoundManager } from './audio';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * engine.ts - Motor principal integrando Sobrevivência, Coleta, Combate,
 * Agricultura, Construções, Crafting e Progressão com 8 Stats.
 */

import { WorldManager, BiomeInfo } from './world';
import { Player, Direction, PlayerEquipment, TempRunUpgrades, AbyssUpgrades } from './player';
import { GameRenderer } from '../../render2d';
import { createRenderer25DOrFallback } from '../../render25d';
import { IRenderer, RenderMode, getStoredRenderMode } from '../renderConfig';
import { SaveManager, GameSaveData } from './saveManager';
import {
  WORLD_CONFIG,
  TileType,
  TILE_DEFINITIONS,
  createRandomWorldSeeds,
} from './data/worldConfig';
import { GameRegistry } from './data/customRegistry';
import { Z_LAYER_INFO, getZLayerName, LOCAL_Z_MIN, LOCAL_Z_MAX } from '../world/data/wfcRules';
import { MobManager } from './mobs';
import { CombatManager } from './combat';
import { HarvestingManager, ResourceInteractionPrompt } from './harvesting';
import { BuildingManager, StructureType, PlacedStructure } from './building';
/* PATCH 5.0 ETAPA A.4: AutomationSummary, isAutomationType desativados via comentário */
import { FarmingManager } from './farming';
import { CraftingManager } from './crafting';
import { SurvivalState } from './survival';
import { ProgressionSaveData } from './progression';
import {
  PendingLevelUpDraft,
  DraftPassiveBonuses,
  rollLevelUpDraftCards,
} from './levelUpDraft';
import { InventoryItem, ITEMS } from './data/itemData';
import { QuestManager, QuestState } from './quests';
import { QuestDefinition } from './data/questData';
import { SkillManager, ActiveSkillSnapshot, BossSkillLoadoutItem } from './skills';
import { SkillTree8x8Manager, SkillTreeSnapshot } from './skillTree8x8';
import { WalletState, calculateItemPrice, formatCurrency, isDungeonCommodity, walletToCopper } from './data/economy';
import { AchievementDef, AchievementManager, AchievementMetricsSnapshot, AchievementSnapshot } from './achievements';
import { NpcManager, MerchantSnapshot, FACTION_RIM_UPGRADES } from './npcManager';
import { FactionManager, FactionSnapshot, DungeonFactionContest } from './factionManager';
import { SettlementDefinition } from './data/settlementData';
import { FACTIONS } from './data/factions';
import { CaravanManager } from './caravanManager';
import { CaravanContract, ActiveCaravanState } from './data/caravanData';
import { MapManager, MapMarker } from './mapManager';
import { HousingManager, PropertyDefinition } from './housingManager';
import { WorldEventManager, WorldEventSnapshot, WorldEventType } from './worldEventManager';
import { TutorialManager, TutorialSnapshot, TutorialMilestone } from './tutorialManager';
import { WeatherManager, WeatherSnapshot, WeatherType } from './weatherManager';
import { EcosystemManager, EcosystemSnapshot } from './ecosystemManager';
import { RoadTier } from '../world/roadNetwork';
import { AmbientNpcManager } from './ambientNpcManager';
import { MercenaryManager, MercenarySnapshot } from './mercenaryManager';
import {
  getActiveQuestBoards,
  getActiveUpgradeShops,
  getActiveFactionEnvoys,
  getActivePublicBeds,
} from './diegeticWorld';
import {
  MAX_GRAPPLE_DISTANCE,
  MAX_WELL_FLOORS,
  MAX_PASSIVE_WELL_RARE_STOCK,
  PASSIVE_RARE_ITEM_ID,
  ActiveCheckpoint,
  DungeonLightingState,
  getDungeonBiomeForFloor,
  getDungeonLightingState,
} from '../world/wellDungeon';
import { SettlementDefenseStatus } from './settlementManager';

export interface LogMessage {
  id: string;
  text: string;
  type: 'combat' | 'info' | 'death' | 'harvest';
  time: string;
}

export interface TargetMobInfo {
  uid: string;
  name: string;
  hp: number;
  maxHp: number;
}

export interface ActiveBossSnapshot {
  uid: string;
  mobId: string;
  name: string;
  title: string;
  hp: number;
  maxHp: number;
  phase: number;
  maxPhases: number;
  isWorldBoss: boolean;
  isTelegraphing: boolean;
  element?: string;
}

export interface ChunkDiagnosticsInfo {
  chunkX: number;
  chunkY: number;
  z: number;
  zName: string;
  biomeId?: string;
  chunkSeed: number;
  layerSeed: number;
  seedMontanha: number;
  seedRio: number;
  seedFloresta: number;
  seedBioma: number;
  solidTiles: number;
  walkableTiles: number;
  totalTiles: number;
  walkablePercentage: number;
  floodFillPassed: boolean;
  layerFloodFill: Record<number, boolean>;
  wfcCollapsed: boolean;
  cachedChunksCount: number;
  estimatedMemoryKb: number;
  macroRegionId?: string;
  isUniqueRegion?: boolean;
  uniqueRegionTitle?: string | null;
  isSurpriseChunk?: boolean;
  surpriseTitle?: string | null;
  blendWidthTiles?: number;
  variationCount?: number;
  tileElevation?: number;
  hasLocalMountain?: boolean;
  mountainPeakHeight?: number;
  hasLocalDungeon?: boolean;
  dungeonRoomCount?: number;
}

export interface GameStateSnapshot {
  playerX: number;
  playerY: number;
  playerZ: number;
  facing: Direction;
  regionName: string;
  isSafeZone: boolean;
  worldTimeSec: number;
  periodName: string;
  periodId: 'morning' | 'afternoon' | 'evening' | 'dawn';
  dayCount: number;
  activeSkills: ActiveSkillSnapshot[];
  isShieldWallActive: boolean;
  fps: number;
  isMoving: boolean;
  isRunning: boolean;
  survival: SurvivalState;
  progression: ProgressionSaveData;
  inventory: (InventoryItem | null)[];
  equipment: PlayerEquipment;
  activeHotbarIndex: number;
  currentWeight: number;
  maxWeight: number;
  isOverweight: boolean;
  interactionPrompt: ResourceInteractionPrompt | null;
  targetMob: TargetMobInfo | null;
  activeQuest: { state: QuestState; def: QuestDefinition } | null;
  quests: QuestState[];
  showF3Diagnostic: boolean;
  chunkDiagnostics: ChunkDiagnosticsInfo;
  wallet: WalletState;
  merchants: MerchantSnapshot[];
  activeMerchantId: string | null;
  factions: FactionSnapshot[];
  settlements: SettlementDefinition[];
  caravan: ActiveCaravanState | null;
  availableCaravans: CaravanContract[];
  exploredChunksCount: number;
  exploredChunks: string[];
  mapMarkers: MapMarker[];
  activeChestCoords: { x: number; y: number } | null;
  activeChestItems: (InventoryItem | null)[] | null;
  unlockedSkillIds: string[];
  buildingPreview: { tileX: number; tileY: number; isValid: boolean; structureType: string; isDemolish?: boolean } | null;
  activeWorldEvent: WorldEventSnapshot | null;
  properties: PropertyDefinition[];
  activePropertyId: string | null;
  insideHouseName: string | null;
  recallCooldownRemainingSec: number;
  currentBiome: BiomeInfo;
  activeBoss: ActiveBossSnapshot | null;
  tutorial: TutorialSnapshot;
  weather: WeatherSnapshot;
  emergentStats: {
    activePacksCount: number;
    npcWorking: number;
    npcResting: number;
    npcSheltering: number;
    nextEventInSec: number;
    ambientTotal: number;
    ambientWorking: number;
    ambientPatrolling: number;
    ambientResting: number;
    ambientCaravans: number;
  };
  ecosystem: EcosystemSnapshot;
  // Verticalidade Urbana Multi-Andar & Rede de Estradas (Patch 1.6 - Etapa A)
  playerBuildingFloor: number;
  activeBuildingName: string | null;
  onRoad: boolean;
  roadTier: RoadTier | null;
  roadNodesCount: number;
  roadEdgesCount: number;
  // Modo de renderização (Patch 2.0 - Etapa 1)
  requestedRenderMode: RenderMode;
  activeRenderMode: RenderMode;
  renderFallbackReason: string | null;
  // Patch 3.0 (Etapa A): O Poço
  dungeonFloor: number;
  exactDepth: number;
  activeWellId: string | null;
  activeWellName: string | null;
  dungeonBiome: {
    id: string;
    name: string;
    floor: number;
    arenaRadius: number;
    islandCount: number;
    hazardText: string;
    skyHex: string;
  } | null;
  nearestWellCoords: { id: string; x: number; y: number; name: string; distance: number } | null;
  isNearWell: boolean;
  canDescendAtCurrentSpot: boolean;
  hasGrapplingHook: boolean;
  hasBridgeKit: boolean;
  hasStairsKit: boolean;
  hasBaseKit: boolean;
  hasRopeKit: boolean;
  isClimbingWall: boolean;
  isClimbingRope: boolean;
  inUpdraft: boolean;
  inAirPocket: boolean;
  nearestAirPocket: { dist: number; dx: number; dy: number; totalOnFloor: number } | null;
  oxygenDrainMult: number;
  isSwimming: boolean;
  isOnIce: boolean;
  isGrappleMode: boolean;
  activeVerticalChamber: { index: number; total: number; name: string; depthMeters: number } | null;
  rimVillageName: string | null;
  isInRimVillage: boolean;
  rimCheckpointPos: { x: number; y: number; z: number } | null;
  abyssUpgrades: AbyssUpgrades;
  hasLegacySaveBackup: boolean;
  // Patch 3.0 (Etapa B): Bolha temporal, Checkpoints, Bases & Loot Slime
  overworldTimeScale: number;
  activeCheckpoint: ActiveCheckpoint | null;
  maxCheckpointFloor: number;
  unlockedShortcutFloors: number[];
  productionBasesOnFloor: number;
  totalProductionBases: number;
  isNearProductionBase: boolean;
  tempRunUpgrades: TempRunUpgrades;
  lootSlimesCount: number;
  // Patch 3.0 (Etapa C): Matriz 8x8, Loadout de Skills de Boss, Banco Cívico & Automação
  skillTree: SkillTreeSnapshot;
  bossSkillLoadout: BossSkillLoadoutItem[];
  bankBalanceCopper: number;
  /* PATCH 5.0 ETAPA A.4: Automação desativada
  automationSummary: AutomationSummary;
  nearbyMachine: PlacedStructure | null;
  */
  // Patch 3.0 (Etapa D): Bosses de Arena, Aggro, Iluminação por Bioma & Defesa das Cidades
  dungeonLighting: DungeonLightingState | null;
  arenaLocked: boolean;
  arenaBossCleared: boolean;
  exitPadCoords: { x: number; y: number; isArena: boolean } | null;
  exitPadDistance: number;
  threatenedSettlements: SettlementDefenseStatus[];
  // Patch 3.0 (Etapa E): Pacificação Tier 10, Farm Passivo Único & Disputa de Facções no Poço
  pacifiedWellIds: string[];
  pacifiedWellsInfo: Array<{
    wellId: string;
    wellName: string;
    rareStock: number;
    maxStock: number;
    districtName: string;
  }>;
  nearbyWellPassiveStock: number;
  activeDungeonFloorPassiveStock: number;
  dungeonContests: DungeonFactionContest[];
  // Patch 4.0 (Etapa C): Pausa e Estatísticas de Perfil
  isPaused: boolean;
  playtimeSec: number;
  deathCount: number;
  favoriteFaction: {
    id: string;
    name: string;
    shortName: string;
    icon: string;
    reputation: number;
  } | null;
  // Patch 4.0 (Etapa D): Conquistas
  achievements: AchievementSnapshot;
  // Patch 5.1 (Etapa D): UI Diegética, Mercenários & Save em Cama
  mercenaries: MercenarySnapshot[];
  isNearSaveBed: boolean;
  diegeticModalRequest: {
    type: 'quest_board' | 'upgrade_shop' | 'mercenary';
    tab?: 'quests' | 'caravans' | 'factions';
    focusFactionId?: string;
    focusMercId?: string;
    nonce: number;
  } | null;
  // Patch 5.3 Etapa 3: Draft Roguelike de Level Up e Juice de Combate/Sobrevivência
  pendingLevelUpDraft: PendingLevelUpDraft | null;
  draftBonuses: DraftPassiveBonuses;
  elementalShieldHp: number;
  combatComboCount: number;
  damageFlashIntensity: number;
  o2RestoredPulse: boolean;
}

export interface WorldHoverTooltip {
  tileX: number;
  tileY: number;
  title: string;
  category: string;
  subtitle?: string;
  details: string[];
  accentColor: string;
}

export type StateListener = (state: GameStateSnapshot) => void;
export type LogListener = (logs: LogMessage[]) => void;

export class GameEngine {
  public world: WorldManager;
  public player: Player;
  public renderer: IRenderer;
  public requestedRenderMode: RenderMode = '2d';
  public activeRenderMode: RenderMode = '2d';
  public renderFallbackReason: string | null = null;
  public mobManager: MobManager;
  public combatManager: CombatManager;
  public harvestingManager: HarvestingManager;
  public buildingManager: BuildingManager;
  public farmingManager: FarmingManager;
  public craftingManager: CraftingManager;
  public questManager: QuestManager;
  public npcManager: NpcManager;
  public factionManager: FactionManager;
  public caravanManager: CaravanManager = new CaravanManager();
  public mapManager: MapManager = new MapManager();
  public housingManager: HousingManager = new HousingManager();
  public worldEventManager: WorldEventManager = new WorldEventManager();
  public tutorialManager: TutorialManager = new TutorialManager();
  public weatherManager: WeatherManager = new WeatherManager();
  public ecosystemManager: EcosystemManager = new EcosystemManager();
  public ambientNpcManager: AmbientNpcManager = new AmbientNpcManager();
  public mercenaryManager: MercenaryManager = new MercenaryManager();
  private ambientSyncAccumSec: number = 0;
  public activeMerchantId: string | null = null;
  public activePropertyId: string | null = null;
  public activeChestCoords: { x: number; y: number } | null = null;
  public diegeticModalRequest: GameStateSnapshot['diegeticModalRequest'] = null;
  private diegeticModalNonce: number = 0;
  public buildingPreview: { tileX: number; tileY: number; isValid: boolean; structureType: string; isDemolish?: boolean } | null = null;
  private lastChunkKey: string = '';
  private lastDimensionKey: string = '';

  public skillManager: SkillManager = new SkillManager();
  public skillTree: SkillTree8x8Manager = new SkillTree8x8Manager();
  public achievementManager: AchievementManager = new AchievementManager();
  private achievementCheckAccumSec: number = 0;
  public onAchievementUnlocked?: (achievement: AchievementDef) => void;
  public worldTimeSec: number = 60;
  public totalTimeSec: number = 60;
  private previousPeriodId: string = '';
  private lastNotifiedDay: number = 1;

  private isRunningLoop: boolean = false;
  private lastFrameTime: number = 0;
  private animFrameId: number = 0;
  private gameTime: number = 0;
  private readonly boundLoop = this.loop.bind(this);

  private fps: number = 60;
  private frameCount: number = 0;
  private fpsTimer: number = 0;

  private autoSaveTimer: number = 0;
  public onAutoSaved?: () => void;

  public logs: LogMessage[] = [];
  private logListeners: Set<LogListener> = new Set();
  private stateListeners: Set<StateListener> = new Set();
  private statePushTimer: number = 0;

  private keysDown: Set<string> = new Set();
  private canvasEl: HTMLCanvasElement;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundCanvasClick: (e: MouseEvent) => void;

  public showF3Diagnostic: boolean = false;
  public isGrappleMode: boolean = false;
  public isPaused: boolean = false;
  private lastZTransitionCoord: string = '';
  private spawnedAtticBossBuildings: Set<string> = new Set();
  private lastLoopErrorAt: number = 0;
  private cityDefenseTimerSec: number = 0;
  private lowO2BreathAccumSec: number = 0;
  private lastOverweightWarnAt: number = -999;
  private npcBumpTimerSec: number = 0;
  private npcBumpTargetKey: string = '';
  private npcPassThroughTileKey: string = '';
  private npcPassThroughUntilSec: number = 0;
  // Patch 5.3 Etapa 3: Roguelike Level-Up Draft & Game Feel (Juice)
  public pendingLevelUpDraft: PendingLevelUpDraft | null = null;
  private hitstopRemainingSec: number = 0;
  private damageFlashIntensity: number = 0;
  private o2RestoredFlashUntilSec: number = 0;
  private lowHpHeartbeatAccumSec: number = 0;
  private reducedMotion: boolean = false;
  // Patch 5.5 (TAREFA 8): Cooldown de dano de perigos ambientais no Poço (espinhos/estalactites)
  private dungeonHazardCooldownSec: number = 0;
  // Patch 5.5 (TAREFA 9): Timers de Gás Tóxico e empurrão de Gêiseres/Rios
  private toxicGasTickAccumSec: number = 0;
  private geyserFeedbackCooldownSec: number = 0;
  // Patch 5.5 (TAREFA 13): Máquina de estados de Bosses de Arena (3 fases + alteração de terreno)
  private arenaBossMachine: {
    mobUid: string | null;
    phase: 1 | 2 | 3;
    state: 'IDLE' | 'STALK' | 'TELEGRAPH' | 'TERRAIN_ALTER' | 'ENRAGE_BARRAGE' | 'RECOVER';
    stateTimerSec: number;
    terrainCooldownSec: number;
    barrageToggle: boolean;
    alteredTiles: Array<{ x: number; y: number; prevTile: TileType | undefined }>;
  } = {
    mobUid: null,
    phase: 1,
    state: 'IDLE',
    stateTimerSec: 0,
    terrainCooldownSec: 6.0,
    barrageToggle: false,
    alteredTiles: [],
  };

  constructor(canvas: HTMLCanvasElement, renderMode?: RenderMode) {
    this.canvasEl = canvas;
    const saved = SaveManager.load();

    if (saved) {
      this.world = new WorldManager(saved.world.seeds);
      this.player = new Player(saved.player);
      // Patch 5.3 Etapa 1: Evita que saves antigos fiquem presos dentro do novo Poço central em (50, 50)
      if (this.player.dungeonFloor === 0 && this.player.z === 0 && this.player.tileX === 50 && this.player.tileY === 50) {
        this.player.setPosition(50, 51);
      }
      this.totalTimeSec = (saved.world as any).totalTimeSec || saved.world.worldTimeSec || 60;
      this.worldTimeSec = this.totalTimeSec % WORLD_CONFIG.cycleDurationSec;
      this.lastNotifiedDay = Math.floor(this.totalTimeSec / WORLD_CONFIG.cycleDurationSec) + 1;
    } else {
      const freshSeeds = createRandomWorldSeeds();
      GameRegistry.worldSeeds = { ...freshSeeds };
      this.world = new WorldManager(freshSeeds);
      this.player = new Player({ tileX: 50, tileY: 51, facing: 'right' });
      this.initLateralStartState();
      this.totalTimeSec = 60;
      this.worldTimeSec = 60;
      this.lastNotifiedDay = 1;
    }

    const modeToUse: RenderMode = renderMode || getStoredRenderMode();
    this.requestedRenderMode = modeToUse;
    if (modeToUse === '2.5d') {
      const init25 = createRenderer25DOrFallback(canvas);
      this.renderer = init25.renderer;
      this.activeRenderMode = init25.activeMode;
      this.renderFallbackReason = init25.fallbackReason;
    } else {
      this.renderer = new GameRenderer(canvas);
      this.activeRenderMode = '2d';
      this.renderFallbackReason = null;
    }
    this.renderer.cameraX = (this.player.renderX + 0.5) * WORLD_CONFIG.tileSize;
    this.renderer.cameraY = (this.player.renderY + 0.5) * WORLD_CONFIG.tileSize;
    this.renderer.snapCamera?.(this.player);

    this.mobManager = new MobManager();
    this.combatManager = new CombatManager();
    this.harvestingManager = new HarvestingManager();
    this.buildingManager = new BuildingManager();
    this.farmingManager = new FarmingManager();
    this.craftingManager = new CraftingManager();
    this.questManager = new QuestManager(saved?.quests);
    this.npcManager = new NpcManager();
    this.factionManager = new FactionManager();

    if (saved && saved.merchants && saved.merchants.length > 0) {
      this.npcManager.deserialize(saved.merchants);
    }

    if (saved && saved.factions) {
      this.factionManager.deserialize(saved.factions);
    }

    // Registrar mercadores dos assentamentos de cada facção, viajantes nas estradas e 50+ cidadãos ambiente
    this.world.settlementManager.registerSettlementMerchants(this.npcManager);
    this.npcManager.registerRoadTravelers(this.world.getRoadGraph());
    this.ambientNpcManager.seedFromWorld(this.world);

    if (saved && (saved as any).settlements) {
      this.world.settlementManager.deserialize((saved as any).settlements);
    }

    if (saved && (saved as any).caravan) {
      this.caravanManager.deserialize((saved as any).caravan);
    }

    if (saved && (saved as any).map) {
      this.mapManager.deserialize((saved as any).map);
    }
    if (saved && (saved as any).skills) {
      this.skillManager.deserialize((saved as any).skills);
    }
    if (saved && (saved as any).skillTree) {
      this.skillTree.deserialize((saved as any).skillTree);
    }
    if (saved && (saved as any).housing) {
      this.housingManager.deserialize((saved as any).housing);
    }
    if (saved && (saved as any).worldEvents) {
      this.worldEventManager.deserialize((saved as any).worldEvents);
    }
    if (saved && (saved as any).tutorial) {
      this.tutorialManager.deserialize((saved as any).tutorial);
    }
    if (saved && (saved as any).weather) {
      this.weatherManager.deserialize((saved as any).weather);
    }
    if (saved && (saved as any).ecosystem) {
      this.ecosystemManager.deserialize((saved as any).ecosystem);
    }
    if (saved && (saved as any).wellDungeon) {
      this.world.wellDungeon.deserialize((saved as any).wellDungeon);
    }
    if (saved && Array.isArray((saved as any).lootSlimes)) {
      this.mobManager.deserializeLootSlimes((saved as any).lootSlimes);
    }
    if (saved && Array.isArray((saved as any).groundLoots)) {
      this.combatManager.groundLoots = (saved as any).groundLoots.map((l: any) => ({ ...l }));
    }
    if (saved && Array.isArray((saved as any).mercenaries)) {
      this.mercenaryManager.deserialize((saved as any).mercenaries);
    }
    if (saved && (saved as any).achievements) {
      this.achievementManager.deserialize((saved as any).achievements);
    }
    this.combatManager.onBeforePlayerDamage = (dmg) =>
      this.mercenaryManager.absorbMobHitOnParty(dmg, this.player, this.worldTimeSec);
    this.mobManager.onLootSlimeKilledByMob = (slime, killer) => {
      this.combatManager.spawnLootSlimeDrop(slime, killer.def.name, this.addLog.bind(this));
      this.emitState();
    };
    this.mobManager.onBossReset = (bossMob) => {
      if (this.combatManager.targetMobUid === bossMob.uid) {
        this.combatManager.targetMobUid = null;
      }
      this.combatManager.addFloatingText(
        (bossMob.spawnX ?? bossMob.tileX) + 0.5,
        (bossMob.spawnY ?? bossMob.tileY) - 0.3,
        '↺ BOSS RESETOU',
        '#fbbf24',
        this.worldTimeSec
      );
      this.addLog(
        `↺ ${bossMob.def.name} retornou ao seu ponto de origem com HP restaurado ao sair do bioma/alcance.`,
        'info'
      );
    };
    this.world.setDungeonContext(this.player.activeWellId, this.player.dungeonFloor);
    this.renderer.snapCamera?.(this.player);
    // Garante que a área do jogador (3 chunks de raio) esteja revelada e verifica chefe regional
    this.mapManager.updateExploration(this.player.tileX, this.player.tileY, 3);
    if (this.player.dungeonFloor === 0) {
      this.mobManager.ensureBiomeBossForChunk(
        Math.floor(this.player.tileX / 100),
        Math.floor(this.player.tileY / 100),
        this.world,
        this.mapManager
      );
    } else if (this.player.activeWellId) {
      this.world.wellDungeon.recordReachedFloor(this.player.activeWellId, this.player.dungeonFloor);
      this.mobManager.ensureDungeonFloorMobs(this.world, this.player.activeWellId, this.player.dungeonFloor);
    }
    this.syncPacifiedWellSettlers();

    // Conectar verificador de nós colhidos ao mapa (Overworld e andares de O Poço isolados)
    this.world.isDepletedChecker = (x: number, y: number) => {
      if (this.player.dungeonFloor > 0 && this.player.activeWellId) {
        return this.harvestingManager.depletedNodes.has(
          `well:${this.player.activeWellId}:${this.player.dungeonFloor}:${x},${y}`
        );
      }
      return this.harvestingManager.depletedNodes.has(`${x},${y}`);
    };

    // Conectar eventos do sistema de combate às missões, tutorial, conquistas e ecossistema
    this.combatManager.onMobKilled = (mob) => {
      this.questManager.onMobDefeated(mob.mobId);
      this.achievementManager.recordMobKilled(mob);
      if (this.tutorialManager.markMilestone('step_combat')) {
        this.addLog('🎓 Tutorial [4/5]: Primeiro combate concluído!', 'info');
      }
      this.ecosystemManager.onPlayerKilledMob(mob, this.mobManager, this.totalTimeSec, (msg) =>
        this.addLog(msg, 'info')
      );
      this.worldEventManager.onMobKilled(mob, this);
      this.evaluateAchievements();
      this.emitState();
    };

    this.combatManager.onBossKilled = (mob) => {
      this.achievementManager.recordBossKilled();
      const goldCopper = mob.def.isWorldBoss ? 25000 : 12000;
      this.player.addMoney(goldCopper);
      this.player.progression.skillPointsAvailable += 1;
      this.factionManager.modifyReputation(
        'faction_porto_seguro',
        mob.def.isWorldBoss ? 30 : 20,
        `Abate do Chefe ${mob.def.name}`
      );
      if (this.tutorialManager.checkRedemption(this.player, this, true)) {
        this.saveGame();
      }
      this.worldEventManager.onMobKilled(mob, this);
      this.evaluateAchievements();
      if (mob.isArenaBoss && mob.wellId && mob.dungeonFloor) {
        this.resetArenaBossTerrain(mob.wellId, mob.dungeonFloor);
        this.world.wellDungeon.unlockArena(mob.wellId, mob.dungeonFloor);
        this.world.visualVersion++;
        if (mob.dungeonFloor < MAX_WELL_FLOORS) {
          this.player.addItem('dungeon_stairs_kit', 1);
          this.addLog(
            `🔓 Portão da Arena do Andar ${mob.dungeonFloor} destrancado! (+1x Kit de Escada Abissal garantido)`,
            'harvest'
          );
        } else {
          this.syncPacifiedWellSettlers();
          const well = this.world.wellDungeon.getWellById(mob.wellId);
          this.factionManager.ensureWellContest(mob.wellId, well?.name || mob.wellId, true);
          this.addLog(
            `🌟 ANDAR 100 CONCLUÍDO! ${well?.name || 'O Poço'} foi pacificado, virou extensão da cidade e gerará Núcleo Etéreo passivamente!`,
            'info'
          );
        }
      }
      SoundManager.playLevelUp();
      this.addLog(
        `👑 CHEFE DERROTADO: ${mob.def.name}! (+${formatCurrency(goldCopper)}, +1 Ponto 8x8 e Skill/espólios no chão!)`,
        'combat'
      );
      this.saveGame();
      this.emitState();
    };

    this.questManager.onQuestCompleted = (_quest, def) => {
      this.addLog(`★ MISSÃO CONCLUÍDA: ${def.title}! Visite o Mural de Madeira na vila para resgatar.`, 'info');
      this.emitState();
    };

    // Patch 5.3 Etapa 3: Gatilho universal do Draft Roguelike de 3 Cartas ao subir de nível
    this.player.survival.onLevelUp = (newLevel, levelsGained) => {
      this.triggerLevelUpDraft(newLevel, levelsGained);
    };

    // Patch 5.3 Etapa 3: Game Feel (Hitstop, Screen Shake e Damage Flash)
    this.combatManager.onCombatJuice = (ev) => {
      if (!this.reducedMotion) {
        const dur =
          ev.kind === 'boss_kill'
            ? 0.34
            : ev.kind === 'crit' || ev.kind === 'reaction'
            ? 0.22
            : 0.14;
        this.renderer.triggerScreenShake?.(ev.intensity, dur);
        if (ev.hitstopSec && ev.hitstopSec > 0) {
          this.hitstopRemainingSec = Math.max(
            this.hitstopRemainingSec,
            Math.min(0.085, ev.hitstopSec)
          );
        }
      }
      if (ev.kind === 'player_hit') {
        this.damageFlashIntensity = Math.min(
          1,
          Math.max(this.damageFlashIntensity, 0.52 + ev.intensity * 0.04)
        );
        this.emitState();
      }
    };

    // Carregar estruturas salvas ou criar canteiro inicial + fogueira comunitária de Porto Seguro
    if (saved && saved.structures && saved.structures.length > 0) {
      this.buildingManager.deserialize(saved.structures);
    } else {
      this.buildingManager.placeStructure(49, 60, 'farm_plot', this.world, 0);
    }
    this.ensurePortoSeguroCommunityCampfire();

    if (saved && saved.crops && saved.crops.length > 0) {
      this.farmingManager.deserialize(saved.crops);
    } else {
      this.farmingManager.plantSeed(49, 60, 'wheat', 0);
    }

    // Configurar colisor de estruturas sólidas e NPCs (apenas fora de O Poço, com suporte a bump-swap)
    this.world.customSolidChecker = (x, y) => {
      if (this.player.dungeonFloor > 0) return false;
      if (this.buildingManager.isStructureSolid(x, y)) return true;
      const tileKey = `${x},${y}`;
      if (this.npcPassThroughTileKey === tileKey && this.gameTime < this.npcPassThroughUntilSec) {
        return false;
      }
      return this.npcManager.isNpcSolid(
        x,
        y,
        this.player.z,
        this.player.activeWellId,
        this.player.dungeonFloor
      );
    };

    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundCanvasClick = this.handleCanvasClick.bind(this);

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    canvas.addEventListener('click', this.boundCanvasClick);

    this.addLog(
      this.player.dungeonFloor > 0
        ? `🕳 Formato Lateral ativo — Andar ${this.player.getExactDepth().toFixed(1)}/100. Portal Rúnico ao lado retorna à Vila da Borda & Overworld!`
        : 'Etapa 3 ativa! Abra seu Inventário [I], Personagem [C], Crafting [K] ou Construção [B].',
      'info'
    );
    if (this.renderFallbackReason) {
      this.addLog(`⚠ [Renderizador] ${this.renderFallbackReason}`, 'info');
    }
  }

  /**
   * Patch 5.3 Etapa 1: Garante a Fogueira Comunitária acesa na praça central de Porto Seguro em (50, 52)
   * acelerando a regeneração de HP, MP e Estamina ao redor da praça.
   */
  private ensurePortoSeguroCommunityCampfire() {
    if (!this.buildingManager.getStructureAt(50, 52)) {
      const prevFloor = this.world.activeDungeonFloor;
      this.world.activeDungeonFloor = 0;
      this.buildingManager.placeStructure(50, 52, 'campfire', this.world, 0);
      this.world.activeDungeonFloor = prevFloor;
    }
  }

  /**
   * Patch 5.1 Etapa E.4: Novo jogo inicia diretamente no novo formato lateral (2.5D em O Poço Ancestral),
   * preservando retorno imediato à Vila da Borda (Andar 0) e ao Overworld Top-Down pelo Portal Rúnico.
   */
  private initLateralStartState(wellId: string = 'well_1_0') {
    const well =
      this.world.wellDungeon.getWellById(wellId) ||
      this.world.wellDungeon.getNearestWells(142, 46, 1)[0];
    if (!well) return;
    this.world.wellDungeon.buildDescentStairs(well.id, 0);
    this.world.wellDungeon.unlockTeleport(well.id, 1);
    this.world.wellDungeon.recordReachedFloor(well.id, 1);
    this.player.overworldReturnPos = { x: well.spawnExitX, y: well.spawnExitY, z: 0 };
    this.player.rimCheckpointPos = { x: well.spawnExitX, y: well.spawnExitY, z: 0 };
    this.player.activeWellId = well.id;
    this.player.dungeonFloor = 1;
    this.player.z = 0;
    this.player.buildingFloor = 0;
    this.player.activeBuildingId = null;
    this.world.setDungeonContext(well.id, 1);
    const layout = this.world.wellDungeon.getFloorLayout(well.id, 1);
    this.player.setPosition(layout.entryX, layout.entryY);
    this.player.facing = 'right';
  }

  public syncPacifiedWellSettlers() {
    const nearest = this.world.wellDungeon.getNearestWells(this.player.tileX, this.player.tileY, 1);
    for (const w of nearest) {
      this.factionManager.ensureWellContest(w.id, w.name, this.world.wellDungeon.isPacified(w.id));
    }
    for (const wellId of this.world.wellDungeon.pacifiedWellIds) {
      this.world.wellDungeon.pacifyWell(wellId);
      const well = this.world.wellDungeon.getWellById(wellId);
      const wellName = well?.name || wellId;
      const layout1 = this.world.wellDungeon.getFloorLayout(wellId, 1);
      this.npcManager.registerPacifiedWellMerchant(wellId, wellName, layout1.entryX, layout1.entryY);
      this.ambientNpcManager.populatePacifiedWell(
        wellId,
        wellName,
        1,
        layout1.entryX,
        layout1.entryY,
        this.world
      );
      this.mobManager.clearDungeonMobs(wellId);
      this.factionManager.ensureWellContest(wellId, wellName, true);
    }
  }

  public addLog(text: string, type: 'combat' | 'info' | 'death' | 'harvest' = 'info') {
    const d = new Date();
    const timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    const newMsg: LogMessage = {
      id: `log_${Date.now()}_${Math.random()}`,
      text,
      type,
      time: timeStr,
    };

    this.logs.unshift(newMsg);
    if (this.logs.length > 50) this.logs.pop();

    for (const listener of this.logListeners) {
      listener([...this.logs]);
    }
  }

  public subscribeLogs(listener: LogListener): () => void {
    this.logListeners.add(listener);
    listener([...this.logs]);
    return () => this.logListeners.delete(listener);
  }

  public start() {
    if (this.isRunningLoop) return;
    this.isRunningLoop = true;
    this.lastFrameTime = performance.now();
    this.animFrameId = requestAnimationFrame(this.boundLoop);
  }

  public stop() {
    this.isRunningLoop = false;
    cancelAnimationFrame(this.animFrameId);
  }

  public setPaused(paused: boolean) {
    const next = Boolean(paused);
    if (this.isPaused === next) return;
    this.isPaused = next;
    if (next) {
      this.keysDown.clear();
    } else {
      this.lastFrameTime = performance.now();
    }
    this.emitState();
  }

  public setReducedMotion(enabled: boolean) {
    this.reducedMotion = Boolean(enabled);
    if (this.reducedMotion) {
      this.hitstopRemainingSec = 0;
    }
  }

  private triggerLevelUpDraft(newLevel: number, levelsGained: number) {
    const safeGained = Math.max(1, Math.floor(levelsGained || 1));
    SoundManager.playLevelUp();
    this.combatManager.addFloatingText(
      this.player.renderX + 0.5,
      this.player.renderY - 0.65,
      `★ LEVEL ${newLevel}!`,
      '#facc15',
      this.combatManager.combatNowSec
    );
    this.combatManager.spawnSparks(
      this.player.renderX + 0.5,
      this.player.renderY + 0.3,
      '#facc15',
      14,
      this.combatManager.combatNowSec
    );
    if (!this.reducedMotion) {
      this.renderer.triggerScreenShake?.(4.5, 0.22);
    }

    if (this.pendingLevelUpDraft) {
      this.pendingLevelUpDraft = {
        ...this.pendingLevelUpDraft,
        levelReached: newLevel,
        queuedLevels: this.pendingLevelUpDraft.queuedLevels + safeGained,
      };
      this.emitState();
      return;
    }

    const cards = rollLevelUpDraftCards({
      level: newLevel,
      inWellDungeon: this.player.dungeonFloor > 0 && !!this.player.activeWellId,
      unlockedSkillIds: this.skillManager.unlockedIds,
    });
    this.keysDown.clear();
    this.pendingLevelUpDraft = {
      levelReached: newLevel,
      cards,
      rerollsLeft: 1,
      queuedLevels: Math.max(0, safeGained - 1),
    };
    this.emitState();
  }

  public rerollLevelUpDraft(): boolean {
    if (!this.pendingLevelUpDraft || this.pendingLevelUpDraft.rerollsLeft <= 0) {
      return false;
    }
    const prevIds = this.pendingLevelUpDraft.cards.map((c) => c.id);
    const nextCards = rollLevelUpDraftCards({
      level: this.pendingLevelUpDraft.levelReached,
      inWellDungeon: this.player.dungeonFloor > 0 && !!this.player.activeWellId,
      unlockedSkillIds: this.skillManager.unlockedIds,
      excludeIds: prevIds,
    });
    SoundManager.playClick();
    this.pendingLevelUpDraft = {
      ...this.pendingLevelUpDraft,
      cards: nextCards.length >= 3 ? nextCards : this.pendingLevelUpDraft.cards,
      rerollsLeft: this.pendingLevelUpDraft.rerollsLeft - 1,
    };
    this.emitState();
    return true;
  }

  public pickLevelUpDraftCard(cardId: string): boolean {
    if (!this.pendingLevelUpDraft) return false;
    const card = this.pendingLevelUpDraft.cards.find((c) => c.id === cardId);
    if (!card) return false;

    const eff = card.effects;
    const bonuses = this.player.progression.draftBonuses;

    if (eff.statBonus) {
      for (const [statKey, val] of Object.entries(eff.statBonus)) {
        if (typeof val === 'number' && val > 0 && statKey in this.player.progression.stats) {
          const k = statKey as keyof typeof this.player.progression.stats;
          this.player.progression.stats[k] += val;
        }
      }
    }
    if (eff.maxHpBonus && eff.maxHpBonus > 0) {
      this.player.survival.maxHp += eff.maxHpBonus;
      this.player.survival.hp = Math.min(this.player.survival.maxHp, this.player.survival.hp + eff.maxHpBonus);
    }
    if (eff.maxMpBonus && eff.maxMpBonus > 0) {
      this.player.survival.maxMp += eff.maxMpBonus;
      this.player.survival.mp = Math.min(this.player.survival.maxMp, this.player.survival.mp + eff.maxMpBonus);
    }
    if (eff.maxStaminaBonus && eff.maxStaminaBonus > 0) {
      this.player.survival.maxStamina += eff.maxStaminaBonus;
      this.player.survival.stamina = Math.min(
        this.player.survival.maxStamina,
        this.player.survival.stamina + eff.maxStaminaBonus
      );
    }
    if (eff.maxOxygenBonus && eff.maxOxygenBonus > 0) {
      bonuses.oxygenMaxBonus = Math.min(200, (bonuses.oxygenMaxBonus || 0) + eff.maxOxygenBonus);
      this.player.syncAbyssMaxOxygen();
      this.player.survival.oxygen = Math.min(
        this.player.survival.maxOxygen,
        this.player.survival.oxygen + eff.maxOxygenBonus
      );
    }
    if (eff.skillPointsBonus && eff.skillPointsBonus > 0) {
      this.player.progression.skillPointsAvailable += eff.skillPointsBonus;
    }
    if (eff.elementalMasteryBonus && eff.elementalMasteryBonus > 0) {
      bonuses.elementalReactionMult = Math.min(
        3.5,
        Number((bonuses.elementalReactionMult + eff.elementalMasteryBonus).toFixed(3))
      );
    }
    if (eff.critChanceBonus && eff.critChanceBonus > 0) {
      bonuses.critChanceBonus = Math.min(0.65, Number((bonuses.critChanceBonus + eff.critChanceBonus).toFixed(3)));
    }
    if (eff.flatAttackBonus && eff.flatAttackBonus > 0) {
      bonuses.flatAttackBonus = Math.min(250, bonuses.flatAttackBonus + eff.flatAttackBonus);
    }
    if (eff.flatDefenseBonus && eff.flatDefenseBonus > 0) {
      bonuses.flatDefenseBonus = Math.min(150, bonuses.flatDefenseBonus + eff.flatDefenseBonus);
    }
    if (eff.lifestealPct && eff.lifestealPct > 0) {
      bonuses.lifestealPct = Math.min(0.35, Number((bonuses.lifestealPct + eff.lifestealPct).toFixed(3)));
    }
    if (eff.moveSpeedBonus && eff.moveSpeedBonus > 0) {
      bonuses.moveSpeedBonus = Math.min(0.45, Number((bonuses.moveSpeedBonus + eff.moveSpeedBonus).toFixed(3)));
    }
    if (eff.unlockSkillId) {
      this.skillManager.unlockedIds.add(eff.unlockSkillId);
      if (!this.skillManager.equippedSlots.includes(eff.unlockSkillId)) {
        const emptyIdx = this.skillManager.equippedSlots.findIndex((s) => !s);
        if (emptyIdx >= 0) {
          this.skillManager.equippedSlots[emptyIdx] = eff.unlockSkillId;
        }
      }
    }

    bonuses.pickedCardIds.push(card.id);
    if (bonuses.pickedCardIds.length > 100) {
      bonuses.pickedCardIds = bonuses.pickedCardIds.slice(-100);
    }

    SoundManager.playDraftCardSelect();
    this.combatManager.addFloatingText(
      this.player.renderX + 0.5,
      this.player.renderY - 0.55,
      `${card.icon} ${card.title}!`,
      card.accentColor,
      this.combatManager.combatNowSec
    );
    this.addLog(`🃏 Bênção de Nível escolhida: ${card.icon} ${card.title} (${card.effectSummary})`, 'info');

    const remainingQueue = this.pendingLevelUpDraft.queuedLevels;
    if (remainingQueue > 0) {
      const nextCards = rollLevelUpDraftCards({
        level: this.pendingLevelUpDraft.levelReached,
        inWellDungeon: this.player.dungeonFloor > 0 && !!this.player.activeWellId,
        unlockedSkillIds: this.skillManager.unlockedIds,
        excludeIds: [card.id],
      });
      this.pendingLevelUpDraft = {
        levelReached: this.pendingLevelUpDraft.levelReached,
        cards: nextCards,
        rerollsLeft: 1,
        queuedLevels: remainingQueue - 1,
      };
    } else {
      this.pendingLevelUpDraft = null;
      this.lastFrameTime = performance.now();
    }

    if (this.player.dungeonFloor === 0) {
      this.saveGame('system');
    }
    this.emitState();
    return true;
  }

  public destroy() {
    this.stop();
    this.combatManager.clearTransientVisuals();
    this.mobManager.parabolicProjectiles.length = 0;
    try {
      this.renderer.dispose?.();
    } catch (err) {
      console.warn('[GameEngine] Erro ao descartar renderizador no destroy:', err);
    }
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    this.canvasEl.removeEventListener('click', this.boundCanvasClick);
    this.stateListeners.clear();
    this.logListeners.clear();
  }

  public getCanvasElement(): HTMLCanvasElement {
    return this.canvasEl;
  }

  public switchRenderMode(nextMode: RenderMode, nextCanvas: HTMLCanvasElement) {
    if (this.canvasEl && this.canvasEl !== nextCanvas) {
      this.canvasEl.removeEventListener('click', this.boundCanvasClick);
    }
    if (this.canvasEl !== nextCanvas) {
      this.canvasEl = nextCanvas;
      nextCanvas.addEventListener('click', this.boundCanvasClick);
    }

    try {
      this.renderer.dispose?.();
    } catch (err) {
      console.warn('[GameEngine] Erro ao descartar renderizador anterior:', err);
    }

    this.requestedRenderMode = nextMode;
    if (nextMode === '2.5d') {
      const init25 = createRenderer25DOrFallback(nextCanvas);
      this.renderer = init25.renderer;
      this.activeRenderMode = init25.activeMode;
      this.renderFallbackReason = init25.fallbackReason;
    } else {
      this.renderer = new GameRenderer(nextCanvas);
      this.activeRenderMode = '2d';
      this.renderFallbackReason = null;
    }

    const w = Math.floor(
      (typeof window !== 'undefined' ? window.innerWidth : 0) || nextCanvas.clientWidth || 1280
    );
    const h = Math.floor(
      (typeof window !== 'undefined' ? window.innerHeight : 0) || nextCanvas.clientHeight || 720
    );
    if (w > 0 && h > 0) {
      this.renderer.resize(w, h);
    }

    this.renderer.cameraX = (this.player.renderX + 0.5) * WORLD_CONFIG.tileSize;
    this.renderer.cameraY = (this.player.renderY + 0.5) * WORLD_CONFIG.tileSize;
    this.renderer.snapCamera?.(this.player);

    try {
      const effectiveLighting = this.getEffectiveLighting();
      const isNight = effectiveLighting.isNight;
      const weatherSnap = this.weatherManager.getSnapshot(
        this.player.z,
        this.worldEventManager.isBlizzardActive
      );
      this.renderer.render(
        this.world,
        this.player,
        this.mobManager,
        this.combatManager,
        this.harvestingManager,
        this.buildingManager,
        this.farmingManager,
        this.worldTimeSec,
        this.gameTime,
        this.npcManager,
        this.buildingPreview,
        this.housingManager,
        this.worldEventManager,
        weatherSnap,
        this.ecosystemManager,
        isNight,
        this.ambientNpcManager
      );
    } catch (err) {
      console.warn('[GameEngine] Erro ao renderizar primeiro frame na troca de modo:', err);
    }

    if (this.renderFallbackReason) {
      this.addLog(`⚠ [Renderizador] ${this.renderFallbackReason}`, 'info');
    }
    this.emitState();
  }

  public getEffectiveLighting(): {
    isNight: boolean;
    periodId: 'morning' | 'afternoon' | 'evening' | 'dawn';
    dungeon: DungeonLightingState | null;
  } {
    const currentPeriod = this.getCurrentPeriod();
    if (this.player.dungeonFloor > 0 && this.player.activeWellId) {
      const dl = getDungeonLightingState(this.player.dungeonFloor, this.worldTimeSec);
      return { isNight: dl.isNight, periodId: dl.periodId, dungeon: dl };
    }
    return {
      isNight: currentPeriod.id === 'evening' || currentPeriod.id === 'dawn',
      periodId: currentPeriod.id,
      dungeon: null,
    };
  }

  private loop(currentTime: number) {
    if (!this.isRunningLoop) return;

    let dt = (currentTime - this.lastFrameTime) / 1000;
    if (dt > 0.1) dt = 0.1;
    this.lastFrameTime = currentTime;

    if (this.damageFlashIntensity > 0) {
      this.damageFlashIntensity = Math.max(0, this.damageFlashIntensity - dt * 2.4);
    }

    if (!this.isPaused && !this.pendingLevelUpDraft) {
      if (this.hitstopRemainingSec > 0) {
        this.hitstopRemainingSec = Math.max(0, this.hitstopRemainingSec - dt);
      } else {
        this.gameTime += dt;
        try {
          this.processInput(dt);
          this.stepSimulation(dt);
        } catch (loopErr) {
          const now = Date.now();
          if (now - this.lastLoopErrorAt > 4000) {
            this.lastLoopErrorAt = now;
            console.warn('[GameEngine] Recuperando de falha pontual no loop:', loopErr);
          }
        }
      }
    }

    const effectiveLighting = this.getEffectiveLighting();
    const isNight = effectiveLighting.isNight;
    const weatherSnap = this.weatherManager.getSnapshot(this.player.z, this.worldEventManager.isBlizzardActive);

    const currentDimensionKey = `${this.player.activeWellId ?? 'overworld'}:${this.player.dungeonFloor ?? 0}`;
    if (this.lastDimensionKey !== '' && this.lastDimensionKey !== currentDimensionKey) {
      this.combatManager.clearTransientVisuals(this.worldTimeSec);
      this.mobManager.parabolicProjectiles.length = 0;
      this.buildingPreview = null;
      if ((this.player.dungeonFloor ?? 0) === 0) {
        this.isGrappleMode = false;
      }
    }
    this.lastDimensionKey = currentDimensionKey;

    this.renderer.updateCamera(this.player, dt);

    // Renderizar
    this.renderer.render(
      this.world,
      this.player,
      this.mobManager,
      this.combatManager,
      this.harvestingManager,
      this.buildingManager,
      this.farmingManager,
      this.worldTimeSec,
      this.gameTime,
      this.npcManager,
      this.buildingPreview,
      this.housingManager,
      this.worldEventManager,
      weatherSnap,
      this.ecosystemManager,
      isNight,
      this.ambientNpcManager,
      this.mercenaryManager
    );

    // FPS
    this.frameCount++;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.5) {
      this.fps = Math.round(this.frameCount / this.fpsTimer);
      this.frameCount = 0;
      this.fpsTimer = 0;
    }

    // D.6: Auto-save em segundo plano desativado — o progresso da run só é salvo interagindo com uma Cama na superfície/vila.
    this.autoSaveTimer = 0;

    this.statePushTimer += dt;
    if (this.statePushTimer >= 0.25) {
      this.statePushTimer = 0;
      this.emitState();
    }

    this.animFrameId = requestAnimationFrame(this.boundLoop);
  }

  /**
   * Avança a simulação do jogo por `dt` segundos.
   * B.4: Enquanto o jogador estiver dentro de O Poço, o tempo do Overworld passa a 1/3 da velocidade normal.
   */
  public stepSimulation(dt: number) {
    this.player.playtimeSec += dt;
    const inWellDungeon = this.player.dungeonFloor > 0 && !!this.player.activeWellId;
    const overworldDt = inWellDungeon ? dt / 3 : dt;

    this.totalTimeSec += overworldDt;
    this.worldTimeSec = this.totalTimeSec % WORLD_CONFIG.cycleDurationSec;

    const currentPeriod = this.getCurrentPeriod();
    const treeBonuses = this.skillTree.computeBonuses();

    // 1. Notificação sonora e textual de transição de período
    if (this.previousPeriodId && this.previousPeriodId !== currentPeriod.id) {
      SoundManager.playPeriodTransition();
      const periodAnnouncements: Record<string, string> = {
        morning: 'O sol dourado desponta no horizonte... Um novo dia de sobrevivência se inicia.',
        afternoon: 'O sol atinge o zênite. O calor aumenta e o desgaste de estamina em regiões áridas se intensifica.',
        evening: 'As sombras avançam e a noite cai... Criaturas hostis tornam-se agressivas (+25% de dano) e a temperatura despenca!',
        dawn: 'A gélida madrugada envolve a terra (-8°C). Aqueça-se em uma fogueira para evitar hipotermia!',
      };
      this.addLog(`[Tempo] ${periodAnnouncements[currentPeriod.id] || currentPeriod.name}`, 'info');
    }
    this.previousPeriodId = currentPeriod.id;

    // 2. Notificação de dias sobrevividos, juros do Banco Cívico e critério de 10 dias
    const currentDay = Math.floor(this.totalTimeSec / WORLD_CONFIG.cycleDurationSec) + 1;
    if (currentDay > this.lastNotifiedDay) {
      this.lastNotifiedDay = currentDay;
      SoundManager.playLevelUp();
      this.addLog(`★★★ DIA ${currentDay} SOBREVIVIDO! ★★★`, 'info');
      const bankGain = this.player.applyBankInterest(treeBonuses.bankInterestRate);
      if (bankGain > 0) {
        this.addLog(
          `🏦 Juros Diários do Banco Cívico: +${formatCurrency(bankGain)} (${Math.round(treeBonuses.bankInterestRate * 100)}% ao dia).`,
          'harvest'
        );
      }
      if (currentDay >= 10) {
        this.addLog('🏆 CONQUISTA LENDÁRIA: Você sobreviveu por 10 dias no mundo selvagem! (Critério de Sucesso do Patch 1 superado!)', 'info');
      }
    }

    // Verificar abrigo residencial, bioma atual, clima dinâmico e eventos climáticos (Overworld em overworldDt = 1/3x no Poço)
    const insideHouse = !inWellDungeon && this.housingManager.isInsideOwnedHouse(this.player.tileX, this.player.tileY, this.player.z);
    const biomeInfo = this.world.getBiomeInfo(this.player.tileX, this.player.tileY, this.player.z);
    const eventDt = inWellDungeon ? dt : overworldDt;
    this.worldEventManager.tick(eventDt, this.totalTimeSec, this.player.tileX, this.player.tileY, this.player.z, this);
    this.weatherManager.tick(
      overworldDt,
      biomeInfo.id,
      this.player.z,
      this.worldEventManager.isBlizzardActive,
      (entry) => {
        this.addLog(`${entry.icon} Clima mudou para: ${entry.label}`, 'info');
      },
      () => {
        SoundManager.playThunder();
      }
    );
    const weatherSnap = this.weatherManager.getSnapshot(this.player.z, this.worldEventManager.isBlizzardActive);
    const effectiveLighting = this.getEffectiveLighting();
    const overworldIsNight = currentPeriod.id === 'evening' || currentPeriod.id === 'dawn';
    const isNight = effectiveLighting.isNight;
    const effectivePeriodId = effectiveLighting.periodId;

    this.ecosystemManager.tick(
      overworldDt,
      this.totalTimeSec,
      this.world,
      this.mobManager,
      this.player,
      weatherSnap.type,
      overworldIsNight,
      this.combatManager,
      (msg) => this.addLog(msg, 'info'),
      this.buildingManager,
      this.farmingManager
    );

    const isNearFire = !inWellDungeon && this.buildingManager.isNearCampfire(this.player.tileX, this.player.tileY);
    const weatherTempOffset = insideHouse ? 0 : weatherSnap.tempOffset;
    const houseWarmth = insideHouse ? 8 : 0;
    const seasonTempOffset = insideHouse ? 0 : this.ecosystemManager.getTemperatureOffset();
    const tempModifier = currentPeriod.tempModifier + weatherTempOffset + houseWarmth + biomeInfo.tempOffset + seasonTempOffset;

    const inAirPocket =
      inWellDungeon &&
      !!this.player.activeWellId &&
      this.world.wellDungeon.isNearAirPocket(
        this.player.activeWellId,
        this.player.dungeonFloor,
        this.player.tileX,
        this.player.tileY,
        1
      );

    const prevOxygen = this.player.survival.oxygen;
    this.player.isOverweight = this.isPlayerOverweight();
    const lateralMoveAxis =
      (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight') ? 1 : 0) -
      (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft') ? 1 : 0);
    if (
      inWellDungeon &&
      this.player.isOverweight &&
      (Math.abs(lateralMoveAxis) > 0 ||
        this.keysDown.has('Space') ||
        this.keysDown.has('KeyW') ||
        this.keysDown.has('ArrowUp'))
    ) {
      this.warnOverweight();
    }
    const isShiftRunning = inWellDungeon
      ? !this.player.isOverweight &&
        (this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight')) &&
        Math.abs(lateralMoveAxis) > 0 &&
        this.player.isGrounded
      : !this.player.isOverweight && (this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight')) && this.player.isMoving;
    const isSafeZone =
      (!inWellDungeon && this.world.isSafeZone(this.player.tileX, this.player.tileY)) ||
      !!insideHouse ||
      inAirPocket;
    const tutDrain = this.tutorialManager.getDrainMultiplier();

    const depthDrainMult = inWellDungeon ? 1 + Math.max(0, this.player.dungeonFloor - 1) * 0.03 : 1.0;
    const oxygenDrainMult =
      depthDrainMult *
      (this.player.isSwimming ? 1.35 : 1.0) *
      Math.max(0.55, 1 - (this.player.abyssUpgrades.oxygenTankTier || 0) * 0.1);

    const wellIdBeforeSurvival = this.player.activeWellId;

    // Sobrevivência (em tempo local 1x, incluindo Oxigênio com escala por profundidade em O Poço)
    this.player.survival.update(
      dt,
      isShiftRunning,
      isSafeZone,
      tempModifier,
      (dmg, reason) => {
        this.addLog(`Você sofreu ${dmg} de dano por ${reason}!`, 'death');
        this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.2, `-${dmg}`, '#dc2626', this.worldTimeSec);
        this.damageFlashIntensity = Math.min(1, Math.max(this.damageFlashIntensity, 0.45));
        if (!this.reducedMotion) {
          this.renderer.triggerScreenShake?.(3.2, 0.14);
        }
        if (this.player.survival.hp <= 0) {
          this.combatManager.handlePlayerDeath(
            this.player,
            null,
            this.combatManager.combatNowSec,
            this.addLog.bind(this),
            this.world,
            this.mobManager,
            reason
          );
          if (this.player.dungeonFloor === 0) {
            this.harvestingManager.resetWellOxygenMushrooms(wellIdBeforeSurvival || undefined);
            this.isGrappleMode = false;
            this.renderer.cameraX = (this.player.renderX + 0.5) * WORLD_CONFIG.tileSize;
            this.renderer.cameraY = (this.player.renderY + 0.5) * WORLD_CONFIG.tileSize;
            this.renderer.snapCamera?.(this.player);
            this.saveGame('system');
            this.emitState();
          }
        }
      },
      isNearFire || !!insideHouse,
      biomeInfo.staminaDrainMult * tutDrain * weatherSnap.staminaDrainMult * this.ecosystemManager.getStaminaDrainMultiplier(),
      tutDrain,
      biomeInfo.mpRegenMult,
      inWellDungeon,
      inAirPocket,
      oxygenDrainMult
    );

    if (inWellDungeon && inAirPocket && prevOxygen < this.player.survival.maxOxygen - 0.5) {
      this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.5, '🫧 O₂ 100% (SEGURO)', '#38bdf8', this.worldTimeSec);
      if (prevOxygen < this.player.survival.maxOxygen * 0.85) {
        this.o2RestoredFlashUntilSec = this.gameTime + 1.1;
        SoundManager.playAirPocketRelief();
        this.combatManager.spawnSparks(this.player.renderX + 0.5, this.player.renderY + 0.3, '#38bdf8', 10, this.combatManager.combatNowSec);
      }
    }

    // B.5: Som de respiração ofegante quando O2 < 30% (não toca dentro de Bolsão de Ar)
    const o2Ratio = this.player.survival.oxygen / Math.max(1, this.player.survival.maxOxygen);
    if (inWellDungeon && !inAirPocket && o2Ratio < 0.3) {
      this.lowO2BreathAccumSec += dt;
      const intervalSec = this.player.survival.oxygen <= 0 ? 0.85 : 1.35;
      if (this.lowO2BreathAccumSec >= intervalSec) {
        this.lowO2BreathAccumSec = 0;
        const severity = Math.min(1, Math.max(0.2, 1 - o2Ratio / 0.3));
        SoundManager.playGaspBreath(severity);
      }
    } else {
      this.lowO2BreathAccumSec = 0;
    }

    // Patch 5.3 Etapa 4: Batimento cardíaco sutil quando HP < 25%
    const hpRatio = this.player.survival.hp / Math.max(1, this.player.survival.maxHp);
    if (this.player.survival.hp > 0 && hpRatio < 0.25) {
      this.lowHpHeartbeatAccumSec += dt;
      const hbInterval = hpRatio < 0.12 ? 1.05 : 1.45;
      if (this.lowHpHeartbeatAccumSec >= hbInterval) {
        this.lowHpHeartbeatAccumSec = 0;
        SoundManager.playLowHpHeartbeat();
      }
    } else {
      this.lowHpHeartbeatAccumSec = 0;
    }

    if (treeBonuses.mpRegenPerSec > 0 && this.player.survival.mp < this.player.survival.maxMp) {
      this.player.survival.mp = Math.min(
        this.player.survival.maxMp,
        this.player.survival.mp + treeBonuses.mpRegenPerSec * dt
      );
    }
    if (isShiftRunning && treeBonuses.staminaSaveMult > 0) {
      this.player.survival.stamina = Math.min(
        this.player.survival.maxStamina,
        this.player.survival.stamina + dt * 4 * treeBonuses.staminaSaveMult
      );
    }

    const weatherSpeedMult = insideHouse ? 1.0 : weatherSnap.speedMult;
    const runSpeedBonus =
      (1 + (this.player.tempRunUpgrades?.bonusSpeed || 0)) *
      (1 + (this.player.progression.draftBonuses?.moveSpeedBonus || 0));
    const totalSpeedMult = biomeInfo.speedMultiplier * weatherSpeedMult * runSpeedBonus * treeBonuses.moveSpeedMult;
    if (inWellDungeon && this.player.activeWellId) {
      const wellId = this.player.activeWellId;
      const floor = this.player.dungeonFloor;
      const lateralClimbAxis =
        (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown') ? 1 : 0) -
        (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp') ? 1 : 0);
      this.player.updateLateralPhysics(
        dt,
        lateralMoveAxis,
        isShiftRunning,
        (tx, ty) => this.world.wellDungeon.isSolidBlock(wellId, floor, tx, ty),
        totalSpeedMult,
        lateralClimbAxis,
        (tx, ty) => this.world.wellDungeon.isRopeAt(wellId, floor, tx, ty),
        (tx, ty) => this.world.wellDungeon.isUpdraftAt(wellId, floor, tx, ty),
        (tx, ty) => this.world.wellDungeon.isWaterAt(wellId, floor, tx, ty),
        (tx, ty) => this.world.wellDungeon.isSlipperyAt(wellId, floor, tx, ty),
        (tx, ty) => this.world.wellDungeon.isOneWayPlatform(wellId, floor, tx, ty),
        (fallTiles) => {
          const fallDamage = Math.max(4, Math.round((fallTiles - 4) * 7));
          this.player.survival.takeDamage(fallDamage);
          SoundManager.playHit();
          this.combatManager.addFloatingText(
            this.player.renderX + 0.5,
            this.player.renderY - 0.3,
            `-${fallDamage} QUEDA (${fallTiles.toFixed(1)}m)`,
            '#ef4444',
            this.worldTimeSec
          );
          this.addLog(
            `💥 Queda de ${fallTiles.toFixed(1)} blocos (>4)! Você sofreu ${fallDamage} de dano de queda.`,
            'death'
          );
          if (this.player.survival.hp <= 0) {
            this.combatManager.handlePlayerDeath(
              this.player,
              null,
              this.combatManager.combatNowSec,
              this.addLog.bind(this),
              this.world,
              this.mobManager,
              'queda em O Poço'
            );
            if (this.player.dungeonFloor === 0) {
              this.harvestingManager.resetWellOxygenMushrooms(wellId);
              this.isGrappleMode = false;
              this.renderer.cameraX = (this.player.renderX + 0.5) * WORLD_CONFIG.tileSize;
              this.renderer.cameraY = (this.player.renderY + 0.5) * WORLD_CONFIG.tileSize;
              this.renderer.snapCamera?.(this.player);
              this.saveGame('system');
              this.emitState();
            }
          }
        },
        (tx, ty) => this.world.wellDungeon.isWaterfallAt(wellId, floor, tx, ty)
      );
      if (this.player.isGrounded) {
        const footTileX = Math.floor(this.player.renderX + 0.5);
        const footTileY = Math.floor(this.player.renderY + 1.04);
        if (
          this.world.wellDungeon.triggerCrumble(
            wellId,
            floor,
            footTileX,
            footTileY,
            this.player.abyssUpgrades.gripTier || 0
          )
        ) {
          this.world.visualVersion++;
          this.combatManager.addFloatingText(footTileX + 0.5, footTileY - 0.3, '🔥 RACHANDO!', '#ea580c', this.worldTimeSec);
        }
      }
      if (this.world.wellDungeon.tickCrumblingPlatforms(dt)) {
        this.world.visualVersion++;
      }
      if (this.world.wellDungeon.tickFrozenTiles(dt)) {
        this.world.visualVersion++;
      }

      // Patch 5.5 (TAREFA 8): Colisão com Espinhos e Estalactites no Poço
      if (this.dungeonHazardCooldownSec > 0) {
        this.dungeonHazardCooldownSec = Math.max(0, this.dungeonHazardCooldownSec - dt);
      }
      const pCenterTileX = Math.floor(this.player.renderX + 0.5);
      const pBodyTileY = Math.floor(this.player.renderY + 0.55);
      const pFeetTileY = Math.floor(this.player.renderY + 0.92);

      const applyDungeonHazardDamage = (rawDmg: number, label: string, causeText: string, knockVy: number) => {
        const dmg = Math.max(4, Math.round(rawDmg));
        this.player.survival.takeDamage(dmg);
        this.dungeonHazardCooldownSec = 0.85;
        this.damageFlashIntensity = Math.min(1, Math.max(this.damageFlashIntensity, 0.72));
        this.player.vy = Math.min(this.player.vy, knockVy);
        this.player.isGrounded = false;
        SoundManager.playHit();
        this.combatManager.addFloatingText(
          this.player.renderX + 0.5,
          this.player.renderY - 0.35,
          `-${dmg} ${label}`,
          '#ef4444',
          this.worldTimeSec
        );
        this.addLog(`⚠️ ${causeText} (-${dmg} HP).`, 'combat');
        if (this.player.survival.hp <= 0) {
          this.combatManager.handlePlayerDeath(
            this.player,
            null,
            this.combatManager.combatNowSec,
            this.addLog.bind(this),
            this.world,
            this.mobManager,
            causeText
          );
          if (this.player.dungeonFloor === 0) {
            this.harvestingManager.resetWellOxygenMushrooms(wellId);
            this.isGrappleMode = false;
            this.renderer.cameraX = (this.player.renderX + 0.5) * WORLD_CONFIG.tileSize;
            this.renderer.cameraY = (this.player.renderY + 0.5) * WORLD_CONFIG.tileSize;
            this.renderer.snapCamera?.(this.player);
            this.saveGame('system');
            this.emitState();
          }
        }
      };

      // 1) Dano por colisão em Espinhos (DUNGEON_SPIKES)
      if (
        this.dungeonHazardCooldownSec <= 0 &&
        (this.world.wellDungeon.isSpikesAt(wellId, floor, pCenterTileX, pFeetTileY) ||
          this.world.wellDungeon.isSpikesAt(wellId, floor, pCenterTileX, pBodyTileY))
      ) {
        const spikeDmg = 8 + Math.floor(floor * 0.45);
        applyDungeonHazardDamage(spikeDmg, 'ESPINHOS!', 'Espinhos abissais no Poço', -8.2);
      }

      // 2) Gatilho e colisão de Estalactites (DUNGEON_STALACTITE)
      const stalTrigger = this.world.wellDungeon.checkAndTriggerStalactites(
        wellId,
        floor,
        this.player.renderX,
        this.player.renderY
      );
      if (stalTrigger.triggered) {
        this.combatManager.addFloatingText(
          stalTrigger.x + 0.5,
          stalTrigger.y + 0.2,
          '🪨 ESTALACTITE!',
          '#f59e0b',
          this.worldTimeSec
        );
      }
      const stalTick = this.world.wellDungeon.tickFallingStalactites(
        dt,
        wellId,
        floor,
        this.player.renderX,
        this.player.renderY
      );
      if (stalTick.changedVisual) {
        this.world.visualVersion++;
      }
      if (stalTick.playerHit && this.dungeonHazardCooldownSec <= 0) {
        const stalDmg = 12 + Math.floor(floor * 0.6);
        applyDungeonHazardDamage(stalDmg, 'ESTALACTITE!', 'Impacto de estalactite no Poço', -5.5);
      }

      if (this.player.inUpdraft) {
        this.player.survival.restoreOxygen(14 * dt);
      }

      // Patch 5.5 (TAREFA 9): Empurrão de Gêiseres/Rios Subterrâneos e Dano de Gás Tóxico
      const dungeonBiome = getDungeonBiomeForFloor(floor);
      if (this.geyserFeedbackCooldownSec > 0) {
        this.geyserFeedbackCooldownSec = Math.max(0, this.geyserFeedbackCooldownSec - dt);
      }

      // 3) Empurrão de Gêiseres (erupções cíclicas em colunas de corrente ascendente / gêiseres térmicos)
      if (this.player.inUpdraft && !this.player.isGrappleLatched) {
        const geyserPhase = (this.worldTimeSec + Math.abs(pCenterTileX) * 0.45) % 4.4;
        const isThermalBiome =
          dungeonBiome.id === 'poco_vulcao' ||
          dungeonBiome.id === 'poco_rubi' ||
          dungeonBiome.id === 'poco_coracao';
        if (geyserPhase < 2.2) {
          const geyserAccel = isThermalBiome ? 42 : 30;
          const maxUpSpeed = isThermalBiome ? -16.2 : -13.5;
          this.player.vy = Math.max(maxUpSpeed, this.player.vy - geyserAccel * dt);
          this.player.isGrounded = false;
          if (this.geyserFeedbackCooldownSec <= 0) {
            this.geyserFeedbackCooldownSec = 2.4;
            this.combatManager.addFloatingText(
              this.player.renderX + 0.5,
              this.player.renderY - 0.4,
              isThermalBiome ? '🌋 GÊISER TÉRMICO!' : '💨 GÊISER!',
              isThermalBiome ? '#fb923c' : '#38bdf8',
              this.worldTimeSec
            );
          }
        }
      }

      // 4) Correnteza / Empurrão de Rios e Cachoeiras Subterrâneas
      const tileAtBody = this.world.wellDungeon.getTile(wellId, floor, pCenterTileX, pBodyTileY);
      const tileAtFeet = this.world.wellDungeon.getTile(wellId, floor, pCenterTileX, pFeetTileY);
      const inWaterfall = tileAtBody === TileType.WATERFALL || tileAtFeet === TileType.WATERFALL;
      const inRiverWater =
        this.player.isSwimming ||
        tileAtBody === TileType.WATER ||
        tileAtBody === TileType.DEEP_WATER ||
        tileAtFeet === TileType.WATER ||
        tileAtFeet === TileType.DEEP_WATER;

      if ((inWaterfall || inRiverWater) && !this.player.isGrappleLatched) {
        const tierIndex = Math.floor(Math.max(0, pBodyTileY) / 10);
        const flowDir = (floor + tierIndex) % 2 === 0 ? 1 : -1;
        if (inWaterfall) {
          this.player.vy = Math.min(11.5, this.player.vy + 15.0 * dt);
          this.player.vx = Math.max(-7.5, Math.min(7.5, this.player.vx + flowDir * 5.8 * dt));
        } else {
          const isDeepCurrent = tileAtBody === TileType.DEEP_WATER || tileAtFeet === TileType.DEEP_WATER;
          const currentPush = isDeepCurrent ? 9.6 : 6.4;
          this.player.vx = Math.max(-8.0, Math.min(8.0, this.player.vx + flowDir * currentPush * dt));
        }
      }

      // 5) Dano de Gás Tóxico (bolsões de miasma em biomas tóxicos ou próximo a flora/lama tóxica)
      const nearAirPocket = this.world.wellDungeon.isNearAirPocket(
        wellId,
        floor,
        this.player.renderX,
        this.player.renderY,
        1
      );
      let inToxicGas = false;
      if (!nearAirPocket) {
        const isToxicBiome =
          dungeonBiome.id === 'poco_pantano' ||
          dungeonBiome.id === 'poco_cripta' ||
          dungeonBiome.id === 'poco_coracao';
        const inLowPocket = pFeetTileY >= 12 && pFeetTileY % 10 >= 8 && !inRiverWater;
        if (isToxicBiome && inLowPocket) {
          inToxicGas = true;
        } else {
          for (let ox = -1; ox <= 1 && !inToxicGas; ox++) {
            for (let oy = -1; oy <= 1; oy++) {
              const nt = this.world.wellDungeon.getTile(wellId, floor, pCenterTileX + ox, pFeetTileY + oy);
              if (nt === TileType.TOXIC_HERB || nt === TileType.SWAMP_MUD) {
                inToxicGas = true;
                break;
              }
            }
          }
        }
      }

      if (inToxicGas) {
        this.toxicGasTickAccumSec += dt;
        if (this.toxicGasTickAccumSec >= 1.15) {
          this.toxicGasTickAccumSec = 0;
          const filterTier = this.player.abyssUpgrades.oxygenTankTier || 0;
          const gasDmg = Math.max(2, Math.round((5 + Math.floor(floor * 0.25)) * (filterTier >= 2 ? 0.65 : 1)));
          const o2Drain = filterTier >= 2 ? 3.5 : 6.5;
          this.player.survival.takeDamage(gasDmg);
          this.player.survival.oxygen = Math.max(0, this.player.survival.oxygen - o2Drain);
          this.damageFlashIntensity = Math.min(1, Math.max(this.damageFlashIntensity, 0.45));
          SoundManager.playHit();
          this.combatManager.addFloatingText(
            this.player.renderX + 0.5,
            this.player.renderY - 0.45,
            `-${gasDmg} ☠️ GÁS TÓXICO`,
            '#84cc16',
            this.worldTimeSec
          );
          this.addLog(`☠️ Nuvem de Gás Tóxico no Poço! (-${gasDmg} HP, -${Math.round(o2Drain)} O₂)`, 'combat');
          if (this.player.survival.hp <= 0) {
            this.combatManager.handlePlayerDeath(
              this.player,
              null,
              this.combatManager.combatNowSec,
              this.addLog.bind(this),
              this.world,
              this.mobManager,
              'intoxicação por gás tóxico no Poço'
            );
            if (this.player.dungeonFloor === 0) {
              this.harvestingManager.resetWellOxygenMushrooms(wellId);
              this.isGrappleMode = false;
              this.renderer.cameraX = (this.player.renderX + 0.5) * WORLD_CONFIG.tileSize;
              this.renderer.cameraY = (this.player.renderY + 0.5) * WORLD_CONFIG.tileSize;
              this.renderer.snapCamera?.(this.player);
              this.saveGame('system');
              this.emitState();
            }
          }
        }
      } else {
        this.toxicGasTickAccumSec = 0;
      }
    } else {
      this.toxicGasTickAccumSec = 0;
      if (
        this.world.wellDungeon.crumblingPlatforms.size > 0 ||
        this.world.wellDungeon.frozenFloorTiles.size > 0
      ) {
        this.world.wellDungeon.clearFloorTransientEffects();
      }
      this.player.isSwimming = false;
      this.player.isOnIce = false;
      this.player.update(dt, isShiftRunning, totalSpeedMult);
      if (!this.player.isMoving && this.player.dungeonFloor === 0) {
        this.checkZLevelTransitions();
      }
    }

    if (this.tutorialManager.status === 'skipped' && this.player.survival.level >= 4) {
      if (this.tutorialManager.checkRedemption(this.player, this, false)) {
        this.saveGame();
      }
    }

    this.achievementCheckAccumSec += dt;
    if (this.achievementCheckAccumSec >= 1.5) {
      this.achievementCheckAccumSec = 0;
      this.evaluateAchievements();
    }

    if (!inWellDungeon) {
      const curCx = Math.floor(this.player.tileX / 100);
      const curCy = Math.floor(this.player.tileY / 100);
      const chunkKey = `${curCx},${curCy}`;
      if (chunkKey !== this.lastChunkKey) {
        this.lastChunkKey = chunkKey;
        this.mobManager.ensureBiomeBossForChunk(curCx, curCy, this.world, this.mapManager);
        if (this.player.z === 0 && biomeInfo.id !== 'porto_seguro_haven') {
          this.addLog(`${biomeInfo.icon} Bioma: ${biomeInfo.name} — ${biomeInfo.hazardText}`, 'info');
        }
      }

      const newlyDiscovered = this.world.settlementManager.checkDiscovery(this.player.tileX, this.player.tileY, this.player.z);
      if (newlyDiscovered) {
        const faction = FACTIONS[newlyDiscovered.factionId];
        this.addLog(`★ DESCOBERTA: Você encontrou ${newlyDiscovered.name} (${faction?.shortName || 'Neutro'})!`, 'info');
        SoundManager.playLevelUp();
        this.saveGame();
      }
      const nearProcWell = this.world.wellDungeon.findWellNear(this.player.tileX, this.player.tileY, 14);
      if (nearProcWell && nearProcWell.id !== 'well_1_0') {
        this.world.settlementManager.registerProceduralRimVillage(nearProcWell);
        this.npcManager.registerRimCampMerchant(nearProcWell);
      }

      const inWilderness = !this.world.isSafeZone(this.player.tileX, this.player.tileY) && (this.player.buildingFloor ?? 0) === 0;
      const roadCheck = this.world.isOnRoad(this.player.tileX, this.player.tileY);
      if (this.caravanManager.tickAmbush(overworldDt, inWilderness, roadCheck.onRoad)) {
        const banditType = (this.player.tileX > 100 && this.player.tileY > 100)
          ? 'desert_outlaw'
          : (this.player.tileX < 0 ? 'corsair_renegade' : 'bandit_raider');
        const offsets = [[-3, -3], [4, -2], [2, 4]];
        for (const [ox, oy] of offsets) {
          const bx = this.player.tileX + ox;
          const by = this.player.tileY + oy;
          const mob = this.mobManager.createMob(banditType, bx, by, this.player.z);
          if (mob) {
            mob.isAggro = true;
          }
        }
        SoundManager.playHit();
        this.combatManager.addFloatingText(this.player.tileX + 0.5, this.player.renderY - 0.5, '⚔ EMBOSCADA DE SALTEADORES!', '#ef4444', this.worldTimeSec);
        this.addLog(`⚔ EMBOSCADA NA ROTA! Salteadores avistaram sua carga e cercaram a caravana! Prepare-se para lutar!`, 'combat');
        this.caravanManager.damageCargo(10);
      }
    } else if (this.player.activeWellId) {
      this.mobManager.ensureDungeonFloorMobs(this.world, this.player.activeWellId, this.player.dungeonFloor);
      // E.3: Emboscada abissal em escoltas de caravana destinadas a andares do Poço não-pacificados
      if (
        this.caravanManager.activeContract?.contract.destDungeonFloor &&
        !this.world.wellDungeon.isPacified(this.player.activeWellId) &&
        this.caravanManager.tickAmbush(overworldDt, true, false)
      ) {
        const offsets = [[-2, 0], [2, 0], [0, 2]];
        let spawnedAmbush = 0;
        for (const [ox, oy] of offsets) {
          if (spawnedAmbush >= 2) break;
          const bx = this.player.tileX + ox;
          const by = this.player.tileY + oy;
          if (!this.world.wellDungeon.isWalkable(this.player.activeWellId, this.player.dungeonFloor, bx, by)) continue;
          const raider = this.mobManager.createMob('abyss_crawler', bx, by, 0, {
            wellId: this.player.activeWellId,
            dungeonFloor: this.player.dungeonFloor,
          });
          if (raider) {
            raider.isAggro = true;
            spawnedAmbush++;
          }
        }
        if (spawnedAmbush > 0) {
          SoundManager.playHit();
          this.combatManager.addFloatingText(this.player.tileX + 0.5, this.player.renderY - 0.5, '⚔ EMBOSCADA ABISSAL!', '#ef4444', this.worldTimeSec);
          this.addLog('⚔ Rastejantes do Abismo emboscaram sua caravana subterrânea!', 'combat');
          this.caravanManager.damageCargo(8);
        }
      }
      if (
        this.world.wellDungeon.isPlayerInsideArena(
          this.player.activeWellId,
          this.player.dungeonFloor,
          this.player.tileX,
          this.player.tileY
        ) &&
        !this.world.wellDungeon.isArenaCleared(this.player.activeWellId, this.player.dungeonFloor) &&
        !this.world.wellDungeon.isPacified(this.player.activeWellId)
      ) {
        const lockedNow = this.world.wellDungeon.lockArena(this.player.activeWellId, this.player.dungeonFloor);
        if (lockedNow) {
          this.world.visualVersion++;
          SoundManager.playHit();
          this.combatManager.addFloatingText(
            this.player.renderX + 0.5,
            this.player.renderY - 0.5,
            '🔒 ARENA TRANCADA!',
            '#ef4444',
            this.worldTimeSec
          );
          this.addLog(
            `🔒 Portões da Arena do Andar ${this.player.dungeonFloor} selados! Derrote o Boss para destrancar a saída.`,
            'combat'
          );
          for (const m of this.mobManager.mobs.values()) {
            if (
              m.isArenaBoss &&
              m.wellId === this.player.activeWellId &&
              m.dungeonFloor === this.player.dungeonFloor &&
              m.currentHp > 0
            ) {
              m.isAggro = true;
            }
          }
        }
      }
      // Patch 5.5 (TAREFA 13): Máquina de estados do Boss de Arena (fases 1-3 e alteração dinâmica do terreno)
      this.updateArenaBossStateMachine(dt, this.player.activeWellId, this.player.dungeonFloor);
    }

    // Mobs ativos na dimensão atual (D.5 iluminação por bioma governa ciclo diurno/noturno no Poço)
    this.mobManager.update(
      dt,
      this.world,
      this.player,
      effectivePeriodId,
      this.worldTimeSec,
      weatherSnap.aggroRangeMult,
      this.ecosystemManager
    );

    // Mercenários contratados acompanham o jogador e lutam no Overworld e em O Poço lateral
    this.mercenaryManager.update(
      dt,
      this.player,
      this.world,
      this.mobManager,
      this.combatManager,
      this.worldTimeSec,
      this.addLog.bind(this)
    );

    // Combate local em velocidade 1x (não desacelera dentro da bolha temporal 1/3x)
    const wasInWellBeforeCombat = this.player.dungeonFloor > 0 && !!this.player.activeWellId;
    const isShieldWallActive = this.skillManager.isShieldWallActive(this.combatManager.combatNowSec);
    const wellIdBeforeCombat = this.player.activeWellId;
    this.combatManager.update(
      dt,
      this.combatManager.combatNowSec,
      this.player,
      this.mobManager,
      this.addLog.bind(this),
      isNight,
      isShieldWallActive,
      this.world,
      treeBonuses
    );
    if (wasInWellBeforeCombat && this.player.dungeonFloor === 0) {
      this.harvestingManager.resetWellOxygenMushrooms(wellIdBeforeCombat || undefined);
      this.isGrappleMode = false;
      this.mercenaryManager.syncWithPlayerDimension(this.player);
      this.renderer.cameraX = (this.player.renderX + 0.5) * WORLD_CONFIG.tileSize;
      this.renderer.cameraY = (this.player.renderY + 0.5) * WORLD_CONFIG.tileSize;
      this.renderer.snapCamera?.(this.player);
      this.emitState();
    }

    // D.4: Invasões periódicas em cidades próximas a Poços abertos/não-pacificados sem guardas/muralhas
    this.cityDefenseTimerSec += overworldDt;
    if (this.cityDefenseTimerSec >= 50) {
      this.cityDefenseTimerSec = 0;
      this.tickCityDefenses();
    }

    /* PATCH 5.0 ETAPA A.4: Automação Industrial desativada via comentário
    this.buildingManager.updateAutomation(
      overworldDt,
      this.world,
      this.player,
      currentPeriod.id,
      treeBonuses,
      this.addLog.bind(this)
    );
    */

    // Coleta, Agricultura, Comércio diário, Poços pacificados e Rotinas avançam com overworldDt (1/3x quando no Poço)
    const passiveEvents = this.world.wellDungeon.tickPassiveFarms(overworldDt);
    for (const pev of passiveEvents) {
      const w = this.world.wellDungeon.getWellById(pev.wellId);
      this.addLog(
        `💎 ${w?.name || 'Poço Pacificado'} condensou +1x Núcleo Etéreo (${pev.newStock}/${MAX_PASSIVE_WELL_RARE_STOCK}).`,
        'harvest'
      );
    }
    this.factionManager.tickDungeonContests(overworldDt, this.world.wellDungeon.pacifiedWellIds);
    this.harvestingManager.update(this.worldTimeSec);
    this.farmingManager.update(
      overworldDt,
      weatherSnap.cropGrowthMult * this.ecosystemManager.getCropGrowthMultiplier(),
      (x, y) => this.ecosystemManager.getSoilGrowthMultiplier(x, y)
    );
    this.npcManager.update(
      overworldDt,
      this.player.tileX,
      this.player.tileY,
      this.player.z,
      this.totalTimeSec,
      currentPeriod.name,
      this.player.survival.temperature,
      (fId) => this.factionManager.getReputation(fId),
      this.world,
      (x, y) => this.buildingManager.isStructureSolid(x, y),
      weatherSnap.type,
      this.player.activeWellId,
      this.player.dungeonFloor,
      (x, y, z) =>
        this.ambientNpcManager.isTileOccupied(x, y, z, this.player.activeWellId, this.player.dungeonFloor)
    );
    this.ambientSyncAccumSec += overworldDt;
    if (this.ambientSyncAccumSec >= 2.0) {
      this.ambientSyncAccumSec = 0;
      this.ambientNpcManager.syncDiscoveredSettlements(this.world);
    }
    this.ambientNpcManager.update(
      overworldDt,
      this.player.tileX,
      this.player.tileY,
      this.player.z,
      this.totalTimeSec,
      currentPeriod.name,
      weatherSnap.type,
      this.world,
      (x, y) => this.buildingManager.isStructureSolid(x, y),
      this.player.activeWellId,
      this.player.dungeonFloor,
      (x, y, z) =>
        this.npcManager.isNpcSolid(x, y, z, this.player.activeWellId, this.player.dungeonFloor)
    );
    const curDay = Math.floor(this.totalTimeSec / WORLD_CONFIG.cycleDurationSec) + 1;
    this.npcManager.checkDailyRestock(curDay);
    if (curDay !== this.lastNotifiedDay) {
      this.lastNotifiedDay = curDay;
      const diplomacyNews = this.factionManager.simulateDailyDiplomacy(curDay);
      if (diplomacyNews) {
        this.addLog(diplomacyNews, 'info');
      }
      const settlementNews = this.world.settlementManager.advanceDailyGrowth(curDay);
      for (const news of settlementNews) {
        this.addLog(news, 'info');
      }
    }
  }

  /**
   * Patch 5.5 (TAREFA 13): Restaura alterações temporárias de terreno criadas pelo Boss de Arena.
   */
  private resetArenaBossTerrain(wellId: string, floor: number) {
    if (this.arenaBossMachine.alteredTiles.length > 0 && wellId && floor > 0) {
      const layout = this.world.wellDungeon.getFloorLayout(wellId, floor);
      for (let i = this.arenaBossMachine.alteredTiles.length - 1; i >= 0; i--) {
        const entry = this.arenaBossMachine.alteredTiles[i];
        const key = `${entry.x},${entry.y}`;
        if (entry.prevTile === undefined) {
          layout.tiles.delete(key);
        } else {
          layout.tiles.set(key, entry.prevTile);
        }
      }
      this.world.visualVersion++;
    }
    this.arenaBossMachine.mobUid = null;
    this.arenaBossMachine.phase = 1;
    this.arenaBossMachine.state = 'IDLE';
    this.arenaBossMachine.stateTimerSec = 0;
    this.arenaBossMachine.terrainCooldownSec = 6.0;
    this.arenaBossMachine.barrageToggle = false;
    this.arenaBossMachine.alteredTiles = [];
  }

  /**
   * Patch 5.5 (TAREFA 13): Máquina de estados de Bosses de Arena (2-3 fases por HP + alteração do terreno).
   */
  private updateArenaBossStateMachine(dt: number, wellId: string | null, floor: number) {
    if (!wellId || floor <= 0 || !this.world.wellDungeon.isArenaFloor(floor)) {
      if (this.arenaBossMachine.mobUid !== null) {
        this.arenaBossMachine.mobUid = null;
        this.arenaBossMachine.state = 'IDLE';
        this.arenaBossMachine.phase = 1;
        this.arenaBossMachine.alteredTiles = [];
      }
      return;
    }

    let boss: import('./mobs').MobInstance | null = null;
    for (const m of this.mobManager.mobs.values()) {
      if (m.isArenaBoss && m.wellId === wellId && m.dungeonFloor === floor && m.currentHp > 0) {
        boss = m;
        break;
      }
    }
    if (!boss) {
      if (this.arenaBossMachine.mobUid !== null) {
        this.resetArenaBossTerrain(wellId, floor);
      }
      return;
    }

    const layout = this.world.wellDungeon.getFloorLayout(wellId, floor);
    const bounds = layout.arenaBounds;
    if (!bounds) return;

    const arenaLocked = this.world.wellDungeon.isArenaLocked(wellId, floor);
    if (!arenaLocked && !boss.isAggro) {
      if (this.arenaBossMachine.state !== 'IDLE') {
        this.resetArenaBossTerrain(wellId, floor);
      }
      return;
    }

    if (this.arenaBossMachine.mobUid !== boss.uid) {
      this.arenaBossMachine.mobUid = boss.uid;
      this.arenaBossMachine.phase = 1;
      this.arenaBossMachine.state = 'STALK';
      this.arenaBossMachine.terrainCooldownSec = 5.5;
      this.arenaBossMachine.stateTimerSec = 0;
      this.arenaBossMachine.barrageToggle = false;
    }

    // Cálculo de Fase (1 -> 2 -> 3) baseado no percentual de HP do Boss
    const hpRatio = boss.currentHp / Math.max(1, boss.def.maxHp);
    const desiredPhase: 1 | 2 | 3 = hpRatio <= 0.33 ? 3 : hpRatio <= 0.66 ? 2 : 1;
    if (desiredPhase > this.arenaBossMachine.phase) {
      this.arenaBossMachine.phase = desiredPhase;
      boss.bossPhase = desiredPhase;
      if (desiredPhase === 2) {
        this.combatManager.addFloatingText(
          boss.renderX + 0.5,
          boss.renderY - 0.7,
          '⚡ FASE 2 — TERRENO INSTÁVEL!',
          '#f59e0b',
          this.worldTimeSec
        );
        this.addLog(`⚡ ${boss.def.name} entrou na FASE 2 e começou a remodelar a arena!`, 'combat');
      } else if (desiredPhase === 3) {
        boss.enraged = true;
        this.combatManager.addFloatingText(
          boss.renderX + 0.5,
          boss.renderY - 0.8,
          '🔥 FASE 3 — COLAPSO DA ARENA!',
          '#ef4444',
          this.worldTimeSec
        );
        this.addLog(`🔥 ${boss.def.name} entrou na FASE 3 (ENFURECIDO)! A arena está entrando em colapso!`, 'combat');
      }
      SoundManager.playHit();
      // Força alteração de terreno imediata na transição de fase
      this.arenaBossMachine.state = 'TELEGRAPH';
      this.arenaBossMachine.stateTimerSec = 0.75;
      boss.telegraphStartWorldSec = this.worldTimeSec;
      boss.telegraphDurationSec = 0.75;
      boss.telegraphUntilSec = this.worldTimeSec + 0.75;
      boss.telegraphX = boss.tileX;
      boss.telegraphY = boss.tileY;
      boss.telegraphRadius = desiredPhase === 3 ? 3.2 : 2.4;
      boss.telegraphColor = desiredPhase === 3 ? '#ef4444' : '#f59e0b';
      return;
    }

    const recordAndSetTile = (tx: number, ty: number, tile: TileType) => {
      const bossGateX = layout.bossGate?.x ?? bounds.maxX;
      if (tx <= bounds.minX || tx >= bossGateX || ty <= bounds.minY || ty >= bounds.maxY) return;
      const key = `${tx},${ty}`;
      const cur = layout.tiles.get(key);
      if (
        cur === TileType.DUNGEON_ARENA_GATE ||
        cur === TileType.DUNGEON_STAIRS_DOWN ||
        cur === TileType.DUNGEON_TELEPORT ||
        cur === TileType.DUNGEON_BEDROCK
      ) {
        return;
      }
      if (!this.arenaBossMachine.alteredTiles.some((t) => t.x === tx && t.y === ty)) {
        this.arenaBossMachine.alteredTiles.push({ x: tx, y: ty, prevTile: cur });
      }
      layout.tiles.set(key, tile);
    };

    const biomeId = layout.biome.id;
    const bossGateX = layout.bossGate?.x ?? bounds.maxX;
    const arenaFloorY = bounds.maxY - 1;
    const arenaCeilY = bounds.minY + 1;

    switch (this.arenaBossMachine.state) {
      case 'IDLE': {
        this.arenaBossMachine.state = 'STALK';
        this.arenaBossMachine.terrainCooldownSec = 5.0;
        break;
      }

      case 'STALK': {
        this.arenaBossMachine.terrainCooldownSec -= dt;
        if (this.arenaBossMachine.terrainCooldownSec <= 0) {
          this.arenaBossMachine.state = 'TELEGRAPH';
          this.arenaBossMachine.stateTimerSec = this.arenaBossMachine.phase === 3 ? 0.65 : 0.85;
          boss.telegraphStartWorldSec = this.worldTimeSec;
          boss.telegraphDurationSec = this.arenaBossMachine.stateTimerSec;
          boss.telegraphUntilSec = this.worldTimeSec + this.arenaBossMachine.stateTimerSec;
          boss.telegraphX = boss.tileX;
          boss.telegraphY = boss.tileY;
          boss.telegraphRadius = this.arenaBossMachine.phase === 3 ? 3.0 : 2.2;
          boss.telegraphColor =
            biomeId === 'poco_tundra' || biomeId === 'poco_cristal'
              ? '#38bdf8'
              : biomeId === 'poco_vulcao' || biomeId === 'poco_rubi'
              ? '#f97316'
              : '#a855f7';
          this.combatManager.addFloatingText(
            boss.renderX + 0.5,
            boss.renderY - 0.55,
            this.arenaBossMachine.phase === 3 ? '🌋 RUPTURA ABISSAL!' : '🪨 ALTERANDO ARENA!',
            boss.telegraphColor,
            this.worldTimeSec
          );
        }
        break;
      }

      case 'TELEGRAPH': {
        this.arenaBossMachine.stateTimerSec -= dt;
        if (this.arenaBossMachine.stateTimerSec <= 0) {
          if (this.arenaBossMachine.phase === 3 && this.arenaBossMachine.barrageToggle) {
            this.arenaBossMachine.barrageToggle = false;
            this.arenaBossMachine.state = 'ENRAGE_BARRAGE';
          } else {
            this.arenaBossMachine.barrageToggle = true;
            this.arenaBossMachine.state = 'TERRAIN_ALTER';
          }
        }
        break;
      }

      case 'TERRAIN_ALTER': {
        const phase = this.arenaBossMachine.phase;
        const isFrost = biomeId === 'poco_tundra' || biomeId === 'poco_cristal';
        const isVolcanic = biomeId === 'poco_vulcao' || biomeId === 'poco_rubi' || biomeId === 'poco_coracao';

        // 1) Eleva plataformas táticas suspensas no meio da arena (permite esquivar do chão perigoso)
        const midY = bounds.maxY - 3;
        const leftPlatX = bounds.minX + 3;
        const rightPlatX = bossGateX - 5;
        for (let ox = 0; ox < 3; ox++) {
          recordAndSetTile(leftPlatX + ox, midY, isVolcanic && phase >= 2 ? TileType.DRY_LEAVES : TileType.DUNGEON_BRIDGE);
          if (phase >= 2) {
            recordAndSetTile(rightPlatX + ox, midY, isVolcanic ? TileType.DRY_LEAVES : TileType.DUNGEON_BRIDGE);
          }
        }

        // 2) Alteração de perigo no chão/teto conforme bioma e fase (evitando spawnar em cima do jogador)
        if (isFrost) {
          this.world.wellDungeon.freezeArenaZone(wellId, floor, boss.tileX, bounds.maxY, 4 + phase * 2, 8.5 + phase * 2);
        }
        if (isVolcanic) {
          // Gêiser térmico de escape nas bordas da arena + espinhos no solo
          const geyserX = phase % 2 === 0 ? bounds.minX + 2 : bossGateX - 2;
          for (let gy = arenaFloorY; gy >= bounds.maxY - 4; gy--) {
            recordAndSetTile(geyserX, gy, TileType.UPDRAFT);
          }
        }

        const hazardCount = phase === 1 ? 2 : phase === 2 ? 3 : 5;
        const usableWidth = Math.max(4, bossGateX - bounds.minX - 3);
        for (let h = 0; h < hazardCount; h++) {
          const hx = bounds.minX + 2 + ((Math.floor(this.worldTimeSec * 3) + h * 4 + phase * 2) % usableWidth);
          if (Math.abs(hx - this.player.tileX) >= 2 && Math.abs(hx - boss.tileX) >= 2) {
            recordAndSetTile(hx, arenaFloorY, TileType.DUNGEON_SPIKES);
          }
          if (phase >= 2) {
            const stX = bounds.minX + 2 + ((Math.floor(this.worldTimeSec * 5) + h * 3 + 1) % usableWidth);
            recordAndSetTile(stX, arenaCeilY, TileType.DUNGEON_STALACTITE);
          }
        }

        this.world.visualVersion++;
        SoundManager.playHit();
        this.arenaBossMachine.state = 'RECOVER';
        this.arenaBossMachine.stateTimerSec = phase === 3 ? 1.0 : 1.4;
        break;
      }

      case 'ENRAGE_BARRAGE': {
        // Fase 3: Rajada de 3 projéteis balísticos na direção do jogador
        const dirX = Math.sign(this.player.renderX - boss.renderX) || 1;
        const projDmg = Math.max(8, Math.round((boss.def.damage[0] + boss.def.damage[1]) * 0.45));
        const isFrost = biomeId === 'poco_tundra' || biomeId === 'poco_cristal';
        const angles = [-7.8, -5.2, -2.6];
        for (let k = 0; k < angles.length; k++) {
          this.combatManager.addGravityProjectile({
            kind: isFrost ? 'ice_shard' : 'fireball',
            x: boss.renderX + 0.5,
            y: boss.renderY + 0.25,
            vx: dirX * (6.8 + k * 2.1),
            vy: angles[k],
            gravity: 13.5,
            z: boss.z,
            color: isFrost ? '#38bdf8' : '#ef4444',
            nowSec: this.combatManager.combatNowSec,
            durationSec: 2.6,
            fromMob: true,
            damage: projDmg,
            wellId,
            dungeonFloor: floor,
            element: isFrost ? 'ice' : 'fire',
          });
        }
        this.combatManager.addFloatingText(
          boss.renderX + 0.5,
          boss.renderY - 0.65,
          '🔥 RAJADA DO GUARDIÃO!',
          '#ef4444',
          this.worldTimeSec
        );
        SoundManager.playHit();
        this.arenaBossMachine.state = 'RECOVER';
        this.arenaBossMachine.stateTimerSec = 1.15;
        break;
      }

      case 'RECOVER': {
        this.arenaBossMachine.stateTimerSec -= dt;
        if (this.arenaBossMachine.stateTimerSec <= 0) {
          this.arenaBossMachine.state = 'STALK';
          this.arenaBossMachine.terrainCooldownSec =
            this.arenaBossMachine.phase === 3 ? 4.2 : this.arenaBossMachine.phase === 2 ? 5.6 : 7.4;
        }
        break;
      }
    }
  }

  public getCurrentPeriod() {
    const curTime = this.worldTimeSec % WORLD_CONFIG.cycleDurationSec;
    for (const p of WORLD_CONFIG.periods) {
      if (curTime >= p.startSec && curTime < p.endSec) {
        return p;
      }
    }
    return WORLD_CONFIG.periods[0];
  }

  public getMaxWeight(): number {
    return this.player.progression.getMaxCarryWeight() + this.skillTree.computeBonuses().carryWeightBonus;
  }

  public isPlayerOverweight(): boolean {
    return this.player.getCurrentWeight() > this.getMaxWeight();
  }

  private warnOverweight() {
    if (this.totalTimeSec - this.lastOverweightWarnAt < 4.5) return;
    this.lastOverweightWarnAt = this.totalTimeSec;
    SoundManager.playHit();
    this.combatManager.addFloatingText(
      this.player.renderX + 0.5,
      this.player.renderY - 0.3,
      '⚖ SOBRECARREGADO!',
      '#f43f5e',
      this.worldTimeSec
    );
    this.addLog(
      '⚖ Sobrecarregado (>100% da carga)! Movimento reduzido em 80%; pulo e escalada bloqueados até aliviar a mochila [I].',
      'info'
    );
  }

  public discardInventoryItem(slotIndex: number, quantity: number = 1): boolean {
    const item = this.player.inventory[slotIndex];
    if (!item) return false;
    const qtyToDrop = Math.min(item.quantity, Math.max(1, Math.floor(quantity)));
    const def = ITEMS[item.itemId];
    const removed = this.player.removeFromSlot(slotIndex, qtyToDrop);
    if (!removed) return false;
    const wasOverweight = this.player.isOverweight;
    this.player.isOverweight = this.isPlayerOverweight();
    SoundManager.playClick();
    this.addLog(
      wasOverweight && !this.player.isOverweight
        ? `🗑 Descartou ${qtyToDrop}x ${def?.name || item.itemId}. ⚖ Carga liberada — movimento normal restaurado!`
        : `🗑 Você descartou ${qtyToDrop}x ${def?.name || item.itemId}.`,
      'info'
    );
    this.emitState();
    if (this.player.dungeonFloor === 0) {
      this.saveGame();
    }
    return true;
  }

  private processInput(dt: number) {
    if (this.player.dungeonFloor > 0 && !!this.player.activeWellId) return;
    if (this.player.isMoving) {
      this.npcBumpTimerSec = 0;
      this.npcBumpTargetKey = '';
      return;
    }

    this.player.isOverweight = this.isPlayerOverweight();
    let intendedDir: 'up' | 'down' | 'left' | 'right' | null = null;
    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) intendedDir = 'up';
    else if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) intendedDir = 'down';
    else if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) intendedDir = 'left';
    else if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) intendedDir = 'right';

    if (this.player.isOverweight && intendedDir) {
      this.warnOverweight();
    }

    if (!intendedDir) {
      this.npcBumpTimerSec = 0;
      this.npcBumpTargetKey = '';
      return;
    }

    const isRunning = (this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight')) && this.player.survival.stamina > 5;
    let moved = this.player.tryMove(intendedDir, this.world, isRunning);

    // Patch 5.3 Etapa 1: Bump-swap / desvio suave (>0.22s empurrando contra lojista ou NPC pacífico)
    if (!moved && (this.player.buildingFloor ?? 0) === 0) {
      const dx = intendedDir === 'left' ? -1 : intendedDir === 'right' ? 1 : 0;
      const dy = intendedDir === 'up' ? -1 : intendedDir === 'down' ? 1 : 0;
      const tx = this.player.tileX + dx;
      const ty = this.player.tileY + dy;
      const isMerchantBlocking = this.npcManager.isNpcSolid(
        tx,
        ty,
        this.player.z,
        this.player.activeWellId,
        this.player.dungeonFloor
      );
      const isAmbientBlocking =
        this.ambientNpcManager.getAmbientNpcAt(
          tx,
          ty,
          this.player.z,
          this.player.activeWellId,
          this.player.dungeonFloor
        ) !== null;
      if ((isMerchantBlocking || isAmbientBlocking) && !this.buildingManager.isStructureSolid(tx, ty)) {
        const key = `${tx},${ty}`;
        if (this.npcBumpTargetKey !== key) {
          this.npcBumpTargetKey = key;
          this.npcBumpTimerSec = 0;
        }
        this.npcBumpTimerSec += dt;
        if (this.npcBumpTimerSec >= 0.22) {
          if (isMerchantBlocking) {
            this.npcManager.tryNudgeMerchantAside(
              tx,
              ty,
              this.player.z,
              this.player.activeWellId,
              this.player.dungeonFloor,
              this.player.tileX,
              this.player.tileY,
              this.world,
              (sx, sy) => this.buildingManager.isStructureSolid(sx, sy),
              (ox, oy, oz) =>
                this.ambientNpcManager.isTileOccupied(ox, oy, oz, this.player.activeWellId, this.player.dungeonFloor)
            );
          }
          // Se ainda estiver ocupado (corredor estreito / porta), libera travessia suave temporária
          this.npcPassThroughTileKey = key;
          this.npcPassThroughUntilSec = this.gameTime + 0.45;
          moved = this.player.tryMove(intendedDir, this.world, isRunning);
          this.npcBumpTimerSec = 0;
          this.npcBumpTargetKey = '';
        }
      } else {
        this.npcBumpTimerSec = 0;
        this.npcBumpTargetKey = '';
      }
    } else if (moved) {
      this.npcBumpTimerSec = 0;
      this.npcBumpTargetKey = '';
    }

    if (moved) {
      SoundManager.playFootstep();
      this.questManager.onStepTaken(this.player.tileX, this.player.tileY);
      if (this.tutorialManager.markMilestone('step_move')) {
        this.addLog('🎓 Tutorial [1/5]: Exploração e Movimento concluídos!', 'info');
      }
      const newlyRevealed = this.mapManager.updateExploration(this.player.tileX, this.player.tileY, 3);
      if (newlyRevealed > 0) {
        this.addLog(`🗺 Você desbravou novas terras além da névoa (+${newlyRevealed} chunks cartografados)!`, 'info');
      }
    }
  }

  // Interação ao pressionar 'E' ou 'Espaço' (inclui Comércio, Baús de Andar, Agricultura, Coleta e Poço)
  public interact() {
    const front = this.harvestingManager.getFrontTileCoords(this.player);

    // -0.5 Checar se há um baú em andar superior de prédio multi-andar (Floor 2 / Floor 3)
    if ((this.player.buildingFloor ?? 0) > 0) {
      const flData = this.world.settlementManager.getBuildingFloorData(
        this.player.tileX,
        this.player.tileY,
        this.player.z,
        this.player.buildingFloor,
        this.player.activeBuildingId
      );
      if (flData && flData.floor.chestLocal && !flData.floor.chestLocal.opened) {
        const chest = flData.floor.chestLocal;
        const dist = Math.hypot(flData.localX - chest.x, flData.localY - chest.y);
        if (dist <= 1.6) {
          chest.opened = true;
          const rarity = chest.rarity;
          const goldReward = rarity === 'epic' ? 2 : rarity === 'rare' ? 1 : 0;
          const silverReward = rarity === 'epic' ? 35 : rarity === 'rare' ? 20 : 12;
          this.player.wallet.gold += goldReward;
          this.player.wallet.silver += silverReward;
          const bonusItem =
            rarity === 'epic'
              ? Math.random() < 0.5
                ? 'healing_potion_greater'
                : 'iron_sword'
              : rarity === 'rare'
              ? 'mana_potion'
              : 'bread';
          this.player.addItem(bonusItem, rarity === 'epic' ? 2 : 1);
          this.player.survival.addXp(rarity === 'epic' ? 60 : rarity === 'rare' ? 35 : 18);
          SoundManager.playClick();
          this.combatManager.addFloatingText(this.player.tileX + 0.5, this.player.renderY - 0.3, `💰 BAÚ ${rarity.toUpperCase()}!`, '#facc15', this.worldTimeSec);
          this.addLog(
            `🗝 Você abriu o baú (${rarity}) no ${this.player.buildingFloor + 1}º andar de ${flData.building.name} e encontrou ${goldReward > 0 ? `${goldReward} Ouro, ` : ''}${silverReward} Prata e suprimentos!`,
            'harvest'
          );
          this.saveGame();
          this.emitState();
          return;
        }
      }
    }

    // 0. Checar se há um NPC comerciante adjacente ou à frente (no térreo ou em Poço pacificado)
    const nearbyMerchant = (this.player.buildingFloor ?? 0) === 0
      ? this.npcManager.getMerchantAt(front.x, front.y, this.player.z, this.player.activeWellId, this.player.dungeonFloor) ||
        this.npcManager.getNearbyMerchant(this.player.tileX, this.player.tileY, this.player.z, 2.0, this.player.activeWellId, this.player.dungeonFloor)
      : null;
    if (nearbyMerchant) {
      this.activeMerchantId = nearbyMerchant.id;
      this.questManager.onTalkToNpc(nearbyMerchant.id);
      this.npcManager.triggerSpeech(nearbyMerchant.id, 'Veja minhas mercadorias!', this.totalTimeSec, 3.5);
      SoundManager.playClick();
      this.addLog(`Você iniciou negociações com ${nearbyMerchant.name} (${nearbyMerchant.title}).`, 'info');
      this.emitState();
      return;
    }

    // 0.05 Patch 5.1 Etapa D: Interações Diegéticas na Vila / Superfície (Mural, Emissários, Loja Física de Upgrades, Mercenários e Camas de Save)
    if ((this.player.buildingFloor ?? 0) === 0 && this.player.dungeonFloor === 0) {
      const boards = getActiveQuestBoards(this.world, this.player.tileX, this.player.tileY, this.player.z);
      const nearBoard = boards.find(
        (b) =>
          Math.hypot(this.player.tileX - b.tileX, this.player.tileY - b.tileY) <= 1.85 ||
          (b.tileX === front.x && b.tileY === front.y)
      );
      if (nearBoard) {
        this.requestDiegeticModal('quest_board', { tab: 'quests' });
        SoundManager.playClick();
        this.addLog(`🪵 Você consultou o ${nearBoard.name} (Missões, Caravanas & Facções).`, 'info');
        return;
      }

      const envoys = getActiveFactionEnvoys(this.world, this.player.tileX, this.player.tileY, this.player.z);
      const nearEnvoy = envoys.find(
        (ev) =>
          Math.hypot(this.player.tileX - ev.tileX, this.player.tileY - ev.tileY) <= 1.85 ||
          (ev.tileX === front.x && ev.tileY === front.y)
      );
      if (nearEnvoy) {
        this.requestDiegeticModal('quest_board', {
          tab: nearEnvoy.defaultTab,
          focusFactionId: nearEnvoy.factionId,
        });
        SoundManager.playClick();
        this.addLog(`🏛 ${nearEnvoy.name}: "${nearEnvoy.dialogue}"`, 'info');
        return;
      }

      const upgradeShops = getActiveUpgradeShops(this.world, this.player.tileX, this.player.tileY, this.player.z);
      const nearUpgradeShop = upgradeShops.find(
        (s) =>
          Math.hypot(this.player.tileX - s.tileX, this.player.tileY - s.tileY) <= 2.3 ||
          Math.hypot(this.player.tileX - s.doorX, this.player.tileY - s.doorY) <= 1.65
      );
      if (nearUpgradeShop) {
        this.requestDiegeticModal('upgrade_shop');
        SoundManager.playClick();
        this.addLog(`🫧 Você entrou na ${nearUpgradeShop.name} (Tanques de O2, Cordas, Gancho e Botas).`, 'info');
        return;
      }

      const nearMerc = this.mercenaryManager.getNearbyUnhiredMercenary(
        this.player.tileX,
        this.player.tileY,
        this.player.z,
        this.player.dungeonFloor,
        1.85
      );
      if (nearMerc) {
        this.requestDiegeticModal('mercenary', { focusMercId: nearMerc.def.id });
        SoundManager.playClick();
        this.addLog(`⚔ Conversando com ${nearMerc.def.name} (${nearMerc.def.title}).`, 'info');
        return;
      }
    }

    // 0.05 Patch 5.2 Etapa C: Checar Portal da Fenda Dimensional ou Baú Exclusivo da Fenda próximo (Overworld & Poço)
    if ((this.player.buildingFloor ?? 0) === 0 && this.worldEventManager.interactWithRift(this.player, this)) {
      this.saveGame();
      this.emitState();
      return;
    }

    // 0.1 Checar se há Veio Nobre de Gemas (Evento Mundial) próximo
    if ((this.player.buildingFloor ?? 0) === 0 && this.worldEventManager.harvestRareVein(this.player, this)) {
      return;
    }

    // 0.2 D.6: Checar se está junto a uma Cama Pública / Estalagem / Casa Própria (único local de Save da run!)
    if ((this.player.buildingFloor ?? 0) === 0 && this.player.dungeonFloor === 0) {
      const publicBeds = getActivePublicBeds(this.world, this.player.tileX, this.player.tileY, this.player.z);
      const nearPublicBed = publicBeds.find(
        (b) => Math.hypot(this.player.tileX - b.tileX, this.player.tileY - b.tileY) <= 1.85
      );
      if (nearPublicBed) {
        this.sleepAndSaveAtBed(nearPublicBed.name);
        return;
      }
    }

    const nearBedProp = this.housingManager.getNearbyBedProperty(this.player.tileX, this.player.tileY, this.player.z, 1.85);
    if (nearBedProp) {
      if (nearBedProp.isOwned || nearBedProp.id === 'prop_borda_inn') {
        this.sleepAndSaveAtBed(nearBedProp.name, nearBedProp.isOwned ? nearBedProp.id : undefined);
      } else {
        this.activePropertyId = nearBedProp.id;
        SoundManager.playClick();
        this.addLog(`Esta cama pertence à propriedade "${nearBedProp.name}" (À venda por ${nearBedProp.priceGold} Ouro).`, 'info');
        this.emitState();
      }
      return;
    }

    const nearProp = this.housingManager.getNearbyProperty(this.player.tileX, this.player.tileY, this.player.z, 2.2);
    if (nearProp) {
      this.activePropertyId = nearProp.id;
      SoundManager.playClick();
      this.addLog(`Inspecionando escritura da propriedade: "${nearProp.name}" (${nearProp.isOwned ? 'Sua Casa' : `${nearProp.priceGold} Ouro`}).`, 'info');
      this.emitState();
      return;
    }

    // 1. Checar se há canteiro de cultivo à frente
    const crop = this.farmingManager.getCropAt(front.x, front.y);
    if (crop) {
      if (crop.stage === 3) {
        // Colheita de trigo maduro
        const harvest = this.farmingManager.harvestCrop(front.x, front.y);
        if (harvest.harvested) {
          const fertAfter = Math.round(this.ecosystemManager.onCropHarvested(front.x, front.y));
          this.player.addItem('wheat', harvest.wheatCount);
          this.player.addItem('wheat_seeds', harvest.seedsCount);
          this.player.survival.addXp(harvest.xp);
          this.questManager.onHarvestItem('wheat', harvest.wheatCount);
          this.addLog(
            `Você colheu ${harvest.wheatCount}x Feixes de Trigo e ${harvest.seedsCount}x Sementes! (+${harvest.xp} XP • Solo: ${fertAfter}%)`,
            'harvest'
          );
          this.combatManager.addFloatingText(front.x + 0.5, front.y - 0.2, `+${harvest.wheatCount} TRIGO`, '#eab308', this.worldTimeSec);
          return;
        }
      } else {
        this.addLog(`O trigo ainda está crescendo (estágio ${crop.stage + 1}/4)...`, 'info');
        return;
      }
    }

    // 2. Se for um canteiro vazio e o jogador tiver sementes, planta automaticamente
    const struct = this.buildingManager.structures.get(`${front.x},${front.y}`);
    if (struct) {
      if (struct.structureType === 'farm_plot' && !crop) {
        const hasSeeds = this.player.inventory.find((i) => i && i.itemId === 'wheat_seeds');
        if (hasSeeds && hasSeeds.quantity > 0) {
          this.player.removeItem('wheat_seeds', 1);
          this.farmingManager.plantSeed(front.x, front.y, 'wheat', this.worldTimeSec);
          const fertLeft = Math.round(this.ecosystemManager.onCropPlanted(front.x, front.y));
          if (fertLeft < 45) {
            this.addLog(`🌱 Sementes plantadas, mas o solo está exausto (${fertLeft}% fertilidade — deixe descansar ou aguarde chuva).`, 'info');
          } else {
            this.addLog(`Você semeou sementes de trigo no canteiro! (Fertilidade do solo: ${fertLeft}%)`, 'harvest');
          }
          this.combatManager.addFloatingText(front.x + 0.5, front.y - 0.2, 'PLANTADO', '#84cc16', this.worldTimeSec);
          return;
        } else {
          this.addLog('Você precisa de Sementes de Trigo no inventário para plantar.', 'info');
          return;
        }
      }

      // 2.1 Porta de Madeira Funcional: Abrir / Fechar
      if (struct.structureType === 'door_wood') {
        const res = this.buildingManager.toggleDoor(front.x, front.y);
        SoundManager.playWoodChop();
        this.addLog(res.isOpen ? 'Você abriu a porta de madeira.' : 'Você fechou a porta de madeira.', 'info');
        this.emitState();
        return;
      }

      // 2.2 Baú de Carvalho (40 Slots): Abrir janela de inventário do baú
      if (struct.structureType === 'chest_wood') {
        this.openChest(front.x, front.y);
        return;
      }

      /* PATCH 5.0 ETAPA A.4: Automação desativada via comentário
      if (isAutomationType(struct.structureType)) {
        ...
      }
      */
    }

    // 2.9 Patch 3.0 (Etapa A): Interações contextuais em O Poço
    if (this.player.dungeonFloor > 0 && this.player.activeWellId) {
      const wellId = this.player.activeWellId;
      const floor = this.player.dungeonFloor;
      const layout = this.world.wellDungeon.getFloorLayout(wellId, floor);

      if (Math.hypot(this.player.tileX - layout.entryX, this.player.tileY - layout.entryY) <= 2.1) {
        this.ascendWell();
        return;
      }
      if (Math.hypot(this.player.tileX - layout.exitPadX, this.player.tileY - layout.exitPadY) <= 2.5) {
        if (this.world.wellDungeon.canDescendFloor(wellId, floor)) {
          this.enterOrDescendWell();
        } else {
          this.placeDungeonStairs();
        }
        return;
      }
      // Lootbox interativa na prateleira
      const lootboxCheckCoords = [
        { x: this.player.tileX, y: this.player.tileY },
        { x: front.x, y: front.y },
        { x: this.player.tileX + 1, y: this.player.tileY },
        { x: this.player.tileX - 1, y: this.player.tileY },
      ];
      for (const lc of lootboxCheckCoords) {
        if (this.world.wellDungeon.isLootboxAt(wellId, floor, lc.x, lc.y)) {
          this.openDungeonLootbox(lc.x, lc.y);
          return;
        }
      }
      const spanNear =
        this.world.wellDungeon.findBridgeSpanForTile(wellId, floor, front.x, front.y) ||
        this.world.wellDungeon.findBridgeSpanForTile(wellId, floor, this.player.tileX, this.player.tileY);
      if (spanNear) {
        this.buildDungeonBridge(front.x, front.y);
        return;
      }
      const frontTile = this.world.getTile(front.x, front.y, 0);
      if (
        frontTile === TileType.DUNGEON_BEDROCK ||
        frontTile === layout.biome.rockTile
      ) {
        this.mineDungeonBlock(front.x, front.y);
        return;
      }
    } else if (this.player.dungeonFloor === 0 && (this.player.buildingFloor ?? 0) === 0 && (this.player.z ?? 0) === 0) {
      const nearWell = this.world.wellDungeon.findWellNear(this.player.tileX, this.player.tileY, 4.5);
      if (nearWell) {
        if (this.world.wellDungeon.canDescendFromOverworld(nearWell.id)) {
          this.enterOrDescendWell();
          return;
        }
        const built = this.placeDungeonStairs();
        if (!built) {
          this.addLog(
            '🕳 O Poço é profundo demais para pular! Construa um Kit de Escada Abissal (4 Tábuas + 4 Pedras) para descer.',
            'info'
          );
        }
        return;
      }
    }

    // 3. Coleta normal de árvores, minérios, arbustos, plantas interativas ou poço
    const equipped = this.player.getEquippedItem();
    const isNight = this.getEffectiveLighting().isNight;
    const result = this.harvestingManager.harvest(
      this.player,
      this.world,
      equipped,
      this.worldTimeSec,
      this.ecosystemManager,
      isNight,
      this.skillTree.computeBonuses()
    );

    if (result.success) {
      this.addLog(result.message, 'harvest');
      const hasOre = result.itemsGained.some(i => i.itemId.includes('ore') || i.itemId.includes('stone'));
      const hasForage = result.itemsGained.some(
        i => i.itemId === 'wild_berries' || i.itemId === 'wild_apple' || i.itemId === 'herbs'
      );
      if (hasOre) {
        SoundManager.playPickaxeHit();
      } else {
        SoundManager.playWoodChop();
      }

      if (hasForage && this.tutorialManager.markMilestone('step_forage')) {
        this.addLog('🎓 Tutorial [2/5]: Coleta de provisões concluída!', 'info');
      }

      if (result.itemsGained.length > 0 && this.tutorialManager.markMilestone('step_craft')) {
        this.addLog('🎓 Tutorial [3/5]: Coleta de recursos concluída!', 'info');
      }

      for (const item of result.itemsGained) {
        this.player.addItem(item.itemId, item.quantity);
        this.questManager.onHarvestItem(item.itemId, item.quantity);
      }
      if (result.xpGained > 0) {
        const leveled = this.player.survival.addXp(result.xpGained);
        if (leveled) {
          this.player.progression.onLevelUp();
          SoundManager.playLevelUp();
          this.addLog(`★ LEVEL UP! Você alcançou o nível ${this.player.survival.level}! (+5 stats, +3 perícias)`, 'info');
        }
        this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.4, `+${result.xpGained} XP`, '#38bdf8', this.worldTimeSec);
      }
    } else if (result.message) {
      this.addLog(result.message, 'info');
    }
  }

  // === PATCH 3.0 (ETAPA A): MÉTODOS DO POÇO (ESCADA, NAVEGAÇÃO CÔNICA, PONTES, GANCHO E BEDROCK) ===

  public hasInventoryOrEquippedItem(itemId: string): boolean {
    if (this.player.equipment.weapon?.itemId === itemId) return true;
    return this.player.inventory.some((it) => it && it.itemId === itemId && it.quantity > 0);
  }

  public toggleGrappleMode(force?: boolean): boolean {
    const next = force !== undefined ? force : !this.isGrappleMode;
    if (next && !this.hasInventoryOrEquippedItem('grappling_hook')) {
      this.addLog('Você precisa ter um Grappling Hook no inventário para ativar o modo Gancho!', 'info');
      this.isGrappleMode = false;
      this.emitState();
      return false;
    }
    this.isGrappleMode = next;
    const grappleRange = MAX_GRAPPLE_DISTANCE + (this.player.abyssUpgrades.grappleTier || 0) * 2;
    SoundManager.playClick();
    this.addLog(
      this.isGrappleMode
        ? `⚓ Grappling Hook ATIVADO: clique em qualquer ilha/âncora a até ${grappleRange} tiles!`
        : '⚓ Modo Grappling Hook desativado.',
      'info'
    );
    this.emitState();
    return this.isGrappleMode;
  }

  private consumeKitOrRaw(kitId: string, raw: Array<{ id: string; qty: number }>): boolean {
    const hasKit = this.player.inventory.find((i) => i && i.itemId === kitId && i.quantity > 0);
    if (hasKit) {
      this.player.removeItem(kitId, 1);
      return true;
    }
    const canRaw = raw.every((r) => {
      const found = this.player.inventory.find((i) => i && i.itemId === r.id);
      return found && found.quantity >= r.qty;
    });
    if (!canRaw) return false;
    for (const r of raw) {
      this.player.removeItem(r.id, r.qty);
    }
    return true;
  }

  public placeDungeonStairs(): boolean {
    if (this.player.dungeonFloor === 0) {
      const well = this.world.wellDungeon.findWellNear(this.player.tileX, this.player.tileY, 5.5);
      if (!well) {
        this.addLog('Aproxime-se da borda de um Poço para construir a Escada Abissal.', 'info');
        return false;
      }
      if (this.world.wellDungeon.hasDescentStairs(well.id, 0)) {
        this.addLog('Este Poço já possui Escada Abissal construída! Pressione [E] para descer.', 'info');
        return false;
      }
      if (!this.consumeKitOrRaw('dungeon_stairs_kit', [{ id: 'plank', qty: 4 }, { id: 'raw_stone', qty: 4 }])) {
        this.addLog('Você precisa de 1x Kit de Escada Abissal (ou 4 Tábuas + 4 Pedras Brutas).', 'info');
        return false;
      }
      this.world.wellDungeon.buildDescentStairs(well.id, 0);
      this.world.visualVersion++;
      SoundManager.playWoodChop();
      this.combatManager.addFloatingText(well.centerX + 0.5, well.centerY + 0.5, '▼ ESCADA DO POÇO!', '#a855f7', this.worldTimeSec);
      this.addLog(`🪜 Escada Abissal instalada em ${well.name}! Agora você pode descer com segurança ao Andar 1.`, 'harvest');
      this.saveGame();
      this.emitState();
      return true;
    }

    const wellId = this.player.activeWellId;
    const floor = this.player.dungeonFloor;
    if (!wellId || floor <= 0) return false;
    if (floor >= MAX_WELL_FLOORS) {
      this.addLog('Você já alcançou o Andar 100 — o fundo máximo de O Poço!', 'info');
      return false;
    }
    const layout = this.world.wellDungeon.getFloorLayout(wellId, floor);
    if (layout.isBossArena && !this.world.wellDungeon.isArenaCleared(wellId, floor)) {
      this.addLog(`🔒 Derrote o Boss da Arena do Andar ${floor} antes de construir a escada de descida!`, 'combat');
      return false;
    }
    if (Math.hypot(this.player.tileX - layout.exitPadX, this.player.tileY - layout.exitPadY) > 4.8) {
      this.addLog(`Aproxime-se da Ilha de Saída (${layout.exitPadX}, ${layout.exitPadY}) para instalar a Escada Abissal.`, 'info');
      return false;
    }
    if (this.world.wellDungeon.hasDescentStairs(wellId, floor)) {
      this.addLog(`A Escada para o Andar ${floor + 1} já está pronta!`, 'info');
      return false;
    }
    const builtWithKitOrCraft =
      this.consumeKitOrRaw('dungeon_stairs_kit', [{ id: 'plank', qty: 4 }, { id: 'raw_stone', qty: 4 }]) ||
      this.consumeKitOrRaw('dungeon_stairs_kit', [{ id: 'raw_stone', qty: 6 }]);
    if (!builtWithKitOrCraft) {
      this.addLog('Você precisa de 1x Kit de Escada Abissal (ou 6 Pedras Brutas / 4 Tábuas + 4 Pedras).', 'info');
      return false;
    }
    this.world.wellDungeon.buildDescentStairs(wellId, floor);
    this.world.visualVersion++;
    SoundManager.playWoodChop();
    this.combatManager.addFloatingText(layout.exitPadX + 0.5, layout.exitPadY + 0.5, `▼ ANDAR ${floor + 1}`, '#a855f7', this.worldTimeSec);
    this.addLog(`🪜 Escada construída na Ilha de Saída! Pressione [E] para descer ao Andar ${floor + 1}.`, 'harvest');
    this.saveGame();
    this.emitState();
    return true;
  }

  public enterOrDescendWell(): boolean {
    if (this.player.dungeonFloor === 0) {
      const well = this.world.wellDungeon.findWellNear(this.player.tileX, this.player.tileY, 5.5);
      if (!well) {
        this.addLog('Não há nenhum Poço próximo para descer.', 'info');
        return false;
      }
      if (!this.world.wellDungeon.canDescendFromOverworld(well.id)) {
        this.addLog('Descida bloqueada: construa primeiro uma Escada Abissal [Kit de Escada] na borda do Poço!', 'info');
        return false;
      }
      this.player.overworldReturnPos = { x: well.spawnExitX, y: well.spawnExitY, z: 0 };
      if (well.id !== 'well_1_0') {
        this.world.settlementManager.registerProceduralRimVillage(well);
        this.npcManager.registerRimCampMerchant(well);
      }
      // E.1: Salva na Vila da Borda antes de entrar no Poço (dentro do Poço o save fica bloqueado)
      this.saveGame();
      this.player.activeWellId = well.id;
      this.player.dungeonFloor = 1;
      this.player.z = 0;
      this.player.buildingFloor = 0;
      this.player.activeBuildingId = null;
      this.world.wellDungeon.unlockTeleport(well.id, 1);
      this.world.wellDungeon.recordReachedFloor(well.id, 1);
      this.world.setDungeonContext(well.id, 1);
      const layout = this.world.wellDungeon.getFloorLayout(well.id, 1);
      this.player.setPosition(layout.entryX, layout.entryY);
      this.player.facing = 'right';
      this.mercenaryManager.syncWithPlayerDimension(this.player);
      this.mobManager.ensureDungeonFloorMobs(this.world, well.id, 1);
      this.renderer.cameraX = (this.player.renderX + 0.5) * WORLD_CONFIG.tileSize;
      this.renderer.cameraY = (this.player.renderY + 0.5) * WORLD_CONFIG.tileSize;
      this.renderer.snapCamera?.(this.player);
      this.world.visualVersion++;
      SoundManager.playLevelUp();
      this.addLog(
        `🕳 Você desceu em ${well.name} — Andar 1/100 (${layout.biome.name})! Save bloqueado até retornar à Vila da Borda e usar uma Cama.`,
        'info'
      );
      this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.3, '▼ O POÇO — ANDAR 1', '#a855f7', this.worldTimeSec);
      this.achievementManager.recordWellFloor(1);
      this.questManager.onDescendWellFloor(1);
      this.evaluateAchievements();
      this.emitState();
      return true;
    }

    const wellId = this.player.activeWellId;
    const floor = this.player.dungeonFloor;
    if (!wellId || floor >= MAX_WELL_FLOORS) return false;
    if (this.world.wellDungeon.isArenaLocked(wellId, floor)) {
      this.addLog('🔒 Portões da Arena trancados! Derrote o Boss do andar antes de descer.', 'combat');
      return false;
    }
    const layout = this.world.wellDungeon.getFloorLayout(wellId, floor);
    if (Math.hypot(this.player.tileX - layout.exitPadX, this.player.tileY - layout.exitPadY) > 4.8) {
      this.addLog(`Chegue até a Escada/Teleporte na Ilha de Saída (${layout.exitPadX}, ${layout.exitPadY}) para descer!`, 'info');
      return false;
    }
    if (!this.world.wellDungeon.canDescendFloor(wellId, floor)) {
      this.addLog(
        layout.isBossArena && !this.world.wellDungeon.isArenaCleared(wellId, floor)
          ? '🔒 Derrote o Boss da Arena para liberar a descida deste andar!'
          : 'Descida bloqueada: construa um Kit de Escada Abissal na Ilha de Saída para abrir passagem!',
        'info'
      );
      return false;
    }
    const nextFloor = floor + 1;
    this.world.wellDungeon.clearFloorTransientEffects();
    this.player.dungeonFloor = nextFloor;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.isSwimming = false;
    this.player.isOnIce = false;
    this.player.isClimbingWall = false;
    this.player.isClimbingRope = false;
    this.player.inUpdraft = false;
    this.world.wellDungeon.unlockTeleport(wellId, nextFloor);
    this.world.wellDungeon.recordReachedFloor(wellId, nextFloor);
    this.world.setDungeonContext(wellId, nextFloor);
    const nextLayout = this.world.wellDungeon.getFloorLayout(wellId, nextFloor);
    this.player.setPosition(nextLayout.entryX, nextLayout.entryY);
    this.player.facing = 'right';
    this.mercenaryManager.syncWithPlayerDimension(this.player);
    this.mobManager.ensureDungeonFloorMobs(this.world, wellId, nextFloor);
    this.renderer.cameraX = (this.player.renderX + 0.5) * WORLD_CONFIG.tileSize;
    this.renderer.cameraY = (this.player.renderY + 0.5) * WORLD_CONFIG.tileSize;
    this.renderer.snapCamera?.(this.player);
    this.world.visualVersion++;
    SoundManager.playLevelUp();
    this.questManager.onDescendWellFloor(nextFloor);
    this.addLog(
      `▼ Andar ${nextFloor}/100: ${nextLayout.biome.name} (${nextLayout.islands.length} ilhas · raio ${nextLayout.arenaRadius}).`,
      'info'
    );
    this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.3, `▼ ANDAR ${nextFloor}`, '#a855f7', this.worldTimeSec);
    this.achievementManager.recordWellFloor(nextFloor);
    this.evaluateAchievements();
    this.emitState();
    return true;
  }

  public ascendWell(): boolean {
    if (this.player.dungeonFloor <= 0 || !this.player.activeWellId) return false;
    const wellId = this.player.activeWellId;
    const floor = this.player.dungeonFloor;
    if (this.world.wellDungeon.isArenaLocked(wellId, floor)) {
      this.addLog('🔒 Portões da Arena trancados! Derrote o Boss para abrir passagem.', 'combat');
      return false;
    }
    const layout = this.world.wellDungeon.getFloorLayout(wellId, floor);
    if (Math.hypot(this.player.tileX - layout.entryX, this.player.tileY - layout.entryY) > 3.8) {
      this.addLog(`Volte ao Portal Rúnico na Ilha Inicial (${layout.entryX}, ${layout.entryY}) para subir!`, 'info');
      return false;
    }
    if (floor === 1) {
      const well = this.world.wellDungeon.getWellById(wellId);
      const ret = this.player.overworldReturnPos || (well ? { x: well.spawnExitX, y: well.spawnExitY, z: 0 } : { x: 132, y: 50, z: 0 });
      if (well && well.id !== 'well_1_0') {
        this.world.settlementManager.registerProceduralRimVillage(well);
        this.npcManager.registerRimCampMerchant(well);
      }
      this.world.wellDungeon.clearFloorTransientEffects();
      this.harvestingManager.resetWellOxygenMushrooms(wellId);
      this.player.activeWellId = null;
      this.player.dungeonFloor = 0;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.isSwimming = false;
      this.player.isOnIce = false;
      this.player.isClimbingWall = false;
      this.player.isClimbingRope = false;
      this.player.inUpdraft = false;
      this.player.z = ret.z ?? 0;
      this.player.setPosition(ret.x, ret.y);
      this.player.facing = 'down';
      this.mercenaryManager.syncWithPlayerDimension(this.player);
      this.player.survival.restoreOxygen(this.player.survival.maxOxygen);
      this.isGrappleMode = false;
      this.world.setDungeonContext(null, 0);
      this.renderer.cameraX = (this.player.renderX + 0.5) * WORLD_CONFIG.tileSize;
      this.renderer.cameraY = (this.player.renderY + 0.5) * WORLD_CONFIG.tileSize;
      this.renderer.snapCamera?.(this.player);
      this.world.visualVersion++;
      SoundManager.playLevelUp();
      const villageLabel = wellId === 'well_1_0' ? 'Vila da Borda do Poço' : `Refúgio da Borda (${well?.name || 'O Poço'})`;
      this.addLog(`▲ Você retornou à ${villageLabel}! Oxigênio 100% restaurado.`, 'info');
      this.emitState();
      return true;
    }

    const prevFloor = floor - 1;
    this.world.wellDungeon.clearFloorTransientEffects();
    this.player.dungeonFloor = prevFloor;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.isSwimming = false;
    this.player.isOnIce = false;
    this.player.isClimbingWall = false;
    this.player.isClimbingRope = false;
    this.player.inUpdraft = false;
    this.world.setDungeonContext(wellId, prevFloor);
    const prevLayout = this.world.wellDungeon.getFloorLayout(wellId, prevFloor);
    this.player.setPosition(prevLayout.exitPadX, prevLayout.exitPadY);
    this.mercenaryManager.syncWithPlayerDimension(this.player);
    this.renderer.cameraX = (this.player.renderX + 0.5) * WORLD_CONFIG.tileSize;
    this.renderer.cameraY = (this.player.renderY + 0.5) * WORLD_CONFIG.tileSize;
    this.renderer.snapCamera?.(this.player);
    this.world.visualVersion++;
    SoundManager.playFootstep();
    this.addLog(`▲ Você subiu de volta para o Andar ${prevFloor}/100.`, 'info');
    this.emitState();
    return true;
  }

  public returnToRimVillage(): boolean {
    if (this.player.dungeonFloor <= 0 || !this.player.activeWellId) return false;
    const wellId = this.player.activeWellId;
    const floor = this.player.dungeonFloor;
    if (this.world.wellDungeon.isArenaLocked(wellId, floor)) {
      this.addLog('🔒 Portões da Arena trancados! Derrote o Boss antes de retornar à Vila da Borda.', 'combat');
      return false;
    }
    const layout = this.world.wellDungeon.getFloorLayout(wellId, floor);
    if (Math.hypot(this.player.tileX - layout.entryX, this.player.tileY - layout.entryY) > 4.0) {
      this.addLog(`Volte ao Portal Rúnico (${layout.entryX}, ${layout.entryY}) no topo desta sala para retornar à Vila da Borda!`, 'info');
      return false;
    }
    const well = this.world.wellDungeon.getWellById(wellId);
    const ret = this.player.overworldReturnPos || (well ? { x: well.spawnExitX, y: well.spawnExitY, z: 0 } : { x: 132, y: 50, z: 0 });
    if (well && well.id !== 'well_1_0') {
      this.world.settlementManager.registerProceduralRimVillage(well);
      this.npcManager.registerRimCampMerchant(well);
    }
    this.world.wellDungeon.clearFloorTransientEffects();
    this.harvestingManager.resetWellOxygenMushrooms(wellId);
    this.player.activeWellId = null;
    this.player.dungeonFloor = 0;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.isSwimming = false;
    this.player.isOnIce = false;
    this.player.isClimbingWall = false;
    this.player.isClimbingRope = false;
    this.player.inUpdraft = false;
    this.player.z = ret.z ?? 0;
    this.player.setPosition(ret.x, ret.y);
    this.player.facing = 'down';
    this.mercenaryManager.syncWithPlayerDimension(this.player);
    this.player.survival.restoreOxygen(this.player.survival.maxOxygen);
    this.isGrappleMode = false;
    this.world.setDungeonContext(null, 0);
    this.renderer.cameraX = (this.player.renderX + 0.5) * WORLD_CONFIG.tileSize;
    this.renderer.cameraY = (this.player.renderY + 0.5) * WORLD_CONFIG.tileSize;
    this.renderer.snapCamera?.(this.player);
    this.world.visualVersion++;
    SoundManager.playLevelUp();
    const villageLabel = wellId === 'well_1_0' ? 'Vila da Borda do Poço' : `Refúgio da Borda (${well?.name || 'O Poço'})`;
    this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.3, '🏘 VILA DA BORDA', '#34d399', this.worldTimeSec);
    this.addLog(`🏘 Retorno seguro à ${villageLabel}! Oxigênio restaurado e mercadores disponíveis.`, 'info');
    this.emitState();
    return true;
  }

  public buildDungeonBridge(targetX?: number, targetY?: number): boolean {
    if (this.player.dungeonFloor <= 0 || !this.player.activeWellId) {
      this.addLog('Pontes Abissais One-Way só podem ser construídas dentro de O Poço.', 'info');
      return false;
    }
    const front = this.harvestingManager.getFrontTileCoords(this.player);
    const tx = targetX ?? front.x;
    const ty = targetY ?? front.y;
    const wellId = this.player.activeWellId;
    const floor = this.player.dungeonFloor;

    const span =
      this.world.wellDungeon.findBridgeSpanForTile(wellId, floor, tx, ty) ||
      this.world.wellDungeon.findBridgeSpanForTile(wellId, floor, this.player.tileX, this.player.tileY);

    if (!this.consumeKitOrRaw('dungeon_bridge_kit', [{ id: 'plank', qty: 4 }, { id: 'plant_fiber', qty: 4 }])) {
      this.addLog('Você precisa de 1x Kit de Ponte Abissal (ou 4 Tábuas + 4 Fibras Vegetais).', 'info');
      return false;
    }

    if (span) {
      const res = this.world.wellDungeon.buildBridgeAt(wellId, floor, span.ax, span.ay);
      if (!res.success) {
        this.player.addItem('dungeon_bridge_kit', 1);
        this.addLog(res.reason || 'Falha ao construir ponte.', 'info');
        return false;
      }
      this.world.visualVersion++;
      SoundManager.playWoodChop();
      this.combatManager.addFloatingText(span.ax + 0.5, span.ay + 0.5, '🌉 PONTE ONE-WAY!', '#f59e0b', this.worldTimeSec);
      this.addLog(
        `🌉 Ponte One-Way estendida entre as âncoras (${span.ax},${span.ay}) e (${span.bx},${span.by})! Pressione [S] sobre ela para descer.`,
        'harvest'
      );
      this.saveGame();
      this.emitState();
      return true;
    }

    const dir: 1 | -1 = this.player.facing === 'left' ? -1 : 1;
    // Patch 5.2 (B.6): Permite construir ponte em qualquer vão aberto entre dois lados sólidos (até 12 blocos) ou livre de 3 blocos
    const spanRes = this.world.wellDungeon.placeSpanningBridge(
      wellId,
      floor,
      this.player.tileX,
      this.player.tileY,
      dir,
      targetX,
      targetY,
      12
    );
    if (!spanRes.success) {
      this.player.addItem('dungeon_bridge_kit', 1);
      this.addLog(spanRes.reason || 'Não há espaço aberto para construir a Ponte One-Way.', 'info');
      return false;
    }
    this.world.visualVersion++;
    SoundManager.playWoodChop();
    const labelX = (spanRes.anchorStartX + spanRes.anchorEndX) * 0.5 + 0.5;
    this.combatManager.addFloatingText(
      labelX,
      spanRes.bridgeY - 0.35,
      spanRes.anchoredBothSides ? `🌉 PONTE ANCORADA (${spanRes.placed}m)` : `🌉 PONTE 1-WAY (${spanRes.placed}m)`,
      '#f59e0b',
      this.worldTimeSec
    );
    this.addLog(
      spanRes.anchoredBothSides
        ? `🌉 Ponte One-Way ancorada entre dois blocos sólidos (${spanRes.placed} blocos)! Pule por baixo ou aperte [S] para atravessar.`
        : `🌉 Ponte One-Way (${spanRes.placed} blocos) construída à frente! Pule de baixo para cima ou aperte [S] para atravessar.`,
      'harvest'
    );
    this.saveGame();
    this.emitState();
    return true;
  }

  public placeDungeonRope(): boolean {
    if (this.player.dungeonFloor <= 0 || !this.player.activeWellId) {
      this.addLog('Cordas Abissais são usadas dentro de O Poço.', 'info');
      return false;
    }
    const wellId = this.player.activeWellId;
    const floor = this.player.dungeonFloor;
    if (!this.consumeKitOrRaw('dungeon_rope_kit', [{ id: 'string', qty: 2 }, { id: 'plant_fiber', qty: 2 }])) {
      this.addLog('Você precisa de 1x Corda de Escalada (ou 2 Barbantes + 2 Fibras Vegetais).', 'info');
      return false;
    }
    const ropeLength = 5 + (this.player.abyssUpgrades.ropeTier || 0) * 3;
    const res = this.world.wellDungeon.placeRopeColumn(wellId, floor, this.player.tileX, this.player.tileY, ropeLength);
    if (!res.success) {
      this.player.addItem('dungeon_rope_kit', 1);
      this.addLog(res.reason || 'Não foi possível fixar a corda aqui.', 'info');
      return false;
    }
    this.world.visualVersion++;
    SoundManager.playWoodChop();
    this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.3, `🪢 CORDA (${res.placed}m)`, '#eab308', this.worldTimeSec);
    this.addLog(`🪢 Corda estendida por ${res.placed} blocos abaixo! Use [W]/[S] para escalar ou descer.`, 'harvest');
    this.saveGame();
    this.emitState();
    return true;
  }

  public openDungeonLootbox(tx?: number, ty?: number): boolean {
    if (this.player.dungeonFloor <= 0 || !this.player.activeWellId) return false;
    const wellId = this.player.activeWellId;
    const floor = this.player.dungeonFloor;
    const rx = tx ?? this.player.tileX;
    const ry = ty ?? this.player.tileY;
    const res = this.world.wellDungeon.openLootbox(wellId, floor, rx, ry);
    if (!res.success) return false;

    const overflowItems: Array<{ itemId: string; quantity: number }> = [];
    for (const rew of res.rewards) {
      const added = this.player.addItem(rew.itemId, rew.quantity);
      if (!added) {
        overflowItems.push({ itemId: rew.itemId, quantity: rew.quantity });
      }
      this.questManager.onHarvestItem(rew.itemId, rew.quantity);
    }
    if (overflowItems.length > 0) {
      const now = this.combatManager.combatNowSec || this.totalTimeSec;
      this.combatManager.groundLoots.push({
        id: `lootbox_overflow_${Math.round(now * 100)}_${rx}_${ry}`,
        tileX: rx,
        tileY: ry,
        z: 0,
        wellId,
        dungeonFloor: floor,
        items: overflowItems,
        createdAtSec: now,
        expiresAtSec: now + 900,
        isPlayerCorpse: false,
        name: 'Lootbox Transbordada',
      });
    }
    this.player.isOverweight = this.isPlayerOverweight();

    const leveled = this.player.survival.addXp(res.xp);
    if (leveled) {
      this.player.progression.onLevelUp();
      SoundManager.playLevelUp();
      this.addLog(`★ LEVEL UP! Você alcançou o nível ${this.player.survival.level}!`, 'info');
    } else {
      SoundManager.playLevelUp();
    }
    this.world.visualVersion++;
    const summary = res.rewards.map((r) => `${r.quantity}x ${ITEMS[r.itemId]?.name || r.itemId}`).join(', ');
    const kindBadge = res.rewardKind === 'equipment' ? '⚔ +EQUIPAMENTO!' : '⛏ +RECURSOS!';
    const kindLabel = res.rewardKind === 'equipment' ? 'Equipamento' : 'Recursos';
    this.combatManager.addFloatingText(rx + 0.5, ry - 0.3, kindBadge, '#facc15', this.worldTimeSec);
    this.addLog(
      `📦 Lootbox (${kindLabel}) aberta (+${res.xp} XP): ${summary}${overflowItems.length > 0 ? ' (excedente caiu no chão)' : ''}.`,
      'harvest'
    );
    this.saveGame();
    this.emitState();
    return true;
  }

  public useGrapplingHook(targetX: number, targetY: number): boolean {
    if (this.player.dungeonFloor <= 0 || !this.player.activeWellId) {
      this.addLog('O Grappling Hook é projetado para cruzar o abismo entre ilhas dentro de O Poço.', 'info');
      return false;
    }
    if (this.isPlayerOverweight()) {
      this.warnOverweight();
      return false;
    }
    if (!this.hasInventoryOrEquippedItem('grappling_hook')) {
      this.addLog('Você não possui um Grappling Hook no inventário!', 'info');
      return false;
    }
    if (this.player.survival.stamina < 4) {
      this.addLog('Stamina insuficiente para lançar o Grappling Hook!', 'info');
      return false;
    }
    const grappleRange = MAX_GRAPPLE_DISTANCE + (this.player.abyssUpgrades.grappleTier || 0) * 2;
    // Patch 5.2 (B.2): Raycast DDA a partir da posição exata do jogador — para no primeiro bloco sólido
    const check = this.world.wellDungeon.validateGrappleTarget(
      this.player.activeWellId,
      this.player.dungeonFloor,
      this.player.renderX,
      this.player.renderY,
      targetX,
      targetY,
      grappleRange
    );
    if (!check.valid) {
      this.addLog(check.reason || 'Alvo inválido para o Grappling Hook.', 'info');
      return false;
    }
    const destX = check.resolvedX ?? this.player.renderX;
    const destY = check.resolvedY ?? this.player.renderY;
    this.player.survival.stamina = Math.max(0, this.player.survival.stamina - 4);
    this.player.startGrapple(destX, destY, check.hookX, check.hookY);
    SoundManager.playClick();
    this.combatManager.addFloatingText(
      (check.hookX ?? destX + 0.5),
      (check.hookY ?? destY) - 0.25,
      '⚓ GANCHO!',
      '#38bdf8',
      this.worldTimeSec
    );
    this.addLog(`⚓ Gancho fixado na face sólida (${check.dist.toFixed(1)} tiles)!`, 'info');
    this.saveGame();
    this.emitState();
    return true;
  }

  public mineDungeonBlock(targetX?: number, targetY?: number): boolean {
    if (this.player.dungeonFloor <= 0 || !this.player.activeWellId) return false;
    const front = this.harvestingManager.getFrontTileCoords(this.player);
    const tx = targetX ?? front.x;
    const ty = targetY ?? front.y;
    const res = this.world.wellDungeon.breakDungeonTile(this.player.activeWellId, this.player.dungeonFloor, tx, ty);
    if (!res.success) {
      SoundManager.playHit();
      this.combatManager.addFloatingText(tx + 0.5, ty - 0.2, '🛡 BEDROCK', '#a855f7', this.worldTimeSec);
      this.addLog(res.reason || 'Este bloco não pode ser quebrado!', 'info');
      return false;
    }
    this.world.visualVersion++;
    this.player.addItem('raw_stone', 1);
    SoundManager.playPickaxeHit();
    this.combatManager.addFloatingText(tx + 0.5, ty - 0.2, '+1 PEDRA', '#94a3b8', this.worldTimeSec);
    this.addLog('⛏ Bloco da ilha minerado (+1x Pedra Bruta).', 'harvest');
    this.saveGame();
    this.emitState();
    return true;
  }

  /**
   * B.5: Ativa o único Checkpoint de Respawn permitido em andares múltiplos de 10.
   */
  public activateCheckpoint(targetFloor?: number): boolean {
    if (this.player.dungeonFloor <= 0 || !this.player.activeWellId) {
      this.addLog('Checkpoints só podem ser marcados dentro de O Poço em andares marcos (10, 20, ..., 100).', 'info');
      return false;
    }
    const floor = targetFloor ?? this.player.dungeonFloor;
    const res = this.world.wellDungeon.setActiveCheckpoint(this.player.activeWellId, floor);
    if (!res.success || !res.checkpoint) {
      this.addLog(res.reason || 'Não foi possível marcar o Checkpoint.', 'info');
      return false;
    }
    SoundManager.playLevelUp();
    this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.3, `🚩 CHECKPOINT ${floor}!`, '#10b981', this.worldTimeSec);
    this.addLog(`🚩 ${res.checkpoint.name} definido como seu único Checkpoint de Respawn ativo!`, 'info');
    this.saveGame();
    this.emitState();
    return true;
  }

  /**
   * B.2: Ao retornar do Overworld após morrer (ex: no andar 53), desce até o checkpoint máximo (ex: andar 50).
   */
  public descendToCheckpoint(requestedFloor?: number): boolean {
    if (this.player.dungeonFloor > 0) {
      this.addLog('Você já está dentro de O Poço.', 'info');
      return false;
    }
    const well = this.world.wellDungeon.findWellNear(this.player.tileX, this.player.tileY, 5.5);
    if (!well) {
      this.addLog('Aproxime-se da borda do Poço para retornar ao seu Checkpoint.', 'info');
      return false;
    }
    if (!this.world.wellDungeon.canDescendFromOverworld(well.id)) {
      this.addLog('Instale primeiro a Escada Abissal na borda do Poço.', 'info');
      return false;
    }
    const activeCp = this.world.wellDungeon.getActiveCheckpoint(well.id);
    const maxCap = this.world.wellDungeon.getMaxAllowedCheckpointFloor(well.id);
    const desired = requestedFloor ?? activeCp?.floor ?? maxCap;
    const safeFloor = Math.min(maxCap, Math.floor(desired / 10) * 10);
    if (safeFloor < 10) {
      this.addLog('Nenhum Checkpoint liberado ainda! Alcance pelo menos o Andar 10.', 'info');
      return false;
    }

    this.player.overworldReturnPos = { x: well.spawnExitX, y: well.spawnExitY, z: 0 };
    this.player.activeWellId = well.id;
    this.player.dungeonFloor = safeFloor;
    this.player.z = 0;
    this.player.buildingFloor = 0;
    this.player.activeBuildingId = null;
    this.world.setDungeonContext(well.id, safeFloor);
    const layout = this.world.wellDungeon.getFloorLayout(well.id, safeFloor);
    this.player.setPosition(layout.entryX, layout.entryY);
    this.player.facing = 'right';
    this.mercenaryManager.syncWithPlayerDimension(this.player);
    this.mobManager.ensureDungeonFloorMobs(this.world, well.id, safeFloor);
    this.renderer.cameraX = (this.player.renderX + 0.5) * WORLD_CONFIG.tileSize;
    this.renderer.cameraY = (this.player.renderY + 0.5) * WORLD_CONFIG.tileSize;
    this.renderer.snapCamera?.(this.player);
    this.world.visualVersion++;
    SoundManager.playLevelUp();
    this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.3, `🚩 ANDAR ${safeFloor}`, '#10b981', this.worldTimeSec);
    this.addLog(`🚩 Você teleportou ao Checkpoint no Andar ${safeFloor}/100 (${layout.biome.name}).`, 'info');
    this.emitState();
    return true;
  }

  /**
   * Patch 5.1 Etapa A.5: Atalhos / Elevadores a cada 5 andares (5, 10, 15, 20...).
   */
  public descendToShortcut(targetFloor: number): boolean {
    const clampedTarget = Math.floor(targetFloor);
    if (clampedTarget < 5 || clampedTarget % 5 !== 0) {
      this.addLog('Atalhos do Poço estão disponíveis em múltiplos de 5 andares (5, 10, 15, 20...).', 'info');
      return false;
    }

    if (this.player.dungeonFloor > 0 && this.player.activeWellId) {
      const wellId = this.player.activeWellId;
      if (this.world.wellDungeon.isArenaLocked(wellId, this.player.dungeonFloor)) {
        this.addLog('🔒 Derrote o Boss da Arena antes de usar o Atalho!', 'combat');
        return false;
      }
      const unlocked = this.world.wellDungeon.getUnlockedShortcutFloors(wellId);
      if (!unlocked.includes(clampedTarget)) {
        this.addLog(`Atalho Andar ${clampedTarget} ainda não foi descoberto neste Poço.`, 'info');
        return false;
      }
      this.world.wellDungeon.crumblingPlatforms.clear();
      this.player.dungeonFloor = clampedTarget;
      this.world.wellDungeon.recordReachedFloor(wellId, clampedTarget);
      this.world.setDungeonContext(wellId, clampedTarget);
      const layout = this.world.wellDungeon.getFloorLayout(wellId, clampedTarget);
      this.player.setPosition(layout.entryX, layout.entryY);
      this.player.facing = 'right';
      this.mercenaryManager.syncWithPlayerDimension(this.player);
      this.mobManager.ensureDungeonFloorMobs(this.world, wellId, clampedTarget);
      this.renderer.cameraX = (this.player.renderX + 0.5) * WORLD_CONFIG.tileSize;
      this.renderer.cameraY = (this.player.renderY + 0.5) * WORLD_CONFIG.tileSize;
      this.renderer.snapCamera?.(this.player);
      this.world.visualVersion++;
      SoundManager.playLevelUp();
      this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.3, `🛗 ATALHO A.${clampedTarget}`, '#22d3ee', this.worldTimeSec);
      this.questManager.onDescendWellFloor(clampedTarget);
      this.addLog(`🛗 Elevador de Atalho levou você ao Andar ${clampedTarget}/100 (${layout.biome.name})!`, 'info');
      this.emitState();
      return true;
    }

    const well = this.world.wellDungeon.findWellNear(this.player.tileX, this.player.tileY, 5.5);
    if (!well) {
      this.addLog('Aproxime-se da borda do Poço para usar o Elevador de Atalhos.', 'info');
      return false;
    }
    if (!this.world.wellDungeon.canDescendFromOverworld(well.id)) {
      this.addLog('Instale primeiro a Escada Abissal na borda do Poço.', 'info');
      return false;
    }
    const unlocked = this.world.wellDungeon.getUnlockedShortcutFloors(well.id);
    if (!unlocked.includes(clampedTarget)) {
      this.addLog(`Atalho para o Andar ${clampedTarget} ainda não liberado (alcance o Andar ${clampedTarget} primeiro).`, 'info');
      return false;
    }

    this.player.overworldReturnPos = { x: well.spawnExitX, y: well.spawnExitY, z: 0 };
    this.player.activeWellId = well.id;
    this.player.dungeonFloor = clampedTarget;
    this.player.z = 0;
    this.player.buildingFloor = 0;
    this.player.activeBuildingId = null;
    this.world.setDungeonContext(well.id, clampedTarget);
    const layout = this.world.wellDungeon.getFloorLayout(well.id, clampedTarget);
    this.player.setPosition(layout.entryX, layout.entryY);
    this.player.facing = 'right';
    this.mercenaryManager.syncWithPlayerDimension(this.player);
    this.mobManager.ensureDungeonFloorMobs(this.world, well.id, clampedTarget);
    this.renderer.cameraX = (this.player.renderX + 0.5) * WORLD_CONFIG.tileSize;
    this.renderer.cameraY = (this.player.renderY + 0.5) * WORLD_CONFIG.tileSize;
    this.renderer.snapCamera?.(this.player);
    this.world.visualVersion++;
    SoundManager.playLevelUp();
    this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.3, `🛗 ATALHO A.${clampedTarget}`, '#22d3ee', this.worldTimeSec);
    this.questManager.onDescendWellFloor(clampedTarget);
    this.addLog(`🛗 Atalho Abissal: você desceu direto para o Andar ${clampedTarget}/100 (${layout.biome.name})!`, 'info');
    this.emitState();
    return true;
  }

  /**
   * B.5: Permite múltiplas Bases de Produção distribuídas pelos andares do Poço.
   */
  public buildProductionBase(): boolean {
    if (this.player.dungeonFloor <= 0 || !this.player.activeWellId) {
      this.addLog('Bases de Produção Abissais são instaladas em ilhas dentro de O Poço.', 'info');
      return false;
    }
    const wellId = this.player.activeWellId;
    const floor = this.player.dungeonFloor;
    if (!this.world.wellDungeon.isWalkable(wellId, floor, this.player.tileX, this.player.tileY)) {
      this.addLog('Posicione-se em um bloco firme da ilha para instalar a Base de Produção.', 'info');
      return false;
    }
    if (!this.consumeKitOrRaw('dungeon_base_kit', [{ id: 'plank', qty: 4 }, { id: 'raw_stone', qty: 4 }])) {
      this.addLog('Precisa de 1x Kit Base de Produção Abissal (ou 4 Tábuas + 4 Pedras Brutas).', 'info');
      return false;
    }
    const base = this.world.wellDungeon.addProductionBase(wellId, floor, this.player.tileX, this.player.tileY, this.totalTimeSec);
    SoundManager.playWoodChop();
    this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.3, '⛺ BASE DE PRODUÇÃO!', '#10b981', this.worldTimeSec);
    this.addLog(`⛺ ${base.name} instalada! Você pode manter múltiplas bases e receber bênçãos temporárias de run aqui.`, 'harvest');
    this.saveGame();
    this.emitState();
    return true;
  }

  /**
   * B.5: Concede upgrade temporário da run na Base/Checkpoint (perdido se trocar equipamento na cidade/Overworld).
   */
  public activateRunBlessing(kind: 'might' | 'bastion' | 'swift' = 'might'): boolean {
    if (this.player.dungeonFloor <= 0 || !this.player.activeWellId) {
      this.addLog('Bênçãos Temporárias de Run só podem ser ativadas em Bases de Produção ou Checkpoints de O Poço.', 'info');
      return false;
    }
    const nearBase = this.world.wellDungeon.findNearestProductionBase(
      this.player.activeWellId,
      this.player.dungeonFloor,
      this.player.tileX,
      this.player.tileY,
      5.5
    );
    const onMilestone = this.player.dungeonFloor % 10 === 0;
    if (!nearBase && !onMilestone) {
      this.addLog('Aproxime-se de uma Base de Produção ou vá a um andar de Checkpoint (10, 20...) para ativar Bênção de Run.', 'info');
      return false;
    }

    if (kind === 'might') {
      this.player.addTempRunUpgrade({ bonusAttack: 4, label: 'Fúria Abissal (+4 ATK)' });
    } else if (kind === 'bastion') {
      this.player.addTempRunUpgrade({ bonusDefense: 3, bonusMaxHp: 15, label: 'Égide do Poço (+3 DEF/+15 HP)' });
    } else {
      this.player.addTempRunUpgrade({ bonusSpeed: 0.18, label: 'Passo Etéreo (+18% Vel)' });
    }
    SoundManager.playLevelUp();
    this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.3, '⚡ UPGRADE DE RUN!', '#facc15', this.worldTimeSec);
    this.addLog('⚡ Upgrade Temporário de Run ativado! Atenção: trocar equipamento na cidade/Overworld remove todos os buffs de run.', 'info');
    this.saveGame();
    this.emitState();
    return true;
  }

  /**
   * D.4: Avalia cidades próximas a Poços abertos e aplica invasão de mobs quando sem defesa (guardas/muralhas).
   */
  public tickCityDefenses(forceLog: boolean = false): SettlementDefenseStatus[] {
    const threatened = this.world.settlementManager.getThreatenedSettlements(
      this.world,
      this.buildingManager,
      this.ambientNpcManager,
      95
    );
    for (const st of threatened) {
      if (st.isDefended) {
        if (forceLog) {
          this.addLog(
            `🛡 ${st.settlementName} repeliu batedores de ${st.nearestWellName} (${st.guardCount} guardas, ${st.wallCount} muralhas).`,
            'info'
          );
        }
        continue;
      }
      this.world.settlementManager.addProsperity(st.settlementId, -2);
      const settle = this.world.settlementManager.settlements.get(st.settlementId);
      if (settle && this.player.dungeonFloor === 0 && (this.player.z ?? 0) === 0) {
        const cx = settle.chunkX * WORLD_CONFIG.chunkSize + Math.floor(WORLD_CONFIG.chunkSize / 2);
        const cy = settle.chunkY * WORLD_CONFIG.chunkSize + Math.floor(WORLD_CONFIG.chunkSize / 2);
        let nearbyRaiders = 0;
        for (const m of this.mobManager.mobs.values()) {
          if (
            m.z === 0 &&
            (m.dungeonFloor ?? 0) === 0 &&
            m.isDungeonInvader &&
            Math.hypot(m.tileX - cx, m.tileY - cy) <= 24
          ) {
            nearbyRaiders++;
          }
        }
        if (nearbyRaiders < 4) {
          for (const [ox, oy] of [[-9, -6], [9, 6]]) {
            const raider = this.mobManager.createMob('abyss_crawler', cx + ox, cy + oy, 0);
            if (raider) {
              raider.isDungeonInvader = true;
              raider.isAggro = false;
            }
          }
        }
      }
      this.addLog(
        `⚠ INVASÃO EM ${st.settlementName}! Mobs de ${st.nearestWellName} atacam por falta de guardas/muralhas (-2 Prosperidade · Defesa ${st.defenseScore}/6).`,
        'combat'
      );
    }
    return threatened;
  }

  /**
   * B.5: Equipar / Desequipar item — ao trocar de item na cidade (Overworld SafeZone), limpa upgrades temporários da run.
   */
  public equipInventoryItem(slotIndex: number): boolean {
    const itemToEquip = this.player.inventory[slotIndex];
    const itemDef = itemToEquip ? ITEMS[itemToEquip.itemId] : null;
    const ok = this.player.equipItem(slotIndex);
    if (!ok) return false;

    if (itemDef) {
      const slotType =
        itemDef.type === 'weapon' || itemDef.type === 'shield' || itemDef.type === 'armor' || itemDef.type === 'helmet'
          ? itemDef.type
          : 'weapon';
      this.questManager.onEquipItem(itemDef.id, slotType);
      if (slotType === 'weapon') {
        this.markTutorialStep('step_combat');
      }
    }

    if (this.player.dungeonFloor === 0 && (this.world.isSafeZone(this.player.tileX, this.player.tileY) || this.player.z === 0)) {
      if (this.player.clearTempRunUpgrades()) {
        this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.3, 'RUN RESETADA', '#f97316', this.worldTimeSec);
        this.addLog('⚠ Você trocou de equipamento na cidade e perdeu todos os upgrades temporários da run!', 'info');
      }
    }
    this.saveGame();
    this.emitState();
    return true;
  }

  public unequipEquipmentSlot(slotKey: keyof PlayerEquipment): boolean {
    const ok = this.player.unequipSlot(slotKey);
    if (!ok) return false;

    if (this.player.dungeonFloor === 0 && (this.world.isSafeZone(this.player.tileX, this.player.tileY) || this.player.z === 0)) {
      if (this.player.clearTempRunUpgrades()) {
        this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.3, 'RUN RESETADA', '#f97316', this.worldTimeSec);
        this.addLog('⚠ Você removeu equipamento na cidade e perdeu todos os upgrades temporários da run!', 'info');
      }
    }
    this.saveGame();
    this.emitState();
    return true;
  }

  // Constrói ou coloca estrutura no tile à frente ou nas coordenadas informadas
  public buildStructure(
    type: StructureType,
    targetX?: number,
    targetY?: number
  ): boolean {
    if (this.player.dungeonFloor > 0) {
      this.addLog('Dentro de O Poço use Kits de Ponte e Escada Abissal (construções de superfície são do Overworld).', 'info');
      return false;
    }
    const front = this.harvestingManager.getFrontTileCoords(this.player);
    const placeX = targetX !== undefined ? targetX : front.x;
    const placeY = targetY !== undefined ? targetY : front.y;

    // Mapeamento completo de materiais para construção reformulada (Patch 1.3 Etapa B)
    const itemMap: Record<StructureType, { item: string; raw: { id: string; qty: number }[]; name: string }> = {
      campfire: { item: 'campfire_item', raw: [{ id: 'wood_log', qty: 2 }, { id: 'raw_stone', qty: 2 }], name: 'Fogueira' },
      farm_plot: { item: 'farm_plot_item', raw: [{ id: 'plank', qty: 2 }, { id: 'raw_stone', qty: 2 }], name: 'Canteiro de Trigo' },
      wall: { item: 'wooden_wall_item', raw: [{ id: 'plank', qty: 3 }], name: 'Parede de Madeira' },
      wall_stone: { item: 'stone_wall_item', raw: [{ id: 'raw_stone', qty: 4 }], name: 'Parede de Pedra Talhada' },
      floor: { item: 'wooden_floor_item', raw: [{ id: 'plank', qty: 2 }], name: 'Piso de Madeira' },
      floor_stone: { item: 'stone_floor_item', raw: [{ id: 'raw_stone', qty: 2 }], name: 'Piso de Paralelepípedo' },
      fence: { item: 'wooden_fence_item', raw: [{ id: 'plank', qty: 2 }], name: 'Cerca de Madeira' },
      door_wood: { item: 'wooden_door_item', raw: [{ id: 'plank', qty: 3 }, { id: 'iron_bar', qty: 1 }], name: 'Porta de Madeira Funcional' },
      chest_wood: { item: 'wooden_chest_item', raw: [{ id: 'plank', qty: 4 }, { id: 'iron_bar', qty: 1 }], name: 'Baú de Carvalho (40 Slots)' },
      torch: { item: 'wall_torch_item', raw: [{ id: 'wood_log', qty: 1 }, { id: 'coal', qty: 1 }], name: 'Tocha Fixa de Parede' },
      /* PATCH 5.0 ETAPA A.4: Automação desativada via comentário
      mining_rod: { item: 'mining_rod_item', raw: [{ id: 'iron_bar', qty: 3 }, { id: 'coal', qty: 2 }, { id: 'raw_stone', qty: 4 }], name: 'Sonda Mineradora' },
      robotic_arm: { item: 'robotic_arm_item', raw: [{ id: 'iron_bar', qty: 3 }, { id: 'plank', qty: 2 }], name: 'Braço Robótico' },
      power_plant: { item: 'power_plant_item', raw: [{ id: 'iron_bar', qty: 4 }, { id: 'copper_ore', qty: 4 }, { id: 'coal', qty: 3 }], name: 'Usina de Energia (Solar/Carvão)' },
      */
    };

    const conf = itemMap[type] || itemMap.wall;
    const hasItem = this.player.inventory.find((i) => i && i.itemId === conf.item && i.quantity > 0);

    let usedCrafted = false;
    if (hasItem) {
      usedCrafted = true;
    } else {
      // Checar se possui matéria-prima suficiente
      const canAffordRaw = conf.raw.every((mat) => {
        const found = this.player.inventory.find((i) => i && i.itemId === mat.id);
        return found && found.quantity >= mat.qty;
      });

      if (!canAffordRaw) {
        const rawReqStr = conf.raw.map((m) => `${m.qty}x ${m.id}`).join(' + ');
        this.addLog(`Você precisa de 1x ${conf.name} ou ${rawReqStr} no inventário para construir!`, 'info');
        return false;
      }
    }

    const placed = this.buildingManager.placeStructure(placeX, placeY, type, this.world, this.worldTimeSec, 1);
    if (placed) {
      if (usedCrafted) {
        this.player.removeItem(conf.item, 1);
      } else {
        for (const mat of conf.raw) {
          this.player.removeItem(mat.id, mat.qty);
        }
      }

      this.addLog(`${conf.name} construída com sucesso!`, 'harvest');
      this.questManager.onBuildStructure(type as any);
      this.tutorialManager.markMilestone('step_craft');
      SoundManager.playWoodChop();
      this.combatManager.addFloatingText(placeX + 0.5, placeY - 0.2, 'CONSTRUÍDO', '#f59e0b', this.worldTimeSec);
      this.saveGame();
      this.emitState();
      return true;
    } else {
      this.addLog('Não é possível construir neste local (terreno já ocupado ou obstruído sem overlap).', 'info');
      return false;
    }
  }

  // Desconstrói / Remove estrutura presente no tile especificado ou à frente com devolução de recursos
  public dismantleStructure(targetX?: number, targetY?: number): boolean {
    const front = this.harvestingManager.getFrontTileCoords(this.player);
    const disX = targetX !== undefined ? targetX : front.x;
    const disY = targetY !== undefined ? targetY : front.y;

    const existing = this.buildingManager.removeStructure(disX, disY);
    if (!existing) {
      this.addLog('Não há nenhuma estrutura para desconstruir neste local.', 'info');
      return false;
    }

    // Se for canteiro, remover também o vegetal associado
    this.farmingManager.crops.delete(`${disX},${disY}`);

    // Se for baú com itens estocados, dropa todos os itens no chão para não perder
    if (existing.structureType === 'chest_wood' && existing.chestItems) {
      const itemsToDrop = existing.chestItems.filter((i): i is InventoryItem => !!i);
      if (itemsToDrop.length > 0) {
        this.combatManager.groundLoots.push({
          id: `loot_chest_${Date.now()}`,
          tileX: disX,
          tileY: disY,
          items: itemsToDrop.map((it) => ({ itemId: it.itemId, quantity: it.quantity })),
          createdAtSec: this.worldTimeSec,
          expiresAtSec: this.worldTimeSec + 300,
          isPlayerCorpse: false,
          name: 'Espólios do Baú Desconstruído',
        });
        this.addLog(`Os itens estocados no baú caíram no chão como espólios!`, 'harvest');
      }
    }

    /* PATCH 5.0 ETAPA A.4: Automação desativada via comentário
    if (existing.structureType === 'mining_rod' && existing.outputBuffer && existing.outputBuffer.length > 0) { ... }
    */

    // Devolver material ao jogador
    const itemMap: Record<string, string> = {
      campfire: 'campfire_item',
      farm_plot: 'farm_plot_item',
      wall: 'wooden_wall_item',
      wall_stone: 'stone_wall_item',
      floor: 'wooden_floor_item',
      floor_stone: 'stone_floor_item',
      fence: 'wooden_fence_item',
      door_wood: 'wooden_door_item',
      chest_wood: 'wooden_chest_item',
      torch: 'wall_torch_item',
      /* PATCH 5.0 ETAPA A.4: mining_rod, robotic_arm, power_plant desativados */
    };
    const returnItemId = itemMap[existing.structureType] || 'plank';
    this.player.addItem(returnItemId, 1);

    SoundManager.playWoodChop();
    this.combatManager.addFloatingText(disX + 0.5, disY - 0.2, 'DESCONSTRUÍDO', '#38bdf8', this.worldTimeSec);
    this.addLog(`Você desconstruiu a estrutura e recuperou 1x ${returnItemId}!`, 'harvest');
    this.saveGame();
    this.emitState();
    return true;
  }

  // Abrir baú de 40 slots
  public openChest(tileX: number, tileY: number) {
    const struct = this.buildingManager.getStructureAt(tileX, tileY);
    if (!struct || struct.structureType !== 'chest_wood') return;

    this.activeChestCoords = { x: tileX, y: tileY };
    SoundManager.playLevelUp();
    this.addLog(`Você abriu o Baú de Carvalho (40 Slots).`, 'info');
    this.emitState();
  }

  // Fechar baú
  public closeChest() {
    this.activeChestCoords = null;
    this.saveGame();
    this.emitState();
  }

  // Transferir item da mochila para o baú
  public moveItemToChest(inventoryIndex: number, targetChestSlot?: number): boolean {
    if (!this.activeChestCoords) return false;
    const chestItems = this.buildingManager.getChestItems(this.activeChestCoords.x, this.activeChestCoords.y);
    if (!chestItems) return false;

    const playerItem = this.player.inventory[inventoryIndex];
    if (!playerItem) return false;

    let destSlot = targetChestSlot !== undefined ? targetChestSlot : chestItems.findIndex((s) => !s);
    if (destSlot === -1 || destSlot >= 40) {
      this.addLog('O baú está completamente cheio (capacidade 40/40)!', 'info');
      return false;
    }

    const existingInChest = chestItems[destSlot];
    if (existingInChest) {
      if (existingInChest.itemId === playerItem.itemId) {
        existingInChest.quantity += playerItem.quantity;
        this.player.inventory[inventoryIndex] = null;
      } else {
        this.player.inventory[inventoryIndex] = existingInChest;
        chestItems[destSlot] = playerItem;
      }
    } else {
      chestItems[destSlot] = playerItem;
      this.player.inventory[inventoryIndex] = null;
    }

    SoundManager.playClick();
    this.saveGame();
    this.emitState();
    return true;
  }

  // Transferir item do baú para a mochila
  public moveItemFromChest(chestSlotIndex: number, targetInventoryIndex?: number): boolean {
    if (!this.activeChestCoords) return false;
    const chestItems = this.buildingManager.getChestItems(this.activeChestCoords.x, this.activeChestCoords.y);
    if (!chestItems) return false;

    const chestItem = chestItems[chestSlotIndex];
    if (!chestItem) return false;

    let destInvSlot = targetInventoryIndex !== undefined ? targetInventoryIndex : this.player.inventory.findIndex((s) => !s);
    if (destInvSlot < 0) {
      destInvSlot = this.player.inventory.length;
      this.player.inventory.push(null);
    }

    const existingInInv = this.player.inventory[destInvSlot];
    if (existingInInv) {
      if (existingInInv.itemId === chestItem.itemId) {
        existingInInv.quantity += chestItem.quantity;
        chestItems[chestSlotIndex] = null;
      } else {
        chestItems[chestSlotIndex] = existingInInv;
        this.player.inventory[destInvSlot] = chestItem;
      }
    } else {
      this.player.inventory[destInvSlot] = chestItem;
      chestItems[chestSlotIndex] = null;
    }

    SoundManager.playClick();
    this.saveGame();
    this.emitState();
    return true;
  }

  // Estudar Manual de Habilidade a partir de um slot do inventário
  public learnManual(slotIndex: number): boolean {
    const item = this.player.inventory[slotIndex];
    if (!item) return false;
    const res = this.skillManager.learnSkillManual(item.itemId, this.player, this);
    if (res.message) {
      this.addLog(res.message, res.success ? 'harvest' : 'info');
    }
    if (res.success && this.tutorialManager.markMilestone('step_skill')) {
      this.addLog('🎓 Tutorial [5/5]: Estudo de Manual concluído!', 'info');
    }
    this.emitState();
    this.saveGame();
    return res.success;
  }

  public rebuildCitiesAndRoads() {
    this.world.invalidateChunks();
    const roadGraph = this.world.rebuildRoadGraph();
    this.npcManager.registerRoadTravelers(roadGraph);
    this.ambientNpcManager.seedFromWorld(this.world);
    this.emitState();
  }

  private checkZLevelTransitions() {
    const coordKey = `${this.player.tileX},${this.player.tileY},f${this.player.buildingFloor ?? 0}`;
    if (this.lastZTransitionCoord === coordKey) {
      return;
    }
    const currentZ = this.player.z ?? 0;
    const currentFloor = this.player.buildingFloor ?? 0;

    // 0. Verificar escadas internas de prédios multi-andar (Floor 0 <-> Floor 1 <-> Floor 2)
    let tile = this.world.getTile(this.player.tileX, this.player.tileY, currentZ);
    if (currentFloor > 0) {
      const flData = this.world.settlementManager.getBuildingFloorData(
        this.player.tileX,
        this.player.tileY,
        currentZ,
        currentFloor,
        this.player.activeBuildingId
      );
      if (flData) {
        tile = flData.floor.grid[flData.localY * flData.floor.width + flData.localX] as TileType;
        if (tile === TileType.STAIRS_UP && currentFloor + 1 < (flData.building.floors ?? 1)) {
          this.player.buildingFloor = currentFloor + 1;
          this.player.activeBuildingId = flData.building.id;
          this.lastZTransitionCoord = `${this.player.tileX},${this.player.tileY},f${this.player.buildingFloor}`;
          SoundManager.playLevelUp();
          this.addLog(`▲ Você subiu para o ${this.player.buildingFloor + 1}º andar de ${flData.building.name} (Z=${currentZ}.${this.player.buildingFloor}).`, 'info');
          this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.2, `▲ ${this.player.buildingFloor + 1}º ANDAR`, '#facc15', this.worldTimeSec);

          const nextFl = flData.building.floorGrids?.[this.player.buildingFloor];
          if (
            this.player.buildingFloor >= 2 &&
            nextFl?.miniBossSpawnLocal &&
            !this.spawnedAtticBossBuildings.has(flData.building.id)
          ) {
            this.spawnedAtticBossBuildings.add(flData.building.id);
            const bossGx = flData.building.x + nextFl.miniBossSpawnLocal.x;
            const bossGy = flData.building.y + nextFl.miniBossSpawnLocal.y;
            const chunk = this.world.settlementManager.getBuildingById(flData.building.id)?.settlement;
            const worldBossX = (chunk?.chunkX ?? Math.floor(this.player.tileX / 100)) * 100 + bossGx;
            const worldBossY = (chunk?.chunkY ?? Math.floor(this.player.tileY / 100)) * 100 + bossGy;
            const guard = this.mobManager.createMob(nextFl.miniBossSpawnLocal.mobId, worldBossX, worldBossY, currentZ, {
              buildingFloor: this.player.buildingFloor,
              buildingId: flData.building.id,
            });
            if (guard) {
              guard.isAggro = true;
              this.addLog(`⚠ O guardião ${guard.def.name} protege o baú épico do 3º andar de ${flData.building.name}!`, 'combat');
            }
          }
          this.emitState();
          return;
        }
        if (tile === TileType.STAIRS_DOWN) {
          this.player.buildingFloor = Math.max(0, currentFloor - 1);
          if (this.player.buildingFloor === 0) {
            this.player.activeBuildingId = null;
          }
          this.lastZTransitionCoord = `${this.player.tileX},${this.player.tileY},f${this.player.buildingFloor}`;
          SoundManager.playFootstep();
          this.addLog(
            this.player.buildingFloor === 0
              ? `▼ Você desceu ao térreo de ${flData.building.name}.`
              : `▼ Você desceu para o ${this.player.buildingFloor + 1}º andar de ${flData.building.name}.`,
            'info'
          );
          this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.2, `▼ ${this.player.buildingFloor + 1}º ANDAR`, '#38bdf8', this.worldTimeSec);
          this.emitState();
          return;
        }
      }
    } else if (tile === TileType.STAIRS_UP) {
      const building = this.world.settlementManager.getBuildingAt(this.player.tileX, this.player.tileY, currentZ);
      if (building && (building.floors ?? 1) > 1 && building.floorGrids?.[1]) {
        this.player.buildingFloor = 1;
        this.player.activeBuildingId = building.id;
        this.lastZTransitionCoord = `${this.player.tileX},${this.player.tileY},f1`;
        SoundManager.playLevelUp();
        this.addLog(`▲ Você subiu a escadaria interna para o 2º andar de ${building.name} (Z=${currentZ}.1).`, 'info');
        this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.2, '▲ 2º ANDAR', '#facc15', this.worldTimeSec);
        this.emitState();
        return;
      }
    }

    if (tile === TileType.STAIRS_UP && currentFloor === 0) {
      if (currentZ < LOCAL_Z_MAX) {
        this.player.z = currentZ + 1;
        this.player.buildingFloor = 0;
        this.player.activeBuildingId = null;
        this.lastZTransitionCoord = `${this.player.tileX},${this.player.tileY},f0`;
        SoundManager.playLevelUp();
        const layerName = getZLayerName(this.player.z);
        this.addLog(`▲ Você subiu as escadas para a camada Z=${this.player.z} (${layerName}).`, 'info');
        this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.2, `▲ Z=${this.player.z}`, '#38bdf8', this.worldTimeSec);
        const destTile = this.world.getTile(this.player.tileX, this.player.tileY, this.player.z);
        if (this.world.isSolid(this.player.tileX, this.player.tileY, this.player.z) || (destTile !== TileType.STAIRS_DOWN && destTile !== TileType.RAMP_DOWN)) {
          if (this.world.isSolid(this.player.tileX, this.player.tileY, this.player.z)) {
            this.world.setTile(this.player.tileX, this.player.tileY, TileType.STAIRS_DOWN, false, this.player.z);
          }
        }
        this.emitState();
      }
    } else if (tile === TileType.RAMP_UP && currentFloor === 0) {
      if (currentZ < LOCAL_Z_MAX) {
        this.player.z = currentZ + 1;
        this.player.buildingFloor = 0;
        this.player.activeBuildingId = null;
        this.lastZTransitionCoord = `${this.player.tileX},${this.player.tileY},f0`;
        SoundManager.playFootstep();
        const layerName = getZLayerName(this.player.z);
        this.addLog(`▲ Você subiu a rampa de elevação para Z=${this.player.z} (${layerName}).`, 'info');
        this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.2, `▲ Z=${this.player.z}`, '#38bdf8', this.worldTimeSec);
        if (this.world.isSolid(this.player.tileX, this.player.tileY, this.player.z)) {
          this.world.setTile(this.player.tileX, this.player.tileY, TileType.RAMP_DOWN, false, this.player.z);
        }
        this.emitState();
      }
    } else if (tile === TileType.STAIRS_DOWN && currentFloor === 0) {
      if (currentZ > LOCAL_Z_MIN) {
        this.player.z = currentZ - 1;
        this.player.buildingFloor = 0;
        this.player.activeBuildingId = null;
        this.lastZTransitionCoord = `${this.player.tileX},${this.player.tileY},f0`;
        SoundManager.playLevelUp();
        const layerName = getZLayerName(this.player.z);
        this.addLog(`▼ Você desceu as escadas para a camada Z=${this.player.z} (${layerName}).`, 'info');
        this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.2, `▼ Z=${this.player.z}`, '#a855f7', this.worldTimeSec);
        if (this.world.isSolid(this.player.tileX, this.player.tileY, this.player.z)) {
          this.world.setTile(this.player.tileX, this.player.tileY, TileType.STAIRS_UP, false, this.player.z);
        }
        this.emitState();
      }
    } else if (tile === TileType.RAMP_DOWN && currentFloor === 0) {
      if (currentZ > -3) {
        this.player.z = currentZ - 1;
        this.player.buildingFloor = 0;
        this.player.activeBuildingId = null;
        this.lastZTransitionCoord = `${this.player.tileX},${this.player.tileY},f0`;
        SoundManager.playFootstep();
        const layerName = getZLayerName(this.player.z);
        this.addLog(`▼ Você desceu a rampa para a camada Z=${this.player.z} (${layerName}).`, 'info');
        this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.2, `▼ Z=${this.player.z}`, '#a855f7', this.worldTimeSec);
        if (this.world.isSolid(this.player.tileX, this.player.tileY, this.player.z)) {
          const floorTile = Z_LAYER_INFO[this.player.z]?.defaultFloor ?? TileType.GRASS;
          this.world.setTile(this.player.tileX, this.player.tileY, floorTile, false, this.player.z);
        }
        this.emitState();
      }
    } else if (tile === TileType.PIT_HOLE && currentFloor === 0) {
      if (currentZ > -3) {
        this.player.z = currentZ - 1;
        this.player.buildingFloor = 0;
        this.player.activeBuildingId = null;
        this.lastZTransitionCoord = `${this.player.tileX},${this.player.tileY},f0`;
        SoundManager.playHit();
        this.player.survival.hp = Math.max(1, this.player.survival.hp - 15);
        const layerName = getZLayerName(this.player.z);
        this.addLog(`⚠ QUEDA LIVRE! Você despencou no buraco para Z=${this.player.z} (${layerName}) e sofreu 15 de dano de queda!`, 'death');
        this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.2, 'QUEDA! -15 HP', '#ef4444', this.worldTimeSec);
        const floorTile = Z_LAYER_INFO[this.player.z]?.defaultFloor ?? TileType.CAVE_FLOOR;
        if (this.world.isSolid(this.player.tileX, this.player.tileY, this.player.z)) {
          this.world.setTile(this.player.tileX, this.player.tileY, floorTile, false, this.player.z);
        }
        this.emitState();
      }
    } else {
      this.lastZTransitionCoord = '';
    }
  }

  private handleCanvasClick(e: MouseEvent) {
    if (this.isPaused || this.pendingLevelUpDraft) return;
    const canvas = e.currentTarget as HTMLCanvasElement;
    const mapped = this.renderer.screenToTile?.(e.clientX, e.clientY, canvas);
    let worldTileX: number;
    let worldTileY: number;

    if (mapped) {
      worldTileX = mapped.tileX;
      worldTileY = mapped.tileY;
    } else {
      const rect = canvas.getBoundingClientRect();
      const clickScreenX = e.clientX - rect.left;
      const clickScreenY = e.clientY - rect.top;

      const screenCenterX = Math.floor(canvas.width / 2);
      const screenCenterY = Math.floor(canvas.height / 2);

      const originScreenX = screenCenterX - this.renderer.cameraX;
      const originScreenY = screenCenterY - this.renderer.cameraY;

      worldTileX = Math.floor((clickScreenX - originScreenX) / WORLD_CONFIG.tileSize);
      worldTileY = Math.floor((clickScreenY - originScreenY) / WORLD_CONFIG.tileSize);
    }

    // Patch 3.0 (Etapa A.5): Clique com Grappling Hook ativo lança o gancho para a ilha/âncora
    if (this.isGrappleMode && this.player.dungeonFloor > 0 && this.player.activeWellId) {
      this.useGrapplingHook(worldTileX, worldTileY);
      return;
    }

    // Checar se clicou em um NPC comerciante (Overworld ou Extensão de Poço pacificado)
    if (this.player.dungeonFloor === 0 || (this.player.dungeonFloor === 1 && !!this.player.activeWellId)) {
      for (const npc of this.npcManager.merchants.values()) {
        if (
          (npc.z ?? 0) === (this.player.z ?? 0) &&
          (npc.wellId ?? null) === (this.player.activeWellId ?? null) &&
          (npc.dungeonFloor ?? 0) === this.player.dungeonFloor &&
          Math.abs(npc.tileX - worldTileX) <= 1 &&
          Math.abs(npc.tileY - worldTileY) <= 1
        ) {
          this.activeMerchantId = npc.id;
          this.questManager.onTalkToNpc(npc.id);
          this.npcManager.triggerSpeech(npc.id, 'Em que posso ajudar?', this.totalTimeSec, 3.5);
          SoundManager.playClick();
          this.addLog(`Você abriu as negociações com ${npc.name} (${npc.title}).`, 'info');
          this.emitState();
          return;
        }
      }
    }
    if (this.player.dungeonFloor === 0) {
      const distPlayerToClick = Math.hypot(this.player.tileX - worldTileX, this.player.tileY - worldTileY);
      if (distPlayerToClick <= 5.5) {
        // D.3: Clique em Mural de Madeira
        const boards = getActiveQuestBoards(this.world, this.player.tileX, this.player.tileY, this.player.z);
        const clickedBoard = boards.find(
          (b) => Math.abs(b.tileX - worldTileX) <= 1 && Math.abs(b.tileY - worldTileY) <= 1
        );
        if (clickedBoard) {
          this.requestDiegeticModal('quest_board', { tab: 'quests' });
          SoundManager.playClick();
          this.addLog(`🪵 Mural de Madeira aberto: "${clickedBoard.name}".`, 'info');
          return;
        }

        // D.4: Clique em Emissário de Facção ao lado do Mural
        const envoys = getActiveFactionEnvoys(this.world, this.player.tileX, this.player.tileY, this.player.z);
        const clickedEnvoy = envoys.find(
          (ev) => Math.abs(ev.tileX - worldTileX) <= 1 && Math.abs(ev.tileY - worldTileY) <= 1
        );
        if (clickedEnvoy) {
          this.requestDiegeticModal('quest_board', {
            tab: clickedEnvoy.defaultTab,
            focusFactionId: clickedEnvoy.factionId,
          });
          SoundManager.playClick();
          this.addLog(`🏛 ${clickedEnvoy.name}: "${clickedEnvoy.dialogue}"`, 'info');
          return;
        }

        // D.2: Clique no balcão/edifício da Loja Física de Upgrades
        const shops = getActiveUpgradeShops(this.world, this.player.tileX, this.player.tileY, this.player.z);
        const clickedShop = shops.find(
          (s) =>
            (Math.abs(s.tileX - worldTileX) <= 1 && Math.abs(s.tileY - worldTileY) <= 1) ||
            (Math.abs(s.doorX - worldTileX) <= 1 && Math.abs(s.doorY - worldTileY) <= 1)
        );
        if (clickedShop) {
          this.requestDiegeticModal('upgrade_shop');
          SoundManager.playClick();
          this.addLog(`🫧 Loja Física de Upgrades aberta: ${clickedShop.name}.`, 'info');
          return;
        }

        // D.5: Clique em Mercenário na vila
        const clickedMerc = this.mercenaryManager.getMercenaryAt(
          worldTileX,
          worldTileY,
          this.player.z,
          this.player.dungeonFloor
        );
        if (clickedMerc) {
          this.requestDiegeticModal('mercenary', { focusMercId: clickedMerc.def.id });
          SoundManager.playClick();
          return;
        }

        // D.6: Clique em Cama Pública na superfície/vila para salvar a run
        const publicBeds = getActivePublicBeds(this.world, this.player.tileX, this.player.tileY, this.player.z);
        const clickedPubBed = publicBeds.find(
          (b) => Math.abs(b.tileX - worldTileX) <= 1 && Math.abs(b.tileY - worldTileY) <= 1
        );
        if (clickedPubBed) {
          this.sleepAndSaveAtBed(clickedPubBed.name);
          return;
        }
      }

      // Checar se clicou em uma Placa Imobiliária ou Cama próxima
      for (const prop of this.housingManager.properties.values()) {
        if (prop.z !== (this.player.z ?? 0)) continue;
        const distPlayerToClick = Math.hypot(this.player.tileX - worldTileX, this.player.tileY - worldTileY);
        if (distPlayerToClick <= 4.5) {
          if (Math.abs(prop.signTileX - worldTileX) <= 1 && Math.abs(prop.signTileY - worldTileY) <= 1) {
            this.activePropertyId = prop.id;
            SoundManager.playClick();
            this.emitState();
            return;
          }
          if (Math.abs(prop.bedTileX - worldTileX) <= 1 && Math.abs(prop.bedTileY - worldTileY) <= 1) {
            if (prop.isOwned || prop.id === 'prop_borda_inn') {
              this.sleepAndSaveAtBed(prop.name, prop.isOwned ? prop.id : undefined);
            } else {
              this.activePropertyId = prop.id;
              this.emitState();
            }
            return;
          }
        }
      }
    }

    const playerFloor = this.player.buildingFloor ?? 0;
    const playerWellId = this.player.activeWellId ?? null;
    const playerDungeonFloor = this.player.dungeonFloor ?? 0;

    // Patch 5.1 Etapa C.3: Clique direto em uma Lootbox física próxima abre na hora
    if (playerDungeonFloor > 0 && playerWellId) {
      const distPlayerToClick = Math.hypot(this.player.tileX - worldTileX, this.player.tileY - worldTileY);
      if (distPlayerToClick <= 3.2) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const cx = worldTileX + dx;
            const cy = worldTileY + dy;
            if (this.world.wellDungeon.isLootboxAt(playerWellId, playerDungeonFloor, cx, cy)) {
              this.openDungeonLootbox(cx, cy);
              return;
            }
          }
        }
      }
    }

    let foundMobUid: string | null = null;
    for (const [uid, mob] of this.mobManager.mobs.entries()) {
      if (
        (mob.z ?? 0) === (this.player.z ?? 0) &&
        (mob.buildingFloor ?? 0) === playerFloor &&
        (mob.wellId ?? null) === playerWellId &&
        (mob.dungeonFloor ?? 0) === playerDungeonFloor &&
        Math.abs(mob.tileX - worldTileX) <= 1 &&
        Math.abs(mob.tileY - worldTileY) <= 1
      ) {
        foundMobUid = uid;
        break;
      }
    }

    if (foundMobUid) {
      this.combatManager.setTarget(foundMobUid);
      const mob = this.mobManager.mobs.get(foundMobUid);
      if (mob) {
        this.addLog(`Alvo marcado: ${mob.def.name} (HP: ${mob.currentHp}/${mob.def.maxHp})`, 'combat');
      }
    } else {
      if (this.combatManager.targetMobUid) {
        this.combatManager.setTarget(null);
        this.addLog('Alvo desmarcado.', 'info');
      }
    }
  }

  private handleKeyDown(e: KeyboardEvent) {
    if (this.isPaused || this.pendingLevelUpDraft) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }

    if (e.code === 'F3') {
      e.preventDefault();
      this.showF3Diagnostic = !this.showF3Diagnostic;
      this.emitState();
      return;
    }

    this.keysDown.add(e.code);

    this.player.isOverweight = this.isPlayerOverweight();
    const inWellDungeon = this.player.dungeonFloor > 0 && !!this.player.activeWellId;
    if (inWellDungeon) {
      // Patch 5.2 (B.1): Se estiver encostado numa corda, [W]/[ArrowUp] sobe a corda em vez de pular; [Space] sempre pula
      const wellId = this.player.activeWellId!;
      const floor = this.player.dungeonFloor;
      const cx = Math.floor(this.player.renderX + 0.5);
      const bodyY = Math.floor(this.player.renderY + 0.55);
      const footY = Math.floor(this.player.renderY + 0.9);
      const headY = Math.floor(this.player.renderY + 0.22);
      const isTouchingRope =
        this.world.wellDungeon.isRopeAt(wellId, floor, cx, bodyY) ||
        this.world.wellDungeon.isRopeAt(wellId, floor, cx, footY) ||
        this.world.wellDungeon.isRopeAt(wellId, floor, cx, headY);
      const isUpJumpKey = (e.code === 'KeyW' || e.code === 'ArrowUp') && !this.player.isClimbingRope && !this.player.isClimbingWall && !isTouchingRope;
      if (e.code === 'Space' || isUpJumpKey) {
        if (this.player.isOverweight) {
          this.warnOverweight();
        } else if (this.player.jump()) {
          SoundManager.playFootstep();
        }
      }
      if (e.code === 'KeyE') {
        this.interact();
      }
      if (e.code === 'KeyB') {
        this.buildDungeonBridge();
      }
      if (e.code === 'KeyR') {
        this.placeDungeonRope();
      }
      if (e.code === 'KeyV') {
        this.returnToRimVillage();
      }
    } else {
      if (e.code === 'KeyE' || e.code === 'Space') {
        this.interact();
      }
    }
    if (e.code === 'KeyF') {
      this.consumeHotbarItem();
    }
    if (e.code === 'KeyX') {
      this.dismantleStructure();
    }
    if (e.code === 'KeyG') {
      this.toggleGrappleMode();
    }
    if (e.code === 'Escape' && this.isGrappleMode) {
      this.isGrappleMode = false;
      this.emitState();
    }

    if (e.code.startsWith('Digit')) {
      const num = parseInt(e.code.replace('Digit', ''), 10);
      if (num >= 1 && num <= 6) {
        this.castSkill(num);
      } else if (num >= 7 && num <= 8) {
        this.selectHotbarSlot(num - 1);
      }
    }

    if (e.code === 'Tab') {
      e.preventDefault();
      this.targetNearestMob();
    }
  }

  // Executa uma habilidade ativa (via teclado 1-6 ou clique no HUD) equipada de Boss
  public castSkill(keyOrId: number | string): boolean {
    let skillId = '';
    if (typeof keyOrId === 'number') {
      const equippedId = this.skillManager.getSkillAtSlot(keyOrId - 1);
      if (!equippedId) {
        this.addLog(
          `Slot [${keyOrId}] vazio! Derrote Bosses para obter Skills e equipe-as na Matriz 8x8 [N].`,
          'info'
        );
        return false;
      }
      skillId = equippedId;
    } else {
      skillId = keyOrId;
    }
    const res = this.skillManager.castSkill(skillId, this.player, this, this.skillTree.computeBonuses());
    if (res.message) {
      this.addLog(res.message, res.success ? 'combat' : 'info');
    }
    if (res.success && this.tutorialManager.markMilestone('step_skill')) {
      this.addLog('🎓 Tutorial [5/5]: Uso de Skill de Boss concluído!', 'info');
    }
    this.emitState();
    return res.success;
  }

  private targetNearestMob() {
    let nearestUid: string | null = null;
    let minDistance = 999;
    const playerFloor = this.player.buildingFloor ?? 0;
    const playerWellId = this.player.activeWellId ?? null;
    const playerDungeonFloor = this.player.dungeonFloor ?? 0;

    for (const [uid, mob] of this.mobManager.mobs.entries()) {
      if (
        (mob.z ?? 0) !== (this.player.z ?? 0) ||
        (mob.buildingFloor ?? 0) !== playerFloor ||
        (mob.wellId ?? null) !== playerWellId ||
        (mob.dungeonFloor ?? 0) !== playerDungeonFloor
      ) {
        continue;
      }
      const dist = Math.hypot(mob.tileX - this.player.tileX, mob.tileY - this.player.tileY);
      if (dist < minDistance && dist <= 8) {
        minDistance = dist;
        nearestUid = uid;
      }
    }

    this.combatManager.setTarget(nearestUid);
    if (nearestUid) {
      const mob = this.mobManager.mobs.get(nearestUid);
      if (mob) this.addLog(`Alvo selecionado: ${mob.def.name}`, 'combat');
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keysDown.delete(e.code);
  }


  // Consumir item ativo da hotbar via atalho [F]
  public consumeHotbarItem(): boolean {
    const activeItem = this.player.inventory[this.player.activeHotbarIndex];
    if (activeItem && activeItem.itemId.startsWith('skill_manual_')) {
      return this.learnManual(this.player.activeHotbarIndex);
    }
    if (activeItem && activeItem.itemId === 'hearthstone_item') {
      return this.recallToHome().success;
    }

    const res = this.player.useActiveItem();
    if (res.used) {
      SoundManager.playConsume();
      this.addLog(res.message, 'info');
      this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.2, '+USO', '#10b981', this.worldTimeSec);
      this.emitState();
      return true;
    } else {
      this.addLog(res.message, 'info');
      return false;
    }
  }

  // Consumir item específico do inventário
  public consumeInventoryItem(index: number): boolean {
    const item = this.player.inventory[index];
    if (!item) return false;

    if (item.itemId.startsWith('skill_manual_')) {
      return this.learnManual(index);
    }
    if (item.itemId === 'hearthstone_item') {
      return this.recallToHome().success;
    }

    const def = ITEMS[item.itemId];
    if (!def || def.type !== 'consumable') {
      this.addLog(`${def ? def.name : 'Este item'} não é consumível.`, 'info');
      return false;
    }
    if (def.foodRestore) {
      this.player.survival.eat(def.foodRestore, def.staminaRestore || 0);
      this.questManager.onForageFood(1);
      this.tutorialManager.markMilestone('step_forage');
    } else if (def.staminaRestore) {
      this.player.survival.eat(0, def.staminaRestore);
      this.tutorialManager.markMilestone('step_forage');
    }
    if (def.hpRestore) this.player.survival.heal(def.hpRestore);
    SoundManager.playConsume();
    this.addLog(`Você consumiu ${def.name}.`, 'info');
    this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.2, '+USO', '#10b981', this.worldTimeSec);
    this.player.removeItem(item.itemId, 1);
    this.emitState();
    return true;
  }

  public selectHotbarSlot(index: number) {
    if (index >= 0 && index < 8) {
      this.player.activeHotbarIndex = index;
      SoundManager.playClick();
      const item = this.player.inventory[index];
      if (item) {
        const def = ITEMS[item.itemId];
        this.addLog(`Selecionado: ${def ? def.name : item.itemId}`, 'info');
      }
      this.emitState();
    }
  }

  // Mover ou trocar itens entre slots com suporte a drag and drop
  public moveInventorySlot(fromIndex: number, toIndex: number, splitQuantity?: number): boolean {
    const ok = this.player.moveOrSwapSlot(fromIndex, toIndex, splitQuantity);
    if (ok) {
      SoundManager.playClick();
      this.emitState();
      this.saveGame();
    }
    return ok;
  }

  // Dividir pilha de um slot
  public splitInventorySlot(slotIndex: number, amount?: number): boolean {
    const ok = this.player.splitSlot(slotIndex, amount);
    if (ok) {
      SoundManager.playClick();
      this.emitState();
      this.saveGame();
    }
    return ok;
  }

  // Vender item do inventário por moedas (preço base em cobres)
  public sellItem(slotIndex: number, quantity: number = 1): { success: boolean; message: string; earnedCopper: number } {
    const item = this.player.inventory[slotIndex];
    if (!item) {
      return { success: false, message: 'Nenhum item selecionado para venda.', earnedCopper: 0 };
    }
    const def = ITEMS[item.itemId];
    if (!def || !def.tradeable || !def.basePrice) {
      return { success: false, message: `${def ? def.name : 'Este item'} não possui valor de troca comercial.`, earnedCopper: 0 };
    }

    const qtyToSell = Math.min(item.quantity, Math.max(1, Math.floor(quantity)));
    const unitPrice = calculateItemPrice(item.itemId, 1.0, 1.0, 0, true);
    const totalEarned = unitPrice * qtyToSell;

    this.player.removeFromSlot(slotIndex, qtyToSell);
    this.player.addMoney(totalEarned);
    this.player.isOverweight = this.isPlayerOverweight();

    SoundManager.playLevelUp();
    this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.3, `+${formatCurrency(totalEarned)}`, '#facc15', this.worldTimeSec);
    this.addLog(`Você vendeu ${qtyToSell}x ${def.name} por ${formatCurrency(totalEarned)}. Saldo: ${formatCurrency(this.player.wallet)}.`, 'harvest');
    this.saveGame();
    this.emitState();

    return { success: true, message: `Vendido ${qtyToSell}x ${def.name} por ${formatCurrency(totalEarned)}.`, earnedCopper: totalEarned };
  }

  // Ordenar inventário automaticamente
  public sortInventory(by: 'name' | 'weight' | 'type') {
    this.player.sortInventory(by);
    SoundManager.playClick();
    this.addLog(`Mochila organizada por ${by === 'name' ? 'Nome' : by === 'weight' ? 'Peso' : 'Tipo'}.`, 'info');
    this.emitState();
    this.saveGame();
  }

  // Comprar de uma loja de NPC com cálculo de reputação de facção
  public buyFromShop(npcId: string, itemId: string, quantity: number = 1): { success: boolean; message: string; costCopper: number } {
    const npc = this.npcManager.merchants.get(npcId);
    const factionId = npc?.factionId || 'faction_porto_seguro';
    const tier = this.factionManager.getTier(factionId);
    const treeBonuses = this.skillTree.computeBonuses();
    const res = this.npcManager.buyItem(
      npcId,
      itemId,
      quantity,
      this.player,
      tier.priceModifier,
      !tier.canTrade,
      treeBonuses.shopBuyDiscount
    );

    if (res.success) {
      SoundManager.playLevelUp();
      this.addLog(res.message, 'harvest');
      this.questManager.onHarvestItem(itemId, quantity);
      this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.3, `-${formatCurrency(res.costCopper)}`, '#facc15', this.worldTimeSec);
      // Ganho sutil de reputação por apoiar a economia local
      this.factionManager.modifyReputation(factionId, 1, 'Comércio local');
      // Prosperidade do assentamento local
      if (npc) {
        const s = this.world.settlementManager.getSettlementAtTile(npc.tileX, npc.tileY, npc.z);
        if (s) {
          const pRes = this.world.settlementManager.addProsperity(s.id, 1);
          if (pRes.stageChanged) {
            this.addLog(`🏗 CRESCIMENTO: ${s.name} evoluiu de estágio com o aquecimento comercial!`, 'info');
          }
        }
      }
      this.saveGame();
    } else {
      SoundManager.playHit();
      this.addLog(`Negociação: ${res.message}`, 'info');
    }
    this.emitState();
    return res;
  }

  // Vender para uma loja de NPC com cálculo de reputação de facção e demanda exótica na superfície (+35%)
  public sellToShop(npcId: string, slotIndex: number, quantity: number = 1): { success: boolean; message: string; earnedCopper: number } {
    const npc = this.npcManager.merchants.get(npcId);
    const factionId = npc?.factionId || 'faction_porto_seguro';
    const tier = this.factionManager.getTier(factionId);
    const treeBonuses = this.skillTree.computeBonuses();
    const soldItemId = this.player.inventory[slotIndex]?.itemId;
    const isSurfaceMerchant = (npc?.dungeonFloor ?? 0) === 0;
    const isDungeonExport = !!(soldItemId && isSurfaceMerchant && isDungeonCommodity(soldItemId));
    const res = this.npcManager.sellItem(
      npcId,
      slotIndex,
      quantity,
      this.player,
      tier.priceModifier,
      !tier.canTrade,
      treeBonuses.shopSellBonus
    );

    if (res.success) {
      SoundManager.playLevelUp();
      this.addLog(
        isDungeonExport ? `${res.message} 💎 Demanda de Superfície (+35%)!` : res.message,
        'harvest'
      );
      this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.3, `+${formatCurrency(res.earnedCopper)}`, '#facc15', this.worldTimeSec);
      this.factionManager.modifyReputation(factionId, 1, isDungeonExport ? 'Exportação abissal' : 'Venda de insumos');
      // Prosperidade do assentamento local
      if (npc) {
        const s = this.world.settlementManager.getSettlementAtTile(npc.tileX, npc.tileY, npc.z);
        if (s) {
          const pRes = this.world.settlementManager.addProsperity(s.id, isDungeonExport ? 2 : 1);
          if (pRes.stageChanged) {
            this.addLog(`🏗 CRESCIMENTO: ${s.name} evoluiu de estágio com o suprimento de insumos!`, 'info');
          }
        }
      }
      this.saveGame();
    } else {
      SoundManager.playHit();
      this.addLog(`Venda: ${res.message}`, 'info');
    }
    this.emitState();
    return res;
  }

  public buyFactionRimUpgrade(upgradeId: string): { success: boolean; message: string } {
    const def = FACTION_RIM_UPGRADES.find((u) => u.id === upgradeId);
    if (!def) {
      return { success: false, message: 'Upgrade desconhecido.' };
    }
    const tierKeyMap: Record<string, keyof AbyssUpgrades> = {
      oxygen_tank: 'oxygenTankTier',
      rope_mastery: 'ropeTier',
      grapple_winch: 'grappleTier',
      abyssal_boots: 'gripTier',
    };
    const key = tierKeyMap[def.id];
    const currentTier = this.player.abyssUpgrades[key] || 0;
    if (currentTier >= def.maxTier) {
      this.addLog(`${def.icon} ${def.name} já está no nível máximo (${def.maxTier}/${def.maxTier})!`, 'info');
      return { success: false, message: 'Nível máximo atingido!' };
    }

    const factionTier = this.factionManager.getTier(def.factionId);
    if (!factionTier.canTrade) {
      const msg = `A facção recusou vender ${def.name} devido à baixa reputação.`;
      SoundManager.playHit();
      this.addLog(msg, 'info');
      return { success: false, message: msg };
    }

    const baseCost = def.tierCostsCopper[currentTier] || def.tierCostsCopper[def.tierCostsCopper.length - 1];
    const treeBonuses = this.skillTree.computeBonuses();
    const finalCost = Math.max(
      10,
      Math.round(baseCost * factionTier.priceModifier * Math.max(0.5, 1 - treeBonuses.shopBuyDiscount))
    );

    if (!this.player.removeMoney(finalCost)) {
      const msg = `Moedas insuficientes! Necessário ${formatCurrency(finalCost)}.`;
      SoundManager.playHit();
      this.addLog(msg, 'info');
      return { success: false, message: msg };
    }

    this.player.abyssUpgrades[key] = currentTier + 1;
    if (def.id === 'oxygen_tank') {
      this.player.syncAbyssMaxOxygen(true);
    }

    this.factionManager.modifyReputation(def.factionId, 4, `Upgrade de Facção: ${def.name}`);
    SoundManager.playLevelUp();
    const msg = `${def.icon} ${def.name} aprimorado para Nível ${currentTier + 1}/${def.maxTier} (-${formatCurrency(finalCost)})!`;
    this.addLog(msg, 'harvest');
    this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.3, `${def.icon} NV.${currentTier + 1}`, '#38bdf8', this.worldTimeSec);
    this.saveGame();
    this.emitState();
    return { success: true, message: msg };
  }

  public restAtRimVillage(): { success: boolean; message: string } {
    if (this.player.dungeonFloor > 0) {
      return { success: false, message: 'Volte para a superfície antes de descansar na Vila da Borda.' };
    }
    const curSettlement = this.world.settlementManager.getSettlementAtTile(this.player.tileX, this.player.tileY, this.player.z);
    const nearWell = this.world.wellDungeon.findWellNear(this.player.tileX, this.player.tileY, 14);
    const inRim =
      !!nearWell ||
      curSettlement?.id === 'settlement_borda_poco' ||
      !!curSettlement?.id.startsWith('settlement_rim_');
    if (!inRim) {
      return { success: false, message: 'Aproxime-se da Vila da Borda ou Refúgio do Poço para descansar.' };
    }

    const ownsInn = this.housingManager.properties.get('prop_borda_inn')?.isOwned;
    const cost = ownsInn ? 0 : 15;
    if (cost > 0 && this.player.getTotalCopper() >= cost) {
      this.player.removeMoney(cost);
    }

    const cycle = WORLD_CONFIG.cycleDurationSec;
    const remainder = this.totalTimeSec % cycle;
    const advance = remainder > 30 ? cycle - remainder + 20 : cycle + 20;
    this.totalTimeSec += advance;
    this.worldTimeSec = this.totalTimeSec % cycle;

    this.player.survival.hp = this.player.survival.maxHp;
    this.player.survival.mp = this.player.survival.maxMp;
    this.player.survival.stamina = this.player.survival.maxStamina;
    this.player.survival.oxygen = this.player.survival.maxOxygen;
    this.player.survival.temperature = 24;
    this.player.rimCheckpointPos = { x: this.player.tileX, y: this.player.tileY, z: this.player.z };

    SoundManager.playConsume();
    const msg = ownsInn
      ? '🏘 Você descansou gratuitamente na sua Estalagem da Borda! Checkpoint de superfície marcado e status 100%.'
      : '🏘 Você descansou no acampamento da Vila da Borda! Checkpoint de superfície marcado e O2/HP/MP/Estamina restaurados.';
    this.addLog(msg, 'info');
    this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.3, '🏘 +100% RECUPERADO', '#34d399', this.worldTimeSec);
    this.emitState();
    return { success: true, message: msg };
  }

  // Doação cívica a uma facção para estreitar laços diplomáticos
  public makeCivicDonation(factionId: string, amountCopper: number) {
    const playerCopper = this.player.getTotalCopper();
    if (playerCopper < amountCopper) {
      return { success: false, message: 'Você não possui moedas suficientes para realizar esta doação cívica!' };
    }

    this.player.removeMoney(amountCopper);
    const res = this.factionManager.makeCivicDonation(factionId, amountCopper);
    if (res.success) {
      SoundManager.playLevelUp();
      this.addLog(`★ DIPLOMACIA: ${res.message}`, 'info');
      this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.3, `+${res.repGain} REP`, '#38bdf8', this.worldTimeSec);
      // Doação beneficia todos os assentamentos da facção
      for (const s of this.world.settlementManager.settlements.values()) {
        if (s.factionId === factionId) {
          this.world.settlementManager.addProsperity(s.id, 5);
        }
      }
      this.saveGame();
    }
    this.emitState();
    return res;
  }

  // === MÉTODOS DE CONTRATOS DE CARAVANA COMERCIAL (PATCH 1.2 ETAPA E) ===

  // Aceitar contrato de transporte de caravana (com suporte a Escolta Pessoal)
  public acceptCaravanContract(contractId: string, isEscorted: boolean = false) {
    const res = this.caravanManager.acceptContract(contractId, this.player, isEscorted);
    if (res.success) {
      SoundManager.playLevelUp();
      this.addLog(`★ CARAVANA: ${res.message}`, 'info');
      this.saveGame();
    } else {
      this.addLog(`⚠ ${res.message}`, 'info');
    }
    this.emitState();
    return res;
  }

  // Entregar carga da caravana no assentamento de destino
  public deliverCaravanContract() {
    const res = this.caravanManager.deliverContract(
      this.player,
      this.factionManager,
      this.world.settlementManager
    );
    if (res.success) {
      const treeBonuses = this.skillTree.computeBonuses();
      let bonusCopper = 0;
      if (treeBonuses.caravanPayoutBonus > 0) {
        bonusCopper = Math.max(1, Math.round(res.payoutCopper * treeBonuses.caravanPayoutBonus));
        this.player.addMoney(bonusCopper);
      }
      SoundManager.playLevelUp();
      this.addLog(`★ CARAVANA CONCLUÍDA: ${res.message}`, 'info');
      if (bonusCopper > 0) {
        this.addLog(`🐪 Dividendos de Caravana (Economia 8x8): +${formatCurrency(bonusCopper)}!`, 'harvest');
      }
      this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.5, `+${res.payoutCopper + bonusCopper} 🟤 | +${res.reputationGained} REP`, '#eab308', this.worldTimeSec);
      for (const rLog of res.rumorLogs) {
        this.addLog(rLog, 'info');
      }
      this.saveGame();
    } else {
      this.addLog(`⚠ ${res.message}`, 'info');
    }
    this.emitState();
    return res;
  }

  // Abandonar contrato de caravana ativo
  public cancelCaravanContract() {
    const res = this.caravanManager.cancelContract(this.factionManager);
    if (res.success) {
      this.addLog(`★ CARAVANA: ${res.message}`, 'info');
      this.saveGame();
    }
    this.emitState();
    return res;
  }

  // === MÉTODOS DE HOUSING / CASAS COMPRÁVEIS & EVENTOS MUNDIAIS (PATCH 1.3 ETAPA C) ===

  public buyProperty(propertyId: string) {
    const res = this.housingManager.buyProperty(propertyId, this.player);
    this.addLog(res.message, 'info');
    if (res.success) {
      this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.4, '🏠 CASA ADQUIRIDA!', '#facc15', this.worldTimeSec);
      this.saveGame();
    }
    this.emitState();
    return res;
  }

  public sleepInPropertyBed(propertyId: string) {
    const res = this.housingManager.sleepInBed(propertyId, this.player, this);
    if (!res.success) {
      this.addLog(res.message, 'info');
    }
    this.emitState();
    return res;
  }

  public recallToHome() {
    const res = this.housingManager.recallToHome(this.player, this);
    if (!res.success) {
      this.addLog(res.message, 'info');
    }
    this.emitState();
    return res;
  }

  public closePropertyModal() {
    this.activePropertyId = null;
    this.emitState();
  }

  public triggerWorldEvent(type?: WorldEventType) {
    const ev = this.worldEventManager.triggerRandomEvent(
      this.totalTimeSec,
      this.player.tileX,
      this.player.tileY,
      this.player.z,
      this,
      type
    );
    this.saveGame();
    this.emitState();
    return ev;
  }

  // === MÉTODOS DO TUTORIAL COM CONSEQUÊNCIA & WORLD BOSS (PATCH 1.3 ETAPA D) ===

  public completeTutorial() {
    const res = this.tutorialManager.completeWithBlessing(this.player, this);
    this.addLog(res.message, 'info');
    if (res.success) {
      this.combatManager.addFloatingText(
        this.player.renderX + 0.5,
        this.player.renderY - 0.5,
        '★ JURAMENTO ATIVO!',
        '#34d399',
        this.worldTimeSec
      );
      this.saveGame();
    }
    this.emitState();
    return res;
  }

  public skipTutorial() {
    const res = this.tutorialManager.skipWithPenalty(this.player, this);
    this.addLog(res.message, 'death');
    if (res.success) {
      this.combatManager.addFloatingText(
        this.player.renderX + 0.5,
        this.player.renderY - 0.5,
        '⚠ DESPREPARADO!',
        '#ef4444',
        this.worldTimeSec
      );
      this.saveGame();
    }
    this.emitState();
    return res;
  }

  public openTutorialModal() {
    this.tutorialManager.isModalOpen = true;
    this.emitState();
  }

  public closeTutorialModal() {
    this.tutorialManager.isModalOpen = false;
    this.emitState();
  }

  public markTutorialStep(step: TutorialMilestone['id']) {
    if (this.tutorialManager.markMilestone(step)) {
      this.saveGame();
      this.emitState();
    }
  }

  public triggerWeather(type: WeatherType) {
    this.weatherManager.setWeather(type, 120);
    const snap = this.weatherManager.getSnapshot(this.player.z, this.worldEventManager.isBlizzardActive);
    this.addLog(`${snap.icon} Clima alterado para ${snap.label}.`, 'info');
    if (type === 'storm') {
      SoundManager.playThunder();
    }
    this.saveGame();
    this.emitState();
  }

  public summonRiftEvent() {
    return this.triggerWorldEvent('rift_event');
  }

  // === PATCH 5.1 ETAPA D: UI DIEGÉTICA, MERCENÁRIOS E SAVE EM CAMA ===

  public requestDiegeticModal(
    type: 'quest_board' | 'upgrade_shop' | 'mercenary',
    opts?: { tab?: 'quests' | 'caravans' | 'factions'; focusFactionId?: string; focusMercId?: string }
  ) {
    this.diegeticModalNonce += 1;
    this.diegeticModalRequest = {
      type,
      tab: opts?.tab,
      focusFactionId: opts?.focusFactionId,
      focusMercId: opts?.focusMercId,
      nonce: this.diegeticModalNonce,
    };
    this.emitState();
  }

  public clearDiegeticModalRequest() {
    this.diegeticModalRequest = null;
  }

  public hireMercenary(mercId: string): { success: boolean; message: string } {
    if (this.player.dungeonFloor > 0) {
      return { success: false, message: 'Volte à Vila da Borda ou Porto Seguro para contratar mercenários.' };
    }
    const res = this.mercenaryManager.hireMercenary(mercId, this.player, this.worldTimeSec);
    this.addLog(res.message, res.success ? 'harvest' : 'info');
    if (res.success) {
      this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.35, '⚔ MERCENÁRIO!', '#34d399', this.worldTimeSec);
    }
    this.emitState();
    return res;
  }

  public dismissMercenary(mercId: string): { success: boolean; message: string } {
    const res = this.mercenaryManager.dismissMercenary(mercId);
    this.addLog(res.message, 'info');
    this.emitState();
    return res;
  }

  public buyAbyssSupply(itemId: string): { success: boolean; message: string } {
    const catalog: Record<string, { name: string; cost: number }> = {
      dungeon_rope_kit: { name: 'Kit de Corda Abissal', cost: 45 },
      dungeon_bridge_kit: { name: 'Kit de Ponte One-Way', cost: 75 },
      dungeon_stairs_kit: { name: 'Kit de Escada Abissal', cost: 90 },
      grappling_hook: { name: 'Grappling Hook', cost: 220 },
      wall_torch_item: { name: 'Tocha de Exploração', cost: 25 },
    };
    const entry = catalog[itemId];
    if (!entry) return { success: false, message: 'Suprimento desconhecido.' };
    if (!this.player.removeMoney(entry.cost)) {
      return { success: false, message: `Moedas insuficientes! Requer ${formatCurrency(entry.cost)}.` };
    }
    if (!this.player.addItem(itemId, 1)) {
      this.player.addMoney(entry.cost);
      return { success: false, message: 'Mochila cheia!' };
    }
    SoundManager.playClick();
    const msg = `🧰 Comprou ${entry.name} na Loja Física (-${formatCurrency(entry.cost)}).`;
    this.addLog(msg, 'harvest');
    this.emitState();
    return { success: true, message: msg };
  }

  public isPlayerNearSaveBed(): boolean {
    if (this.player.dungeonFloor > 0 || (this.player.buildingFloor ?? 0) > 0) return false;
    const pubBeds = getActivePublicBeds(this.world, this.player.tileX, this.player.tileY, this.player.z);
    if (pubBeds.some((b) => Math.hypot(this.player.tileX - b.tileX, this.player.tileY - b.tileY) <= 1.85)) {
      return true;
    }
    const nearProp = this.housingManager.getNearbyBedProperty(this.player.tileX, this.player.tileY, this.player.z, 1.85);
    return !!(nearProp && (nearProp.isOwned || nearProp.id === 'prop_borda_inn'));
  }

  public sleepAndSaveAtBed(bedLabel?: string, ownedPropertyId?: string): { success: boolean; message: string } {
    if (this.player.dungeonFloor > 0) {
      return {
        success: false,
        message: '🔒 Save bloqueado dentro da Dungeon (O Poço) — volte à superfície (Overworld) para salvar!',
      };
    }
    if (ownedPropertyId) {
      const propRes = this.housingManager.sleepInBed(ownedPropertyId, this.player, this);
      if (!propRes.success) return propRes;
    } else {
      const cycle = WORLD_CONFIG.cycleDurationSec;
      const remainder = this.totalTimeSec % cycle;
      const advance = remainder > 30 ? cycle - remainder + 20 : cycle + 20;
      this.totalTimeSec += advance;
      this.worldTimeSec = this.totalTimeSec % cycle;
      this.player.survival.hp = this.player.survival.maxHp;
      this.player.survival.mp = this.player.survival.maxMp;
      this.player.survival.stamina = this.player.survival.maxStamina;
      this.player.survival.oxygen = this.player.survival.maxOxygen;
      this.player.survival.temperature = 24;
      this.player.rimCheckpointPos = { x: this.player.tileX, y: this.player.tileY, z: this.player.z };
    }
    this.mercenaryManager.healAllAtRest();
    const saved = this.saveGame('bed');
    if (saved) {
      this.onAutoSaved?.();
    }
    SoundManager.playLevelUp();
    const label = bedLabel || 'Cama';
    const msg = saved
      ? `🛏 Descansou em "${label}"! HP/MP/Estamina/O2 100%, mercenários curados e Jogo Salvo!`
      : `🛏 Descansou em "${label}", mas não foi possível gravar o save.`;
    this.addLog(msg, 'harvest');
    this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.35, '🛏 JOGO SALVO!', '#34d399', this.worldTimeSec);
    this.emitState();
    return { success: saved, message: msg };
  }

  /**
   * Patch 5.2 Etapa D: Save manual livre em qualquer ponto do Overworld, bloqueado somente na Dungeon (O Poço).
   */
  public manualSave(): { success: boolean; message: string } {
    if (this.player.dungeonFloor > 0) {
      const msg = '🔒 Save bloqueado dentro da Dungeon (O Poço)! Volte à superfície (Overworld) para salvar.';
      this.addLog(msg, 'info');
      return { success: false, message: msg };
    }
    const saved = this.saveGame('manual');
    if (saved) {
      this.onAutoSaved?.();
      SoundManager.playClick();
      const msg = '💾 Progresso salvo com sucesso no Overworld!';
      this.addLog(msg, 'harvest');
      this.combatManager.addFloatingText(
        this.player.renderX + 0.5,
        this.player.renderY - 0.35,
        '💾 JOGO SALVO!',
        '#34d399',
        this.worldTimeSec
      );
      this.emitState();
      return { success: true, message: msg };
    }
    const failMsg = '⚠ Não foi possível gravar o save localmente.';
    this.addLog(failMsg, 'info');
    return { success: false, message: failMsg };
  }

  // Fechar modal de comércio
  public closeShop() {
    this.activeMerchantId = null;
    this.emitState();
  }

  /**
   * Patch 5.2 Etapa D: Save funciona livremente em todo o Overworld (dungeonFloor === 0)
   * e é estritamente bloqueado dentro da Dungeon (O Poço, dungeonFloor > 0).
   */
  public saveGame(_source: 'bed' | 'system' | 'manual' = 'manual'): boolean {
    if (this.player.dungeonFloor > 0) {
      return false;
    }
    return SaveManager.save(
      this.player,
      this.world,
      this.worldTimeSec,
      this.buildingManager.serialize(),
      this.farmingManager.serialize(),
      this.questManager.serialize(),
      this.totalTimeSec,
      this.npcManager.serialize(),
      this.factionManager.serialize(),
      this.world.settlementManager.serialize(),
      this.caravanManager.serialize(),
      this.mapManager.serialize(),
      this.skillManager.serialize(),
      this.housingManager.serialize(),
      this.worldEventManager.serialize(),
      this.tutorialManager.serialize(),
      this.weatherManager.serialize(),
      this.ecosystemManager.serialize(),
      this.requestedRenderMode,
      this.world.wellDungeon.serialize(),
      this.mobManager.serializeLootSlimes(),
      this.combatManager.groundLoots.map((l) => ({ ...l })),
      this.skillTree.serialize(),
      this.achievementManager.serialize(),
      this.mercenaryManager.serialize()
    );
  }

  public exportSave() {
    const fullSave = SaveManager.buildSaveData(
      this.player,
      this.world,
      this.worldTimeSec,
      this.buildingManager.serialize(),
      this.farmingManager.serialize(),
      this.questManager.serialize(),
      this.totalTimeSec,
      this.npcManager.serialize(),
      this.factionManager.serialize(),
      this.world.settlementManager.serialize(),
      this.caravanManager.serialize(),
      this.mapManager.serialize(),
      this.skillManager.serialize(),
      this.housingManager.serialize(),
      this.worldEventManager.serialize(),
      this.tutorialManager.serialize(),
      this.weatherManager.serialize(),
      this.ecosystemManager.serialize(),
      this.requestedRenderMode,
      this.world.wellDungeon.serialize(),
      this.mobManager.serializeLootSlimes(),
      this.combatManager.groundLoots.map((l) => ({ ...l })),
      this.skillTree.serialize(),
      this.achievementManager.serialize(),
      this.mercenaryManager.serialize()
    );
    SaveManager.exportJSON(fullSave);
    this.addLog(
      `📤 Save v8 exportado em JSON (${this.player.dungeonFloor > 0 ? `Andar ${this.player.getExactDepth().toFixed(1)}, Y=${this.player.renderY.toFixed(2)}` : 'Superfície'}).`,
      'info'
    );
  }

  public importSave(jsonText: string): { success: boolean; message: string } {
    const parsed = SaveManager.importJSON(jsonText);
    if (!parsed) {
      const msg = 'Arquivo JSON inválido ou incompatível com a versão v8 (O Mergulho Vertical).';
      this.addLog(`⚠ ${msg}`, 'info');
      return { success: false, message: msg };
    }
    this.applySave(parsed);
    const depthTag =
      this.player.dungeonFloor > 0
        ? ` (Andar ${this.player.getExactDepth().toFixed(1)}, Y=${this.player.renderY.toFixed(1)})`
        : '';
    this.addLog(`📥 Save v8 importado e restaurado com sucesso${depthTag}!`, 'harvest');
    this.emitState();
    return { success: true, message: 'Save v8 restaurado!' };
  }

  public applySave(saveData: GameSaveData) {
    this.world = new WorldManager(saveData.world.seeds);
    this.player = new Player(saveData.player);
    this.totalTimeSec = (saveData.world as any).totalTimeSec || saveData.world.worldTimeSec;
    this.worldTimeSec = saveData.world.worldTimeSec;
    if (saveData.structures) this.buildingManager.deserialize(saveData.structures);
    if (saveData.crops) this.farmingManager.deserialize(saveData.crops);
    if (saveData.quests) this.questManager.deserialize(saveData.quests);
    if (saveData.merchants) this.npcManager.deserialize(saveData.merchants);
    if (saveData.factions) this.factionManager.deserialize(saveData.factions);
    if (saveData.settlements) this.world.settlementManager.deserialize(saveData.settlements);
    if ((saveData as any).caravan) this.caravanManager.deserialize((saveData as any).caravan);
    if ((saveData as any).map) this.mapManager.deserialize((saveData as any).map);
    if (saveData.skills) this.skillManager.deserialize(saveData.skills);
    if ((saveData as any).skillTree) this.skillTree.deserialize((saveData as any).skillTree);
    if (saveData.housing) this.housingManager.deserialize(saveData.housing);
    if (saveData.worldEvents) this.worldEventManager.deserialize(saveData.worldEvents);
    if (saveData.tutorial) this.tutorialManager.deserialize(saveData.tutorial);
    if (saveData.weather) this.weatherManager.deserialize(saveData.weather);
    if ((saveData as any).ecosystem) this.ecosystemManager.deserialize((saveData as any).ecosystem);
    if ((saveData as any).wellDungeon) this.world.wellDungeon.deserialize((saveData as any).wellDungeon);
    if (Array.isArray((saveData as any).lootSlimes)) {
      this.mobManager.deserializeLootSlimes((saveData as any).lootSlimes);
    }
    if (Array.isArray((saveData as any).groundLoots)) {
      this.combatManager.groundLoots = (saveData as any).groundLoots.map((l: any) => ({ ...l }));
    }
    if (Array.isArray((saveData as any).mercenaries)) {
      this.mercenaryManager.deserialize((saveData as any).mercenaries);
    } else {
      this.mercenaryManager.seedDefaults();
    }
    if (saveData.achievements) {
      this.achievementManager.deserialize(saveData.achievements);
    } else {
      this.achievementManager.deserialize(null);
    }
    this.world.setDungeonContext(this.player.activeWellId, this.player.dungeonFloor);
    if (this.player.dungeonFloor > 0 && this.player.activeWellId) {
      this.world.wellDungeon.recordReachedFloor(this.player.activeWellId, this.player.dungeonFloor);
      this.mobManager.ensureDungeonFloorMobs(this.world, this.player.activeWellId, this.player.dungeonFloor);
    }
    this.world.settlementManager.registerSettlementMerchants(this.npcManager);
    this.npcManager.registerRoadTravelers(this.world.getRoadGraph());
    this.ambientNpcManager.seedFromWorld(this.world);
    this.syncPacifiedWellSettlers();
    this.mapManager.updateExploration(this.player.tileX, this.player.tileY, 3);
    this.renderer.cameraX = (this.player.renderX + 0.5) * WORLD_CONFIG.tileSize;
    this.renderer.cameraY = (this.player.renderY + 0.5) * WORLD_CONFIG.tileSize;
    this.renderer.snapCamera?.(this.player);
    this.combatManager.setTarget(null);
    this.activeMerchantId = null;
    this.activePropertyId = null;
    this.saveGame('system');
  }

  // === MÉTODOS DA ETAPA E (PACIFICAÇÃO TIER 10, FARM PASSIVO, FACÇÕES NO POÇO & SAVE/RESET) ===

  public collectPacifiedWellResource(wellId?: string): { success: boolean; message: string; collected: number } {
    const targetWellId =
      wellId ||
      this.player.activeWellId ||
      this.world.wellDungeon.findWellNear(this.player.tileX, this.player.tileY, 6.0)?.id ||
      Array.from(this.world.wellDungeon.pacifiedWellIds)[0];
    if (!targetWellId) {
      return { success: false, message: 'Nenhum Poço pacificado encontrado para coleta.', collected: 0 };
    }
    const res = this.world.wellDungeon.collectPassiveRareResource(targetWellId);
    if (res.collected <= 0) {
      const msg = 'Nenhum Núcleo Etéreo acumulado no momento — aguarde o próximo ciclo passivo.';
      this.addLog(msg, 'info');
      this.emitState();
      return { success: false, message: msg, collected: 0 };
    }
    if (!this.player.addItem(PASSIVE_RARE_ITEM_ID, res.collected)) {
      // Devolve ao estoque se a mochila estiver cheia
      this.world.wellDungeon.passiveRareStockByWell.set(targetWellId, res.collected);
      const msg = 'Mochila cheia! Libere espaço antes de coletar o Núcleo Etéreo do Poço.';
      this.addLog(`⚠ ${msg}`, 'info');
      this.emitState();
      return { success: false, message: msg, collected: 0 };
    }
    SoundManager.playLevelUp();
    const w = this.world.wellDungeon.getWellById(targetWellId);
    const msg = `💎 Coletou ${res.collected}x Núcleo Etéreo de ${w?.name || 'Poço Pacificado'}!`;
    this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.3, `+${res.collected} NÚCLEO ETÉREO`, '#a855f7', this.worldTimeSec);
    this.addLog(msg, 'harvest');
    this.saveGame();
    this.emitState();
    return { success: true, message: msg, collected: res.collected };
  }

  public helpWellFaction(wellId: string): { success: boolean; message: string } {
    const w = this.world.wellDungeon.getWellById(wellId);
    const res = this.factionManager.helpExploitWell(wellId, w?.name || wellId);
    if (res.success && res.rewardCopper > 0) {
      this.player.addMoney(res.rewardCopper);
      SoundManager.playPickaxeHit();
      this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.3, `+${res.rewardCopper}🟤 FERRO RUBRO`, '#fb923c', this.worldTimeSec);
    } else {
      SoundManager.playHit();
    }
    this.addLog(res.message, res.success ? 'combat' : 'info');
    this.saveGame();
    this.emitState();
    return { success: res.success, message: res.message };
  }

  public defendWellFromFaction(wellId: string): { success: boolean; message: string } {
    const w = this.world.wellDungeon.getWellById(wellId);
    const res = this.factionManager.impedeExploitWell(wellId, w?.name || wellId);
    if (res.success && res.rewardCopper > 0) {
      this.player.addMoney(res.rewardCopper);
      SoundManager.playLevelUp();
      this.combatManager.addFloatingText(this.player.renderX + 0.5, this.player.renderY - 0.3, `+${res.rewardCopper}🟤 PROTETOR`, '#4ade80', this.worldTimeSec);
    } else {
      SoundManager.playHit();
    }
    this.addLog(res.message, res.success ? 'harvest' : 'info');
    this.saveGame();
    this.emitState();
    return { success: res.success, message: res.message };
  }

  public resetDungeonProgress(): { success: boolean; message: string } {
    if (this.player.dungeonFloor > 0) {
      const ret = this.player.overworldReturnPos || { x: 50, y: 52, z: 0 };
      this.player.activeWellId = null;
      this.player.dungeonFloor = 0;
      this.player.z = ret.z ?? 0;
      this.player.setPosition(ret.x, ret.y);
      this.world.setDungeonContext(null, 0);
    }
    this.isGrappleMode = false;
    this.harvestingManager.resetWellOxygenMushrooms();
    this.world.wellDungeon.resetProgress();
    this.mobManager.clearDungeonMobs();
    this.npcManager.clearPacifiedMerchants();
    this.ambientNpcManager.clearPacifiedWellNpcs();
    this.factionManager.resetDungeonContests();
    this.syncPacifiedWellSettlers();
    this.world.visualVersion++;
    this.renderer.cameraX = (this.player.renderX + 0.5) * WORLD_CONFIG.tileSize;
    this.renderer.cameraY = (this.player.renderY + 0.5) * WORLD_CONFIG.tileSize;
    const msg = '🕳 Progresso de O Poço (andares, pontes, arenas e pacificação) reiniciado!';
    this.addLog(msg, 'info');
    this.saveGame();
    this.emitState();
    return { success: true, message: msg };
  }

  public resetWorld(_archiveLegacy: boolean = false): void {
    SaveManager.clearOutdatedSave(false);
    SaveManager.clear();
    const freshSeeds = createRandomWorldSeeds();
    GameRegistry.worldSeeds = { ...freshSeeds };
    this.world = new WorldManager(freshSeeds);
    this.player = new Player({ tileX: 50, tileY: 51, facing: 'right' });
    this.totalTimeSec = 60;
    this.worldTimeSec = 60;
    this.lastNotifiedDay = 1;
    this.isGrappleMode = false;
    this.npcBumpTimerSec = 0;
    this.npcBumpTargetKey = '';
    this.npcPassThroughTileKey = '';
    this.npcPassThroughUntilSec = 0;
    this.mobManager = new MobManager();
    this.combatManager = new CombatManager();
    this.harvestingManager = new HarvestingManager();
    this.buildingManager = new BuildingManager();
    this.buildingManager.placeStructure(49, 60, 'farm_plot', this.world, 0);
    this.ensurePortoSeguroCommunityCampfire();
    this.farmingManager = new FarmingManager();
    this.farmingManager.plantSeed(49, 60, 'wheat', 0);
    this.questManager = new QuestManager();
    this.npcManager = new NpcManager();
    this.factionManager = new FactionManager();
    this.caravanManager = new CaravanManager();
    this.mapManager = new MapManager();
    this.skillManager = new SkillManager();
    this.skillTree = new SkillTree8x8Manager();
    this.housingManager = new HousingManager();
    this.worldEventManager = new WorldEventManager();
    this.tutorialManager = new TutorialManager();
    this.weatherManager = new WeatherManager();
    this.ecosystemManager = new EcosystemManager();
    this.ambientNpcManager = new AmbientNpcManager();
    this.mercenaryManager = new MercenaryManager();
    this.combatManager.onBeforePlayerDamage = (dmg) =>
      this.mercenaryManager.absorbMobHitOnParty(dmg, this.player, this.worldTimeSec);

    this.world.customSolidChecker = (x, y) => {
      if (this.player.dungeonFloor > 0) return false;
      if (this.buildingManager.isStructureSolid(x, y)) return true;
      const tileKey = `${x},${y}`;
      if (this.npcPassThroughTileKey === tileKey && this.gameTime < this.npcPassThroughUntilSec) {
        return false;
      }
      return this.npcManager.isNpcSolid(
        x,
        y,
        this.player.z,
        this.player.activeWellId,
        this.player.dungeonFloor
      );
    };
    this.world.isDepletedChecker = (x, y) => {
      if (this.player.dungeonFloor > 0 && this.player.activeWellId) {
        return this.harvestingManager.depletedNodes.has(
          `well:${this.player.activeWellId}:${this.player.dungeonFloor}:${x},${y}`
        );
      }
      return this.harvestingManager.depletedNodes.has(`${x},${y}`);
    };
    this.world.settlementManager.registerSettlementMerchants(this.npcManager);
    this.npcManager.registerRoadTravelers(this.world.getRoadGraph());
    this.ambientNpcManager.seedFromWorld(this.world);
    this.syncPacifiedWellSettlers();
    this.initLateralStartState();
    this.mobManager.ensureDungeonFloorMobs(this.world, this.player.activeWellId || 'well_1_0', 1);
    this.mapManager.updateExploration(this.player.tileX, this.player.tileY, 3);
    this.renderer.cameraX = (this.player.renderX + 0.5) * WORLD_CONFIG.tileSize;
    this.renderer.cameraY = (this.player.renderY + 0.5) * WORLD_CONFIG.tileSize;
    this.renderer.snapCamera?.(this.player);
    this.activeMerchantId = null;
    this.activePropertyId = null;
    this.activeChestCoords = null;
    this.diegeticModalRequest = null;
    this.logs = [];
    this.addLog('🕳 Novo mundo gerado no formato lateral (O Poço Ancestral — Andar 1.0)!', 'info');
    this.saveGame('system');
    this.emitState();
  }

  // === MÉTODOS DA ETAPA C (MATRIZ 8x8, SKILLS DE BOSS, BANCO & AUTOMAÇÃO) ===

  public purchaseSkillTreeNode(row: number, col: number): { success: boolean; message: string } {
    const res = this.skillTree.purchaseNode(row, col, this.player.progression);
    this.addLog(res.message, res.success ? 'harvest' : 'info');
    if (res.success) {
      SoundManager.playLevelUp();
      if (this.tutorialManager.markMilestone('step_skill')) {
        this.addLog('🎓 Tutorial [5/5]: Primeiro nó da Matriz 8x8 desbloqueado!', 'info');
      }
      this.saveGame();
    }
    this.emitState();
    return { success: res.success, message: res.message };
  }

  public equipBossSkill(skillId: string, slotIndex: number): { success: boolean; message: string } {
    const res = this.skillManager.equipSkillToSlot(skillId, slotIndex);
    this.addLog(res.message, res.success ? 'info' : 'combat');
    if (res.success) {
      SoundManager.playClick();
      this.saveGame();
    }
    this.emitState();
    return res;
  }

  public unequipBossSkill(slotIndex: number): { success: boolean; message: string } {
    const ok = this.skillManager.unequipSkillSlot(slotIndex);
    const message = ok ? `Slot [${slotIndex + 1}] liberado.` : `Slot [${slotIndex + 1}] já está vazio.`;
    this.addLog(message, 'info');
    if (ok) {
      SoundManager.playClick();
      this.saveGame();
    }
    this.emitState();
    return { success: ok, message };
  }

  public depositToBank(copper: number): { success: boolean; message: string } {
    const res = this.player.depositToBank(copper);
    this.addLog(res.message, res.success ? 'harvest' : 'info');
    if (res.success) {
      SoundManager.playLevelUp();
      this.saveGame();
    }
    this.emitState();
    return res;
  }

  public withdrawFromBank(copper: number): { success: boolean; message: string } {
    const res = this.player.withdrawFromBank(copper);
    this.addLog(res.message, res.success ? 'harvest' : 'info');
    if (res.success) {
      SoundManager.playClick();
      this.saveGame();
    }
    this.emitState();
    return res;
  }

  /* PATCH 5.0 ETAPA A.4: Ações de máquinas de automação desativadas via comentário
  public repairMachineAt(tx: number, ty: number) { ... }
  public refuelPowerPlantAt(tx: number, ty: number) { ... }
  public collectMiningRodAt(tx: number, ty: number) { ... }
  */

  // Adicionar marcador customizado no mapa pelo jogador
  public addCustomMapMarker(x: number, y: number, label: string, color?: string, icon?: string, zOverride?: number) {
    const targetZ = typeof zOverride === 'number' ? zOverride : this.player.z;
    const marker = this.mapManager.addCustomMarker(x, y, targetZ, label, color, icon);
    this.addLog(`📍 Marcador adicionado ao mapa: "${label}" [${x}, ${y}, Z:${targetZ}]`, 'info');
    this.saveGame();
    this.emitState();
    return marker;
  }

  // Remover marcador customizado do mapa
  public removeCustomMapMarker(id: string) {
    const ok = this.mapManager.removeMarker(id);
    if (ok) {
      this.addLog(`Marcador removido do mapa.`, 'info');
      this.saveGame();
      this.emitState();
    }
    return ok;
  }

  // Resgatar recompensa de missão e entregar itens/XP
  public claimQuestReward(questId: string) {
    const res = this.questManager.claimReward(questId, this.player);
    if (res.success) {
      this.addLog(res.message, 'info');
      this.saveGame();
      this.emitState();
    }
    return res;
  }

  // Definir missão rastreada no HUD
  public trackQuest(questId: string) {
    this.questManager.setActiveQuest(questId);
    this.emitState();
  }

  public resetToTown() {
    this.player.setPosition(50, 52);
    this.player.facing = 'down';
    this.saveGame();
  }

  public subscribeState(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  public emitState() {
    const period = this.getCurrentPeriod();
    const effectiveLighting = this.getEffectiveLighting();
    const isNight = effectiveLighting.isNight;
    let prompt = this.harvestingManager.checkInteractionPrompt(
      this.player,
      this.world,
      this.player.getEquippedItem(),
      this.ecosystemManager,
      isNight
    );

    if (!prompt && this.player.dungeonFloor > 0 && this.player.activeWellId) {
      const wellId = this.player.activeWellId;
      const floor = this.player.dungeonFloor;
      const front = this.harvestingManager.getFrontTileCoords(this.player);
      const boxSpot = [
        { x: this.player.tileX, y: this.player.tileY },
        { x: front.x, y: front.y },
        { x: this.player.tileX + 1, y: this.player.tileY },
        { x: this.player.tileX - 1, y: this.player.tileY },
      ].find((c) => this.world.wellDungeon.isLootboxAt(wellId, floor, c.x, c.y));
      if (boxSpot) {
        prompt = {
          tileX: boxSpot.x,
          tileY: boxSpot.y,
          label: 'Lootbox Abissal',
          actionText: '[E] Abrir Caixa de Suprimentos',
          canInteract: true,
        };
      } else {
        const spanNear =
          this.world.wellDungeon.findBridgeSpanForTile(wellId, floor, front.x, front.y) ||
          this.world.wellDungeon.findBridgeSpanForTile(wellId, floor, this.player.tileX, this.player.tileY);
        if (spanNear) {
          prompt = {
            tileX: spanNear.ax,
            tileY: spanNear.ay,
            label: 'Âncora de Ponte',
            actionText: '[E] Construir Ponte Ancorada (Kit ou 4 Tábuas + 4 Fibras)',
            canInteract: true,
          };
        } else {
          const lay = this.world.wellDungeon.getFloorLayout(wellId, floor);
          if (
            Math.hypot(this.player.tileX - lay.exitPadX, this.player.tileY - lay.exitPadY) <= 2.5 &&
            this.world.wellDungeon.canDescendFloor(wellId, floor)
          ) {
            prompt = {
              tileX: lay.exitPadX,
              tileY: lay.exitPadY,
              label: `Porta Abissal (Andar ${floor + 1})`,
              actionText: `[E] Descer para o Andar ${floor + 1}`,
              canInteract: true,
            };
          } else if (Math.hypot(this.player.tileX - lay.entryX, this.player.tileY - lay.entryY) <= 2.1) {
            prompt = {
              tileX: lay.entryX,
              tileY: lay.entryY,
              label: 'Portal Rúnico',
              actionText: floor === 1 ? '[E] Retornar à Vila da Borda' : `[E] Subir para o Andar ${floor - 1}`,
              canInteract: true,
            };
          }
        }
      }
    }

    if (!prompt && (this.player.buildingFloor ?? 0) > 0) {
      const flData = this.world.settlementManager.getBuildingFloorData(
        this.player.tileX,
        this.player.tileY,
        this.player.z,
        this.player.buildingFloor,
        this.player.activeBuildingId
      );
      if (flData?.floor.chestLocal && !flData.floor.chestLocal.opened) {
        const chest = flData.floor.chestLocal;
        if (Math.hypot(flData.localX - chest.x, flData.localY - chest.y) <= 1.6) {
          prompt = {
            tileX: this.player.tileX,
            tileY: this.player.tileY,
            label: `Baú (${chest.rarity})`,
            actionText: `[E] Abrir Baú do ${this.player.buildingFloor + 1}º Andar`,
            canInteract: true,
          };
        }
      }
    }

    if (!prompt && (this.player.buildingFloor ?? 0) === 0 && this.player.dungeonFloor === 0) {
      const front = this.harvestingManager.getFrontTileCoords(this.player);
      const boards = getActiveQuestBoards(this.world, this.player.tileX, this.player.tileY, this.player.z);
      const nearBoard = boards.find(
        (b) =>
          Math.hypot(this.player.tileX - b.tileX, this.player.tileY - b.tileY) <= 1.85 ||
          (b.tileX === front.x && b.tileY === front.y)
      );
      if (nearBoard) {
        prompt = {
          tileX: nearBoard.tileX,
          tileY: nearBoard.tileY,
          label: nearBoard.name,
          actionText: '[E] Abrir Mural (Missões, Caravanas & Facções)',
          canInteract: true,
        };
      }
      if (!prompt) {
        const envoys = getActiveFactionEnvoys(this.world, this.player.tileX, this.player.tileY, this.player.z);
        const nearEnvoy = envoys.find(
          (ev) =>
            Math.hypot(this.player.tileX - ev.tileX, this.player.tileY - ev.tileY) <= 1.85 ||
            (ev.tileX === front.x && ev.tileY === front.y)
        );
        if (nearEnvoy) {
          prompt = {
            tileX: nearEnvoy.tileX,
            tileY: nearEnvoy.tileY,
            label: nearEnvoy.name,
            actionText: `[E] Contratos de Facção (${nearEnvoy.name})`,
            canInteract: true,
          };
        }
      }
      if (!prompt) {
        const shops = getActiveUpgradeShops(this.world, this.player.tileX, this.player.tileY, this.player.z);
        const nearShop = shops.find(
          (s) =>
            Math.hypot(this.player.tileX - s.tileX, this.player.tileY - s.tileY) <= 2.3 ||
            Math.hypot(this.player.tileX - s.doorX, this.player.tileY - s.doorY) <= 1.65
        );
        if (nearShop) {
          prompt = {
            tileX: nearShop.tileX,
            tileY: nearShop.tileY,
            label: nearShop.name,
            actionText: '[E] Comprar Upgrades do Poço (O2, Cordas, Gancho)',
            canInteract: true,
          };
        }
      }
      if (!prompt) {
        const nearMerc = this.mercenaryManager.getNearbyUnhiredMercenary(
          this.player.tileX,
          this.player.tileY,
          this.player.z,
          this.player.dungeonFloor,
          1.85
        );
        if (nearMerc) {
          prompt = {
            tileX: nearMerc.tileX,
            tileY: nearMerc.tileY,
            label: nearMerc.def.name,
            actionText: `[E] Contratar Mercenário (${formatCurrency(nearMerc.def.hireCostCopper)})`,
            canInteract: true,
          };
        }
      }
    }

    if (!prompt && (this.player.buildingFloor ?? 0) === 0) {
      const nearbyMerchant = this.npcManager.getNearbyMerchant(
        this.player.tileX,
        this.player.tileY,
        this.player.z,
        2.0,
        this.player.activeWellId,
        this.player.dungeonFloor
      );
      if (nearbyMerchant) {
        prompt = {
          tileX: nearbyMerchant.tileX,
          tileY: nearbyMerchant.tileY,
          label: nearbyMerchant.name,
          actionText: `[E] Negociar com ${nearbyMerchant.name.split(' ')[0]} (${nearbyMerchant.title})`,
          canInteract: true,
        };
      }
    }

    if (
      !prompt &&
      this.worldEventManager.activeEvent?.type === 'rift_event' &&
      !this.worldEventManager.activeEvent.completed &&
      this.worldEventManager.activeEvent.rift
    ) {
      const ev = this.worldEventManager.activeEvent;
      const rift = ev.rift;
      const sameDim =
        (ev.wellId ?? null) === (this.player.activeWellId ?? null) &&
        (ev.dungeonFloor ?? 0) === (this.player.dungeonFloor ?? 0) &&
        (this.player.z ?? 0) === ev.z;
      if (rift && sameDim && Math.hypot(this.player.tileX - ev.tileX, this.player.tileY - ev.tileY) <= 3.0) {
        if (rift.phase === 'portal_waiting') {
          prompt = {
            tileX: ev.tileX,
            tileY: ev.tileY,
            label: '🌀 Portal da Fenda Dimensional',
            actionText: `[E] Ativar Fenda (${rift.totalWaves} Waves • 5:00)`,
            canInteract: true,
          };
        } else if (rift.phase === 'in_progress') {
          prompt = {
            tileX: ev.tileX,
            tileY: ev.tileY,
            label: `🌀 Fenda Ativa — Wave ${rift.currentWave}/${rift.totalWaves}`,
            actionText: `Derrote os ${rift.waveMobsAlive} inimigo(s) restante(s)!`,
            canInteract: false,
          };
        } else if (rift.phase === 'chest_ready') {
          prompt = {
            tileX: ev.tileX,
            tileY: ev.tileY,
            label: '🎁 Baú Exclusivo da Fenda',
            actionText: '[E] Abrir Baú da Fenda (Loot Épico Exclusivo!)',
            canInteract: true,
          };
        }
      }
    }

    if (
      !prompt &&
      (this.worldEventManager.activeEvent?.type === 'rare_vein' || this.worldEventManager.activeEvent?.type === 'meteor_shower') &&
      !this.worldEventManager.activeEvent.completed
    ) {
      const ev = this.worldEventManager.activeEvent;
      if (
        (ev.wellId ?? null) === (this.player.activeWellId ?? null) &&
        (ev.dungeonFloor ?? 0) === (this.player.dungeonFloor ?? 0) &&
        (this.player.z ?? 0) === ev.z &&
        Math.hypot(this.player.tileX - ev.tileX, this.player.tileY - ev.tileY) <= 2.4
      ) {
        const isMeteor = ev.type === 'meteor_shower';
        prompt = {
          tileX: ev.tileX,
          tileY: ev.tileY,
          label: isMeteor ? 'Fragmento de Meteoro' : 'Veio Nobre de Gemas',
          actionText: isMeteor ? '[E] Extrair Ferro Estelar, Ouro e Rubi' : '[E] Minerar Rubis, Safiras e Ouro',
          canInteract: true,
        };
      }
    }

    if (!prompt) {
      const pubBeds = this.player.dungeonFloor === 0 && (this.player.buildingFloor ?? 0) === 0
        ? getActivePublicBeds(this.world, this.player.tileX, this.player.tileY, this.player.z)
        : [];
      const nearPubBed = pubBeds.find(
        (b) => Math.hypot(this.player.tileX - b.tileX, this.player.tileY - b.tileY) <= 1.85
      );
      if (nearPubBed) {
        prompt = {
          tileX: nearPubBed.tileX,
          tileY: nearPubBed.tileY,
          label: nearPubBed.name,
          actionText: '[E] Dormir na Cama & Salvar Run (100% O2/HP/MP)',
          canInteract: true,
        };
      }
    }

    if (!prompt) {
      const nearBed = this.housingManager.getNearbyBedProperty(this.player.tileX, this.player.tileY, this.player.z, 1.85);
      if (nearBed) {
        prompt = {
          tileX: nearBed.bedTileX,
          tileY: nearBed.bedTileY,
          label: nearBed.name,
          actionText:
            nearBed.isOwned || nearBed.id === 'prop_borda_inn'
              ? '[E] Dormir na Cama & Salvar Run (Amanhecer + 100%)'
              : `[E] Ver Escritura: ${nearBed.name} (${nearBed.priceGold} Ouro)`,
          canInteract: true,
        };
      } else {
        const nearProp = this.housingManager.getNearbyProperty(this.player.tileX, this.player.tileY, this.player.z, 2.2);
        if (nearProp) {
          prompt = {
            tileX: nearProp.signTileX,
            tileY: nearProp.signTileY,
            label: nearProp.name,
            actionText: nearProp.isOwned
              ? `[E] Gerenciar Casa (${nearProp.name})`
              : `[E] Comprar ${nearProp.name} (${nearProp.priceGold} Ouro)`,
            canInteract: true,
          };
        }
      }
    }

    /* PATCH 5.0 ETAPA A.4: Detecção de máquinas de automação desativada via comentário
    let nearbyMachine: PlacedStructure | null = null;
    if ((this.player.buildingFloor ?? 0) === 0 && this.player.dungeonFloor === 0) { ... }
    */

    let targetMob: TargetMobInfo | null = null;
    if (this.combatManager.targetMobUid) {
      const mob = this.mobManager.mobs.get(this.combatManager.targetMobUid);
      if (mob) {
        targetMob = {
          uid: mob.uid,
          name: mob.def.name,
          hp: mob.currentHp,
          maxHp: mob.def.maxHp,
        };
      }
    }

    const currentDay = Math.floor(this.totalTimeSec / WORLD_CONFIG.cycleDurationSec) + 1;
    const isShieldWallActive = this.skillManager.isShieldWallActive(this.combatManager.combatNowSec);
    const activeSkills = this.skillManager.toSnapshot(this.combatManager.combatNowSec);
    const insideHouse = this.player.dungeonFloor === 0 && this.housingManager.isInsideOwnedHouse(this.player.tileX, this.player.tileY, this.player.z);
    const recallCooldownRemainingSec = Math.max(
      0,
      Math.ceil(this.housingManager.recallCooldownSec - (this.totalTimeSec - this.housingManager.lastRecallTimeSec))
    );

    let activeBoss: ActiveBossSnapshot | null = null;
    for (const [, mob] of this.mobManager.mobs.entries()) {
      if (
        !mob.def.isBoss ||
        mob.z !== this.player.z ||
        (mob.wellId ?? null) !== (this.player.activeWellId ?? null) ||
        (mob.dungeonFloor ?? 0) !== this.player.dungeonFloor
      ) {
        continue;
      }
      const dist = Math.hypot(mob.tileX - this.player.tileX, mob.tileY - this.player.tileY);
      const maxRange = mob.def.isWorldBoss ? 28 : 16;
      if (mob.uid === this.combatManager.targetMobUid || dist <= maxRange) {
        activeBoss = {
          uid: mob.uid,
          mobId: mob.mobId,
          name: mob.def.name,
          title: mob.def.bossTitle || 'Chefe Regional',
          hp: Math.max(0, mob.currentHp),
          maxHp: mob.def.maxHp,
          phase: mob.bossPhase || 1,
          maxPhases: mob.def.isWorldBoss ? 4 : 3,
          isWorldBoss: !!mob.def.isWorldBoss,
          isTelegraphing: mob.telegraphStartWorldSec !== undefined,
          element: mob.def.bossElement,
        };
        break;
      }
    }

    const snapshotInAirPocket =
      this.player.dungeonFloor > 0 &&
      !!this.player.activeWellId &&
      this.world.wellDungeon.isNearAirPocket(
        this.player.activeWellId,
        this.player.dungeonFloor,
        this.player.tileX,
        this.player.tileY,
        1
      );
    const snapshotOxygenDrainMult =
      this.player.dungeonFloor > 0
        ? (1 + Math.max(0, this.player.dungeonFloor - 1) * 0.03) *
          (this.player.isSwimming ? 1.35 : 1.0) *
          Math.max(0.55, 1 - (this.player.abyssUpgrades.oxygenTankTier || 0) * 0.1)
        : 1.0;

    const snapshot: GameStateSnapshot = {
      playerX: this.player.tileX,
      playerY: this.player.tileY,
      playerZ: this.player.z,
      facing: this.player.facing,
      regionName: this.world.getRegionName(this.player.tileX, this.player.tileY, this.player.z),
      isSafeZone: this.world.isSafeZone(this.player.tileX, this.player.tileY) || !!insideHouse || snapshotInAirPocket,
      worldTimeSec: Math.floor(this.worldTimeSec),
      periodName: period.name,
      periodId: period.id,
      dayCount: currentDay,
      activeSkills,
      isShieldWallActive,
      fps: this.fps,
      isMoving: this.player.isMoving,
      isRunning: (this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight')) && this.player.survival.stamina > 5,
      survival: this.player.survival.toSnapshot(),
      progression: this.player.progression.toSaveData(),
      inventory: [...this.player.inventory],
      equipment: { ...this.player.equipment },
      activeHotbarIndex: this.player.activeHotbarIndex,
      currentWeight: this.player.getCurrentWeight(),
      maxWeight: this.getMaxWeight(),
      isOverweight: this.isPlayerOverweight(),
      interactionPrompt: prompt,
      targetMob,
      activeQuest: this.questManager.getActiveQuest(),
      quests: [...this.questManager.quests],
      showF3Diagnostic: this.showF3Diagnostic,
      chunkDiagnostics: this.world.getChunkDiagnostics(this.player.tileX, this.player.tileY, this.player.z),
      wallet: { ...this.player.wallet },
      merchants: this.npcManager.toSnapshots(),
      activeMerchantId: this.activeMerchantId,
      factions: this.factionManager.toSnapshots(),
      settlements: this.world.settlementManager.toSnapshots(),
      caravan: this.caravanManager.activeContract,
      availableCaravans: this.caravanManager.availableContracts,
      exploredChunksCount: this.mapManager.getExploredCount(),
      exploredChunks: Array.from(this.mapManager.exploredChunks),
      mapMarkers: [...this.mapManager.customMarkers],
      activeChestCoords: this.activeChestCoords,
      activeChestItems: this.activeChestCoords
        ? this.buildingManager.getChestItems(this.activeChestCoords.x, this.activeChestCoords.y)
        : null,
      unlockedSkillIds: Array.from(this.skillManager.unlockedIds),
      buildingPreview: this.buildingPreview,
      activeWorldEvent: this.worldEventManager.getSnapshot(this.totalTimeSec),
      properties: Array.from(this.housingManager.properties.values()),
      activePropertyId: this.activePropertyId,
      insideHouseName: insideHouse ? insideHouse.name : null,
      recallCooldownRemainingSec,
      currentBiome: this.world.getBiomeInfo(this.player.tileX, this.player.tileY, this.player.z),
      activeBoss,
      tutorial: this.tutorialManager.getSnapshot(),
      weather: this.weatherManager.getSnapshot(this.player.z, this.worldEventManager.isBlizzardActive),
      emergentStats: (() => {
        const amb = this.ambientNpcManager.getRoutineSummary();
        return {
          activePacksCount: this.mobManager.getActivePackCount(),
          npcWorking: this.npcManager.getRoutineSummary().working + this.npcManager.getRoutineSummary().patrolling,
          npcResting: this.npcManager.getRoutineSummary().resting,
          npcSheltering: this.npcManager.getRoutineSummary().sheltering,
          nextEventInSec: Math.max(0, Math.round(this.worldEventManager.timeUntilNextEventSec)),
          ambientTotal: amb.total,
          ambientWorking: amb.working + amb.walking,
          ambientPatrolling: amb.patrolling,
          ambientResting: amb.resting + amb.sheltering,
          ambientCaravans: amb.traveling,
        };
      })(),
      ecosystem: this.ecosystemManager.getSnapshot(this.mobManager),
      playerBuildingFloor: this.player.buildingFloor ?? 0,
      activeBuildingName: this.player.activeBuildingId
        ? this.world.settlementManager.getBuildingById(this.player.activeBuildingId)?.building.name ?? null
        : null,
      onRoad: this.world.isOnRoad(this.player.tileX, this.player.tileY).onRoad,
      roadTier: this.world.isOnRoad(this.player.tileX, this.player.tileY).tier,
      roadNodesCount: this.world.getRoadGraph().nodes.length,
      roadEdgesCount: this.world.getRoadGraph().edges.length,
      requestedRenderMode: this.requestedRenderMode,
      activeRenderMode: this.activeRenderMode,
      renderFallbackReason: this.renderFallbackReason,
      dungeonFloor: this.player.dungeonFloor,
      exactDepth: this.player.getExactDepth(
        this.player.dungeonFloor > 0
          ? this.world.wellDungeon.getFloorDimensions(this.player.dungeonFloor).cavernDepth
          : 80
      ),
      activeWellId: this.player.activeWellId,
      activeWellName: this.player.activeWellId
        ? this.world.wellDungeon.getWellById(this.player.activeWellId)?.name || 'O Poço'
        : null,
      dungeonBiome: (() => {
        if (this.player.dungeonFloor <= 0 || !this.player.activeWellId) return null;
        const lay = this.world.wellDungeon.getFloorLayout(this.player.activeWellId, this.player.dungeonFloor);
        return {
          id: lay.biome.id,
          name: lay.biome.name,
          floor: this.player.dungeonFloor,
          arenaRadius: lay.arenaRadius,
          islandCount: lay.islands.length,
          hazardText: lay.biome.hazardText,
          skyHex: lay.biome.skyHex,
        };
      })(),
      nearestWellCoords: (() => {
        const list = this.world.wellDungeon.getNearestWells(this.player.tileX, this.player.tileY, 1);
        const w = list[0];
        if (!w) return null;
        return {
          id: w.id,
          x: w.centerX,
          y: w.centerY,
          name: w.name,
          distance: Math.round(Math.hypot(w.centerX - this.player.tileX, w.centerY - this.player.tileY)),
        };
      })(),
      isNearWell: this.player.dungeonFloor === 0 && !!this.world.wellDungeon.findWellNear(this.player.tileX, this.player.tileY, 5.5),
      canDescendAtCurrentSpot: (() => {
        if (this.player.dungeonFloor === 0) {
          const w = this.world.wellDungeon.findWellNear(this.player.tileX, this.player.tileY, 5.5);
          return !!(w && this.world.wellDungeon.canDescendFromOverworld(w.id));
        }
        if (this.player.activeWellId && this.player.dungeonFloor > 0) {
          const lay = this.world.wellDungeon.getFloorLayout(this.player.activeWellId, this.player.dungeonFloor);
          if (Math.hypot(this.player.tileX - lay.exitPadX, this.player.tileY - lay.exitPadY) <= 4.8) {
            return this.world.wellDungeon.canDescendFloor(this.player.activeWellId, this.player.dungeonFloor);
          }
        }
        return false;
      })(),
      hasGrapplingHook: this.hasInventoryOrEquippedItem('grappling_hook'),
      hasBridgeKit: this.hasInventoryOrEquippedItem('dungeon_bridge_kit'),
      hasStairsKit: this.hasInventoryOrEquippedItem('dungeon_stairs_kit'),
      hasBaseKit: this.hasInventoryOrEquippedItem('dungeon_base_kit'),
      hasRopeKit: this.hasInventoryOrEquippedItem('dungeon_rope_kit'),
      isClimbingWall: this.player.isClimbingWall,
      isClimbingRope: this.player.isClimbingRope,
      inUpdraft: this.player.inUpdraft,
      inAirPocket: snapshotInAirPocket,
      nearestAirPocket: (() => {
        if (this.player.dungeonFloor <= 0 || !this.player.activeWellId) return null;
        const ap = this.world.wellDungeon.getNearestAirPocket(
          this.player.activeWellId,
          this.player.dungeonFloor,
          this.player.renderX + 0.5,
          this.player.renderY + 0.5
        );
        if (!ap) return null;
        return { dist: ap.dist, dx: ap.dx, dy: ap.dy, totalOnFloor: ap.totalOnFloor };
      })(),
      oxygenDrainMult: Number(snapshotOxygenDrainMult.toFixed(2)),
      isSwimming: this.player.isSwimming,
      isOnIce: this.player.isOnIce,
      isGrappleMode: this.isGrappleMode,
      activeVerticalChamber: (() => {
        if (this.player.dungeonFloor <= 0 || !this.player.activeWellId) return null;
        const lay = this.world.wellDungeon.getFloorLayout(this.player.activeWellId, this.player.dungeonFloor);
        const chambers = lay.verticalChambers || [];
        const py = Math.round(this.player.renderY);
        const ch =
          chambers.find((c) => py >= c.minY && py <= c.maxY) ||
          chambers[chambers.length - 1] ||
          null;
        if (!ch) return null;
        return {
          index: ch.index,
          total: chambers.length,
          name: ch.name,
          depthMeters: Math.max(0, Math.round(this.player.renderY - lay.entryY)),
        };
      })(),
      rimVillageName: (() => {
        const wellId =
          this.player.activeWellId ||
          this.world.wellDungeon.findWellNear(this.player.tileX, this.player.tileY, 14)?.id ||
          null;
        if (!wellId) return null;
        if (wellId === 'well_1_0') return 'Vila da Borda do Poço';
        const well = this.world.wellDungeon.getWellById(wellId);
        return well ? `Refúgio da Borda (${well.name})` : 'Vila da Borda do Poço';
      })(),
      isInRimVillage: (() => {
        if (this.player.dungeonFloor > 0) return false;
        const curSet = this.world.settlementManager.getSettlementAtTile(this.player.tileX, this.player.tileY, this.player.z);
        return !!(curSet && (curSet.id === 'settlement_borda_poco' || curSet.id.startsWith('settlement_rim_')));
      })(),
      rimCheckpointPos: this.player.rimCheckpointPos ? { ...this.player.rimCheckpointPos } : null,
      abyssUpgrades: { ...this.player.abyssUpgrades },
      hasLegacySaveBackup: SaveManager.hasLegacyBackup(),
      overworldTimeScale: this.player.dungeonFloor > 0 && !!this.player.activeWellId ? 1 / 3 : 1,
      activeCheckpoint: this.world.wellDungeon.getActiveCheckpoint(),
      maxCheckpointFloor: (() => {
        const refWell =
          this.player.activeWellId ||
          this.world.wellDungeon.findWellNear(this.player.tileX, this.player.tileY, 5.5)?.id ||
          null;
        return refWell ? this.world.wellDungeon.getMaxAllowedCheckpointFloor(refWell) : 0;
      })(),
      unlockedShortcutFloors: (() => {
        const refWell =
          this.player.activeWellId ||
          this.world.wellDungeon.findWellNear(this.player.tileX, this.player.tileY, 5.5)?.id ||
          null;
        return refWell ? this.world.wellDungeon.getUnlockedShortcutFloors(refWell) : [];
      })(),
      productionBasesOnFloor:
        this.player.activeWellId && this.player.dungeonFloor > 0
          ? this.world.wellDungeon.getProductionBasesOnFloor(this.player.activeWellId, this.player.dungeonFloor).length
          : 0,
      totalProductionBases: this.world.wellDungeon.productionBases.length,
      isNearProductionBase:
        !!(
          this.player.activeWellId &&
          this.player.dungeonFloor > 0 &&
          this.world.wellDungeon.findNearestProductionBase(
            this.player.activeWellId,
            this.player.dungeonFloor,
            this.player.tileX,
            this.player.tileY,
            5.5
          )
        ),
      tempRunUpgrades: {
        ...this.player.tempRunUpgrades,
        labels: [...this.player.tempRunUpgrades.labels],
      },
      lootSlimesCount: this.mobManager.getLootSlimesCount(),
      skillTree: this.skillTree.getSnapshot(this.player.progression.skillPointsAvailable),
      bossSkillLoadout: this.skillManager.getBossLoadoutSnapshot(),
      bankBalanceCopper: this.player.bankBalanceCopper,
      /* PATCH 5.0 ETAPA A.4: automationSummary e nearbyMachine desativados */
      dungeonLighting: effectiveLighting.dungeon,
      arenaLocked: !!(
        this.player.activeWellId &&
        this.player.dungeonFloor > 0 &&
        this.world.wellDungeon.isArenaLocked(this.player.activeWellId, this.player.dungeonFloor)
      ),
      arenaBossCleared: !!(
        this.player.activeWellId &&
        this.player.dungeonFloor > 0 &&
        this.world.wellDungeon.isArenaCleared(this.player.activeWellId, this.player.dungeonFloor)
      ),
      exitPadCoords:
        this.player.activeWellId && this.player.dungeonFloor > 0
          ? (() => {
              const lay = this.world.wellDungeon.getFloorLayout(this.player.activeWellId!, this.player.dungeonFloor);
              return { x: lay.exitPadX, y: lay.exitPadY, isArena: lay.isBossArena };
            })()
          : null,
      exitPadDistance:
        this.player.activeWellId && this.player.dungeonFloor > 0
          ? (() => {
              const lay = this.world.wellDungeon.getFloorLayout(this.player.activeWellId!, this.player.dungeonFloor);
              return Math.round(Math.hypot(lay.exitPadX - this.player.tileX, lay.exitPadY - this.player.tileY));
            })()
          : 0,
      threatenedSettlements: this.world.settlementManager.getThreatenedSettlements(
        this.world,
        this.buildingManager,
        this.ambientNpcManager,
        95
      ),
      pacifiedWellIds: Array.from(this.world.wellDungeon.pacifiedWellIds),
      pacifiedWellsInfo: this.world.wellDungeon.getAllPacifiedInfo(),
      nearbyWellPassiveStock: (() => {
        if (this.player.dungeonFloor > 0) return 0;
        const nw = this.world.wellDungeon.findWellNear(this.player.tileX, this.player.tileY, 5.5);
        return nw ? this.world.wellDungeon.getPassiveRareStock(nw.id) : 0;
      })(),
      activeDungeonFloorPassiveStock:
        this.player.activeWellId && this.player.dungeonFloor > 0
          ? this.world.wellDungeon.getPassiveRareStock(this.player.activeWellId)
          : 0,
      dungeonContests: this.factionManager.getDungeonContestsSnapshot(this.world.wellDungeon.pacifiedWellIds),
      isPaused: this.isPaused,
      playtimeSec: this.player.playtimeSec,
      deathCount: this.player.deathCount,
      favoriteFaction: this.factionManager.getFavoriteFaction(),
      achievements: this.achievementManager.toSnapshot(this.getAchievementMetrics()),
      mercenaries: this.mercenaryManager.toSnapshots(),
      isNearSaveBed: this.isPlayerNearSaveBed(),
      diegeticModalRequest: this.diegeticModalRequest,
      pendingLevelUpDraft: this.pendingLevelUpDraft,
      draftBonuses: {
        ...this.player.progression.draftBonuses,
        pickedCardIds: [...this.player.progression.draftBonuses.pickedCardIds],
      },
      elementalShieldHp: this.combatManager.playerElementalShieldHp,
      combatComboCount: this.combatManager.comboCount,
      damageFlashIntensity: Number(this.damageFlashIntensity.toFixed(3)),
      o2RestoredPulse: this.gameTime < this.o2RestoredFlashUntilSec,
    };

    for (const listener of this.stateListeners) {
      listener(snapshot);
    }
  }

  private getAchievementMetrics(): AchievementMetricsSnapshot {
    const daysSurvived = Math.max(1, Math.floor(this.totalTimeSec / WORLD_CONFIG.cycleDurationSec) + 1);
    const maxDungeon = Math.max(
      this.player.dungeonFloor,
      this.achievementManager.stats.maxWellFloor
    );
    const moneyCopper = walletToCopper(this.player.wallet) + (this.player.bankBalanceCopper || 0);
    return {
      level: this.player.survival.level,
      daysSurvived,
      dungeonFloor: maxDungeon,
      moneyCopper,
    };
  }

  public evaluateAchievements(): AchievementDef[] {
    const unlocked = this.achievementManager.evaluate(this.getAchievementMetrics());
    if (unlocked.length > 0) {
      SoundManager.playLevelUp();
      for (const ach of unlocked) {
        this.addLog(`🏆 Conquista Desbloqueada: ${ach.icon} (+${ach.points} pts)!`, 'harvest');
        this.onAchievementUnlocked?.(ach);
      }
      this.saveGame();
      this.emitState();
    }
    return unlocked;
  }

  // Inspeção contextual de qualquer elemento sob o mouse no canvas (Patch 1.6 Etapa D)
  public inspectWorldAt(tileX: number, tileY: number): WorldHoverTooltip | null {
    const playerZ = this.player.z ?? 0;
    const playerFloor = this.player.buildingFloor ?? 0;
    const playerWellId = this.player.activeWellId ?? null;
    const playerDungeonFloor = this.player.dungeonFloor ?? 0;

    // 1. Criatura na posição (mesmo Z, andar e dimensão)
    for (const mob of this.mobManager.mobs.values()) {
      if (
        mob.z !== playerZ ||
        (mob.buildingFloor ?? 0) !== playerFloor ||
        (mob.wellId ?? null) !== playerWellId ||
        (mob.dungeonFloor ?? 0) !== playerDungeonFloor
      ) {
        continue;
      }
      if (Math.round(mob.renderX) === tileX && Math.round(mob.renderY) === tileY) {
        const stateNames: Record<string, string> = {
          wandering: 'Vagando',
          grazing: 'Pastando',
          flocking: 'Em bando',
          hunting: 'Caçando',
          fleeing: 'Fugindo',
          migrating: 'Migrando',
          defending: 'Defendendo filhote',
        };
        const dietNames: Record<string, string> = {
          herbivore: 'Herbívoro',
          carnivore: 'Carnívoro',
          omnivore: 'Onívoro',
          monster: 'Monstro',
        };
        const details: string[] = [
          `Vida: ${Math.max(0, Math.round(mob.currentHp))} / ${mob.def.maxHp}`,
          `Comportamento: ${stateNames[mob.behaviorState || 'wandering'] || 'Ativo'}`,
        ];
        if (mob.def.diet) details.push(`Dieta: ${dietNames[mob.def.diet] || mob.def.diet}`);
        if (mob.isDiseased) details.push('Estado: Infectado (Doença silvestre)');
        if (mob.isOffspring) details.push('Idade: Filhote protegido pelo bando');
        if (mob.packRole === 'alpha') details.push('Hierarquia: Alfa da matilha');
        return {
          tileX,
          tileY,
          title: mob.def.name,
          category: mob.def.isBoss ? 'Chefe' : 'Criatura',
          subtitle: mob.def.bossTitle || (mob.def.isAggressive ? 'Hostil' : 'Pacífico'),
          details: details.slice(0, 4),
          accentColor: mob.isDiseased ? '#bef264' : mob.def.isBoss ? '#facc15' : mob.isAggro ? '#f87171' : '#34d399',
        };
      }
    }

    // 2. Jogador
    if (tileX === this.player.tileX && tileY === this.player.tileY) {
      return {
        tileX,
        tileY,
        title: this.player.name,
        category: 'Herói',
        subtitle: `Nível ${this.player.survival.level} · Camada Z ${playerZ}`,
        details: [
          `Vida: ${Math.round(this.player.survival.hp)} / ${this.player.survival.maxHp}`,
          `Fome: ${Math.round(this.player.survival.hunger)}% · O₂: ${Math.round(this.player.survival.oxygen)}/${this.player.survival.maxOxygen}`,
          `Estamina: ${Math.round(this.player.survival.stamina)}% · Posição: (${tileX}, ${tileY})`,
        ],
        accentColor: '#6ee7b7',
      };
    }

    if (playerFloor === 0) {
      // 3. Mercadores e Viajantes (isolados por dimensão Overworld vs Extensão do Poço)
      for (const npc of this.npcManager.merchants.values()) {
        if ((npc.z ?? 0) !== playerZ) continue;
        if ((npc.wellId ?? null) !== playerWellId || (npc.dungeonFloor ?? 0) !== playerDungeonFloor) continue;
        if (npc.tileX === tileX && npc.tileY === tileY) {
          const routineMap: Record<string, string> = {
            working: 'Trabalhando',
            resting: 'Descansando',
            sheltering: 'Abrigado da chuva',
            patrolling: 'Viajando pela estrada',
          };
          const rState = npc.routineState || 'working';
          return {
            tileX,
            tileY,
            title: npc.name,
            category: 'Comerciante',
            subtitle: npc.title || npc.role,
            details: [
              `Rotina: ${routineMap[rState] || rState}`,
              'Aproxime-se e pressione [E] para negociar',
            ],
            accentColor: '#fbbf24',
          };
        }
      }

      // 4. NPCs Ambiente Urbanos (Overworld ou Poço Pacificado)
      for (const npc of this.ambientNpcManager.npcs.values()) {
        if ((npc.z ?? 0) !== playerZ) continue;
        if ((npc.wellId ?? null) !== playerWellId || (npc.dungeonFloor ?? 0) !== playerDungeonFloor) continue;
        if (Math.round(npc.renderX ?? npc.tileX) === tileX && Math.round(npc.renderY ?? npc.tileY) === tileY) {
          const roleLabels: Record<string, string> = {
            guard: 'Guarda da Cidade',
            porter: 'Carregador',
            artisan: 'Artesão',
            farmer: 'Camponês',
            scholar: 'Erudito',
            noble: 'Nobre',
            citizen: 'Cidadão',
            caravan_escort: 'Escolta de Caravana',
          };
          return {
            tileX,
            tileY,
            title: npc.name,
            category: 'Habitante Urbano',
            subtitle: roleLabels[npc.role] || npc.role,
            details: [
              `Atividade: ${npc.routineLabel}`,
              npc.districtTag === 'Road' ? 'Local: Rota Comercial' : `Distrito: ${npc.districtTag}`,
            ],
            accentColor: '#38bdf8',
          };
        }
      }

      // 5. Incêndio ativo na vegetação
      if (playerZ >= 0 && this.ecosystemManager.hasFireAt(tileX, tileY)) {
        return {
          tileX,
          tileY,
          title: 'Fogo na Vegetação',
          category: 'Risco Ambiental',
          subtitle: 'Incêndio se espalhando',
          details: [
            'Causa queimadura ao pisar e espanta fauna.',
            'Chuva apaga e deixa cinzas férteis (+22%).',
          ],
          accentColor: '#fb923c',
        };
      }

      // 6. Espólio ou Lápide no chão (isolado por dimensão)
      const loot = this.combatManager.groundLoots.find(
        (l) =>
          l.tileX === tileX &&
          l.tileY === tileY &&
          (l.z ?? 0) === playerZ &&
          (l.wellId ?? null) === playerWellId &&
          (l.dungeonFloor ?? 0) === playerDungeonFloor
      );
      if (loot) {
        return {
          tileX,
          tileY,
          title: loot.name,
          category: loot.isPlayerCorpse ? 'Lápide' : 'Espólio',
          details: [
            `${loot.items.length} item(ns) no chão`,
            'Aproxime-se e pressione [E] para coletar',
          ],
          accentColor: '#facc15',
        };
      }

      // 7. Estruturas & Canteiros (Fertilidade + Estágio)
      const struct = this.buildingManager.getStructureAt(tileX, tileY);
      if (struct) {
        const structNames: Record<string, string> = {
          campfire: 'Fogueira Aconchegante',
          farm_plot: 'Canteiro Agrícola',
          wall: 'Parede de Madeira',
          wall_stone: 'Parede de Pedra',
          floor: 'Piso de Madeira',
          floor_stone: 'Piso de Pedra',
          fence: 'Cerca de Madeira',
          door_wood: 'Porta de Madeira',
          chest_wood: 'Baú de Madeira (40 slots)',
          torch: 'Tocha de Parede',
          /* PATCH 5.0 ETAPA A.4: mining_rod, robotic_arm, power_plant desativados */
        };
        const details: string[] = [];
        if (struct.structureType === 'farm_plot') {
          const fert = Math.round(this.ecosystemManager.getSoilFertility(tileX, tileY));
          details.push(`Fertilidade do solo: ${fert}%`);
          const crop = this.farmingManager.getCropAt(tileX, tileY);
          if (crop) {
            const stages = ['Sementes recém-plantadas', 'Broto jovem', 'Em maturação', 'Pronto para colher [E]!'];
            details.push(`Cultivo: Trigo (${stages[crop.stage] || 'Crescendo'})`);
          } else {
            details.push('Em pousio: recuperando nutrientes naturalmente.');
          }
        } else if (struct.structureType === 'door_wood') {
          details.push(`Estado: ${struct.isOpen ? 'Aberta' : 'Fechada'} · Clique direito para alternar`);
        } else if (struct.structureType === 'campfire') {
          details.push('Aquece ao redor e ilumina à noite.');
        } else if (struct.structureType === 'chest_wood') {
          const used = (struct.chestItems || []).filter(Boolean).length;
          details.push(`Armazenamento: ${used} / 40 espaços`);
        }
        /* PATCH 5.0 ETAPA A.4: Tooltip de automação desativado via comentário */
        return {
          tileX,
          tileY,
          title: structNames[struct.structureType] || struct.structureType,
          category: 'Estrutura',
          details,
          accentColor: '#f59e0b',
        };
      }

      // 8. Placa / Casa Comprável
      for (const prop of this.housingManager.properties.values()) {
        if ((prop.z ?? 0) !== playerZ) continue;
        if (prop.signTileX === tileX && prop.signTileY === tileY) {
          return {
            tileX,
            tileY,
            title: prop.name,
            category: 'Imóvel Urbano',
            subtitle: prop.isOwned ? 'Sua propriedade' : `À venda · ${prop.priceGold} Ouro`,
            details: [prop.isOwned ? 'Pressione [E] para gerenciar ou dormir.' : 'Pressione [E] na placa para comprar.'],
            accentColor: prop.isOwned ? '#34d399' : '#38bdf8',
          };
        }
      }
    }

    // 9. Edifício Multi-Andar ou Andar Superior (apenas Overworld)
    const building = this.player.dungeonFloor === 0
      ? this.world.settlementManager.getBuildingAt(tileX, tileY, playerZ)
      : undefined;
    if (building && (playerFloor > 0 || playerZ >= 0)) {
      const flCount = building.floors ?? 1;
      return {
        tileX,
        tileY,
        title: building.name,
        category: playerFloor > 0 ? `${playerFloor + 1}º Andar Interno` : 'Edifício da Cidade',
        subtitle: `Distrito: ${building.districtTag || 'Urbano'}`,
        details: [
          `Andares: ${flCount} · Coordenadas (${tileX}, ${tileY})`,
          playerFloor > 0 ? 'Use as escadas internas para subir/descer.' : 'Entre pela porta para explorar os andares.',
        ],
        accentColor: '#fbbf24',
      };
    }

    // 10. Terreno, Estrada, Bioma e Elevação Local
    const vis = playerZ >= 0
      ? this.world.getVisibleTileAt(tileX, tileY, playerZ)
      : { tile: this.world.getTile(tileX, tileY, playerZ), tileZ: playerZ, elevation: playerZ, isLowerTerrain: false };
    const tileDef = TILE_DEFINITIONS[vis.tile];
    const biome = this.world.getBiomeInfo(tileX, tileY, playerZ);
    const road = playerZ === 0 ? this.world.isOnRoad(tileX, tileY) : { onRoad: false, tier: null };

    const details: string[] = [
      `Bioma: ${biome.name} · Elevação Z=${vis.elevation}`,
      `Coordenada: (${tileX}, ${tileY})`,
    ];
    if (road.onRoad) {
      details.push(
        road.tier === 'primary'
          ? 'Estrada Principal (+35% velocidade)'
          : road.tier === 'secondary'
          ? 'Estrada Secundária (+20% velocidade)'
          : 'Trilha de Terra (+10% velocidade)'
      );
    } else if (vis.tile === TileType.FRUIT_TREE) {
      details.push(
        this.ecosystemManager.isFruitTreeDepleted(tileX, tileY)
          ? 'Árvore em regeneração de frutos'
          : 'Frutos maduros disponíveis ([E] ou coleta)'
      );
    } else if (vis.tile === TileType.THORN_SNAPPER) {
      details.push('Espinhos reativos: evite pisar!');
    } else if (vis.tile === TileType.MOONFLOWER) {
      details.push('Floresce e brilha durante a noite.');
    } else if (vis.tile === TileType.WELL_CHASM || vis.tile === TileType.WELL_RIM) {
      details.push('Entrada para O Poço (100 andares cônicos).');
      details.push('Construa uma Escada Abissal na borda e pressione [E] para descer.');
    } else if (vis.tile === TileType.DUNGEON_BEDROCK) {
      details.push('Rocha-mãe da ilha flutuante — 100% indestrutível.');
    } else if (vis.tile === TileType.BRIDGE_ANCHOR) {
      details.push('Ponto de Ancoragem: pressione [E] ou construa Ponte até outra âncora.');
    } else if (vis.tile === TileType.DUNGEON_BRIDGE) {
      details.push('Ponte suspensa conectando duas ilhas sobre o abismo.');
    } else if (vis.tile === TileType.DUNGEON_STAIRS_DOWN) {
      details.push('Escada Abissal construída — pressione [E] para descer ao próximo andar.');
    } else if (vis.tile === TileType.DUNGEON_TELEPORT) {
      details.push('Portal Rúnico de retorno — pressione [E] para subir.');
    } else if (vis.tile === TileType.DUNGEON_VOID) {
      details.push('Espaço aberto da caverna: use salto [Espaço/W] ou Grappling Hook [G].');
    } else if (vis.tile === TileType.AIR_POCKET) {
      details.push('Bolsão de Ar fresco: aproxime-se para recarregar Oxigênio rapidamente.');
    } else if (vis.tile === TileType.OXYGEN_MUSHROOM) {
      details.push('Cogumelo bioluminescente: pressione [E] para absorver +35 de Oxigênio.');
    } else if (vis.tile === TileType.ROPE) {
      details.push('Corda de Escalada: use [W] e [S] para subir/descer ou [Espaço] para saltar.');
    } else if (vis.tile === TileType.UPDRAFT) {
      details.push('Corrente de Ar Ascendente: eleva você sem gastar estamina e restaura Oxigênio.');
    } else if (vis.tile === TileType.LOOTBOX) {
      details.push('Lootbox Abissal: pressione [E] para coletar minérios, kits e gemas.');
    } else if (tileDef?.isWater) {
      details.push('Fonte de água potável.');
    }

    return {
      tileX,
      tileY,
      title: tileDef?.name || `Tile #${vis.tile}`,
      category: vis.tile >= TileType.WELL_CHASM ? 'O Poço (Dungeon)' : road.onRoad ? 'Estrada' : 'Terreno',
      subtitle: tileDef?.isSolid ? 'Bloqueado' : 'Caminhável',
      details: details.slice(0, 3),
      accentColor: vis.tile >= TileType.WELL_CHASM ? '#a855f7' : '#94a3b8',
    };
  }
}
