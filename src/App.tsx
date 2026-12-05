/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * App.tsx - Interface Principal com Editor In-Game Completo (F1),
 * formulários CRUD para Itens, Mobs, Receitas, Biomas, Mundo, Mapa, Skills e Export/Import JSON.
 */

import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Sun,
  Sunset,
  Moon,
  CloudMoon,
  Shield,
  ShieldAlert,
  Save,
  Download,
  Upload,
  RotateCcw,
  Sliders,
  Compass,
  FileCode,
  X,
  Keyboard,
  Info,
  Heart,
  Zap,
  Flame,
  Droplets,
  Thermometer,
  Crosshair,
  Sword,
  Axe,
  Pickaxe,
  Apple,
  Backpack,
  User,
  Hammer,
  Home,
  Plus,
  Trash2,
  AlertTriangle,
  Sparkles,
  MapPin,
  Brush,
  RefreshCw,
  FolderDown,
  FolderUp,
  Volume2,
  VolumeX,
  HelpCircle,
  BookOpen,
  Map as MapIcon,
  ChevronDown,
  ChevronUp,
  Layers,
  Maximize2,
  Minimize2,
  Search,
  ArrowUpDown,
  Check,
  CheckCircle2,
  Split,
  Filter,
  Scroll,
  Trophy,
  CheckSquare,
  Play,
  Pause,
  Film,
  Image as ImageIcon,
  Coins,
  Store,
  Flag,
  Crown,
  Lock,
  Unlock,
  Clock,
  Skull,
  Box,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Wind,
} from 'lucide-react';
import { GameEngine, GameStateSnapshot, LogMessage, WorldHoverTooltip } from './renderCommon/game/engine';
import { SaveManager, CURRENT_SAVE_VERSION } from './renderCommon/game/saveManager';
import { WORLD_CONFIG, TileType, TILE_DEFINITIONS } from './renderCommon/game/data/worldConfig';
import { ITEMS, ItemDefinition, ItemType, getItemRarity } from './renderCommon/game/data/itemData';
import { RECIPES, ProfessionType, CraftingRecipe, getItemRecipeUsage } from './renderCommon/game/data/recipeData';
import { MOBS, MobDefinition } from './renderCommon/game/data/mobData';
import { GameRegistry, CustomSpell, CustomBiome, DEFAULT_BIOMES } from './renderCommon/game/data/customRegistry';
import { InGameEditor, EDITOR_TOOLTIPS } from './renderCommon/game/editor';
import { SoundManager } from './renderCommon/game/audio';
import { INITIAL_QUESTS, QuestDefinition } from './renderCommon/game/data/questData';
import { SpriteManager, CustomSprite } from './renderCommon/game/sprites';
import {
  Model3DManager,
  MODEL_3D_SLOTS,
  Model3DSlotId,
  Model3DCategory,
  CustomModel3D,
  getAll2DAssetSlots,
  Asset2DCategory,
} from './renderCommon/game/models3d';
import { formatCurrency, copperToWallet, calculateItemPrice, isDungeonCommodity } from './renderCommon/game/data/economy';
import { MerchantSnapshot, MerchantRole, FACTION_RIM_UPGRADES } from './renderCommon/game/npcManager';
import { FACTIONS, FactionDefinition, DiplomaticRelation, getReputationTier } from './renderCommon/game/data/factions';
import { FactionSnapshot } from './renderCommon/game/factionManager';
import {
  SettlementDefinition,
  SETTLEMENT_TYPE_INFO,
  CityArchetype,
  CityGeneratorConfig,
  DistrictTag,
  DEFAULT_FACTION_ARCHETYPES,
  cloneCityGeneratorConfig,
  CANONICAL_SETTLEMENTS,
} from './renderCommon/game/data/settlementData';
import {
  generateCityPreview,
  CityPipelineResult,
  DISTRICT_STYLE_INFO,
} from './renderCommon/world/cityPipeline';
import {
  RoadGraphOverrides,
  RoadTier,
  buildRoadGraph,
  cloneRoadGraphOverrides,
  DEFAULT_ROAD_GRAPH_OVERRIDES,
  sampleRoadEdgeWaypoints,
} from './renderCommon/world/roadNetwork';
import { StructureType } from './renderCommon/game/building';
import { PropertyDefinition } from './renderCommon/game/housingManager';
import { WorldEventSnapshot, WorldEventType } from './renderCommon/game/worldEventManager';
import { WEATHER_CATALOG, WeatherType } from './renderCommon/game/weatherManager';
import { ECOSYSTEM_EVENT_CATALOG } from './renderCommon/game/ecosystemManager';
import { BIOME_CATALOG, resolveChunkBiome } from './renderCommon/game/world';
import {
  IRenderer,
  RenderMode,
  Render25DConfig,
  getStoredRenderMode,
  setStoredRenderMode,
  getRender25DConfig,
  setRender25DConfig,
  clampCameraZoom,
  normalizeYawStep,
} from './renderCommon/renderConfig';
import {
  MapChunkBitmapCache,
  getTileMapColor,
  getTileMapColorHex,
  getTileReadableName,
} from './renderCommon/world/mapTileRenderer';
import {
  Z_LEVELS,
  ALL_Z_LEVELS,
  Z_LAYER_INFO,
  getZLayerName,
  DEFAULT_WFC_RULESETS,
  WfcLayerKind,
  WfcRuleset,
  cloneWfcRulesets,
  symmetrizeRuleset,
  DEFAULT_WFC_HIERARCHY_CONFIG,
  MACRO_BIOME_LABELS,
  MacroBiomeId,
  WfcHierarchyConfig,
  cloneWfcHierarchyConfig,
  symmetrizeMacroAdjacency,
} from './renderCommon/world/data/wfcRules';
import { Wfc3x3PreviewResult } from './renderCommon/world/wfc3Level';
import { ThreeMenuBackdrop } from './components/menu/ThreeMenuBackdrop';
import { LoadingScreen } from './components/menu/LoadingScreen';
import { LoreCinematicScreen } from './components/menu/LoreCinematicScreen';
import { AuthScreen } from './components/menu/AuthScreen';
import { MainMenuScreen } from './components/menu/MainMenuScreen';
import { SaveSlotsScreen } from './components/menu/SaveSlotsScreen';
import { CharacterCreatorScreen } from './components/menu/CharacterCreatorScreen';
import { AuthSession, getGuestSession, subscribeAuthState } from './services/auth';
import {
  SaveSlotId,
  activateSaveSlot,
  createCharacterInSlot,
  syncFullSessionToCloud,
  syncSlotAfterSave,
} from './services/saveSlots';
import { DraggableHudWidget } from './components/hud/DraggableHudWidget';
import {
  PauseAndSettingsModal,
  PauseModalView,
} from './components/hud/PauseAndSettingsModal';
import {
  GameSettingsState,
  HudLayoutMap,
  HudPosition,
  HudWidgetId,
  applyStoredAudioSettings,
  formatPlaytime,
  getHudScaleFactor,
  loadHudLayout,
  resetHudLayout,
  saveGameSettings,
  saveHudWidgetPosition,
} from './services/gameSettings';
import { DEFAULT_CHARACTER_APPEARANCE } from './renderCommon/game/characterAppearance';
import { AchievementDef } from './renderCommon/game/achievements';
import { syncAchievementsToCloud } from './services/leaderboard';
import { LeaderboardModal } from './components/menu/LeaderboardModal';
import { QuantityModal, QuantityActionMode } from './components/hud/QuantityModal';
import { LevelUpDraftModal } from './components/hud/LevelUpDraftModal';
import { CodexModal, CodexTab } from './components/hud/CodexModal';
import { createDefaultDraftPassiveBonuses } from './renderCommon/game/levelUpDraft';
import { computeAbyssMultiplier } from './renderCommon/game/survival';

const DISCOVERED_MOBS_STORAGE_KEY = 'chronicles_discovered_mobs_v1';

interface DungeonHUDProps {
  dungeonFloor: number;
  exactDepth: number;
  biomeName: string;
  abyssMultiplier: number;
  worldTimeSec: number;
  periodName: string;
  dayCount: number;
  expeditionTimerSec: number;
  overworldTimeScale: number;
  depthMeters?: number | null;
  miniCampActive?: boolean;
  miniCampFuelSec?: number;
}

function formatClock24h(worldTimeSec: number): string {
  const cycleSec = Math.max(1, WORLD_CONFIG.cycleDurationSec || 1200);
  const normalized = (((worldTimeSec % cycleSec) + cycleSec) % cycleSec) / cycleSec;
  // Ciclo inicia às 06:00 (Manhã)
  const totalMinutes = Math.floor((normalized * 24 * 60 + 6 * 60) % (24 * 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function formatExpeditionTimer(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const DungeonHUD: React.FC<DungeonHUDProps> = ({
  dungeonFloor,
  exactDepth,
  biomeName,
  abyssMultiplier,
  worldTimeSec,
  periodName,
  dayCount,
  expeditionTimerSec,
  overworldTimeScale,
  depthMeters,
  miniCampActive,
  miniCampFuelSec,
}) => {
  const safeMult = Number.isFinite(abyssMultiplier) && abyssMultiplier > 0 ? abyssMultiplier : computeAbyssMultiplier(dungeonFloor);
  const bonusPct = Math.round((safeMult - 1) * 100);
  const riskTier =
    safeMult >= 3.5
      ? { label: 'Extremo', color: 'text-red-400' }
      : safeMult >= 2.2
        ? { label: 'Alto', color: 'text-orange-400' }
        : safeMult >= 1.45
          ? { label: 'Moderado', color: 'text-amber-300' }
          : { label: 'Baixo', color: 'text-emerald-300' };

  const displayFloor = exactDepth > 0 ? exactDepth.toFixed(1) : `${dungeonFloor}.0`;

  return (
    <aside
      aria-label="Painel de Expedição de O Poço"
      className="absolute bottom-3 right-3 z-20 pointer-events-none select-none w-[264px] rounded-lg bg-[#0d0c0b]/85 backdrop-blur-sm border border-amber-500/25 shadow-2xl px-3.5 py-2.5 text-stone-100"
    >
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
        <span className="text-xs font-semibold tracking-wide text-amber-300 truncate">
          O Poço · {biomeName}
        </span>
        <span className="text-[11px] font-mono tabular-nums text-stone-400 whitespace-nowrap shrink-0">
          {overworldTimeScale < 1 ? '1/3x' : '1x'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-2 pt-2 text-xs">
        <div className="min-w-0">
          <div className="flex items-center gap-1 text-[11px] text-stone-400">
            <Layers className="w-3 h-3 text-sky-400 shrink-0" />
            <span>Profundidade</span>
          </div>
          <div className="font-mono tabular-nums font-semibold text-stone-100 mt-0.5 truncate">
            Andar {displayFloor}
          </div>
          <div className="text-[10px] text-stone-400 font-mono tabular-nums truncate">
            {typeof depthMeters === 'number' ? `-${depthMeters}m` : `Nível ${dungeonFloor}/100`}
          </div>
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1 text-[11px] text-stone-400">
            <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
            <span>Risco</span>
          </div>
          <div className={`font-mono tabular-nums font-semibold mt-0.5 truncate ${riskTier.color}`}>
            {safeMult.toFixed(2)}x · {riskTier.label}
          </div>
          <div className="text-[10px] text-stone-400 font-mono tabular-nums truncate">
            +{bonusPct}% risco/loot
          </div>
        </div>

        <div className="min-w-0 pt-1.5 border-t border-white/10">
          <div className="flex items-center gap-1 text-[11px] text-stone-400">
            <Clock className="w-3 h-3 text-amber-300 shrink-0" />
            <span>Relógio</span>
          </div>
          <div className="font-mono tabular-nums font-semibold text-stone-100 mt-0.5 truncate">
            {formatClock24h(worldTimeSec)}
          </div>
          <div className="text-[10px] text-stone-400 truncate">
            Dia {dayCount || 1} · {periodName}
          </div>
        </div>

        <div className="min-w-0 pt-1.5 border-t border-white/10">
          <div className="flex items-center gap-1 text-[11px] text-stone-400">
            <Flame className="w-3 h-3 text-orange-400 shrink-0" />
            <span>Timer</span>
          </div>
          <div className="font-mono tabular-nums font-semibold text-stone-100 mt-0.5 truncate">
            {formatExpeditionTimer(expeditionTimerSec)}
          </div>
          <div className="text-[10px] text-stone-400 font-mono tabular-nums truncate">
            {miniCampActive
              ? `Fogueira ${formatExpeditionTimer(miniCampFuelSec || 0)}`
              : 'Tempo de descida'}
          </div>
        </div>
      </div>
    </aside>
  );
};

// Componente Preview 2D do Sprite do Mob para o Editor
function MobSpritePreview({ def }: { def: Partial<MobDefinition> }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, 64, 64);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, 64, 64);

    const primary = def.spriteColor || '#a855f7';
    const secondary = def.secondaryColor || '#64748b';
    const eye = def.eyeColor || '#facc15';
    const archetype = def.archetype || 'quadruped';

    ctx.save();
    ctx.scale(2, 2);

    if (archetype === 'quadruped' || archetype === 'beast') {
      ctx.fillStyle = primary;
      ctx.fillRect(6, 12, 20, 12);
      ctx.fillStyle = secondary;
      ctx.fillRect(18, 8, 9, 9);
      ctx.fillRect(25, 11, 4, 4);
      ctx.fillRect(19, 5, 3, 4);
      ctx.fillStyle = eye;
      ctx.fillRect(23, 10, 2, 2);
      ctx.fillStyle = secondary;
      ctx.fillRect(8, 24, 3, 5);
      ctx.fillRect(13, 24, 3, 5);
      ctx.fillRect(18, 24, 3, 5);
      ctx.fillRect(23, 24, 3, 5);
    } else if (archetype === 'humanoid') {
      ctx.fillStyle = primary;
      ctx.fillRect(11, 12, 10, 11);
      ctx.fillStyle = secondary;
      ctx.fillRect(12, 5, 8, 7);
      ctx.fillStyle = eye;
      ctx.fillRect(13, 7, 2, 2);
      ctx.fillRect(17, 7, 2, 2);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(12, 23, 3, 6);
      ctx.fillRect(17, 23, 3, 6);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(22, 10, 2, 13);
    } else if (archetype === 'slime') {
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(16, 20, 10, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(14, 18, 4, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = eye;
      ctx.fillRect(12, 17, 2, 2);
      ctx.fillRect(18, 17, 2, 2);
    } else if (archetype === 'critter') {
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(16, 20, 8, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.fillRect(13, 11, 2, 6);
      ctx.fillRect(17, 11, 2, 6);
      ctx.fillStyle = eye;
      ctx.fillRect(14, 18, 2, 2);
      ctx.fillRect(18, 18, 2, 2);
    } else if (archetype === 'demon') {
      ctx.fillStyle = primary;
      ctx.fillRect(8, 10, 16, 14);
      ctx.fillStyle = secondary;
      ctx.fillRect(7, 5, 3, 6);
      ctx.fillRect(22, 5, 3, 6);
      ctx.fillStyle = eye;
      ctx.fillRect(11, 13, 3, 3);
      ctx.fillRect(18, 13, 3, 3);
      ctx.fillStyle = secondary;
      ctx.fillRect(9, 24, 4, 5);
      ctx.fillRect(19, 24, 4, 5);
    } else if (archetype === 'avian') {
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(16, 18, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.fillRect(4, 14, 9, 4);
      ctx.fillRect(19, 14, 9, 4);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(21, 16, 4, 2);
      ctx.fillStyle = eye;
      ctx.fillRect(18, 15, 2, 2);
    } else if (archetype === 'reptile') {
      ctx.fillStyle = primary;
      ctx.fillRect(7, 15, 18, 7);
      ctx.fillRect(3, 17, 5, 3);
      ctx.fillStyle = secondary;
      ctx.fillRect(10, 14, 12, 3);
      ctx.fillRect(9, 22, 3, 4);
      ctx.fillRect(19, 22, 3, 4);
      ctx.fillStyle = eye;
      ctx.fillRect(22, 16, 2, 2);
    } else if (archetype === 'arachnid') {
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(15, 18, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.fillRect(18, 15, 5, 5);
      ctx.fillStyle = eye;
      ctx.fillRect(20, 16, 2, 2);
    } else {
      ctx.fillStyle = primary;
      ctx.fillRect(8, 8, 16, 16);
      ctx.fillStyle = secondary;
      ctx.fillRect(10, 10, 12, 12);
      ctx.fillStyle = eye;
      ctx.fillRect(12, 12, 2, 2);
      ctx.fillRect(18, 12, 2, 2);
    }

    ctx.restore();
  }, [def.archetype, def.spriteColor, def.secondaryColor, def.eyeColor]);

  return (
    <div className="flex flex-col items-center gap-1 p-2 rounded bg-black/70 border border-neutral-700 shadow-lg">
      <canvas ref={canvasRef} width={64} height={64} className="rounded border border-neutral-800 block shadow-inner" />
      <span className="text-[9px] font-mono text-amber-300 font-bold uppercase">Sprite Live 2D</span>
    </div>
  );
}

// Componente Preview do Ícone do Item
function ItemIconPreview({ def }: { def: Partial<ItemDefinition> }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const customPreviewUrl = def.customSpriteId
    ? SpriteManager.getInstance().getPreviewDataUrl(def.customSpriteId)
    : null;

  useEffect(() => {
    if (customPreviewUrl) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, 48, 48);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 48, 48);
    ctx.strokeStyle = '#334155';
    ctx.strokeRect(0, 0, 48, 48);

    const color = def.iconColor || '#9333ea';
    const accent = def.accentColor || '#fbbf24';

    ctx.save();
    ctx.scale(1.5, 1.5);
    ctx.fillStyle = color;
    ctx.fillRect(8, 8, 16, 16);
    ctx.fillStyle = accent;
    ctx.fillRect(12, 12, 8, 8);
    ctx.restore();
  }, [def.iconColor, def.accentColor, def.iconShape, customPreviewUrl]);

  return (
    <div className="flex flex-col items-center gap-1 p-2 rounded bg-black/70 border border-neutral-700 shadow-lg">
      {customPreviewUrl ? (
        <div className="w-12 h-12 rounded border border-neutral-800 bg-slate-900 flex items-center justify-center overflow-hidden shadow-inner">
          <img
            src={customPreviewUrl}
            alt={def.name || 'Sprite Item'}
            className="w-10 h-10 object-contain"
            style={{ imageRendering: 'pixelated' }}
          />
        </div>
      ) : (
        <canvas ref={canvasRef} width={48} height={48} className="rounded border border-neutral-800 block shadow-inner" />
      )}
      <span className="text-[9px] font-mono text-amber-300 font-bold uppercase">Ícone Live</span>
    </div>
  );
}

// Componente de Visualização & Controle de Animação de Spritesheet Aseprite
function AsepritePreviewCanvas({
  sprite,
  isPlaying,
  currentFrame,
  scale = 3,
}: {
  sprite?: CustomSprite;
  isPlaying: boolean;
  currentFrame: number;
  setCurrentFrame?: (fn: (prev: number) => number) => void;
  scale?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // Patch 5.4 Etapa 1: Estado de frame animado local evita re-renderizar o GameSessionView inteiro 8x/seg
  const [localFrame, setLocalFrame] = useState<number>(currentFrame);

  useEffect(() => {
    setLocalFrame(currentFrame);
  }, [currentFrame, sprite?.id]);

  useEffect(() => {
    if (!sprite || !isPlaying) return;
    const interval = 1000 / Math.max(1, sprite.fps || 8);
    const timer = setInterval(() => {
      setLocalFrame((prev) => (prev + 1) % Math.max(1, sprite.frameCount));
    }, interval);
    return () => clearInterval(timer);
  }, [sprite, isPlaying]);

  const activeFrame = isPlaying ? localFrame : currentFrame;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !sprite) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Fundo xadrez estilo editor Aseprite
    const checkSize = 8;
    for (let py = 0; py < canvas.height; py += checkSize) {
      for (let px = 0; px < canvas.width; px += checkSize) {
        ctx.fillStyle = ((px / checkSize + py / checkSize) % 2 === 0) ? '#1e293b' : '#0f172a';
        ctx.fillRect(px, py, checkSize, checkSize);
      }
    }

    const img = SpriteManager.getInstance().getImage(sprite.id);
    if (
      img &&
      img.complete &&
      img.naturalWidth > 0 &&
      img.naturalHeight > 0 &&
      sprite.frameWidth > 0 &&
      sprite.frameHeight > 0
    ) {
      const cols = Math.max(1, sprite.columns || sprite.frameCount);
      const safeFrame = activeFrame % Math.max(1, sprite.frameCount);
      const col = safeFrame % cols;
      const row = Math.floor(safeFrame / cols);
      const sx = col * sprite.frameWidth;
      const sy = row * sprite.frameHeight;

      const fitScale = Math.min(scale, 108 / Math.max(1, sprite.frameWidth, sprite.frameHeight));
      const destW = Math.max(8, Math.round(sprite.frameWidth * fitScale));
      const destH = Math.max(8, Math.round(sprite.frameHeight * fitScale));
      const destX = Math.round((canvas.width - destW) / 2);
      const destY = Math.round((canvas.height - destH) / 2);

      if (destW > 0 && destH > 0) {
        ctx.drawImage(img, sx, sy, sprite.frameWidth, sprite.frameHeight, destX, destY, destW, destH);
      }
    } else {
      ctx.fillStyle = '#64748b';
      ctx.font = '10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('Carregando...', canvas.width / 2, canvas.height / 2);
    }
  }, [sprite, activeFrame, scale]);

  return (
    <div className="flex flex-col items-center gap-1.5 p-2.5 rounded bg-black/80 border border-neutral-700 shadow-xl">
      <canvas
        ref={canvasRef}
        width={128}
        height={128}
        className="rounded border border-neutral-800 block shadow-inner bg-slate-900"
      />
      <div className="flex items-center justify-between w-full text-[10px] text-neutral-400 font-mono px-1">
        <span>Frame: <strong className="text-amber-300">{(activeFrame % (sprite?.frameCount || 1)) + 1}</strong> / {sprite?.frameCount || 1}</span>
        <span>{sprite?.fps || 8} FPS</span>
      </div>
    </div>
  );
}

// Comparação lado a lado Padrão Procedural vs. Custom PNG no Editor [F1] (Patch 1.6 Etapa D)
function SpriteComparisonBox({
  renderer,
  category,
  targetId,
  boundCustomSpriteId,
  previewSpriteId,
  merchants,
  spriteVersion,
}: {
  renderer: IRenderer | null;
  category: 'character' | 'mob' | 'item' | 'tile';
  targetId: string | number;
  boundCustomSpriteId?: string;
  previewSpriteId?: string;
  merchants?: MerchantSnapshot[];
  spriteVersion: number;
}) {
  const defaultCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const customCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeCustomId = boundCustomSpriteId || previewSpriteId || '';
  const isBound = Boolean(boundCustomSpriteId);
  const customSprite = activeCustomId ? SpriteManager.getInstance().getSprite(activeCustomId) : undefined;

  useEffect(() => {
    const canvas = defaultCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 64, 64);

    // Fundo xadrez neutro
    for (let py = 0; py < 64; py += 8) {
      for (let px = 0; px < 64; px += 8) {
        ctx.fillStyle = (px / 8 + py / 8) % 2 === 0 ? '#1e293b' : '#0f172a';
        ctx.fillRect(px, py, 8, 8);
      }
    }

    if (category === 'item') {
      const def = GameRegistry.items[String(targetId)] || ITEMS[String(targetId)];
      if (def) {
        ctx.fillStyle = def.iconColor || '#9333ea';
        ctx.fillRect(18, 18, 28, 28);
        if (def.accentColor) {
          ctx.fillStyle = def.accentColor;
          ctx.fillRect(25, 25, 14, 14);
        }
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(18, 18, 28, 28);
      }
      return;
    }

    if (renderer?.renderProceduralPreview) {
      let npcMeta: { role?: string; color?: string; secondaryColor?: string } | undefined;
      if (category === 'character' && targetId !== '__player__') {
        const m = merchants?.find((npc) => npc.id === String(targetId));
        if (m) {
          const roleColors: Record<string, { color: string; secondaryColor: string }> = {
            blacksmith: { color: '#7c2d12', secondaryColor: '#f59e0b' },
            alchemist: { color: '#4c1d95', secondaryColor: '#c084fc' },
            general: { color: '#92400e', secondaryColor: '#fb923c' },
            herbalist: { color: '#166534', secondaryColor: '#4ade80' },
          };
          const palette = roleColors[m.role] || { color: '#b45309', secondaryColor: '#f59e0b' };
          npcMeta = { role: m.role, ...palette };
        }
      }
      try {
        renderer.renderProceduralPreview(ctx, category, targetId, 64, 0, npcMeta);
      } catch (err) {
        console.warn('[SpriteComparisonBox]', err);
      }
    }
  }, [renderer, category, targetId, merchants, spriteVersion]);

  useEffect(() => {
    const canvas = customCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 64, 64);

    for (let py = 0; py < 64; py += 8) {
      for (let px = 0; px < 64; px += 8) {
        ctx.fillStyle = (px / 8 + py / 8) % 2 === 0 ? '#1e293b' : '#0f172a';
        ctx.fillRect(px, py, 8, 8);
      }
    }

    if (customSprite) {
      const img = SpriteManager.getInstance().getImage(customSprite.id);
      if (img && img.complete && img.naturalWidth > 0 && customSprite.frameWidth > 0 && customSprite.frameHeight > 0) {
        const scale = Math.min(56 / customSprite.frameWidth, 56 / customSprite.frameHeight);
        const dw = Math.max(8, Math.round(customSprite.frameWidth * scale));
        const dh = Math.max(8, Math.round(customSprite.frameHeight * scale));
        const dx = Math.round((64 - dw) / 2);
        const dy = Math.round((64 - dh) / 2);
        ctx.drawImage(img, 0, 0, customSprite.frameWidth, customSprite.frameHeight, dx, dy, dw, dh);
        return;
      }
    }

    ctx.fillStyle = '#64748b';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Sem PNG', 32, 35);
  }, [customSprite, spriteVersion]);

  return (
    <div className="w-full pt-2 border-t border-neutral-800 space-y-1.5">
      <div className="flex items-center justify-between text-[10px] text-neutral-400">
        <span className="font-semibold text-neutral-300">Comparação Visual</span>
        <span className={isBound ? 'text-emerald-400 font-medium' : 'text-amber-300 font-medium'}>
          {isBound ? 'Custom ativo no jogo' : activeCustomId ? 'Prévia selecionada' : 'Usando padrão'}
        </span>
      </div>
      <div className="flex items-center justify-center gap-3 p-2 rounded bg-black/55 border border-neutral-800">
        <div className="flex flex-col items-center gap-1">
          <canvas ref={defaultCanvasRef} width={64} height={64} className="rounded border border-neutral-700 block" />
          <span className="text-[10px] text-neutral-400">Padrão</span>
        </div>
        <span className="text-xs font-mono text-neutral-500">vs</span>
        <div className="flex flex-col items-center gap-1">
          <canvas ref={customCanvasRef} width={64} height={64} className="rounded border border-neutral-700 block" />
          <span className="text-[10px] text-neutral-300 truncate max-w-[84px]">
            {customSprite ? customSprite.name : 'Custom PNG'}
          </span>
        </div>
      </div>
    </div>
  );
}

function GameSessionView({
  initialRenderMode = getStoredRenderMode(),
  initialHasChosenRenderMode = true,
  authSession,
  activeSlotId,
  onReturnToMainMenu,
}: {
  initialRenderMode?: RenderMode;
  initialHasChosenRenderMode?: boolean;
  authSession: AuthSession | null;
  activeSlotId: SaveSlotId | null;
  onReturnToMainMenu?: () => void;
}) {
  const { t } = useTranslation();
  const canvas2dRef = useRef<HTMLCanvasElement | null>(null);
  const canvas25dRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [renderMode, setRenderMode] = useState<RenderMode>(initialRenderMode);
  const [showRenderModeModal, setShowRenderModeModal] = useState<boolean>(!initialHasChosenRenderMode);
  const [render25dConfig, setRender25dConfigState] = useState<Render25DConfig>(() => getRender25DConfig());
  const [gameSettings, setGameSettings] = useState<GameSettingsState>(() => applyStoredAudioSettings());
  const [hudLayout, setHudLayout] = useState<HudLayoutMap>(() => loadHudLayout());
  const [pauseModalView, setPauseModalView] = useState<PauseModalView>('none');
  const [leaderboardTab, setLeaderboardTab] = useState<'none' | 'ranking' | 'achievements'>('none');
  const [achievementBanner, setAchievementBanner] = useState<AchievementDef | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'offline'>(
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'idle'
  );
  const achievementBannerTimerRef = useRef<number | null>(null);

  const updateRender25dConfig = (patch: Partial<Render25DConfig>) => {
    const updated = setRender25DConfig(patch);
    setRender25dConfigState(updated);
    engineRef.current?.renderer.syncVisualConfig?.();
    return updated;
  };

  const adjust25dZoom = (delta: number) => {
    // Patch 5.1 Etapa E.3: Zoom fixo no modo lateral de O Poço
    if ((engineRef.current?.player.dungeonFloor ?? 0) > 0) return;
    const cur = getRender25DConfig();
    return updateRender25dConfig({ cameraZoom: clampCameraZoom(cur.cameraZoom + delta) });
  };

  const rotate25dCamera = (stepDelta: number) => {
    if ((engineRef.current?.player.dungeonFloor ?? 0) > 0) return;
    const cur = getRender25DConfig();
    return updateRender25dConfig({ cameraYawStep: normalizeYawStep(cur.cameraYawStep + stepDelta) });
  };

  const reset25dCamera = () => {
    return updateRender25dConfig({ cameraZoom: 1.0, cameraYawStep: 0 });
  };

  // Modais
  const [activeModal, setActiveModal] = useState<'none' | 'inventory' | 'character' | 'crafting' | 'building' | 'editor' | 'map' | 'quests' | 'shop' | 'factions' | 'caravan' | 'chest' | 'housing' | 'skilltree' | 'upgrade_shop' | 'mercenary' | 'codex'>('none');
  const [codexInitialTab, setCodexInitialTab] = useState<CodexTab>('items');
  const [codexTargetItemId, setCodexTargetItemId] = useState<string | null>(null);
  const [dungeonTimerSec, setDungeonTimerSec] = useState<number>(0);
  const [discoveredMobIds, setDiscoveredMobIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(DISCOVERED_MOBS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });
  const discoveredMobSetRef = useRef<Set<string>>(new Set(discoveredMobIds));
  const [focusedMercId, setFocusedMercId] = useState<string | null>(null);
  const [selectedTreeNodeId, setSelectedTreeNodeId] = useState<string>('st_3_3');
  const [activeEditorTab, setActiveEditorTab] = useState<'mobs' | 'items' | 'recipes' | 'biomes' | 'world' | 'map' | 'skills' | 'layers' | 'dungeon' | 'wfc' | 'cities' | 'sprites' | 'models3d' | 'package' | 'guide'>('mobs');
  const [activeCraftTab, setActiveCraftTab] = useState<ProfessionType>('blacksmithing');
  const [activeQuestTab, setActiveQuestTab] = useState<'active' | 'all' | 'completed'>('active');
  const [selectedQuestId, setSelectedQuestId] = useState<string>('quest_1_steps');

  // Estados de Construção & Cursor Preview (Patch 1.3 - Etapa B)
  const [selectedBuildType, setSelectedBuildType] = useState<StructureType>('wall');
  const [isDemolishMode, setIsDemolishMode] = useState<boolean>(false);
  const [isBuildModeActive, setIsBuildModeActive] = useState<boolean>(false);

  // Estados do Comércio de NPCs (Patch 1.2 Etapa B + Patch 5.2 Etapa A.3)
  const [selectedMerchantId, setSelectedMerchantId] = useState<string>('npc_blacksmith');
  const [shopTab, setShopTab] = useState<'buy' | 'sell'>('buy');
  const [shopCategoryFilter, setShopCategoryFilter] = useState<'all' | 'equipment' | 'consumable' | 'material'>('all');
  const [qtyPrompt, setQtyPrompt] = useState<{
    mode: QuantityActionMode;
    itemId: string;
    itemName: string;
    slotIndex?: number;
    merchantId?: string;
    maxQty: number;
    unitPriceCopper: number;
    unitWeight: number;
    maxAffordableQty?: number;
    cannotPayReason?: string;
  } | null>(null);

  // Estados de Facções e Diplomacia (Patch 1.2 Etapa C)
  const [selectedFactionId, setSelectedFactionId] = useState<string>('faction_porto_seguro');
  const [factionCategoryFilter, setFactionCategoryFilter] = useState<'all' | 'major' | 'minor'>('all');
  const [factionSearchQuery, setFactionSearchQuery] = useState<string>('');

  // Estados de Áudio, Tooltips & Progressive Disclosure HUD (Patch 1.4 - Etapa C + Patch 4.0 Etapa C)
  const [isMuted, setIsMuted] = useState(() => gameSettings.isMuted);
  const [hoveredTooltip, setHoveredTooltip] = useState<{ item: any; def: any; x: number; y: number } | null>(null);
  const [worldHoverTooltip, setWorldHoverTooltip] = useState<{ data: WorldHoverTooltip; x: number; y: number } | null>(null);
  const lastHoverTileRef = useRef<{ x: number; y: number }>({ x: -999999, y: -999999 });
  const lastHoverCheckTimeRef = useRef<number>(0);
  const [isLogCollapsed, setIsLogCollapsed] = useState(true);
  const [showExtendedVitals, setShowExtendedVitals] = useState(false);
  const [showWorldDrawer, setShowWorldDrawer] = useState(false);
  const [showSkillsDrawer, setShowSkillsDrawer] = useState(false);
  const [showMenuDrawer, setShowMenuDrawer] = useState(false);
  const [confirmResetDungeon, setConfirmResetDungeon] = useState(false);
  const [confirmResetWorld, setConfirmResetWorld] = useState(false);
  const [confirmAbandonCaravan, setConfirmAbandonCaravan] = useState(false);
  const saveImportInputRef = useRef<HTMLInputElement | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const pauseViewRef = useRef<PauseModalView>(pauseModalView);
  const activeModalRef = useRef(activeModal);
  const isBuildModeActiveRef = useRef(isBuildModeActive);
  const showRenderModeModalRef = useRef(showRenderModeModal);
  const leaderboardTabRef = useRef(leaderboardTab);

  useEffect(() => {
    pauseViewRef.current = pauseModalView;
  }, [pauseModalView]);

  useEffect(() => {
    activeModalRef.current = activeModal;
  }, [activeModal]);

  useEffect(() => {
    isBuildModeActiveRef.current = isBuildModeActive;
  }, [isBuildModeActive]);

  useEffect(() => {
    showRenderModeModalRef.current = showRenderModeModal;
  }, [showRenderModeModal]);

  useEffect(() => {
    leaderboardTabRef.current = leaderboardTab;
  }, [leaderboardTab]);

  const updateGameSettings = (patch: Partial<GameSettingsState>) => {
    const next = saveGameSettings(patch);
    setGameSettings(next);
    setIsMuted(next.isMuted);
    return next;
  };

  const handleHudPositionChange = (id: HudWidgetId, pos: HudPosition) => {
    const updated = saveHudWidgetPosition(id, pos);
    setHudLayout(updated);
  };

  const handleResetHudLayout = () => {
    setHudLayout(resetHudLayout());
    showToast(t('settings.hudLayoutResetToast'));
  };

  const openPauseMenu = () => {
    setShowMenuDrawer(false);
    setWorldHoverTooltip(null);
    engineRef.current?.setPaused(true);
    setPauseModalView('pause');
  };

  const closePauseMenu = () => {
    setPauseModalView('none');
    engineRef.current?.setPaused(false);
  };

  useEffect(() => {
    if (activeModal !== 'none') {
      setWorldHoverTooltip(null);
    }
  }, [activeModal]);


  // Estado sincronizado do jogo
  const [gameState, setGameState] = useState<GameStateSnapshot>({
    playerX: 50,
    playerY: 52,
    playerZ: 0,
    facing: 'down',
    regionName: 'Vila Inicial - Porto Seguro (Área Protegida)',
    isSafeZone: true,
    worldTimeSec: 60,
    periodName: 'Manhã',
    periodId: 'morning',
    dayCount: 1,
    activeSkills: [],
    isShieldWallActive: false,
    fps: 60,
    isMoving: false,
    isRunning: false,
    survival: {
      hp: 100,
      maxHp: 100,
      mp: 50,
      maxMp: 50,
      stamina: 100,
      maxStamina: 100,
      hunger: 100,
      maxHunger: 100,
      oxygen: 100,
      maxOxygen: 100,
      temperature: 22,
      level: 1,
      xp: 0,
      xpNextLevel: 80,
    },
    progression: {
      stats: {
        strength: 10,
        dexterity: 10,
        intelligence: 10,
        vitality: 10,
        luck: 10,
        survival: 10,
        crafting: 10,
        arts: 10,
      },
      statPointsAvailable: 0,
      skillPointsAvailable: 0,
      combatSkills: {},
      professions: {},
    },
    inventory: [],
    equipment: {},
    activeHotbarIndex: 0,
    currentWeight: 0,
    maxWeight: 60,
    isOverweight: false,
    interactionPrompt: null,
    targetMob: null,
    activeQuest: null,
    quests: [],
    showF3Diagnostic: false,
    chunkDiagnostics: {
      chunkX: 0,
      chunkY: 0,
      z: 0,
      zName: 'Superfície',
      chunkSeed: 1337,
      layerSeed: 1337,
      seedMontanha: 4421,
      seedRio: 8812,
      seedFloresta: 3319,
      seedBioma: 1205,
      solidTiles: 0,
      walkableTiles: 10000,
      totalTiles: 10000,
      walkablePercentage: 100,
      floodFillPassed: true,
      layerFloodFill: { [-3]: true, [-2]: true, [-1]: true, 0: true, 1: true, 2: true, 3: true },
      wfcCollapsed: true,
      cachedChunksCount: 1,
      estimatedMemoryKb: 10,
      biomeId: 'forest',
      macroRegionId: 'R(0,0)',
      isUniqueRegion: false,
      uniqueRegionTitle: null,
      isSurpriseChunk: false,
      surpriseTitle: null,
      blendWidthTiles: 20,
      variationCount: 7,
      tileElevation: 0,
      hasLocalMountain: true,
      mountainPeakHeight: 5,
      hasLocalDungeon: true,
      dungeonRoomCount: 16,
    },
    wallet: { copper: 50, silver: 0, gold: 0 },
    merchants: [],
    activeMerchantId: null,
    factions: [],
    settlements: [],
    caravan: null,
    availableCaravans: [],
    exploredChunksCount: 16,
    exploredChunks: [],
    mapMarkers: [],
    activeChestCoords: null,
    activeChestItems: null,
    unlockedSkillIds: [],
    buildingPreview: null,
    activeWorldEvent: null,
    properties: [],
    activePropertyId: null,
    insideHouseName: null,
    recallCooldownRemainingSec: 0,
    currentBiome: BIOME_CATALOG.porto_seguro_haven,
    activeBoss: null,
    tutorial: {
      status: 'active',
      milestones: [],
      completedCount: 0,
      allMilestonesDone: false,
      isModalOpen: true,
      penaltyActive: false,
      blessingActive: false,
    },
    weather: {
      ...WEATHER_CATALOG.clear,
      remainingSec: 95,
      lightningFlash: 0,
      isShelteredUnderground: false,
    },
    emergentStats: {
      activePacksCount: 0,
      npcWorking: 4,
      npcResting: 0,
      npcSheltering: 0,
      nextEventInSec: 80,
      ambientTotal: 0,
      ambientWorking: 0,
      ambientPatrolling: 0,
      ambientResting: 0,
      ambientCaravans: 0,
    },
    ecosystem: {
      activeEvent: 'balanced',
      eventTitle: ECOSYSTEM_EVENT_CATALOG.balanced.title,
      eventIcon: ECOSYSTEM_EVENT_CATALOG.balanced.icon,
      eventDescription: ECOSYSTEM_EVENT_CATALOG.balanced.description,
      remainingSec: 120,
      staminaDrainMult: 1.0,
      cropGrowthMult: 1.0,
      reproductionMult: 1.0,
      predatorMigrationActive: false,
      herbivoreCount: 0,
      carnivoreCount: 0,
      omnivoreCount: 0,
      totalAnimals: 0,
      birthsCount: 0,
      predationKillsCount: 0,
      preyKilledByPlayer: 0,
      wolfMigrationsCount: 0,
      plantsSproutedCount: 0,
      season: 'spring',
      seasonTitle: 'Primavera',
      seasonIcon: '🌸',
      soilFertilityAvg: 100,
      activeFiresCount: 0,
      wildfiresTriggeredCount: 0,
      diseasedAnimalsCount: 0,
      diseaseOutbreaksCount: 0,
      extinctSpeciesCount: 0,
      seasonalMigrationActive: false,
      packsHuntingCount: 0,
      defendingParentsCount: 0,
      wellInvasionFloraCount: 0,
      wellInvasionMobCount: 0,
    },
    playerBuildingFloor: 0,
    activeBuildingName: null,
    onRoad: false,
    roadTier: null,
    roadNodesCount: 0,
    roadEdgesCount: 0,
    requestedRenderMode: initialRenderMode,
    activeRenderMode: '2d',
    renderFallbackReason: null,
    dungeonFloor: 0,
    exactDepth: 0,
    activeWellId: null,
    activeWellName: null,
    dungeonBiome: null,
    nearestWellCoords: null,
    isNearWell: false,
    canDescendAtCurrentSpot: false,
    hasGrapplingHook: false,
    hasBridgeKit: false,
    hasStairsKit: false,
    hasBaseKit: false,
    hasRopeKit: false,
    isGrappleMode: false,
    isClimbingWall: false,
    isClimbingRope: false,
    inUpdraft: false,
    inAirPocket: false,
    nearestAirPocket: null,
    oxygenDrainMult: 1,
    isSwimming: false,
    isOnIce: false,
    activeVerticalChamber: null,
    rimVillageName: null,
    isInRimVillage: false,
    rimCheckpointPos: null,
    abyssUpgrades: { oxygenTankTier: 0, ropeTier: 0, gripTier: 0, grappleTier: 0 },
    overworldTimeScale: 1,
    activeCheckpoint: null,
    maxCheckpointFloor: 0,
    unlockedShortcutFloors: [],
    productionBasesOnFloor: 0,
    totalProductionBases: 0,
    isNearProductionBase: false,
    tempRunUpgrades: { bonusAttack: 0, bonusDefense: 0, bonusMaxHp: 0, bonusSpeed: 0, labels: [] },
    lootSlimesCount: 0,
    hasLegacySaveBackup: SaveManager.hasLegacyBackup(),
    skillTree: {
      nodes: [],
      revealedCount: 4,
      purchasedCount: 0,
      totalNodes: 64,
      bonuses: {
        automationDurabilityMult: 1,
        miningSpeedMult: 1,
        armTransferSpeedMult: 1,
        powerRadiusBonus: 0,
        coalSaveChance: 0,
        bankInterestRate: 0.02,
        shopBuyDiscount: 0,
        shopSellBonus: 0,
        extraCoinDropPct: 0,
        caravanPayoutBonus: 0,
        gatherExtraChance: 0,
        doubleHerbChance: 0,
        moveSpeedMult: 1,
        carryWeightBonus: 0,
        staminaSaveMult: 0,
        skillDamageMult: 1,
        cooldownReduction: 0,
        critChanceBonus: 0,
        mpRegenPerSec: 0,
        attackDamageMult: 1,
      },
      quadrantCounts: {
        industry: { purchased: 0, total: 16 },
        economy: { purchased: 0, total: 16 },
        foraging: { purchased: 0, total: 16 },
        magic: { purchased: 0, total: 16 },
      },
    },
    bossSkillLoadout: [],
    bankBalanceCopper: 0,
    dungeonLighting: null,
    arenaLocked: false,
    arenaBossCleared: false,
    exitPadCoords: null,
    exitPadDistance: 0,
    threatenedSettlements: [],
    pacifiedWellIds: [],
    pacifiedWellsInfo: [],
    nearbyWellPassiveStock: 0,
    activeDungeonFloorPassiveStock: 0,
    dungeonContests: [],
    isPaused: false,
    playtimeSec: 0,
    deathCount: 0,
    favoriteFaction: null,
    achievements: {
      unlockedIds: [],
      unlockedCount: 0,
      totalCount: 12,
      stats: {
        maxWellFloor: 0,
        lootSlimesKilled: 0,
        bossesKilled: 0,
        mobsKilled: 0,
        questsCompleted: 0,
      },
      entries: [],
    },
    mercenaries: [],
    isNearSaveBed: false,
    diegeticModalRequest: null,
    pendingLevelUpDraft: null,
    draftBonuses: createDefaultDraftPassiveBonuses(),
    elementalShieldHp: 0,
    combatComboCount: 0,
    damageFlashIntensity: 0,
    o2RestoredPulse: false,
  });

  // Estados de Navegação e Mapa Global Tile-as-Point (Patch 1.4 - Etapa B)
  const [mapPan, setMapPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [mapZoom, setMapZoom] = useState<number>(1.0);
  const [mapViewZ, setMapViewZ] = useState<number>(0);
  const [mapShowGrid, setMapShowGrid] = useState<boolean>(false);
  const [mapShowOverlays, setMapShowOverlays] = useState<boolean>(true);
  const [mapPinMode, setMapPinMode] = useState<boolean>(false);
  const [isDraggingMap, setIsDraggingMap] = useState<boolean>(false);
  const [mapDragStart, setMapDragStart] = useState<{ mouseX: number; mouseY: number; panX: number; panY: number }>({
    mouseX: 0,
    mouseY: 0,
    panX: 0,
    panY: 0,
  });
  const [hoveredMapTile, setHoveredMapTile] = useState<{
    x: number;
    y: number;
    tileName: string;
    biomeName: string;
    explored: boolean;
  } | null>(null);
  const [pendingMarkerCoords, setPendingMarkerCoords] = useState<{ x: number; y: number; z: number } | null>(null);
  const [newMarkerLabel, setNewMarkerLabel] = useState<string>('');
  const [showAddMarkerModal, setShowAddMarkerModal] = useState<boolean>(false);
  const [mapStreamTick, setMapStreamTick] = useState<number>(0);
  const worldMapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapChunkCacheRef = useRef<MapChunkBitmapCache>(new MapChunkBitmapCache());

  useEffect(() => {
    if (activeModal === 'map') {
      setMapViewZ(gameState.playerZ);
    }
  }, [activeModal]);

  // Abertura automática do modal de comércio ao interagir com NPC
  useEffect(() => {
    if (gameState.activeMerchantId) {
      setActiveModal('shop');
      setSelectedMerchantId(gameState.activeMerchantId);
    }
  }, [gameState.activeMerchantId]);

  // Abertura automática do baú de 40 slots ao interagir
  useEffect(() => {
    if (gameState.activeChestCoords) {
      setActiveModal('chest');
    }
  }, [gameState.activeChestCoords]);

  // Abertura automática do modal imobiliário ao interagir com placa ou cama (Patch 1.3 - Etapa C)
  useEffect(() => {
    if (gameState.activePropertyId) {
      setActiveModal('housing');
    }
  }, [gameState.activePropertyId]);

  // Patch 5.1 Etapa D: Abertura de modais apenas via interações físicas no mundo (UI Diegética)
  useEffect(() => {
    const req = gameState.diegeticModalRequest;
    if (!req) return;
    if (req.type === 'quest_board') {
      if (req.focusFactionId) setSelectedFactionId(req.focusFactionId);
      if (req.tab === 'caravans') setActiveModal('caravan');
      else if (req.tab === 'factions') setActiveModal('factions');
      else setActiveModal('quests');
    } else if (req.type === 'upgrade_shop') {
      setActiveModal('upgrade_shop');
    } else if (req.type === 'mercenary') {
      setFocusedMercId(req.focusMercId ?? null);
      setActiveModal('mercenary');
    }
    engineRef.current?.clearDiegeticModalRequest();
  }, [gameState.diegeticModalRequest?.nonce]);

  // Patch 5.3 Etapa 3: Sincroniza preferência de movimento reduzido com o motor (hitstop/screen shake)
  useEffect(() => {
    engineRef.current?.setReducedMotion(gameSettings.reducedMotion);
  }, [gameSettings.reducedMotion]);

  const [purgedLegacyNotice, setPurgedLegacyNotice] = useState<boolean>(() =>
    SaveManager.purgeOldTopDownSaves()
  );

  const [logs, setLogs] = useState<LogMessage[]>([]);
  const logScrollRef = useRef<HTMLDivElement | null>(null);
  const [selectedInvIndex, setSelectedInvIndex] = useState<number | null>(null);

  // Estados de Inventário e Crafting UX (Etapa P2)
  const [invCategoryFilter, setInvCategoryFilter] = useState<'all' | 'weapon' | 'armor' | 'tool' | 'consumable' | 'material' | 'building'>('all');
  const [invSearchQuery, setInvSearchQuery] = useState('');
  const [craftSearchQuery, setCraftSearchQuery] = useState('');
  const [draggedSlot, setDraggedSlot] = useState<{ index: number } | null>(null);
  const [craftPulseRecipeId, setCraftPulseRecipeId] = useState<string | null>(null);

  // Handlers de Drag and Drop para Inventário e Hotbar
  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedSlot({ index });
    e.dataTransfer.setData('text/plain', index.toString());
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (!draggedSlot) return;
    const fromIndex = draggedSlot.index;
    const isShift = e.shiftKey;
    engineRef.current?.moveInventorySlot(fromIndex, targetIndex, isShift ? 1 : undefined);
    setDraggedSlot(null);
    setSelectedInvIndex(null);
  };

  const handleSplitStack = (index: number) => {
    if (engineRef.current) {
      const ok = engineRef.current.splitInventorySlot(index);
      if (ok) showToast('Pilha dividida com sucesso!');
      else showToast('Não foi possível dividir pilha (precisa de slot livre ou pilha > 1).');
    }
  };

  const handleSort = (by: 'name' | 'weight' | 'type') => {
    engineRef.current?.sortInventory(by);
  };

  // === FORMULÁRIOS DO EDITOR IN-GAME ===
  // 1. Editor de Mobs
  const [mobForm, setMobForm] = useState<Partial<MobDefinition>>({
    id: 'purple_slime',
    name: 'Slime Roxo',
    maxHp: 35,
    damage: [4, 8],
    defense: 2,
    walkSpeed: 2.0,
    xp: 30,
    isAggressive: true,
    chaseRange: 7,
    allowedBiomes: ['floresta', 'planicie'],
    allowedPeriods: ['evening', 'dawn'],
    spriteColor: '#a855f7',
    eyeColor: '#facc15',
  });

  // 2. Editor de Itens
  const [itemForm, setItemForm] = useState<Partial<ItemDefinition>>({
    id: 'mystic_dagger',
    name: 'Adaga Mística',
    type: 'weapon',
    description: 'Adaga encantada com gema roxa.',
    weight: 0.8,
    damage: [14, 24],
    iconColor: '#9333ea',
  });

  // 3. Editor de Receitas
  const [recipeForm, setRecipeForm] = useState<Partial<CraftingRecipe>>({
    id: 'rec_custom_bread',
    name: 'Pão de Ervas Místicas',
    profession: 'cooking',
    requiredLevel: 1,
    resultItemId: 'bread',
    resultQuantity: 3,
    baseSuccessRate: 0.88,
    xpReward: 30,
  });

  // 4. Editor de Feitiços (Witchcraft)
  const [spellForm, setSpellForm] = useState<Partial<CustomSpell>>({
    id: 'shadow_flame',
    name: 'Chama das Sombras',
    description: 'Golpe mágico que consome mana e queima o alvo.',
    type: 'damage',
    manaCost: 18,
    cooldownSec: 2.0,
    power: 32,
    effectColor: '#7c3aed',
  });

  // 5. Editor de Biomas Customizados
  const [biomeForm, setBiomeForm] = useState<Partial<CustomBiome>>({
    id: 'tundra_glacial',
    name: 'Tundra Glacial',
    description: 'Planície congelada fustigada por ventos árticos.',
    primaryTile: TileType.SAND,
    secondaryTile: TileType.TALL_GRASS,
    treeType: TileType.TREE_PINE,
    ambientTemp: -4,
    allowedMobs: ['wolf', 'polar_bear'],
    dangerLevel: 'medium',
    colorBadge: '#38bdf8',
  });

  // 6. Editor de Mapa
  const [selectedPaintTile, setSelectedPaintTile] = useState<TileType>(TileType.COBBLESTONE);

  // 7. Z-Levels (Etapa B - Dwarf Fortress style)
  const [selectedLayerZ, setSelectedLayerZ] = useState<number>(0);
  const [selectedZTile, setSelectedZTile] = useState<TileType>(TileType.STAIRS_DOWN);

  // 8b. Editor de Dungeon / Poço (Patch 5.1 Etapa A.6)
  const [selectedDungeonTile, setSelectedDungeonTile] = useState<TileType>(TileType.UPDRAFT);
  const [dungeonEditX, setDungeonEditX] = useState<number>(0);
  const [dungeonEditY, setDungeonEditY] = useState<number>(6);
  const [dungeonWarpFloor, setDungeonWarpFloor] = useState<number>(1);

  // 8. Sprites & Aseprite (Etapa C + Patch 1.5 Etapa D: Personagens/NPCs, Mobs, Itens & Tiles)
  const [spriteListVersion, setSpriteListVersion] = useState(0);
  const [selectedSpriteId, setSelectedSpriteId] = useState<string>('preset_aseprite_knight');
  const [spritePreviewPlaying, setSpritePreviewPlaying] = useState<boolean>(true);
  const [spritePreviewFrame, setSpritePreviewFrame] = useState<number>(0);
  const [spriteTargetCategory, setSpriteTargetCategory] = useState<'character' | 'mob' | 'item' | 'tile'>('character');
  const [targetNpcForSprite, setTargetNpcForSprite] = useState<string>('__player__');
  const [targetMobForSprite, setTargetMobForSprite] = useState<string>('purple_slime');
  const [targetItemForSprite, setTargetItemForSprite] = useState<string>('iron_sword');
  const [targetTileForSprite, setTargetTileForSprite] = useState<TileType>(TileType.GRASS);
  const [spriteForm, setSpriteForm] = useState<Partial<CustomSprite>>({
    id: 'custom_sprite_1',
    name: 'Meu Sprite Custom',
    category: 'character',
    type: 'sheet',
    frameWidth: 32,
    frameHeight: 32,
    frameCount: 4,
    columns: 4,
    rows: 1,
    fps: 8,
    loop: true,
  });
  const spriteUploadInputRef = useRef<HTMLInputElement | null>(null);

  // 8b. Modelos 3D (.obj + .mtl + PNG Crocotile3D) & Substituição Total 2D/3D (Patch 2.0 Etapa 6)
  const [asset25dSubTab, setAsset25dSubTab] = useState<'3d' | '2d'>('3d');
  const [model3dVersion, setModel3dVersion] = useState(0);
  const [model3dCategoryFilter, setModel3dCategoryFilter] = useState<'Todas' | Model3DCategory>('Todas');
  const [model3dSearch, setModel3dSearch] = useState<string>('');
  const [model3dTargetSlot, setModel3dTargetSlot] = useState<Model3DSlotId>('well');
  const [model3dName, setModel3dName] = useState<string>('Modelo Crocotile 3D');
  const [model3dObjText, setModel3dObjText] = useState<string>('');
  const [model3dMtlText, setModel3dMtlText] = useState<string>('');
  const [model3dPngDataUrl, setModel3dPngDataUrl] = useState<string>('');
  const [model3dScale, setModel3dScale] = useState<number>(1.0);
  const [model3dRotY, setModel3dRotY] = useState<number>(0);
  const [model3dYOffset, setModel3dYOffset] = useState<number>(0);
  const [sprite2dCategoryFilter, setSprite2dCategoryFilter] = useState<'Todos' | Asset2DCategory>('Todos');
  const [sprite2dSearch, setSprite2dSearch] = useState<string>('');
  const [sprite2dUploadCols, setSprite2dUploadCols] = useState<number>(1);
  const [sprite2dUploadRows, setSprite2dUploadRows] = useState<number>(1);
  const [sprite2dUploadFps, setSprite2dUploadFps] = useState<number>(8);

  // 9. Seeds do Mundo
  const [seedsForm, setSeedsForm] = useState({ ...WORLD_CONFIG.defaultSeeds });

  // 10. Editor WFC Hierárquico 3 Níveis + Adjacência Manual (Patch 1.5 - Etapas A & D)
  const [wfcEditorSubTab, setWfcEditorSubTab] = useState<'level1' | 'level2' | 'level3' | 'preview'>('level1');
  const [wfcHierarchyDraft, setWfcHierarchyDraft] = useState<WfcHierarchyConfig>(() =>
    cloneWfcHierarchyConfig(GameRegistry.wfcHierarchyConfig)
  );
  const [selectedMacroBiome, setSelectedMacroBiome] = useState<MacroBiomeId>('forest');
  const [selectedWfcKind, setSelectedWfcKind] = useState<WfcLayerKind>('surface_forest');
  const [wfcDraftRules, setWfcDraftRules] = useState<Record<WfcLayerKind, WfcRuleset>>(() =>
    cloneWfcRulesets(GameRegistry.wfcRulesets)
  );
  const [selectedWfcTileId, setSelectedWfcTileId] = useState<TileType | null>(null);
  const [wfcAddTileId, setWfcAddTileId] = useState<TileType>(TileType.FRUIT_TREE);
  const [wfcPreviewSeed, setWfcPreviewSeed] = useState<number>(() => GameRegistry.worldSeeds.seed_bioma || 1337);
  const [wfcPreview3x3Meta, setWfcPreview3x3Meta] = useState<Omit<Wfc3x3PreviewResult, 'compositeGrid'> | null>(null);
  const wfcPreview3x3CanvasRef = useRef<HTMLCanvasElement | null>(null);

  const runWfc3x3EditorPreview = (
    seed: number = wfcPreviewSeed,
    hierarchySource: WfcHierarchyConfig = wfcHierarchyDraft,
    rulesSource: Record<WfcLayerKind, WfcRuleset> = wfcDraftRules
  ) => {
    const preview = InGameEditor.generateWfc3x3Preview(seed, hierarchySource, rulesSource);
    setWfcPreview3x3Meta({
      sizePerChunk: preview.sizePerChunk,
      totalWidth: preview.totalWidth,
      totalHeight: preview.totalHeight,
      chunksMeta: preview.chunksMeta,
      uniqueRegionsInRun: preview.uniqueRegionsInRun,
    });
    const canvas = wfcPreview3x3CanvasRef.current;
    if (canvas) {
      if (canvas.width !== preview.totalWidth) canvas.width = preview.totalWidth;
      if (canvas.height !== preview.totalHeight) canvas.height = preview.totalHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const img = ctx.createImageData(preview.totalWidth, preview.totalHeight);
        const total = preview.totalWidth * preview.totalHeight;
        for (let i = 0; i < total; i++) {
          const c = getTileMapColor(preview.compositeGrid[i] as TileType);
          const off = i * 4;
          img.data[off] = c.r;
          img.data[off + 1] = c.g;
          img.data[off + 2] = c.b;
          img.data[off + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
        // Desenha grade sutil delimitando os 3x3 chunks (100x100 cada)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 1;
        for (let g = 1; g < 3; g++) {
          const pos = g * preview.sizePerChunk + 0.5;
          ctx.beginPath();
          ctx.moveTo(pos, 0);
          ctx.lineTo(pos, preview.totalHeight);
          ctx.moveTo(0, pos);
          ctx.lineTo(preview.totalWidth, pos);
          ctx.stroke();
        }
      }
    }
  };

  useEffect(() => {
    if (activeModal === 'editor' && activeEditorTab === 'wfc' && wfcEditorSubTab === 'preview') {
      const id = window.setTimeout(
        () => runWfc3x3EditorPreview(wfcPreviewSeed, wfcHierarchyDraft, wfcDraftRules),
        30
      );
      return () => clearTimeout(id);
    }
  }, [activeModal, activeEditorTab, wfcEditorSubTab]);

  // 10b. Editor de Cidades Híbridas & Grafo de Estradas (Patch 1.6 - Etapa A)
  const [cityConfigDraft, setCityConfigDraft] = useState<CityGeneratorConfig>(() =>
    cloneCityGeneratorConfig(GameRegistry.cityConfig)
  );
  const [roadOverridesDraft, setRoadOverridesDraft] = useState<RoadGraphOverrides>(() =>
    cloneRoadGraphOverrides(GameRegistry.roadGraphOverrides)
  );
  const [cityPreviewFactionId, setCityPreviewFactionId] = useState<string>('faction_porto_seguro');
  const [cityPreviewSeed, setCityPreviewSeed] = useState<number>(1601);
  const [cityPreviewsMeta, setCityPreviewsMeta] = useState<{
    village: CityPipelineResult;
    city: CityPipelineResult;
    metropolis: CityPipelineResult;
  } | null>(null);
  const cityPreviewVillageRef = useRef<HTMLCanvasElement | null>(null);
  const cityPreviewCityRef = useRef<HTMLCanvasElement | null>(null);
  const cityPreviewMetropolisRef = useRef<HTMLCanvasElement | null>(null);
  const roadGraphCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [manualTagSettlementId, setManualTagSettlementId] = useState<string>(
    CANONICAL_SETTLEMENTS[0]?.id || 'settlement_porto_seguro'
  );
  const [manualTagQuadrant, setManualTagQuadrant] = useState<'NW' | 'NE' | 'SW' | 'SE'>('NW');
  const [manualTagValue, setManualTagValue] = useState<DistrictTag>('Noble');
  const [forceFromNodeId, setForceFromNodeId] = useState<string>(
    CANONICAL_SETTLEMENTS[0]?.id || 'settlement_porto_seguro'
  );
  const [forceToNodeId, setForceToNodeId] = useState<string>(
    CANONICAL_SETTLEMENTS[1]?.id || 'settlement_grimhold'
  );
  const [forceEdgeTier, setForceEdgeTier] = useState<RoadTier>('primary');

  const drawCityPreviewCanvas = (
    canvas: HTMLCanvasElement | null,
    layer0: Uint8Array,
    elevationMap: Uint8Array
  ) => {
    if (!canvas) return;
    const size = 100;
    if (canvas.width !== size) canvas.width = size;
    if (canvas.height !== size) canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(size, size);
    const total = size * size;
    for (let i = 0; i < total; i++) {
      const c = getTileMapColor(layer0[i] as TileType);
      const elevBoost = (elevationMap[i] || 0) * 16;
      const off = i * 4;
      img.data[off] = Math.min(255, c.r + elevBoost);
      img.data[off + 1] = Math.min(255, c.g + elevBoost);
      img.data[off + 2] = Math.min(255, c.b + elevBoost);
      img.data[off + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  };

  const renderCityAndRoadPreviews = (
    cfg: CityGeneratorConfig = cityConfigDraft,
    roadOv: RoadGraphOverrides = roadOverridesDraft,
    factionId: string = cityPreviewFactionId,
    seed: number = cityPreviewSeed
  ) => {
    const pVillage = generateCityPreview('village', factionId, cfg, seed);
    const pCity = generateCityPreview('city', factionId, cfg, seed + 17);
    const pMetropolis = generateCityPreview('metropolis', factionId, cfg, seed + 53);

    drawCityPreviewCanvas(cityPreviewVillageRef.current, pVillage.layer0, pVillage.elevationMap);
    drawCityPreviewCanvas(cityPreviewCityRef.current, pCity.layer0, pCity.elevationMap);
    drawCityPreviewCanvas(cityPreviewMetropolisRef.current, pMetropolis.layer0, pMetropolis.elevationMap);

    setCityPreviewsMeta({
      village: pVillage.result,
      city: pCity.result,
      metropolis: pMetropolis.result,
    });

    // Desenhar grafo global de estradas
    const rCanvas = roadGraphCanvasRef.current;
    if (rCanvas) {
      const settlementsSource = engineRef.current
        ? engineRef.current.world.settlementManager.settlements.values()
        : CANONICAL_SETTLEMENTS;
      const graph = buildRoadGraph(settlementsSource, roadOv);
      const ctx = rCanvas.getContext('2d');
      if (ctx) {
        const w = rCanvas.width;
        const h = rCanvas.height;
        ctx.fillStyle = '#090d16';
        ctx.fillRect(0, 0, w, h);

        let minX = -350;
        let maxX = 450;
        let minY = -350;
        let maxY = 450;
        for (const n of graph.nodes) {
          if (n.worldX < minX) minX = n.worldX - 60;
          if (n.worldX > maxX) maxX = n.worldX + 60;
          if (n.worldY < minY) minY = n.worldY - 60;
          if (n.worldY > maxY) maxY = n.worldY + 60;
        }
        const spanX = Math.max(100, maxX - minX);
        const spanY = Math.max(100, maxY - minY);
        const toX = (wx: number) => 16 + ((wx - minX) / spanX) * (w - 32);
        const toY = (wy: number) => 16 + ((wy - minY) / spanY) * (h - 32);

        for (const edge of graph.edges) {
          const pts = sampleRoadEdgeWaypoints(edge, graph.nodesById, 10);
          if (pts.length < 2) continue;
          ctx.strokeStyle =
            edge.tier === 'primary'
              ? '#f59e0b'
              : edge.tier === 'secondary'
              ? '#cbd5e1'
              : '#92400e';
          ctx.lineWidth = edge.tier === 'primary' ? 2.4 : edge.tier === 'secondary' ? 1.5 : 1.1;
          ctx.setLineDash(edge.tier === 'trail' ? [3, 3] : []);
          ctx.beginPath();
          pts.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(toX(pt.x), toY(pt.y));
            else ctx.lineTo(toX(pt.x), toY(pt.y));
          });
          ctx.stroke();
        }
        ctx.setLineDash([]);

        for (const n of graph.nodes) {
          const sx = toX(n.worldX);
          const sy = toY(n.worldY);
          ctx.fillStyle = n.tierRank === 3 ? '#38bdf8' : n.tierRank === 2 ? '#34d399' : '#f472b6';
          ctx.beginPath();
          ctx.arc(sx, sy, n.tierRank === 3 ? 4.5 : 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '8px monospace';
          ctx.fillText(n.name.split(' ')[0], sx + 5, sy + 3);
        }
      }
    }
  };

  useEffect(() => {
    if (activeModal === 'editor' && activeEditorTab === 'cities') {
      const id = window.setTimeout(
        () => renderCityAndRoadPreviews(cityConfigDraft, roadOverridesDraft, cityPreviewFactionId, cityPreviewSeed),
        30
      );
      return () => clearTimeout(id);
    }
  }, [activeModal, activeEditorTab, cityConfigDraft, roadOverridesDraft, cityPreviewFactionId, cityPreviewSeed]);

  // Importação e Toasts
  const [modPackageJsonText, setModPackageJsonText] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToastMessage(msg);
    toastTimeoutRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  const handleSpriteFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      const dataUrl = loadEvent.target?.result as string;
      if (!dataUrl) return;

      const img = new Image();
      img.onload = () => {
        const isHorizontalStrip = img.height > 0 && img.width > img.height && img.width % img.height === 0;
        const frameW = Math.max(8, isHorizontalStrip ? img.height : img.width);
        const frameH = Math.max(8, img.height);
        const detectedFrames = isHorizontalStrip ? Math.max(1, Math.floor(img.width / frameW)) : 1;
        const newId = `custom_sprite_${Date.now()}`;
        const newName = file.name.replace(/\.[^/.]+$/, '');

        const newSprite: CustomSprite = {
          id: newId,
          name: newName,
          category: spriteTargetCategory,
          type: detectedFrames > 1 ? 'sheet' : 'single',
          frameWidth: frameW,
          frameHeight: frameH,
          frameCount: detectedFrames,
          columns: detectedFrames,
          rows: 1,
          fps: 8,
          loop: true,
          dataUrl,
        };

        setSpriteForm(newSprite);
        SpriteManager.getInstance().registerSprite(newSprite);
        setSelectedSpriteId(newId);
        setSpriteListVersion((v) => v + 1);
        showToast(
          `PNG "${file.name}" carregado (${img.width}x${img.height}px • ${detectedFrames} frame${detectedFrames > 1 ? 's' : ''})! Selecione o alvo e clique em Vincular.`
        );
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSpriteForm = () => {
    if (!spriteForm.id || !spriteForm.name) {
      showToast('Preencha o ID e o Nome do Sprite.');
      return;
    }
    const existing = SpriteManager.getInstance().getSprite(spriteForm.id);
    const dataUrl = spriteForm.dataUrl || existing?.dataUrl;
    if (!dataUrl) {
      showToast('Faça o upload de uma imagem PNG antes de salvar.');
      return;
    }

    const spriteToSave: CustomSprite = {
      id: spriteForm.id,
      name: spriteForm.name,
      category: spriteForm.category || existing?.category || spriteTargetCategory,
      type: spriteForm.type || 'sheet',
      frameWidth: Math.max(8, spriteForm.frameWidth || 32),
      frameHeight: Math.max(8, spriteForm.frameHeight || 32),
      frameCount: Math.max(1, spriteForm.frameCount || 1),
      columns: Math.max(1, spriteForm.columns || spriteForm.frameCount || 1),
      rows: Math.max(1, spriteForm.rows || 1),
      fps: Math.max(1, spriteForm.fps || 8),
      loop: spriteForm.loop ?? true,
      dataUrl,
    };

    SpriteManager.getInstance().registerSprite(spriteToSave);
    setSelectedSpriteId(spriteToSave.id);
    setSpriteListVersion((v) => v + 1);
    showToast(`Sprite "${spriteToSave.name}" salvo com sucesso!`);
  };

  const handleDeleteCustomSprite = (id: string) => {
    const ok = SpriteManager.getInstance().deleteSprite(id);
    if (ok) {
      setSelectedSpriteId('preset_aseprite_knight');
      setSpriteListVersion((v) => v + 1);
      showToast('Sprite removido com sucesso.');
    } else {
      showToast('Presets oficiais não podem ser excluídos.');
    }
  };

  const handleModel3dFilePick = (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'obj' | 'mtl' | 'png'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result;
      if (typeof result !== 'string') return;
      if (kind === 'obj') {
        setModel3dObjText(result);
        setModel3dName(file.name.replace(/\.[^/.]+$/, ''));
        showToast(`.OBJ "${file.name}" carregado (${Math.round(result.length / 1024)} KB).`);
      } else if (kind === 'mtl') {
        setModel3dMtlText(result);
        showToast(`.MTL "${file.name}" anexado.`);
      } else {
        setModel3dPngDataUrl(result);
        showToast(`Textura PNG "${file.name}" anexada.`);
      }
    };
    if (kind === 'png') {
      reader.readAsDataURL(file);
    } else {
      reader.readAsText(file);
    }
  };

  const handleLoadSampleCrocotileObj = () => {
    const sampleObj = [
      '# Obelisco Crocotile3D Exemplo',
      'v -0.35 0.0 -0.35',
      'v  0.35 0.0 -0.35',
      'v  0.35 0.0  0.35',
      'v -0.35 0.0  0.35',
      'v -0.18 1.25 -0.18',
      'v  0.18 1.25 -0.18',
      'v  0.18 1.25  0.18',
      'v -0.18 1.25  0.18',
      'v  0.0  1.65  0.0',
      'vt 0.0 0.0',
      'vt 1.0 0.0',
      'vt 1.0 1.0',
      'vt 0.0 1.0',
      'f 1/1 2/2 6/3 5/4',
      'f 2/1 3/2 7/3 6/4',
      'f 3/1 4/2 8/3 7/4',
      'f 4/1 1/2 5/3 8/4',
      'f 5/1 6/2 9/3',
      'f 6/1 7/2 9/3',
      'f 7/1 8/2 9/3',
      'f 8/1 5/2 9/3',
    ].join('\n');
    setModel3dObjText(sampleObj);
    setModel3dMtlText('');
    setModel3dName('Obelisco Runico (Sample .OBJ)');
    showToast('Modelo .OBJ exemplo carregado! Clique em Aplicar ao Slot 3D.');
  };

  const handleSaveCustomModel3D = () => {
    if (!model3dObjText.trim()) {
      showToast('Selecione um arquivo .obj (ou carregue o modelo exemplo) antes de salvar.');
      return;
    }
    const model: CustomModel3D = {
      id: `model3d_${model3dTargetSlot}_${Date.now()}`,
      name: model3dName.trim() || `Custom ${model3dTargetSlot}`,
      targetSlot: model3dTargetSlot,
      objText: model3dObjText,
      mtlText: model3dMtlText.trim() || undefined,
      pngDataUrl: model3dPngDataUrl || undefined,
      scaleMultiplier: model3dScale,
      yOffset: model3dYOffset,
      rotYDeg: model3dRotY,
      createdAt: Date.now(),
    };
    Model3DManager.getInstance().registerModel(model);
    setModel3dVersion((v) => v + 1);
    showToast(`Modelo 3D "${model.name}" aplicado em "${model3dTargetSlot}"!`);
  };

  const handleDeleteCustomModel3D = (id: string) => {
    if (Model3DManager.getInstance().deleteModel(id)) {
      setModel3dVersion((v) => v + 1);
      showToast('Modelo 3D customizado removido (padrão procedural restaurado).');
    }
  };

  const handleUpload2DOverrideFor25D = (
    e: React.ChangeEvent<HTMLInputElement>,
    slotId: string,
    slotLabel: string
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result;
      if (typeof dataUrl !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const cols = Math.max(1, sprite2dUploadCols || 1);
        const rows = Math.max(1, sprite2dUploadRows || 1);
        const fw = Math.max(1, Math.floor(img.naturalWidth / cols));
        const fh = Math.max(1, Math.floor(img.naturalHeight / rows));
        const spriteId = `custom25d_${slotId}_${Date.now()}`;
        const category = slotId.startsWith('mob_')
          ? 'mob'
          : slotId.startsWith('flora_') || slotId === 'water_surface'
          ? 'tile'
          : slotId.startsWith('loot_') || slotId.startsWith('proj_')
          ? 'item'
          : 'character';

        SpriteManager.getInstance().registerSprite({
          id: spriteId,
          name: `${file.name.replace(/\.[^/.]+$/, '')} (${slotId})`,
          category,
          type: cols * rows > 1 ? 'sheet' : 'single',
          frameWidth: fw,
          frameHeight: fh,
          frameCount: cols * rows,
          columns: cols,
          rows,
          fps: Math.max(1, sprite2dUploadFps || 8),
          loop: true,
          dataUrl,
        });
        Model3DManager.getInstance().setSprite2DOverride(slotId, spriteId);
        setSpriteListVersion((v) => v + 1);
        setModel3dVersion((v) => v + 1);
        showToast(`Sprite 2D "${file.name}" aplicado em ${slotLabel}!`);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleSelect2DOverrideFor25D = (slotId: string, spriteId: string) => {
    Model3DManager.getInstance().setSprite2DOverride(slotId, spriteId || null);
    setModel3dVersion((v) => v + 1);
    showToast(spriteId ? `Sprite 2D vinculado ao slot "${slotId}".` : `Slot "${slotId}" restaurado ao padrão.`);
  };

  useEffect(() => {
    const initialCanvas = renderMode === '2.5d' ? canvas25dRef.current : canvas2dRef.current;
    if (!initialCanvas) return;

    const engine = new GameEngine(initialCanvas, renderMode);
    engineRef.current = engine;

    const triggerCloudSync = async () => {
      if (!authSession || !activeSlotId) return;
      if (engine.player.dungeonFloor > 0) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setCloudSyncStatus('offline');
        return;
      }
      setCloudSyncStatus('syncing');
      const res = await syncFullSessionToCloud(authSession, activeSlotId);
      setCloudSyncStatus(res.offlineSkipped ? 'offline' : res.synced ? 'synced' : 'idle');
    };

    engine.onAutoSaved = () => {
      showToast('Jogo salvo automaticamente.');
    };

    engine.onAchievementUnlocked = (ach) => {
      setAchievementBanner(ach);
      if (achievementBannerTimerRef.current) {
        window.clearTimeout(achievementBannerTimerRef.current);
      }
      achievementBannerTimerRef.current = window.setTimeout(() => {
        setAchievementBanner(null);
      }, 4500);
      if (authSession) {
        const achSnap = engine.achievementManager.serialize();
        syncAchievementsToCloud(
          authSession,
          achSnap.unlockedIds,
          achSnap.unlockedAt
        ).catch(() => {});
      }
      triggerCloudSync().catch(() => {});
    };

    const cloudSyncInterval = window.setInterval(() => {
      triggerCloudSync().catch(() => {});
    }, 300000);

    const handlePageHide = () => {
      if ((engine.player.dungeonFloor ?? 0) === 0) {
        engine.saveGame('system');
      }
      triggerCloudSync().catch(() => {});
    };
    window.addEventListener('pagehide', handlePageHide);

    const unsubState = engine.subscribeState((state) => {
      setGameState(state);
    });

    const unsubLogs = engine.subscribeLogs((newLogs) => {
      setLogs(newLogs);
    });

    const handleResize = () => {
      if (engineRef.current) {
        const width = Math.floor(window.innerWidth);
        const height = Math.floor(window.innerHeight);
        if (width <= 0 || height <= 0) return;
        engineRef.current.renderer.resize(width, height);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    engine.start();
    if (purgedLegacyNotice) {
      showToast(t('hud.legacyPurgedToast'));
      setPurgedLegacyNotice(false);
    }

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        if (engineRef.current?.pendingLevelUpDraft) {
          return;
        }
        if (leaderboardTabRef.current !== 'none') {
          setLeaderboardTab('none');
          engineRef.current?.setPaused(false);
          return;
        }
        if (pauseViewRef.current === 'settings') {
          setPauseModalView('pause');
          return;
        }
        if (pauseViewRef.current === 'pause') {
          setPauseModalView('none');
          engineRef.current?.setPaused(false);
          return;
        }

        const hadOverlayOpen =
          activeModalRef.current !== 'none' ||
          isBuildModeActiveRef.current ||
          !!engineRef.current?.activeChestCoords ||
          !!engineRef.current?.activeMerchantId ||
          !!engineRef.current?.activePropertyId ||
          !!engineRef.current?.tutorialManager.isModalOpen ||
          !!engineRef.current?.isGrappleMode;

        if (hadOverlayOpen) {
          setIsBuildModeActive(false);
          setShowMenuDrawer(false);
          if (engineRef.current) {
            engineRef.current.buildingPreview = null;
            engineRef.current.isGrappleMode = false;
            if (engineRef.current.activeChestCoords) {
              engineRef.current.closeChest();
            }
          }
          setActiveModal('none');
          engineRef.current?.closeShop();
          engineRef.current?.closePropertyModal();
          engineRef.current?.closeTutorialModal();
          return;
        }

        if (!showRenderModeModalRef.current) {
          setShowMenuDrawer(false);
          setWorldHoverTooltip(null);
          engineRef.current?.setPaused(true);
          setPauseModalView('pause');
        }
        return;
      }

      if (pauseViewRef.current !== 'none' || leaderboardTabRef.current !== 'none') {
        return;
      }

      if (e.key === 'F1') {
        e.preventDefault();
        setActiveModal((prev) => (prev === 'editor' ? 'none' : 'editor'));
      } else if (e.key === 'i' || e.key === 'I') {
        setActiveModal((prev) => (prev === 'inventory' ? 'none' : 'inventory'));
      } else if (e.key === 'c' || e.key === 'C') {
        setActiveModal((prev) => (prev === 'character' ? 'none' : 'character'));
      } else if (e.key === 'k' || e.key === 'K') {
        setActiveModal((prev) => (prev === 'crafting' ? 'none' : 'crafting'));
      } else if (e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        setCodexInitialTab('items');
        setCodexTargetItemId(null);
        setActiveModal((prev) => (prev === 'codex' ? 'none' : 'codex'));
      } else if (e.key === 'b' || e.key === 'B') {
        setActiveModal((prev) => (prev === 'building' ? 'none' : 'building'));
      } else if (e.key === 'm' || e.key === 'M') {
        engineRef.current?.markTutorialStep('step_move');
        setActiveModal((prev) => (prev === 'map' ? 'none' : 'map'));
      } else if (e.key === '?' || e.key === 'F2') {
        e.preventDefault();
        if (engineRef.current) {
          if (engineRef.current.tutorialManager.isModalOpen) {
            engineRef.current.closeTutorialModal();
          } else {
            engineRef.current.openTutorialModal();
          }
        }
      } else if (e.key === 'q' || e.key === 'Q' || e.key === 'y' || e.key === 'Y' || e.key === 't' || e.key === 'T') {
        if (activeModalRef.current === 'quests' || activeModalRef.current === 'factions' || activeModalRef.current === 'caravan') {
          setActiveModal('none');
        } else {
          showToast('🪵 Interaja com o Mural de Madeira ou Emissários de Facção na vila [E]!');
        }
      } else if (e.key === 'l' || e.key === 'L') {
        setActiveModal((prev) => {
          if (prev === 'shop') {
            engineRef.current?.closeShop();
            return 'none';
          }
          return 'shop';
        });
      } else if (e.key === 'h' || e.key === 'H') {
        setActiveModal((prev) => {
          if (prev === 'housing') {
            engineRef.current?.closePropertyModal();
            return 'none';
          }
          return 'housing';
        });
      } else if (e.key === 'n' || e.key === 'N') {
        setActiveModal((prev) => (prev === 'skilltree' ? 'none' : 'skilltree'));
      } else if (e.key === 'x' || e.key === 'X') {
        const ok = engineRef.current?.dismantleStructure();
        if (ok) showToast('Estrutura desconstruída com sucesso!');
      } else if (e.key === 'u' || e.key === 'U') {
        setShowExtendedVitals((prev) => {
          const next = !prev;
          setShowWorldDrawer(next);
          setShowSkillsDrawer(next);
          if (!next) setShowMenuDrawer(false);
          return next;
        });
      } else if (engineRef.current?.activeRenderMode === '2.5d') {
        if ((engineRef.current.player.dungeonFloor ?? 0) > 0) return;
        if (e.key === '[') {
          rotate25dCamera(-1);
        } else if (e.key === ']') {
          rotate25dCamera(1);
        } else if (e.key === '-' || e.key === '_') {
          adjust25dZoom(-0.12);
        } else if (e.key === '=' || e.key === '+') {
          adjust25dZoom(0.12);
        }
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);

    return () => {
      window.clearInterval(cloudSyncInterval);
      window.removeEventListener('pagehide', handlePageHide);
      if (achievementBannerTimerRef.current) {
        window.clearTimeout(achievementBannerTimerRef.current);
      }
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleGlobalKeyDown);
      unsubState();
      unsubLogs();
      engine.destroy();
      if (engineRef.current === engine) {
        engineRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const targetCanvas = renderMode === '2.5d' ? canvas25dRef.current : canvas2dRef.current;
    if (!targetCanvas) return;
    if (engine.requestedRenderMode === renderMode && engine.getCanvasElement() === targetCanvas) {
      return;
    }
    engine.switchRenderMode(renderMode, targetCanvas);
  }, [renderMode]);


  // Renderiza Minimapa Compacto 2D no canto superior direito (com suporte a 7 Z-levels)
  useEffect(() => {
    const canvas = minimapCanvasRef.current;
    const engine = engineRef.current;
    if (!canvas || !engine) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    const size = 140;
    ctx.clearRect(0, 0, size, size);

    // Fundo escuro do radar
    ctx.fillStyle = '#070a12';
    ctx.fillRect(0, 0, size, size);

    const radius = 13; // 27x27 tiles ao redor do jogador
    const tileSize = size / (radius * 2 + 1);
    const px = gameState.playerX;
    const py = gameState.playerY;
    const pz = gameState.playerZ;

    const inWell = gameState.dungeonFloor > 0 && !!engine.world.activeWellId;
    const wellLayout = inWell && engine.world.activeWellId
      ? engine.world.wellDungeon.getFloorLayout(engine.world.activeWellId, gameState.dungeonFloor)
      : null;

    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const wx = px + dx;
        const wy = py + dy;
        const screenX = Math.floor((dx + radius) * tileSize);
        const screenY = Math.floor((dy + radius) * tileSize);
        const nextX = Math.floor((dx + radius + 1) * tileSize);
        const nextY = Math.floor((dy + radius + 1) * tileSize);

        if (!inWell && !engine.mapManager.isTileExplored(wx, wy)) {
          ctx.fillStyle = '#050811';
          ctx.fillRect(screenX, screenY, Math.max(1, nextX - screenX), Math.max(1, nextY - screenY));
          continue;
        }

        const tile = engine.world.getTile(wx, wy, pz);
        if (inWell && tile === TileType.DUNGEON_VOID) {
          ctx.fillStyle = wellLayout?.biome.abyssFogHex || '#080614';
        } else {
          const struct = !inWell && pz === 0 ? engine.buildingManager.getStructureAt(wx, wy) : undefined;
          ctx.fillStyle = getTileMapColorHex(tile, struct?.structureType);
        }
        ctx.fillRect(screenX, screenY, Math.max(1, nextX - screenX), Math.max(1, nextY - screenY));
      }
    }

    // Área segura suave em Z=0 (apenas Overworld)
    if (!inWell && pz === 0) {
      const distToCenter = Math.hypot(px - 50, py - 50);
      if (distToCenter <= 28) {
        const townRadarX = (50 - px + radius + 0.5) * tileSize;
        const townRadarY = (50 - py + radius + 0.5) * tileSize;
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(townRadarX, townRadarY, 16 * tileSize, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Chefes Regionais e World Boss no Minimapa (apenas Overworld na Etapa A)
    if (!inWell) {
      for (const [, mob] of engine.mobManager.mobs.entries()) {
        if (!mob.def.isBoss || mob.z !== pz) continue;
        const dBoss = Math.hypot(mob.tileX - px, mob.tileY - py);
        if (dBoss <= radius) {
          const bx = (mob.tileX - px + radius + 0.5) * tileSize;
          const by = (mob.tileY - py + radius + 0.5) * tileSize;
          ctx.fillStyle = mob.def.isWorldBoss ? '#dc2626' : '#facc15';
          ctx.beginPath();
          ctx.arc(bx, by, mob.def.isWorldBoss ? 4 : 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }

    // Jogador no centro do radar
    const center = size / 2;
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(center, center, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(center, center);
    if (gameState.facing === 'up') ctx.lineTo(center, center - 6.5);
    else if (gameState.facing === 'down') ctx.lineTo(center, center + 6.5);
    else if (gameState.facing === 'left') ctx.lineTo(center - 6.5, center);
    else if (gameState.facing === 'right') ctx.lineTo(center + 6.5, center);
    ctx.stroke();

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, size, size);
  }, [showWorldDrawer, gameState.playerX, gameState.playerY, gameState.playerZ, gameState.facing, gameState.worldTimeSec, gameState.currentBiome?.id]);

  // Renderizador Cartográfico Tile-as-Point (1 pixel = 1 tile em 1x) com Cache Offscreen + Streaming Progressivo (Patch 1.4 - Etapa B)
  useEffect(() => {
    if (activeModal !== 'map') return;
    const canvas = worldMapCanvasRef.current;
    const engine = engineRef.current;
    if (!canvas || !engine) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    let rafId = 0;

    const width = canvas.width;
    const height = canvas.height;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, width, height);

    // Fundo limpo de névoa de guerra
    ctx.fillStyle = '#060912';
    ctx.fillRect(0, 0, width, height);

    const camTileX = gameState.playerX - mapPan.x;
    const camTileY = gameState.playerY - mapPan.y;
    const halfViewTilesW = width / (2 * mapZoom);
    const halfViewTilesH = height / (2 * mapZoom);

    const minCx = Math.floor((camTileX - halfViewTilesW) / 100);
    const maxCx = Math.floor((camTileX + halfViewTilesW) / 100);
    const minCy = Math.floor((camTileY - halfViewTilesH) / 100);
    const maxCy = Math.floor((camTileY + halfViewTilesH) / 100);

    const visualVer = engine.world.visualVersion + engine.buildingManager.visualVersion;
    const pendingChunks: Array<{ cx: number; cy: number; dist: number }> = [];

    // 1. Renderiza cada chunk explorado pixel-por-pixel (100x100) sem ruído
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cy = minCy; cy <= maxCy; cy++) {
        const sx = Math.floor(width / 2 + (cx * 100 - camTileX) * mapZoom);
        const sy = Math.floor(height / 2 + (cy * 100 - camTileY) * mapZoom);
        const ex = Math.floor(width / 2 + ((cx + 1) * 100 - camTileX) * mapZoom);
        const ey = Math.floor(height / 2 + ((cy + 1) * 100 - camTileY) * mapZoom);
        const sw = Math.max(1, ex - sx);
        const sh = Math.max(1, ey - sy);

        const isExplored = engine.mapManager.isChunkExplored(cx, cy);
        if (!isExplored) {
          ctx.fillStyle = '#060912';
          ctx.fillRect(sx, sy, sw, sh);
          continue;
        }

        if (engine.world.hasChunk(cx, cy)) {
          const chunk = engine.world.getChunk(cx, cy);
          const bmp = mapChunkCacheRef.current.getOrRender(chunk, mapViewZ, visualVer, engine.buildingManager);
          if (bmp && bmp.width > 0 && bmp.height > 0) {
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(bmp, sx, sy, sw, sh);
          }
        } else {
          // Placeholder suave enquanto rasteriza o chunk WFC sem travar o frame
          const summary = resolveChunkBiome(cx, cy, engine.world.seeds);
          ctx.fillStyle = `${summary.info.primaryColor}38`;
          ctx.fillRect(sx, sy, sw, sh);
          pendingChunks.push({
            cx,
            cy,
            dist: Math.hypot(cx * 100 + 50 - camTileX, cy * 100 + 50 - camTileY),
          });
        }

        if (mapShowGrid) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
          ctx.lineWidth = 1;
          ctx.strokeRect(sx + 0.5, sy + 0.5, sw, sh);
        }
      }
    }

    const toScreenX = (wx: number) => width / 2 + (wx - camTileX) * mapZoom;
    const toScreenY = (wy: number) => height / 2 + (wy - camTileY) * mapZoom;

    const drawLabel = (text: string, x: number, y: number, color: string, font = '600 10px ui-monospace, monospace') => {
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.92)';
      ctx.strokeText(text, x, y);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    };

    // 2. Overlays cartográficos limpos (Estradas, Assentamentos, Caravana, Evento, Bosses, Marcadores)
    if (mapShowOverlays) {
      // Rede Global de Estradas Inter-Cidades (Patch 1.6 - Etapa A)
      if (mapViewZ === 0) {
        const roadGraph = engine.world.getRoadGraph();
        ctx.save();
        for (const edge of roadGraph.edges) {
          const pts = sampleRoadEdgeWaypoints(edge, roadGraph.nodesById, 12);
          if (pts.length < 2) continue;
          ctx.strokeStyle =
            edge.tier === 'primary'
              ? 'rgba(245, 158, 11, 0.72)'
              : edge.tier === 'secondary'
              ? 'rgba(203, 213, 225, 0.58)'
              : 'rgba(180, 83, 9, 0.50)';
          ctx.lineWidth = edge.tier === 'primary' ? 2.0 : edge.tier === 'secondary' ? 1.4 : 1.0;
          ctx.setLineDash(edge.tier === 'trail' ? [4, 4] : []);
          ctx.beginPath();
          pts.forEach((pt, idx) => {
            const sx = toScreenX(pt.x);
            const sy = toScreenY(pt.y);
            if (idx === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          });
          ctx.stroke();
        }
        ctx.restore();
      }

      // Trajeto de Caravana Ativa
      if (gameState.caravan && mapViewZ === 0) {
        const c = gameState.caravan.contract;
        const startX = toScreenX(50);
        const startY = toScreenY(50);
        const endX = toScreenX(c.destX);
        const endY = toScreenY(c.destY);

        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.restore();
      }

      // Assentamentos
      for (const st of gameState.settlements || []) {
        const isExplored = engine.mapManager.isChunkExplored(st.chunkX, st.chunkY);
        if (!isExplored && !st.discovered) continue;

        const wx = st.chunkX * 100 + 50;
        const wy = st.chunkY * 100 + 50;
        const screenX = toScreenX(wx);
        const screenY = toScreenY(wy);

        if (screenX < -60 || screenX > width + 60 || screenY < -60 || screenY > height + 60) continue;
        const sameLayer = st.zLevel === mapViewZ;
        const tInfo = SETTLEMENT_TYPE_INFO[st.type] || SETTLEMENT_TYPE_INFO.village;

        ctx.save();
        ctx.globalAlpha = sameLayer ? 1 : 0.45;
        ctx.fillStyle = tInfo.color;
        ctx.beginPath();
        ctx.moveTo(screenX, screenY - 6);
        ctx.lineTo(screenX + 6, screenY);
        ctx.lineTo(screenX, screenY + 6);
        ctx.lineTo(screenX - 6, screenY);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        const shortLabel = sameLayer ? st.name.split(' ').slice(0, 2).join(' ') : `${st.name.split(' ')[0]} (Z${st.zLevel})`;
        drawLabel(shortLabel, screenX, screenY - 10, '#f8fafc');
        ctx.restore();
      }

      // Cripta dos Antigos (50, 15) em Z=0..-3
      if (mapViewZ <= 0 && mapViewZ >= -3) {
        const cryptX = toScreenX(50.5);
        const cryptY = toScreenY(15.5);
        if (cryptX >= -20 && cryptX <= width + 20 && cryptY >= -20 && cryptY <= height + 20) {
          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.arc(cryptX, cryptY, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fecaca';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          if (mapZoom >= 0.85) {
            drawLabel('Cripta', cryptX, cryptY - 8, '#fca5a5');
          }
        }
      }

      // Evento Mundial Ativo (Overworld)
      if (
        gameState.activeWorldEvent &&
        gameState.activeWorldEvent.z === mapViewZ &&
        (gameState.activeWorldEvent.dungeonFloor ?? 0) === 0
      ) {
        const ev = gameState.activeWorldEvent;
        const ex = toScreenX(ev.tileX + 0.5);
        const ey = toScreenY(ev.tileY + 0.5);
        const isRift = ev.type === 'rift_event';
        const isChest = isRift && ev.rift?.phase === 'chest_ready';
        ctx.strokeStyle = isChest ? '#fbbf24' : isRift ? '#e879f9' : '#f59e0b';
        ctx.lineWidth = isRift ? 2.0 : 1.5;
        ctx.beginPath();
        ctx.arc(ex, ey, isRift ? 9 : 8, 0, Math.PI * 2);
        ctx.stroke();
        if (isRift) {
          ctx.fillStyle = isChest ? 'rgba(251, 191, 36, 0.35)' : 'rgba(217, 70, 239, 0.35)';
          ctx.beginPath();
          ctx.arc(ex, ey, 5, 0, Math.PI * 2);
          ctx.fill();
        }
        drawLabel(
          isChest ? '🎁 Baú Fenda' : isRift ? '🌀 Fenda' : ev.title.split(' ')[0],
          ex,
          ey - 11,
          isChest ? '#fde047' : isRift ? '#f0abfc' : '#fde047'
        );
      }

      // Chefes vivos descobertos na camada
      for (const [, mob] of engine.mobManager.mobs.entries()) {
        if (!mob.def.isBoss || mob.z !== mapViewZ) continue;
        if (!engine.mapManager.isTileExplored(mob.tileX, mob.tileY)) continue;
        const bx = toScreenX(mob.tileX + 0.5);
        const by = toScreenY(mob.tileY + 0.5);
        if (bx < -20 || bx > width + 20 || by < -20 || by > height + 20) continue;

        ctx.fillStyle = mob.def.isWorldBoss ? '#ef4444' : '#f59e0b';
        ctx.beginPath();
        ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        if (mapZoom >= 0.9) {
          drawLabel(mob.def.name, bx, by - 8, '#fde68a');
        }
      }

      // Marcadores Customizados do Jogador
      for (const m of gameState.mapMarkers || []) {
        const mx = toScreenX(m.x + 0.5);
        const my = toScreenY(m.y + 0.5);
        if (mx < -30 || mx > width + 30 || my < -30 || my > height + 30) continue;

        const sameZ = (m.z ?? 0) === mapViewZ;
        ctx.save();
        ctx.globalAlpha = sameZ ? 1 : 0.45;
        ctx.fillStyle = m.color || '#f59e0b';
        ctx.beginPath();
        ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.25;
        ctx.stroke();
        drawLabel(sameZ ? m.label : `${m.label} [Z${m.z}]`, mx, my - 8, '#fcd34d');
        ctx.restore();
      }
    }

    // 3. Marcador do Jogador em Coordenadas Exatas de Tile
    const playerScreenX = toScreenX(gameState.playerX + 0.5);
    const playerScreenY = toScreenY(gameState.playerY + 0.5);
    const playerOnViewedZ = mapViewZ === gameState.playerZ;

    ctx.save();
    ctx.globalAlpha = playerOnViewedZ ? 1 : 0.55;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.beginPath();
    ctx.arc(playerScreenX, playerScreenY, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(playerScreenX, playerScreenY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(playerScreenX, playerScreenY);
    if (gameState.facing === 'up') ctx.lineTo(playerScreenX, playerScreenY - 9);
    else if (gameState.facing === 'down') ctx.lineTo(playerScreenX, playerScreenY + 9);
    else if (gameState.facing === 'left') ctx.lineTo(playerScreenX - 9, playerScreenY);
    else if (gameState.facing === 'right') ctx.lineTo(playerScreenX + 9, playerScreenY);
    ctx.stroke();

    if (!playerOnViewedZ) {
      drawLabel(`Você (Z${gameState.playerZ})`, playerScreenX, playerScreenY + 18, '#7dd3fc');
    }
    ctx.restore();

    // 4. Streaming progressivo de chunks explorados faltantes (zero travamento ao abrir M)
    if (pendingChunks.length > 0) {
      pendingChunks.sort((a, b) => a.dist - b.dist);
      rafId = requestAnimationFrame(() => {
        if (cancelled) return;
        const start = performance.now();
        for (let i = 0; i < pendingChunks.length; i++) {
          const item = pendingChunks[i];
          engine.world.getChunk(item.cx, item.cy);
          if (i >= 0 && performance.now() - start > 10) {
            break;
          }
        }
        if (!cancelled) {
          setMapStreamTick((t) => t + 1);
        }
      });
    }

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [
    activeModal,
    mapPan,
    mapZoom,
    mapViewZ,
    mapShowGrid,
    mapShowOverlays,
    mapStreamTick,
    gameState.playerX,
    gameState.playerY,
    gameState.playerZ,
    gameState.facing,
    gameState.settlements,
    gameState.caravan,
    gameState.mapMarkers,
    gameState.activeWorldEvent,
    gameState.exploredChunksCount,
  ]);

  // Patch 5.5 Tarefa 16: Cronômetro da expedição em O Poço
  useEffect(() => {
    if ((gameState.dungeonFloor ?? 0) <= 0) {
      setDungeonTimerSec(0);
      return;
    }
    if (gameState.isPaused) return;
    const intervalId = window.setInterval(() => {
      setDungeonTimerSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [gameState.dungeonFloor > 0, gameState.isPaused]);

  // Patch 5.5 Tarefa 16: Descoberta automática de criaturas ao avistá-las ou combatê-las
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const set = discoveredMobSetRef.current;
    let changed = false;

    const registerMobId = (mobId?: string | null) => {
      if (!mobId || set.has(mobId)) return;
      set.add(mobId);
      changed = true;
    };

    const playerFloor = gameState.dungeonFloor ?? 0;
    const playerZ = gameState.playerZ ?? 0;
    const px = gameState.playerX;
    const py = gameState.playerY;

    for (const mob of engine.mobManager.mobs.values()) {
      if ((mob.dungeonFloor ?? 0) !== playerFloor) continue;
      if (playerFloor === 0 && (mob.z ?? 0) !== playerZ) continue;
      if (
        mob.uid === gameState.targetMob?.uid ||
        mob.uid === gameState.activeBoss?.uid ||
        Math.hypot(mob.tileX - px, mob.tileY - py) <= 13
      ) {
        registerMobId(mob.def.id);
      }
    }

    if (gameState.targetMob?.name) {
      const reg = Object.keys(GameRegistry.mobs).length > 0 ? GameRegistry.mobs : MOBS;
      const byName = Object.values(reg).find((m) => m.name === gameState.targetMob?.name);
      if (byName) registerMobId(byName.id);
    }

    if (gameState.activeBoss?.name) {
      const reg = Object.keys(GameRegistry.mobs).length > 0 ? GameRegistry.mobs : MOBS;
      const byName = Object.values(reg).find((m) => m.name === gameState.activeBoss?.name);
      if (byName) registerMobId(byName.id);
    }

    if (changed) {
      const next = Array.from(set);
      setDiscoveredMobIds(next);
      try {
        localStorage.setItem(DISCOVERED_MOBS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [
    gameState.playerX,
    gameState.playerY,
    gameState.playerZ,
    gameState.dungeonFloor,
    gameState.targetMob?.uid,
    gameState.activeBoss?.uid,
  ]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const renderPeriodIcon = () => {
    switch (gameState.periodId) {
      case 'morning':
        return <Sunset className="w-4 h-4 text-amber-400" />;
      case 'afternoon':
        return <Sun className="w-4 h-4 text-yellow-300" />;
      case 'evening':
        return <Moon className="w-4 h-4 text-indigo-300" />;
      case 'dawn':
        return <CloudMoon className="w-4 h-4 text-blue-300" />;
      default:
        return <Sun className="w-4 h-4 text-yellow-300" />;
    }
  };

  // Salvar Mob Customizado
  const handleSaveMob = () => {
    if (!mobForm.id || !mobForm.name) {
      showToast('Preencha o ID e o Nome do Mob.');
      return;
    }
    const def: MobDefinition = {
      id: mobForm.id,
      name: mobForm.name,
      maxHp: mobForm.maxHp || 30,
      damage: mobForm.damage || [3, 7],
      defense: mobForm.defense || 1,
      attackIntervalSec: 2.0,
      walkSpeed: mobForm.walkSpeed || 2.0,
      xp: mobForm.xp || 20,
      isAggressive: !!mobForm.isAggressive,
      chaseRange: mobForm.chaseRange || 6,
      allowedBiomes: mobForm.allowedBiomes || ['floresta'],
      allowedPeriods: (mobForm.allowedPeriods as any) || ['evening', 'dawn'],
      drops: [{ itemId: 'slime_goo', chance: 0.8, minQty: 1, maxQty: 2 }],
      spriteColor: mobForm.spriteColor || '#a855f7',
      eyeColor: mobForm.eyeColor || '#facc15',
    };
    GameRegistry.saveMob(def);
    showToast(`Mob "${def.name}" salvo no banco de dados com sucesso!`);
  };

  // Spawnar Mob no mapa imediatamente
  const handleSpawnMob = (mobId: string) => {
    if (engineRef.current) {
      const ok = InGameEditor.spawnMobNearPlayer(engineRef.current, mobId);
      if (ok) {
        showToast(`Criatura spawnada perto de você!`);
        setActiveModal('none');
      } else {
        showToast('Não encontrou espaço livre para spawnar.');
      }
    }
  };

  // Salvar Item Customizado
  const handleSaveItem = () => {
    if (!itemForm.id || !itemForm.name) {
      showToast('Preencha o ID e Nome do item.');
      return;
    }
    const def: ItemDefinition = {
      id: itemForm.id,
      name: itemForm.name,
      type: itemForm.type || 'material',
      description: itemForm.description || '',
      weight: itemForm.weight || 1.0,
      damage: itemForm.damage,
      iconColor: itemForm.iconColor || '#38bdf8',
    };
    GameRegistry.saveItem(def);
    showToast(`Item "${def.name}" cadastrado com sucesso!`);
  };

  // Dar 1x do item para a mochila
  const handleGiveItem = (itemId: string) => {
    if (engineRef.current) {
      const added = engineRef.current.player.addItem(itemId, 1);
      if (added) showToast(`1x ${itemId} adicionado à sua mochila!`);
      else showToast('Mochila cheia.');
    }
  };

  // Salvar Receita Customizada
  const handleSaveRecipe = () => {
    if (!recipeForm.id || !recipeForm.name) {
      showToast('Preencha os campos da receita.');
      return;
    }
    const rec: CraftingRecipe = {
      id: recipeForm.id,
      name: recipeForm.name,
      profession: recipeForm.profession || 'cooking',
      requiredLevel: recipeForm.requiredLevel || 1,
      ingredients: [{ itemId: 'wheat', quantity: 2 }],
      resultItemId: recipeForm.resultItemId || 'bread',
      resultQuantity: recipeForm.resultQuantity || 2,
      baseSuccessRate: recipeForm.baseSuccessRate || 0.85,
      xpReward: recipeForm.xpReward || 25,
    };
    GameRegistry.saveRecipe(rec);
    showToast(`Receita "${rec.name}" salva!`);
  };

  // Pintar tile atual sob os pés do jogador
  const handlePaintPlayerTile = () => {
    if (engineRef.current) {
      InGameEditor.paintTile(
        engineRef.current,
        gameState.playerX,
        gameState.playerY,
        selectedPaintTile
      );
      showToast('Tile pintado sob seus pés!');
    }
  };

  // Salvar e conjurar Feitiço
  const handleSaveSpell = () => {
    if (!spellForm.id || !spellForm.name) return;
    const sp: CustomSpell = {
      id: spellForm.id,
      name: spellForm.name,
      description: spellForm.description || '',
      type: spellForm.type || 'damage',
      manaCost: spellForm.manaCost || 15,
      cooldownSec: spellForm.cooldownSec || 2.0,
      power: spellForm.power || 25,
      effectColor: spellForm.effectColor || '#7c3aed',
    };
    GameRegistry.saveSpell(sp);
    showToast(`Feitiço "${sp.name}" salvo no grimório!`);
  };

  const handleCastSpell = (sp: CustomSpell) => {
    if (engineRef.current) {
      const res = InGameEditor.castCustomSpell(engineRef.current, sp);
      showToast(res.message);
      if (res.success) setActiveModal('none');
    }
  };

  // Aplicar novas seeds de mundo
  const handleApplySeeds = () => {
    if (engineRef.current) {
      engineRef.current.world.updateSeeds(seedsForm);
      mapChunkCacheRef.current.clear();
      showToast('Novas seeds aplicadas e chunks recalculados!');
    }
  };

  // Recarregar dados a quente
  const handleReloadData = () => {
    if (engineRef.current) {
      InGameEditor.reloadAllData(engineRef.current);
      showToast('Dados do jogo recarregados a quente!');
    }
  };

  const getItemIcon = (itemId: string) => {
    const def = GameRegistry.items[itemId] || ITEMS[itemId];
    if (!def) return null;
    if (def.customSpriteId) {
      const customUrl = SpriteManager.getInstance().getPreviewDataUrl(def.customSpriteId);
      if (customUrl) {
        return (
          <img
            src={customUrl}
            alt={def.name}
            className="w-5 h-5 object-contain shrink-0 rounded-xs"
            style={{ imageRendering: 'pixelated' }}
          />
        );
      }
    }
    if (def.id === 'hearthstone_item') return <Home className="w-5 h-5 text-sky-400" />;
    if (def.id === 'crown_of_ancients') return <Crown className="w-5 h-5 text-yellow-400" />;
    if (def.id === 'dragon_heart') return <Flame className="w-5 h-5 text-red-500" />;
    if (def.iconShape === 'axe' || def.toolType === 'axe') return <Axe className="w-5 h-5" style={{ color: def.iconColor }} />;
    if (def.iconShape === 'pickaxe' || def.toolType === 'pickaxe') return <Pickaxe className="w-5 h-5" style={{ color: def.iconColor }} />;
    if (def.iconShape === 'sword' || def.iconShape === 'dagger' || def.type === 'weapon') return <Sword className="w-5 h-5" style={{ color: def.iconColor }} />;
    if (def.iconShape === 'shield' || def.type === 'shield' || def.type === 'armor' || def.type === 'helmet') return <Shield className="w-5 h-5" style={{ color: def.iconColor }} />;
    if (def.iconShape === 'potion') return <Droplets className="w-5 h-5" style={{ color: def.iconColor }} />;
    if (def.iconShape === 'bread' || def.iconShape === 'apple' || def.type === 'consumable') return <Apple className="w-5 h-5" style={{ color: def.iconColor }} />;
    if (def.iconShape === 'gem') return <Sparkles className="w-5 h-5" style={{ color: def.iconColor }} />;
    if (def.iconShape === 'scroll') return <Scroll className="w-5 h-5" style={{ color: def.iconColor }} />;
    return (
      <div
        className="w-4 h-4 rounded-xs border flex items-center justify-center shadow-xs"
        style={{ backgroundColor: def.iconColor, borderColor: def.accentColor || '#ffffff40' }}
      >
        {def.accentColor && <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: def.accentColor }} />}
      </div>
    );
  };

  const cycleProgress = ((gameState.worldTimeSec % WORLD_CONFIG.cycleDurationSec) / WORLD_CONFIG.cycleDurationSec) * 100;

  // Handlers de Mouse para Tooltip Mundial (Etapa D), Preview de Construção & Interação
  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = e.currentTarget;
    const engine = engineRef.current;
    if (!canvas || !engine) return;

    const mapped = engine.renderer.screenToTile?.(e.clientX, e.clientY, canvas);
    let tileX: number;
    let tileY: number;

    if (mapped) {
      tileX = mapped.tileX;
      tileY = mapped.tileY;
    } else {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const mouseX = (e.clientX - rect.left) * scaleX;
      const mouseY = (e.clientY - rect.top) * scaleY;
      const screenCenterX = Math.floor(canvas.width / 2);
      const screenCenterY = Math.floor(canvas.height / 2);
      const originScreenX = screenCenterX - engine.renderer.cameraX;
      const originScreenY = screenCenterY - engine.renderer.cameraY;
      tileX = Math.floor((mouseX - originScreenX) / engine.renderer.tileSize);
      tileY = Math.floor((mouseY - originScreenY) / engine.renderer.tileSize);
    }

    if (activeModal === 'none') {
      const nowMs = performance.now();
      const tileChanged = tileX !== lastHoverTileRef.current.x || tileY !== lastHoverTileRef.current.y;
      if (tileChanged || nowMs - lastHoverCheckTimeRef.current > 120) {
        lastHoverTileRef.current = { x: tileX, y: tileY };
        lastHoverCheckTimeRef.current = nowMs;
        const info = engine.inspectWorldAt(tileX, tileY);
        setWorldHoverTooltip(info ? { data: info, x: e.clientX, y: e.clientY } : null);
      } else if (worldHoverTooltip) {
        setWorldHoverTooltip((prev) => (prev ? { ...prev, x: e.clientX, y: e.clientY } : null));
      }
    }

    if (!isBuildModeActive) {
      if (engine.buildingPreview) {
        engine.buildingPreview = null;
      }
      return;
    }

    const dist = Math.hypot(tileX - engine.player.tileX, tileY - engine.player.tileY);
    const inRange = dist <= 4.5;

    let isValid = false;
    if (isDemolishMode) {
      const existing = engine.buildingManager.getStructureAt(tileX, tileY);
      isValid = inRange && !!existing;
    } else {
      const isSolidGround = engine.world.isSolid(tileX, tileY, engine.player.z);
      const hasStructure = !!engine.buildingManager.getStructureAt(tileX, tileY);
      isValid = inRange && !isSolidGround && !hasStructure;
    }

    engine.buildingPreview = {
      tileX,
      tileY,
      isValid,
      structureType: selectedBuildType,
      isDemolish: isDemolishMode,
    };
  };

  const handleCanvasMouseLeave = () => {
    setWorldHoverTooltip(null);
    lastHoverTileRef.current = { x: -999999, y: -999999 };
    if (engineRef.current) {
      engineRef.current.buildingPreview = null;
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = e.currentTarget;
    const engine = engineRef.current;
    if (!canvas || !engine) return;

    if (isBuildModeActive && engine.buildingPreview && engine.buildingPreview.isValid) {
      const { tileX, tileY, isDemolish, structureType } = engine.buildingPreview;
      if (isDemolish) {
        const ok = engine.dismantleStructure(tileX, tileY);
        if (ok) showToast('Estrutura desconstruída!');
      } else {
        const ok = engine.buildStructure(structureType as StructureType, tileX, tileY);
        if (ok) showToast(`Construído: ${structureType}!`);
      }
    }
  };

  const handleCanvasContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = e.currentTarget;
    const engine = engineRef.current;
    if (!canvas || !engine) return;

    const mapped = engine.renderer.screenToTile?.(e.clientX, e.clientY, canvas);
    let tileX: number;
    let tileY: number;
    if (mapped) {
      tileX = mapped.tileX;
      tileY = mapped.tileY;
    } else {
      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const screenCenterX = Math.floor(canvas.width / 2);
      const screenCenterY = Math.floor(canvas.height / 2);
      const originScreenX = screenCenterX - engine.renderer.cameraX;
      const originScreenY = screenCenterY - engine.renderer.cameraY;
      tileX = Math.floor((mouseX - originScreenX) / engine.renderer.tileSize);
      tileY = Math.floor((mouseY - originScreenY) / engine.renderer.tileSize);
    }

    const dist = Math.hypot(tileX - engine.player.tileX, tileY - engine.player.tileY);
    if (dist <= 3.5) {
      const struct = engine.buildingManager.getStructureAt(tileX, tileY);
      if (struct) {
        if (struct.structureType === 'door_wood') {
          engine.buildingManager.toggleDoor(tileX, tileY);
          SoundManager.playWoodChop();
          engine.addLog(`Porta ${struct.isOpen ? 'aberta' : 'fechada'}.`, 'info');
          engine.emitState();
        } else if (struct.structureType === 'chest_wood') {
          engine.openChest(tileX, tileY);
        }
      }
    }
  };

  return (
    <div
      data-render-mode={renderMode}
      data-reduced-motion={gameSettings.reducedMotion ? 'true' : 'false'}
      data-high-contrast={gameSettings.highContrastHud ? 'true' : 'false'}
      className="relative w-screen h-screen overflow-hidden bg-black select-none font-ui text-neutral-100"
    >
      {/* 1. Canvas principal 2D (persistente e isolado de WebGL) + Canvas 2.5D Three.js WebGL sob demanda */}
      <canvas
        data-engine="2d"
        ref={canvas2dRef}
        onMouseMove={handleCanvasMouseMove}
        onMouseLeave={handleCanvasMouseLeave}
        onClick={handleCanvasClick}
        onContextMenu={handleCanvasContextMenu}
        className={
          renderMode === '2d'
            ? 'absolute inset-0 block w-full h-full cursor-crosshair'
            : 'hidden pointer-events-none'
        }
      />
      {renderMode === '2.5d' && (
        <canvas
          key="canvas-25d"
          data-engine="2.5d"
          ref={canvas25dRef}
          onMouseMove={handleCanvasMouseMove}
          onMouseLeave={handleCanvasMouseLeave}
          onClick={handleCanvasClick}
          onContextMenu={handleCanvasContextMenu}
          onWheel={(e) => {
            if (activeModal !== 'none' || showRenderModeModal) return;
            if ((engineRef.current?.player.dungeonFloor ?? 0) > 0) return;
            const delta = e.deltaY < 0 ? 0.1 : -0.1;
            adjust25dZoom(delta);
          }}
          className="absolute inset-0 block w-full h-full cursor-crosshair"
        />
      )}

      {/* B.5 + Patch 5.3 Etapa 3 Feedback Visual: O2 crítico, alívio de Bolsão de Ar, flash de dano e HP crítico */}
      {(() => {
        const hp = gameState.survival?.hp ?? 100;
        const maxHp = Math.max(1, gameState.survival?.maxHp ?? 100);
        const hpRatio = Math.max(0, Math.min(1, hp / maxHp));
        const inWell = (gameState.dungeonFloor ?? 0) > 0;
        const o2 = gameState.survival?.oxygen ?? 100;
        const maxO2 = Math.max(1, gameState.survival?.maxOxygen ?? 100);
        const o2Ratio = Math.max(0, Math.min(1, o2 / maxO2));
        const showLowO2 = inWell && !gameState.inAirPocket && o2Ratio < 0.3;
        const o2Severity = showLowO2 ? Math.max(0, Math.min(1, (0.3 - o2Ratio) / 0.3)) : 0;
        const dmgFlash = Math.max(0, Math.min(1, gameState.damageFlashIntensity ?? 0));
        const showLowHp = hp > 0 && hpRatio < 0.28;

        return (
          <>
            {showLowO2 && (
              <>
                <div
                  aria-hidden="true"
                  className={`fixed inset-0 z-20 pointer-events-none transition-opacity duration-300 ${
                    o2Ratio <= 0 && !gameSettings.reducedMotion ? 'animate-pulse' : ''
                  }`}
                  style={{
                    opacity: 0.32 + o2Severity * 0.56,
                    background: `radial-gradient(circle at center, rgba(0, 0, 0, 0) ${Math.round(
                      58 - o2Severity * 24
                    )}%, rgba(18, 4, 8, 0.78) 82%, rgba(0, 0, 0, 0.96) 100%)`,
                  }}
                />
                <div
                  className={`fixed bottom-24 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-4 py-1.5 border bg-red-950/90 border-red-400/90 text-red-100 text-xs font-black tracking-wide shadow-[0_0_24px_rgba(220,38,38,0.55)] ${
                    !gameSettings.reducedMotion ? 'animate-pulse' : ''
                  }`}
                >
                  {o2Ratio <= 0
                    ? t('juice.asphyxiaAlert', '☠️ ASFIXIA! O₂ ZERADO — CORRA PARA UM BOLSÃO DE AR!')
                    : `${t('juice.lowO2Prefix', '🫧 O₂ CRÍTICO')} (${Math.round(o2Ratio * 100)}%) ${t('juice.lowO2Suffix', '— BUSQUE BOLSÃO DE AR!')}`}
                </div>
              </>
            )}

            {gameState.o2RestoredPulse && inWell && (
              <div
                aria-hidden="true"
                className="fixed inset-0 z-20 pointer-events-none transition-opacity duration-500"
                style={{
                  background:
                    'radial-gradient(circle at center, rgba(56,189,248,0) 62%, rgba(56,189,248,0.22) 100%)',
                }}
              />
            )}

            {showLowHp && (
              <div
                aria-hidden="true"
                className={`fixed inset-0 z-20 pointer-events-none ${
                  !gameSettings.reducedMotion ? 'animate-pulse' : ''
                }`}
                style={{
                  opacity: 0.28 + (0.28 - hpRatio) * 1.4,
                  background:
                    'radial-gradient(circle at center, rgba(185,28,28,0) 58%, rgba(153,27,27,0.68) 100%)',
                }}
              />
            )}

            {dmgFlash > 0.02 && (
              <div
                aria-hidden="true"
                className="fixed inset-0 z-20 pointer-events-none"
                style={{
                  opacity: dmgFlash * 0.62,
                  background:
                    'radial-gradient(circle at center, rgba(239,68,68,0) 48%, rgba(220,38,38,0.75) 100%)',
                }}
              />
            )}

            {((gameState.combatComboCount ?? 0) >= 2 || (gameState.elementalShieldHp ?? 0) > 0) && (
              <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 pointer-events-none flex items-center gap-2">
                {(gameState.combatComboCount ?? 0) >= 2 && (
                  <div className="px-3 py-1 bg-amber-950/90 border border-amber-400/90 text-amber-200 text-xs font-black tracking-wider shadow-[0_0_16px_rgba(245,158,11,0.45)]">
                    🔥 x{gameState.combatComboCount} {t('juice.comboLabel', 'COMBO')}
                  </div>
                )}
                {(gameState.elementalShieldHp ?? 0) > 0 && (
                  <div className="px-3 py-1 bg-yellow-950/90 border border-yellow-400/90 text-yellow-200 text-xs font-black tracking-wider shadow-[0_0_16px_rgba(250,204,21,0.4)]">
                    🛡️ +{Math.round(gameState.elementalShieldHp)} {t('juice.crystalShield', 'CRISTAL')}
                  </div>
                )}
              </div>
            )}
          </>
        );
      })()}

      {/* 1.04 Barra Épica de Chefe Regional / World Boss (Patch 1.3 - Etapa D) */}
      {gameState.activeBoss && (
        <div className="absolute top-2 left-1/2 -translate-x-1/2 z-30 w-full max-w-md px-3 pointer-events-none">
          <div
            className={`rounded-lg rpg-panel px-4 py-2 shadow-2xl border backdrop-blur-md space-y-1 ${
              gameState.activeBoss.isWorldBoss
                ? 'bg-red-950/90 border-red-500 shadow-red-950/80'
                : 'bg-neutral-950/92 border-amber-500/80 shadow-amber-950/60'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-sm shrink-0">
                  {gameState.activeBoss.isWorldBoss ? '🐉' : '👑'}
                </span>
                <div className="truncate">
                  <span
                    className={`font-extrabold tracking-wide ${
                      gameState.activeBoss.isWorldBoss ? 'text-red-200' : 'text-amber-300'
                    }`}
                  >
                    {gameState.activeBoss.name}
                  </span>
                  <span className="text-[10px] text-neutral-400 ml-1.5">
                    — {gameState.activeBoss.title}
                  </span>
                </div>
              </div>
              <span
                className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border shrink-0 tabular-nums ${
                  gameState.activeBoss.isWorldBoss
                    ? 'bg-red-900/80 border-red-400 text-red-100'
                    : 'bg-amber-950/80 border-amber-500 text-amber-200'
                }`}
              >
                FASE {gameState.activeBoss.phase}/{gameState.activeBoss.maxPhases}
              </span>
            </div>

            <div className="w-full h-2.5 bg-black/80 rounded-full overflow-hidden border border-neutral-800 relative">
              <div
                className={`h-full transition-all duration-150 ${
                  gameState.activeBoss.isWorldBoss
                    ? 'bg-gradient-to-r from-red-700 via-orange-500 to-amber-400'
                    : 'bg-gradient-to-r from-amber-700 via-amber-500 to-yellow-300'
                }`}
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, (gameState.activeBoss.hp / Math.max(1, gameState.activeBoss.maxHp)) * 100)
                  )}%`,
                }}
              />
            </div>

            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
              <span className="text-neutral-300">
                HP: <strong className="text-white">{gameState.activeBoss.hp}</strong> / {gameState.activeBoss.maxHp}
              </span>
              {gameState.activeBoss.isTelegraphing ? (
                <span className="text-amber-300 font-bold animate-pulse">
                  ⚠ GOLPE ELEMENTAL EM ÁREA — ESQUIVE!
                </span>
              ) : (
                <span className="text-neutral-400 uppercase text-[9px]">
                  {gameState.activeBoss.isWorldBoss ? 'World Boss • 4 Fases' : 'Chefe Regional'}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 1.04a Banner Dinâmico do Evento de Fenda (Patch 5.2 Etapa C — 4 Waves, Cronômetro & Baú Exclusivo) */}
      {gameState.activeWorldEvent?.type === 'rift_event' &&
        gameState.activeWorldEvent.rift &&
        (() => {
          const ev = gameState.activeWorldEvent;
          const rift = ev.rift!;
          const rem = Math.max(0, Math.ceil(ev.remainingSec));
          const mins = Math.floor(rem / 60);
          const secs = rem % 60;
          const timerStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
          const isUrgent = rem <= 60 && rift.phase !== 'chest_ready';
          const isChest = rift.phase === 'chest_ready';
          const sameDim =
            (ev.wellId ?? null) === (gameState.activeWellId ?? null) &&
            (ev.dungeonFloor ?? 0) === (gameState.dungeonFloor ?? 0);
          const distTiles = sameDim
            ? Math.round(Math.hypot(gameState.playerX - ev.tileX, gameState.playerY - ev.tileY))
            : null;
          return (
            <div
              className={`absolute left-1/2 -translate-x-1/2 z-30 w-full max-w-md px-3 pointer-events-none ${
                gameState.activeBoss ? 'top-20' : 'top-2'
              }`}
            >
              <div
                className={`rounded-lg rpg-panel px-3.5 py-2 shadow-2xl border backdrop-blur-md space-y-1.5 ${
                  isChest
                    ? 'bg-amber-950/92 border-amber-400/90 shadow-amber-950/80'
                    : isUrgent
                    ? 'bg-rose-950/92 border-rose-500 shadow-rose-950/80'
                    : 'bg-purple-950/92 border-fuchsia-500/80 shadow-purple-950/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-sm shrink-0">{isChest ? '🎁' : '🌀'}</span>
                    <div className="truncate">
                      <span
                        className={`font-extrabold tracking-wide ${
                          isChest ? 'text-amber-200' : 'text-fuchsia-200'
                        }`}
                      >
                        {isChest ? 'BAÚ EXCLUSIVO DA FENDA' : 'EVENTO DE FENDA DIMENSIONAL'}
                      </span>
                      <span className="text-[10px] text-neutral-300 ml-1.5">
                        — {rift.locationLabel}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-mono font-bold px-1.5 py-0.5 rounded border shrink-0 tabular-nums ${
                      isChest
                        ? 'bg-amber-900/80 border-amber-400 text-amber-100'
                        : isUrgent
                        ? 'bg-rose-900/90 border-rose-400 text-rose-100 animate-pulse'
                        : 'bg-purple-900/80 border-fuchsia-400/70 text-fuchsia-100'
                    }`}
                  >
                    ⏱ {timerStr}
                  </span>
                </div>

                {/* Progresso das 4 Waves */}
                <div className="grid grid-cols-4 gap-1">
                  {[1, 2, 3, 4].map((w) => {
                    const cleared = isChest || w < rift.currentWave;
                    const active = !isChest && rift.phase === 'in_progress' && w === rift.currentWave;
                    return (
                      <div
                        key={w}
                        className={`text-center text-[9px] font-bold py-0.5 rounded border tabular-nums ${
                          cleared
                            ? 'bg-emerald-900/75 border-emerald-400/70 text-emerald-200'
                            : active
                            ? 'bg-fuchsia-700/80 border-fuchsia-300 text-white animate-pulse'
                            : 'bg-black/50 border-neutral-700 text-neutral-400'
                        }`}
                      >
                        {cleared ? `✓ W${w}` : `WAVE ${w}`}
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
                  <span className={isChest ? 'text-amber-200 font-bold' : 'text-fuchsia-200'}>
                    {rift.phase === 'portal_waiting' && 'Aproxime-se do Portal e aperte [E] para iniciar!'}
                    {rift.phase === 'in_progress' &&
                      (rift.waveMobsAlive > 0
                        ? `Wave ${rift.currentWave}/${rift.totalWaves} • ${rift.waveMobsAlive} inimigo(s) restante(s)`
                        : `Wave ${rift.currentWave}/${rift.totalWaves} limpa — próxima wave chegando...`)}
                    {isChest && '[E] Abra o Baú Exclusivo para resgatar loot épico!'}
                  </span>
                  <span className="text-sky-300 shrink-0 ml-2">
                    [{ev.tileX}, {ev.tileY}]
                    {distTiles !== null ? ` · ${distTiles}m` : ''}
                  </span>
                </div>
              </div>
            </div>
          );
        })()}

      {/* 1.04b Barra Contextual de O Poço (Patch 3.0 — Etapas A & B) */}
      {gameState.dungeonFloor > 0 && gameState.dungeonBiome && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950/95 border border-purple-500/70 shadow-2xl text-[11px] max-w-[94vw] ${
            gameState.activeBoss && gameState.activeWorldEvent?.type === 'rift_event'
              ? 'top-40'
              : gameState.activeBoss || gameState.activeWorldEvent?.type === 'rift_event'
              ? 'top-24'
              : 'top-3'
          }`}
        >
          <span className="font-bold text-purple-300 flex items-center gap-1">
            <span>🕳</span>
            <span>{gameState.activeWellName || 'O Poço'}</span>
          </span>
          {gameState.activeWellId && gameState.pacifiedWellIds.includes(gameState.activeWellId) && (
            <span
              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/80 text-emerald-300 font-bold"
              title="Andar 100 concluído: Poço pacificado e integrado como extensão pacífica da cidade"
            >
              🌟 Extensão da Cidade
            </span>
          )}
          <span className="text-neutral-600">·</span>
          <span className="font-mono tabular-nums font-bold text-amber-300">
            Andar {(gameState.exactDepth > 0 ? gameState.exactDepth : gameState.dungeonFloor).toFixed(1)}/100
          </span>
          <span className="text-neutral-600">·</span>
          <span className="text-sky-300">{gameState.dungeonBiome.name}</span>
          {gameState.activeVerticalChamber && (
            <span
              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-950/90 border border-indigo-500/70 text-indigo-200 font-bold"
              title={gameState.activeVerticalChamber.name}
            >
              🏔 {t('hud.verticalRoomLabel')} {gameState.activeVerticalChamber.index}/{gameState.activeVerticalChamber.total} · -{gameState.activeVerticalChamber.depthMeters}m
            </span>
          )}
          <span className="text-[10px] font-mono text-neutral-400">
            ({gameState.dungeonBiome.islandCount} ilhas · R{gameState.dungeonBiome.arenaRadius})
          </span>
          {gameState.dungeonLighting && (
            <span
              className="text-[10px] font-mono text-amber-200 bg-slate-900/90 px-1.5 py-0.5 rounded border border-slate-700"
              title="Iluminação específica do bioma neste andar (D.5)"
            >
              {gameState.dungeonLighting.label}
            </span>
          )}
          {gameState.exitPadCoords && (
            <span
              className="text-[10px] font-mono text-purple-200 bg-purple-950/60 px-1.5 py-0.5 rounded border border-purple-700/60"
              title="Coordenada da Ilha de Saída para construir Escada Abissal ou entrar na Arena"
            >
              🪜 Saída ({gameState.exitPadCoords.x},{gameState.exitPadCoords.y}) · {gameState.exitPadDistance}m
            </span>
          )}
          {gameState.dungeonFloor % 10 === 0 && (
            <span
              className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                gameState.arenaBossCleared
                  ? 'bg-emerald-950/80 border-emerald-600/70 text-emerald-300'
                  : gameState.arenaLocked
                  ? 'bg-red-950/90 border-red-500/80 text-red-200 animate-pulse'
                  : 'bg-amber-950/80 border-amber-600/70 text-amber-200'
              }`}
            >
              {gameState.arenaBossCleared ? '🔓 Arena Liberada' : gameState.arenaLocked ? '🔒 Arena Travada' : '⚔ Arena do Boss'}
            </span>
          )}
          <span
            className="text-[10px] font-mono text-cyan-300 bg-cyan-950/70 px-1.5 py-0.5 rounded border border-cyan-700/60"
            title="Bolha Temporal (B.4): o tempo do Overworld passa a 1/3 da velocidade normal enquanto você explora O Poço"
          >
            ⏱ Overworld {gameState.overworldTimeScale < 1 ? '1/3x' : '1x'}
          </span>
          {gameState.activeCheckpoint && (
            <span
              className="text-[10px] font-mono text-emerald-300"
              title="Checkpoint de Respawn ativo (apenas 1 ativo por vez)"
            >
              🚩 CP A.{gameState.activeCheckpoint.floor}
            </span>
          )}
          {gameState.tempRunUpgrades.labels.length > 0 && (
            <span
              className="text-[10px] font-mono text-amber-300"
              title={`Upgrades temporários da run (${gameState.tempRunUpgrades.labels.join(', ')}). Trocar equipamento na cidade remove estes buffs.`}
            >
              ⚡ +{gameState.tempRunUpgrades.bonusAttack}A/+{gameState.tempRunUpgrades.bonusDefense}D
            </span>
          )}
          {gameState.lootSlimesCount > 0 && (
            <span className="text-[10px] font-mono text-purple-300" title="Loot Slimes ativos com itens dropados">
              🟣 {gameState.lootSlimesCount}
            </span>
          )}
          {gameState.isClimbingWall && (
            <span
              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-950/90 border border-amber-500/80 text-amber-200 font-bold"
              title="Segurando parede lateral ([W]/[S] sobe/desce, [Espaço] executa Wall Jump)"
            >
              🧗 {t('hud.climbingWall')}
            </span>
          )}
          {gameState.isClimbingRope && (
            <span
              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-orange-950/90 border border-orange-500/80 text-orange-200 font-bold"
              title="Escalando corda ([W]/[S] sobe/desce, [Espaço] salta da corda)"
            >
              🪢 {t('hud.climbingRope')}
            </span>
          )}
          {gameState.inUpdraft && (
            <span
              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-950/90 border border-sky-400/80 text-sky-200 font-bold animate-pulse"
              title="Corrente de Ar ascendente: impulsiona para cima e restaura Oxigênio"
            >
              💨 {t('hud.updraftStatus')}
            </span>
          )}
          {gameState.inAirPocket && (
            <span
              className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950/90 border border-cyan-400/80 text-cyan-200 font-bold leading-none"
              title="Bolsão de Ar: recarrega 100% do O₂ e protege contra ataques de monstros comuns (não salva o jogo)"
            >
              <span>🫧</span>
              <span>Bolsão · 100% O₂</span>
            </span>
          )}
          {gameState.isSwimming && (
            <span
              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-950/90 border border-cyan-400/80 text-cyan-200 font-bold"
              title="Nadando em lagoa subterrânea ([Espaço]/[W] impulsiona, [S] mergulha; maior consumo de O2)"
            >
              🏊 Nadando
            </span>
          )}
          {gameState.isOnIce && (
            <span
              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-950/90 border border-blue-400/80 text-blue-200 font-bold"
              title="Superfície de gelo: inércia lateral aumentada! Botas de Basalto melhoram a aderência."
            >
              ❄ Gelo
            </span>
          )}
          <div className="flex flex-wrap items-center gap-1 ml-1 pl-2 border-l border-neutral-800">
            <button
              onClick={() => engineRef.current?.toggleGrappleMode()}
              className={`px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer transition ${
                gameState.isGrappleMode
                  ? 'bg-cyan-600 border-cyan-300 text-white'
                  : gameState.hasGrapplingHook
                  ? 'bg-neutral-900 hover:bg-neutral-800 border-cyan-600/70 text-cyan-300'
                  : 'bg-neutral-950 border-neutral-800 text-neutral-500'
              }`}
              title="Alternar modo Grappling Hook [G] e clicar na ilha/âncora destino (máx. 8 tiles)"
            >
              ⚓ Gancho [G]
            </button>
            <button
              onClick={() => engineRef.current?.placeDungeonRope()}
              className={`px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer transition ${
                gameState.hasRopeKit
                  ? 'bg-neutral-900 hover:bg-neutral-800 border-orange-500/70 text-orange-200'
                  : 'bg-neutral-950 border-neutral-800 text-neutral-500'
              }`}
              title="Lançar Corda Vertical Abissal [R] para subir/descer plataformas"
            >
              🪢 {t('hud.ropeBtn')}
            </button>
            <button
              onClick={() => engineRef.current?.buildDungeonBridge()}
              className="px-2 py-0.5 rounded bg-neutral-900 hover:bg-neutral-800 border border-amber-600/60 text-amber-200 text-[10px] font-bold cursor-pointer"
              title="Construir Ponte One-Way [B] (pule de baixo para cima ou aperte [S] para atravessar descendo)"
            >
              🌉 Ponte 1-Way
            </button>
            <button
              onClick={() => engineRef.current?.placeDungeonStairs()}
              className="px-2 py-0.5 rounded bg-neutral-900 hover:bg-neutral-800 border border-purple-500/60 text-purple-200 text-[10px] font-bold cursor-pointer"
              title="Construir Escada Abissal na Ilha de Saída"
            >
              🪜 Escada
            </button>
            <button
              onClick={() => engineRef.current?.mineDungeonBlock()}
              className="px-2 py-0.5 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-200 text-[10px] font-bold cursor-pointer"
              title="Minerar bloco da ilha à frente (Bedrock e últimos blocos protegidos)"
            >
              ⛏ Minerar
            </button>
            <button
              onClick={() => engineRef.current?.buildProductionBase()}
              className="px-2 py-0.5 rounded bg-neutral-900 hover:bg-neutral-800 border border-emerald-600/70 text-emerald-300 text-[10px] font-bold cursor-pointer"
              title="Instalar Base de Produção Abissal neste andar (múltiplas bases permitidas)"
            >
              ⛺ Base ({gameState.totalProductionBases})
            </button>
            {(gameState.isNearProductionBase || gameState.dungeonFloor % 10 === 0) && (
              <button
                onClick={() => engineRef.current?.activateRunBlessing('might')}
                className="px-2 py-0.5 rounded bg-amber-900/60 hover:bg-amber-800/70 border border-amber-500/70 text-amber-200 text-[10px] font-bold cursor-pointer"
                title="Ativar upgrade temporário de run (perdido se trocar equipamento na cidade)"
              >
                ⚡ Buff Run
              </button>
            )}
            {gameState.dungeonFloor % 10 === 0 && (
              <button
                onClick={() => engineRef.current?.activateCheckpoint(gameState.dungeonFloor)}
                className="px-2 py-0.5 rounded bg-emerald-800 hover:bg-emerald-700 border border-emerald-400 text-white text-[10px] font-bold cursor-pointer"
                title="Definir Checkpoint de Respawn neste andar múltiplo de 10 (substitui o anterior)"
              >
                🚩 Marcar CP
              </button>
            )}
            {gameState.activeWellId && gameState.pacifiedWellIds.includes(gameState.activeWellId) && (
              <button
                onClick={() => {
                  const res = engineRef.current?.collectPacifiedWellResource(gameState.activeWellId || undefined);
                  if (res) showToast(res.message);
                }}
                className={`px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer ${
                  gameState.activeDungeonFloorPassiveStock > 0
                    ? 'bg-purple-700 hover:bg-purple-600 border-purple-300 text-white animate-pulse'
                    : 'bg-neutral-900 hover:bg-neutral-800 border-purple-700/70 text-purple-300'
                }`}
                title="Coletar Núcleo Etéreo gerado passivamente pelo Poço Pacificado (máx. 5 acumulados)"
              >
                💎 Coletar Núcleo ({gameState.activeDungeonFloorPassiveStock}/5)
              </button>
            )}
            {gameState.unlockedShortcutFloors.length > 0 && (gameState.canDescendAtCurrentSpot || gameState.dungeonFloor % 5 === 0) && (
              <div className="flex flex-wrap items-center gap-1 pl-1 border-l border-neutral-800">
                {gameState.unlockedShortcutFloors.slice(-4).map((fl) => (
                  <button
                    key={`in_sc_${fl}`}
                    onClick={() => engineRef.current?.descendToShortcut(fl)}
                    className={`px-1.5 py-0.5 rounded border text-[10px] font-bold cursor-pointer ${
                      gameState.dungeonFloor === fl
                        ? 'bg-sky-900/70 border-sky-400 text-sky-200'
                        : 'bg-indigo-950/90 hover:bg-indigo-900 border-indigo-500/70 text-indigo-200'
                    }`}
                    title={`Atalho / Elevador a cada 5 andares: ir direto para o Andar ${fl}`}
                  >
                    🛗 A.{fl}
                  </button>
                ))}
              </div>
            )}
            {gameState.canDescendAtCurrentSpot && (
              <button
                onClick={() => engineRef.current?.enterOrDescendWell()}
                className="px-2 py-0.5 rounded bg-purple-700 hover:bg-purple-600 border border-purple-400 text-white text-[10px] font-bold cursor-pointer"
                title="Descer para o próximo andar [E]"
              >
                ▼ Descer [E]
              </button>
            )}
            <button
              onClick={() => engineRef.current?.ascendWell()}
              className="px-2 py-0.5 rounded bg-neutral-900 hover:bg-neutral-800 border border-sky-600/70 text-sky-300 text-[10px] font-bold cursor-pointer"
              title="Subir 1 andar pelo Portal Rúnico [E]"
            >
              ▲ Subir [E]
            </button>
            <button
              onClick={() => engineRef.current?.returnToRimVillage()}
              className="px-2 py-0.5 rounded bg-emerald-950/90 hover:bg-emerald-900 border border-emerald-500/70 text-emerald-200 text-[10px] font-bold cursor-pointer"
              title={`Retornar ao Portal Rúnico para ${gameState.rimVillageName || 'Vila da Borda'} [V]`}
            >
              🏘 {t('hud.rimVillageBtn')}
            </button>
          </div>
        </div>
      )}

      {/* Patch 5.5 Tarefa 16: HUD Dedicado de O Poço (Profundidade, Risco, Relógio e Timer) */}
      {gameState.dungeonFloor > 0 && (
        <DungeonHUD
          dungeonFloor={gameState.dungeonFloor}
          exactDepth={gameState.exactDepth}
          biomeName={gameState.dungeonBiome?.name || gameState.activeWellName || 'O Poço'}
          abyssMultiplier={
            gameState.survival.abyssMultiplier ?? computeAbyssMultiplier(gameState.dungeonFloor)
          }
          worldTimeSec={gameState.worldTimeSec}
          periodName={gameState.periodName}
          dayCount={gameState.dayCount}
          expeditionTimerSec={dungeonTimerSec}
          overworldTimeScale={gameState.overworldTimeScale}
          depthMeters={gameState.activeVerticalChamber?.depthMeters ?? null}
          miniCampActive={gameState.survival.miniCamp?.active}
          miniCampFuelSec={gameState.survival.miniCamp?.campfireFuelSec}
        />
      )}

      {gameState.dungeonFloor === 0 && (gameState.isNearWell || gameState.isInRimVillage) && (() => {
        const nearId = gameState.nearestWellCoords?.id || '';
        const isPacified = !!nearId && gameState.pacifiedWellIds.includes(nearId);
        const contest = !isPacified && nearId && gameState.isNearWell
          ? gameState.dungeonContests.find((c) => c.wellId === nearId)
          : undefined;
        const rimTitle = gameState.isNearWell
          ? `Borda de O Poço (${gameState.nearestWellCoords?.name || 'Poço'})`
          : gameState.rimVillageName || 'Vila da Borda do Poço';
        return (
          <div
            className={`absolute left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-950/95 border border-purple-500/80 shadow-2xl text-[11px] max-w-[95vw] ${
              gameState.activeBoss ? 'top-20' : 'top-3'
            }`}
          >
            <span className="font-bold text-purple-300">
              {gameState.isNearWell ? '🕳' : '🏘'} {rimTitle}
            </span>
            {gameState.rimCheckpointPos && (
              <span
                className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-600/70 text-emerald-300"
                title="Ponto de retorno ativo na superfície ao morrer"
              >
                🚩 CP Superfície
              </span>
            )}
            {isPacified && gameState.isNearWell && (
              <>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/80 text-emerald-300 font-bold">
                  🌟 Extensão da Cidade
                </span>
                <button
                  onClick={() => {
                    const res = engineRef.current?.collectPacifiedWellResource(nearId);
                    if (res) showToast(res.message);
                  }}
                  className={`px-2 py-0.5 rounded border text-[10px] font-bold cursor-pointer ${
                    gameState.nearbyWellPassiveStock > 0
                      ? 'bg-purple-700 hover:bg-purple-600 border-purple-300 text-white animate-pulse'
                      : 'bg-neutral-900 hover:bg-neutral-800 border-purple-700/70 text-purple-300'
                  }`}
                  title="Coletar Núcleo Etéreo gerado passivamente por este Poço Pacificado"
                >
                  💎 Núcleo ({gameState.nearbyWellPassiveStock}/5)
                </button>
              </>
            )}
            {contest && (
              <div className="flex items-center gap-1 pl-1.5 border-l border-neutral-800">
                <span
                  className="text-[10px] font-mono text-amber-200 bg-neutral-900 px-1.5 py-0.5 rounded border border-neutral-700"
                  title="Disputa de Facções (E.4): Ferro Rubro tenta exploração destrutiva enquanto Druidas protegem o Poço"
                >
                  ⚔ Estab {contest.stabilityPct}% · Expl {contest.exploitationPct}%
                </span>
                <button
                  onClick={() => {
                    const res = engineRef.current?.helpWellFaction(nearId);
                    if (res) showToast(res.message);
                  }}
                  className="px-1.5 py-0.5 rounded bg-orange-950/80 hover:bg-orange-900 border border-orange-500/70 text-orange-200 text-[10px] font-bold cursor-pointer"
                  title="Ajudar Ferro Rubro na exploração (+180🟤, reduz estabilidade do Poço)"
                >
                  🤝 Ajudar
                </button>
                <button
                  onClick={() => {
                    const res = engineRef.current?.defendWellFromFaction(nearId);
                    if (res) showToast(res.message);
                  }}
                  className="px-1.5 py-0.5 rounded bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/70 text-emerald-200 text-[10px] font-bold cursor-pointer"
                  title="Impedir exploração destrutiva (+160🟤, restaura estabilidade)"
                >
                  🛡 Impedir
                </button>
              </div>
            )}
            {gameState.isNearWell && (
              <button
                onClick={() => engineRef.current?.placeDungeonStairs()}
                className="px-2 py-0.5 rounded bg-neutral-900 hover:bg-neutral-800 border border-purple-500/70 text-purple-200 text-[10px] font-bold cursor-pointer"
              >
                🪜 Instalar Escada Abissal
              </button>
            )}
            {gameState.isNearWell && gameState.canDescendAtCurrentSpot && (
              <button
                onClick={() => engineRef.current?.enterOrDescendWell()}
                className="px-2 py-0.5 rounded bg-purple-700 hover:bg-purple-600 border border-purple-400 text-white text-[10px] font-bold cursor-pointer"
              >
                ▼ Descer Andar 1 [E]
              </button>
            )}
            {gameState.isNearWell && gameState.canDescendAtCurrentSpot && gameState.maxCheckpointFloor >= 10 && (
              <button
                onClick={() => engineRef.current?.descendToCheckpoint()}
                className="px-2 py-0.5 rounded bg-emerald-800 hover:bg-emerald-700 border border-emerald-400 text-white text-[10px] font-bold cursor-pointer"
                title="Retornar pelo Checkpoint máximo liberado (múltiplo de 10)"
              >
                🚩 Ir para CP A.{gameState.maxCheckpointFloor}
              </button>
            )}
            {gameState.isNearWell && gameState.canDescendAtCurrentSpot && gameState.unlockedShortcutFloors.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 pl-1 border-l border-neutral-800">
                {gameState.unlockedShortcutFloors.slice(-5).map((fl) => (
                  <button
                    key={`rim_sc_${fl}`}
                    onClick={() => engineRef.current?.descendToShortcut(fl)}
                    className="px-1.5 py-0.5 rounded bg-indigo-900/90 hover:bg-indigo-800 border border-indigo-400/70 text-indigo-100 text-[10px] font-bold cursor-pointer"
                    title={`Atalho / Elevador desbloqueado (a cada 5 andares): descer direto para o Andar ${fl}`}
                  >
                    🛗 Atalho A.{fl}
                  </button>
                ))}
              </div>
            )}
            <span className="px-2 py-0.5 rounded bg-neutral-900/90 border border-amber-700/50 text-amber-200/90 text-[10px] font-mono">
              🪵 Mural · 🫧 Upgrades · ⚔ Mercenários · 🛏 Cama [E]
            </span>
            {gameState.lootSlimesCount > 0 && (
              <span className="text-[10px] font-mono text-purple-300">
                🟣 Loot Slimes: {gameState.lootSlimesCount}
              </span>
            )}
          </div>
        );
      })()}

      {gameState.dungeonFloor === 0 && !gameState.isNearWell && !gameState.isInRimVillage && gameState.threatenedSettlements.some((s) => !s.isDefended) && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 z-20 pointer-events-none flex items-center gap-2 px-3 py-1 rounded-lg bg-red-950/90 border border-red-500/70 shadow-lg text-[11px] ${
            gameState.activeBoss ? 'top-20' : 'top-3'
          }`}
        >
          {(() => {
            const first = gameState.threatenedSettlements.find((s) => !s.isDefended)!;
            return (
              <span className="text-red-200 font-mono">
                ⚠ Defesa Fraca em <strong>{first.settlementName}</strong> ({first.guardCount}G / {first.wallCount}M · {first.nearestWellName})
              </span>
            );
          })()}
        </div>
      )}

      {/* 1.05 Banner Flutuante do Modo Construção Reformulado (P1.3 Etapa B) */}
      {isBuildModeActive && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 z-40 bg-neutral-950/95 border border-amber-500/80 rounded-lg px-4 py-2 flex items-center gap-4 shadow-2xl backdrop-blur-md animate-fadeIn ${
            gameState.activeBoss ? 'top-20' : 'top-3'
          }`}
        >
          <div className="flex items-center gap-2.5 text-xs">
            <Hammer className="w-4 h-4 text-amber-400 animate-pulse" />
            <div>
              <div className="font-bold text-amber-300 flex items-center gap-2">
                <span>Modo de Construção Ativo</span>
                {isDemolishMode ? (
                  <span className="text-rose-400 font-mono text-[10px] bg-rose-950/80 px-1.5 py-0.5 rounded border border-rose-800">
                    🔨 DEMOLIÇÃO ATIVA [X]
                  </span>
                ) : (
                  <span className="text-emerald-300 font-mono text-[10px] bg-emerald-950/80 px-1.5 py-0.5 rounded border border-emerald-800">
                    COLOCANDO: {selectedBuildType.toUpperCase()}
                  </span>
                )}
              </div>
              <p className="text-[10px] text-neutral-400">
                Passe o mouse no mapa (alcance 4 tiles). Verde = livre, Vermelho = bloqueado. Clique botão direito em portas/baús para interagir.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 border-l border-neutral-800 pl-3">
            <button
              onClick={() => setIsDemolishMode(!isDemolishMode)}
              className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-all ${
                isDemolishMode ? 'bg-rose-600 text-white shadow-md' : 'bg-neutral-800 text-rose-300 hover:bg-neutral-700'
              }`}
            >
              {isDemolishMode ? 'Sair da Demolição' : 'Modo Demolir [X]'}
            </button>
            <button
              onClick={() => setActiveModal('building')}
              className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold cursor-pointer transition-all"
            >
              Trocar Peça [B]
            </button>
            <button
              onClick={() => {
                setIsBuildModeActive(false);
                if (engineRef.current) engineRef.current.buildingPreview = null;
              }}
              className="px-2.5 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-[11px] cursor-pointer"
            >
              Sair
            </button>
          </div>
        </div>
      )}

      {/* 1.1 F3 Overlay de Diagnóstico do Mundo (Expandido Patch 1.4: WFC + 7 Camadas) */}
      {gameState.showF3Diagnostic && (
        <div className="absolute top-2 left-64 z-30 bg-slate-950/95 border border-emerald-500/70 rounded-lg p-3 text-xs font-mono text-emerald-400 shadow-2xl backdrop-blur max-w-md pointer-events-none space-y-1.5 animate-fadeIn">
          <div className="flex items-center justify-between border-b border-emerald-800/60 pb-1 text-emerald-300 font-bold">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping inline-block" />
              DIAGNÓSTICO WFC & CAMADAS (F3)
            </span>
            <span className="text-amber-400 font-bold">FPS: {gameState.fps}</span>
          </div>
          <div className="text-slate-300 text-[11px]">
            Coordenadas: <span className="text-white font-bold">X={gameState.playerX}, Y={gameState.playerY}, Z={gameState.playerZ}</span>{' '}
            <span className="text-sky-300 font-bold">({gameState.chunkDiagnostics.zName || getZLayerName(gameState.playerZ)})</span>
          </div>
          <div className="text-slate-300 text-[11px] flex items-center justify-between gap-2">
            <span>
              Renderizador: <span className="text-amber-300 font-bold uppercase">{gameState.activeRenderMode}</span>
              {gameState.requestedRenderMode !== gameState.activeRenderMode && (
                <span className="text-rose-300 ml-1">({gameState.requestedRenderMode} → fallback 2D)</span>
              )}
            </span>
            <span className="text-[10px] text-slate-400">Patch 2.0</span>
          </div>
          <div className="text-slate-300 text-[11px] flex items-center justify-between">
            <span>Chunk Atual: <span className="text-amber-300 font-bold">[{gameState.chunkDiagnostics.chunkX}, {gameState.chunkDiagnostics.chunkY}]</span></span>
            <span>WFC Colapsado: <span className={gameState.chunkDiagnostics.wfcCollapsed ? 'text-emerald-300 font-bold' : 'text-amber-300 font-bold'}>{gameState.chunkDiagnostics.wfcCollapsed ? 'Sim' : 'Não'}</span></span>
          </div>
          <div className="text-slate-300 text-[11px] flex items-center justify-between gap-2">
            <span>Região: <span className="text-cyan-300">{gameState.regionName}</span></span>
            <span className="text-[10px] text-amber-300 font-semibold">
              Macro: {gameState.chunkDiagnostics.macroRegionId || 'R(0,0)'}
            </span>
          </div>
          {(gameState.chunkDiagnostics.isUniqueRegion || gameState.chunkDiagnostics.isSurpriseChunk) && (
            <div className="flex flex-wrap gap-1 text-[10px]">
              {gameState.chunkDiagnostics.isUniqueRegion && (
                <span className="px-1.5 py-0.5 rounded bg-purple-950/80 border border-purple-500 text-purple-200 font-bold">
                  Região Única: {gameState.chunkDiagnostics.uniqueRegionTitle}
                </span>
              )}
              {gameState.chunkDiagnostics.isSurpriseChunk && (
                <span className="px-1.5 py-0.5 rounded bg-amber-950/80 border border-amber-500 text-amber-200 font-bold">
                  Surpresa: {gameState.chunkDiagnostics.surpriseTitle}
                </span>
              )}
            </div>
          )}
          <div className="text-slate-400 text-[10px] bg-slate-900/80 p-1 rounded border border-slate-800">
            Seed Chunk: <span className="text-amber-300">{gameState.chunkDiagnostics.chunkSeed}</span> | Layer Z{gameState.playerZ}: <span className="text-cyan-300">{gameState.chunkDiagnostics.layerSeed}</span>
            <br />
            Blend: <span className="text-emerald-300">{gameState.chunkDiagnostics.blendWidthTiles ?? 20} tiles</span> | Variações N3: <span className="text-amber-200">{gameState.chunkDiagnostics.variationCount ?? 5} tipos</span>
            <br />
            Elevação Local: <span className="text-sky-300 font-semibold">{gameState.chunkDiagnostics.tileElevation ?? 0}</span> (Pico chunk: <span className="text-amber-300">+{gameState.chunkDiagnostics.mountainPeakHeight ?? 0}</span>)
            <br />
            Mini-Dungeon Z=-1: <span className={gameState.chunkDiagnostics.hasLocalDungeon ? 'text-purple-300 font-semibold' : 'text-neutral-500'}>{gameState.chunkDiagnostics.hasLocalDungeon ? `${gameState.chunkDiagnostics.dungeonRoomCount ?? 15} salas` : 'Nenhuma'}</span>
            <br />
            Globais: M:{gameState.chunkDiagnostics.seedMontanha} | R:{gameState.chunkDiagnostics.seedRio} | F:{gameState.chunkDiagnostics.seedFloresta} | B:{gameState.chunkDiagnostics.seedBioma}
          </div>
          <div className="text-slate-300 text-[11px]">
            Tiles Z={gameState.playerZ}: <span className="text-emerald-300 font-semibold">{gameState.chunkDiagnostics.walkableTiles.toLocaleString()}</span> livres / <span className="text-rose-400 font-semibold">{gameState.chunkDiagnostics.solidTiles.toLocaleString()}</span> sólidos ({gameState.chunkDiagnostics.walkablePercentage}% navegável)
          </div>
          <div className="space-y-1 pt-1">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-300 text-[11px]">Flood-Fill (Camada Z={gameState.playerZ}):</span>
              {gameState.chunkDiagnostics.floodFillPassed ? (
                <span className="px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-500 text-emerald-300 font-bold text-[10px]">
                  APROVADO (Rampas/Escadas OK)
                </span>
              ) : (
                <span className="px-1.5 py-0.5 rounded bg-rose-950 border border-rose-500 text-rose-300 font-bold text-[10px]">
                  VERIFICANDO CONEXÕES
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1 text-[9px]">
              {ALL_Z_LEVELS.filter((zl) => zl <= Math.max(3, gameState.chunkDiagnostics.mountainPeakHeight ?? 0)).map((zl) => {
                const ok = gameState.chunkDiagnostics.layerFloodFill?.[zl] ?? true;
                return (
                  <span
                    key={zl}
                    className={`px-1 py-0.5 rounded border ${
                      zl === gameState.playerZ ? 'ring-1 ring-amber-400 ' : ''
                    }${ok ? 'bg-emerald-950/70 border-emerald-700 text-emerald-300' : 'bg-rose-950/70 border-rose-700 text-rose-300'}`}
                  >
                    Z{zl > 0 ? `+${zl}` : zl}:{ok ? 'OK' : 'ERR'}
                  </span>
                );
              })}
            </div>
          </div>
          <div className="text-slate-400 text-[10px] pt-1 border-t border-slate-800 flex justify-between">
            <span>Cache de Chunks:</span>
            <span>{gameState.chunkDiagnostics.cachedChunksCount} chunks (~{gameState.chunkDiagnostics.estimatedMemoryKb} KB)</span>
          </div>
          <div className="text-amber-300 text-[10px] flex justify-between font-semibold">
            <span>Névoa de Guerra (Fog of War):</span>
            <span>{gameState.exploredChunksCount || 1} chunks revelados</span>
          </div>
          <div className="text-sky-300 text-[10px] pt-1 border-t border-slate-800 space-y-0.5">
            <div className="flex justify-between">
              <span>Clima ({gameState.weather.icon} {gameState.weather.label}):</span>
              <span>{gameState.weather.isShelteredUnderground ? 'Abrigado (Subsolo)' : `${gameState.weather.remainingSec}s`}</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>NPCs (Dia/Noite/Abrigo):</span>
              <span>{gameState.emergentStats.npcWorking} / {gameState.emergentStats.npcResting} / {gameState.emergentStats.npcSheltering}</span>
            </div>
            <div className="flex justify-between text-amber-200">
              <span>Vida Urbana ({gameState.emergentStats.ambientTotal} NPCs):</span>
              <span>
                {gameState.emergentStats.ambientWorking}A / {gameState.emergentStats.ambientPatrolling}P /{' '}
                {gameState.emergentStats.ambientResting}D / {gameState.emergentStats.ambientCaravans}E
              </span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Bandos Ativos / Próx. Evento:</span>
              <span>{gameState.emergentStats.activePacksCount} bandos · {gameState.emergentStats.nextEventInSec}s</span>
            </div>
            <div className="flex justify-between text-emerald-300 pt-0.5 border-t border-slate-800/70">
              <span>Ecossistema ({gameState.ecosystem.eventIcon} {gameState.ecosystem.eventTitle}):</span>
              <span>{gameState.ecosystem.remainingSec}s</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Fauna (Herb/Carn/Oniv/Total):</span>
              <span>
                {gameState.ecosystem.herbivoreCount}/{gameState.ecosystem.carnivoreCount}/
                {gameState.ecosystem.omnivoreCount}/{gameState.ecosystem.totalAnimals}
              </span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Nasc / Pred / Mig.Lobo / Broto:</span>
              <span>
                {gameState.ecosystem.birthsCount}/{gameState.ecosystem.predationKillsCount}/
                {gameState.ecosystem.wolfMigrationsCount}/{gameState.ecosystem.plantsSproutedCount}
              </span>
            </div>
            <div className="flex justify-between text-amber-300">
              <span>Estação ({gameState.ecosystem.seasonIcon} {gameState.ecosystem.seasonTitle}):</span>
              <span>{gameState.ecosystem.seasonalMigrationActive ? 'Migração Ativa' : 'Estável'}</span>
            </div>
            <div className="flex justify-between text-orange-300">
              <span>Solo Médio / Fogos / Matilhas / Def:</span>
              <span>
                {gameState.ecosystem.soilFertilityAvg}% / {gameState.ecosystem.activeFiresCount} /{' '}
                {gameState.ecosystem.packsHuntingCount} / {gameState.ecosystem.defendingParentsCount}
              </span>
            </div>
            <div className="flex justify-between text-lime-300">
              <span>Doentes (Surtos) / Extinções:</span>
              <span>
                {gameState.ecosystem.diseasedAnimalsCount} ({gameState.ecosystem.diseaseOutbreaksCount}) /{' '}
                {gameState.ecosystem.extinctSpeciesCount}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 2. Top Bar HUD */}
      
      {/* 2. Top-Left: Vitais Retrô Arrastáveis (Vida / Fome) + Gaveta Colapsável */}
      <DraggableHudWidget
        widgetId="vitals"
        label={t('hud.dragVitals')}
        anchorClassName="absolute top-3 left-3 z-10"
        position={hudLayout.vitals}
        hudLocked={gameSettings.hudLocked}
        hudScaleFactor={getHudScaleFactor(gameSettings.hudScale)}
        scaleOrigin="top left"
        highContrast={gameSettings.highContrastHud}
        onPositionChange={handleHudPositionChange}
      >
        <div className="flex flex-col gap-1.5 w-56">
          <div className={`${gameSettings.highContrastHud ? 'rpg-retro-panel-hc' : 'rpg-retro-panel'} p-2.5 space-y-2`}>
            <div className="flex items-center justify-between text-[11px] font-semibold text-neutral-200">
              <span className="font-pixel text-[10px] tabular-nums text-amber-300">
                {t('hud.levelShort')} {gameState.survival.level}
              </span>
              <button
                onClick={() => setShowExtendedVitals((v) => !v)}
                className="rpg-retro-btn flex items-center gap-1 px-1.5 py-0.5 text-[10px] text-neutral-200 hover:text-amber-200 cursor-pointer"
                title="Expandir ou recolher detalhes de status, bioma e carteira [U]"
              >
                <span>{showExtendedVitals ? t('hud.hide') : t('hud.details')}</span>
                {showExtendedVitals ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            </div>

            {/* 1. Vida */}
            <div className="space-y-0.5 text-[10px]">
              <div className="flex justify-between font-semibold text-rose-300">
                <span className="flex items-center gap-1">
                  <Heart className="w-2.5 h-2.5 text-rose-500 fill-rose-500" />
                  <span>{t('hud.hp')}</span>
                </span>
                <span className="font-mono tabular-nums">{gameState.survival.hp} / {gameState.survival.maxHp}</span>
              </div>
              <div className="w-full h-2 bg-[#06080f] overflow-hidden border border-rose-900">
                <div
                  className="h-full bg-gradient-to-r from-rose-700 to-red-500 transition-all duration-150"
                  style={{ width: `${Math.max(0, Math.min(100, (gameState.survival.hp / gameState.survival.maxHp) * 100))}%` }}
                />
              </div>
            </div>

            {/* 2. Fome */}
            <div className="space-y-0.5 text-[10px]">
              <div className="flex justify-between font-semibold text-amber-300">
                <span className="flex items-center gap-1">
                  <Flame className="w-2.5 h-2.5 text-amber-500" />
                  <span>{t('hud.hunger')}</span>
                </span>
                <span className="font-mono tabular-nums">{gameState.survival.hunger}%</span>
              </div>
              <div className="w-full h-1.5 bg-[#06080f] overflow-hidden border border-amber-900">
                <div className="h-full bg-amber-500 transition-all duration-150" style={{ width: `${gameState.survival.hunger}%` }} />
              </div>
            </div>

            {/* 3. Oxigênio (O2 — Patch 5.2 B.5: Alinhamento preciso da barra de O2 com indicadores de Bolsão de Ar) */}
            {(() => {
              const o2 = gameState.survival.oxygen ?? 100;
              const maxO2 = Math.max(1, gameState.survival.maxOxygen ?? 100);
              const o2Pct = Math.max(0, Math.min(100, (o2 / maxO2) * 100));
              const inDungeon = (gameState.dungeonFloor ?? 0) > 0;
              const isLowO2 = inDungeon && !gameState.inAirPocket && o2Pct < 30;
              const nearAp = inDungeon ? gameState.nearestAirPocket : null;
              let apDirArrow = '•';
              if (nearAp && !gameState.inAirPocket) {
                const ang = Math.atan2(nearAp.dy, nearAp.dx);
                const oct = Math.round((ang / (Math.PI / 4) + 8) % 8);
                apDirArrow = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'][oct] || '•';
              }
              return (
                <div className="space-y-1 text-[10px]">
                  <div className="flex items-center justify-between gap-1.5 font-semibold text-cyan-300 leading-none">
                    <span className="inline-flex items-center gap-1 min-w-0">
                      <Wind className="w-2.5 h-2.5 text-cyan-400 shrink-0" />
                      <span className="truncate">{t('hud.oxygen')} (O₂)</span>
                      {!inDungeon ? (
                        <span className="text-[9px] text-emerald-400/90 font-semibold shrink-0">Superfície</span>
                      ) : isLowO2 ? (
                        <span className="text-[9px] text-rose-400 font-bold shrink-0 animate-pulse">
                          {o2 <= 0 ? 'ASFIXIA!' : 'O₂ < 30%'}
                        </span>
                      ) : (
                        <span
                          className="text-[9px] font-mono text-cyan-400/80 shrink-0 tabular-nums"
                          title="Taxa de drenagem de O₂ escalada pela profundidade atual"
                        >
                          ×{(gameState.oxygenDrainMult ?? 1).toFixed(2)}
                        </span>
                      )}
                    </span>
                    <span className="font-mono tabular-nums shrink-0 text-right">
                      {Math.round(o2)} / {maxO2}
                    </span>
                  </div>
                  <div className="relative w-full h-2 bg-[#06080f] overflow-hidden border border-cyan-900">
                    <div
                      className={`h-full transition-all duration-150 ${
                        gameState.inAirPocket
                          ? 'bg-gradient-to-r from-emerald-500 to-cyan-300'
                          : isLowO2
                          ? 'bg-gradient-to-r from-rose-700 to-rose-500'
                          : 'bg-gradient-to-r from-cyan-600 to-sky-400'
                      }`}
                      style={{ width: `${o2Pct}%` }}
                    />
                    {/* Marcador alinhado do limiar crítico de 30% O2 */}
                    {inDungeon && (
                      <div
                        className="absolute top-0 bottom-0 w-[1px] bg-rose-400/75 pointer-events-none"
                        style={{ left: '30%' }}
                        title="Limiar de hipóxia (30% O₂)"
                      />
                    )}
                  </div>
                  {inDungeon && (
                    <div className="flex items-center justify-between gap-1 text-[9px] leading-none pt-0.5">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          gameState.inAirPocket ? 'text-emerald-300' : 'text-sky-300/90'
                        }`}
                        title="Bolsões de Ar recarregam 100% do O₂ no andar"
                      >
                        <span>🫧</span>
                        <span>
                          {gameState.inAirPocket
                            ? 'Bolsão Ativo · 100% O₂'
                            : nearAp
                            ? `Bolsão ${apDirArrow} ${Math.round(nearAp.dist)}m`
                            : 'Sem bolsão próximo'}
                        </span>
                      </span>
                      {nearAp && (
                        <span className="font-mono tabular-nums text-cyan-400/80">
                          {nearAp.totalOnFloor} no andar
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* C.4 + Patch 5.2 A.4: Barra de Peso (Palworld) — Overencumbered (-80% vel., sem pulo/escalada) */}
            {(() => {
              const curW = gameState.currentWeight || 0;
              const maxW = Math.max(1, gameState.maxWeight || 60);
              const wPct = Math.min(100, (curW / maxW) * 100);
              const isFullWeight = gameState.isOverweight || curW > maxW;
              const isHeavyWeight = !isFullWeight && wPct >= 85;
              return (
                <div className="space-y-0.5 pt-1 border-t border-slate-800/80">
                  <div className={`flex justify-between font-semibold ${isFullWeight ? 'text-rose-300 animate-pulse' : isHeavyWeight ? 'text-amber-200' : 'text-slate-100'}`}>
                    <span className="flex items-center gap-1">
                      <span>⚖</span> Carga
                    </span>
                    <span className="font-mono tabular-nums">
                      {curW.toFixed(1)} / {maxW} kg
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-[#06080f] overflow-hidden border border-slate-500/80">
                    <div
                      className={`h-full transition-all duration-150 ${
                        isFullWeight
                          ? 'bg-rose-400 animate-pulse'
                          : isHeavyWeight
                          ? 'bg-amber-200'
                          : 'bg-white'
                      }`}
                      style={{ width: `${wPct}%` }}
                    />
                  </div>
                  {isFullWeight && (
                    <div className="text-[9px] text-rose-300 font-bold tracking-tight">
                      ⚖ SOBRECARREGADO — -80% vel., sem pulo/escalada [I].
                    </div>
                  )}
                </div>
              );
            })()}

            {!showExtendedVitals && gameState.activeWorldEvent?.isBlizzardActive && !gameState.insideHouseName && (
              <div className="text-[10px] text-cyan-300 font-semibold pt-1 border-t border-slate-800">
                Nevasca (-12°C): procure abrigo ou fogueira
              </div>
            )}
          </div>

          {showExtendedVitals && (
            <div className={`${gameSettings.highContrastHud ? 'rpg-retro-panel-hc' : 'rpg-retro-panel'} p-2.5 space-y-2 text-[10px]`}>
              {/* Mana & Estamina */}
              <div className="space-y-1.5">
                <div className="space-y-0.5">
                  <div className="flex justify-between font-semibold text-sky-300">
                    <span className="flex items-center gap-1"><Zap className="w-2.5 h-2.5 text-sky-400" /> {t('hud.mp')}</span>
                    <span className="font-mono tabular-nums">{gameState.survival.mp} / {gameState.survival.maxMp}</span>
                  </div>
                  <div className="w-full h-1.5 bg-[#06080f] overflow-hidden border border-sky-900">
                    <div
                      className="h-full bg-gradient-to-r from-sky-700 to-blue-500 transition-all duration-150"
                      style={{ width: `${(gameState.survival.mp / gameState.survival.maxMp) * 100}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-0.5">
                  <div className="flex justify-between font-semibold text-emerald-300">
                    <span className="flex items-center gap-1"><Zap className="w-2.5 h-2.5 text-emerald-400" /> {t('hud.stamina')}</span>
                    <span className="font-mono tabular-nums">{gameState.survival.stamina} / {gameState.survival.maxStamina}</span>
                  </div>
                  <div className="w-full h-1.5 bg-[#06080f] overflow-hidden border border-emerald-900">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-600 to-green-400 transition-all duration-150"
                      style={{ width: `${(gameState.survival.stamina / gameState.survival.maxStamina) * 100}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Região, Zona, Temperatura & Bioma */}
              <div className="pt-1.5 border-t border-slate-800 space-y-1 text-neutral-300">
                <div className="flex items-center justify-between">
                  <span className={gameState.isSafeZone ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'}>
                    {gameState.isSafeZone ? t('hud.safeZone') : t('hud.wildlands')}
                  </span>
                  <span className={`font-mono tabular-nums font-bold ${gameState.survival.temperature < 15 ? 'text-cyan-400' : 'text-amber-400'}`}>
                    {gameState.survival.temperature}°C
                  </span>
                </div>
                {gameState.currentBiome && (
                  <div className="text-neutral-400 truncate" title={gameState.currentBiome.hazardText}>
                    {gameState.currentBiome.name} ·{' '}
                    {(gameState.dungeonFloor ?? 0) > 0 && gameState.activeVerticalChamber
                      ? `Prof. ${gameState.activeVerticalChamber.depthMeters}m`
                      : `Z=${gameState.playerZ}${gameState.playerBuildingFloor > 0 ? `.${gameState.playerBuildingFloor}` : ''}`}
                  </div>
                )}
                {gameState.activeBuildingName && gameState.playerBuildingFloor > 0 && (
                  <div className="text-amber-300 truncate">
                    🏢 {gameState.activeBuildingName} ({gameState.playerBuildingFloor + 1}º Andar)
                  </div>
                )}
                {gameState.onRoad && (
                  <div className="text-amber-200/90 text-[10px] flex items-center justify-between">
                    <span>🛤 Em Estrada ({gameState.roadTier || 'road'})</span>
                    <span className="text-emerald-400">-62% emboscada</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-sky-300/90">
                  <span>{gameState.weather.icon} {gameState.weather.label}</span>
                  <span className="font-mono text-[9px] text-neutral-400">
                    {gameState.weather.isShelteredUnderground ? 'Subsolo' : `${gameState.weather.remainingSec}s`}
                  </span>
                </div>
                {gameState.insideHouseName && (
                  <div className="text-indigo-300 truncate">
                    Abrigo: {gameState.insideHouseName}
                  </div>
                )}
                {gameState.dungeonFloor === 0 && gameState.nearestWellCoords && (
                  <div className="text-purple-300 text-[10px] flex items-center justify-between pt-0.5 border-t border-slate-800/70">
                    <span className="truncate">🕳 {gameState.nearestWellCoords.name}</span>
                    <span className="font-mono shrink-0">
                      ({gameState.nearestWellCoords.x},{gameState.nearestWellCoords.y}) · {gameState.nearestWellCoords.distance}m
                    </span>
                  </div>
                )}
              </div>

              {/* Carteira O/P/C */}
              <div className="pt-1.5 border-t border-slate-800 flex items-center justify-between font-mono tabular-nums">
                <span className="font-ui text-neutral-400">{t('hud.wallet')}</span>
                <span className="text-neutral-200 font-semibold">
                  <span className="text-yellow-400">{gameState.wallet?.gold ?? 0}o</span>{' · '}
                  <span className="text-slate-300">{gameState.wallet?.silver ?? 0}p</span>{' · '}
                  <span className="text-amber-500">{gameState.wallet?.copper ?? 0}c</span>
                </span>
              </div>

              {/* Perfil Rápido: Tempo de Jogo · Mortes · Facção Favorita */}
              <div className="pt-1.5 border-t border-slate-800 space-y-1 text-[10px]">
                <div className="flex items-center justify-between font-mono tabular-nums text-slate-300">
                  <span className="flex items-center gap-1 text-slate-400">
                    <Clock className="w-2.5 h-2.5 text-cyan-400" />
                    <span>{formatPlaytime(gameState.playtimeSec)}</span>
                  </span>
                  <span className="flex items-center gap-1 text-rose-300">
                    <Skull className="w-2.5 h-2.5 text-rose-400" />
                    <span>{gameState.deathCount}</span>
                  </span>
                </div>
                {gameState.favoriteFaction && (
                  <div className="flex items-center justify-between text-amber-200 truncate">
                    <span className="text-slate-400 shrink-0 mr-1">{t('profile.favoriteFaction')}:</span>
                    <span className="truncate font-semibold">
                      {gameState.favoriteFaction.icon} {gameState.favoriteFaction.shortName}
                    </span>
                  </div>
                )}
              </div>

              {/* Juramento / Tutorial */}
              {gameState.tutorial && (
                <button
                  onClick={() => engineRef.current?.openTutorialModal()}
                  className="w-full pt-1.5 border-t border-slate-800 flex items-center justify-between text-left text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  <span>
                    {gameState.tutorial.status === 'active' && `Treinamento (${gameState.tutorial.completedCount}/5)`}
                    {gameState.tutorial.status === 'completed' && 'Juramento Ativo (+15 HP)'}
                    {gameState.tutorial.status === 'skipped' && 'Temerário (-10 HP)'}
                    {gameState.tutorial.status === 'redeemed' && 'Redimido (+15 HP)'}
                  </span>
                  <span className="text-neutral-500">[?]</span>
                </button>
              )}

              {/* Evento Mundial Ativo */}
              {gameState.activeWorldEvent && (
                <div className="pt-1.5 border-t border-slate-800 space-y-0.5 text-amber-200">
                  <div className="flex items-center justify-between font-semibold gap-1">
                    <span className="truncate">
                      {gameState.activeWorldEvent.type === 'rift_event' && gameState.activeWorldEvent.rift
                        ? gameState.activeWorldEvent.rift.phase === 'chest_ready'
                          ? '🎁 Baú da Fenda'
                          : `🌀 Fenda (W${Math.max(1, gameState.activeWorldEvent.rift.currentWave)}/${gameState.activeWorldEvent.rift.totalWaves})`
                        : gameState.activeWorldEvent.title}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">
                      {gameState.activeWorldEvent.remainingSec >= 60
                        ? `${Math.floor(gameState.activeWorldEvent.remainingSec / 60)}:${String(
                            gameState.activeWorldEvent.remainingSec % 60
                          ).padStart(2, '0')}`
                        : `${gameState.activeWorldEvent.remainingSec}s`}
                    </span>
                  </div>
                  <div className="font-mono tabular-nums text-sky-300">
                    [{gameState.activeWorldEvent.tileX}, {gameState.activeWorldEvent.tileY}] ·{' '}
                    {(gameState.activeWorldEvent.dungeonFloor ?? 0) === gameState.dungeonFloor &&
                    (gameState.activeWorldEvent.wellId ?? null) === (gameState.activeWellId ?? null)
                      ? `${Math.round(
                          Math.hypot(
                            gameState.playerX - gameState.activeWorldEvent.tileX,
                            gameState.playerY - gameState.activeWorldEvent.tileY
                          )
                        )} tiles`
                      : gameState.activeWorldEvent.rift?.locationLabel || 'Outra camada'}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </DraggableHudWidget>

      {/* 3. Top-Right: Barra Retrô Compacta (Dia / Clima / Travar HUD / Pausa ESC) + Radar & Missões Arrastável */}
      <DraggableHudWidget
        widgetId="minimap"
        label={t('hud.dragWorld')}
        anchorClassName="absolute top-3 right-3 z-10"
        position={hudLayout.minimap}
        hudLocked={gameSettings.hudLocked}
        hudScaleFactor={getHudScaleFactor(gameSettings.hudScale)}
        scaleOrigin="top right"
        highContrast={gameSettings.highContrastHud}
        onPositionChange={handleHudPositionChange}
      >
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => updateGameSettings({ hudLocked: !gameSettings.hudLocked })}
              className={`rpg-retro-btn px-2 py-1.5 text-[10px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                !gameSettings.hudLocked ? 'border-amber-400 text-amber-200' : 'text-slate-300'
              }`}
              title={gameSettings.hudLocked ? t('hud.unlockHud') : t('hud.lockHud')}
            >
              {gameSettings.hudLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3 text-amber-400" />}
              <span className="hidden sm:inline">{gameSettings.hudLocked ? t('hud.lockHud') : t('hud.unlockHud')}</span>
            </button>

            <button
              onClick={openPauseMenu}
              className="rpg-retro-btn px-2 py-1.5 text-[10px] font-semibold text-amber-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
              title={`${t('hud.pauseBtn')} [ESC]`}
            >
              <Pause className="w-3 h-3 text-amber-400" />
              <span className="hidden sm:inline">[ESC]</span>
            </button>

            <button
              onClick={() => setShowWorldDrawer((v) => !v)}
              className={`${gameSettings.highContrastHud ? 'rpg-retro-panel-hc' : 'rpg-retro-panel'} px-2.5 py-1.5 text-[11px] font-medium text-neutral-100 flex items-center gap-2 cursor-pointer whitespace-nowrap hover:border-amber-400`}
              title="Expandir ou recolher Radar, Relógio e Missões [U]"
            >
              {renderPeriodIcon()}
              <span className="font-mono tabular-nums text-amber-300 font-semibold">{t('hud.day')} {gameState.dayCount || 1}</span>
              <span className="text-neutral-500" aria-hidden="true">·</span>
              <span className="text-neutral-200">{gameState.periodName}</span>
              <span className="text-neutral-500" aria-hidden="true">·</span>
              <span title={`Clima: ${gameState.weather.label}`}>{gameState.weather.icon}</span>
              {gameState.quests.some((q) => q.status === 'completed') && (
                <span className="text-amber-400 font-bold" title="Recompensa de missão disponível">!</span>
              )}
              {showWorldDrawer ? <ChevronUp className="w-3.5 h-3.5 text-neutral-400" /> : <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />}
            </button>
          </div>

          {showWorldDrawer && (
            <div className="flex flex-col items-end gap-1.5">
              {/* Minimapa */}
              <div
                onClick={() => {
                  engineRef.current?.markTutorialStep('step_move');
                  setActiveModal('map');
                }}
                className={`${gameSettings.highContrastHud ? 'rpg-retro-panel-hc' : 'rpg-retro-panel'} relative overflow-hidden cursor-pointer group hover:border-amber-400 transition-colors`}
                title="Clique ou pressione [M] para abrir o Mapa Cartográfico"
              >
                <canvas ref={minimapCanvasRef} width={140} height={140} className="w-[140px] h-[140px] block" />
                <div className="absolute bottom-0 inset-x-0 bg-[#070a12]/90 py-0.5 px-1.5 flex items-center justify-between text-[9px] font-mono tabular-nums text-neutral-300 border-t border-slate-800">
                  <span className="text-amber-300">
                    {gameState.playerX},{gameState.playerY}
                    {(gameState.playerZ !== 0 || gameState.playerBuildingFloor > 0)
                      ? ` Z${gameState.playerZ}${gameState.playerBuildingFloor > 0 ? `.${gameState.playerBuildingFloor}` : ''}`
                      : ''}
                  </span>
                  <span className="text-[8px] text-neutral-400 group-hover:text-amber-200">{t('hud.mapHint')}</span>
                </div>
              </div>

            {renderMode === '2.5d' && (
              (gameState.dungeonFloor ?? 0) > 0 ? (
                <div className={`${gameSettings.highContrastHud ? 'rpg-retro-panel-hc' : 'rpg-retro-panel'} w-[180px] px-2 py-1.5 flex items-center justify-between gap-1 text-[10px] text-cyan-200`}>
                  <span className="flex items-center gap-1 font-semibold">
                    <Lock className="w-3 h-3 text-cyan-400" />
                    {t('hud.fixedZoomLateral')}
                  </span>
                  <span className="font-mono tabular-nums text-[9px] text-neutral-400">Lerp</span>
                </div>
              ) : (
                <div className={`${gameSettings.highContrastHud ? 'rpg-retro-panel-hc' : 'rpg-retro-panel'} w-[180px] px-2 py-1.5 flex items-center justify-between gap-1 text-[10px] text-neutral-300`}>
                  <div className="flex items-center gap-0.5">
                    <button
                      onClick={() => rotate25dCamera(-1)}
                      className="rpg-retro-btn p-1 text-neutral-200 cursor-pointer"
                      title="Girar câmera -45° ([)"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => rotate25dCamera(1)}
                      className="rpg-retro-btn p-1 text-neutral-200 cursor-pointer"
                      title="Girar câmera +45° (])"
                    >
                      <RotateCw className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => adjust25dZoom(-0.12)}
                      className="rpg-retro-btn p-1 text-neutral-200 cursor-pointer"
                      title="Afastar zoom (-)"
                    >
                      <ZoomOut className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => adjust25dZoom(0.12)}
                      className="rpg-retro-btn p-1 text-neutral-200 cursor-pointer"
                      title="Aproximar zoom (+)"
                    >
                      <ZoomIn className="w-3 h-3" />
                    </button>
                  </div>
                  <button
                    onClick={() => {
                      reset25dCamera();
                      showToast('Câmera 2.5D restaurada (0° / 100%).');
                    }}
                    className="rpg-retro-btn px-1.5 py-0.5 text-[9px] font-mono tabular-nums text-amber-300 cursor-pointer"
                    title={t('settings.resetCamera')}
                  >
                    {render25dConfig.cameraYawStep * 45}°·{Math.round(render25dConfig.cameraZoom * 100)}%
                  </button>
                </div>
              )
            )}

            {/* Rastreador de Missão */}
            {(() => {
              const active = gameState.activeQuest;
              const completedCount = gameState.quests.filter((q) => q.status === 'completed' || q.status === 'claimed').length;
              const hasRewardToClaim = active?.state.status === 'completed';

              return (
                <div className={`${gameSettings.highContrastHud ? 'rpg-retro-panel-hc' : 'rpg-retro-panel'} w-[180px] p-2 text-xs space-y-1.5`}>
                  <div className="flex items-center justify-between border-b border-slate-800 pb-1">
                    <span className="text-[10px] font-bold text-amber-300">{t('hud.activeQuest')}</span>
                    <span className="text-[9px] font-mono text-neutral-400">🪵 Mural [E]</span>
                  </div>

                  {active ? (
                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold text-neutral-100 truncate" title={active.def.title}>
                        {active.def.title}
                      </div>
                      <div className="space-y-0.5">
                        {active.state.objectives.map((obj) => (
                          <div key={obj.id} className="text-[9px] flex items-center justify-between font-mono tabular-nums">
                            <span className={`truncate max-w-[125px] ${obj.completed ? 'text-emerald-400 line-through' : 'text-neutral-300'}`} title={obj.description}>
                              {obj.completed ? '✓ ' : '· '}{obj.description}
                            </span>
                            <span className={obj.completed ? 'text-emerald-400 font-bold' : 'text-neutral-400'}>
                              {obj.current}/{obj.required}
                            </span>
                          </div>
                        ))}
                      </div>
                      {hasRewardToClaim && (
                        <button
                          onClick={() => {
                            if (engineRef.current) {
                              const res = engineRef.current.claimQuestReward(active.def.id);
                              showToast(res.message);
                            }
                          }}
                          className="w-full py-1 bg-amber-500 hover:bg-amber-400 text-black font-bold text-[10px] cursor-pointer"
                        >
                          {t('hud.claimReward')}
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="text-[10px] text-neutral-400 py-1">
                      {t('hud.noQuest')}
                    </div>
                  )}

                  <div className="pt-1 border-t border-slate-800 flex justify-between text-[9px] text-neutral-400 font-mono tabular-nums">
                    <span>{t('hud.progress')}</span>
                    <span className="text-amber-300">{completedCount}/{INITIAL_QUESTS.length}</span>
                  </div>
                </div>
              );
            })()}

            {/* Tracker de Caravana Ativa */}
            {gameState.caravan && (() => {
              const c = gameState.caravan;
              const dist = engineRef.current?.caravanManager.getDistanceToDestination(
                gameState.playerX,
                gameState.playerY,
                gameState.playerZ,
                gameState.dungeonFloor,
                gameState.activeWellId
              ) ?? 0;
              const canDeliver = engineRef.current?.caravanManager.canDeliver(
                gameState.playerX,
                gameState.playerY,
                gameState.playerZ,
                gameState.dungeonFloor,
                gameState.activeWellId
              ) ?? false;

              return (
                <div className={`${gameSettings.highContrastHud ? 'rpg-retro-panel-hc' : 'rpg-retro-panel'} w-[180px] p-2 border-amber-700/70 space-y-1 text-[10px]`}>
                  <div className="flex items-center justify-between text-amber-300 font-bold">
                    <span className="truncate">{t('hud.caravan')}</span>
                    <span className="font-mono tabular-nums">{c.cargoHealth}%</span>
                  </div>
                  <div className="text-neutral-300 truncate">{c.contract.destinationName}</div>
                  {c.contract.destDungeonFloor ? (
                    <div className="text-[9px] font-mono text-purple-300 truncate">
                      🕳 O Poço · {t('slots.floor')} {c.contract.destDungeonFloor}
                    </div>
                  ) : null}
                  <div className="font-mono tabular-nums text-neutral-400">
                    {canDeliver
                      ? t('hud.readyToDeliver')
                      : c.contract.destDungeonFloor && gameState.dungeonFloor !== c.contract.destDungeonFloor
                      ? `${t('slots.floor')} ${c.contract.destDungeonFloor}`
                      : `${dist} tiles`}
                  </div>
                  {canDeliver && (
                    <button
                      onClick={() => engineRef.current?.deliverCaravanContract()}
                      className="w-full py-1 bg-emerald-500 hover:bg-emerald-400 text-black font-bold cursor-pointer"
                    >
                      {t('hud.readyToDeliver')}
                    </button>
                  )}
                </div>
              );
            })()}

            {/* Escolta de Mercenários Ativos (D.5) */}
            {gameState.mercenaries.some((m) => m.hired) && (
              <div className={`${gameSettings.highContrastHud ? 'rpg-retro-panel-hc' : 'rpg-retro-panel'} w-[180px] p-2 border-sky-700/70 space-y-1.5 text-[10px]`}>
                <div className="flex items-center justify-between text-sky-300 font-bold border-b border-slate-800 pb-0.5">
                  <span>⚔ Mercenários</span>
                  <span className="font-mono tabular-nums text-[9px] text-slate-400">
                    {gameState.mercenaries.filter((m) => m.hired).length}/2
                  </span>
                </div>
                {gameState.mercenaries
                  .filter((m) => m.hired)
                  .map((m) => {
                    const pct = Math.max(0, Math.min(100, Math.round((m.hp / Math.max(1, m.maxHp)) * 100)));
                    return (
                      <div key={m.id} className="space-y-0.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate font-semibold text-slate-100">
                            {m.emitsCaveLight ? '🔦 ' : ''}{m.name.split(' ')[0]}
                          </span>
                          <span className={`font-mono tabular-nums text-[9px] ${m.incapacitated ? 'text-rose-400' : 'text-sky-300'}`}>
                            {m.incapacitated ? 'KO' : `${m.hp}/${m.maxHp}`}
                          </span>
                        </div>
                        <div className="w-full h-1 bg-[#06080f] overflow-hidden">
                          <div className={`h-full ${m.incapacitated ? 'bg-rose-600' : 'bg-sky-400'}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
            </div>
          )}

          {/* Target HUD contextual (sempre aparece ao travar alvo em combate) */}
          {gameState.targetMob && (
            <div className="rpg-retro-panel flex items-center gap-2 p-2 border-rose-700 w-[180px]">
              <Crosshair className="w-3.5 h-3.5 text-rose-500 shrink-0" />
              <div className="flex flex-col flex-1 min-w-0">
                <div className="flex justify-between text-[10px] font-bold text-rose-200">
                  <span className="truncate">{gameState.targetMob.name}</span>
                  <span className="font-mono tabular-nums text-[9px] text-rose-300 shrink-0">
                    {gameState.targetMob.hp}/{gameState.targetMob.maxHp}
                  </span>
                </div>
                <div className="w-full h-1 bg-[#06080f] overflow-hidden mt-0.5">
                  <div className="h-full bg-rose-600" style={{ width: `${(gameState.targetMob.hp / gameState.targetMob.maxHp) * 100}%` }} />
                </div>
              </div>
              <button onClick={() => engineRef.current?.combatManager.setTarget(null)} className="text-neutral-400 hover:text-white p-0.5 cursor-pointer">
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      </DraggableHudWidget>

      {/* 5. Prompt de Ação Contextual */}
      {gameState.interactionPrompt && (
        <div className="absolute bottom-22 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-lg bg-neutral-950/92 border border-amber-500/80 shadow-xl z-20 flex items-center gap-2 pointer-events-auto">
          <span className="text-xs font-bold text-amber-200 pointer-events-none">{gameState.interactionPrompt.actionText}</span>
        </div>
      )}

      {/* 6. Console de Log Recolhível & Arrastável */}
      <DraggableHudWidget
        widgetId="log"
        label={t('hud.dragLog')}
        anchorClassName="absolute bottom-3 left-3 z-10"
        position={hudLayout.log}
        hudLocked={gameSettings.hudLocked}
        hudScaleFactor={getHudScaleFactor(gameSettings.hudScale)}
        scaleOrigin="bottom left"
        highContrast={gameSettings.highContrastHud}
        onPositionChange={handleHudPositionChange}
      >
        {isLogCollapsed ? (
          <button
            onClick={() => setIsLogCollapsed(false)}
            className={`${gameSettings.highContrastHud ? 'rpg-retro-panel-hc' : 'rpg-retro-panel'} px-2.5 py-1.5 text-[11px] font-medium text-neutral-200 hover:text-amber-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap`}
            title="Expandir Console de Eventos"
          >
            <span>{t('hud.events')}</span>
            <ChevronUp className="w-3.5 h-3.5 text-neutral-400" />
          </button>
        ) : (
          <div className={`${gameSettings.highContrastHud ? 'rpg-retro-panel-hc' : 'rpg-retro-panel'} w-80 h-36 flex flex-col text-[11px]`}>
            <div className="px-2.5 py-1 border-b border-slate-800 flex items-center justify-between text-neutral-400">
              <span className="font-semibold text-neutral-200 text-[10px]">
                {t('hud.events')} · <span className="font-mono tabular-nums text-amber-300">{gameState.fps} FPS</span>
              </span>
              <button
                onClick={() => setIsLogCollapsed(true)}
                className="text-neutral-400 hover:text-white p-0.5 cursor-pointer"
                title="Recolher Eventos"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>
            <div ref={logScrollRef} className="flex-1 overflow-y-auto p-2 space-y-1 font-mono text-[10px] leading-tight select-text">
              {logs.map((log) => {
                let textColor = 'text-neutral-300';
                if (log.type === 'combat') textColor = 'text-amber-300';
                else if (log.type === 'harvest') textColor = 'text-emerald-300';
                else if (log.type === 'death') textColor = 'text-rose-400 font-bold';
                return (
                  <div key={log.id} className="flex items-start gap-1">
                    <span className="text-neutral-500 shrink-0">[{log.time}]</span>
                    <span className={textColor}>{log.text}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </DraggableHudWidget>

      {/* 7. Bottom-Center: Hotbar Principal Retrô & Arrastável + Menus & Skills Colapsáveis */}
      <DraggableHudWidget
        widgetId="hotbar"
        label={t('hud.dragHotbar')}
        anchorClassName="absolute bottom-3 left-1/2 -translate-x-1/2 z-10"
        position={hudLayout.hotbar}
        hudLocked={gameSettings.hudLocked}
        hudScaleFactor={getHudScaleFactor(gameSettings.hudScale)}
        scaleOrigin="bottom center"
        highContrast={gameSettings.highContrastHud}
        onPositionChange={handleHudPositionChange}
      >
        <footer className="flex flex-col items-center gap-2 pointer-events-none">
          {/* Gaveta de Menu Organizada */}
          {showMenuDrawer && (
            <div className={`${gameSettings.highContrastHud ? 'rpg-retro-panel-hc' : 'rpg-retro-panel'} pointer-events-auto p-2.5 grid grid-cols-3 sm:grid-cols-4 gap-1.5 w-[360px] text-xs`}>
              {[
                { label: t('hud.menuBackpack'), key: 'I', action: () => setActiveModal('inventory') },
                { label: t('hud.menuCharacter'), key: 'C', action: () => setActiveModal('character') },
                { label: t('hud.menuSkillTree'), key: 'N', action: () => setActiveModal('skilltree') },
                { label: t('hud.menuCrafting'), key: 'K', action: () => setActiveModal('crafting') },
                { label: t('hud.menuBuilding'), key: 'B', action: () => setActiveModal('building') },
                { label: t('hud.menuMap'), key: 'M', action: () => { engineRef.current?.markTutorialStep('step_move'); setActiveModal('map'); } },
                { label: t('hud.menuShop'), key: 'L', action: () => setActiveModal('shop') },
                { label: t('hud.menuHousing'), key: 'H', action: () => setActiveModal('housing') },
                { label: t('hud.menuTutorial'), key: '?', action: () => engineRef.current?.openTutorialModal() },
                { label: t('hud.menuEditor'), key: 'F1', action: () => setActiveModal('editor') },
              ].map((item) => (
                <button
                  key={item.key}
                  onClick={() => {
                    setShowMenuDrawer(false);
                    item.action();
                  }}
                  className="rpg-retro-btn px-2 py-1.5 flex items-center justify-between text-[11px] text-neutral-100 cursor-pointer whitespace-nowrap"
                >
                  <span className="truncate">{item.label}</span>
                  <span className="text-[9px] font-mono text-amber-400 ml-1">{item.key}</span>
                </button>
              ))}
            <button
              onClick={() => {
                const nextMode: RenderMode = renderMode === '2d' ? '2.5d' : '2d';
                setStoredRenderMode(nextMode);
                setRenderMode(nextMode);
                setShowMenuDrawer(false);
                showToast(
                  nextMode === '2.5d'
                    ? 'Modo 2.5D Three.js ativado (câmera orthographic + terreno 3D).'
                    : 'Modo 2D clássico selecionado.'
                );
              }}
              className="col-span-3 sm:col-span-4 px-2 py-1 rounded bg-neutral-900 hover:bg-neutral-800 border border-amber-500/40 flex items-center justify-between gap-1.5 text-[11px] text-amber-200 cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  Renderizador: {renderMode.toUpperCase()}
                  {gameState.requestedRenderMode !== gameState.activeRenderMode ? ' (fallback 2D)' : ''}
                </span>
              </span>
              <span className="text-[9px] font-mono text-amber-400">Trocar → {renderMode === '2d' ? '2.5D' : '2D'}</span>
            </button>
            {renderMode === '2.5d' && (
              <div className="col-span-3 sm:col-span-4 p-1.5 rounded bg-neutral-900 border border-neutral-800 space-y-1.5 text-[10px] text-neutral-300">
                <div className="flex items-center justify-between gap-1.5">
                  <span>Distância 2.5D:</span>
                  <div className="flex items-center gap-1">
                    {[
                      { r: 1, label: 'Curta' },
                      { r: 2, label: 'Média' },
                      { r: 3, label: 'Longa' },
                    ].map((opt) => (
                      <button
                        key={opt.r}
                        onClick={() => {
                          updateRender25dConfig({ sectorRadius: opt.r });
                          showToast(`Render distance 2.5D: ${opt.label}`);
                        }}
                        className={`px-1.5 py-0.5 rounded font-mono cursor-pointer border ${
                          render25dConfig.sectorRadius === opt.r
                            ? 'bg-amber-600/30 border-amber-500 text-amber-200 font-bold'
                            : 'bg-neutral-950 border-neutral-700 text-neutral-400 hover:text-neutral-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <button
                    onClick={() => {
                      const next = updateRender25dConfig({ shadowsEnabled: !render25dConfig.shadowsEnabled });
                      showToast(`Sombras 2.5D: ${next.shadowsEnabled ? 'Ativadas' : 'Desativadas'}`);
                    }}
                    className={`px-1.5 py-1 rounded border font-mono cursor-pointer ${
                      render25dConfig.shadowsEnabled
                        ? 'bg-emerald-950/60 border-emerald-600/70 text-emerald-200 font-bold'
                        : 'bg-neutral-950 border-neutral-700 text-neutral-400'
                    }`}
                  >
                    Sombras: {render25dConfig.shadowsEnabled ? 'ON' : 'OFF'}
                  </button>
                  <button
                    onClick={() => {
                      const next = updateRender25dConfig({ bloomEnabled: !render25dConfig.bloomEnabled });
                      showToast(`Bloom 3D seletivo: ${next.bloomEnabled ? 'Ativado' : 'Desativado'}`);
                    }}
                    className={`px-1.5 py-1 rounded border font-mono cursor-pointer ${
                      render25dConfig.bloomEnabled
                        ? 'bg-amber-950/60 border-amber-500/70 text-amber-200 font-bold'
                        : 'bg-neutral-950 border-neutral-700 text-neutral-400'
                    }`}
                  >
                    Bloom: {render25dConfig.bloomEnabled ? 'ON' : 'OFF'}
                  </button>
                  <button
                    onClick={() => {
                      reset25dCamera();
                      showToast('Câmera 2.5D centralizada.');
                    }}
                    className="px-1.5 py-1 rounded border border-neutral-700 bg-neutral-950 hover:bg-neutral-800 text-neutral-200 font-mono cursor-pointer"
                  >
                    Reset Câm.
                  </button>
                </div>
              </div>
            )}
            <button
              onClick={() => {
                const nextMuted = !gameSettings.isMuted;
                updateGameSettings({ isMuted: nextMuted });
                showToast(nextMuted ? 'Áudio desativado' : 'Áudio ativado');
              }}
              className="col-span-3 sm:col-span-4 px-2 py-1 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 flex items-center justify-center gap-1.5 text-[11px] text-neutral-300 cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
              <span>{isMuted ? `${t('menu.audio')}: ${t('menu.muted')}` : `${t('menu.audio')}: ${t('menu.unmuted')}`}</span>
            </button>
            {gameState.hasLegacySaveBackup && (
              <button
                onClick={() => {
                  const ok = SaveManager.exportLegacySaveJSON();
                  showToast(ok ? 'Backup Legacy (Patch 2.0) exportado em JSON!' : 'Nenhum backup Legacy encontrado.');
                }}
                className="col-span-3 sm:col-span-4 px-2 py-1 rounded bg-neutral-900 hover:bg-neutral-800 border border-purple-700/60 flex items-center justify-center gap-1.5 text-[11px] text-purple-200 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-purple-400" />
                <span>Exportar Save Legacy (v6)</span>
              </button>
            )}
            <div className="col-span-3 sm:col-span-4 pt-1 border-t border-neutral-800 space-y-1.5">
              <input
                ref={saveImportInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    const txt = String(reader.result || '');
                    const res = engineRef.current?.importSave(txt);
                    if (res) {
                      showToast(res.message);
                      if (res.success) setShowMenuDrawer(false);
                    }
                  };
                  reader.readAsText(file);
                }}
              />
              <div className="grid grid-cols-2 gap-1">
                <button
                  onClick={() => {
                    engineRef.current?.exportSave();
                    showToast('Arquivo JSON v8 exportado!');
                  }}
                  className="px-1.5 py-1 rounded bg-sky-950/70 hover:bg-sky-900 border border-sky-700/70 flex items-center justify-center gap-1 text-[10px] font-semibold text-sky-200 cursor-pointer"
                  title="Exportar save completo (v8) em JSON"
                >
                  <Download className="w-3 h-3" />
                  <span>{t('hud.exportBtn')}</span>
                </button>
                <button
                  onClick={() => saveImportInputRef.current?.click()}
                  className="px-1.5 py-1 rounded bg-indigo-950/70 hover:bg-indigo-900 border border-indigo-700/70 flex items-center justify-center gap-1 text-[10px] font-semibold text-indigo-200 cursor-pointer"
                  title="Importar arquivo JSON v8 para restaurar mundo e andares"
                >
                  <Upload className="w-3 h-3" />
                  <span>{t('hud.importBtn')}</span>
                </button>
              </div>
              {(gameState.dungeonFloor ?? 0) > 0 && (
                <div className="px-2 py-1 rounded bg-amber-950/50 border border-amber-700/60 text-[10px] text-amber-200 text-center">
                  Save bloqueado em O Poço — volte à Vila da Borda.
                </div>
              )}
              <div className="grid grid-cols-2 gap-1">
                <button
                  onClick={() => {
                    if (!confirmResetDungeon) {
                      setConfirmResetDungeon(true);
                      setConfirmResetWorld(false);
                      return;
                    }
                    const res = engineRef.current?.resetDungeonProgress();
                    setConfirmResetDungeon(false);
                    if (res) showToast(res.message);
                  }}
                  onMouseLeave={() => setConfirmResetDungeon(false)}
                  className={`px-2 py-1 rounded border flex items-center justify-center gap-1 text-[10px] font-bold cursor-pointer transition ${
                    confirmResetDungeon
                      ? 'bg-purple-700 border-purple-300 text-white'
                      : 'bg-neutral-900 hover:bg-neutral-800 border-purple-700/60 text-purple-200'
                  }`}
                  title="Reinicia os 100 andares, pontes e pacificação de O Poço mantendo seu inventário e cidade"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{confirmResetDungeon ? t('hud.confirmResetWell') : t('hud.resetWell')}</span>
                </button>
                <button
                  onClick={() => {
                    if (!confirmResetWorld) {
                      setConfirmResetWorld(true);
                      setConfirmResetDungeon(false);
                      return;
                    }
                    engineRef.current?.resetWorld(true);
                    setConfirmResetWorld(false);
                    setShowMenuDrawer(false);
                    showToast('Novo mundo gerado! Save anterior preservado no Backup Legacy.');
                  }}
                  onMouseLeave={() => setConfirmResetWorld(false)}
                  className={`px-2 py-1 rounded border flex items-center justify-center gap-1 text-[10px] font-bold cursor-pointer transition ${
                    confirmResetWorld
                      ? 'bg-rose-700 border-rose-300 text-white'
                      : 'bg-neutral-900 hover:bg-neutral-800 border-rose-800/70 text-rose-300'
                  }`}
                  title="Gera uma nova seed e reseta todo o mundo (arquiva backup Legacy)"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{confirmResetWorld ? t('hud.confirmNewWorld') : t('hud.newWorld')}</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  onClick={() => {
                    setShowMenuDrawer(false);
                    setLeaderboardTab('ranking');
                  }}
                  className="px-2 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-amber-500/50 flex items-center justify-center gap-1 text-[11px] font-semibold text-amber-200 cursor-pointer"
                >
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  <span className="truncate">{t('leaderboard.tabRanking')}</span>
                </button>
                <button
                  onClick={() => {
                    setShowMenuDrawer(false);
                    setLeaderboardTab('achievements');
                  }}
                  className="px-2 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-cyan-500/50 flex items-center justify-center gap-1 text-[11px] font-semibold text-cyan-200 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="truncate">{t('achievements.title')}</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  onClick={() => {
                    setShowMenuDrawer(false);
                    engineRef.current?.setPaused(true);
                    setPauseModalView('settings');
                  }}
                  className="px-2 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-cyan-500/50 flex items-center justify-center gap-1 text-[11px] font-semibold text-cyan-200 cursor-pointer"
                >
                  <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{t('pause.settings')}</span>
                </button>
                {onReturnToMainMenu && (
                  <button
                    onClick={async () => {
                      const canSave = (engineRef.current?.player.dungeonFloor ?? 0) === 0;
                      if (canSave) {
                        engineRef.current?.saveGame();
                        if (authSession && activeSlotId) {
                          await syncFullSessionToCloud(authSession, activeSlotId).catch(() => {});
                        }
                      }
                      setShowMenuDrawer(false);
                      onReturnToMainMenu();
                    }}
                    className="px-2 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-amber-500/50 flex items-center justify-center gap-1 text-[11px] font-semibold text-amber-200 cursor-pointer"
                  >
                    <Home className="w-3.5 h-3.5 text-amber-400" />
                    <span>{t('pause.mainMenu')}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Gaveta Colapsável de Habilidades Ativas (1 a 6) */}
        {showSkillsDrawer && gameState.activeSkills && gameState.activeSkills.length > 0 && (
          <div className={`${gameSettings.highContrastHud ? 'rpg-retro-panel-hc' : 'rpg-retro-panel'} pointer-events-auto flex items-center gap-1.5 px-2 py-1.5`}>
            {gameState.activeSkills.map((skill) => {
              const isUnlocked = skill.isUnlocked;
              const isOnCooldown = skill.remainingCd > 0;
              const isSpecialShield = skill.id === 'shield_wall' && gameState.isShieldWallActive;

              return (
                <div
                  key={`${skill.slotIndex ?? skill.keyNumber}_${skill.id}`}
                  onClick={() => {
                    if (!isUnlocked) {
                      setActiveModal('skilltree');
                      showToast('Derrote Bosses para obter Skills e equipe-as nos slots [1–6] na Matriz 8x8 [N]!');
                      return;
                    }
                    engineRef.current?.castSkill(skill.keyNumber);
                  }}
                  className={`relative w-10 h-10 border flex flex-col items-center justify-between p-0.5 select-none transition-all ${
                    !isUnlocked
                      ? 'border-neutral-800 bg-neutral-950/90 opacity-55 hover:border-purple-500/60 cursor-pointer'
                      : isSpecialShield
                      ? 'border-cyan-400 bg-cyan-950/80 ring-1 ring-cyan-400 cursor-pointer'
                      : isOnCooldown
                      ? 'border-neutral-800 bg-black/70 opacity-80 cursor-pointer'
                      : 'border-neutral-700 bg-black/80 hover:border-amber-400 cursor-pointer'
                  }`}
                  title={
                    !isUnlocked
                      ? `Slot ${skill.keyNumber} vazio — Clique para abrir Matriz 8x8 & Skills de Boss [N]`
                      : `${skill.name} [${skill.keyNumber}]: ${skill.description}`
                  }
                >
                  <span className={`text-[8px] font-mono font-bold self-start px-0.5 leading-none ${isUnlocked ? 'text-amber-300' : 'text-neutral-500'}`}>
                    {skill.keyNumber}
                  </span>
                  <span className="text-xs leading-none -mt-1">{isUnlocked ? skill.icon : '👑'}</span>
                  <span className="text-[7px] font-mono text-neutral-400 leading-none truncate max-w-full">
                    {isUnlocked ? skill.costText : 'Boss'}
                  </span>
                  {isOnCooldown && isUnlocked && (
                    <div className="absolute inset-0 bg-black/85 flex items-center justify-center pointer-events-none">
                      <span className="font-mono font-extrabold text-[9px] text-amber-300">
                        {skill.remainingCd.toFixed(1)}s
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Hotbar Compacta Retrô + Toggles Colapsáveis */}
        <div className={`${gameSettings.highContrastHud ? 'rpg-retro-panel-hc' : 'rpg-retro-panel'} pointer-events-auto flex items-center gap-1.5 p-1.5`}>
          <button
            onClick={() => setShowSkillsDrawer((v) => !v)}
            className={`rpg-retro-btn h-11 px-2.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              showSkillsDrawer
                ? 'border-amber-400 text-amber-200'
                : 'text-neutral-200'
            }`}
            title="Mostrar ou recolher barra de habilidades [1–6]"
          >
            <span>{t('hud.skills')}</span>
            {showSkillsDrawer ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
          </button>

          {[0, 1, 2, 3, 4, 5, 6, 7].map((slotIdx) => {
            const item = gameState.inventory[slotIdx];
            const def = item ? (GameRegistry.items[item.itemId] || ITEMS[item.itemId]) : null;
            const isActive = gameState.activeHotbarIndex === slotIdx;
            const rarity = def ? getItemRarity(def) : null;

            return (
              <div
                key={slotIdx}
                draggable={!!item}
                onDragStart={(e) => handleDragStart(e, slotIdx)}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, slotIdx)}
                onClick={() => engineRef.current?.selectHotbarSlot(slotIdx)}
                title={!item ? `Slot rápido ${slotIdx + 1}` : undefined}
                onMouseEnter={(e) => {
                  if (item && def) {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setHoveredTooltip({ item, def, x: rect.left, y: rect.top - 260 });
                  }
                }}
                onMouseLeave={() => setHoveredTooltip(null)}
                className={`relative w-11 h-11 bg-[#080b12] border-2 flex flex-col items-center justify-center cursor-pointer transition-all ${
                  isActive
                    ? 'border-amber-400 ring-2 ring-amber-400/60 bg-neutral-800 scale-105'
                    : def
                    ? `${rarity?.borderColor} hover:border-amber-400`
                    : 'border-slate-700/80 hover:border-slate-500'
                }`}
              >
                {item && def ? (
                  <>
                    {getItemIcon(item.itemId)}
                    {item.quantity > 1 && (
                      <span className="absolute bottom-0.5 right-1 text-[10px] font-mono tabular-nums font-bold text-amber-200">{item.quantity}</span>
                    )}
                  </>
                ) : (
                  <span className="text-[9px] text-neutral-700">—</span>
                )}
              </div>
            );
          })}

          <button
            onClick={() => setShowMenuDrawer((v) => !v)}
            className={`rpg-retro-btn h-11 px-2.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              showMenuDrawer
                ? 'border-amber-400 text-amber-200'
                : 'text-neutral-200'
            }`}
            title="Abrir menu completo de sistemas, mapa, mochilas e editor"
          >
            <span>{t('hud.menu')}</span>
            {showMenuDrawer ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
          </button>
        </div>
      </footer>
      </DraggableHudWidget>

      {/* ========================================================================= */}
      {/* MODAL PRINCIPAL: EDITOR IN-GAME COMPLETO (F1)                           */}
      {/* ========================================================================= */}
      {activeModal === 'editor' && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-4xl rounded-lg rpg-panel border-amber-500 flex flex-col max-h-[90vh] shadow-2xl">
            {/* Header com Ações Globais */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-neutral-700 bg-neutral-900/80">
              <div className="flex items-center gap-2">
                <Sliders className="w-5 h-5 text-amber-400" />
                <h2 className="font-bold text-neutral-100 text-sm tracking-wide">
                  EDITOR IN-GAME — Ferramenta de Modding & Criação de Conteúdo (F1)
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleReloadData}
                  className="px-2.5 py-1 rounded rpg-button text-xs font-semibold text-emerald-300 flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Recarregar Dados</span>
                </button>
                <button
                  onClick={() => GameRegistry.exportFullPackageJSON()}
                  className="px-2.5 py-1 rounded rpg-button text-xs font-semibold text-sky-300 flex items-center gap-1 cursor-pointer"
                >
                  <FolderDown className="w-3.5 h-3.5" />
                  <span>Exportar Mod (JSON)</span>
                </button>
                <button onClick={() => setActiveModal('none')} className="text-neutral-400 hover:text-white cursor-pointer p-1">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Abas do Editor */}
            <div className="flex border-b border-neutral-700 bg-neutral-950 px-4 pt-2 gap-1.5 text-xs overflow-x-auto">
              {[
                ['mobs', '1. Mobs & Sprites'],
                ['items', '2. Itens & Ícones'],
                ['recipes', '3. Receitas'],
                ['biomes', '4. Biomas & Clima'],
                ['world', '5. Mundo & Seeds'],
                ['map', '6. Mapa (Pintar)'],
                ['skills', '7. Skills (Witchcraft)'],
                ['layers', '8. Camadas / Z-Levels'],
                ['dungeon', '8b. Poço / Dungeon'],
                ['wfc', '9. WFC / Geração'],
                ['cities', '9b. Cidades & Estradas'],
                ['sprites', '10. Sprites & Aseprite'],
                ['models3d', '10b. Assets 2D & 3D (2.5D)'],
                ['package', '11. Pacotes & Mods'],
                ['guide', '12. Guia & Docs'],
              ].map(([tabKey, tabLabel]) => (
                <button
                  key={tabKey}
                  onClick={() => setActiveEditorTab(tabKey as any)}
                  className={`px-3 py-1.5 font-bold rounded-t border-t border-x cursor-pointer transition-colors shrink-0 ${
                    activeEditorTab === tabKey
                      ? 'bg-neutral-800 text-amber-300 border-amber-600/70'
                      : 'text-neutral-400 hover:text-neutral-200 border-transparent'
                  }`}
                >
                  {tabLabel}
                </button>
              ))}
            </div>

            {/* Conteúdo das Abas do Editor */}
            <div className="p-5 overflow-y-auto space-y-4 text-xs text-neutral-300 flex-1">
              {/* ABA 1: EDITOR DE MOBS */}
              {activeEditorTab === 'mobs' && (
                <div className="grid grid-cols-2 gap-4">
                  {/* Formulário HTML para criar/editar mob */}
                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2.5">
                    <span className="font-bold text-amber-300 text-sm block">Criar / Editar Mob</span>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-neutral-400 block">ID Técnico</label>
                        <input
                          type="text"
                          value={mobForm.id || ''}
                          onChange={(e) => setMobForm({ ...mobForm, id: e.target.value })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-neutral-200 text-xs font-mono"
                          placeholder="ex: purple_slime"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-neutral-400 block">Nome Visível</label>
                        <input
                          type="text"
                          value={mobForm.name || ''}
                          onChange={(e) => setMobForm({ ...mobForm, name: e.target.value })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-neutral-200 text-xs"
                          placeholder="ex: Slime Roxo"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] text-neutral-400 block">Vida (HP)</label>
                        <input
                          type="number"
                          value={mobForm.maxHp || 30}
                          onChange={(e) => setMobForm({ ...mobForm, maxHp: parseInt(e.target.value, 10) })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-neutral-200 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-neutral-400 block">XP Concedido</label>
                        <input
                          type="number"
                          value={mobForm.xp || 25}
                          onChange={(e) => setMobForm({ ...mobForm, xp: parseInt(e.target.value, 10) })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-neutral-200 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-neutral-400 block">Velocidade</label>
                        <input
                          type="number"
                          step="0.5"
                          value={mobForm.walkSpeed || 2.0}
                          onChange={(e) => setMobForm({ ...mobForm, walkSpeed: parseFloat(e.target.value) })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-neutral-200 text-xs font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-neutral-400 block">Cor do Sprite (Hex)</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={mobForm.spriteColor || '#a855f7'}
                            onChange={(e) => setMobForm({ ...mobForm, spriteColor: e.target.value })}
                            className="w-7 h-7 bg-transparent cursor-pointer rounded"
                          />
                          <input
                            type="text"
                            value={mobForm.spriteColor || '#a855f7'}
                            onChange={(e) => setMobForm({ ...mobForm, spriteColor: e.target.value })}
                            className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs font-mono"
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-2 pt-4">
                        <label className="flex items-center gap-2 cursor-pointer text-xs">
                          <input
                            type="checkbox"
                            checked={!!mobForm.isAggressive}
                            onChange={(e) => setMobForm({ ...mobForm, isAggressive: e.target.checked })}
                            className="w-4 h-4 rounded text-amber-500"
                          />
                          <span>Agressivo (Persegue)</span>
                        </label>
                      </div>
                    </div>

                    <div className="flex gap-2 pt-2">
                      <button
                        onClick={handleSaveMob}
                        className="px-3.5 py-1.5 rounded rpg-button text-xs font-bold text-emerald-300 cursor-pointer"
                      >
                        Salvar Mob no Jogo
                      </button>
                      <button
                        onClick={() => handleSpawnMob(mobForm.id || 'purple_slime')}
                        className="px-3.5 py-1.5 rounded rpg-button text-xs font-bold text-amber-300 cursor-pointer flex items-center gap-1"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Spawnar Agora Perto de Mim</span>
                      </button>
                    </div>
                  </div>

                  {/* Lista de Mobs Cadastrados */}
                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2 overflow-y-auto max-h-[360px]">
                    <span className="font-bold text-neutral-200 block">Mobs Ativos ({Object.keys(GameRegistry.mobs).length})</span>
                    <div className="space-y-1.5">
                      {Object.values(GameRegistry.mobs).map((mob) => (
                        <div key={mob.id} className="p-2 bg-black/50 rounded border border-neutral-800 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-4 h-4 rounded-full" style={{ backgroundColor: mob.spriteColor }} />
                            <div>
                              <span className="font-bold text-neutral-200 block text-xs">{mob.name}</span>
                              <span className="text-[10px] text-neutral-400 font-mono">
                                HP: {mob.maxHp} | Dano: {mob.damage[0]}-{mob.damage[1]} | XP: {mob.xp}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleSpawnMob(mob.id)}
                              className="px-2 py-0.5 rounded rpg-button text-[10px] text-amber-300 cursor-pointer"
                            >
                              Spawnar
                            </button>
                            {mob.id !== 'training_dummy' && (
                              <button
                                onClick={() => {
                                  GameRegistry.deleteMob(mob.id);
                                  showToast(`Mob ${mob.name} removido.`);
                                }}
                                className="px-1.5 py-0.5 text-neutral-400 hover:text-rose-400 cursor-pointer"
                                title="Excluir Mob"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ABA 2: EDITOR DE ITENS */}
              {activeEditorTab === 'items' && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2.5">
                    <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
                      <div>
                        <span className="font-bold text-amber-300 text-sm block">Criar / Editar Item</span>
                        <span className="text-[10px] text-neutral-400">Customização de ícones, pesos e propriedades</span>
                      </div>
                      <ItemIconPreview def={itemForm} />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-neutral-400 flex items-center gap-1" title={EDITOR_TOOLTIPS.itemId}>
                          <span>ID do Item</span>
                          <span className="text-amber-500 font-bold">ⓘ</span>
                        </label>
                        <input
                          type="text"
                          value={itemForm.id || ''}
                          onChange={(e) => setItemForm({ ...itemForm, id: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs font-mono"
                          placeholder="ex: machado_glacial"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-neutral-400 flex items-center gap-1" title={EDITOR_TOOLTIPS.itemName}>
                          <span>Nome do Item</span>
                          <span className="text-amber-500 font-bold">ⓘ</span>
                        </label>
                        <input
                          type="text"
                          value={itemForm.name || ''}
                          onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs"
                          placeholder="ex: Machado Glacial"
                        />
                      </div>
                    </div>

                    {/* Forma Visual do Ícone */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-amber-300 font-semibold flex items-center gap-1" title={EDITOR_TOOLTIPS.itemIconShape}>
                          <span>Forma do Ícone</span>
                          <span className="text-amber-500 font-bold">ⓘ</span>
                        </label>
                        <select
                          value={itemForm.iconShape || 'sword'}
                          onChange={(e) => setItemForm({ ...itemForm, iconShape: e.target.value as any })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs mt-0.5"
                        >
                          <option value="sword">Espada (Lâmina Longa)</option>
                          <option value="dagger">Adaga (Curta / Ágil)</option>
                          <option value="axe">Machado (Corte / Madeira)</option>
                          <option value="pickaxe">Picareta (Mineração)</option>
                          <option value="shield">Escudo (Defensivo)</option>
                          <option value="armor">Peitoral (Armadura)</option>
                          <option value="helmet">Capacete (Proteção)</option>
                          <option value="potion">Poção (Líquido Místico)</option>
                          <option value="bread">Pão (Alimento Forneado)</option>
                          <option value="apple">Maçã / Fruta</option>
                          <option value="gem">Gema / Joia Rara</option>
                          <option value="cloth">Tecido / Couro</option>
                          <option value="scroll">Pergaminho de Feitiço</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[10px] text-neutral-400 flex items-center gap-1" title={EDITOR_TOOLTIPS.itemType}>
                          <span>Tipo do Item</span>
                          <span className="text-amber-500 font-bold">ⓘ</span>
                        </label>
                        <select
                          value={itemForm.type || 'weapon'}
                          onChange={(e) => setItemForm({ ...itemForm, type: e.target.value as ItemType })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs mt-0.5"
                        >
                          <option value="weapon">Arma</option>
                          <option value="tool">Ferramenta</option>
                          <option value="armor">Armadura</option>
                          <option value="consumable">Consumível</option>
                          <option value="material">Material</option>
                          <option value="building">Construção</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] text-neutral-400 flex items-center gap-1" title={EDITOR_TOOLTIPS.itemWeight}>
                          <span>Peso (kg)</span>
                          <span className="text-amber-500 font-bold">ⓘ</span>
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          value={itemForm.weight || 1.0}
                          onChange={(e) => setItemForm({ ...itemForm, weight: Math.max(0.1, parseFloat(e.target.value) || 0.1) })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs font-mono"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] text-neutral-400 block">Cor Primária</label>
                        <div className="flex items-center gap-1 mt-0.5">
                          <input
                            type="color"
                            value={itemForm.iconColor || '#9333ea'}
                            onChange={(e) => setItemForm({ ...itemForm, iconColor: e.target.value })}
                            className="w-6 h-6 rounded cursor-pointer"
                          />
                          <input
                            type="text"
                            value={itemForm.iconColor || '#9333ea'}
                            onChange={(e) => setItemForm({ ...itemForm, iconColor: e.target.value })}
                            className="w-full p-1 bg-black/60 border border-neutral-700 rounded text-[10px] font-mono"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] text-neutral-400 block">Cor de Realce</label>
                        <div className="flex items-center gap-1 mt-0.5">
                          <input
                            type="color"
                            value={itemForm.accentColor || '#fbbf24'}
                            onChange={(e) => setItemForm({ ...itemForm, accentColor: e.target.value })}
                            className="w-6 h-6 rounded cursor-pointer"
                          />
                          <input
                            type="text"
                            value={itemForm.accentColor || '#fbbf24'}
                            onChange={(e) => setItemForm({ ...itemForm, accentColor: e.target.value })}
                            className="w-full p-1 bg-black/60 border border-neutral-700 rounded text-[10px] font-mono"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2 pt-2">
                      <button onClick={handleSaveItem} className="px-3.5 py-1.5 rounded rpg-button text-xs font-bold text-emerald-300 cursor-pointer">
                        Salvar Item
                      </button>
                      <button onClick={() => handleGiveItem(itemForm.id || '')} className="px-3.5 py-1.5 rounded rpg-button text-xs font-bold text-sky-300 cursor-pointer">
                        Dar 1x à Minha Mochila
                      </button>
                    </div>
                  </div>

                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2 overflow-y-auto max-h-[360px]">
                    <span className="font-bold text-neutral-200 block">Itens no Catálogo ({Object.keys(GameRegistry.items).length})</span>
                    <div className="space-y-1">
                      {Object.values(GameRegistry.items).map((item) => (
                        <div key={item.id} className="p-1.5 bg-black/50 rounded border border-neutral-800 flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <div className="w-3.5 h-3.5 rounded-sm" style={{ backgroundColor: item.iconColor }} />
                            <span className="font-medium text-neutral-200">{item.name}</span>
                          </div>
                          <button onClick={() => handleGiveItem(item.id)} className="px-2 py-0.5 rounded rpg-button text-[10px] text-sky-300 cursor-pointer">
                            + Obter
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ABA 3: EDITOR DE RECEITAS */}
              {activeEditorTab === 'recipes' && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2.5">
                    <span className="font-bold text-amber-300 text-sm block">Criar Receita de Crafting</span>
                    <div>
                      <label className="text-[10px] text-neutral-400 block">Nome da Receita</label>
                      <input
                        type="text"
                        value={recipeForm.name || ''}
                        onChange={(e) => setRecipeForm({ ...recipeForm, name: e.target.value })}
                        className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-neutral-400 block">Profissão</label>
                        <select
                          value={recipeForm.profession || 'cooking'}
                          onChange={(e) => setRecipeForm({ ...recipeForm, profession: e.target.value as ProfessionType })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs"
                        >
                          <option value="blacksmithing">Ferraria</option>
                          <option value="carpentry">Carpintaria</option>
                          <option value="alchemy">Alquimia</option>
                          <option value="cooking">Culinária</option>
                          <option value="brewing">Brewing</option>
                          <option value="witchcraft">Witchcraft</option>
                          <option value="construction">Construção</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] text-neutral-400 block">Nível Exigido</label>
                        <input
                          type="number"
                          value={recipeForm.requiredLevel || 1}
                          onChange={(e) => setRecipeForm({ ...recipeForm, requiredLevel: parseInt(e.target.value, 10) })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-neutral-400 block">ID Item Resultante</label>
                        <input
                          type="text"
                          value={recipeForm.resultItemId || ''}
                          onChange={(e) => setRecipeForm({ ...recipeForm, resultItemId: e.target.value })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-neutral-400 block">Quantidade</label>
                        <input
                          type="number"
                          value={recipeForm.resultQuantity || 1}
                          onChange={(e) => setRecipeForm({ ...recipeForm, resultQuantity: parseInt(e.target.value, 10) })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs font-mono"
                        />
                      </div>
                    </div>

                    <button onClick={handleSaveRecipe} className="px-3.5 py-1.5 rounded rpg-button text-xs font-bold text-emerald-300 cursor-pointer">
                      Salvar Receita
                    </button>
                  </div>

                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2 overflow-y-auto max-h-[360px]">
                    <span className="font-bold text-neutral-200 block">Receitas Ativas ({GameRegistry.recipes.length})</span>
                    <div className="space-y-1">
                      {GameRegistry.recipes.map((r) => (
                        <div key={r.id} className="p-2 bg-black/50 rounded border border-neutral-800 flex justify-between items-center text-xs">
                          <div>
                            <span className="font-bold text-neutral-200 block">{r.name}</span>
                            <span className="text-[10px] text-neutral-400">
                              {r.profession} (Nv {r.requiredLevel}) • Chance: {Math.round(r.baseSuccessRate * 100)}%
                            </span>
                          </div>
                          <button
                            onClick={() => {
                              GameRegistry.deleteRecipe(r.id);
                              showToast('Receita removida.');
                            }}
                            className="text-neutral-500 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ABA 4: EDITOR DE BIOMAS CUSTOMIZADOS (P4) */}
              {activeEditorTab === 'biomes' && (
                <div className="grid grid-cols-2 gap-4">
                  {/* Formulário do Bioma */}
                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2.5">
                    <div className="border-b border-neutral-800 pb-2 flex items-center justify-between">
                      <div>
                        <span className="font-bold text-amber-300 text-sm block">Criar / Customizar Bioma</span>
                        <span className="text-[10px] text-neutral-400">Defina ecossistemas, temperatura e spawns</span>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded border" style={{ borderColor: biomeForm.colorBadge || '#22c55e', color: biomeForm.colorBadge || '#22c55e' }}>
                        {biomeForm.name || 'Bioma'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-neutral-400 block">ID do Bioma</label>
                        <input
                          type="text"
                          value={biomeForm.id || ''}
                          onChange={(e) => setBiomeForm({ ...biomeForm, id: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-neutral-200 text-xs font-mono"
                          placeholder="ex: tundra_glacial"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-neutral-400 block">Nome Visível</label>
                        <input
                          type="text"
                          value={biomeForm.name || ''}
                          onChange={(e) => setBiomeForm({ ...biomeForm, name: e.target.value })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-neutral-200 text-xs"
                          placeholder="ex: Tundra Glacial"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] text-neutral-400 block">Descrição / Ambientação</label>
                      <input
                        type="text"
                        value={biomeForm.description || ''}
                        onChange={(e) => setBiomeForm({ ...biomeForm, description: e.target.value })}
                        className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-neutral-200 text-xs"
                        placeholder="ex: Planície congelada fustigada por ventos árticos."
                      />
                    </div>

                    {/* Temperatura Ambiente */}
                    <div className="p-2 bg-black/40 rounded border border-neutral-800 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[10px] text-neutral-300 font-semibold flex items-center gap-1" title={EDITOR_TOOLTIPS.biomeTemp}>
                          <Thermometer className="w-3.5 h-3.5 text-amber-400" />
                          <span>Temperatura Base Ambiente:</span>
                          <span className="text-amber-500 font-bold">ⓘ</span>
                        </span>
                        <span className={`font-mono font-bold text-xs ${
                          (biomeForm.ambientTemp ?? 20) <= 5
                            ? 'text-cyan-400'
                            : (biomeForm.ambientTemp ?? 20) >= 32
                            ? 'text-rose-400'
                            : 'text-emerald-400'
                        }`}>
                          {biomeForm.ambientTemp ?? 20}°C
                        </span>
                      </div>
                      <input
                        type="range"
                        min="-10"
                        max="45"
                        value={biomeForm.ambientTemp ?? 20}
                        onChange={(e) => setBiomeForm({ ...biomeForm, ambientTemp: parseInt(e.target.value, 10) })}
                        className="w-full accent-amber-500 cursor-pointer"
                      />
                      <div className="flex justify-between text-[9px] text-neutral-500 font-mono">
                        <span>-10°C (Congelante)</span>
                        <span>+20°C (Ameno)</span>
                        <span>+45°C (Escaldante)</span>
                      </div>
                    </div>

                    {/* Terrenos e Vegetação */}
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] text-neutral-400 block">Terreno Primário</label>
                        <select
                          value={biomeForm.primaryTile ?? 0}
                          onChange={(e) => setBiomeForm({ ...biomeForm, primaryTile: parseInt(e.target.value, 10) })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs"
                        >
                          <option value="0">Grama Verde</option>
                          <option value="1">Grama Alta</option>
                          <option value="6">Areia / Neve</option>
                          <option value="3">Paralelepípedo</option>
                          <option value="2">Caminho de Terra</option>
                          <option value="10">Rocha da Montanha</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[10px] text-neutral-400 block">Terreno Secundário</label>
                        <select
                          value={biomeForm.secondaryTile ?? 1}
                          onChange={(e) => setBiomeForm({ ...biomeForm, secondaryTile: parseInt(e.target.value, 10) })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs"
                        >
                          <option value="1">Grama Alta</option>
                          <option value="4">Água Rasa</option>
                          <option value="3">Paralelepípedo</option>
                          <option value="2">Terra</option>
                          <option value="10">Rocha</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[10px] text-neutral-400 block">Vegetação / Árvore</label>
                        <select
                          value={biomeForm.treeType ?? 11}
                          onChange={(e) => setBiomeForm({ ...biomeForm, treeType: parseInt(e.target.value, 10) })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs"
                        >
                          <option value="11">Carvalho Frondoso</option>
                          <option value="12">Pinheiro Glacial</option>
                          <option value="16">Arbusto com Bagas</option>
                          <option value="15">Veio Mineral (Rochoso)</option>
                        </select>
                      </div>
                    </div>

                    {/* Nível de Perigo & Cor do Emblema */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-neutral-400 block" title={EDITOR_TOOLTIPS.biomeDanger}>
                          Nível de Perigo
                        </label>
                        <select
                          value={biomeForm.dangerLevel || 'low'}
                          onChange={(e) => setBiomeForm({ ...biomeForm, dangerLevel: e.target.value as any })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs"
                        >
                          <option value="safe">Seguro (Sem Hostis)</option>
                          <option value="low">Baixo (Fauna Leve)</option>
                          <option value="medium">Médio (Perigo Moderado)</option>
                          <option value="high">Alto (Agressivos Mortais)</option>
                          <option value="deadly">Letal (Pesadelo)</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[10px] text-neutral-400 block">Cor do Emblema</label>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <input
                            type="color"
                            value={biomeForm.colorBadge || '#22c55e'}
                            onChange={(e) => setBiomeForm({ ...biomeForm, colorBadge: e.target.value })}
                            className="w-6 h-6 rounded cursor-pointer"
                          />
                          <input
                            type="text"
                            value={biomeForm.colorBadge || '#22c55e'}
                            onChange={(e) => setBiomeForm({ ...biomeForm, colorBadge: e.target.value })}
                            className="w-full p-1 bg-black/60 border border-neutral-700 rounded text-[10px] font-mono"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Mobs Autorizados no Bioma */}
                    <div className="space-y-1">
                      <label className="text-[10px] text-neutral-300 font-semibold block">
                        Mobs Autorizados a Spawnar neste Bioma:
                      </label>
                      <div className="p-2 bg-black/50 rounded border border-neutral-800 grid grid-cols-2 gap-1.5 max-h-[100px] overflow-y-auto">
                        {Object.values(GameRegistry.mobs).map((m) => {
                          const isChecked = (biomeForm.allowedMobs || []).includes(m.id);
                          return (
                            <label key={m.id} className="flex items-center gap-1.5 text-[10px] text-neutral-300 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) => {
                                  const current = biomeForm.allowedMobs || [];
                                  if (e.target.checked) {
                                    setBiomeForm({ ...biomeForm, allowedMobs: [...current, m.id] });
                                  } else {
                                    setBiomeForm({ ...biomeForm, allowedMobs: current.filter((id: string) => id !== m.id) });
                                  }
                                }}
                                className="w-3.5 h-3.5 rounded text-amber-500"
                              />
                              <span className="truncate">{m.name}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    {/* Botões de Ação */}
                    <div className="flex items-center gap-2 pt-2 border-t border-neutral-800">
                      <button
                        onClick={() => {
                          if (!biomeForm.id || !biomeForm.name) {
                            showToast('Defina ao menos ID e Nome para o bioma.');
                            return;
                          }
                          GameRegistry.saveBiome(biomeForm as CustomBiome);
                          showToast(`Bioma "${biomeForm.name}" salvo no registro!`);
                        }}
                        className="px-3.5 py-1.5 rounded rpg-button text-xs font-bold text-emerald-300 cursor-pointer"
                      >
                        Salvar Bioma
                      </button>

                      <button
                        onClick={() => {
                          if (engineRef.current && biomeForm.id) {
                            GameRegistry.saveBiome(biomeForm as CustomBiome);
                            InGameEditor.applyBiomeToWorld(engineRef.current, biomeForm.id);
                            showToast(`Bioma "${biomeForm.name}" aplicado ao mundo!`);
                          }
                        }}
                        className="px-3.5 py-1.5 rounded rpg-button text-xs font-bold text-sky-300 cursor-pointer flex items-center gap-1"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Aplicar Bioma ao Mundo</span>
                      </button>
                    </div>
                  </div>

                  {/* Lista de Biomas Cadastrados */}
                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2 overflow-y-auto max-h-[460px]">
                    <div className="flex items-center justify-between border-b border-neutral-800 pb-1.5">
                      <span className="font-bold text-neutral-200">Biomas Registrados ({Object.keys(GameRegistry.biomes).length})</span>
                      <span className="text-[10px] text-amber-300 font-mono font-bold">
                        Ativo: {GameRegistry.getActiveBiome().name}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {Object.values(GameRegistry.biomes).map((b) => {
                        const isActive = GameRegistry.activeBiomeId === b.id;
                        return (
                          <div
                            key={b.id}
                            className={`p-2.5 rounded border transition-all ${
                              isActive
                                ? 'bg-amber-950/30 border-amber-500 ring-1 ring-amber-500/60'
                                : 'bg-black/50 border-neutral-800 hover:border-neutral-600'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: b.colorBadge }} />
                                  <span className="font-bold text-neutral-200 text-xs">{b.name}</span>
                                  {isActive && (
                                    <span className="text-[9px] px-1 py-0.2 rounded bg-amber-950 border border-amber-600 text-amber-300 font-mono font-bold">
                                      ATIVO
                                    </span>
                                  )}
                                </div>
                                <p className="text-[10px] text-neutral-400 mt-0.5">{b.description}</p>
                                <div className="flex items-center gap-2 text-[9px] font-mono text-neutral-400 mt-1">
                                  <span className="text-cyan-300">Temp: {b.ambientTemp}°C</span>
                                  <span>•</span>
                                  <span className="text-amber-300">Perigo: {b.dangerLevel}</span>
                                  <span>•</span>
                                  <span>{b.allowedMobs.length} mobs autorizados</span>
                                </div>
                              </div>

                              <div className="flex flex-col gap-1 shrink-0">
                                <button
                                  onClick={() => setBiomeForm({ ...b })}
                                  className="px-2 py-0.8 rounded rpg-button text-[10px] text-amber-300 cursor-pointer"
                                >
                                  Editar
                                </button>
                                <button
                                  onClick={() => {
                                    if (engineRef.current) {
                                      InGameEditor.applyBiomeToWorld(engineRef.current, b.id);
                                      showToast(`Bioma "${b.name}" ativado no mundo!`);
                                    }
                                  }}
                                  className="px-2 py-0.8 rounded rpg-button text-[10px] text-sky-300 cursor-pointer"
                                >
                                  Ativar
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
              {activeEditorTab === 'world' && (
                <div className="space-y-3">
                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800">
                    <span className="font-bold text-neutral-100 text-sm block mb-1">Configuração das 8 Seeds de Geração</span>
                    <p className="text-neutral-400 text-xs">
                      Altere as sementes procedurais com sliders ou valores manuais e aplique diretamente para recalcular o mundo.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {Object.entries(seedsForm).map(([seedKey, seedVal]) => (
                      <div key={seedKey} className="p-2.5 bg-black/50 rounded border border-neutral-800 space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-mono text-amber-300 font-bold">{seedKey}</span>
                          <span className="font-mono text-neutral-300">{seedVal}</span>
                        </div>
                        <input
                          type="range"
                          min="1000"
                          max="9999"
                          value={seedVal}
                          onChange={(e) => setSeedsForm({ ...seedsForm, [seedKey]: parseInt(e.target.value, 10) })}
                          className="w-full accent-amber-500 cursor-pointer"
                        />
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={handleApplySeeds}
                    className="px-4 py-2 rounded rpg-button text-xs font-bold text-amber-300 cursor-pointer"
                  >
                    Aplicar Novas Seeds e Regenerar Chunks
                  </button>
                </div>
              )}

              {/* ABA 5: EDITOR DE MAPA (PINTURA DE TILES) */}
              {activeEditorTab === 'map' && (
                <div className="space-y-3">
                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2">
                    <span className="font-bold text-neutral-100 text-sm block">Pintor de Tiles e Spawners por Chunk</span>
                    <p className="text-neutral-400 text-xs leading-relaxed">
                      Selecione um tipo de tile e pinte na coordenada atual do jogador (X:{gameState.playerX}, Y:{gameState.playerY})
                      ou marque áreas seguras adicionais no mapa.
                    </p>

                    <div className="flex flex-wrap gap-2 pt-2">
                      {[
                        [TileType.GRASS, 'Grama'],
                        [TileType.COBBLESTONE, 'Pedra / Rua'],
                        [TileType.WATER, 'Água'],
                        [TileType.STONE_WALL, 'Parede de Pedra'],
                        [TileType.WOOD_WALL, 'Parede de Madeira'],
                        [TileType.STREET_LAMP, 'Poste de Luz'],
                        [TileType.WELL, 'Poço d\'Água'],
                        [TileType.SAND, 'Areia'],
                      ].map(([tType, tName]) => (
                        <button
                          key={tType}
                          onClick={() => setSelectedPaintTile(tType as TileType)}
                          className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer border ${
                            selectedPaintTile === tType
                              ? 'bg-amber-950 border-amber-500 text-amber-300'
                              : 'bg-neutral-800 border-neutral-700 text-neutral-300'
                          }`}
                        >
                          {tName}
                        </button>
                      ))}
                    </div>

                    <div className="pt-2 flex gap-2">
                      <button
                        onClick={handlePaintPlayerTile}
                        className="px-4 py-2 rounded rpg-button text-xs font-bold text-emerald-300 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Brush className="w-3.5 h-3.5" />
                        <span>Pintar Tile Sob Meus Pés</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ABA 6: SKILLS CUSTOMIZADAS (WITCHCRAFT) */}
              {activeEditorTab === 'skills' && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2.5">
                    <span className="font-bold text-amber-300 text-sm block">Editor de Feitiços Customizados</span>
                    <div>
                      <label className="text-[10px] text-neutral-400 block">Nome do Feitiço</label>
                      <input
                        type="text"
                        value={spellForm.name || ''}
                        onChange={(e) => setSpellForm({ ...spellForm, name: e.target.value })}
                        className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-neutral-400 block">Tipo de Efeito</label>
                        <select
                          value={spellForm.type || 'damage'}
                          onChange={(e) => setSpellForm({ ...spellForm, type: e.target.value as any })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs"
                        >
                          <option value="damage">Dano Místico</option>
                          <option value="heal">Cura de Vida</option>
                          <option value="buff">Buff de Estamina</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] text-neutral-400 block">Potência</label>
                        <input
                          type="number"
                          value={spellForm.power || 30}
                          onChange={(e) => setSpellForm({ ...spellForm, power: parseInt(e.target.value, 10) })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-neutral-400 block">Custo de Mana</label>
                        <input
                          type="number"
                          value={spellForm.manaCost || 15}
                          onChange={(e) => setSpellForm({ ...spellForm, manaCost: parseInt(e.target.value, 10) })}
                          className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-neutral-400 block">Cor do Efeito Visual</label>
                        <input
                          type="color"
                          value={spellForm.effectColor || '#7c3aed'}
                          onChange={(e) => setSpellForm({ ...spellForm, effectColor: e.target.value })}
                          className="w-8 h-8 rounded cursor-pointer"
                        />
                      </div>
                    </div>

                    <button onClick={handleSaveSpell} className="px-3.5 py-1.5 rounded rpg-button text-xs font-bold text-emerald-300 cursor-pointer">
                      Salvar Feitiço no Grimório
                    </button>
                  </div>

                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2 overflow-y-auto max-h-[360px]">
                    <span className="font-bold text-neutral-200 block">Grimório de Witchcraft Ativo</span>
                    <div className="space-y-1.5">
                      {Object.values(GameRegistry.spells).map((sp) => (
                        <div key={sp.id} className="p-2 bg-black/50 rounded border border-neutral-800 flex justify-between items-center text-xs">
                          <div>
                            <span className="font-bold text-neutral-200 block" style={{ color: sp.effectColor }}>{sp.name}</span>
                            <span className="text-[10px] text-neutral-400">
                              Tipo: {sp.type} | Mana: {sp.manaCost} | Força: {sp.power}
                            </span>
                          </div>
                          <button
                            onClick={() => handleCastSpell(sp)}
                            className="px-2.5 py-1 rounded rpg-button text-[11px] font-bold text-purple-300 cursor-pointer"
                          >
                            Conjurar
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ABA 8: CAMADAS / Z-LEVELS (7 CAMADAS: -3 A +3) */}
              {activeEditorTab === 'layers' && (
                <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2 text-xs">
                  {/* Seção 1: Seleção de Camada Z e Teletransporte */}
                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 pb-2">
                      <div className="flex items-center gap-2">
                        <Layers className="w-4 h-4 text-amber-400" />
                        <span className="font-bold text-neutral-100 text-sm">Gerenciador de Z Local (-3 Abismo a +10 Montanhas)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={selectedLayerZ}
                          onChange={(e) => setSelectedLayerZ(Number(e.target.value))}
                          className="bg-black/70 border border-neutral-700 rounded px-2 py-1 text-amber-300 font-bold text-xs"
                        >
                          {ALL_Z_LEVELS.map((z) => (
                            <option key={z} value={z}>
                              Z = {z > 0 ? `+${z}` : z} ({getZLayerName(z)})
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => {
                            if (engineRef.current) {
                              InGameEditor.teleportPlayerZ(engineRef.current, selectedLayerZ);
                              showToast(`Teleportado para Z=${selectedLayerZ} (${getZLayerName(selectedLayerZ)})!`);
                            }
                          }}
                          className="px-2.5 py-1 rounded rpg-button text-[11px] font-bold text-amber-300 cursor-pointer"
                        >
                          Ir para Z={selectedLayerZ}
                        </button>
                        <span className="px-2 py-0.5 rounded bg-black/60 border border-amber-600/60 font-mono text-amber-300 font-bold text-[10px]">
                          Atual: Z={gameState.playerZ} ({getZLayerName(gameState.playerZ)})
                        </span>
                      </div>
                    </div>

                    <p className="text-neutral-400 text-xs leading-relaxed">
                      Z Local por chunk: superfície contínua no nível do mar (Z=0), montanhas locais com até 10 degraus visíveis (+1 a +10) cercadas por paredes Tibia-style e mini-dungeons conectadas de 15–20 salas em Z=-1.
                    </p>

                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-2 pt-1">
                      {ALL_Z_LEVELS.map((z) => {
                        const meta = Z_LAYER_INFO[z] ?? {
                          z,
                          name: getZLayerName(z),
                          description: 'Degrau local de montanha.',
                          badgeColor: 'bg-sky-950/70 border-sky-700 text-sky-200',
                        };
                        return (
                          <div
                            key={z}
                            onClick={() => setSelectedLayerZ(z)}
                            className={`p-2 rounded border cursor-pointer transition-all flex flex-col justify-between ${
                              selectedLayerZ === z
                                ? `${meta.badgeColor} ring-1 ring-amber-400 shadow-md`
                                : 'bg-black/50 border-neutral-800 text-neutral-400 hover:border-neutral-700'
                            }`}
                          >
                            <div>
                              <span className="font-bold text-[11px] block mb-0.5">
                                Z = {z > 0 ? `+${z}` : z}: {meta.name}
                              </span>
                              <p className="text-[10px] leading-snug">{meta.description}</p>
                            </div>
                            <div className="mt-1.5 pt-1 border-t border-neutral-800/80 flex items-center justify-between">
                              <span className="text-[9px] font-mono text-neutral-500">
                                FF: {(gameState.chunkDiagnostics.layerFloodFill?.[z] ?? true) ? 'OK' : 'WARN'}
                              </span>
                              {gameState.playerZ === z ? (
                                <span className="text-[9px] font-bold text-emerald-400 flex items-center gap-1">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                  Ativo
                                </span>
                              ) : (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (engineRef.current) {
                                      InGameEditor.teleportPlayerZ(engineRef.current, z);
                                      showToast(`Teleportado para Z=${z} (${meta.name})!`);
                                    }
                                  }}
                                  className="px-1.5 py-0.5 rounded rpg-button text-[9px] font-bold text-amber-300 cursor-pointer"
                                >
                                  Ir
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Seção 2: Pintor de Nós Verticais e Estruturas de Camada */}
                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-amber-300 text-xs block">
                        Paleta de Tiles & Transições Verticais (Pintando na Camada Z={selectedLayerZ} • {getZLayerName(selectedLayerZ)})
                      </span>
                      <span className="text-[10px] text-neutral-400 font-mono">
                        Alvo: X:{gameState.playerX}, Y:{gameState.playerY}, Z:{selectedLayerZ}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
                      {[
                        { type: TileType.STAIRS_UP, label: 'Escada P/ Cima', cat: 'Transição (Z+1)' },
                        { type: TileType.STAIRS_DOWN, label: 'Escada P/ Baixo', cat: 'Transição (Z-1)' },
                        { type: TileType.RAMP_UP, label: 'Rampa Subida', cat: 'Transição (Z+1)' },
                        { type: TileType.RAMP_DOWN, label: 'Rampa Descida', cat: 'Transição (Z-1)' },
                        { type: TileType.PIT_HOLE, label: 'Buraco Queda', cat: 'Queda (-15 HP)' },
                        { type: TileType.CAVE_FLOOR, label: 'Chão Caverna', cat: 'Andável Z<0' },
                        { type: TileType.CAVE_WALL, label: 'Parede Caverna', cat: 'Sólido Z<0' },
                        { type: TileType.CAVE_CRYSTAL, label: 'Cristal Caverna', cat: 'Luz Z<0' },
                        { type: TileType.MOUNTAIN_PEAK, label: 'Pico / Platô', cat: 'Andável Z>0' },
                        { type: TileType.SNOW_GROUND, label: 'Neve Glacial', cat: 'Andável Z=+3' },
                        { type: TileType.ORE_GOLD, label: 'Veio de Ouro', cat: 'Minério Raro' },
                        { type: TileType.GRASS, label: 'Grama', cat: 'Andável Geral' },
                      ].map((item) => (
                        <button
                          key={item.type}
                          onClick={() => setSelectedZTile(item.type)}
                          className={`p-2 rounded text-left border cursor-pointer transition-all flex flex-col justify-between ${
                            selectedZTile === item.type
                              ? 'bg-amber-950/80 border-amber-500 text-amber-200 ring-1 ring-amber-400'
                              : 'bg-black/60 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                          }`}
                        >
                          <span className="font-bold text-xs">{item.label}</span>
                          <span className="text-[9px] font-mono text-neutral-400 mt-1">{item.cat}</span>
                        </button>
                      ))}
                    </div>

                    <div className="pt-2 flex items-center justify-between border-t border-neutral-800">
                      <span className="text-[10px] text-neutral-400">
                        O tile será gravado e persistido no registro local da camada Z={selectedLayerZ} selecionada.
                      </span>
                      <button
                        onClick={() => {
                          if (engineRef.current) {
                            InGameEditor.paintZTile(
                              engineRef.current,
                              gameState.playerX,
                              gameState.playerY,
                              selectedLayerZ,
                              selectedZTile
                            );
                            showToast(`Tile pintado na camada Z=${selectedLayerZ}!`);
                          }
                        }}
                        className="px-4 py-2 rounded rpg-button text-xs font-bold text-emerald-300 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Brush className="w-3.5 h-3.5" />
                        <span>Pintar Tile Sob Meus Pés (Camada Z={selectedLayerZ})</span>
                      </button>
                    </div>
                  </div>

                  {/* Seção 3: Diagnóstico e Estatísticas da Camada Atual */}
                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2">
                    <span className="font-bold text-neutral-200 text-xs block">
                      Diagnóstico da Camada Ativa no Chunk Atual
                    </span>
                    <div className="grid grid-cols-4 gap-2 text-[11px] font-mono">
                      <div className="p-2 bg-black/50 rounded border border-neutral-800">
                        <span className="text-neutral-500 block text-[9px]">ALTITUDE Z</span>
                        <span className="font-bold text-amber-300">Z={gameState.playerZ} ({getZLayerName(gameState.playerZ)})</span>
                      </div>
                      <div className="p-2 bg-black/50 rounded border border-neutral-800">
                        <span className="text-neutral-500 block text-[9px]">REGIÃO</span>
                        <span className="font-bold text-sky-300 truncate block">{gameState.regionName}</span>
                      </div>
                      <div className="p-2 bg-black/50 rounded border border-neutral-800">
                        <span className="text-neutral-500 block text-[9px]">ANDÁVEIS (CHUNK)</span>
                        <span className="font-bold text-emerald-400">{gameState.chunkDiagnostics.walkableTiles}</span>
                      </div>
                      <div className="p-2 bg-black/50 rounded border border-neutral-800">
                        <span className="text-neutral-500 block text-[9px]">SÓLIDOS (CHUNK)</span>
                        <span className="font-bold text-rose-400">{gameState.chunkDiagnostics.solidTiles}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ABA 8b: EDITOR DE DUNGEON / POÇO LATERAL 2.5D (PATCH 5.1 - ETAPA A.6) */}
              {activeEditorTab === 'dungeon' && (
                <div className="space-y-4">
                  <div className="p-3 bg-purple-950/30 rounded border border-purple-700/50 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-purple-300 text-sm block">
                        Editor de Cenário Abissal (Salas 4x8 · Lateral 2.5D)
                      </span>
                      <p className="text-[11px] text-neutral-300 mt-0.5">
                        Crie blocos específicos do Poço: correntes de ar, plataformas quebráveis, paredes escaláveis, pontes one-way, buracos de descida, cordas e atalhos.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono px-2 py-1 rounded bg-black/50 border border-neutral-800 text-purple-200">
                        {gameState.dungeonFloor > 0
                          ? `${gameState.activeWellId || 'well_1_0'} · Andar ${gameState.dungeonFloor}/100 · (${gameState.playerX}, ${gameState.playerY})`
                          : 'No Overworld (Edições aplicam ao Andar 1 ou use Warp abaixo)'}
                      </span>
                      <button
                        onClick={() => {
                          if (engineRef.current) {
                            InGameEditor.clearDungeonFloorEdits(engineRef.current);
                            showToast('Edições do andar atual do Poço limpas!');
                          }
                        }}
                        className="px-2.5 py-1 rounded rpg-button text-[11px] font-bold text-rose-300 cursor-pointer"
                      >
                        Limpar Andar
                      </button>
                    </div>
                  </div>

                  {/* Teleporte rápido para testar salas 4x8 e atalhos a cada 5 andares */}
                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-sky-300">Warp de Teste no Poço:</span>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={dungeonWarpFloor}
                        onChange={(e) => setDungeonWarpFloor(Math.max(1, Math.min(100, Number(e.target.value) || 1)))}
                        className="w-20 bg-neutral-950 border border-neutral-700 rounded px-2 py-1 text-white font-mono"
                      />
                      <button
                        onClick={() => {
                          if (engineRef.current) {
                            InGameEditor.warpWellFloor(engineRef.current, dungeonWarpFloor);
                            showToast(`Teleportado para Andar ${dungeonWarpFloor} do Poço!`);
                          }
                        }}
                        className="px-3 py-1 rounded rpg-button text-xs font-bold text-sky-300 cursor-pointer"
                      >
                        Ir para Andar {dungeonWarpFloor}
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      {[1, 5, 10, 15, 20, 25].map((fl) => (
                        <button
                          key={`warp_${fl}`}
                          onClick={() => {
                            setDungeonWarpFloor(fl);
                            if (engineRef.current) {
                              InGameEditor.warpWellFloor(engineRef.current, fl);
                              showToast(`Warp para Andar ${fl}!`);
                            }
                          }}
                          className="px-2 py-1 rounded bg-neutral-950 hover:bg-neutral-800 border border-indigo-700/60 text-indigo-200 text-[10px] font-bold cursor-pointer"
                        >
                          A.{fl}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Paleta de blocos específicos do Poço */}
                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-3">
                    <span className="font-bold text-amber-300 text-xs block">
                      Paleta de Blocos Abissais (Selecione e Pinte)
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { tile: TileType.UPDRAFT, label: '💨 Corrente de Ar (Subida + O2)', badge: 'Sobe & O2' },
                        { tile: TileType.DRY_LEAVES, label: '🔥 Plataforma Quebrável', badge: 'Racha/Cai' },
                        { tile: TileType.CAVE_WALL, label: '🧗 Parede Escalável (Rocha)', badge: 'Escalar' },
                        { tile: TileType.STONE_WALL, label: '🧱 Parede Escalável (Pedra)', badge: 'Escalar' },
                        { tile: TileType.DUNGEON_BRIDGE, label: '🌉 Ponte One-Way', badge: 'Pula / [S]' },
                        { tile: TileType.ROPE, label: '🪢 Corda Vertical', badge: '[W]/[S]' },
                        { tile: TileType.PIT_HOLE, label: '🕳 Buraco de Descida', badge: 'Queda' },
                        { tile: TileType.AIR_POCKET, label: '🫧 Bolsão de Ar (100% O2)', badge: 'Checkpoint O2' },
                        { tile: TileType.OXYGEN_MUSHROOM, label: '🍄 Cogumelo de O2', badge: '+O2' },
                        { tile: TileType.SNOW_GROUND, label: '❄ Gelo Escorregadio', badge: 'Desliza' },
                        { tile: TileType.WATER, label: '🌊 Lago Subterrâneo', badge: 'Nadar / Ondas' },
                        { tile: TileType.WATERFALL, label: '💧 Queda d\'Água', badge: 'Cachoeira' },
                        { tile: TileType.DUNGEON_TELEPORT, label: '🛗 Atalho / Elevador', badge: 'Teleporte' },
                        { tile: TileType.DUNGEON_VOID, label: '⬛ Vazio Abissal (Escavar)', badge: 'Apagar Bloco' },
                      ].map((entry) => (
                        <button
                          key={entry.tile}
                          onClick={() => setSelectedDungeonTile(entry.tile)}
                          className={`p-2 rounded border text-left cursor-pointer transition ${
                            selectedDungeonTile === entry.tile
                              ? 'bg-purple-900/50 border-purple-400 text-white'
                              : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-600'
                          }`}
                        >
                          <div className="font-bold text-[11px]">{entry.label}</div>
                          <div className="text-[10px] text-neutral-400 font-mono mt-0.5">
                            Tile #{entry.tile} · {entry.badge}
                          </div>
                        </button>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-neutral-800 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-neutral-400">Coordenada X/Y:</span>
                        <input
                          type="number"
                          value={dungeonEditX}
                          onChange={(e) => setDungeonEditX(Number(e.target.value) || 0)}
                          className="w-16 bg-neutral-950 border border-neutral-700 rounded px-2 py-1 text-white font-mono"
                        />
                        <input
                          type="number"
                          value={dungeonEditY}
                          onChange={(e) => setDungeonEditY(Number(e.target.value) || 0)}
                          className="w-16 bg-neutral-950 border border-neutral-700 rounded px-2 py-1 text-white font-mono"
                        />
                        <button
                          onClick={() => {
                            if (engineRef.current) {
                              InGameEditor.paintDungeonTile(engineRef.current, dungeonEditX, dungeonEditY, selectedDungeonTile);
                              showToast(`Bloco pintado em (${dungeonEditX}, ${dungeonEditY})!`);
                            }
                          }}
                          className="px-3 py-1.5 rounded rpg-button text-xs font-bold text-amber-300 cursor-pointer"
                        >
                          Pintar em ({dungeonEditX}, {dungeonEditY})
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            if (engineRef.current) {
                              const dx = gameState.facing === 'left' ? -1 : 1;
                              const tx = gameState.playerX + dx;
                              const ty = gameState.playerY;
                              setDungeonEditX(tx);
                              setDungeonEditY(ty);
                              InGameEditor.paintDungeonTile(engineRef.current, tx, ty, selectedDungeonTile);
                              showToast(`Bloco pintado à frente (${tx}, ${ty})!`);
                            }
                          }}
                          className="px-3 py-1.5 rounded rpg-button text-xs font-bold text-sky-300 cursor-pointer"
                        >
                          Pintar à Frente
                        </button>
                        <button
                          onClick={() => {
                            if (engineRef.current) {
                              setDungeonEditX(gameState.playerX);
                              setDungeonEditY(gameState.playerY);
                              InGameEditor.paintDungeonTile(engineRef.current, gameState.playerX, gameState.playerY, selectedDungeonTile);
                              showToast(`Bloco pintado em (${gameState.playerX}, ${gameState.playerY})!`);
                            }
                          }}
                          className="px-3 py-1.5 rounded rpg-button text-xs font-bold text-emerald-300 flex items-center gap-1 cursor-pointer"
                        >
                          <Brush className="w-3.5 h-3.5" />
                          <span>Pintar Nos Pés</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ABA 9: WFC HIERÁRQUICO 3 NÍVEIS (PATCH 1.5 - ETAPA A) */}
              {activeEditorTab === 'wfc' && (() => {
                const activeRuleset = wfcDraftRules[selectedWfcKind] || DEFAULT_WFC_RULESETS.surface_forest;
                const ruleList = Object.values(activeRuleset.rules);
                const macroKeys = Object.keys(MACRO_BIOME_LABELS) as MacroBiomeId[];

                const VARIATION_CANDIDATES: TileType[] = [
                  TileType.GRASS,
                  TileType.GRASS_LUSH,
                  TileType.GRASS_CLOVER,
                  TileType.GRASS_WILD,
                  TileType.GRASS_MOSSY,
                  TileType.GRASS_SHRUB,
                  TileType.TALL_GRASS,
                  TileType.FERN,
                  TileType.FLOWER_RED,
                  TileType.FLOWER_BLUE,
                  TileType.WILD_MUSHROOM,
                  TileType.SAND,
                  TileType.SAND_DUNES,
                  TileType.DRY_LEAVES,
                  TileType.DIRT_PATH,
                  TileType.SNOW_GROUND,
                  TileType.SNOW_DRIFT,
                  TileType.SWAMP_MUD,
                  TileType.MOSS_STONE,
                  TileType.ICE_CRYSTAL,
                  TileType.REEDS,
                ];

                const saveAndApplyWfcAll = (alsoUpdateSeed: boolean = false) => {
                  const cleanHierarchy = cloneWfcHierarchyConfig(wfcHierarchyDraft);
                  GameRegistry.saveWfcHierarchyConfig(cleanHierarchy);
                  for (const kind of Object.keys(wfcDraftRules) as WfcLayerKind[]) {
                    GameRegistry.saveWfcRuleset(kind, symmetrizeRuleset(wfcDraftRules[kind]));
                  }
                  if (engineRef.current) {
                    if (alsoUpdateSeed) {
                      const nextSeeds = { ...GameRegistry.worldSeeds, seed_bioma: wfcPreviewSeed };
                      GameRegistry.worldSeeds = nextSeeds;
                      GameRegistry.persist();
                      setSeedsForm(nextSeeds);
                      engineRef.current.world.updateSeeds(nextSeeds);
                    } else {
                      engineRef.current.world.invalidateChunks();
                    }
                  }
                  mapChunkCacheRef.current.clear();
                  if (wfcEditorSubTab === 'preview') {
                    runWfc3x3EditorPreview(wfcPreviewSeed, cleanHierarchy, wfcDraftRules);
                  }
                  showToast(
                    alsoUpdateSeed
                      ? `Seed ${wfcPreviewSeed} + WFC 3 Níveis aplicados ao mundo!`
                      : 'WFC 3 Níveis + Regras de Adjacência salvos e aplicados ao mundo!'
                  );
                };

                const updateTileWeight = (tileId: number, weight: number) => {
                  setWfcDraftRules((prev) => {
                    const next = cloneWfcRulesets(prev);
                    if (next[selectedWfcKind]?.rules[tileId]) {
                      next[selectedWfcKind].rules[tileId].weight = Math.max(0, Math.min(100, weight));
                    }
                    return next;
                  });
                };

                const updateTileAffinity = (tileId: number, affinity: number) => {
                  setWfcDraftRules((prev) => {
                    const next = cloneWfcRulesets(prev);
                    if (next[selectedWfcKind]?.rules[tileId]) {
                      next[selectedWfcKind].rules[tileId].clusterAffinity = Math.max(1.0, Math.min(8.0, Number(affinity.toFixed(1))));
                    }
                    return next;
                  });
                };

                const toggleTileAdjacency = (tileA: TileType, tileB: TileType) => {
                  setWfcDraftRules((prev) => {
                    const next = cloneWfcRulesets(prev);
                    const rs = next[selectedWfcKind];
                    if (!rs) return prev;
                    const rA = rs.rules[tileA];
                    const rB = rs.rules[tileB];
                    if (!rA || !rB) return prev;
                    const has = rA.allowedNeighbors.includes(tileB);
                    if (has && tileA !== tileB) {
                      rA.allowedNeighbors = rA.allowedNeighbors.filter((t) => t !== tileB);
                      rB.allowedNeighbors = rB.allowedNeighbors.filter((t) => t !== tileA);
                    } else if (!has) {
                      rA.allowedNeighbors.push(tileB);
                      if (!rB.allowedNeighbors.includes(tileA)) rB.allowedNeighbors.push(tileA);
                    }
                    return next;
                  });
                };

                const addTileToActiveRuleset = (tileId: TileType) => {
                  if (activeRuleset.rules[tileId]) return;
                  setWfcDraftRules((prev) => {
                    const next = cloneWfcRulesets(prev);
                    const rs = next[selectedWfcKind];
                    if (!rs || rs.rules[tileId]) return prev;
                    const anchor = rs.defaultTile;
                    rs.rules[tileId] = {
                      tileId,
                      weight: 10,
                      allowedNeighbors: Array.from(new Set([tileId, anchor])),
                      clusterAffinity: 3.0,
                    };
                    if (rs.rules[anchor] && !rs.rules[anchor].allowedNeighbors.includes(tileId)) {
                      rs.rules[anchor].allowedNeighbors.push(tileId);
                    }
                    next[selectedWfcKind] = symmetrizeRuleset(rs);
                    return next;
                  });
                  setSelectedWfcTileId(tileId);
                  showToast(`Tile "${TILE_DEFINITIONS[tileId]?.name || tileId}" adicionado ao ruleset!`);
                };

                const removeTileFromActiveRuleset = (tileId: TileType) => {
                  if (ruleList.length <= 2 || tileId === activeRuleset.defaultTile) {
                    showToast('O ruleset precisa manter o tile padrão e pelo menos 2 tiles ativos.');
                    return;
                  }
                  setWfcDraftRules((prev) => {
                    const next = cloneWfcRulesets(prev);
                    const rs = next[selectedWfcKind];
                    if (!rs || !rs.rules[tileId]) return prev;
                    delete rs.rules[tileId];
                    for (const rule of Object.values(rs.rules)) {
                      rule.allowedNeighbors = rule.allowedNeighbors.filter((n) => n !== tileId);
                    }
                    next[selectedWfcKind] = symmetrizeRuleset(rs);
                    return next;
                  });
                  if (selectedWfcTileId === tileId) setSelectedWfcTileId(null);
                  showToast(`Tile removido do ruleset "${activeRuleset.label}".`);
                };

                const setInspectorAllNeighbors = (tileA: TileType, allowAll: boolean) => {
                  setWfcDraftRules((prev) => {
                    const next = cloneWfcRulesets(prev);
                    const rs = next[selectedWfcKind];
                    if (!rs || !rs.rules[tileA]) return prev;
                    const allIds = Object.values(rs.rules).map((r) => r.tileId);
                    if (allowAll) {
                      rs.rules[tileA].allowedNeighbors = [...allIds];
                      for (const other of allIds) {
                        if (!rs.rules[other].allowedNeighbors.includes(tileA)) {
                          rs.rules[other].allowedNeighbors.push(tileA);
                        }
                      }
                    } else {
                      rs.rules[tileA].allowedNeighbors = [tileA];
                      for (const other of allIds) {
                        if (other !== tileA) {
                          rs.rules[other].allowedNeighbors = rs.rules[other].allowedNeighbors.filter((t) => t !== tileA);
                        }
                      }
                    }
                    return next;
                  });
                };

                const availableTilesToAdd = Object.values(TILE_DEFINITIONS).filter(
                  (t) => !activeRuleset.rules[t.id]
                );
                const inspectedRuleA =
                  (selectedWfcTileId !== null && activeRuleset.rules[selectedWfcTileId]) ||
                  activeRuleset.rules[activeRuleset.defaultTile] ||
                  ruleList[0];

                const toggleMacroAdjacency = (biomeA: MacroBiomeId, biomeB: MacroBiomeId) => {
                  if (biomeA === biomeB) return;
                  setWfcHierarchyDraft((prev) => {
                    const next = cloneWfcHierarchyConfig(prev);
                    const listA = next.level1.biomeAdjacency[biomeA] || [biomeA];
                    const listB = next.level1.biomeAdjacency[biomeB] || [biomeB];
                    const has = listA.includes(biomeB);
                    if (has) {
                      next.level1.biomeAdjacency[biomeA] = listA.filter((x) => x !== biomeB);
                      next.level1.biomeAdjacency[biomeB] = listB.filter((x) => x !== biomeA);
                    } else {
                      next.level1.biomeAdjacency[biomeA] = [...listA, biomeB];
                      next.level1.biomeAdjacency[biomeB] = [...listB, biomeA];
                    }
                    next.level1.biomeAdjacency = symmetrizeMacroAdjacency(next.level1.biomeAdjacency);
                    return next;
                  });
                };

                const toggleVariationTile = (biome: MacroBiomeId, tid: TileType) => {
                  setWfcHierarchyDraft((prev) => {
                    const next = cloneWfcHierarchyConfig(prev);
                    const current = next.level3.variationSetsByBiome[biome] || [];
                    if (current.includes(tid)) {
                      if (current.length <= 2) return prev; // mantém no mínimo 2 variações
                      next.level3.variationSetsByBiome[biome] = current.filter((t) => t !== tid);
                    } else {
                      next.level3.variationSetsByBiome[biome] = [...current, tid];
                    }
                    return next;
                  });
                };

                return (
                  <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-2 text-xs">
                    {/* Cabeçalho Único + Ações Globais + 4 Sub-abas */}
                    <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 pb-2">
                        <div>
                          <span className="font-bold text-amber-300 text-sm block">
                            Editor WFC Hierárquico (3 Níveis) — Regiões, Chunks &amp; Blocos
                          </span>
                          <span className="text-[11px] text-neutral-400">
                            Configure macro-biomas (5-10 chunks), blend de fronteira (10-30 tiles), variações 10x10 e valide no Preview 3x3.
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            onClick={() => saveAndApplyWfcAll(false)}
                            className="px-3 py-1.5 rounded rpg-button text-xs font-bold text-emerald-300 flex items-center gap-1 cursor-pointer"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>Salvar &amp; Aplicar</span>
                          </button>
                          <button
                            onClick={() => GameRegistry.exportFullPackageJSON()}
                            className="px-2.5 py-1.5 rounded rpg-button text-xs font-semibold text-sky-300 flex items-center gap-1 cursor-pointer"
                          >
                            <FolderDown className="w-3.5 h-3.5" />
                            <span>Exportar JSON</span>
                          </button>
                          <button
                            onClick={() => {
                              GameRegistry.resetWfcRulesets();
                              const freshRules = cloneWfcRulesets(DEFAULT_WFC_RULESETS);
                              const freshHierarchy = cloneWfcHierarchyConfig(DEFAULT_WFC_HIERARCHY_CONFIG);
                              setWfcDraftRules(freshRules);
                              setWfcHierarchyDraft(freshHierarchy);
                              engineRef.current?.world.invalidateChunks();
                              mapChunkCacheRef.current.clear();
                              if (wfcEditorSubTab === 'preview') {
                                runWfc3x3EditorPreview(wfcPreviewSeed, freshHierarchy, freshRules);
                              }
                              showToast('Configuração WFC 3 Níveis padrão restaurada!');
                            }}
                            className="px-2.5 py-1.5 rounded bg-rose-950/70 hover:bg-rose-900 border border-rose-700/70 text-rose-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Restaurar padrão</span>
                          </button>
                        </div>
                      </div>

                      {/* Barra das 4 Sub-abas WFC */}
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            ['level1', '1. Regiões (Nível 1)'],
                            ['level2', '2. Chunks (Nível 2)'],
                            ['level3', '3. Blocos (Nível 3)'],
                            ['preview', '4. Preview (3x3 Chunks)'],
                          ] as const
                        ).map(([subKey, subLabel]) => (
                          <button
                            key={subKey}
                            onClick={() => setWfcEditorSubTab(subKey)}
                            className={`px-3 py-1.5 rounded text-xs font-bold border transition cursor-pointer ${
                              wfcEditorSubTab === subKey
                                ? 'bg-amber-600/30 border-amber-400 text-amber-200 shadow'
                                : 'bg-black/50 border-neutral-700 text-neutral-400 hover:text-neutral-200'
                            }`}
                          >
                            {subLabel}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* SUB-ABA 1: REGIÕES (NÍVEL 1) */}
                    {wfcEditorSubTab === 'level1' && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2.5">
                            <span className="font-bold text-amber-300 text-xs block border-b border-neutral-800 pb-1">
                              Escala Macro, Regiões Únicas &amp; Chunks Surpresa
                            </span>
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-neutral-300">Mín. Chunks por Região ({wfcHierarchyDraft.level1.minRegionChunks}x{wfcHierarchyDraft.level1.minRegionChunks}):</span>
                                <input
                                  type="range"
                                  min={5}
                                  max={10}
                                  value={wfcHierarchyDraft.level1.minRegionChunks}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    setWfcHierarchyDraft((prev) => {
                                      const next = cloneWfcHierarchyConfig(prev);
                                      next.level1.minRegionChunks = val;
                                      if (next.level1.maxRegionChunks < val) next.level1.maxRegionChunks = val;
                                      return next;
                                    });
                                  }}
                                  className="w-32 accent-amber-500 cursor-pointer"
                                />
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-neutral-300">Máx. Chunks por Região ({wfcHierarchyDraft.level1.maxRegionChunks}x{wfcHierarchyDraft.level1.maxRegionChunks}):</span>
                                <input
                                  type="range"
                                  min={5}
                                  max={10}
                                  value={wfcHierarchyDraft.level1.maxRegionChunks}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    setWfcHierarchyDraft((prev) => {
                                      const next = cloneWfcHierarchyConfig(prev);
                                      next.level1.maxRegionChunks = Math.max(next.level1.minRegionChunks, val);
                                      return next;
                                    });
                                  }}
                                  className="w-32 accent-amber-500 cursor-pointer"
                                />
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-neutral-300">Taxa de Chunks Surpresa ({wfcHierarchyDraft.level1.surpriseChunkPercent}%):</span>
                                <input
                                  type="range"
                                  min={0}
                                  max={15}
                                  value={wfcHierarchyDraft.level1.surpriseChunkPercent}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    setWfcHierarchyDraft((prev) => {
                                      const next = cloneWfcHierarchyConfig(prev);
                                      next.level1.surpriseChunkPercent = val;
                                      return next;
                                    });
                                  }}
                                  className="w-32 accent-amber-500 cursor-pointer"
                                />
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-neutral-300">Regiões Únicas por Run ({wfcHierarchyDraft.level1.uniqueRegionsPerRun}):</span>
                                <input
                                  type="range"
                                  min={3}
                                  max={5}
                                  value={wfcHierarchyDraft.level1.uniqueRegionsPerRun}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    setWfcHierarchyDraft((prev) => {
                                      const next = cloneWfcHierarchyConfig(prev);
                                      next.level1.uniqueRegionsPerRun = val;
                                      return next;
                                    });
                                  }}
                                  className="w-32 accent-purple-500 cursor-pointer"
                                />
                              </div>
                            </div>
                          </div>

                          <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2">
                            <span className="font-bold text-amber-300 text-xs block border-b border-neutral-800 pb-1">
                              Pesos Globais dos Macro-Biomas (0 a 100)
                            </span>
                            {macroKeys.map((bKey) => {
                              const info = MACRO_BIOME_LABELS[bKey];
                              const weight = wfcHierarchyDraft.level1.biomeWeights[bKey] ?? 50;
                              return (
                                <div key={bKey} className="flex items-center gap-2 bg-black/40 p-1.5 rounded border border-neutral-800">
                                  <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: info.color }} />
                                  <span className="w-28 text-neutral-200 font-medium">{info.icon} {info.name}</span>
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    value={weight}
                                    onChange={(e) => {
                                      const val = Number(e.target.value);
                                      setWfcHierarchyDraft((prev) => {
                                        const next = cloneWfcHierarchyConfig(prev);
                                        next.level1.biomeWeights[bKey] = val;
                                        return next;
                                      });
                                    }}
                                    className="flex-1 accent-amber-500 cursor-pointer"
                                  />
                                  <span className="w-8 text-right font-mono text-amber-300 font-bold">{weight}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2">
                          <span className="font-bold text-amber-300 text-xs block">
                            Regras de Adjacência entre Macro-Biomas (Ex: Deserto nunca encosta em Tundra)
                          </span>
                          <div className="overflow-x-auto">
                            <table className="border-collapse text-[11px] font-mono">
                              <thead>
                                <tr>
                                  <th className="p-1.5 text-left text-neutral-400 border border-neutral-800 bg-black/50">Bioma A \ Bioma B</th>
                                  {macroKeys.map((colKey) => (
                                    <th key={colKey} className="p-1.5 border border-neutral-800 bg-black/50 text-center min-w-[74px]">
                                      {MACRO_BIOME_LABELS[colKey].icon} {MACRO_BIOME_LABELS[colKey].name}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {macroKeys.map((rowKey) => (
                                  <tr key={rowKey}>
                                    <td className="p-1.5 border border-neutral-800 bg-black/40 text-neutral-200 font-semibold whitespace-nowrap">
                                      {MACRO_BIOME_LABELS[rowKey].icon} {MACRO_BIOME_LABELS[rowKey].name}
                                    </td>
                                    {macroKeys.map((colKey) => {
                                      const allowed = (wfcHierarchyDraft.level1.biomeAdjacency[rowKey] || []).includes(colKey);
                                      return (
                                        <td key={colKey} className="p-1.5 border border-neutral-800 text-center bg-black/20">
                                          <input
                                            type="checkbox"
                                            checked={allowed}
                                            disabled={rowKey === colKey}
                                            onChange={() => toggleMacroAdjacency(rowKey, colKey)}
                                            className="accent-emerald-500 cursor-pointer disabled:opacity-50"
                                          />
                                        </td>
                                      );
                                    })}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* SUB-ABA 2: CHUNKS (NÍVEL 2) */}
                    {wfcEditorSubTab === 'level2' && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2.5">
                            <span className="font-bold text-cyan-300 text-xs block border-b border-neutral-800 pb-1">
                              Zonas de Blend de Fronteira &amp; Mini-Áreas
                            </span>
                            <div className="space-y-2">
                              <div>
                                <div className="flex justify-between text-neutral-200 mb-1">
                                  <span>Largura da Zona de Blend (10-30 tiles):</span>
                                  <span className="font-mono text-emerald-300 font-bold">{wfcHierarchyDraft.level2.blendWidthTiles} tiles</span>
                                </div>
                                <input
                                  type="range"
                                  min={10}
                                  max={30}
                                  value={wfcHierarchyDraft.level2.blendWidthTiles}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    setWfcHierarchyDraft((prev) => {
                                      const next = cloneWfcHierarchyConfig(prev);
                                      next.level2.blendWidthTiles = val;
                                      return next;
                                    });
                                  }}
                                  className="w-full accent-emerald-500 cursor-pointer"
                                />
                                <p className="text-[10px] text-neutral-400 mt-1">
                                  Quando dois biomas diferentes se tocam, a borda cria transição gradual orgânica (ex: floresta → arbusto → grama alta → campo).
                                </p>
                              </div>

                              <div>
                                <div className="flex justify-between text-neutral-200 mb-1">
                                  <span>Frequência das Mini-Áreas no Chunk (2-3 bolsos):</span>
                                  <span className="font-mono text-amber-300 font-bold">{wfcHierarchyDraft.level2.miniAreaFrequency}%</span>
                                </div>
                                <input
                                  type="range"
                                  min={10}
                                  max={85}
                                  value={wfcHierarchyDraft.level2.miniAreaFrequency}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    setWfcHierarchyDraft((prev) => {
                                      const next = cloneWfcHierarchyConfig(prev);
                                      next.level2.miniAreaFrequency = val;
                                      return next;
                                    });
                                  }}
                                  className="w-full accent-amber-500 cursor-pointer"
                                />
                              </div>
                            </div>
                          </div>

                          <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2">
                            <div className="flex items-center justify-between border-b border-neutral-800 pb-1">
                              <span className="font-bold text-amber-300 text-xs">Mini-Áreas por Bioma</span>
                              <select
                                value={selectedMacroBiome}
                                onChange={(e) => setSelectedMacroBiome(e.target.value as MacroBiomeId)}
                                className="px-2 py-1 bg-black/70 border border-neutral-700 rounded text-amber-200 text-xs font-bold"
                              >
                                {macroKeys.map((k) => (
                                  <option key={k} value={k}>
                                    {MACRO_BIOME_LABELS[k].icon} {MACRO_BIOME_LABELS[k].name}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="space-y-2">
                              {(wfcHierarchyDraft.level2.miniAreasByBiome[selectedMacroBiome] || []).map((rule, idx) => (
                                <div key={rule.type} className="p-2 bg-black/40 rounded border border-neutral-800 space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <label className="flex items-center gap-2 font-semibold text-neutral-200 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={rule.enabled}
                                        onChange={(e) => {
                                          const checked = e.target.checked;
                                          setWfcHierarchyDraft((prev) => {
                                            const next = cloneWfcHierarchyConfig(prev);
                                            next.level2.miniAreasByBiome[selectedMacroBiome][idx].enabled = checked;
                                            return next;
                                          });
                                        }}
                                        className="accent-emerald-500 cursor-pointer"
                                      />
                                      <span>{rule.label}</span>
                                    </label>
                                    <span className="font-mono text-amber-300 font-bold">{rule.weight}</span>
                                  </div>
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    value={rule.weight}
                                    onChange={(e) => {
                                      const val = Number(e.target.value);
                                      setWfcHierarchyDraft((prev) => {
                                        const next = cloneWfcHierarchyConfig(prev);
                                        next.level2.miniAreasByBiome[selectedMacroBiome][idx].weight = val;
                                        return next;
                                      });
                                    }}
                                    className="w-full accent-amber-500 cursor-pointer"
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* SUB-ABA 3: BLOCOS (NÍVEL 3) & MATRIZ DE ADJACÊNCIA */}
                    {wfcEditorSubTab === 'level3' && (
                      <div className="space-y-3">
                        {/* Seção A: Variações de Bloco 10x10 por Bioma */}
                        <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 pb-1.5">
                            <span className="font-bold text-emerald-300 text-xs">
                              Variações de Bloco 10x10 (Nível 3) — Mín. 5-8 tipos de solo/grama por bioma
                            </span>
                            <select
                              value={selectedMacroBiome}
                              onChange={(e) => setSelectedMacroBiome(e.target.value as MacroBiomeId)}
                              className="px-2 py-1 bg-black/70 border border-neutral-700 rounded text-amber-200 text-xs font-bold"
                            >
                              {macroKeys.map((k) => (
                                <option key={k} value={k}>
                                  {MACRO_BIOME_LABELS[k].icon} {MACRO_BIOME_LABELS[k].name} (
                                  {(wfcHierarchyDraft.level3.variationSetsByBiome[k] || []).length} variações)
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="flex items-center justify-between gap-2 bg-black/40 p-2 rounded border border-neutral-800">
                              <span className="text-neutral-300">Tamanho do Sub-Bloco ({wfcHierarchyDraft.level3.blockSizeTiles}x{wfcHierarchyDraft.level3.blockSizeTiles}):</span>
                              <input
                                type="range"
                                min={5}
                                max={20}
                                value={wfcHierarchyDraft.level3.blockSizeTiles}
                                onChange={(e) => {
                                  const val = Number(e.target.value);
                                  setWfcHierarchyDraft((prev) => {
                                    const next = cloneWfcHierarchyConfig(prev);
                                    next.level3.blockSizeTiles = val;
                                    return next;
                                  });
                                }}
                                className="w-32 accent-emerald-500 cursor-pointer"
                              />
                            </div>
                            <div className="flex items-center justify-between gap-2 bg-black/40 p-2 rounded border border-neutral-800">
                              <span className="text-neutral-300">Intensidade de Alternância ({wfcHierarchyDraft.level3.variationStrength}%):</span>
                              <input
                                type="range"
                                min={10}
                                max={100}
                                value={wfcHierarchyDraft.level3.variationStrength}
                                onChange={(e) => {
                                  const val = Number(e.target.value);
                                  setWfcHierarchyDraft((prev) => {
                                    const next = cloneWfcHierarchyConfig(prev);
                                    next.level3.variationStrength = val;
                                    return next;
                                  });
                                }}
                                className="w-32 accent-emerald-500 cursor-pointer"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {VARIATION_CANDIDATES.map((tid) => {
                              const def = TILE_DEFINITIONS[tid];
                              const activeList = wfcHierarchyDraft.level3.variationSetsByBiome[selectedMacroBiome] || [];
                              const active = activeList.includes(tid);
                              return (
                                <button
                                  key={tid}
                                  onClick={() => toggleVariationTile(selectedMacroBiome, tid)}
                                  className={`px-2 py-1 rounded border text-[11px] flex items-center gap-1.5 cursor-pointer transition ${
                                    active
                                      ? 'bg-emerald-950/80 border-emerald-500 text-emerald-200 font-semibold'
                                      : 'bg-black/40 border-neutral-800 text-neutral-500 hover:text-neutral-300'
                                  }`}
                                >
                                  <span
                                    className="w-3 h-3 rounded-sm border border-white/20 shrink-0"
                                    style={{ backgroundColor: def?.colorFallback || '#444' }}
                                  />
                                  <span>{def?.name || `Tile ${tid}`}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Seção B: Ruleset WFC por Camada / Bioma + Pesos + Afinidade + Adição Manual */}
                        <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 pb-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <label className="text-[11px] font-bold text-amber-300">Ruleset WFC (Tiles &amp; Pesos):</label>
                              <select
                                value={selectedWfcKind}
                                onChange={(e) => {
                                  setSelectedWfcKind(e.target.value as WfcLayerKind);
                                  setSelectedWfcTileId(null);
                                }}
                                className="p-1.5 bg-black/70 border border-neutral-700 rounded text-amber-300 font-bold text-xs min-w-[240px]"
                              >
                                {(Object.keys(wfcDraftRules) as WfcLayerKind[]).map((k) => (
                                  <option key={k} value={k}>
                                    {wfcDraftRules[k].label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            {availableTilesToAdd.length > 0 && (
                              <div className="flex items-center gap-1.5">
                                <select
                                  value={availableTilesToAdd.some((t) => t.id === wfcAddTileId) ? wfcAddTileId : availableTilesToAdd[0].id}
                                  onChange={(e) => setWfcAddTileId(Number(e.target.value) as TileType)}
                                  className="p-1 bg-black/70 border border-neutral-700 rounded text-emerald-200 text-[11px] max-w-[165px]"
                                >
                                  {availableTilesToAdd.map((t) => (
                                    <option key={t.id} value={t.id}>
                                      {t.name} (#{t.id})
                                    </option>
                                  ))}
                                </select>
                                <button
                                  onClick={() => {
                                    const pick = availableTilesToAdd.some((t) => t.id === wfcAddTileId)
                                      ? wfcAddTileId
                                      : availableTilesToAdd[0].id;
                                    addTileToActiveRuleset(pick);
                                  }}
                                  className="px-2 py-1 rounded bg-emerald-800/80 hover:bg-emerald-700 border border-emerald-500/70 text-emerald-100 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                  <span>Incluir Tile</span>
                                </button>
                              </div>
                            )}
                          </div>
                          <span className="text-[11px] text-neutral-400 block">{activeRuleset.description}</span>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                            {ruleList.map((rule) => {
                              const def = TILE_DEFINITIONS[rule.tileId];
                              const isInspected = inspectedRuleA?.tileId === rule.tileId;
                              const isDefaultTile = rule.tileId === activeRuleset.defaultTile;
                              return (
                                <div
                                  key={rule.tileId}
                                  className={`flex items-center gap-2 p-1.5 rounded border transition ${
                                    isInspected ? 'bg-amber-950/30 border-amber-500/60' : 'bg-black/40 border-neutral-800'
                                  }`}
                                >
                                  <button
                                    onClick={() => setSelectedWfcTileId(rule.tileId)}
                                    title="Inspecionar vizinhos deste tile"
                                    className="flex items-center gap-1.5 w-36 text-left cursor-pointer shrink-0"
                                  >
                                    <span
                                      className="w-3.5 h-3.5 rounded-sm border border-white/25 shrink-0"
                                      style={{ backgroundColor: def?.colorFallback || '#555' }}
                                    />
                                    <span className="truncate text-neutral-200 font-medium text-[11px]">
                                      {def?.name || `Tile ${rule.tileId}`}
                                    </span>
                                  </button>
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    value={rule.weight}
                                    onChange={(e) => updateTileWeight(rule.tileId, Number(e.target.value))}
                                    className="flex-1 accent-amber-500 cursor-pointer"
                                  />
                                  <span className="w-7 text-right font-mono text-amber-300 font-bold text-[11px]">
                                    {rule.weight}
                                  </span>
                                  {!isDefaultTile && ruleList.length > 2 && (
                                    <button
                                      onClick={() => removeTileFromActiveRuleset(rule.tileId)}
                                      title="Remover tile do ruleset"
                                      className="p-0.5 text-neutral-500 hover:text-rose-400 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Seção C: Inspetor Manual de Adjacência & Afinidade por Tile (Tile A -> Vizinhos B) */}
                        {inspectedRuleA && (
                          <div className="p-3 bg-neutral-900/90 rounded border border-amber-700/40 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 pb-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className="w-4 h-4 rounded-sm border border-white/30 shrink-0"
                                  style={{ backgroundColor: TILE_DEFINITIONS[inspectedRuleA.tileId]?.colorFallback || '#555' }}
                                />
                                <span className="font-bold text-amber-300 text-xs">
                                  Inspetor Manual WFC: {TILE_DEFINITIONS[inspectedRuleA.tileId]?.name || inspectedRuleA.tileId}
                                </span>
                                <span className="text-[10px] font-mono text-neutral-400">
                                  ({inspectedRuleA.allowedNeighbors.length}/{ruleList.length} vizinhos permitidos)
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  onClick={() => setInspectorAllNeighbors(inspectedRuleA.tileId, true)}
                                  className="px-2 py-0.5 rounded bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-600/60 text-emerald-200 text-[10px] font-bold cursor-pointer"
                                >
                                  Permitir Todos
                                </button>
                                <button
                                  onClick={() => setInspectorAllNeighbors(inspectedRuleA.tileId, false)}
                                  className="px-2 py-0.5 rounded bg-rose-950/70 hover:bg-rose-900 border border-rose-700/60 text-rose-200 text-[10px] font-bold cursor-pointer"
                                >
                                  Restringir (Só Si Mesmo)
                                </button>
                                <button
                                  onClick={() => saveAndApplyWfcAll(false)}
                                  className="px-2.5 py-0.5 rounded bg-amber-700 hover:bg-amber-600 text-white text-[10px] font-bold cursor-pointer"
                                >
                                  Aplicar &amp; Invalidar Chunks
                                </button>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-3 bg-black/40 p-2 rounded border border-neutral-800">
                              <span className="text-[11px] text-neutral-300">
                                Afinidade de Manchas (clusterAffinity ={' '}
                                <strong className="text-amber-300 font-mono">{(inspectedRuleA.clusterAffinity ?? 3.5).toFixed(1)}x</strong>):
                              </span>
                              <input
                                type="range"
                                min={1}
                                max={8}
                                step={0.5}
                                value={inspectedRuleA.clusterAffinity ?? 3.5}
                                onChange={(e) => updateTileAffinity(inspectedRuleA.tileId, Number(e.target.value))}
                                className="w-40 accent-amber-500 cursor-pointer"
                              />
                              <span className="text-[10px] text-neutral-500">
                                Valores maiores agrupam este tile em clareiras/veios orgânicos contíguos.
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {ruleList.map((cand) => {
                                const def = TILE_DEFINITIONS[cand.tileId];
                                const isSelf = cand.tileId === inspectedRuleA.tileId;
                                const allowed = inspectedRuleA.allowedNeighbors.includes(cand.tileId);
                                return (
                                  <button
                                    key={cand.tileId}
                                    disabled={isSelf}
                                    onClick={() => toggleTileAdjacency(inspectedRuleA.tileId, cand.tileId)}
                                    className={`px-2 py-1 rounded border text-[11px] flex items-center gap-1.5 transition cursor-pointer disabled:opacity-75 ${
                                      allowed
                                        ? 'bg-emerald-950/75 border-emerald-500/80 text-emerald-100 font-semibold'
                                        : 'bg-black/50 border-neutral-800 text-neutral-500 hover:border-neutral-600 hover:text-neutral-300'
                                    }`}
                                  >
                                    <span
                                      className="w-2.5 h-2.5 rounded-sm border border-white/25 shrink-0"
                                      style={{ backgroundColor: def?.colorFallback || '#555' }}
                                    />
                                    <span>{def?.name || cand.tileId}</span>
                                    <span className="text-[9px] font-mono opacity-80">{isSelf ? 'BASE' : allowed ? 'SIM' : 'NÃO'}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Matriz de Adjacência Tile A x Tile B */}
                        <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2">
                          <span className="font-bold text-amber-300 text-xs block">
                            Matriz Completa de Adjacência (Tile A pode encostar em Tile B? — Simétrica)
                          </span>
                          <div className="overflow-x-auto">
                            <table className="border-collapse text-[10px] font-mono">
                              <thead>
                                <tr>
                                  <th className="p-1 text-left text-neutral-400 border border-neutral-800 bg-black/50">Tile A \ Tile B</th>
                                  {ruleList.map((col) => {
                                    const cDef = TILE_DEFINITIONS[col.tileId];
                                    return (
                                      <th
                                        key={col.tileId}
                                        title={cDef?.name}
                                        className="p-1 border border-neutral-800 bg-black/50 text-center min-w-[34px]"
                                      >
                                        <span
                                          className="inline-block w-3 h-3 rounded-sm border border-white/25"
                                          style={{ backgroundColor: cDef?.colorFallback || '#555' }}
                                        />
                                        <div className="text-[8px] text-neutral-400 truncate max-w-[44px]">
                                          {(cDef?.name || '').slice(0, 6)}
                                        </div>
                                      </th>
                                    );
                                  })}
                                </tr>
                              </thead>
                              <tbody>
                                {ruleList.map((row) => {
                                  const rDef = TILE_DEFINITIONS[row.tileId];
                                  return (
                                    <tr key={row.tileId}>
                                      <td
                                        onClick={() => setSelectedWfcTileId(row.tileId)}
                                        className="p-1 border border-neutral-800 bg-black/40 text-neutral-200 font-semibold whitespace-nowrap cursor-pointer hover:text-amber-300"
                                      >
                                        <span
                                          className="inline-block w-2.5 h-2.5 rounded-sm mr-1 align-middle"
                                          style={{ backgroundColor: rDef?.colorFallback || '#555' }}
                                        />
                                        {rDef?.name || row.tileId}
                                      </td>
                                      {ruleList.map((col) => {
                                        const allowed = row.allowedNeighbors.includes(col.tileId);
                                        const isSelf = row.tileId === col.tileId;
                                        return (
                                          <td key={col.tileId} className="p-1 border border-neutral-800 text-center bg-black/20">
                                            <input
                                              type="checkbox"
                                              checked={allowed}
                                              disabled={isSelf}
                                              onChange={() => toggleTileAdjacency(row.tileId, col.tileId)}
                                              className="accent-emerald-500 cursor-pointer disabled:opacity-60"
                                            />
                                          </td>
                                        );
                                      })}
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* SUB-ABA 4: PREVIEW 3x3 CHUNKS (300x300 TILES) */}
                    {wfcEditorSubTab === 'preview' && (
                      <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 pb-2">
                          <div>
                            <span className="font-bold text-cyan-300 text-xs block">
                              Preview Ao Vivo 3x3 Chunks (300x300 tiles — Níveis 1, 2 e 3 + Zonas de Blend)
                            </span>
                            <span className="text-[10px] text-neutral-400">
                              Cada pixel representa 1 tile. Teste seeds diferentes e clique em &quot;Aplicar ao Mundo&quot;.
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input
                              type="number"
                              value={wfcPreviewSeed}
                              onChange={(e) => setWfcPreviewSeed(Number(e.target.value) || 1)}
                              className="w-24 px-2 py-1 bg-black/70 border border-neutral-700 rounded text-xs font-mono text-amber-200"
                            />
                            <button
                              onClick={() => runWfc3x3EditorPreview(wfcPreviewSeed, wfcHierarchyDraft, wfcDraftRules)}
                              className="px-2.5 py-1 rounded rpg-button text-xs font-bold text-cyan-300 cursor-pointer"
                            >
                              Gerar 3x3 Preview
                            </button>
                            <button
                              onClick={() => {
                                const nextSeed = Math.floor(1000 + Math.random() * 90000);
                                setWfcPreviewSeed(nextSeed);
                                runWfc3x3EditorPreview(nextSeed, wfcHierarchyDraft, wfcDraftRules);
                              }}
                              className="px-2.5 py-1 rounded bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-xs text-neutral-200 cursor-pointer"
                            >
                              Nova Seed
                            </button>
                            <button
                              onClick={() => saveAndApplyWfcAll(true)}
                              className="px-3 py-1 rounded bg-emerald-700 hover:bg-emerald-600 border border-emerald-400 text-white text-xs font-bold cursor-pointer"
                            >
                              Aplicar ao Mundo
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-col lg:flex-row items-start gap-4">
                          <canvas
                            ref={wfcPreview3x3CanvasRef}
                            width={300}
                            height={300}
                            className="w-[300px] h-[300px] rounded border border-neutral-700 bg-black shrink-0"
                            style={{ imageRendering: 'pixelated' }}
                          />
                          <div className="flex-1 space-y-2 w-full">
                            {wfcPreview3x3Meta && (
                              <>
                                <div className="p-2 bg-black/50 rounded border border-neutral-800">
                                  <span className="text-[11px] font-bold text-purple-300 block mb-1">
                                    Regiões Únicas desta Run ({wfcPreview3x3Meta.uniqueRegionsInRun.length}):
                                  </span>
                                  <div className="flex flex-wrap gap-1.5">
                                    {wfcPreview3x3Meta.uniqueRegionsInRun.map((u) => (
                                      <span
                                        key={u.id}
                                        className="px-2 py-0.5 rounded bg-purple-950/70 border border-purple-700/70 text-[10px] text-purple-200"
                                      >
                                        {u.title} ({MACRO_BIOME_LABELS[u.biome].name} em Macro {u.macroOffsetX},{u.macroOffsetY})
                                      </span>
                                    ))}
                                  </div>
                                </div>

                                <div className="overflow-x-auto">
                                  <table className="w-full border-collapse text-[10px] font-mono">
                                    <thead>
                                      <tr className="bg-black/60 text-neutral-400">
                                        <th className="p-1 border border-neutral-800 text-left">Chunk</th>
                                        <th className="p-1 border border-neutral-800 text-left">Bioma</th>
                                        <th className="p-1 border border-neutral-800 text-left">Mini-Áreas</th>
                                        <th className="p-1 border border-neutral-800 text-center">Var. N3</th>
                                        <th className="p-1 border border-neutral-800 text-center">Flood-Fill</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {wfcPreview3x3Meta.chunksMeta.map((cm) => (
                                        <tr key={`${cm.cx},${cm.cy}`} className="bg-black/30">
                                          <td className="p-1 border border-neutral-800 text-amber-300">
                                            [{cm.cx}, {cm.cy}]
                                          </td>
                                          <td className="p-1 border border-neutral-800 text-neutral-200">
                                            {cm.biomeLabel}
                                            {cm.isUnique && <span className="ml-1 text-purple-300 font-bold">★Única</span>}
                                            {cm.isSurprise && <span className="ml-1 text-amber-300 font-bold">✦Surpresa</span>}
                                          </td>
                                          <td className="p-1 border border-neutral-800 text-neutral-300">
                                            {cm.miniAreas.join(', ')}
                                          </td>
                                          <td className="p-1 border border-neutral-800 text-center text-emerald-300">
                                            {cm.variationCount}
                                          </td>
                                          <td className="p-1 border border-neutral-800 text-center">
                                            <span className={cm.floodFillPassed ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                                              {cm.floodFillPassed ? 'OK' : 'ERR'}
                                            </span>
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* ABA 9b: PIPELINE HÍBRIDO DE CIDADES & GRAFO DE ESTRADAS (PATCH 1.6 - ETAPA A) */}
              {activeEditorTab === 'cities' && (() => {
                const settlementsList = engineRef.current
                  ? Array.from(engineRef.current.world.settlementManager.settlements.values())
                  : CANONICAL_SETTLEMENTS;
                const liveRoadGraph = buildRoadGraph(settlementsList, roadOverridesDraft);
                const factionKeys = Object.keys(FACTIONS);

                const applyCityAndRoadChanges = (regenWorld: boolean) => {
                  GameRegistry.saveCityConfig(cityConfigDraft);
                  GameRegistry.saveRoadGraphOverrides(roadOverridesDraft);
                  mapChunkCacheRef.current.clear();
                  if (regenWorld && engineRef.current) {
                    engineRef.current.rebuildCitiesAndRoads();
                    showToast('Cidades, distritos elevados e rede de estradas regenerados!');
                  } else {
                    showToast('Configurações de Cidades e Estradas salvas!');
                  }
                };

                return (
                  <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2 text-xs">
                    {/* Cabeçalho & Botões */}
                    <div className="p-3 bg-neutral-900/90 rounded border border-amber-700/40 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-amber-300 text-sm block">
                          Pipeline Híbrido de Cidades (4 Passos) & Rede de Estradas
                        </span>
                        <span className="text-[10px] text-neutral-400">
                          Terreno Perlin + L-Systems/Grid/Ruínas + BSP Parcelas + Interiores Multi-Andar (1–3 andares) + Grafo Global de Estradas
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            const resetCity = cloneCityGeneratorConfig({
                              ...cityConfigDraft,
                              factionArchetypes: { ...DEFAULT_FACTION_ARCHETYPES },
                              streetWidth: 3,
                              parcelMinSize: 6,
                              parcelMaxSize: 11,
                              manualDistrictTags: {},
                            });
                            const resetRoad = cloneRoadGraphOverrides(DEFAULT_ROAD_GRAPH_OVERRIDES);
                            setCityConfigDraft(resetCity);
                            setRoadOverridesDraft(resetRoad);
                            GameRegistry.resetCityAndRoadConfig();
                            mapChunkCacheRef.current.clear();
                            engineRef.current?.rebuildCitiesAndRoads();
                            showToast('Padrões de Cidades e Estradas restaurados!');
                          }}
                          className="px-2.5 py-1 rounded bg-neutral-800 hover:bg-neutral-700 border border-neutral-600 text-neutral-200 cursor-pointer"
                        >
                          Restaurar Padrões
                        </button>
                        <button
                          onClick={() => applyCityAndRoadChanges(true)}
                          className="px-3 py-1 rounded bg-amber-600 hover:bg-amber-500 text-black font-bold cursor-pointer"
                        >
                          Aplicar & Regenerar Mundo
                        </button>
                      </div>
                    </div>

                    {/* Grid Principal: Parâmetros + Arquetipos + District Tags */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      {/* Arquetipos por Facção */}
                      <div className="p-3 bg-neutral-900/80 rounded border border-neutral-800 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sky-300">Arquetipo Viário por Facção</span>
                          <button
                            onClick={() =>
                              setCityConfigDraft((prev) => ({
                                ...prev,
                                factionArchetypes: { ...DEFAULT_FACTION_ARCHETYPES },
                              }))
                            }
                            className="text-[10px] text-amber-300 hover:underline cursor-pointer"
                          >
                            Aplicar Arquetipos Raciais Padrão
                          </button>
                        </div>
                        <div className="max-h-44 overflow-y-auto space-y-1 pr-1">
                          {factionKeys.map((fId) => {
                            const f = FACTIONS[fId];
                            const curArch: CityArchetype =
                              cityConfigDraft.factionArchetypes[fId] ||
                              DEFAULT_FACTION_ARCHETYPES[fId] ||
                              'lsystems';
                            return (
                              <div
                                key={fId}
                                className="flex items-center justify-between gap-2 bg-black/40 px-2 py-1 rounded border border-neutral-800"
                              >
                                <span className="truncate text-[11px] text-neutral-200">
                                  {f.bannerIcon} {f.shortName}
                                </span>
                                <select
                                  value={curArch}
                                  onChange={(e) => {
                                    const val = e.target.value as CityArchetype;
                                    setCityConfigDraft((prev) => ({
                                      ...prev,
                                      factionArchetypes: { ...prev.factionArchetypes, [fId]: val },
                                    }));
                                  }}
                                  className="bg-neutral-950 border border-neutral-700 rounded px-1.5 py-0.5 text-[10px] text-amber-200"
                                >
                                  <option value="lsystems">L-Systems (Orgânico)</option>
                                  <option value="grid">Grid (Anão / Imperial)</option>
                                  <option value="ruin">Ruínas / Voronoi</option>
                                </select>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Sliders Urbanos & Tags Manuais de Distrito */}
                      <div className="p-3 bg-neutral-900/80 rounded border border-neutral-800 space-y-3">
                        <span className="font-bold text-emerald-300 block">Ruas, Parcelas BSP & District Tags</span>

                        <div className="grid grid-cols-3 gap-2">
                          <div className="bg-black/40 p-2 rounded border border-neutral-800">
                            <label className="text-[10px] text-neutral-400 block">
                              Largura Rua: <strong className="text-amber-300">{cityConfigDraft.streetWidth}t</strong>
                            </label>
                            <input
                              type="range"
                              min={2}
                              max={4}
                              value={cityConfigDraft.streetWidth}
                              onChange={(e) =>
                                setCityConfigDraft((prev) => ({
                                  ...prev,
                                  streetWidth: Number(e.target.value),
                                }))
                              }
                              className="w-full accent-amber-400"
                            />
                          </div>
                          <div className="bg-black/40 p-2 rounded border border-neutral-800">
                            <label className="text-[10px] text-neutral-400 block">
                              Lote Mín: <strong className="text-sky-300">{cityConfigDraft.parcelMinSize}</strong>
                            </label>
                            <input
                              type="range"
                              min={6}
                              max={9}
                              value={cityConfigDraft.parcelMinSize}
                              onChange={(e) => {
                                const minV = Number(e.target.value);
                                setCityConfigDraft((prev) => ({
                                  ...prev,
                                  parcelMinSize: minV,
                                  parcelMaxSize: Math.max(prev.parcelMaxSize, minV + 1),
                                }));
                              }}
                              className="w-full accent-sky-400"
                            />
                          </div>
                          <div className="bg-black/40 p-2 rounded border border-neutral-800">
                            <label className="text-[10px] text-neutral-400 block">
                              Lote Máx: <strong className="text-sky-300">{cityConfigDraft.parcelMaxSize}</strong>
                            </label>
                            <input
                              type="range"
                              min={9}
                              max={12}
                              value={cityConfigDraft.parcelMaxSize}
                              onChange={(e) => {
                                const maxV = Number(e.target.value);
                                setCityConfigDraft((prev) => ({
                                  ...prev,
                                  parcelMaxSize: maxV,
                                  parcelMinSize: Math.min(prev.parcelMinSize, maxV - 1),
                                }));
                              }}
                              className="w-full accent-sky-400"
                            />
                          </div>
                        </div>

                        {/* Editor Manual de District Tag por Quadrante */}
                        <div className="pt-2 border-t border-neutral-800 space-y-2">
                          <span className="text-[11px] font-semibold text-neutral-200 block">
                            Override Manual de District Tag (por Cidade & Quadrante)
                          </span>
                          <div className="grid grid-cols-4 gap-1.5">
                            <select
                              value={manualTagSettlementId}
                              onChange={(e) => setManualTagSettlementId(e.target.value)}
                              className="col-span-2 bg-neutral-950 border border-neutral-700 rounded px-1.5 py-1 text-[10px]"
                            >
                              {settlementsList.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name}
                                </option>
                              ))}
                            </select>
                            <select
                              value={manualTagQuadrant}
                              onChange={(e) => setManualTagQuadrant(e.target.value as any)}
                              className="bg-neutral-950 border border-neutral-700 rounded px-1.5 py-1 text-[10px]"
                            >
                              <option value="NW">Quadrante NW</option>
                              <option value="NE">Quadrante NE</option>
                              <option value="SW">Quadrante SW</option>
                              <option value="SE">Quadrante SE</option>
                            </select>
                            <select
                              value={manualTagValue}
                              onChange={(e) => setManualTagValue(e.target.value as DistrictTag)}
                              className="bg-neutral-950 border border-neutral-700 rounded px-1.5 py-1 text-[10px]"
                            >
                              {(Object.keys(DISTRICT_STYLE_INFO) as DistrictTag[]).map((tag) => (
                                <option key={tag} value={tag}>
                                  {DISTRICT_STYLE_INFO[tag].label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <button
                              onClick={() => {
                                const key = `${manualTagSettlementId}:${manualTagQuadrant}`;
                                setCityConfigDraft((prev) => ({
                                  ...prev,
                                  manualDistrictTags: { ...prev.manualDistrictTags, [key]: manualTagValue },
                                }));
                              }}
                              className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-semibold text-[10px] cursor-pointer"
                            >
                              + Aplicar Tag no Quadrante
                            </button>
                            <span className="text-[10px] text-neutral-400">
                              Overrides ativos: {Object.keys(cityConfigDraft.manualDistrictTags).length}
                            </span>
                          </div>
                          {Object.keys(cityConfigDraft.manualDistrictTags).length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {Object.entries(cityConfigDraft.manualDistrictTags).map(([k, v]) => (
                                <button
                                  key={k}
                                  onClick={() => {
                                    setCityConfigDraft((prev) => {
                                      const next = { ...prev.manualDistrictTags };
                                      delete next[k];
                                      return { ...prev, manualDistrictTags: next };
                                    });
                                  }}
                                  className="px-1.5 py-0.5 rounded bg-neutral-800 border border-neutral-700 text-[9px] text-amber-200 hover:border-rose-500 cursor-pointer"
                                  title="Clique para remover"
                                >
                                  {k} → {v} ×
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Preview ao Vivo (3 Tamanhos: Vilarejo / Cidade / Metrópole) */}
                    <div className="p-3 bg-neutral-900/80 rounded border border-neutral-800 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-amber-300">Preview Ao Vivo — 3 Tamanhos</span>
                        <div className="flex items-center gap-2">
                          <select
                            value={cityPreviewFactionId}
                            onChange={(e) => setCityPreviewFactionId(e.target.value)}
                            className="bg-neutral-950 border border-neutral-700 rounded px-2 py-0.5 text-[10px]"
                          >
                            {factionKeys.map((fId) => (
                              <option key={fId} value={fId}>
                                {FACTIONS[fId].bannerIcon} {FACTIONS[fId].shortName} (
                                {cityConfigDraft.factionArchetypes[fId] || DEFAULT_FACTION_ARCHETYPES[fId] || 'lsystems'})
                              </option>
                            ))}
                          </select>
                          <button
                            onClick={() => setCityPreviewSeed((s) => s + 13)}
                            className="px-2 py-0.5 rounded bg-neutral-800 hover:bg-neutral-700 border border-neutral-600 text-[10px] cursor-pointer"
                          >
                            Nova Seed ({cityPreviewSeed})
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        {(
                          [
                            ['village', 'Vilarejo', cityPreviewVillageRef],
                            ['city', 'Cidade', cityPreviewCityRef],
                            ['metropolis', 'Metrópole', cityPreviewMetropolisRef],
                          ] as const
                        ).map(([sizeKey, title, ref]) => {
                          const meta = cityPreviewsMeta?.[sizeKey];
                          return (
                            <div
                              key={sizeKey}
                              className="p-2 bg-black/50 rounded border border-neutral-800 flex flex-col items-center gap-1.5"
                            >
                              <div className="w-full flex items-center justify-between text-[10px]">
                                <span className="font-bold text-neutral-100">{title}</span>
                                <span className="text-amber-300 font-mono">{meta?.archetype || '...'}</span>
                              </div>
                              <canvas
                                ref={ref}
                                width={100}
                                height={100}
                                className="w-28 h-28 rounded border border-neutral-700"
                                style={{ imageRendering: 'pixelated' }}
                              />
                              {meta && (
                                <div className="w-full text-[9px] text-neutral-400 space-y-0.5">
                                  <div>
                                    Ruas: <strong className="text-neutral-200">{meta.streetTilesCount}t</strong> · Parcelas:{' '}
                                    <strong className="text-neutral-200">{meta.parcelCount}</strong>
                                  </div>
                                  <div>
                                    Distritos Z+: <strong className="text-sky-300">{meta.highDistrictCount}t</strong> · Multi-Andar:{' '}
                                    <strong className="text-amber-300">{meta.multiFloorBuildingsCount}</strong>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Editor do Grafo de Estradas Inter-Cidades */}
                    <div className="p-3 bg-neutral-900/80 rounded border border-neutral-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-amber-300">
                          Grafo Global de Estradas Inter-Cidades ({liveRoadGraph.nodes.length} nós · {liveRoadGraph.edges.length} rotas)
                        </span>
                        <span className="text-[10px] text-neutral-400">
                          Ouro: Primária (3t) · Prata: Secundária (2t) · Marrom: Trilha (2t)
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <canvas
                          ref={roadGraphCanvasRef}
                          width={320}
                          height={200}
                          className="w-full h-48 rounded border border-neutral-700 bg-neutral-950"
                        />

                        <div className="space-y-2">
                          <div className="p-2 bg-black/40 rounded border border-neutral-800 space-y-1.5">
                            <span className="text-[10px] font-semibold text-sky-300 block">
                              Forçar Nova Conexão Direta
                            </span>
                            <div className="grid grid-cols-3 gap-1">
                              <select
                                value={forceFromNodeId}
                                onChange={(e) => setForceFromNodeId(e.target.value)}
                                className="bg-neutral-950 border border-neutral-700 rounded px-1 py-0.5 text-[10px]"
                              >
                                {liveRoadGraph.nodes.map((n) => (
                                  <option key={n.id} value={n.id}>
                                    {n.name}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={forceToNodeId}
                                onChange={(e) => setForceToNodeId(e.target.value)}
                                className="bg-neutral-950 border border-neutral-700 rounded px-1 py-0.5 text-[10px]"
                              >
                                {liveRoadGraph.nodes.map((n) => (
                                  <option key={n.id} value={n.id}>
                                    {n.name}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={forceEdgeTier}
                                onChange={(e) => setForceEdgeTier(e.target.value as RoadTier)}
                                className="bg-neutral-950 border border-neutral-700 rounded px-1 py-0.5 text-[10px]"
                              >
                                <option value="primary">Primária (3t)</option>
                                <option value="secondary">Secundária (2t)</option>
                                <option value="trail">Trilha (2t)</option>
                              </select>
                            </div>
                            <button
                              onClick={() => {
                                if (!forceFromNodeId || !forceToNodeId || forceFromNodeId === forceToNodeId) return;
                                const edgeKey =
                                  forceFromNodeId < forceToNodeId
                                    ? `${forceFromNodeId}__${forceToNodeId}`
                                    : `${forceToNodeId}__${forceFromNodeId}`;
                                setRoadOverridesDraft((prev) => ({
                                  ...prev,
                                  removedEdgeIds: prev.removedEdgeIds.filter((id) => id !== edgeKey),
                                  forcedEdges: [
                                    ...prev.forcedEdges.filter(
                                      (e) =>
                                        (e.fromId < e.toId ? `${e.fromId}__${e.toId}` : `${e.toId}__${e.fromId}`) !==
                                        edgeKey
                                    ),
                                    { fromId: forceFromNodeId, toId: forceToNodeId, tier: forceEdgeTier },
                                  ],
                                }));
                              }}
                              className="px-2.5 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white font-semibold text-[10px] cursor-pointer"
                            >
                              + Conectar Assentamentos
                            </button>
                          </div>

                          <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                            {liveRoadGraph.edges.map((edge) => {
                              const a = liveRoadGraph.nodesById[edge.fromId]?.name.split(' ')[0] || edge.fromId;
                              const b = liveRoadGraph.nodesById[edge.toId]?.name.split(' ')[0] || edge.toId;
                              return (
                                <div
                                  key={edge.id}
                                  className="flex items-center justify-between gap-1 bg-black/40 px-2 py-0.5 rounded border border-neutral-800 text-[10px]"
                                >
                                  <span className="truncate text-neutral-200">
                                    {a} ↔ {b} ({edge.lengthTiles}t)
                                  </span>
                                  <div className="flex items-center gap-1">
                                    <select
                                      value={edge.tier}
                                      onChange={(e) => {
                                        const newTier = e.target.value as RoadTier;
                                        setRoadOverridesDraft((prev) => ({
                                          ...prev,
                                          edgeTierOverrides: { ...prev.edgeTierOverrides, [edge.id]: newTier },
                                        }));
                                      }}
                                      className="bg-neutral-950 border border-neutral-700 rounded px-1 py-0.5 text-[9px]"
                                    >
                                      <option value="primary">Primária</option>
                                      <option value="secondary">Secundária</option>
                                      <option value="trail">Trilha</option>
                                    </select>
                                    <button
                                      onClick={() =>
                                        setRoadOverridesDraft((prev) => ({
                                          ...prev,
                                          removedEdgeIds: Array.from(new Set([...prev.removedEdgeIds, edge.id])),
                                        }))
                                      }
                                      className="px-1.5 py-0.5 rounded bg-rose-950/70 hover:bg-rose-800 text-rose-200 text-[9px] cursor-pointer"
                                      title="Remover estrada"
                                    >
                                      ×
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* ABA 9: SPRITES EXTERNOS PNG & ASEPRITE (PERSONAGENS, MOBS, ITENS & TILES) */}
              {activeEditorTab === 'sprites' && (
                <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2 text-xs">
                  {/* Seção 1: Cabeçalho & Upload */}
                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-3">
                    <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
                      <div className="flex items-center gap-2">
                        <Film className="w-4 h-4 text-amber-400" />
                        <span className="font-bold text-neutral-100 text-sm">
                          Upload de PNG &amp; Spritesheets — Personagens, Mobs, Itens &amp; Tiles
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-black/60 border border-emerald-600/60 font-mono text-emerald-300 font-bold text-[10px]">
                        PNG / RGBA Auto-Fit
                      </span>
                    </div>

                    <p className="text-neutral-400 text-xs leading-relaxed">
                      Importe imagens <strong>PNG</strong> únicas (itens, tiles, avatares 16x16/32x32/64x64) ou <strong>spritesheets horizontais</strong> exportadas do Aseprite.
                      Selecione o alvo abaixo (<strong>Herói/NPC</strong>, <strong>Criatura</strong>, <strong>Item</strong> ou <strong>Tile</strong>) para aplicar em tempo real no mundo e nos menus.
                    </p>

                    {/* Botão de Upload de Arquivo PNG */}
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <input
                        ref={spriteUploadInputRef}
                        type="file"
                        accept="image/png,image/gif,image/webp"
                        className="hidden"
                        onChange={handleSpriteFileUpload}
                      />
                      <button
                        onClick={() => spriteUploadInputRef.current?.click()}
                        className="px-4 py-2 rounded rpg-button text-xs font-bold text-amber-300 flex items-center gap-1.5 cursor-pointer shadow-md"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload PNG / Spritesheet</span>
                      </button>
                      <span className="text-[10px] text-neutral-500 font-mono">
                        Detecta automaticamente imagem estática (1x1) ou tiras horizontais (NxH)
                      </span>
                    </div>
                  </div>

                  {/* Seção 2: Player de Animação em Tempo Real + Vínculo Multi-Alvo */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Visualizador & Vínculo Multi-Alvo */}
                    <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 flex flex-col items-center justify-between space-y-3">
                      <div className="w-full flex items-center justify-between border-b border-neutral-800 pb-1.5">
                        <span className="font-bold text-amber-300 text-xs flex items-center gap-1.5">
                          <Play className="w-3.5 h-3.5 text-amber-400" />
                          <span>Preview &amp; Vínculo ao Vivo</span>
                        </span>
                        <span className="text-[10px] font-mono text-neutral-400 truncate max-w-[140px]">
                          {SpriteManager.getInstance().getSprite(selectedSpriteId)?.name || 'Sem seleção'}
                        </span>
                      </div>

                      <AsepritePreviewCanvas
                        sprite={SpriteManager.getInstance().getSprite(selectedSpriteId)}
                        isPlaying={spritePreviewPlaying}
                        currentFrame={spritePreviewFrame}
                        setCurrentFrame={setSpritePreviewFrame}
                        scale={3}
                      />

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={() => setSpritePreviewPlaying((p) => !p)}
                          className="px-3 py-1.5 rounded rpg-button text-xs font-bold text-neutral-200 flex items-center gap-1 cursor-pointer"
                        >
                          {spritePreviewPlaying ? (
                            <>
                              <Pause className="w-3 h-3 text-amber-400" />
                              <span>Pausar</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3 h-3 text-emerald-400" />
                              <span>Reproduzir</span>
                            </>
                          )}
                        </button>
                        <button
                          onClick={() => {
                            setSpritePreviewPlaying(false);
                            const sp = SpriteManager.getInstance().getSprite(selectedSpriteId);
                            const total = sp?.frameCount || 1;
                            setSpritePreviewFrame((f) => (f - 1 + total) % total);
                          }}
                          className="px-2.5 py-1.5 rounded rpg-button text-xs font-mono text-neutral-300 cursor-pointer"
                          title="Quadro Anterior"
                        >
                          ◀
                        </button>
                        <button
                          onClick={() => {
                            setSpritePreviewPlaying(false);
                            const sp = SpriteManager.getInstance().getSprite(selectedSpriteId);
                            const total = sp?.frameCount || 1;
                            setSpritePreviewFrame((f) => (f + 1) % total);
                          }}
                          className="px-2.5 py-1.5 rounded rpg-button text-xs font-mono text-neutral-300 cursor-pointer"
                          title="Próximo Quadro"
                        >
                          ▶
                        </button>
                      </div>

                      {/* Seletor de Alvo (Personagem/NPC, Mobs, Itens, Tiles) */}
                      <div className="w-full pt-2 border-t border-neutral-800 space-y-2">
                        <div className="grid grid-cols-4 gap-1">
                          {(
                            [
                              { id: 'character', label: 'Herói/NPC' },
                              { id: 'mob', label: 'Criatura' },
                              { id: 'item', label: 'Item' },
                              { id: 'tile', label: 'Tile' },
                            ] as const
                          ).map((cat) => (
                            <button
                              key={cat.id}
                              onClick={() => setSpriteTargetCategory(cat.id)}
                              className={`py-1 px-1.5 rounded border text-[10px] font-bold cursor-pointer transition ${
                                spriteTargetCategory === cat.id
                                  ? 'bg-amber-900/70 border-amber-400 text-amber-200'
                                  : 'bg-black/50 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                              }`}
                            >
                              {cat.label}
                            </button>
                          ))}
                        </div>

                        {spriteTargetCategory === 'character' && (
                          <div className="space-y-1.5">
                            <div className="flex gap-1.5">
                              <select
                                value={targetNpcForSprite}
                                onChange={(e) => setTargetNpcForSprite(e.target.value)}
                                className="flex-1 p-1.5 bg-black/60 border border-neutral-700 rounded text-xs text-neutral-200"
                              >
                                <option value="__player__">
                                  Jogador Principal (Herói) {GameRegistry.playerSpriteId ? `[PNG: ${GameRegistry.playerSpriteId}]` : ''}
                                </option>
                                {(gameState.merchants || []).map((npc) => (
                                  <option key={npc.id} value={npc.id}>
                                    NPC: {npc.name} ({npc.id}) {GameRegistry.npcSprites[npc.id] ? `[PNG: ${GameRegistry.npcSprites[npc.id]}]` : ''}
                                  </option>
                                ))}
                              </select>
                              <button
                                onClick={() => {
                                  if (!engineRef.current || !selectedSpriteId) return;
                                  if (targetNpcForSprite === '__player__') {
                                    InGameEditor.bindSpriteToPlayer(engineRef.current, selectedSpriteId);
                                    showToast('Sprite PNG aplicado ao Herói Jogador!');
                                  } else {
                                    InGameEditor.bindSpriteToNpc(engineRef.current, targetNpcForSprite, selectedSpriteId);
                                    showToast(`Sprite PNG aplicado ao NPC ${targetNpcForSprite}!`);
                                  }
                                  setSpriteListVersion((v) => v + 1);
                                }}
                                className="px-2.5 py-1.5 rounded rpg-button text-xs font-bold text-emerald-300 cursor-pointer whitespace-nowrap"
                              >
                                Vincular
                              </button>
                              <button
                                onClick={() => {
                                  if (!engineRef.current) return;
                                  if (targetNpcForSprite === '__player__') {
                                    InGameEditor.bindSpriteToPlayer(engineRef.current, '');
                                    showToast('Visual padrão do Herói restaurado.');
                                  } else {
                                    InGameEditor.bindSpriteToNpc(engineRef.current, targetNpcForSprite, '');
                                    showToast(`Visual padrão de ${targetNpcForSprite} restaurado.`);
                                  }
                                  setSpriteListVersion((v) => v + 1);
                                }}
                                className="px-2 py-1.5 rounded bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-[10px] text-neutral-300 cursor-pointer"
                                title="Restaurar visual procedural padrão"
                              >
                                Padrão
                              </button>
                            </div>
                          </div>
                        )}

                        {spriteTargetCategory === 'mob' && (
                          <div className="space-y-1.5">
                            <div className="flex gap-1.5">
                              <select
                                value={targetMobForSprite}
                                onChange={(e) => setTargetMobForSprite(e.target.value)}
                                className="flex-1 p-1.5 bg-black/60 border border-neutral-700 rounded text-xs text-neutral-200"
                              >
                                {Object.values(GameRegistry.mobs).map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {m.name} ({m.id}) {m.customSpriteId ? `[PNG: ${m.customSpriteId}]` : ''}
                                  </option>
                                ))}
                              </select>
                              <button
                                onClick={() => {
                                  if (engineRef.current && selectedSpriteId) {
                                    InGameEditor.bindSpriteToMob(engineRef.current, targetMobForSprite, selectedSpriteId);
                                    setSpriteListVersion((v) => v + 1);
                                    showToast(`Sprite vinculado ao mob ${targetMobForSprite}!`);
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded rpg-button text-xs font-bold text-emerald-300 cursor-pointer whitespace-nowrap"
                              >
                                Vincular
                              </button>
                              <button
                                onClick={() => {
                                  if (engineRef.current) {
                                    InGameEditor.bindSpriteToMob(engineRef.current, targetMobForSprite, '');
                                    setSpriteListVersion((v) => v + 1);
                                    showToast(`Visual padrão restaurado em ${targetMobForSprite}.`);
                                  }
                                }}
                                className="px-2 py-1.5 rounded bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-[10px] text-neutral-300 cursor-pointer"
                                title="Restaurar visual procedural padrão"
                              >
                                Padrão
                              </button>
                            </div>
                            <button
                              onClick={() => {
                                if (engineRef.current) {
                                  const spawned = InGameEditor.spawnMobNearPlayer(engineRef.current, targetMobForSprite);
                                  if (spawned) {
                                    showToast(`Mob "${targetMobForSprite}" spawnado no mundo com o sprite ativo!`);
                                    setActiveModal('none');
                                  } else {
                                    showToast('Não há espaço livre ao redor do jogador para spawnar.');
                                  }
                                }
                              }}
                              className="w-full py-1.5 rounded rpg-button text-xs font-bold text-amber-300 flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>Spawnar Mob no Mundo com Este Sprite</span>
                            </button>
                          </div>
                        )}

                        {spriteTargetCategory === 'item' && (
                          <div className="flex gap-1.5">
                            <select
                              value={targetItemForSprite}
                              onChange={(e) => setTargetItemForSprite(e.target.value)}
                              className="flex-1 p-1.5 bg-black/60 border border-neutral-700 rounded text-xs text-neutral-200"
                            >
                              {Object.values(GameRegistry.items).map((it) => (
                                <option key={it.id} value={it.id}>
                                  {it.name} ({it.id}) {it.customSpriteId ? `[PNG: ${it.customSpriteId}]` : ''}
                                </option>
                              ))}
                            </select>
                            <button
                              onClick={() => {
                                if (engineRef.current && selectedSpriteId) {
                                  InGameEditor.bindSpriteToItem(engineRef.current, targetItemForSprite, selectedSpriteId);
                                  setSpriteListVersion((v) => v + 1);
                                  showToast(`Ícone PNG aplicado ao item ${targetItemForSprite}!`);
                                }
                              }}
                              className="px-2.5 py-1.5 rounded rpg-button text-xs font-bold text-emerald-300 cursor-pointer whitespace-nowrap"
                            >
                              Vincular
                            </button>
                            <button
                              onClick={() => {
                                if (engineRef.current) {
                                  InGameEditor.bindSpriteToItem(engineRef.current, targetItemForSprite, '');
                                  setSpriteListVersion((v) => v + 1);
                                  showToast(`Ícone padrão restaurado para ${targetItemForSprite}.`);
                                }
                              }}
                              className="px-2 py-1.5 rounded bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-[10px] text-neutral-300 cursor-pointer"
                              title="Restaurar ícone vetorial padrão"
                            >
                              Padrão
                            </button>
                          </div>
                        )}

                        {spriteTargetCategory === 'tile' && (
                          <div className="flex gap-1.5">
                            <select
                              value={targetTileForSprite}
                              onChange={(e) => setTargetTileForSprite(Number(e.target.value) as TileType)}
                              className="flex-1 p-1.5 bg-black/60 border border-neutral-700 rounded text-xs text-neutral-200"
                            >
                              {Object.values(TILE_DEFINITIONS).map((td) => (
                                <option key={td.id} value={td.id}>
                                  {td.name} (#{td.id}) {GameRegistry.tileSprites[td.id] ? `[PNG: ${GameRegistry.tileSprites[td.id]}]` : ''}
                                </option>
                              ))}
                            </select>
                            <button
                              onClick={() => {
                                if (engineRef.current && selectedSpriteId) {
                                  InGameEditor.bindSpriteToTile(engineRef.current, targetTileForSprite, selectedSpriteId);
                                  setSpriteListVersion((v) => v + 1);
                                  showToast(`Textura PNG aplicada ao tile #${targetTileForSprite}!`);
                                }
                              }}
                              className="px-2.5 py-1.5 rounded rpg-button text-xs font-bold text-emerald-300 cursor-pointer whitespace-nowrap"
                            >
                              Vincular
                            </button>
                            <button
                              onClick={() => {
                                if (engineRef.current) {
                                  InGameEditor.bindSpriteToTile(engineRef.current, targetTileForSprite, '');
                                  setSpriteListVersion((v) => v + 1);
                                  showToast(`Textura procedural restaurada no tile #${targetTileForSprite}.`);
                                }
                              }}
                              className="px-2 py-1.5 rounded bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-[10px] text-neutral-300 cursor-pointer"
                              title="Restaurar textura procedural padrão"
                            >
                              Padrão
                            </button>
                          </div>
                        )}

                        <SpriteComparisonBox
                          renderer={engineRef.current?.renderer || null}
                          category={spriteTargetCategory}
                          targetId={
                            spriteTargetCategory === 'character'
                              ? targetNpcForSprite
                              : spriteTargetCategory === 'mob'
                              ? targetMobForSprite
                              : spriteTargetCategory === 'item'
                              ? targetItemForSprite
                              : targetTileForSprite
                          }
                          boundCustomSpriteId={
                            spriteTargetCategory === 'character'
                              ? targetNpcForSprite === '__player__'
                                ? GameRegistry.playerSpriteId
                                : GameRegistry.npcSprites[targetNpcForSprite]
                              : spriteTargetCategory === 'mob'
                              ? GameRegistry.mobs[targetMobForSprite]?.customSpriteId
                              : spriteTargetCategory === 'item'
                              ? GameRegistry.items[targetItemForSprite]?.customSpriteId
                              : GameRegistry.tileSprites[targetTileForSprite]
                          }
                          previewSpriteId={selectedSpriteId}
                          merchants={gameState.merchants}
                          spriteVersion={spriteListVersion}
                        />
                      </div>
                    </div>

                    {/* Formulário de Configuração & Parâmetros do Sprite */}
                    <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2.5">
                      <span className="font-bold text-neutral-100 text-xs block border-b border-neutral-800 pb-1.5">
                        Propriedades Técnicas do PNG / Spritesheet
                      </span>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-neutral-400 block">ID Técnico</label>
                          <input
                            type="text"
                            value={spriteForm.id || ''}
                            onChange={(e) => setSpriteForm({ ...spriteForm, id: e.target.value })}
                            className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs font-mono"
                            placeholder="ex: bat_aseprite"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-neutral-400 block">Nome do Sprite</label>
                          <input
                            type="text"
                            value={spriteForm.name || ''}
                            onChange={(e) => setSpriteForm({ ...spriteForm, name: e.target.value })}
                            className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs"
                            placeholder="ex: Espada Rúnica PNG"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-neutral-400 block">Tipo</label>
                          <select
                            value={spriteForm.type || 'sheet'}
                            onChange={(e) => setSpriteForm({ ...spriteForm, type: e.target.value as any })}
                            className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs"
                          >
                            <option value="sheet">Spritesheet Animado (Vários Quadros)</option>
                            <option value="single">Imagem Única (1 Quadro Estático)</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] text-neutral-400 block">Taxa de Quadros (FPS)</label>
                          <input
                            type="number"
                            min="1"
                            max="30"
                            value={spriteForm.fps || 8}
                            onChange={(e) => setSpriteForm({ ...spriteForm, fps: Math.max(1, parseInt(e.target.value, 10) || 8) })}
                            className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs font-mono"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="text-[10px] text-neutral-400 block">Largura Frame (px)</label>
                          <input
                            type="number"
                            value={spriteForm.frameWidth || 32}
                            onChange={(e) => setSpriteForm({ ...spriteForm, frameWidth: Math.max(8, parseInt(e.target.value, 10) || 32) })}
                            className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-neutral-400 block">Altura Frame (px)</label>
                          <input
                            type="number"
                            value={spriteForm.frameHeight || 32}
                            onChange={(e) => setSpriteForm({ ...spriteForm, frameHeight: Math.max(8, parseInt(e.target.value, 10) || 32) })}
                            className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-neutral-400 block">Total de Quadros</label>
                          <input
                            type="number"
                            min="1"
                            value={spriteForm.frameCount || 4}
                            onChange={(e) => setSpriteForm({ ...spriteForm, frameCount: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                            className="w-full p-1.5 bg-black/60 border border-neutral-700 rounded text-xs font-mono"
                          />
                        </div>
                      </div>

                      <div className="pt-2 flex items-center justify-between border-t border-neutral-800">
                        <button
                          onClick={handleSaveSpriteForm}
                          className="px-4 py-2 rounded rpg-button text-xs font-bold text-emerald-300 flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Salvar / Atualizar Sprite</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Seção 3: Galeria de Sprites & Presets Prontos */}
                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2">
                    <span className="font-bold text-neutral-200 text-xs block">
                      Catálogo de Sprites Disponíveis ({SpriteManager.getInstance().getAllSprites().length})
                    </span>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-1">
                      {SpriteManager.getInstance().getAllSprites().map((sp) => {
                        const thumbUrl = SpriteManager.getInstance().getPreviewDataUrl(sp.id);
                        return (
                          <div
                            key={sp.id}
                            onClick={() => {
                              setSelectedSpriteId(sp.id);
                              setSpriteForm({ ...sp });
                            }}
                            className={`p-2 rounded border cursor-pointer transition-all flex items-center justify-between ${
                              selectedSpriteId === sp.id
                                ? 'bg-amber-950/80 border-amber-500 text-amber-200 ring-1 ring-amber-400 shadow-sm'
                                : 'bg-black/50 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                            }`}
                          >
                            <div className="flex items-center gap-2 overflow-hidden">
                              <div className="w-8 h-8 rounded border border-neutral-700 bg-slate-900 flex items-center justify-center shrink-0 overflow-hidden">
                                {thumbUrl ? (
                                  <img
                                    src={thumbUrl}
                                    alt={sp.name}
                                    className="w-7 h-7 object-contain"
                                    style={{ imageRendering: 'pixelated' }}
                                  />
                                ) : (
                                  <ImageIcon className="w-4 h-4 text-amber-400" />
                                )}
                              </div>
                              <div className="truncate">
                                <span className="font-bold text-xs block truncate">{sp.name}</span>
                                <span className="text-[9px] font-mono text-neutral-400">
                                  {sp.frameCount}F | {sp.frameWidth}x{sp.frameHeight}px
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1">
                              {sp.isPreset ? (
                                <span className="text-[8px] font-mono px-1 py-0.5 rounded bg-blue-950 border border-blue-700 text-blue-300">
                                  Preset
                                </span>
                              ) : (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteCustomSprite(sp.id);
                                  }}
                                  className="p-1 text-neutral-400 hover:text-rose-400 cursor-pointer"
                                  title="Excluir sprite"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* ABA 10B: SUBSTITUIÇÃO COMPLETA DE ASSETS 3D (.OBJ) E SPRITES 2D (PNG) NO MODO 2.5D */}
              {activeEditorTab === 'models3d' && (() => {
                const m3d = Model3DManager.getInstance();
                const allBindings = m3d.getAllBindings();
                const all2dOverrides = m3d.getAllSprite2DOverrides();
                const allSprites = SpriteManager.getInstance().getAllSprites();

                const filtered3dSlots = MODEL_3D_SLOTS.filter((slot) => {
                  const catOk = model3dCategoryFilter === 'Todas' || slot.category === model3dCategoryFilter;
                  const q = model3dSearch.trim().toLowerCase();
                  const searchOk = !q || slot.label.toLowerCase().includes(q) || slot.id.toLowerCase().includes(q);
                  return catOk && searchOk;
                });

                const filtered2dSlots = getAll2DAssetSlots().filter((slot) => {
                  const catOk = sprite2dCategoryFilter === 'Todos' || slot.category === sprite2dCategoryFilter;
                  const q = sprite2dSearch.trim().toLowerCase();
                  const searchOk = !q || slot.label.toLowerCase().includes(q) || slot.id.toLowerCase().includes(q);
                  return catOk && searchOk;
                });

                const override2dCount = Object.keys(all2dOverrides).length;
                const override3dCount = m3d.getAllModels().length;

                return (
                  <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2 text-xs" data-version={model3dVersion}>
                    <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 pb-2">
                        <div className="flex items-center gap-2">
                          <Box className="w-4 h-4 text-amber-400" />
                          <span className="font-bold text-neutral-100 text-sm">
                            Customizador Completo 2.5D — Objetos 3D &amp; Sprites 2D
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => setAsset25dSubTab('3d')}
                            className={`px-3 py-1 rounded font-bold text-xs cursor-pointer border transition-colors ${
                              asset25dSubTab === '3d'
                                ? 'bg-amber-600/30 border-amber-500 text-amber-200'
                                : 'bg-black/50 border-neutral-700 text-neutral-400 hover:text-neutral-200'
                            }`}
                          >
                            Objetos 3D Terreno &amp; Construções ({override3dCount})
                          </button>
                          <button
                            onClick={() => setAsset25dSubTab('2d')}
                            className={`px-3 py-1 rounded font-bold text-xs cursor-pointer border transition-colors ${
                              asset25dSubTab === '2d'
                                ? 'bg-sky-600/30 border-sky-500 text-sky-200'
                                : 'bg-black/50 border-neutral-700 text-neutral-400 hover:text-neutral-200'
                            }`}
                          >
                            Sprites 2D dos Assets ({override2dCount})
                          </button>
                        </div>
                      </div>
                      <p className="text-neutral-400 text-[11px] leading-relaxed">
                        {asset25dSubTab === '3d'
                          ? 'Substitua TODOS os tiles de terreno (grama, areia, neve, estradas, água, escadas, rochas, minérios), árvores, marcos e TODAS as construções do jogador por objetos 3D (.OBJ + .MTL + PNG do Crocotile3D).'
                          : 'Substitua TODOS os sprites 2D usados no modo 2.5D: Herói, Mercadores, Habitantes, Criaturas/Chefes, Itens no Chão, Projéteis, Plantas Cross-Plane e Textura da Água.'}
                      </p>
                    </div>

                    {asset25dSubTab === '3d' ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-3">
                          <span className="font-bold text-amber-300 text-xs block border-b border-neutral-800 pb-1">
                            1. Importar Objeto 3D (.OBJ / .MTL / PNG) &amp; Escolher Tile/Estrutura
                          </span>

                          <div className="flex flex-wrap gap-1">
                            {(
                              [
                                'Todas',
                                'Construções',
                                'Terreno & Solo',
                                'Água & Caverna',
                                'Paredes & Rochas',
                                'Árvores & Marcos',
                                'Flora & Decoração',
                              ] as const
                            ).map((cat) => (
                              <button
                                key={cat}
                                onClick={() => {
                                  setModel3dCategoryFilter(cat);
                                  const nextList = MODEL_3D_SLOTS.filter((s) => cat === 'Todas' || s.category === cat);
                                  if (nextList.length > 0 && !nextList.some((s) => s.id === model3dTargetSlot)) {
                                    setModel3dTargetSlot(nextList[0].id);
                                  }
                                }}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer border ${
                                  model3dCategoryFilter === cat
                                    ? 'bg-amber-500/25 border-amber-500 text-amber-200'
                                    : 'bg-black/60 border-neutral-700 text-neutral-400 hover:text-neutral-200'
                                }`}
                              >
                                {cat}
                              </button>
                            ))}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div>
                              <label className="text-[10px] text-neutral-400 block mb-1">Buscar Slot / Tile</label>
                              <input
                                type="text"
                                placeholder="Ex: grama, parede, água, door..."
                                value={model3dSearch}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setModel3dSearch(val);
                                  const q = val.trim().toLowerCase();
                                  const nextList = MODEL_3D_SLOTS.filter((s) => {
                                    const catOk = model3dCategoryFilter === 'Todas' || s.category === model3dCategoryFilter;
                                    const sOk = !q || s.label.toLowerCase().includes(q) || s.id.toLowerCase().includes(q);
                                    return catOk && sOk;
                                  });
                                  if (nextList.length > 0 && !nextList.some((s) => s.id === model3dTargetSlot)) {
                                    setModel3dTargetSlot(nextList[0].id);
                                  }
                                }}
                                className="w-full p-1.5 bg-black/70 border border-neutral-700 rounded text-neutral-200 text-xs"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-neutral-400 block mb-1">
                                Slot Alvo ({filtered3dSlots.length} disponíveis)
                              </label>
                              <select
                                value={model3dTargetSlot}
                                onChange={(e) => setModel3dTargetSlot(e.target.value as Model3DSlotId)}
                                className="w-full p-1.5 bg-black/70 border border-neutral-700 rounded text-neutral-200 text-xs"
                              >
                                {filtered3dSlots.map((slot) => (
                                  <option key={slot.id} value={slot.id}>
                                    {allBindings[slot.id] ? '★ ' : ''}
                                    [{slot.category}] {slot.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div>
                            <label className="text-[10px] text-neutral-400 block mb-1">Nome do Asset 3D</label>
                            <input
                              type="text"
                              value={model3dName}
                              onChange={(e) => setModel3dName(e.target.value)}
                              className="w-full p-1.5 bg-black/70 border border-neutral-700 rounded text-neutral-200 text-xs"
                            />
                          </div>

                          <div className="grid grid-cols-3 gap-2">
                            <label className="p-2 rounded bg-black/60 border border-neutral-700 hover:border-amber-500/60 cursor-pointer text-center">
                              <span className="block font-bold text-amber-300">.OBJ *</span>
                              <span className="text-[10px] text-neutral-400 block truncate">
                                {model3dObjText ? `${Math.round(model3dObjText.length / 1024) || 1} KB OK` : 'Escolher .obj'}
                              </span>
                              <input
                                type="file"
                                accept=".obj"
                                className="hidden"
                                onChange={(e) => handleModel3dFilePick(e, 'obj')}
                              />
                            </label>

                            <label className="p-2 rounded bg-black/60 border border-neutral-700 hover:border-amber-500/60 cursor-pointer text-center">
                              <span className="block font-bold text-sky-300">.MTL (opc.)</span>
                              <span className="text-[10px] text-neutral-400 block truncate">
                                {model3dMtlText ? 'Anexado OK' : 'Escolher .mtl'}
                              </span>
                              <input
                                type="file"
                                accept=".mtl"
                                className="hidden"
                                onChange={(e) => handleModel3dFilePick(e, 'mtl')}
                              />
                            </label>

                            <label className="p-2 rounded bg-black/60 border border-neutral-700 hover:border-amber-500/60 cursor-pointer text-center">
                              <span className="block font-bold text-emerald-300">.PNG (opc.)</span>
                              <span className="text-[10px] text-neutral-400 block truncate">
                                {model3dPngDataUrl ? 'Textura OK' : 'Escolher .png'}
                              </span>
                              <input
                                type="file"
                                accept="image/png,image/webp"
                                className="hidden"
                                onChange={(e) => handleModel3dFilePick(e, 'png')}
                              />
                            </label>
                          </div>

                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <label className="text-[10px] text-neutral-400 block">Escala ({model3dScale.toFixed(2)}x)</label>
                              <input
                                type="number"
                                step="0.05"
                                min="0.1"
                                max="4"
                                value={model3dScale}
                                onChange={(e) => setModel3dScale(parseFloat(e.target.value) || 1)}
                                className="w-full p-1 bg-black/70 border border-neutral-700 rounded text-neutral-200 text-xs font-mono"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-neutral-400 block">Rot. Y (°)</label>
                              <input
                                type="number"
                                step="15"
                                min="-180"
                                max="180"
                                value={model3dRotY}
                                onChange={(e) => setModel3dRotY(parseFloat(e.target.value) || 0)}
                                className="w-full p-1 bg-black/70 border border-neutral-700 rounded text-neutral-200 text-xs font-mono"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-neutral-400 block">Offset Y</label>
                              <input
                                type="number"
                                step="0.05"
                                min="-2"
                                max="2"
                                value={model3dYOffset}
                                onChange={(e) => setModel3dYOffset(parseFloat(e.target.value) || 0)}
                                className="w-full p-1 bg-black/70 border border-neutral-700 rounded text-neutral-200 text-xs font-mono"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              onClick={handleSaveCustomModel3D}
                              className="px-3 py-1.5 rounded rpg-button text-xs font-bold text-amber-300 flex items-center gap-1.5 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Aplicar ao Slot 3D</span>
                            </button>
                            <button
                              onClick={handleLoadSampleCrocotileObj}
                              className="px-3 py-1.5 rounded bg-neutral-800 hover:bg-neutral-700 border border-neutral-600 text-xs font-bold text-neutral-200 cursor-pointer"
                            >
                              Carregar .OBJ Exemplo
                            </button>
                          </div>
                        </div>

                        <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2">
                          <span className="font-bold text-amber-300 text-xs block border-b border-neutral-800 pb-1">
                            2. Objetos 3D Substituídos ({override3dCount})
                          </span>

                          {override3dCount === 0 ? (
                            <div className="p-4 text-center text-neutral-500 border border-dashed border-neutral-800 rounded">
                              Nenhum .OBJ customizado vinculado ainda. Selecione qualquer tile de terreno, rocha, água, árvore ou construção ao lado para substituir.
                            </div>
                          ) : (
                            <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
                              {m3d.getAllModels().map((m) => (
                                <div
                                  key={m.id}
                                  className="p-2 rounded bg-black/50 border border-neutral-800 flex items-center justify-between gap-2"
                                >
                                  <button
                                    onClick={() => setModel3dTargetSlot(m.targetSlot)}
                                    className="min-w-0 text-left cursor-pointer hover:text-amber-200"
                                    title="Selecionar este slot no formulário"
                                  >
                                    <div className="font-bold text-neutral-200 truncate">{m.name}</div>
                                    <div className="text-[10px] font-mono text-amber-300">
                                      Slot: {m.targetSlot} • {m.scaleMultiplier.toFixed(2)}x • Y:{m.yOffset.toFixed(2)} • {m.rotYDeg}°
                                      {m.mtlText ? ' • +MTL' : ''}
                                      {m.pngDataUrl ? ' • +PNG' : ''}
                                    </div>
                                  </button>
                                  <button
                                    onClick={() => handleDeleteCustomModel3D(m.id)}
                                    className="p-1.5 text-neutral-400 hover:text-rose-400 cursor-pointer shrink-0"
                                    title="Restaurar padrão"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {/* Barra de Filtro e Formato de Spritesheet 2D para Upload Rápido */}
                        <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap gap-1">
                              {(
                                [
                                  'Todos',
                                  'Herói & NPCs',
                                  'Mobs & Chefes',
                                  'Itens & Projéteis',
                                  'Flora Cross-Plane & Água',
                                ] as const
                              ).map((cat) => (
                                <button
                                  key={cat}
                                  onClick={() => setSprite2dCategoryFilter(cat)}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer border ${
                                    sprite2dCategoryFilter === cat
                                      ? 'bg-sky-500/25 border-sky-500 text-sky-200'
                                      : 'bg-black/60 border-neutral-700 text-neutral-400 hover:text-neutral-200'
                                  }`}
                                >
                                  {cat}
                                </button>
                              ))}
                            </div>
                            <input
                              type="text"
                              placeholder="Filtrar sprite 2D (ex: slime, fireball, flora, player)..."
                              value={sprite2dSearch}
                              onChange={(e) => setSprite2dSearch(e.target.value)}
                              className="w-full sm:w-64 p-1.5 bg-black/70 border border-neutral-700 rounded text-neutral-200 text-xs"
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-neutral-800 text-[11px]">
                            <span className="font-bold text-sky-300">Grade para próximo Upload PNG:</span>
                            <div className="flex gap-1">
                              {[
                                { label: 'Estático (1x1)', c: 1, r: 1, fps: 1 },
                                { label: 'Faixa 4x1', c: 4, r: 1, fps: 8 },
                                { label: 'Aseprite 8-Dir (3x8)', c: 3, r: 8, fps: 8 },
                              ].map((preset) => (
                                <button
                                  key={preset.label}
                                  onClick={() => {
                                    setSprite2dUploadCols(preset.c);
                                    setSprite2dUploadRows(preset.r);
                                    setSprite2dUploadFps(preset.fps);
                                  }}
                                  className={`px-2 py-0.5 rounded border cursor-pointer text-[10px] font-mono ${
                                    sprite2dUploadCols === preset.c && sprite2dUploadRows === preset.r
                                      ? 'bg-sky-600/30 border-sky-400 text-sky-200'
                                      : 'bg-black/60 border-neutral-700 text-neutral-400'
                                  }`}
                                >
                                  {preset.label}
                                </button>
                              ))}
                            </div>
                            <label className="flex items-center gap-1 text-neutral-400">
                              Cols:
                              <input
                                type="number"
                                min={1}
                                max={16}
                                value={sprite2dUploadCols}
                                onChange={(e) => setSprite2dUploadCols(Math.max(1, parseInt(e.target.value, 10) || 1))}
                                className="w-11 p-0.5 bg-black/70 border border-neutral-700 rounded text-center font-mono text-neutral-200"
                              />
                            </label>
                            <label className="flex items-center gap-1 text-neutral-400">
                              Linhas:
                              <input
                                type="number"
                                min={1}
                                max={16}
                                value={sprite2dUploadRows}
                                onChange={(e) => setSprite2dUploadRows(Math.max(1, parseInt(e.target.value, 10) || 1))}
                                className="w-11 p-0.5 bg-black/70 border border-neutral-700 rounded text-center font-mono text-neutral-200"
                              />
                            </label>
                            <label className="flex items-center gap-1 text-neutral-400">
                              FPS:
                              <input
                                type="number"
                                min={1}
                                max={24}
                                value={sprite2dUploadFps}
                                onChange={(e) => setSprite2dUploadFps(Math.max(1, parseInt(e.target.value, 10) || 8))}
                                className="w-11 p-0.5 bg-black/70 border border-neutral-700 rounded text-center font-mono text-neutral-200"
                              />
                            </label>
                          </div>
                        </div>

                        {/* Grade de TODOS os Slots 2D do Modo 2.5D */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {filtered2dSlots.map((slot) => {
                            const boundId = all2dOverrides[slot.id] || '';
                            const previewUrl = boundId ? SpriteManager.getInstance().getPreviewDataUrl(boundId) : null;
                            return (
                              <div
                                key={slot.id}
                                className={`p-2.5 rounded border flex items-center gap-2.5 ${
                                  boundId
                                    ? 'bg-sky-950/25 border-sky-600/60'
                                    : 'bg-neutral-900/90 border-neutral-800'
                                }`}
                              >
                                <div className="w-10 h-10 rounded bg-black/70 border border-neutral-700 flex items-center justify-center shrink-0 overflow-hidden">
                                  {previewUrl ? (
                                    <img
                                      src={previewUrl}
                                      alt={slot.label}
                                      className="w-full h-full object-contain"
                                      style={{ imageRendering: 'pixelated' }}
                                    />
                                  ) : (
                                    <span className="text-[9px] font-mono text-neutral-500 text-center leading-tight px-1">
                                      2D<br />STD
                                    </span>
                                  )}
                                </div>

                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="font-bold text-neutral-200 truncate text-[11px]">{slot.label}</span>
                                    <span className="text-[9px] font-mono text-neutral-500 shrink-0">{slot.id}</span>
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    <select
                                      value={boundId}
                                      onChange={(e) => handleSelect2DOverrideFor25D(slot.id, e.target.value)}
                                      className="flex-1 min-w-0 p-1 bg-black/70 border border-neutral-700 rounded text-[10px] text-neutral-200"
                                    >
                                      <option value="">Padrão Procedural 2.5D</option>
                                      {allSprites.map((sp) => (
                                        <option key={sp.id} value={sp.id}>
                                          {sp.name} ({sp.columns}x{sp.rows})
                                        </option>
                                      ))}
                                    </select>

                                    <label className="px-2 py-1 rounded bg-sky-700/40 hover:bg-sky-600/50 border border-sky-500/60 text-sky-200 text-[10px] font-bold cursor-pointer shrink-0">
                                      PNG
                                      <input
                                        type="file"
                                        accept="image/png,image/webp,image/gif"
                                        className="hidden"
                                        onChange={(e) => handleUpload2DOverrideFor25D(e, slot.id, slot.label)}
                                      />
                                    </label>

                                    {boundId && (
                                      <button
                                        onClick={() => handleSelect2DOverrideFor25D(slot.id, '')}
                                        className="p-1 text-neutral-400 hover:text-rose-400 cursor-pointer shrink-0"
                                        title="Restaurar padrão"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* ABA 10: IMPORT / EXPORT GLOBAL */}
              {activeEditorTab === 'package' && (
                <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2 text-xs">
                  {/* Seção 1: Pacotes Prontos em 1-Clique */}
                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-bold text-amber-300 text-sm block">1. Pacotes de Expansão Prontos (1-Clique)</span>
                        <span className="text-[10px] text-neutral-400">Instale mods oficiais completos sem lidar com arquivos</span>
                      </div>
                      <Sparkles className="w-4 h-4 text-amber-400" />
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div className="p-2.5 bg-black/60 rounded border border-cyan-800/60 space-y-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-base">❄️</span>
                          <div>
                            <span className="font-bold text-cyan-300 block text-xs">Expansão Terras Nórdicas</span>
                            <span className="text-[9px] text-neutral-400">Tundra glacial, Urso Polar, Machado Glacial e Manto Térmico</span>
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            const sample = GameRegistry.getSamplePackage('nordic');
                            const res = GameRegistry.validateAndImportPackage(JSON.stringify(sample));
                            if (res.success) {
                              showToast(res.message);
                              if (engineRef.current) InGameEditor.reloadAllData(engineRef.current);
                            } else {
                              showToast(`Erro: ${res.message}`);
                            }
                          }}
                          className="w-full py-1.5 rounded rpg-button text-xs font-bold text-cyan-200 hover:text-white cursor-pointer"
                        >
                          Carregar Pacote Nórdico
                        </button>
                      </div>

                      <div className="p-2.5 bg-black/60 rounded border border-purple-800/60 space-y-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-base">💀</span>
                          <div>
                            <span className="font-bold text-purple-300 block text-xs">Expansão Cripta das Sombras</span>
                            <span className="text-[9px] text-neutral-400">Pântano Sombrio, Necromante, Adaga Sombria e Feitiço de Trevas</span>
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            const sample = GameRegistry.getSamplePackage('shadows');
                            const res = GameRegistry.validateAndImportPackage(JSON.stringify(sample));
                            if (res.success) {
                              showToast(res.message);
                              if (engineRef.current) InGameEditor.reloadAllData(engineRef.current);
                            } else {
                              showToast(`Erro: ${res.message}`);
                            }
                          }}
                          className="w-full py-1.5 rounded rpg-button text-xs font-bold text-purple-200 hover:text-white cursor-pointer"
                        >
                          Carregar Pacote Sombrio
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Seção 2: Exportar Pacote Atual */}
                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2">
                    <span className="font-bold text-emerald-300 text-sm block">2. Exportar Seu Pacote de Mods (.json)</span>
                    <p className="text-neutral-400 text-[11px] leading-relaxed">
                      Faça o download de todos os seus Mobs, Itens, Receitas, Feitiços e Biomas customizados em um único arquivo JSON portátil.
                      Você pode compartilhar este arquivo com outros jogadores ou salvá-lo como backup.
                    </p>
                    <button
                      onClick={() => {
                        GameRegistry.exportFullPackageJSON();
                        showToast('Pacote de mods exportado para download!');
                      }}
                      className="px-3 py-1.5 rounded rpg-button text-xs font-bold text-emerald-300 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Baixar Pacote de Mod Completo (.json)
                    </button>
                  </div>

                  {/* Seção 3: Importar Pacote via Arquivo ou Texto */}
                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2.5">
                    <span className="font-bold text-sky-300 text-sm block">3. Importar Pacote Externo</span>
                    <p className="text-neutral-400 text-[11px] leading-relaxed">
                      Selecione um arquivo <code>.json</code> do seu computador ou cole o texto do pacote na caixa abaixo.
                      O sistema valida a estrutura e informa exatamente quantos itens novos foram adicionados.
                    </p>

                    <div className="flex items-center gap-2">
                      <input
                        type="file"
                        accept=".json"
                        ref={fileInputRef}
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = (event) => {
                            const content = event.target?.result as string;
                            if (content) {
                              setModPackageJsonText(content);
                              const res = GameRegistry.validateAndImportPackage(content);
                              if (res.success) {
                                showToast(res.message);
                                if (engineRef.current) InGameEditor.reloadAllData(engineRef.current);
                              } else {
                                showToast(`Erro na validação: ${res.message}`);
                              }
                            }
                          };
                          reader.readAsText(file);
                        }}
                      />
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-1.5 rounded rpg-button text-xs font-bold text-sky-300 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Carregar Arquivo .JSON do Computador
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] text-neutral-400 block">Ou cole o texto JSON do pacote diretamente:</label>
                      <textarea
                        value={modPackageJsonText}
                        onChange={(e) => setModPackageJsonText(e.target.value)}
                        placeholder='{"version": 1, "name": "Meu Mod", "items": {...}}'
                        rows={5}
                        className="w-full p-2 bg-black/60 border border-neutral-700 rounded text-[11px] font-mono text-neutral-300 focus:outline-none focus:border-amber-500"
                      />
                      <button
                        onClick={() => {
                          const res = GameRegistry.validateAndImportPackage(modPackageJsonText);
                          if (res.success) {
                            showToast(res.message);
                            if (engineRef.current) InGameEditor.reloadAllData(engineRef.current);
                          } else {
                            showToast(`Erro: ${res.message}`);
                          }
                        }}
                        className="px-3 py-1.5 rounded rpg-button text-xs font-bold text-amber-300 cursor-pointer"
                      >
                        Validar e Mesclar Conteúdo
                      </button>
                    </div>
                  </div>

                  {/* Seção 4: Restaurar Padrões de Fábrica */}
                  <div className="p-3 bg-neutral-900/90 rounded border border-rose-900/50 space-y-1.5">
                    <span className="font-bold text-rose-400 text-xs block">Zona de Redefinição</span>
                    <p className="text-neutral-400 text-[10px]">
                      Caso deseje apagar todas as customizações salvas no navegador e restaurar o catálogo oficial padrão:
                    </p>
                    <button
                      onClick={() => {
                        GameRegistry.resetToFactoryDefaults();
                        showToast('Conteúdo do jogo restaurado para os padrões de fábrica!');
                        if (engineRef.current) InGameEditor.reloadAllData(engineRef.current);
                      }}
                      className="px-3 py-1.5 rounded rpg-button text-xs font-bold text-rose-300 hover:text-white cursor-pointer"
                    >
                      Restaurar Padrões de Fábrica
                    </button>
                  </div>
                </div>
              )}
              {activeEditorTab === 'guide' && (
                <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2 text-xs text-neutral-300">
                  <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-2">
                    <h3 className="text-sm font-bold text-amber-300 flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-amber-400" />
                      Manual de Modding & Criação de Conteúdo para Leigos
                    </h3>
                    <p className="text-neutral-400 leading-relaxed text-[11px]">
                      O motor do jogo foi construído de forma 100% data-driven. Você pode criar novas criaturas,
                      armas, armaduras, receitas de alquimia, forja e feitiços sem encostar em uma linha de código.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 bg-neutral-900/70 rounded border border-neutral-800 space-y-1.5">
                      <span className="font-bold text-sky-300 block text-[12px]">1. Como Criar Novos Mobs</span>
                      <p className="text-neutral-400 text-[11px] leading-relaxed">
                        Acesse a aba <strong>1. Mobs</strong>. Escolha um ID único (ex: <code>ice_elemental</code>), defina o nome,
                        pontos de vida (HP), faixa de dano [min, max], velocidade e se ele persegue o jogador (Agressivo).
                        Escolha as cores primária e dos olhos para o sprite procedural. Clique em <em>Salvar no Jogo</em> e teste
                        imediatamente com o botão <em>Spawnar</em>.
                      </p>
                    </div>

                    <div className="p-3 bg-neutral-900/70 rounded border border-neutral-800 space-y-1.5">
                      <span className="font-bold text-emerald-300 block text-[12px]">2. Como Criar Itens & Equipamentos</span>
                      <p className="text-neutral-400 text-[11px] leading-relaxed">
                        Na aba <strong>2. Itens</strong>, cadastre espadas, elmos, peitorais ou ferramentas. Se definir o tipo como
                        <code>Arma</code>, preencha o Dano Mínimo e Máximo. O peso afeta a carga total do inventário (força do jogador
                        aumenta o limite). Use o botão <em>Dar 1x</em> para testar seu item no inventário.
                      </p>
                    </div>

                    <div className="p-3 bg-neutral-900/70 rounded border border-neutral-800 space-y-1.5">
                      <span className="font-bold text-amber-300 block text-[12px]">3. Como Criar Receitas de Crafting</span>
                      <p className="text-neutral-400 text-[11px] leading-relaxed">
                        Na aba <strong>3. Receitas</strong>, associe uma criação a uma das 7 Profissões (Carpintaria, Ferraria,
                        Alquimia, Culinária, Brewing, Witchcraft ou Construção). Defina o nível mínimo e a taxa de sucesso. Ao falhar,
                        o jogador perde apenas uma fração dos materiais.
                      </p>
                    </div>

                    <div className="p-3 bg-neutral-900/70 rounded border border-neutral-800 space-y-1.5">
                      <span className="font-bold text-purple-300 block text-[12px]">4. Pintura de Terreno & Chunks</span>
                      <p className="text-neutral-400 text-[11px] leading-relaxed">
                        Na aba <strong>5. Mapa</strong>, selecione um pincel (ex: Calçamento, Pedra, Grama, Água). Você pode pintar o
                        tile exato sob o personagem ou um bloco 3x3. As alterações persistem no LocalStorage do navegador.
                      </p>
                    </div>

                    <div className="p-3 bg-neutral-900/70 rounded border border-neutral-800 space-y-1.5">
                      <span className="font-bold text-rose-300 block text-[12px]">5. Magias Customizadas (Witchcraft)</span>
                      <p className="text-neutral-400 text-[11px] leading-relaxed">
                        Na aba <strong>6. Skills</strong>, crie feitiços ofensivos ou defensivos. Defina o custo de mana, recarga e a
                        cor da partícula mágica. O dano escala com o stat de Inteligência do seu personagem.
                      </p>
                    </div>

                    <div className="p-3 bg-neutral-900/70 rounded border border-neutral-800 space-y-1.5">
                      <span className="font-bold text-yellow-300 block text-[12px]">6. Compartilhando seu Mod Package</span>
                      <p className="text-neutral-400 text-[11px] leading-relaxed">
                        Na aba <strong>7. Import / Export JSON</strong>, clique em <em>Exportar Mod Package (.JSON)</em>. O navegador fará
                        download de um arquivo com todas as suas criações. Outro jogador pode abrir o mesmo jogo e clicar em <em>Carregar Arquivo JSON</em> para jogar com o seu conteúdo!
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-neutral-700 bg-neutral-950 flex items-center justify-between text-xs text-neutral-400">
              <span>Pressione <kbd className="px-1.5 py-0.5 bg-neutral-800 border border-neutral-700 rounded text-amber-300">Esc</kbd> ou <kbd className="px-1.5 py-0.5 bg-neutral-800 border border-neutral-700 rounded text-amber-300">F1</kbd> para fechar o Editor</span>
              <button onClick={() => setActiveModal('none')} className="px-4 py-1.5 rounded rpg-button text-neutral-200 cursor-pointer font-bold">
                Retornar ao Jogo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: MOCHILA (20 SLOTS) - ETAPA P2 REDESENHADA */}
      {activeModal === 'inventory' && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-3xl rounded-lg rpg-panel border-neutral-600 flex flex-col max-h-[90vh] shadow-2xl">
            {/* Header com indicador de slots ocupados e fechar */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-neutral-700 bg-neutral-900/80">
              <div className="flex items-center gap-2">
                <Backpack className="w-5 h-5 text-amber-400" />
                <div>
                  <h2 className="font-bold text-neutral-100 text-sm">Mochila do Aventureiro (20 Slots)</h2>
                  <p className="text-[10px] text-neutral-400">
                    Arraste e solte para organizar slots e hotbar • Segure Shift para dividir 1 unidade
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {/* Indicador de Ocupação */}
                <div className="px-2.5 py-1 rounded bg-black/60 border border-neutral-700 text-xs font-mono">
                  <span className="text-neutral-400">Slots: </span>
                  <span className="font-bold text-amber-300">
                    {gameState.inventory.filter((i) => i !== null && i !== undefined).length} / 20
                  </span>
                </div>

                <button onClick={() => setActiveModal('none')} className="text-neutral-400 hover:text-white cursor-pointer p-1">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Barra de Filtros por Categoria e Busca */}
            <div className="px-4 py-2 border-b border-neutral-800 bg-neutral-950/70 flex flex-wrap items-center justify-between gap-2 text-xs">
              {/* Abas de Categorias */}
              <div className="flex items-center gap-1 overflow-x-auto">
                {(
                  [
                    ['all', 'Todas'],
                    ['weapon', 'Armas'],
                    ['armor', 'Armaduras'],
                    ['tool', 'Ferramentas'],
                    ['consumable', 'Consumíveis'],
                    ['material', 'Materiais'],
                    ['building', 'Construções'],
                  ] as const
                ).map(([catKey, catLabel]) => (
                  <button
                    key={catKey}
                    onClick={() => setInvCategoryFilter(catKey)}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors ${
                      invCategoryFilter === catKey
                        ? 'bg-amber-600/30 text-amber-300 border border-amber-500/70'
                        : 'text-neutral-400 hover:text-neutral-200 border border-transparent'
                    }`}
                  >
                    {catLabel}
                  </button>
                ))}
              </div>

              {/* Busca e Ordenação */}
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2 top-1/2 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="text"
                    value={invSearchQuery}
                    onChange={(e) => setInvSearchQuery(e.target.value)}
                    placeholder="Buscar item..."
                    className="pl-7 pr-2 py-0.8 bg-black/70 border border-neutral-700 rounded text-[11px] text-neutral-200 w-32 focus:w-40 transition-all focus:border-amber-400 outline-none"
                  />
                  {invSearchQuery && (
                    <button
                      onClick={() => setInvSearchQuery('')}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-200 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1 border-l border-neutral-800 pl-2">
                  <span className="text-[10px] text-neutral-500 hidden sm:inline">Ordenar:</span>
                  <button
                    onClick={() => handleSort('name')}
                    className="px-2 py-0.8 rounded rpg-button text-[10px] text-neutral-300 hover:text-amber-300 cursor-pointer"
                    title="Ordenar A-Z"
                  >
                    Nome
                  </button>
                  <button
                    onClick={() => handleSort('weight')}
                    className="px-2 py-0.8 rounded rpg-button text-[10px] text-neutral-300 hover:text-amber-300 cursor-pointer"
                    title="Ordenar por Peso"
                  >
                    Peso
                  </button>
                  <button
                    onClick={() => handleSort('type')}
                    className="px-2 py-0.8 rounded rpg-button text-[10px] text-neutral-300 hover:text-amber-300 cursor-pointer"
                    title="Ordenar por Categoria"
                  >
                    Tipo
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 grid grid-cols-3 gap-4 overflow-y-auto">
              {/* Coluna 1: Equipamentos Ativos & Barra de Peso */}
              <div className="p-3 bg-neutral-900/80 rounded border border-neutral-800 space-y-3">
                <span className="text-xs font-semibold text-neutral-200 block border-b border-neutral-800 pb-1">
                  Equipamento Vestido
                </span>

                <div className="space-y-2">
                  {(['weapon', 'armor', 'helmet', 'shield'] as const).map((slotKey) => {
                    const item = gameState.equipment[slotKey];
                    const def = item ? (GameRegistry.items[item.itemId] || ITEMS[item.itemId]) : null;
                    const labels = { weapon: 'Arma / Ferramenta', armor: 'Peitoral', helmet: 'Capacete', shield: 'Escudo' };
                    const rarity = def ? getItemRarity(def) : null;

                    return (
                      <div
                        key={slotKey}
                        onMouseEnter={(e) => {
                          if (item && def) {
                            const rect = e.currentTarget.getBoundingClientRect();
                            setHoveredTooltip({ item, def, x: rect.right + 12, y: rect.top });
                          }
                        }}
                        onMouseLeave={() => setHoveredTooltip(null)}
                        className={`p-2 bg-black/40 rounded border flex items-center justify-between text-xs transition-colors ${
                          def ? rarity?.borderColor : 'border-neutral-800'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {def && getItemIcon(def.id)}
                          <div className="flex flex-col">
                            <span className="text-[9px] text-neutral-500 uppercase">{labels[slotKey]}</span>
                            <span className={`font-semibold ${rarity ? rarity.textColor : 'text-neutral-200'}`}>
                              {def ? def.name : 'Vazio'}
                            </span>
                          </div>
                        </div>
                        {item && (
                          <button
                            onClick={() => engineRef.current?.unequipEquipmentSlot(slotKey)}
                            className="px-2 py-0.5 text-[10px] rounded rpg-button text-rose-300 hover:text-rose-100 cursor-pointer"
                          >
                            Tirar
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Barra de Peso & Limite de Carga (Palworld) */}
                <div className="pt-2 border-t border-neutral-800 space-y-1">
                  <div className="flex justify-between text-[11px] text-neutral-200 font-mono">
                    <span className="text-neutral-300">⚖ Carga (Palworld):</span>
                    <span className={`font-bold ${
                      gameState.currentWeight > gameState.maxWeight
                        ? 'text-rose-400 animate-pulse'
                        : gameState.currentWeight / gameState.maxWeight > 0.85
                        ? 'text-amber-300'
                        : 'text-white'
                    }`}>
                      {gameState.currentWeight.toFixed(1)} / {gameState.maxWeight} kg
                    </span>
                  </div>
                  <div className="w-full h-2 bg-neutral-950 rounded-full overflow-hidden border border-neutral-600">
                    <div
                      className={`h-full transition-all duration-200 ${
                        gameState.currentWeight > gameState.maxWeight
                          ? 'bg-rose-500 animate-pulse'
                          : gameState.currentWeight / gameState.maxWeight > 0.85
                          ? 'bg-amber-200'
                          : 'bg-white'
                      }`}
                      style={{ width: `${Math.min(100, (gameState.currentWeight / Math.max(1, gameState.maxWeight)) * 100)}%` }}
                    />
                  </div>
                  {gameState.currentWeight > gameState.maxWeight && (
                    <span className="text-[10px] text-rose-400 font-bold block">
                      ⚖ SOBRECARREGADO (&gt;100%)! Movimento 80% mais lento; pulo e escalada bloqueados.
                    </span>
                  )}
                </div>
              </div>

              {/* Coluna 2 e 3: Grid Dinâmico Ilimitado da Mochila (limitado apenas por peso) */}
              <div className="col-span-2 p-3 bg-neutral-900/80 rounded border border-neutral-800 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-neutral-200">
                      Mochila Dinâmica ({gameState.inventory.filter(Boolean).length} itens · Sem limite de slots)
                    </span>
                    <span className="text-[10px] text-neutral-500 italic">
                      Slots 1 a 8 correspondem à Hotbar rápida
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-1.5 max-h-[44vh] overflow-y-auto pr-1">
                    {Array.from({ length: Math.max(20, gameState.inventory.length) }).map((_, idx) => {
                      const item = gameState.inventory[idx];
                      const def = item ? (GameRegistry.items[item.itemId] || ITEMS[item.itemId]) : null;
                      const isSelected = selectedInvIndex === idx;
                      const rarity = def ? getItemRarity(def) : null;

                      // Filtragem visual por categoria e texto
                      let matchesFilter = true;
                      if (item && def) {
                        if (invCategoryFilter !== 'all') {
                          if (invCategoryFilter === 'weapon' && def.type !== 'weapon' && def.type !== 'shield') matchesFilter = false;
                          else if (invCategoryFilter === 'armor' && def.type !== 'armor' && def.type !== 'helmet') matchesFilter = false;
                          else if (invCategoryFilter === 'tool' && def.type !== 'tool') matchesFilter = false;
                          else if (invCategoryFilter === 'consumable' && def.type !== 'consumable') matchesFilter = false;
                          else if (invCategoryFilter === 'material' && def.type !== 'material') matchesFilter = false;
                          else if (invCategoryFilter === 'building' && def.type !== 'building' && def.type !== 'decoration' && def.type !== 'seed') matchesFilter = false;
                        }
                        if (invSearchQuery && !def.name.toLowerCase().includes(invSearchQuery.toLowerCase())) {
                          matchesFilter = false;
                        }
                      }

                      return (
                        <div
                          key={idx}
                          draggable={!!item}
                          onDragStart={(e) => handleDragStart(e, idx)}
                          onDragOver={handleDragOver}
                          onDrop={(e) => handleDrop(e, idx)}
                          onClick={() => setSelectedInvIndex(idx)}
                          onMouseEnter={(e) => {
                            if (item && def) {
                              const rect = e.currentTarget.getBoundingClientRect();
                              setHoveredTooltip({ item, def, x: rect.right + 12, y: rect.top - 50 });
                            }
                          }}
                          onMouseLeave={() => setHoveredTooltip(null)}
                          className={`relative w-12 h-12 rounded bg-black/60 border flex flex-col items-center justify-center cursor-pointer transition-all select-none ${
                            isSelected
                              ? 'border-amber-400 ring-2 ring-amber-400 shadow-md'
                              : item && def
                              ? `${rarity?.borderColor} hover:border-amber-300`
                              : 'border-neutral-800 hover:border-neutral-600'
                          } ${!matchesFilter && item ? 'opacity-30' : 'opacity-100'}`}
                        >
                          {/* Número do slot (1 a 8 com cor destacada por ser da hotbar) */}
                          <span className={`absolute top-0.5 left-1 text-[8px] font-mono ${
                            idx < 8 ? 'text-amber-500/80 font-bold' : 'text-neutral-600'
                          }`}>
                            {idx + 1}
                          </span>

                          {item && def ? (
                            <>
                              {getItemIcon(item.itemId)}

                              {/* Quantidade na pilha */}
                              {item.quantity > 1 && (
                                <span className="absolute bottom-0.5 right-1 text-[9px] font-mono font-bold text-amber-200 bg-black/70 px-0.5 rounded">
                                  {item.quantity}
                                </span>
                              )}

                              {/* Micro-barra de durabilidade se houver */}
                              {def.maxDurability && item.currentDurability !== undefined && (
                                <div className="absolute bottom-0 inset-x-1 h-0.5 bg-neutral-950 overflow-hidden">
                                  <div
                                    className={`h-full ${
                                      item.currentDurability / def.maxDurability > 0.5 ? 'bg-emerald-500' : 'bg-amber-500'
                                    }`}
                                    style={{ width: `${(item.currentDurability / def.maxDurability) * 100}%` }}
                                  />
                                </div>
                              )}
                            </>
                          ) : (
                            <span className="text-[8px] text-neutral-800 font-serif italic">--</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Painel de Ações Rápidas do Item Selecionado */}
                {(() => {
                  if (selectedInvIndex === null) return null;
                  const idx = selectedInvIndex;
                  const selectedItem = gameState.inventory[idx];
                  if (!selectedItem) return null;
                  const selectedDef = GameRegistry.items[selectedItem.itemId] || ITEMS[selectedItem.itemId];
                  const rarity = selectedDef ? getItemRarity(selectedDef) : null;

                  return (
                    <div className="mt-3 p-2.5 bg-black/60 rounded border border-neutral-700 flex justify-between items-center shadow-lg">
                      <div className="flex items-center gap-2">
                        {selectedDef && getItemIcon(selectedDef.id)}
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className={`text-xs font-bold ${rarity?.textColor || 'text-amber-300'}`}>
                              {selectedDef?.name || selectedItem.itemId}
                            </span>
                            {rarity && (
                              <span className={`text-[9px] px-1 py-0.2 rounded border ${rarity.bgColor} ${rarity.borderColor} ${rarity.textColor}`}>
                                {rarity.label}
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-neutral-400 font-mono">
                            Qtd: {selectedItem.quantity} • Peso unit.: {selectedDef?.weight || 1} kg
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            engineRef.current?.equipInventoryItem(idx);
                            setSelectedInvIndex(null);
                          }}
                          className="px-2.5 py-1 rounded rpg-button text-xs text-amber-300 font-medium cursor-pointer"
                        >
                          Equipar
                        </button>

                        {selectedDef?.type === 'consumable' && (
                          <button
                            onClick={() => {
                              engineRef.current?.consumeInventoryItem(idx);
                              setSelectedInvIndex(null);
                            }}
                            className="px-2.5 py-1 rounded rpg-button text-xs text-emerald-300 font-medium cursor-pointer"
                          >
                            Consumir
                          </button>
                        )}

                        {selectedItem.itemId.startsWith('skill_manual_') && (
                          <button
                            onClick={() => {
                              engineRef.current?.learnManual(idx);
                              setSelectedInvIndex(null);
                            }}
                            className="px-2.5 py-1 rounded rpg-button text-xs text-amber-300 font-bold cursor-pointer flex items-center gap-1 border-amber-500 bg-amber-950/60 hover:bg-amber-900/80"
                            title="Aprender habilidade dropada de Boss para equipar nos slots [1–6]"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                            <span>Aprender Skill de Boss</span>
                          </button>
                        )}

                        {selectedItem.itemId === 'hearthstone_item' && (
                          <button
                            onClick={() => {
                              engineRef.current?.recallToHome();
                              setSelectedInvIndex(null);
                            }}
                            className="px-2.5 py-1 rounded rpg-button text-xs text-sky-300 font-bold cursor-pointer flex items-center gap-1 border-sky-500 bg-sky-950/60 hover:bg-sky-900/80"
                            title="Teletransportar-se imediatamente para sua casa comprada (Recarga: 1 dia)"
                          >
                            <Home className="w-3.5 h-3.5 text-sky-400" />
                            <span>
                              {gameState.recallCooldownRemainingSec > 0
                                ? `Recarga (${Math.ceil(gameState.recallCooldownRemainingSec / 60)}m)`
                                : 'Usar Pedra do Lar'}
                            </span>
                          </button>
                        )}

                        {selectedItem.quantity > 1 && (
                          <button
                            onClick={() => handleSplitStack(idx)}
                            className="px-2.5 py-1 rounded rpg-button text-xs text-sky-300 font-medium cursor-pointer flex items-center gap-1"
                            title="Dividir metade da pilha em um slot livre"
                          >
                            <Split className="w-3 h-3" />
                            <span>Dividir</span>
                          </button>
                        )}

                        {selectedDef?.tradeable && (selectedDef.basePrice || 0) > 0 && (
                          <button
                            onClick={() => {
                              setQtyPrompt({
                                mode: 'sell',
                                slotIndex: idx,
                                itemId: selectedItem.itemId,
                                itemName: selectedDef.name,
                                maxQty: selectedItem.quantity,
                                unitPriceCopper: selectedDef.basePrice || 0,
                                unitWeight: selectedDef.weight || 0,
                              });
                            }}
                            className="px-2.5 py-1 rounded rpg-button text-xs text-yellow-300 font-medium cursor-pointer flex items-center gap-1 hover:border-yellow-500"
                            title={`Escolher quantidade para vender (${selectedDef.basePrice} cobres/un)`}
                          >
                            <span>💰 Vender...</span>
                          </button>
                        )}

                        <button
                          onClick={() => {
                            setQtyPrompt({
                              mode: 'drop',
                              slotIndex: idx,
                              itemId: selectedItem.itemId,
                              itemName: selectedDef?.name || selectedItem.itemId,
                              maxQty: selectedItem.quantity,
                              unitPriceCopper: 0,
                              unitWeight: selectedDef?.weight || 0,
                            });
                          }}
                          className="px-2.5 py-1 rounded rpg-button text-xs text-rose-300 font-medium cursor-pointer"
                          title="Escolher quantidade para dropar"
                        >
                          Dropar...
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: FICHA DO PERSONAGEM */}
      {activeModal === 'character' && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-2xl rounded-lg rpg-panel border-neutral-600 flex flex-col max-h-[85vh] shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3 border-b border-neutral-700">
              <div className="flex items-center gap-2">
                <User className="w-5 h-5 text-sky-400" />
                <h2 className="font-bold text-neutral-100 text-sm">Ficha do Personagem & Perícias Tibianas</h2>
              </div>
              <button onClick={() => setActiveModal('none')} className="text-neutral-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Resumo de Perfil do Aventureiro (Patch 4.0 Etapa C) */}
            <div className="px-4 pt-3 grid grid-cols-3 gap-3 text-xs">
              <div className="p-2.5 bg-neutral-900/90 border border-slate-700 flex items-center justify-between">
                <span className="text-neutral-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{t('profile.playtime')}</span>
                </span>
                <span className="font-mono tabular-nums font-bold text-slate-100">
                  {formatPlaytime(gameState.playtimeSec)}
                </span>
              </div>
              <div className="p-2.5 bg-neutral-900/90 border border-slate-700 flex items-center justify-between">
                <span className="text-neutral-400 flex items-center gap-1.5">
                  <Skull className="w-3.5 h-3.5 text-rose-400" />
                  <span>{t('profile.deaths')}</span>
                </span>
                <span className="font-mono tabular-nums font-bold text-rose-300">
                  {gameState.deathCount}
                </span>
              </div>
              <div className="p-2.5 bg-neutral-900/90 border border-slate-700 flex items-center justify-between gap-2 min-w-0">
                <span className="text-neutral-400 flex items-center gap-1.5 shrink-0">
                  <Shield className="w-3.5 h-3.5 text-amber-400" />
                  <span>{t('profile.favoriteFaction')}</span>
                </span>
                <span className="font-semibold text-amber-200 truncate">
                  {gameState.favoriteFaction
                    ? `${gameState.favoriteFaction.icon} ${gameState.favoriteFaction.shortName} (${gameState.favoriteFaction.reputation})`
                    : t('profile.none')}
                </span>
              </div>
            </div>

            <div className="p-4 grid grid-cols-2 gap-4 overflow-y-auto text-xs">
              <div className="p-3 bg-neutral-900/80 rounded border border-neutral-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-neutral-200">8 Atributos (Stats)</span>
                  {gameState.progression.statPointsAvailable > 0 && (
                    <span className="text-[11px] px-2 py-0.5 rounded bg-amber-950 border border-amber-700 text-amber-300 font-bold">
                      {gameState.progression.statPointsAvailable} pts disponíveis
                    </span>
                  )}
                </div>

                {Object.entries(gameState.progression.stats).map(([statKey, statVal]) => (
                  <div key={statKey} className="flex items-center justify-between p-1.5 bg-black/40 rounded border border-neutral-800/80">
                    <div>
                      <span className="text-neutral-300 font-medium capitalize block">{statKey}</span>
                      <span className="font-mono text-amber-300 text-xs font-bold">{statVal}</span>
                    </div>
                    {gameState.progression.statPointsAvailable > 0 && (
                      <button
                        onClick={() => {
                          engineRef.current?.player.progression.investStatPoint(statKey as any);
                          showToast(`+1 ponto em ${statKey}`);
                        }}
                        className="w-6 h-6 rounded rpg-button text-amber-300 flex items-center justify-center font-bold cursor-pointer"
                      >
                        +
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <div className="p-3 bg-neutral-900/80 rounded border border-neutral-800 space-y-2">
                  <span className="font-semibold text-neutral-200 block">Skills de Combate (Sobem com o Uso)</span>
                  {Object.entries(gameState.progression.combatSkills).map(([skillKey, skill]) => (
                    <div key={skillKey} className="p-1.5 bg-black/40 rounded border border-neutral-800 space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-neutral-300">{skill.name}</span>
                        <span className="font-mono text-amber-300 font-bold">Nível {skill.level}</span>
                      </div>
                      <div className="w-full h-1 bg-neutral-900 rounded-full overflow-hidden border border-neutral-800">
                        <div className="h-full bg-emerald-500" style={{ width: `${skill.progress}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="p-3 bg-neutral-900/80 rounded border border-purple-700/60 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-purple-200">Matriz 8x8 & Skills de Boss</span>
                    <span className="font-mono text-[10px] text-amber-300 font-bold">
                      {gameState.skillTree.purchasedCount}/{gameState.skillTree.totalNodes} nós
                    </span>
                  </div>
                  <p className="text-[10px] text-neutral-400">
                    Os 8 Atributos e Perícias continuam ativos. Desbloqueie perks nos 4 quadrantes e equipe Skills dropadas de Bosses.
                  </p>
                  <button
                    onClick={() => setActiveModal('skilltree')}
                    className="w-full py-1.5 rounded bg-purple-700 hover:bg-purple-600 text-white text-xs font-bold cursor-pointer"
                  >
                    Abrir Matriz 8x8, Banco & Loadout [N] ({gameState.progression.skillPointsAvailable} pts)
                  </button>
                </div>
              </div>

              {/* Patch 5.3 Etapa 4: Resumo de Bênçãos Roguelike Ativas & Grimório Elemental (10 Reações) */}
              <div className="col-span-2 space-y-3">
                <div className="p-3 bg-neutral-900/85 rounded border border-amber-600/50 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-amber-200">
                      🃏 {t('juice.blessingsTitle', 'Bênçãos Roguelike Ativas')}
                    </span>
                    <span className="font-mono text-[10px] text-amber-300">
                      {gameState.draftBonuses?.pickedCardIds?.length ?? 0} {t('juice.blessingsCount', 'cartas escolhidas')}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                    <div className="p-1.5 bg-black/45 border border-neutral-800 flex justify-between">
                      <span className="text-neutral-400">Reações Elem.</span>
                      <span className="font-mono font-bold text-fuchsia-300">
                        +{Math.round(((gameState.draftBonuses?.elementalReactionMult ?? 1) - 1) * 100)}%
                      </span>
                    </div>
                    <div className="p-1.5 bg-black/45 border border-neutral-800 flex justify-between">
                      <span className="text-neutral-400">Crítico</span>
                      <span className="font-mono font-bold text-amber-300">
                        +{Math.round((gameState.draftBonuses?.critChanceBonus ?? 0) * 100)}%
                      </span>
                    </div>
                    <div className="p-1.5 bg-black/45 border border-neutral-800 flex justify-between">
                      <span className="text-neutral-400">Atk / Def</span>
                      <span className="font-mono font-bold text-orange-300">
                        +{gameState.draftBonuses?.flatAttackBonus ?? 0} / +{gameState.draftBonuses?.flatDefenseBonus ?? 0}
                      </span>
                    </div>
                    <div className="p-1.5 bg-black/45 border border-neutral-800 flex justify-between">
                      <span className="text-neutral-400">Vamp / Vel / O₂</span>
                      <span className="font-mono font-bold text-cyan-300">
                        {Math.round((gameState.draftBonuses?.lifestealPct ?? 0) * 100)}% · +{Math.round((gameState.draftBonuses?.moveSpeedBonus ?? 0) * 100)}% · +{gameState.draftBonuses?.oxygenMaxBonus ?? 0}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-neutral-900/85 rounded border border-sky-700/50 space-y-2">
                  <span className="font-semibold text-sky-200 block">
                    ✨ {t('juice.elementalTitle', 'Grimório Elemental (7 Elementos · 10 Reações)')}
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-[10px]">
                    {[
                      { combo: '🔥 + 💧', name: 'Vaporização', fx: '1.6x Dano', color: 'text-orange-300' },
                      { combo: '🔥 + ❄️', name: 'Derretimento', fx: '1.8x Dano', color: 'text-amber-300' },
                      { combo: '🔥 + ⚡', name: 'Sobrecarga', fx: 'AoE + Empurrão', color: 'text-rose-300' },
                      { combo: '🔥 + ☠️', name: 'Combustão', fx: 'Explode Veneno', color: 'text-lime-300' },
                      { combo: '💧 + ❄️', name: 'Congelamento', fx: 'Trava 2.2s / Slow', color: 'text-cyan-300' },
                      { combo: '💧 + ⚡', name: 'Eletrificado', fx: 'Salta 3 Alvos', color: 'text-purple-300' },
                      { combo: '❄️ + ⚡', name: 'Supercondutor', fx: 'AoE -40% Def 6s', color: 'text-indigo-300' },
                      { combo: '💧 + ☠️', name: 'Contágio', fx: 'Espalha Veneno', color: 'text-emerald-300' },
                      { combo: '🌪️ + Elem', name: 'Redemoinho', fx: 'Espalha Aura 3t', color: 'text-teal-300' },
                      { combo: '🪨 + Elem', name: 'Cristal / Estilhaço', fx: '+15% Escudo / 2.0x', color: 'text-yellow-300' },
                    ].map((rx) => (
                      <div key={rx.name} className="p-1.5 bg-black/50 border border-neutral-800/90">
                        <div className="font-mono text-neutral-300">{rx.combo}</div>
                        <div className={`font-bold truncate ${rx.color}`}>{rx.name}</div>
                        <div className="text-neutral-400 truncate">{rx.fx}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CRAFTING - ETAPA P2 REDESENHADA (TRANSPARENTE) */}
      {activeModal === 'crafting' && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-4xl rounded-lg rpg-panel border-neutral-600 flex flex-col max-h-[88vh] shadow-2xl">
            {/* Header da Bancada */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-neutral-700 bg-neutral-900/80">
              <div className="flex items-center gap-2">
                <Hammer className="w-5 h-5 text-orange-400" />
                <div>
                  <h2 className="font-bold text-neutral-100 text-sm">Bancada de Ofício & Crafting (7 Profissões)</h2>
                  <p className="text-[10px] text-neutral-400">
                    Produza equipamentos, poções, refeições e estruturas com feedback imediato de materiais
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2 top-1/2 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="text"
                    value={craftSearchQuery}
                    onChange={(e) => setCraftSearchQuery(e.target.value)}
                    placeholder="Buscar receita..."
                    className="pl-7 pr-2 py-1 bg-black/70 border border-neutral-700 rounded text-xs text-neutral-200 w-36 focus:w-48 transition-all focus:border-amber-400 outline-none"
                  />
                  {craftSearchQuery && (
                    <button
                      onClick={() => setCraftSearchQuery('')}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-200 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCodexInitialTab('recipes');
                    setCodexTargetItemId(null);
                    setActiveModal('codex');
                  }}
                  className="px-2.5 py-1 rounded border border-amber-700/70 bg-amber-950/50 hover:bg-amber-900/60 text-xs text-amber-200 font-medium transition-colors cursor-pointer whitespace-nowrap"
                  title="Abrir O Grimório / Codex [J]"
                >
                  📖 Grimório [J]
                </button>

                <button onClick={() => setActiveModal('none')} className="text-neutral-400 hover:text-white cursor-pointer p-1">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Abas das 7 Profissões com Nível Atual do Jogador */}
            <div className="flex border-b border-neutral-700 bg-neutral-900/60 px-3 pt-2 gap-1 text-xs overflow-x-auto">
              {(
                [
                  ['blacksmithing', 'Ferraria'],
                  ['carpentry', 'Carpintaria'],
                  ['alchemy', 'Alquimia'],
                  ['cooking', 'Culinária'],
                  ['brewing', 'Brewing'],
                  ['witchcraft', 'Witchcraft'],
                  ['construction', 'Construção'],
                ] as const
              ).map(([profKey, profName]) => {
                const profSkill = gameState.progression.professions[profKey];
                const profLvl = profSkill ? profSkill.level : 1;

                return (
                  <button
                    key={profKey}
                    onClick={() => setActiveCraftTab(profKey)}
                    className={`px-3 py-1.5 font-medium rounded-t border-t border-x cursor-pointer shrink-0 transition-all flex items-center gap-1.5 ${
                      activeCraftTab === profKey
                        ? 'bg-neutral-800 text-amber-300 border-neutral-600 font-bold'
                        : 'text-neutral-400 hover:text-neutral-200 border-transparent'
                    }`}
                  >
                    <span>{profName}</span>
                    <span className="text-[10px] px-1 py-0.2 rounded bg-black/50 border border-neutral-700 text-neutral-400 font-mono">
                      Nv {profLvl}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Lista de Receitas com Indicadores Visuais de Materiais */}
            <div className="p-4 overflow-y-auto space-y-2.5 text-xs flex-1">
              {(() => {
                const recipes = GameRegistry.recipes
                  .filter((r) => r.profession === activeCraftTab)
                  .filter((r) => !craftSearchQuery || r.name.toLowerCase().includes(craftSearchQuery.toLowerCase()));

                if (recipes.length === 0) {
                  return (
                    <div className="p-8 text-center text-neutral-500 italic">
                      Nenhuma receita encontrada para os filtros atuais.
                    </div>
                  );
                }

                return recipes.map((recipe) => {
                  const check = engineRef.current
                    ? engineRef.current.craftingManager.canCraft(engineRef.current.player, recipe)
                    : {
                        canCraft: false,
                        missing: [],
                        ingredientsStatus: [],
                        requiredLevel: recipe.requiredLevel,
                        currentLevel: 1,
                        hasRequiredLevel: true,
                        finalSuccessChance: recipe.baseSuccessRate,
                      };

                  const resultDef = GameRegistry.items[recipe.resultItemId] || ITEMS[recipe.resultItemId];
                  const resultRarity = resultDef ? getItemRarity(resultDef) : null;
                  const isPulsing = craftPulseRecipeId === recipe.id;

                  return (
                    <div
                      key={recipe.id}
                      className={`p-3 bg-neutral-900/80 rounded border transition-all ${
                        isPulsing
                          ? 'border-amber-400 ring-2 ring-amber-400/50 bg-amber-950/20'
                          : check.canCraft
                          ? 'border-neutral-700/80 hover:border-neutral-500'
                          : 'border-neutral-800/60 opacity-85'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        {/* Informações do Item Produzido */}
                        <div
                          className="flex items-center gap-3 cursor-pointer group"
                          onMouseEnter={(e) => {
                            if (resultDef) {
                              const rect = e.currentTarget.getBoundingClientRect();
                              setHoveredTooltip({
                                def: resultDef,
                                item: { id: 'preview', itemId: resultDef.id, quantity: recipe.resultQuantity },
                                x: rect.right + 12,
                                y: rect.top,
                              });
                            }
                          }}
                          onMouseLeave={() => setHoveredTooltip(null)}
                        >
                          <div className={`p-2 rounded bg-black/60 border ${resultRarity?.borderColor || 'border-neutral-700'}`}>
                            {getItemIcon(recipe.resultItemId)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className={`font-bold text-xs ${resultRarity?.textColor || 'text-neutral-100'} group-hover:underline`}>
                                {recipe.name}
                              </span>
                              <span className="text-[10px] font-mono px-1 rounded bg-black/60 border border-neutral-700 text-amber-200">
                                x{recipe.resultQuantity}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 text-[10px] text-neutral-400 font-mono mt-0.5">
                              <span className="text-emerald-400 font-semibold">
                                {Math.round(check.finalSuccessChance * 100)}% chance real
                              </span>
                              <span>•</span>
                              <span className="text-sky-300">+{recipe.xpReward} XP</span>
                            </div>
                          </div>
                        </div>

                        {/* Botões de Codex e Fabricar */}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setHoveredTooltip(null);
                              setCodexInitialTab('items');
                              setCodexTargetItemId(recipe.resultItemId);
                              setActiveModal('codex');
                            }}
                            className="px-2.5 py-2 rounded text-xs border border-amber-700/70 bg-amber-950/40 hover:bg-amber-900/60 text-amber-200 transition-colors cursor-pointer"
                            title="Ver no Grimório [J] onde conseguir os materiais e detalhes do item"
                          >
                            📖
                          </button>

                          <button
                            disabled={!check.canCraft}
                            onClick={() => {
                              if (engineRef.current) {
                                const res = engineRef.current.craftingManager.craft(engineRef.current.player, recipe);
                                showToast(res.message);
                                if (res.success) {
                                  setCraftPulseRecipeId(recipe.id);
                                  setTimeout(() => setCraftPulseRecipeId(null), 600);
                                  engineRef.current.addLog(res.message, 'harvest');
                                  engineRef.current.questManager.onCraftItem(recipe.resultItemId, recipe.resultQuantity);
                                  engineRef.current.markTutorialStep('step_craft');
                                  engineRef.current.saveGame();
                                }
                              }
                            }}
                            className={`px-4 py-2 rounded text-xs font-bold transition-all cursor-pointer ${
                              check.canCraft
                                ? 'rpg-button text-emerald-300 border-emerald-600/80 hover:border-emerald-400 shadow-md'
                                : 'bg-neutral-900 border border-neutral-800 text-neutral-500 cursor-not-allowed opacity-60'
                            }`}
                            title={!check.canCraft ? check.missing.join('; ') : 'Clique para fabricar'}
                          >
                            {check.canCraft ? 'Fabricar Item' : 'Materiais Insuficientes'}
                          </button>
                        </div>
                      </div>

                      {/* Lista de Ingredientes com Status Visual Transparente + Atalho 📖 ao Codex */}
                      <div className="mt-2.5 pt-2 border-t border-neutral-800 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] text-neutral-500 uppercase font-mono mr-1">Ingredientes:</span>
                        {check.ingredientsStatus.map((ing) => (
                          <button
                            key={ing.itemId}
                            type="button"
                            onClick={() => {
                              setHoveredTooltip(null);
                              setCodexInitialTab('items');
                              setCodexTargetItemId(ing.itemId);
                              setActiveModal('codex');
                            }}
                            className={`px-2 py-0.5 rounded text-[10px] flex items-center gap-1 border font-mono cursor-pointer transition-colors ${
                              ing.ok
                                ? 'bg-emerald-950/60 border-emerald-800 text-emerald-300 hover:border-amber-500/70'
                                : 'bg-rose-950/70 border-rose-800 text-rose-300 font-bold hover:border-amber-400'
                            }`}
                            title={`📖 Clique para ver no Grimório onde conseguir ${ing.name}`}
                          >
                            {ing.ok ? (
                              <Check className="w-2.5 h-2.5 text-emerald-400" />
                            ) : (
                              <AlertTriangle className="w-2.5 h-2.5 text-rose-400" />
                            )}
                            <span>
                              {ing.has}/{ing.required}x {ing.name}
                            </span>
                            <span className="opacity-75 text-[9px]">📖</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        </div>
      )}

      
      {/* MODAL: CONSTRUÇÃO & DESCONSTRUÇÃO DE BLOCOS REFORMULADA (PATCH 1.3 ETAPA B) */}
      {activeModal === 'building' && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-3xl rounded-lg rpg-panel border-neutral-600 flex flex-col shadow-2xl max-h-[90vh] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b border-neutral-700 bg-neutral-900/80">
              <div className="flex items-center gap-2">
                <Home className="w-5 h-5 text-emerald-400" />
                <div>
                  <h2 className="font-bold text-neutral-100 text-sm">Sistema de Construção Reformulado [Tecla B]</h2>
                  <p className="text-[10px] text-neutral-400">Selecione uma estrutura para colocar com cursor preview (alcance 4 tiles) ou construir no tile à frente.</p>
                </div>
              </div>
              <button onClick={() => setActiveModal('none')} className="text-neutral-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                {/* 1. Parede de Madeira */}
                <div className="p-3 bg-neutral-900/80 rounded border border-neutral-800 hover:border-amber-400 flex flex-col justify-between transition-all group">
                  <div>
                    <div className="flex items-center justify-between font-bold text-amber-200 mb-1">
                      <span className="flex items-center gap-1.5"><Shield className="w-4 h-4 text-amber-500" /> Parede de Madeira</span>
                      <span className="text-[9px] px-1 py-0.5 rounded bg-amber-950 text-amber-300 font-mono">Sólida</span>
                    </div>
                    <p className="text-[10px] text-neutral-400 leading-snug">Bloco de madeira sólido para paredes externas e abrigos.</p>
                  </div>
                  <div className="mt-2 pt-2 border-t border-neutral-800 text-[10px] text-neutral-400">
                    <div>Custo: <span className="text-amber-200">1x Parede Madeira</span> ou <span className="text-amber-200">3x Tábua</span></div>
                    <div className="mt-2 flex gap-1">
                      <button
                        onClick={() => {
                          engineRef.current?.buildStructure('wall');
                          setActiveModal('none');
                        }}
                        className="flex-1 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-[10px] font-bold cursor-pointer"
                      >
                        À Frente
                      </button>
                      <button
                        onClick={() => {
                          setSelectedBuildType('wall');
                          setIsDemolishMode(false);
                          setIsBuildModeActive(true);
                          setActiveModal('none');
                          showToast('Cursor ativo: clique no mapa para colocar a Parede de Madeira!');
                        }}
                        className="flex-1 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                      >
                        Mouse
                      </button>
                    </div>
                  </div>
                </div>

                {/* 2. Porta de Madeira Funcional */}
                <div className="p-3 bg-neutral-900/80 rounded border border-neutral-800 hover:border-amber-400 flex flex-col justify-between transition-all group">
                  <div>
                    <div className="flex items-center justify-between font-bold text-amber-200 mb-1">
                      <span className="flex items-center gap-1.5"><Home className="w-4 h-4 text-yellow-500" /> Porta Funcional</span>
                      <span className="text-[9px] px-1 py-0.5 rounded bg-yellow-950 text-yellow-300 font-mono">Abre/Fecha</span>
                    </div>
                    <p className="text-[10px] text-neutral-400 leading-snug">Abre e fecha com Espaço ou Botão Direito. Bloqueia passagem quando fechada.</p>
                  </div>
                  <div className="mt-2 pt-2 border-t border-neutral-800 text-[10px] text-neutral-400">
                    <div>Custo: <span className="text-amber-200">1x Porta</span> ou <span className="text-amber-200">3x Tábua + 1x Ferro</span></div>
                    <div className="mt-2 flex gap-1">
                      <button
                        onClick={() => {
                          engineRef.current?.buildStructure('door_wood');
                          setActiveModal('none');
                        }}
                        className="flex-1 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-[10px] font-bold cursor-pointer"
                      >
                        À Frente
                      </button>
                      <button
                        onClick={() => {
                          setSelectedBuildType('door_wood');
                          setIsDemolishMode(false);
                          setIsBuildModeActive(true);
                          setActiveModal('none');
                          showToast('Cursor ativo: clique no mapa para colocar a Porta!');
                        }}
                        className="flex-1 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                      >
                        Mouse
                      </button>
                    </div>
                  </div>
                </div>

                {/* 3. Baú de Carvalho (40 Slots) */}
                <div className="p-3 bg-neutral-900/80 rounded border border-neutral-800 hover:border-amber-400 flex flex-col justify-between transition-all group">
                  <div>
                    <div className="flex items-center justify-between font-bold text-amber-300 mb-1">
                      <span className="flex items-center gap-1.5"><Backpack className="w-4 h-4 text-amber-500" /> Baú (40 Slots)</span>
                      <span className="text-[9px] px-1 py-0.5 rounded bg-emerald-950 text-emerald-300 font-mono">Estoque</span>
                    </div>
                    <p className="text-[10px] text-neutral-400 leading-snug">Armazenamento persistente de 40 itens. Salva no mapa indefinidamente.</p>
                  </div>
                  <div className="mt-2 pt-2 border-t border-neutral-800 text-[10px] text-neutral-400">
                    <div>Custo: <span className="text-amber-200">1x Baú</span> ou <span className="text-amber-200">4x Tábua + 1x Ferro</span></div>
                    <div className="mt-2 flex gap-1">
                      <button
                        onClick={() => {
                          engineRef.current?.buildStructure('chest_wood');
                          setActiveModal('none');
                        }}
                        className="flex-1 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-[10px] font-bold cursor-pointer"
                      >
                        À Frente
                      </button>
                      <button
                        onClick={() => {
                          setSelectedBuildType('chest_wood');
                          setIsDemolishMode(false);
                          setIsBuildModeActive(true);
                          setActiveModal('none');
                          showToast('Cursor ativo: clique no mapa para colocar o Baú de Carvalho!');
                        }}
                        className="flex-1 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                      >
                        Mouse
                      </button>
                    </div>
                  </div>
                </div>

                {/* 4. Parede de Pedra Talhada */}
                <div className="p-3 bg-neutral-900/80 rounded border border-neutral-800 hover:border-slate-400 flex flex-col justify-between transition-all group">
                  <div>
                    <div className="flex items-center justify-between font-bold text-slate-200 mb-1">
                      <span className="flex items-center gap-1.5"><Shield className="w-4 h-4 text-slate-400" /> Parede de Pedra</span>
                      <span className="text-[9px] px-1 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">Alta Def</span>
                    </div>
                    <p className="text-[10px] text-neutral-400 leading-snug">Parede robusta de blocos de pedra encaixados, imune a fogo e intempéries.</p>
                  </div>
                  <div className="mt-2 pt-2 border-t border-neutral-800 text-[10px] text-neutral-400">
                    <div>Custo: <span className="text-slate-200">1x Parede Pedra</span> ou <span className="text-slate-200">4x Pedra Bruta</span></div>
                    <div className="mt-2 flex gap-1">
                      <button
                        onClick={() => {
                          engineRef.current?.buildStructure('wall_stone');
                          setActiveModal('none');
                        }}
                        className="flex-1 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-[10px] font-bold cursor-pointer"
                      >
                        À Frente
                      </button>
                      <button
                        onClick={() => {
                          setSelectedBuildType('wall_stone');
                          setIsDemolishMode(false);
                          setIsBuildModeActive(true);
                          setActiveModal('none');
                          showToast('Cursor ativo: clique no mapa para colocar a Parede de Pedra!');
                        }}
                        className="flex-1 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                      >
                        Mouse
                      </button>
                    </div>
                  </div>
                </div>

                {/* 5. Piso de Paralelepípedo */}
                <div className="p-3 bg-neutral-900/80 rounded border border-neutral-800 hover:border-slate-400 flex flex-col justify-between transition-all group">
                  <div>
                    <div className="flex items-center justify-between font-bold text-slate-300 mb-1">
                      <span className="flex items-center gap-1.5"><Layers className="w-4 h-4 text-slate-400" /> Piso de Pedra</span>
                      <span className="text-[9px] px-1 py-0.5 rounded bg-slate-900 text-slate-300 font-mono">Passável</span>
                    </div>
                    <p className="text-[10px] text-neutral-400 leading-snug">Pavimento de pedras rústicas que acelera o trânsito e decora o chão.</p>
                  </div>
                  <div className="mt-2 pt-2 border-t border-neutral-800 text-[10px] text-neutral-400">
                    <div>Custo: <span className="text-slate-200">1x Piso Pedra</span> ou <span className="text-slate-200">2x Pedra Bruta</span></div>
                    <div className="mt-2 flex gap-1">
                      <button
                        onClick={() => {
                          engineRef.current?.buildStructure('floor_stone');
                          setActiveModal('none');
                        }}
                        className="flex-1 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-[10px] font-bold cursor-pointer"
                      >
                        À Frente
                      </button>
                      <button
                        onClick={() => {
                          setSelectedBuildType('floor_stone');
                          setIsDemolishMode(false);
                          setIsBuildModeActive(true);
                          setActiveModal('none');
                          showToast('Cursor ativo: clique no mapa para colocar o Piso de Pedra!');
                        }}
                        className="flex-1 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                      >
                        Mouse
                      </button>
                    </div>
                  </div>
                </div>

                {/* 6. Tocha Fixa de Parede */}
                <div className="p-3 bg-neutral-900/80 rounded border border-neutral-800 hover:border-amber-400 flex flex-col justify-between transition-all group">
                  <div>
                    <div className="flex items-center justify-between font-bold text-amber-400 mb-1">
                      <span className="flex items-center gap-1.5"><Flame className="w-4 h-4 text-amber-500 animate-pulse" /> Tocha Fixa</span>
                      <span className="text-[9px] px-1 py-0.5 rounded bg-amber-950 text-amber-300 font-mono">Luz 110px</span>
                    </div>
                    <p className="text-[10px] text-neutral-400 leading-snug">Emite iluminação constante e dinâmica para proteger sua base da escuridão.</p>
                  </div>
                  <div className="mt-2 pt-2 border-t border-neutral-800 text-[10px] text-neutral-400">
                    <div>Custo: <span className="text-amber-200">1x Tocha</span> ou <span className="text-amber-200">1x Tronco + 1x Carvão</span></div>
                    <div className="mt-2 flex gap-1">
                      <button
                        onClick={() => {
                          engineRef.current?.buildStructure('torch');
                          setActiveModal('none');
                        }}
                        className="flex-1 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-[10px] font-bold cursor-pointer"
                      >
                        À Frente
                      </button>
                      <button
                        onClick={() => {
                          setSelectedBuildType('torch');
                          setIsDemolishMode(false);
                          setIsBuildModeActive(true);
                          setActiveModal('none');
                          showToast('Cursor ativo: clique no mapa para colocar a Tocha!');
                        }}
                        className="flex-1 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                      >
                        Mouse
                      </button>
                    </div>
                  </div>
                </div>

                {/* 7. Piso de Madeira */}
                <div className="p-3 bg-neutral-900/80 rounded border border-neutral-800 hover:border-amber-400 flex flex-col justify-between transition-all group">
                  <div>
                    <div className="flex items-center justify-between font-bold text-amber-300 mb-1">
                      <span className="flex items-center gap-1.5"><Layers className="w-4 h-4 text-amber-600" /> Piso de Madeira</span>
                      <span className="text-[9px] px-1 py-0.5 rounded bg-amber-950 text-amber-300 font-mono">Passável</span>
                    </div>
                    <p className="text-[10px] text-neutral-400 leading-snug">Assoalho de tábuas enceradas para ambientes internos aconchegantes.</p>
                  </div>
                  <div className="mt-2 pt-2 border-t border-neutral-800 text-[10px] text-neutral-400">
                    <div>Custo: <span className="text-amber-200">1x Piso Madeira</span> ou <span className="text-amber-200">2x Tábua</span></div>
                    <div className="mt-2 flex gap-1">
                      <button
                        onClick={() => {
                          engineRef.current?.buildStructure('floor');
                          setActiveModal('none');
                        }}
                        className="flex-1 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-[10px] font-bold cursor-pointer"
                      >
                        À Frente
                      </button>
                      <button
                        onClick={() => {
                          setSelectedBuildType('floor');
                          setIsDemolishMode(false);
                          setIsBuildModeActive(true);
                          setActiveModal('none');
                          showToast('Cursor ativo: clique no mapa para colocar o Piso de Madeira!');
                        }}
                        className="flex-1 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                      >
                        Mouse
                      </button>
                    </div>
                  </div>
                </div>

                {/* 8. Fogueira */}
                <div className="p-3 bg-neutral-900/80 rounded border border-neutral-800 hover:border-amber-400 flex flex-col justify-between transition-all group">
                  <div>
                    <div className="flex items-center justify-between font-bold text-amber-300 mb-1">
                      <span className="flex items-center gap-1.5"><Flame className="w-4 h-4 text-orange-500 animate-pulse" /> Fogueira</span>
                      <span className="text-[9px] px-1 py-0.5 rounded bg-orange-950 text-orange-300 font-mono">Calor +8°C</span>
                    </div>
                    <p className="text-[10px] text-neutral-400 leading-snug">Aquecimento contra frio noturno, iluminação e regeneração 2x de estamina.</p>
                  </div>
                  <div className="mt-2 pt-2 border-t border-neutral-800 text-[10px] text-neutral-400">
                    <div>Custo: <span className="text-amber-200">1x Fogueira</span> ou <span className="text-amber-200">2x Tronco + 2x Pedra</span></div>
                    <div className="mt-2 flex gap-1">
                      <button
                        onClick={() => {
                          engineRef.current?.buildStructure('campfire');
                          setActiveModal('none');
                        }}
                        className="flex-1 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-[10px] font-bold cursor-pointer"
                      >
                        À Frente
                      </button>
                      <button
                        onClick={() => {
                          setSelectedBuildType('campfire');
                          setIsDemolishMode(false);
                          setIsBuildModeActive(true);
                          setActiveModal('none');
                          showToast('Cursor ativo: clique no mapa para colocar a Fogueira!');
                        }}
                        className="flex-1 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                      >
                        Mouse
                      </button>
                    </div>
                  </div>
                </div>

                {/* 9. Canteiro de Cultivo */}
                <div className="p-3 bg-neutral-900/80 rounded border border-neutral-800 hover:border-yellow-400 flex flex-col justify-between transition-all group">
                  <div>
                    <div className="flex items-center justify-between font-bold text-yellow-300 mb-1">
                      <span className="flex items-center gap-1.5"><Apple className="w-4 h-4 text-amber-500" /> Canteiro</span>
                      <span className="text-[9px] px-1 py-0.5 rounded bg-yellow-950 text-yellow-300 font-mono">Cultivo</span>
                    </div>
                    <p className="text-[10px] text-neutral-400 leading-snug">Terra arada fértil para semear sementes de trigo e colher alimentos.</p>
                  </div>
                  <div className="mt-2 pt-2 border-t border-neutral-800 text-[10px] text-neutral-400">
                    <div>Custo: <span className="text-yellow-200">1x Canteiro</span> ou <span className="text-yellow-200">2x Tábua + 2x Pedra</span></div>
                    <div className="mt-2 flex gap-1">
                      <button
                        onClick={() => {
                          engineRef.current?.buildStructure('farm_plot');
                          setActiveModal('none');
                        }}
                        className="flex-1 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-[10px] font-bold cursor-pointer"
                      >
                        À Frente
                      </button>
                      <button
                        onClick={() => {
                          setSelectedBuildType('farm_plot');
                          setIsDemolishMode(false);
                          setIsBuildModeActive(true);
                          setActiveModal('none');
                          showToast('Cursor ativo: clique no mapa para colocar o Canteiro!');
                        }}
                        className="flex-1 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                      >
                        Mouse
                      </button>
                    </div>
                  </div>
                </div>

              </div>

              {/* Botão de Demolição Geral */}
              <div className="p-3 bg-rose-950/30 rounded border border-rose-900/60 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trash2 className="w-5 h-5 text-rose-500" />
                  <div>
                    <span className="font-bold text-rose-300 text-xs">Ferramenta de Demolição [X]</span>
                    <p className="text-[10px] text-neutral-400">Desmonte qualquer estrutura posicionada e recupere os materiais de volta na mochila.</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const ok = engineRef.current?.dismantleStructure();
                      if (ok) showToast('Estrutura desconstruída com sucesso!');
                      setActiveModal('none');
                    }}
                    className="px-3 py-1.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-bold cursor-pointer"
                  >
                    Demolir à Frente
                  </button>
                  <button
                    onClick={() => {
                      setIsDemolishMode(true);
                      setIsBuildModeActive(true);
                      setActiveModal('none');
                      showToast('Modo Demolição ativo: clique com o mouse em qualquer estrutura para remover!');
                    }}
                    className="px-3 py-1.5 rounded bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer"
                  >
                    Demolir com Mouse [X]
                  </button>
                </div>
              </div>
            </div>

            <div className="px-5 py-2.5 bg-neutral-950 border-t border-neutral-800 flex items-center justify-between text-xs text-neutral-400">
              <span>Use o cursor do mouse para posicionar estruturas sem sobreposição e com alcance visual</span>
              <button onClick={() => setActiveModal('none')} className="px-3 py-1 rounded rpg-button text-neutral-200 cursor-pointer">
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: BAÚ DE CARVALHO (40 SLOTS DE ARMAZENAMENTO) - PATCH 1.3 ETAPA B */}
      {activeModal === 'chest' && gameState.activeChestCoords && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-4xl rounded-lg rpg-panel border-amber-600 flex flex-col shadow-2xl overflow-hidden">
            {/* Header do Baú */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-neutral-700 bg-neutral-900/90">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded bg-amber-950/80 border border-amber-500/80 text-amber-300">
                  <Backpack className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <h2 className="font-bold text-amber-200 text-sm flex items-center gap-2">
                    <span>Baú de Carvalho (40 Slots de Armazenamento)</span>
                    <span className="text-[10px] text-amber-400 font-mono px-2 py-0.5 rounded bg-amber-950/60 border border-amber-800">
                      [X: {gameState.activeChestCoords.x}, Y: {gameState.activeChestCoords.y}]
                    </span>
                  </h2>
                  <p className="text-[10px] text-neutral-400">
                    Clique nos itens da sua mochila para guardar ou nos itens do baú para retirar.
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  engineRef.current?.closeChest();
                  setActiveModal('none');
                }}
                className="text-neutral-400 hover:text-white cursor-pointer p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
              {/* Seção 1: Conteúdo do Baú (40 Slots) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                    <span>Estoque do Baú</span>
                    <span className="text-[10px] text-neutral-400 font-normal">
                      ({(gameState.activeChestItems || []).filter(Boolean).length}/40 slots ocupados)
                    </span>
                  </span>
                  <span className="text-[10px] text-neutral-500 font-mono">Clique no item para transferir à mochila</span>
                </div>
                <div className="grid grid-cols-8 gap-2 p-3 bg-black/60 rounded-lg border border-neutral-800">
                  {Array.from({ length: 40 }).map((_, slotIdx) => {
                    const item = gameState.activeChestItems ? gameState.activeChestItems[slotIdx] : null;
                    const def = item ? (GameRegistry.items[item.itemId] || ITEMS[item.itemId]) : null;

                    return (
                      <div
                        key={slotIdx}
                        onClick={() => {
                          if (item) {
                            const ok = engineRef.current?.moveItemFromChest(slotIdx);
                            if (ok) SoundManager.playLevelUp();
                          }
                        }}
                        className={`relative w-12 h-12 rounded bg-neutral-900/90 border flex flex-col items-center justify-center transition-all ${
                          item
                            ? 'border-neutral-700 hover:border-amber-400 hover:bg-neutral-800 cursor-pointer group shadow-sm'
                            : 'border-neutral-800/60 bg-neutral-950/40'
                        }`}
                        title={item && def ? `${def.name} (x${item.quantity}): clique para retirar` : `Slot de Baú #${slotIdx + 1} Vazio`}
                      >
                        {item && def ? (
                          <>
                            <div className="scale-90">{getItemIcon(def.id)}</div>
                            <span className="absolute bottom-0.5 right-1 text-[9px] font-mono font-bold text-amber-300 bg-black/70 px-1 rounded-xs">
                              {item.quantity}
                            </span>
                          </>
                        ) : (
                          <span className="text-[9px] text-neutral-700 font-mono select-none">{slotIdx + 1}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Seção 2: Inventário do Jogador (Mochila) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                    <Backpack className="w-3.5 h-3.5" />
                    <span>Sua Mochila</span>
                    <span className="text-[10px] text-neutral-400 font-normal">
                      ({gameState.inventory.filter(Boolean).length} itens • {gameState.currentWeight.toFixed(1)} / {gameState.maxWeight} kg)
                    </span>
                  </span>
                  <span className="text-[10px] text-neutral-500 font-mono">Clique no item para guardar no baú</span>
                </div>
                <div className="grid grid-cols-10 gap-2 p-3 bg-black/60 rounded-lg border border-neutral-800 max-h-[30vh] overflow-y-auto">
                  {Array.from({ length: Math.max(20, gameState.inventory.length) }).map((_, invIdx) => {
                    const item = gameState.inventory[invIdx];
                    const def = item ? (GameRegistry.items[item.itemId] || ITEMS[item.itemId]) : null;

                    return (
                      <div
                        key={invIdx}
                        onClick={() => {
                          if (item) {
                            const ok = engineRef.current?.moveItemToChest(invIdx);
                            if (ok) SoundManager.playLevelUp();
                          }
                        }}
                        className={`relative w-12 h-12 rounded bg-neutral-900/90 border flex flex-col items-center justify-center transition-all ${
                          item
                            ? 'border-neutral-700 hover:border-emerald-400 hover:bg-neutral-800 cursor-pointer shadow-sm'
                            : 'border-neutral-800/60 bg-neutral-950/40'
                        }`}
                        title={item && def ? `${def.name} (x${item.quantity}): clique para guardar no baú` : `Slot #${invIdx + 1} Vazio`}
                      >
                        {item && def ? (
                          <>
                            <div className="scale-90">{getItemIcon(def.id)}</div>
                            <span className="absolute bottom-0.5 right-1 text-[9px] font-mono font-bold text-emerald-300 bg-black/70 px-1 rounded-xs">
                              {item.quantity}
                            </span>
                          </>
                        ) : (
                          <span className="text-[9px] text-neutral-700 font-mono select-none">{invIdx + 1}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer do Baú */}
            <div className="px-5 py-3 bg-neutral-950 border-t border-neutral-800 flex items-center justify-between text-xs text-neutral-400">
              <span className="text-[11px] text-neutral-400">
                Capacidade total do baú: <strong>40 slots</strong>. Itens permanecem salvos indefinidamente no mundo.
              </span>
              <button
                onClick={() => {
                  engineRef.current?.closeChest();
                  setActiveModal('none');
                }}
                className="px-4 py-1.5 rounded rpg-button text-neutral-200 font-bold hover:text-white cursor-pointer"
              >
                Fechar Baú [ESC]
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: MAPA GLOBAL TILE-AS-POINT (TECLA M - PATCH 1.4 ETAPA B) */}
      {activeModal === 'map' && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-5xl rounded-lg rpg-panel border-amber-500/80 flex flex-col shadow-2xl max-h-[92vh] overflow-hidden text-neutral-200">
            {/* Header do Mapa Global */}
            <div className="flex items-center justify-between gap-4 px-5 py-3 border-b border-neutral-700 bg-neutral-900/90">
              <div className="flex items-center gap-3">
                <div className="p-1.5 rounded bg-sky-950 border border-sky-700 text-sky-400">
                  <MapIcon className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-neutral-100 text-sm tracking-tight">
                    Mapa Cartográfico do Continente
                  </h2>
                  <p className="text-[11px] text-neutral-400 font-mono tabular-nums flex items-center gap-2">
                    <span className="text-amber-300">X:{gameState.playerX} Y:{gameState.playerY} Z:{gameState.playerZ}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-sans text-neutral-300 truncate max-w-[260px]">{gameState.regionName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-400">{gameState.exploredChunksCount || 1} chunks revelados</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => {
                    setMapPan({ x: 0, y: 0 });
                    setMapZoom(1.0);
                    setMapViewZ(gameState.playerZ);
                  }}
                  className="px-3 py-1.5 rounded rpg-button text-xs font-semibold text-neutral-200 hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  title="Centralizar no jogador e restaurar escala 1px/tile"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-sky-400" />
                  <span>Recentralizar (1:1)</span>
                </button>

                <button
                  onClick={() => setActiveModal('none')}
                  className="text-neutral-400 hover:text-white cursor-pointer p-1.5 rounded hover:bg-neutral-800 transition-colors"
                  aria-label="Fechar mapa"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Conteúdo: Canvas Tile-as-Point (Esquerda) + Dossiê & Camadas (Direita) */}
            <div className="p-4 grid grid-cols-1 lg:grid-cols-3 gap-4 overflow-y-auto">
              {/* Coluna 1 e 2: Visualizador Tile-as-Point */}
              <div className="lg:col-span-2 flex flex-col items-center gap-2.5">
                {/* Barra de Ferramentas Cartográficas */}
                <div className="w-full flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded bg-black/60 border border-neutral-800 text-xs">
                  {/* Escala / Zoom */}
                  <div className="flex items-center gap-1 font-mono tabular-nums">
                    <span className="text-neutral-400 text-[11px] mr-1">Escala:</span>
                    {[0.5, 1, 2, 4].map((preset) => (
                      <button
                        key={preset}
                        onClick={() => setMapZoom(preset)}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer transition-colors ${
                          Math.abs(mapZoom - preset) < 0.05
                            ? 'bg-amber-500 text-neutral-950'
                            : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                        }`}
                      >
                        {preset}x
                      </button>
                    ))}
                  </div>

                  {/* Camada Z inspecionada */}
                  <div className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-sky-400" />
                    <select
                      value={mapViewZ}
                      onChange={(e) => setMapViewZ(Number(e.target.value))}
                      className="bg-neutral-900 border border-neutral-700 rounded px-2 py-0.5 text-[11px] font-mono text-neutral-200 focus:outline-none focus:border-amber-400"
                    >
                      {ALL_Z_LEVELS.map((z) => (
                        <option key={z} value={z}>
                          Z={z > 0 ? `+${z}` : z} · {getZLayerName(z)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Camadas e Pino */}
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setMapShowOverlays((v) => !v)}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer border transition-colors ${
                        mapShowOverlays
                          ? 'bg-sky-950/70 border-sky-600 text-sky-300'
                          : 'bg-neutral-800 border-neutral-700 text-neutral-400'
                      }`}
                    >
                      Ícones
                    </button>
                    <button
                      onClick={() => setMapShowGrid((v) => !v)}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer border transition-colors ${
                        mapShowGrid
                          ? 'bg-neutral-700 border-neutral-500 text-white'
                          : 'bg-neutral-800 border-neutral-700 text-neutral-400'
                      }`}
                    >
                      Grade
                    </button>
                    <button
                      onClick={() => setMapPinMode((v) => !v)}
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer border transition-colors ${
                        mapPinMode
                          ? 'bg-amber-500 border-amber-400 text-neutral-950'
                          : 'bg-neutral-800 border-neutral-700 text-amber-300 hover:border-amber-500'
                      }`}
                      title="Clique no mapa para marcar coordenadas"
                    >
                      {mapPinMode ? 'Pino Ativo' : 'Pino no Mapa'}
                    </button>
                    <button
                      onClick={() => {
                        setPendingMarkerCoords({
                          x: gameState.playerX,
                          y: gameState.playerY,
                          z: gameState.playerZ,
                        });
                        setShowAddMarkerModal(true);
                      }}
                      className="px-2.5 py-0.5 rounded bg-amber-600/35 hover:bg-amber-600/55 border border-amber-500 text-amber-200 font-semibold text-[11px] cursor-pointer whitespace-nowrap"
                    >
                      Marcar Aqui
                    </button>
                  </div>
                </div>

                {/* Viewport do Canvas Quadrado Tile-as-Point */}
                <div className="relative w-full aspect-square max-w-[500px] max-h-[500px] rounded-lg border border-neutral-700 bg-[#060912] overflow-hidden shadow-2xl flex items-center justify-center select-none">
                  <canvas
                    ref={worldMapCanvasRef}
                    width={500}
                    height={500}
                    onMouseDown={(e) => {
                      setIsDraggingMap(true);
                      setMapDragStart({
                        mouseX: e.clientX,
                        mouseY: e.clientY,
                        panX: mapPan.x,
                        panY: mapPan.y,
                      });
                    }}
                    onMouseMove={(e) => {
                      const canvas = worldMapCanvasRef.current;
                      const engine = engineRef.current;
                      if (isDraggingMap) {
                        setMapPan({
                          x: mapDragStart.panX + (e.clientX - mapDragStart.mouseX) / mapZoom,
                          y: mapDragStart.panY + (e.clientY - mapDragStart.mouseY) / mapZoom,
                        });
                      }
                      if (canvas && engine) {
                        const rect = canvas.getBoundingClientRect();
                        const scaleX = canvas.width / Math.max(1, rect.width);
                        const scaleY = canvas.height / Math.max(1, rect.height);
                        const cxPx = (e.clientX - rect.left) * scaleX;
                        const cyPx = (e.clientY - rect.top) * scaleY;
                        const camTileX = gameState.playerX - mapPan.x;
                        const camTileY = gameState.playerY - mapPan.y;
                        const wx = Math.floor(camTileX + (cxPx - canvas.width / 2) / mapZoom);
                        const wy = Math.floor(camTileY + (cyPx - canvas.height / 2) / mapZoom);
                        const hCx = Math.floor(wx / 100);
                        const hCy = Math.floor(wy / 100);
                        const explored = engine.mapManager.isChunkExplored(hCx, hCy);
                        if (explored) {
                          const biome = resolveChunkBiome(hCx, hCy, engine.world.seeds);
                          const tileName = engine.world.hasChunk(hCx, hCy)
                            ? getTileReadableName(engine.world.getTile(wx, wy, mapViewZ))
                            : 'Carregando terreno...';
                          setHoveredMapTile({
                            x: wx,
                            y: wy,
                            tileName,
                            biomeName: biome.info.name,
                            explored: true,
                          });
                        } else {
                          setHoveredMapTile({
                            x: wx,
                            y: wy,
                            tileName: 'Território Inexplorado',
                            biomeName: 'Névoa de Guerra',
                            explored: false,
                          });
                        }
                      }
                    }}
                    onMouseUp={(e) => {
                      const movedDist = Math.hypot(e.clientX - mapDragStart.mouseX, e.clientY - mapDragStart.mouseY);
                      setIsDraggingMap(false);
                      if (movedDist < 4 && (mapPinMode || e.shiftKey)) {
                        const canvas = worldMapCanvasRef.current;
                        if (canvas) {
                          const rect = canvas.getBoundingClientRect();
                          const cxPx = (e.clientX - rect.left) * (canvas.width / Math.max(1, rect.width));
                          const cyPx = (e.clientY - rect.top) * (canvas.height / Math.max(1, rect.height));
                          const wx = Math.floor(gameState.playerX - mapPan.x + (cxPx - canvas.width / 2) / mapZoom);
                          const wy = Math.floor(gameState.playerY - mapPan.y + (cyPx - canvas.height / 2) / mapZoom);
                          setPendingMarkerCoords({ x: wx, y: wy, z: mapViewZ });
                          setShowAddMarkerModal(true);
                          setMapPinMode(false);
                        }
                      }
                    }}
                    onMouseLeave={() => {
                      setIsDraggingMap(false);
                      setHoveredMapTile(null);
                    }}
                    onWheel={(e) => {
                      e.preventDefault();
                      setMapZoom((prev) => {
                        const factor = e.deltaY > 0 ? 0.8 : 1.25;
                        return Math.max(0.5, Math.min(4.0, Number((prev * factor).toFixed(2))));
                      });
                    }}
                    className={`w-full h-full block ${
                      mapPinMode ? 'cursor-crosshair' : isDraggingMap ? 'cursor-grabbing' : 'cursor-grab'
                    }`}
                  />

                  {/* Readout de Cursor Cartográfico (Topo do Canvas) */}
                  {hoveredMapTile && (
                    <div className="absolute top-2 left-2 px-2.5 py-1 rounded bg-black/80 backdrop-blur-xs border border-neutral-800 text-[10px] font-mono tabular-nums text-neutral-200 pointer-events-none flex items-center gap-2">
                      <span className="text-amber-300">X:{hoveredMapTile.x} Y:{hoveredMapTile.y} Z:{mapViewZ}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-sans text-neutral-100">{hoveredMapTile.tileName}</span>
                      {hoveredMapTile.explored && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans text-neutral-400">{hoveredMapTile.biomeName}</span>
                        </>
                      )}
                    </div>
                  )}

                  {/* Legenda Compacta (Base do Canvas) */}
                  <div className="absolute bottom-2 left-2 right-2 px-2.5 py-1 rounded bg-black/80 backdrop-blur-xs border border-neutral-800 text-[10px] text-neutral-300 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-sky-400" /> Você
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rotate-45 bg-emerald-500" /> Assentamento
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-2 h-2 bg-amber-500" /> Subir Z
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-2 h-2 bg-sky-400" /> Descer Z
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-neutral-400">
                      1 tile = {mapZoom}px
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-neutral-400">
                  Arraste para mover o mapa, use o scroll para aproximar (até 4px/tile) ou Shift+Clique para fixar um marcador.
                </p>
              </div>

              {/* Coluna 3: Dossiê de Assentamentos, POIs e Marcadores */}
              <div className="p-3 bg-neutral-900/90 rounded border border-neutral-800 space-y-3 text-xs flex flex-col justify-between overflow-y-auto max-h-[560px]">
                <div className="space-y-3">
                  {/* Status da Névoa de Guerra */}
                  <div className="p-2.5 rounded bg-black/50 border border-neutral-800 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-neutral-200 text-xs">Cartografia Real (1px/Tile)</span>
                      <span className="text-[11px] font-mono tabular-nums text-emerald-400 font-bold">
                        {gameState.exploredChunksCount || 1} Chunks
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-400 leading-snug">
                      Cada pixel representa um tile exato do mundo WFC na camada Z={mapViewZ}. Caminhar revela 3 chunks ao redor.
                    </p>
                  </div>

                  {/* Assentamentos Descobertos */}
                  <div>
                    <div className="flex items-center justify-between pb-1 mb-1.5 border-b border-neutral-800">
                      <span className="font-bold text-neutral-200 text-xs flex items-center gap-1.5">
                        <Home className="w-3.5 h-3.5 text-amber-400" />
                        <span>Cidades e Territórios ({gameState.settlements?.length || 1})</span>
                      </span>
                    </div>

                    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                      {(gameState.settlements || []).map((st) => {
                        const tInfo = SETTLEMENT_TYPE_INFO[st.type] || SETTLEMENT_TYPE_INFO.village;
                        const faction = FACTIONS[st.factionId];
                        const targetTileX = st.chunkX * 100 + 50;
                        const targetTileY = st.chunkY * 100 + 50;
                        const dist = Math.round(Math.hypot(gameState.playerX - targetTileX, gameState.playerY - targetTileY));

                        return (
                          <div
                            key={st.id}
                            onClick={() => {
                              setMapViewZ(st.zLevel);
                              setMapPan({
                                x: gameState.playerX - targetTileX,
                                y: gameState.playerY - targetTileY,
                              });
                            }}
                            className="p-2 bg-black/60 rounded border border-neutral-800 hover:border-amber-500 cursor-pointer transition space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-neutral-100 text-[11px] truncate">{st.name}</span>
                              <span className="text-[10px] font-mono text-neutral-400 shrink-0">{tInfo.badge}</span>
                            </div>

                            <div className="flex items-center justify-between text-[10px] text-neutral-400 font-mono tabular-nums">
                              <span className="font-sans truncate">
                                {faction?.shortName || 'Neutro'} · Z={st.zLevel}
                              </span>
                              <span className="text-amber-300 shrink-0">{dist} tiles</span>
                            </div>

                            <div className="w-full h-1 bg-neutral-950 rounded-full overflow-hidden border border-neutral-800">
                              <div
                                className="h-full bg-gradient-to-r from-amber-600 to-emerald-400"
                                style={{ width: `${Math.max(4, Math.min(100, st.prosperity))}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Marcadores Customizados do Jogador */}
                  {gameState.mapMarkers && gameState.mapMarkers.length > 0 && (
                    <div>
                      <span className="font-bold text-neutral-200 text-xs block pb-1 border-b border-neutral-800 mb-1.5">
                        Marcadores ({gameState.mapMarkers.length})
                      </span>
                      <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
                        {gameState.mapMarkers.map((m) => (
                          <div
                            key={m.id}
                            onClick={() => {
                              setMapViewZ(m.z ?? 0);
                              setMapPan({
                                x: gameState.playerX - m.x,
                                y: gameState.playerY - m.y,
                              });
                            }}
                            className="p-1.5 bg-black/50 rounded border border-neutral-800 hover:border-amber-500/60 cursor-pointer flex items-center justify-between text-[10px]"
                          >
                            <span className="font-semibold text-amber-300 truncate font-mono tabular-nums">
                              {m.label} · {m.x},{m.y} Z{m.z ?? 0}
                            </span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                engineRef.current?.removeCustomMapMarker(m.id);
                              }}
                              className="text-neutral-500 hover:text-rose-400 p-0.5 cursor-pointer"
                              title="Remover Marcador"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Marcos Lendários */}
                  <div>
                    <span className="font-bold text-neutral-200 text-xs block pb-1 border-b border-neutral-800 mb-1.5">
                      Marcos Lendários
                    </span>
                    <div className="space-y-1.5">
                      <div
                        onClick={() => {
                          setMapViewZ(0);
                          setMapPan({
                            x: gameState.playerX - 50,
                            y: gameState.playerY - 15,
                          });
                        }}
                        className="p-2 bg-black/50 rounded border border-neutral-800 hover:border-rose-500 cursor-pointer space-y-0.5 transition"
                      >
                        <div className="flex items-center gap-1.5 font-bold text-rose-300 text-[11px]">
                          <Crosshair className="w-3.5 h-3.5 text-rose-500" />
                          <span>Cripta dos Antigos (50, 15)</span>
                        </div>
                        <p className="text-[10px] text-neutral-400">
                          Entrada da masmorra subterrânea (Z=-1 a Z=-3) com cristais e minérios raros.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-neutral-800 text-[10px] text-neutral-400">
                  Clique em qualquer cidade, marcador ou marco para centralizar o mapa nele.
                </div>
              </div>
            </div>

            {/* Footer Modal de Navegação */}
            <div className="px-5 py-3 bg-neutral-950 border-t border-neutral-800 flex items-center justify-between text-xs text-neutral-400">
              <span>
                Pressione <kbd className="px-1.5 py-0.5 bg-neutral-800 border border-neutral-700 rounded text-amber-300 font-mono">Esc</kbd> ou{' '}
                <kbd className="px-1.5 py-0.5 bg-neutral-800 border border-neutral-700 rounded text-amber-300 font-mono">M</kbd> para fechar
              </span>
              <button onClick={() => setActiveModal('none')} className="px-4 py-1.5 rounded rpg-button text-neutral-200 cursor-pointer font-bold">
                Retornar ao Jogo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DIÁLOGO: ADICIONAR MARCADOR CUSTOMIZADO */}
      {showAddMarkerModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className="p-4 rounded-lg rpg-panel border-amber-500 shadow-2xl max-w-sm w-full space-y-3 text-neutral-200">
            <h3 className="font-bold text-sm text-neutral-100">
              Criar Marcador no Mapa
            </h3>
            <p className="text-[11px] text-neutral-400 font-mono tabular-nums">
              Coordenadas: <strong className="text-amber-300">X: {pendingMarkerCoords?.x ?? gameState.playerX}, Y: {pendingMarkerCoords?.y ?? gameState.playerY}, Z: {pendingMarkerCoords?.z ?? gameState.playerZ}</strong>
            </p>
            <input
              type="text"
              value={newMarkerLabel}
              onChange={(e) => setNewMarkerLabel(e.target.value)}
              placeholder="Ex: Veio de Ouro Rico, Escada Z-2..."
              className="w-full px-3 py-1.5 rounded bg-black/70 border border-neutral-700 text-xs text-neutral-100 focus:outline-none focus:border-amber-400"
              autoFocus
            />
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={() => {
                  setShowAddMarkerModal(false);
                  setPendingMarkerCoords(null);
                  setNewMarkerLabel('');
                }}
                className="px-3 py-1 rounded bg-neutral-800 text-neutral-300 hover:text-white text-xs cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  if (newMarkerLabel.trim()) {
                    const mx = pendingMarkerCoords?.x ?? gameState.playerX;
                    const my = pendingMarkerCoords?.y ?? gameState.playerY;
                    const mz = pendingMarkerCoords?.z ?? gameState.playerZ;
                    engineRef.current?.addCustomMapMarker(
                      mx,
                      my,
                      newMarkerLabel.trim(),
                      '#f59e0b',
                      '📍',
                      mz
                    );
                    setShowAddMarkerModal(false);
                    setPendingMarkerCoords(null);
                    setNewMarkerLabel('');
                  }
                }}
                className="px-3.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs cursor-pointer shadow"
              >
                Salvar Marcador
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: DIÁRIO DE MISSÕES & TUTORIAL GUIADO (TECLA Q - P3) */}
      {activeModal === 'quests' && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-4xl rounded-lg rpg-panel border-amber-500/80 flex flex-col shadow-2xl max-h-[90vh]">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-neutral-700 bg-neutral-900/90">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded bg-amber-950/60 border border-amber-600/70">
                  <Scroll className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-neutral-100 text-sm tracking-wide">
                      Diário de Missões & Tutorial de Sobrevivência
                    </h2>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-black/60 border border-amber-600/60 font-mono text-amber-300 font-bold">
                      {gameState.quests.filter((q) => q.status === 'completed' || q.status === 'claimed').length} / {INITIAL_QUESTS.length} Concluídas
                    </span>
                  </div>
                  <p className="text-[10px] text-neutral-400">
                    Aprenda passo a passo as 7 profissões, sobrevivência e combate nas Terras de Porto Seguro.
                  </p>
                </div>
              </div>

              <button
                onClick={() => setActiveModal('none')}
                className="text-neutral-400 hover:text-white cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Navegação do Mural de Madeira (UI Diegética) */}
            <div className="px-5 py-1.5 border-b border-amber-800/60 bg-amber-950/35 flex items-center gap-2 text-xs">
              <span className="text-[11px] font-bold text-amber-300 mr-1">🪵 Mural de Madeira:</span>
              <button className="px-2.5 py-1 rounded bg-amber-600/35 border border-amber-500 text-amber-200 font-bold text-[11px]">
                📜 Missões
              </button>
              <button onClick={() => setActiveModal('caravan')} className="px-2.5 py-1 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-300 font-semibold text-[11px] cursor-pointer">
                🐫 Caravanas & Contratos do Poço
              </button>
              <button onClick={() => setActiveModal('factions')} className="px-2.5 py-1 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-300 font-semibold text-[11px] cursor-pointer">
                🏛 Facções & Emissários
              </button>
            </div>

            {/* Abas de Navegação */}
            <div className="px-5 py-2 border-b border-neutral-800 bg-neutral-950/80 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                {(
                  [
                    ['active', 'Em Andamento', gameState.quests.filter((q) => q.status === 'active' || q.status === 'completed').length],
                    ['all', 'Trilha Completa', INITIAL_QUESTS.length],
                    ['completed', 'Concluídas', gameState.quests.filter((q) => q.status === 'claimed').length],
                  ] as const
                ).map(([tabKey, tabLabel, count]) => (
                  <button
                    key={tabKey}
                    onClick={() => setActiveQuestTab(tabKey)}
                    className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 ${
                      activeQuestTab === tabKey
                        ? 'bg-amber-600/30 text-amber-300 border border-amber-500/80 shadow-xs'
                        : 'text-neutral-400 hover:text-neutral-200 border border-transparent'
                    }`}
                  >
                    <span>{tabLabel}</span>
                    <span className="text-[10px] font-mono px-1 rounded bg-black/60 border border-neutral-700 text-neutral-300">
                      {count}
                    </span>
                  </button>
                ))}
              </div>

              <div className="text-[10px] text-neutral-500 font-mono">
                Acessado via Mural de Madeira [E]
              </div>
            </div>

            {/* Conteúdo em 2 Colunas */}
            <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4 overflow-y-auto max-h-[60vh]">
              {/* Coluna 1: Lista de Missões */}
              <div className="space-y-2 overflow-y-auto pr-1">
                {(() => {
                  let filtered = INITIAL_QUESTS;
                  if (activeQuestTab === 'active') {
                    filtered = INITIAL_QUESTS.filter((def) => {
                      const st = gameState.quests.find((q) => q.id === def.id);
                      return st && (st.status === 'active' || st.status === 'completed');
                    });
                  } else if (activeQuestTab === 'completed') {
                    filtered = INITIAL_QUESTS.filter((def) => {
                      const st = gameState.quests.find((q) => q.id === def.id);
                      return st && st.status === 'claimed';
                    });
                  }

                  if (filtered.length === 0) {
                    return (
                      <div className="p-6 text-center text-neutral-500 italic text-xs bg-neutral-900/40 rounded border border-neutral-800">
                        Nenhuma missão nesta categoria.
                      </div>
                    );
                  }

                  return filtered.map((def) => {
                    const st = gameState.quests.find((q) => q.id === def.id);
                    const status = st ? st.status : 'locked';
                    const isSelected = (selectedQuestId || 'quest_1_steps') === def.id;
                    const isTracked = gameState.activeQuest?.def.id === def.id;

                    const statusLabels: Record<string, { label: string; color: string }> = {
                      locked: { label: 'Bloqueada', color: 'text-neutral-500 bg-neutral-900 border-neutral-800' },
                      active: { label: 'Em Andamento', color: 'text-sky-300 bg-sky-950/60 border-sky-800' },
                      completed: { label: 'Pronta!', color: 'text-amber-300 bg-amber-950/80 border-amber-500 font-bold animate-pulse' },
                      claimed: { label: 'Concluída', color: 'text-emerald-300 bg-emerald-950/60 border-emerald-800' },
                    };

                    const cfg = statusLabels[status] || statusLabels.locked;

                    return (
                      <div
                        key={def.id}
                        onClick={() => setSelectedQuestId(def.id)}
                        className={`p-2.5 rounded border cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-amber-950/30 border-amber-500 ring-1 ring-amber-500/50'
                            : 'bg-neutral-900/70 border-neutral-800 hover:border-neutral-600'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1.5 mb-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {status === 'claimed' ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : status === 'completed' ? (
                              <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0 animate-bounce" />
                            ) : status === 'active' ? (
                              <Compass className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                            ) : (
                              <ShieldAlert className="w-3.5 h-3.5 text-neutral-600 shrink-0" />
                            )}
                            <span className="font-bold text-xs text-neutral-200 truncate">
                              {def.title}
                            </span>
                          </div>

                          <span className={`text-[9px] px-1.5 py-0.2 rounded border shrink-0 font-mono ${cfg.color}`}>
                            {cfg.label}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-[10px] text-neutral-400">
                          <span className="uppercase text-[8px] font-mono tracking-wider text-amber-400/90">
                            {def.category}
                          </span>
                          {isTracked && (
                            <span className="text-[9px] text-amber-300 font-mono font-bold flex items-center gap-0.5">
                              📌 Rastreada
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>

              {/* Coluna 2 e 3: Detalhes da Missão Selecionada */}
              {(() => {
                const def = INITIAL_QUESTS.find((q) => q.id === (selectedQuestId || 'quest_1_steps')) || INITIAL_QUESTS[0];
                const st = gameState.quests.find((q) => q.id === def.id);
                const status = st ? st.status : 'locked';
                const isTracked = gameState.activeQuest?.def.id === def.id;

                const completedObjectivesCount = st ? st.objectives.filter((o) => o.completed).length : 0;
                const totalObjectivesCount = def.objectives.length;
                const progressPct = totalObjectivesCount > 0 ? (completedObjectivesCount / totalObjectivesCount) * 100 : 0;

                return (
                  <div className="md:col-span-2 p-4 bg-neutral-900/80 rounded border border-neutral-800 flex flex-col justify-between space-y-4">
                    <div className="space-y-3">
                      {/* Topo do Detalhe */}
                      <div className="flex items-start justify-between gap-3 border-b border-neutral-800 pb-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold text-sm text-neutral-100">{def.title}</h3>
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-black/60 border border-neutral-700 text-amber-400 uppercase">
                              {def.category}
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-400 italic mt-1 leading-snug">
                            "{def.description}"
                          </p>
                        </div>

                        {/* Status Badge */}
                        <div className="shrink-0 text-right">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border font-mono ${
                            status === 'claimed'
                              ? 'bg-emerald-950/80 border-emerald-700 text-emerald-300'
                              : status === 'completed'
                              ? 'bg-amber-950/90 border-amber-500 text-amber-300 animate-pulse'
                              : status === 'active'
                              ? 'bg-sky-950/70 border-sky-700 text-sky-300'
                              : 'bg-neutral-950 border-neutral-800 text-neutral-500'
                          }`}>
                            {status === 'claimed' ? '✓ Concluída' : status === 'completed' ? '★ Recompensa Pronta!' : status === 'active' ? '⚔ Ativa' : '🔒 Trancada'}
                          </span>
                        </div>
                      </div>

                      {/* Dica Prática do Mestre */}
                      {def.hint && (
                        <div className="p-2.5 rounded bg-amber-950/20 border border-amber-700/50 flex items-start gap-2 text-xs">
                          <span className="text-sm">💡</span>
                          <div>
                            <span className="font-bold text-amber-300 text-[11px] block">Orientação Prática:</span>
                            <span className="text-amber-100 text-[10px] leading-tight">{def.hint}</span>
                          </div>
                        </div>
                      )}

                      {/* Checklist de Objetivos */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs font-semibold text-neutral-300">
                          <span>Objetivos a Cumprir:</span>
                          <span className="font-mono text-[10px] text-neutral-400">
                            {completedObjectivesCount} / {totalObjectivesCount} cumpridos ({Math.round(progressPct)}%)
                          </span>
                        </div>

                        {/* Barra de Progresso */}
                        <div className="w-full h-1.5 bg-neutral-950 rounded-full overflow-hidden border border-neutral-800">
                          <div
                            className="h-full bg-gradient-to-r from-amber-600 to-yellow-400 transition-all duration-300"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>

                        <div className="space-y-1.5 mt-2">
                          {def.objectives.map((obj) => {
                            const objState = st?.objectives.find((o) => o.id === obj.id);
                            const current = objState ? objState.current : 0;
                            const isDone = objState ? objState.completed : false;

                            return (
                              <div
                                key={obj.id}
                                className={`p-2 rounded border flex items-center justify-between text-xs transition-colors ${
                                  isDone
                                    ? 'bg-emerald-950/30 border-emerald-900/60 text-emerald-300'
                                    : 'bg-black/40 border-neutral-800 text-neutral-300'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <span className={`font-bold ${isDone ? 'text-emerald-400' : 'text-neutral-500'}`}>
                                    {isDone ? '✓' : '○'}
                                  </span>
                                  <span className={isDone ? 'line-through text-neutral-400' : ''}>
                                    {obj.description}
                                  </span>
                                </div>

                                <span className={`font-mono text-[11px] font-bold ${isDone ? 'text-emerald-400' : 'text-neutral-400'}`}>
                                  {current} / {obj.required}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Recompensas */}
                      <div className="p-2.5 bg-black/50 rounded border border-neutral-800 space-y-1.5">
                        <span className="font-semibold text-neutral-300 text-[11px] block">
                          Recompensas ao Completar:
                        </span>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {def.rewards.xp && (
                            <span className="px-2 py-0.5 rounded bg-sky-950/60 border border-sky-800 text-sky-300 font-mono text-[11px] font-semibold">
                              +{def.rewards.xp} XP
                            </span>
                          )}
                          {def.rewards.statPoints && (
                            <span className="px-2 py-0.5 rounded bg-amber-950/60 border border-amber-700 text-amber-300 font-mono text-[11px] font-semibold">
                              +{def.rewards.statPoints} Pts de Atributo
                            </span>
                          )}
                          {def.rewards.items?.map((rewardItem) => {
                            const itemDef = GameRegistry.items[rewardItem.itemId] || ITEMS[rewardItem.itemId];
                            return (
                              <span
                                key={rewardItem.itemId}
                                className="px-2 py-0.5 rounded bg-neutral-800/80 border border-neutral-700 text-neutral-200 font-mono text-[11px] flex items-center gap-1"
                              >
                                {getItemIcon(rewardItem.itemId)}
                                <span>{rewardItem.quantity}x {itemDef?.name || rewardItem.itemId}</span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Ações da Missão */}
                    <div className="pt-3 border-t border-neutral-800 flex items-center justify-between">
                      <div>
                        {status === 'active' && (
                          <button
                            onClick={() => {
                              if (engineRef.current) {
                                engineRef.current.trackQuest(def.id);
                                showToast(`Rastreando missão: "${def.title}"`);
                              }
                            }}
                            className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer transition-all ${
                              isTracked
                                ? 'bg-amber-600/30 text-amber-300 border border-amber-500'
                                : 'rpg-button text-neutral-300 hover:text-white'
                            }`}
                          >
                            {isTracked ? '📌 Rastreada no HUD' : 'Rastrear no HUD'}
                          </button>
                        )}
                      </div>

                      <div>
                        {status === 'completed' ? (
                          <button
                            onClick={() => {
                              if (engineRef.current) {
                                const res = engineRef.current.claimQuestReward(def.id);
                                showToast(res.message);
                              }
                            }}
                            className="px-5 py-2 rounded bg-gradient-to-r from-amber-600 to-yellow-500 hover:from-amber-500 hover:to-yellow-400 text-black font-bold text-xs shadow-lg animate-pulse cursor-pointer flex items-center gap-1.5"
                          >
                            <Trophy className="w-4 h-4 fill-black text-black" />
                            <span>Resgatar Recompensa & Experiência!</span>
                          </button>
                        ) : status === 'claimed' ? (
                          <span className="text-emerald-400 text-xs font-semibold font-mono flex items-center gap-1">
                            <CheckCircle2 className="w-4 h-4" />
                            Recompensa já resgatada
                          </span>
                        ) : status === 'locked' ? (
                          <span className="text-neutral-500 text-xs italic">
                            🔒 Complete a missão anterior para desbloquear
                          </span>
                        ) : (
                          <span className="text-neutral-400 text-xs font-mono">
                            Cumpra os objetivos acima para liberar a recompensa
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Footer Modal */}
            <div className="px-5 py-2.5 bg-neutral-950 border-t border-neutral-800 flex items-center justify-between text-xs text-neutral-400">
              <span>Conclua todas as 12 missões para dominar as ferramentas e perigos de Porto Seguro</span>
              <button
                onClick={() => setActiveModal('none')}
                className="px-4 py-1.5 rounded rpg-button text-neutral-200 cursor-pointer font-bold"
              >
                Voltar ao Jogo [Esc]
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: MERCADO & COMÉRCIO DE NPCS (PATCH 1.2 ETAPA B) */}
      {activeModal === 'shop' && (() => {
        const merchants = gameState.merchants || [];
        const activeId = selectedMerchantId || gameState.activeMerchantId || (merchants[0]?.id ?? 'npc_blacksmith');
        const currentMerchant = merchants.find((m) => m.id === activeId) || merchants[0];

        const merchantWallet = currentMerchant ? copperToWallet(currentMerchant.funds) : { copper: 0, silver: 0, gold: 0 };
        const playerWallet = gameState.wallet || { copper: 0, silver: 0, gold: 0 };

        const roleBadges: Record<string, { label: string; color: string; bg: string }> = {
          blacksmith: { label: 'Ferreiro Mestre', color: 'text-amber-400', bg: 'bg-amber-950/80 border-amber-600' },
          alchemist: { label: 'Mestra Alquimista', color: 'text-purple-300', bg: 'bg-purple-950/80 border-purple-600' },
          general: { label: 'Comerciante Geral', color: 'text-orange-400', bg: 'bg-orange-950/80 border-orange-600' },
          herbalist: { label: 'Herbalista da Floresta', color: 'text-emerald-400', bg: 'bg-emerald-950/80 border-emerald-600' },
        };

        const currentBadge = currentMerchant ? (roleBadges[currentMerchant.role] || { label: currentMerchant.title, color: 'text-yellow-400', bg: 'bg-yellow-950/80 border-yellow-600' }) : null;

        // Filtragem de itens do comerciante (Aba Comprar)
        const buyItems = (currentMerchant?.inventory || []).filter((item) => {
          const def = GameRegistry.items[item.itemId] || ITEMS[item.itemId];
          if (!def) return false;
          if (shopCategoryFilter === 'equipment') return def.type === 'weapon' || def.type === 'armor' || def.type === 'helmet' || def.type === 'shield' || def.type === 'tool';
          if (shopCategoryFilter === 'consumable') return def.type === 'consumable';
          if (shopCategoryFilter === 'material') return def.type === 'material' || def.type === 'seed' || def.type === 'building';
          return true;
        });

        // Filtragem de itens do jogador (Aba Vender)
        const playerSellItems = gameState.inventory
          .map((item, slotIdx) => ({ item, slotIdx }))
          .filter((entry): entry is { item: NonNullable<typeof entry.item>; slotIdx: number } => {
            if (!entry.item) return false;
            const def = GameRegistry.items[entry.item.itemId] || ITEMS[entry.item.itemId];
            if (!def || !def.tradeable) return false;
            if (shopCategoryFilter === 'equipment') return def.type === 'weapon' || def.type === 'armor' || def.type === 'helmet' || def.type === 'shield' || def.type === 'tool';
            if (shopCategoryFilter === 'consumable') return def.type === 'consumable';
            if (shopCategoryFilter === 'material') return def.type === 'material' || def.type === 'seed' || def.type === 'building';
            return true;
          });

        return (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
            <div className="relative w-full max-w-4xl rounded-lg rpg-panel border-neutral-600 flex flex-col max-h-[90vh] shadow-2xl overflow-hidden">
              {/* Header Principal */}
              <div className="flex items-center justify-between px-5 py-3 border-b border-neutral-700 bg-neutral-950">
                <div className="flex items-center gap-2.5">
                  <Store className="w-5 h-5 text-amber-400" />
                  <div>
                    <h2 className="font-bold text-neutral-100 text-sm flex items-center gap-2">
                      <span>Feira Comercial de Porto Seguro</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-950 border border-amber-700 text-amber-300">
                        Patch 1.2
                      </span>
                    </h2>
                    <span className="text-[10px] text-neutral-400">
                      Preços dinâmicos por oferta/procura • Reposição diária a cada novo dia
                    </span>
                  </div>
                </div>

                {/* Seletor Rápido de Comerciantes */}
                <div className="flex flex-wrap items-center justify-end gap-1.5 max-w-xl">
                  {merchants.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setSelectedMerchantId(m.id)}
                      className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer transition-all flex items-center gap-1 ${
                        activeId === m.id
                          ? 'bg-amber-600/40 text-amber-300 border border-amber-500 shadow-xs'
                          : 'bg-black/40 text-neutral-400 border border-neutral-800 hover:text-white'
                      }`}
                    >
                      <span>{m.role === 'blacksmith' ? '⚔' : m.role === 'alchemist' ? '🧪' : m.role === 'general' ? '📦' : '🌿'}</span>
                      <span className="hidden sm:inline">{m.name.split(' ')[0]}</span>
                    </button>
                  ))}

                  <div className="w-px h-4 bg-neutral-700 mx-1" />

                  <button
                    onClick={() => {
                      setActiveModal('none');
                      engineRef.current?.closeShop();
                    }}
                    className="text-neutral-400 hover:text-white cursor-pointer p-1"
                    title="Fechar Comércio [Esc]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Persona do Comerciante & Painel de Fundos */}
              {currentMerchant && (
                <div className="px-5 py-3 border-b border-neutral-800 bg-neutral-900/90 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-lg bg-black/60 border border-neutral-700 flex flex-col items-center justify-center text-xl shadow-inner shrink-0">
                      <span>{currentMerchant.role === 'blacksmith' ? '⚒' : currentMerchant.role === 'alchemist' ? '⚗' : currentMerchant.role === 'general' ? '💰' : '🍃'}</span>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-neutral-100 text-sm">{currentMerchant.name}</span>
                        {currentBadge && (
                          <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${currentBadge.bg} ${currentBadge.color} font-semibold`}>
                            {currentBadge.label}
                          </span>
                        )}
                        {(() => {
                          const fSnap = (gameState.factions || []).find((f) => f.def.id === currentMerchant.factionId);
                          if (!fSnap) return null;
                          const tier = fSnap.tier;
                          return (
                            <span
                              className={`text-[10px] font-mono px-2 py-0.5 rounded border font-semibold flex items-center gap-1 ${
                                tier.attitude === 'hostile'
                                  ? 'bg-rose-950/80 border-rose-600 text-rose-300'
                                  : fSnap.reputation >= 25
                                  ? 'bg-emerald-950/80 border-emerald-600 text-emerald-300'
                                  : fSnap.reputation < 0
                                  ? 'bg-amber-950/80 border-amber-600 text-amber-300'
                                  : 'bg-neutral-800 border-neutral-700 text-neutral-300'
                              }`}
                              title={`Reputação: ${fSnap.reputation} (${tier.name}). Modificador de compra: x${tier.priceModifier}`}
                            >
                              <Flag className="w-2.5 h-2.5" />
                              <span>{fSnap.def.shortName}: {tier.name}</span>
                              {tier.priceModifier < 1 && (
                                <span className="text-emerald-400 font-bold">({Math.round((1 - tier.priceModifier) * 100)}% desc.)</span>
                              )}
                              {tier.priceModifier > 1 && (
                                <span className="text-rose-400 font-bold">(+{Math.round((tier.priceModifier - 1) * 100)}% taxa)</span>
                              )}
                            </span>
                          );
                        })()}
                      </div>
                      <p className="text-[11px] text-amber-200/90 italic leading-snug max-w-lg mt-0.5">
                        "{currentMerchant.dialogue}"
                      </p>
                    </div>
                  </div>

                  {/* Saldos Comparados (Lojista x Jogador) */}
                  <div className="flex items-center gap-4 bg-black/50 p-2.5 rounded border border-neutral-800 shrink-0">
                    <div className="text-right">
                      <span className="text-[10px] text-neutral-400 block font-semibold">Caixa do Lojista:</span>
                      <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold">
                        <span className="text-yellow-400" title="Ouro">{merchantWallet.gold}🟡</span>
                        <span className="text-slate-300" title="Prata">{merchantWallet.silver}⚪</span>
                        <span className="text-amber-500" title="Cobre">{merchantWallet.copper}🟤</span>
                      </div>
                    </div>

                    <div className="w-px h-6 bg-neutral-800" />

                    <div>
                      <span className="text-[10px] text-neutral-400 block font-semibold">Sua Carteira:</span>
                      <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold">
                        <span className="text-yellow-400" title="Ouro">{playerWallet.gold}🟡</span>
                        <span className="text-slate-300" title="Prata">{playerWallet.silver}⚪</span>
                        <span className="text-amber-500" title="Cobre">{playerWallet.copper}🟤</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Painel de Upgrades Permanentes por Facção (Vila da Borda do Poço) */}
              {currentMerchant && (() => {
                const merchantUpgrades = FACTION_RIM_UPGRADES.filter((u) => u.merchantId === currentMerchant.id);
                if (merchantUpgrades.length === 0) return null;
                const fSnap = (gameState.factions || []).find((f) => f.def.id === currentMerchant.factionId);
                const priceMult = fSnap ? fSnap.tier.priceModifier : 1;
                const canTrade = fSnap ? fSnap.tier.canTrade : true;
                const discountMult = Math.max(0.5, 1 - (gameState.skillTree?.bonuses?.shopBuyDiscount || 0));
                const tierMap: Record<string, number> = {
                  oxygen_tank: gameState.abyssUpgrades.oxygenTankTier || 0,
                  rope_mastery: gameState.abyssUpgrades.ropeTier || 0,
                  grapple_winch: gameState.abyssUpgrades.grappleTier || 0,
                  abyssal_boots: gameState.abyssUpgrades.gripTier || 0,
                };
                return (
                  <div className="px-5 py-3 bg-sky-950/35 border-b border-sky-700/50">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[11px] font-bold text-sky-300 flex items-center gap-1.5">
                        <span>🏛 Upgrades Permanentes da Facção ({fSnap?.def.shortName || currentMerchant.factionId})</span>
                      </span>
                      <span className="text-[10px] font-mono text-amber-300/80">
                        🪵 Contratos no Mural da Vila
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {merchantUpgrades.map((u) => {
                        const cur = tierMap[u.id] || 0;
                        const isMax = cur >= u.maxTier;
                        const baseCost = u.tierCostsCopper[cur] || u.tierCostsCopper[u.tierCostsCopper.length - 1];
                        const finalCost = Math.max(10, Math.round(baseCost * priceMult * discountMult));
                        return (
                          <div
                            key={u.id}
                            className="p-2.5 rounded border border-sky-800/70 bg-black/50 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 font-bold text-neutral-100">
                                <span>{u.icon}</span>
                                <span className="truncate">{u.name}</span>
                                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-sky-950 border border-sky-700 text-sky-300">
                                  Nv {cur}/{u.maxTier}
                                </span>
                              </div>
                              <p className="text-[10px] text-neutral-400 mt-0.5 leading-snug">{u.effectPerTier}</p>
                            </div>
                            <button
                              disabled={isMax || !canTrade}
                              onClick={() => {
                                const res = engineRef.current?.buyFactionRimUpgrade(u.id);
                                if (res) showToast(res.message);
                              }}
                              className={`px-2.5 py-1.5 rounded text-[11px] font-bold shrink-0 cursor-pointer transition ${
                                isMax
                                  ? 'bg-emerald-950/70 border border-emerald-700 text-emerald-300 cursor-default'
                                  : !canTrade
                                  ? 'bg-neutral-900 border border-neutral-800 text-neutral-500 cursor-not-allowed'
                                  : 'bg-sky-700 hover:bg-sky-600 border border-sky-400 text-white'
                              }`}
                            >
                              {isMax ? '✓ Máx' : `Aprimorar (${formatCurrency(finalCost)})`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Notificação de Entrega de Caravana se houver contrato ativo */}
              {gameState.caravan && (
                <div className="px-5 py-2.5 bg-amber-950/40 border-b border-amber-600/60 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">📦</span>
                    <div>
                      <span className="font-bold text-amber-200 block">
                        Carga em Transporte: {gameState.caravan.contract.cargoName} ({gameState.caravan.contract.cargoWeightKg}kg)
                      </span>
                      <span className="text-[10px] text-neutral-300">
                        Destino: <strong className="text-sky-300">{gameState.caravan.contract.destinationName}</strong> • Integridade: <strong className="text-emerald-400">{gameState.caravan.cargoHealth}%</strong>
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      engineRef.current?.deliverCaravanContract();
                    }}
                    className="px-3.5 py-1.5 rounded bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-black font-bold text-xs shadow-md cursor-pointer flex items-center gap-1.5 shrink-0"
                  >
                    <span>★</span>
                    <span>Entregar Carga Aqui (+{gameState.caravan.contract.rewardCopper} Cobres)</span>
                  </button>
                </div>
              )}

              {/* Sub-Barra: Abas de Ação (Comprar / Vender), Filtros e Seletor de Quantidade */}
              <div className="px-5 py-2.5 border-b border-neutral-800 bg-neutral-950/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                {/* Abas Comprar / Vender */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setShopTab('buy')}
                    className={`px-3.5 py-1.5 rounded font-bold cursor-pointer transition-colors flex items-center gap-1.5 ${
                      shopTab === 'buy'
                        ? 'bg-amber-600/40 text-amber-300 border border-amber-500 shadow-xs'
                        : 'text-neutral-400 hover:text-white border border-transparent'
                    }`}
                  >
                    <span>🛍️ Comprar</span>
                    <span className="text-[10px] font-mono px-1 rounded bg-black/60 border border-neutral-700 text-neutral-300">
                      {currentMerchant?.inventory.length || 0}
                    </span>
                  </button>

                  <button
                    onClick={() => setShopTab('sell')}
                    className={`px-3.5 py-1.5 rounded font-bold cursor-pointer transition-colors flex items-center gap-1.5 ${
                      shopTab === 'sell'
                        ? 'bg-emerald-600/40 text-emerald-300 border border-emerald-500 shadow-xs'
                        : 'text-neutral-400 hover:text-white border border-transparent'
                    }`}
                  >
                    <span>💰 Vender Meus Itens</span>
                    <span className="text-[10px] font-mono px-1 rounded bg-black/60 border border-neutral-700 text-neutral-300">
                      {playerSellItems.length}
                    </span>
                  </button>
                </div>

                {/* Filtros de Categoria */}
                <div className="flex items-center gap-1">
                  {(
                    [
                      ['all', 'Todos'],
                      ['equipment', 'Equipamentos'],
                      ['consumable', 'Consumíveis'],
                      ['material', 'Materiais'],
                    ] as const
                  ).map(([catKey, catLabel]) => (
                    <button
                      key={catKey}
                      onClick={() => setShopCategoryFilter(catKey)}
                      className={`px-2 py-1 rounded text-[10px] font-semibold cursor-pointer ${
                        shopCategoryFilter === catKey
                          ? 'bg-neutral-800 text-amber-300 border border-neutral-600 font-bold'
                          : 'text-neutral-400 hover:text-neutral-200 border border-transparent'
                      }`}
                    >
                      {catLabel}
                    </button>
                  ))}
                </div>

                {/* Dica de Quantidade */}
                <div className="flex items-center gap-1.5 border-l border-neutral-800 pl-3 text-[10px] text-neutral-400">
                  <span>Clique em Comprar/Vender para definir a quantidade</span>
                </div>
              </div>

              {/* Lista / Grid de Negociação */}
              <div className="p-5 overflow-y-auto max-h-[55vh] flex-1">
                {shopTab === 'buy' ? (
                  /* ABA COMPRAR */
                  buyItems.length === 0 ? (
                    <div className="p-8 text-center text-neutral-500 italic text-xs bg-neutral-900/30 rounded border border-neutral-800">
                      Nenhum item disponível nesta categoria.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {buyItems.map((tradeItem) => {
                        const def = GameRegistry.items[tradeItem.itemId] || ITEMS[tradeItem.itemId];
                        if (!def) return null;
                        const rarity = getItemRarity(def);
                        const playerTotal = (gameState.wallet.gold * 10000) + (gameState.wallet.silver * 100) + gameState.wallet.copper;
                        const maxAffordable = tradeItem.buyPrice > 0 ? Math.floor(playerTotal / tradeItem.buyPrice) : tradeItem.stock;
                        const canAffordOne = playerTotal >= tradeItem.buyPrice;
                        const isOutOfStock = tradeItem.stock <= 0;
                        const isScare = tradeItem.stock <= 2 && tradeItem.stock > 0;
                        const formattedPrice = formatCurrency(tradeItem.buyPrice);

                        return (
                          <div
                            key={tradeItem.itemId}
                            className={`p-3 rounded border flex items-center justify-between gap-3 transition-all ${
                              isOutOfStock
                                ? 'bg-neutral-950/60 border-neutral-800/80 opacity-60'
                                : 'bg-black/50 border-neutral-800 hover:border-neutral-700'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className="relative w-11 h-11 rounded bg-black/70 border border-neutral-700 flex items-center justify-center shrink-0">
                                {getItemIcon(def.id)}
                                <span className="absolute bottom-0.5 right-1 text-[9px] font-mono text-neutral-400 bg-black/80 px-0.5 rounded">
                                  {tradeItem.stock}
                                </span>
                              </div>

                              <div>
                                <div className="flex items-center gap-1.5">
                                  <span className={`text-xs font-bold ${rarity.textColor}`}>
                                    {def.name}
                                  </span>
                                  <span className={`text-[9px] px-1 rounded border ${rarity.bgColor} ${rarity.borderColor} ${rarity.textColor}`}>
                                    {rarity.label}
                                  </span>
                                </div>

                                <div className="flex items-center gap-2 mt-0.5 text-[10px] font-mono">
                                  <span className="text-neutral-400">
                                    Estoque: {tradeItem.stock}/{tradeItem.maxStock}
                                  </span>
                                  {isScare && (
                                    <span className="text-amber-400 font-bold animate-pulse">
                                      ⚠ Escasso (+25%)
                                    </span>
                                  )}
                                  <span className="text-neutral-500">•</span>
                                  <span className="text-neutral-400">{def.weight} kg</span>
                                </div>
                              </div>
                            </div>

                            {/* Botão de Compra e Preço */}
                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <div className="font-mono text-xs font-bold text-yellow-300">
                                {formattedPrice} <span className="text-[10px] text-neutral-400">/un</span>
                              </div>

                              <button
                                disabled={isOutOfStock || !canAffordOne}
                                onClick={() => {
                                  if (currentMerchant) {
                                    setQtyPrompt({
                                      mode: 'buy',
                                      merchantId: currentMerchant.id,
                                      itemId: tradeItem.itemId,
                                      itemName: def.name,
                                      maxQty: tradeItem.stock,
                                      unitPriceCopper: tradeItem.buyPrice,
                                      unitWeight: def.weight || 0,
                                      maxAffordableQty: Math.min(tradeItem.stock, maxAffordable),
                                      cannotPayReason: 'Moedas insuficientes para esta quantidade.',
                                    });
                                  }
                                }}
                                className={`px-3 py-1.5 rounded text-xs font-bold cursor-pointer transition-all flex items-center gap-1 ${
                                  isOutOfStock
                                    ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                                    : !canAffordOne
                                    ? 'bg-rose-950/60 border border-rose-800 text-rose-300 cursor-not-allowed'
                                    : 'rpg-button text-amber-300 hover:text-white border-amber-600/80 shadow'
                                }`}
                              >
                                {isOutOfStock ? 'Esgotado' : !canAffordOne ? 'Sem Moedas' : 'Comprar...'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )
                ) : (
                  /* ABA VENDER */
                  playerSellItems.length === 0 ? (
                    <div className="p-8 text-center text-neutral-400 text-xs bg-neutral-900/30 rounded border border-neutral-800 space-y-1">
                      <p className="font-semibold text-neutral-300">Você não possui itens negociáveis na mochila.</p>
                      <p className="text-[11px] text-neutral-500">
                        Colete madeira, minérios, trigo, peixes ou fabrique ferramentas para vender aos comerciantes.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {playerSellItems.map(({ item, slotIdx }) => {
                        const def = GameRegistry.items[item.itemId] || ITEMS[item.itemId];
                        if (!def) return null;
                        const rarity = getItemRarity(def);

                        // Calcular preço real de compra do NPC (inclui bônus +35% de exportação na superfície para itens do Poço)
                        const merchantFaction = (gameState.factions || []).find((f) => f.def.id === currentMerchant?.factionId);
                        const effectiveSellMod = (merchantFaction?.tier.priceModifier ?? 1.0) * (1 + Math.max(0, gameState.skillTree?.bonuses?.shopSellBonus ?? 0));
                        const isSurfaceMerchant = (currentMerchant?.dungeonFloor ?? 0) === 0;
                        const isDungeonExport = isSurfaceMerchant && isDungeonCommodity(item.itemId);
                        const unitSellPrice = calculateItemPrice(
                          item.itemId,
                          effectiveSellMod,
                          1.0,
                          0,
                          true,
                          def.basePrice,
                          isSurfaceMerchant
                        );

                        const merchantFunds = currentMerchant?.funds || 0;
                        const merchantCanPayOne = merchantFunds >= unitSellPrice;
                        const maxPayable = unitSellPrice > 0 ? Math.floor(merchantFunds / unitSellPrice) : item.quantity;

                        return (
                          <div
                            key={`${item.itemId}_${slotIdx}`}
                            className="p-3 rounded border border-neutral-800 bg-black/50 flex items-center justify-between gap-3 hover:border-neutral-700 transition-all"
                          >
                            <div className="flex items-center gap-3">
                              <div className="relative w-11 h-11 rounded bg-black/70 border border-neutral-700 flex items-center justify-center shrink-0">
                                {getItemIcon(def.id)}
                                <span className="absolute bottom-0.5 right-1 text-[9px] font-mono text-amber-300 bg-black/80 px-0.5 rounded font-bold">
                                  {item.quantity}
                                </span>
                              </div>

                              <div>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className={`text-xs font-bold ${rarity.textColor}`}>
                                    {def.name}
                                  </span>
                                  <span className={`text-[9px] px-1 rounded border ${rarity.bgColor} ${rarity.borderColor} ${rarity.textColor}`}>
                                    {rarity.label}
                                  </span>
                                  {isDungeonExport && (
                                    <span className="text-[9px] px-1 rounded border bg-purple-950/80 border-purple-500/80 text-purple-200 font-mono font-bold">
                                      💎 +35% Superfície
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-2 mt-0.5 text-[10px] font-mono text-neutral-400">
                                  <span>Na mochila: {item.quantity} un</span>
                                  <span>•</span>
                                  <span>{def.weight} kg/un</span>
                                </div>
                              </div>
                            </div>

                            {/* Botão de Venda e Preço Oferecido */}
                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <div className="font-mono text-xs font-bold text-emerald-400">
                                +{formatCurrency(unitSellPrice)} <span className="text-[10px] text-neutral-400">/un</span>
                              </div>

                              <button
                                disabled={!merchantCanPayOne}
                                onClick={() => {
                                  if (currentMerchant) {
                                    setQtyPrompt({
                                      mode: 'sell',
                                      merchantId: currentMerchant.id,
                                      slotIndex: slotIdx,
                                      itemId: item.itemId,
                                      itemName: def.name,
                                      maxQty: item.quantity,
                                      unitPriceCopper: unitSellPrice,
                                      unitWeight: def.weight || 0,
                                      maxAffordableQty: Math.min(item.quantity, maxPayable),
                                      cannotPayReason: 'Lojista sem fundos suficientes para essa quantidade.',
                                    });
                                  }
                                }}
                                className={`px-3 py-1.5 rounded text-xs font-bold cursor-pointer transition-all flex items-center gap-1 ${
                                  !merchantCanPayOne
                                    ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                                    : 'rpg-button text-emerald-300 hover:text-white border-emerald-600/80 shadow'
                                }`}
                              >
                                {!merchantCanPayOne ? 'Lojista sem Fundos' : 'Vender...'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )
                )}
              </div>

              {/* Footer Modal de Comércio */}
              <div className="px-5 py-2.5 bg-neutral-950 border-t border-neutral-800 flex items-center justify-between text-xs text-neutral-400">
                <span className="text-[11px] flex items-center gap-1">
                  <span>💡</span>
                  <span>
                    Dica: Pressione <kbd className="px-1 py-0.5 bg-neutral-800 border rounded text-amber-300 font-mono text-[10px]">L</kbd> ou aproxime-se de um comerciante e pressione <kbd className="px-1 py-0.5 bg-neutral-800 border rounded text-amber-300 font-mono text-[10px]">E</kbd> para negociar.
                  </span>
                </span>
                <button
                  onClick={() => {
                    setActiveModal('none');
                    engineRef.current?.closeShop();
                  }}
                  className="px-4 py-1.5 rounded rpg-button text-neutral-200 cursor-pointer font-bold"
                >
                  Fechar Negociação [Esc]
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL: LOJA FÍSICA DE UPGRADES DO POÇO (PATCH 5.1 ETAPA D.2) */}
      {activeModal === 'upgrade_shop' && (() => {
        const tierMap: Record<string, number> = {
          oxygen_tank: gameState.abyssUpgrades.oxygenTankTier || 0,
          rope_mastery: gameState.abyssUpgrades.ropeTier || 0,
          grapple_winch: gameState.abyssUpgrades.grappleTier || 0,
          abyssal_boots: gameState.abyssUpgrades.gripTier || 0,
        };
        const discountMult = Math.max(0.5, 1 - (gameState.skillTree?.bonuses?.shopBuyDiscount || 0));
        const supplies = [
          { id: 'dungeon_rope_kit', name: 'Kit de Corda Abissal', desc: 'Estica cordas verticais de subida/descida no Poço.', cost: 45, icon: '🪢' },
          { id: 'dungeon_bridge_kit', name: 'Kit de Ponte One-Way', desc: 'Constrói plataforma atravessável por baixo e Baixo.', cost: 75, icon: '🌉' },
          { id: 'dungeon_stairs_kit', name: 'Kit de Escada Abissal', desc: 'Escada firme para transpor degraus e fendas.', cost: 90, icon: '🪜' },
          { id: 'grappling_hook', name: 'Grappling Hook', desc: 'Dispara gancho com tração diagonal até bordas.', cost: 220, icon: '🪝' },
          { id: 'wall_torch_item', name: 'Tocha de Exploração', desc: 'Ilumina salas escuras do Poço ao redor do herói.', cost: 25, icon: '🔥' },
        ];
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
            <div className="relative w-full max-w-4xl max-h-[88vh] rounded-lg rpg-panel border-sky-500/80 shadow-2xl flex flex-col overflow-hidden text-neutral-100">
              <div className="px-5 py-3.5 bg-neutral-900 border-b border-sky-700/60 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded bg-sky-950 border border-sky-500/70 text-sky-300">
                    <Wind className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-sky-200">🫧 Loja Física de Upgrades do Poço (Andar 0)</h2>
                    <p className="text-[11px] text-neutral-400">
                      Tanques de O2, cordas reforçadas, guinchos e suprimentos abissais — Saldo: <strong className="text-amber-300 font-mono">{formatCurrency(gameState.wallet)}</strong>
                    </p>
                  </div>
                </div>
                <button onClick={() => setActiveModal('none')} className="text-neutral-400 hover:text-white cursor-pointer p-1">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300">Melhorias Permanentes de Equipamento</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {FACTION_RIM_UPGRADES.map((u) => {
                      const cur = tierMap[u.id] || 0;
                      const isMax = cur >= u.maxTier;
                      const fSnap = (gameState.factions || []).find((f) => f.def.id === u.factionId);
                      const priceMult = fSnap ? fSnap.tier.priceModifier : 1;
                      const canTrade = fSnap ? fSnap.tier.canTrade : true;
                      const baseCost = u.tierCostsCopper[cur] || u.tierCostsCopper[u.tierCostsCopper.length - 1];
                      const finalCost = Math.max(10, Math.round(baseCost * priceMult * discountMult));
                      return (
                        <div key={u.id} className="p-3 rounded border border-sky-800/70 bg-neutral-900/90 flex items-center justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 font-bold text-sm text-neutral-100">
                              <span>{u.icon}</span>
                              <span className="truncate">{u.name}</span>
                              <span className="text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-sky-950 border border-sky-700 text-sky-300">
                                Nv {cur}/{u.maxTier}
                              </span>
                            </div>
                            <p className="text-[11px] text-neutral-400 leading-snug">{u.effectPerTier}</p>
                            <div className="w-full h-1.5 bg-black/70 overflow-hidden rounded-xs">
                              <div className="h-full bg-sky-400" style={{ width: `${Math.round((cur / Math.max(1, u.maxTier)) * 100)}%` }} />
                            </div>
                          </div>
                          <button
                            disabled={isMax || !canTrade}
                            onClick={() => {
                              const res = engineRef.current?.buyFactionRimUpgrade(u.id);
                              if (res) showToast(res.message);
                            }}
                            className={`px-3 py-2 rounded text-xs font-bold shrink-0 cursor-pointer transition ${
                              isMax
                                ? 'bg-emerald-950/70 border border-emerald-700 text-emerald-300 cursor-default'
                                : !canTrade
                                ? 'bg-neutral-900 border border-neutral-800 text-neutral-500 cursor-not-allowed'
                                : 'bg-sky-600 hover:bg-sky-500 border border-sky-400 text-white'
                            }`}
                          >
                            {isMax ? '✓ Nível Máx' : `Comprar (${formatCurrency(finalCost)})`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">Suprimentos de Travessia & Sobrevivência</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {supplies.map((s) => (
                      <div key={s.id} className="p-3 rounded border border-neutral-800 bg-neutral-900/80 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 font-bold text-xs text-neutral-100">
                            <span>{s.icon}</span>
                            <span>{s.name}</span>
                          </div>
                          <p className="text-[11px] text-neutral-400 mt-0.5">{s.desc}</p>
                        </div>
                        <button
                          onClick={() => {
                            const res = engineRef.current?.buyAbyssSupply(s.id);
                            if (res) showToast(res.message);
                          }}
                          className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 border border-amber-400 text-black font-bold text-xs shrink-0 cursor-pointer font-mono tabular-nums"
                        >
                          {formatCurrency(s.cost)}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="px-5 py-2.5 bg-neutral-950 border-t border-neutral-800 flex items-center justify-between text-xs text-neutral-400">
                <span>Interação física na Oficina da Vila da Borda [E]</span>
                <button onClick={() => setActiveModal('none')} className="px-4 py-1.5 rounded rpg-button text-neutral-200 cursor-pointer font-bold">
                  Fechar [Esc]
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL: GUILDA DE MERCENÁRIOS DA VILA (PATCH 5.1 ETAPA D.5) */}
      {activeModal === 'mercenary' && (() => {
        const mercs = gameState.mercenaries || [];
        const hiredCount = mercs.filter((m) => m.hired).length;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
            <div className="relative w-full max-w-3xl max-h-[85vh] rounded-lg rpg-panel border-emerald-600/80 shadow-2xl flex flex-col overflow-hidden text-neutral-100">
              <div className="px-5 py-3.5 bg-neutral-900 border-b border-emerald-700/60 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded bg-emerald-950 border border-emerald-500/70 text-emerald-300">
                    <Sword className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-emerald-200">⚔ Mercenários da Vila & Porto Seguro</h2>
                    <p className="text-[11px] text-neutral-400">
                      Contrate até 2 companheiros para descer ao Poço (exploração lateral 2.5D) e lutar ao seu lado · Ativos: <strong className="text-emerald-300 font-mono">{hiredCount}/2</strong> · Saldo: <strong className="text-amber-300 font-mono">{formatCurrency(gameState.wallet)}</strong>
                    </p>
                  </div>
                </div>
                <button onClick={() => setActiveModal('none')} className="text-neutral-400 hover:text-white cursor-pointer p-1">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {mercs.map((m) => {
                  const isFocused = focusedMercId === m.id;
                  const roleLabel = m.role === 'vanguard' ? 'Vanguarda' : m.role === 'ranger' ? 'Atiradora' : 'Piromante';
                  return (
                    <div
                      key={m.id}
                      className={`p-3.5 rounded border flex flex-col justify-between gap-3 ${
                        m.hired
                          ? 'bg-emerald-950/35 border-emerald-500/80'
                          : isFocused
                          ? 'bg-amber-950/25 border-amber-500/80'
                          : 'bg-neutral-900/90 border-neutral-800'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm text-neutral-100">{m.name}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/60 border border-neutral-700 text-sky-300">
                            {roleLabel}{m.emitsCaveLight ? ' 🔦' : ''}
                          </span>
                        </div>
                        <div className="text-[11px] text-amber-300/90 font-semibold">{m.title}</div>
                        <p className="text-[11px] text-neutral-400 leading-snug">{m.description}</p>
                        <div className="grid grid-cols-3 gap-1.5 pt-1 text-[10px] font-mono tabular-nums text-neutral-300">
                          <div className="px-2 py-1 rounded bg-black/50 border border-neutral-800">HP: {m.hp}/{m.maxHp}</div>
                          <div className="px-2 py-1 rounded bg-black/50 border border-neutral-800">ATK: {m.attack}</div>
                          <div className="px-2 py-1 rounded bg-black/50 border border-neutral-800">DEF: {m.defense}</div>
                        </div>
                      </div>

                      {m.hired ? (
                        <button
                          onClick={() => {
                            const res = engineRef.current?.dismissMercenary(m.id);
                            if (res) showToast(res.message);
                          }}
                          className="w-full py-2 rounded bg-rose-950/80 hover:bg-rose-900 border border-rose-600/80 text-rose-200 font-bold text-xs cursor-pointer"
                        >
                          Dispensar da Escolta
                        </button>
                      ) : (
                        <button
                          disabled={hiredCount >= 2}
                          onClick={() => {
                            const res = engineRef.current?.hireMercenary(m.id);
                            if (res) showToast(res.message);
                          }}
                          className={`w-full py-2 rounded font-bold text-xs cursor-pointer ${
                            hiredCount >= 2
                              ? 'bg-neutral-800 border border-neutral-700 text-neutral-500 cursor-not-allowed'
                              : 'bg-emerald-600 hover:bg-emerald-500 border border-emerald-400 text-white'
                          }`}
                        >
                          {hiredCount >= 2 ? 'Grupo Cheio (2/2)' : `Contratar (${formatCurrency(m.hireCostCopper)})`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="px-5 py-2.5 bg-neutral-950 border-t border-neutral-800 flex items-center justify-between text-xs text-neutral-400">
                <span>Mercenários descem automaticamente com você nas cavernas 2.5D do Poço.</span>
                <button onClick={() => setActiveModal('none')} className="px-4 py-1.5 rounded rpg-button text-neutral-200 cursor-pointer font-bold">
                  Fechar [Esc]
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL: DIPLOMACIA & FACÇÕES (PATCH 1.2 ETAPA C) */}
      {activeModal === 'factions' && (() => {
        const factionsList: FactionSnapshot[] = (gameState.factions && gameState.factions.length > 0)
          ? gameState.factions
          : Object.values(FACTIONS).map((def) => ({
              def,
              reputation: def.id === 'faction_porto_seguro' ? 10 : 0,
              tier: getReputationTier(def.id === 'faction_porto_seguro' ? 10 : 0),
              relations: { ...def.initialRelations },
            }));

        const filteredFactions = factionsList.filter((f) => {
          if (factionCategoryFilter === 'major' && f.def.category !== 'major') return false;
          if (factionCategoryFilter === 'minor' && f.def.category !== 'minor') return false;
          if (factionSearchQuery.trim()) {
            const q = factionSearchQuery.toLowerCase();
            return (
              f.def.name.toLowerCase().includes(q) ||
              f.def.shortName.toLowerCase().includes(q) ||
              f.def.primaryBiome.toLowerCase().includes(q) ||
              f.def.leader.toLowerCase().includes(q) ||
              f.def.philosophy.toLowerCase().includes(q)
            );
          }
          return true;
        });

        const activeFactionId = selectedFactionId || 'faction_porto_seguro';
        const selectedFaction = factionsList.find((f) => f.def.id === activeFactionId) || factionsList[0];

        // Relações diplomáticas da facção selecionada
        const relationEntries = Object.entries(selectedFaction.relations || {});
        const allies = relationEntries.filter(([_, rel]) => rel === 'allied');
        const friendlies = relationEntries.filter(([_, rel]) => rel === 'friendly');
        const rivals = relationEntries.filter(([_, rel]) => rel === 'rival');
        const atWar = relationEntries.filter(([_, rel]) => rel === 'war');

        const totalPlayerCopper = (gameState.wallet?.gold || 0) * 10000 + (gameState.wallet?.silver || 0) * 100 + (gameState.wallet?.copper || 0);

        return (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4">
            <div className="relative w-full max-w-5xl rounded-lg rpg-panel border-sky-600/70 flex flex-col max-h-[92vh] shadow-2xl overflow-hidden">
              {/* Header do Códice Geopolítico */}
              <div className="flex items-center justify-between px-5 py-3 border-b border-neutral-700 bg-neutral-950">
                <div className="flex items-center gap-2.5">
                  <Flag className="w-5 h-5 text-sky-400" />
                  <div>
                    <h2 className="font-bold text-neutral-100 text-sm flex items-center gap-2">
                      <span>Códice Geopolítico & Relações de Facções</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-sky-950 border border-sky-700 text-sky-300">
                        15 Facções Canônicas
                      </span>
                    </h2>
                    <span className="text-[10px] text-neutral-400">
                      5 Grandes Potências • 10 Clãs Regionais • Grafo de Alianças e Boatos em Cascata
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveModal('none')}
                    className="text-neutral-400 hover:text-white cursor-pointer p-1"
                    title="Fechar Painel [Esc]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Navegação do Mural de Madeira (UI Diegética) */}
              <div className="px-5 py-1.5 border-b border-amber-800/60 bg-amber-950/35 flex items-center gap-2 text-xs">
                <span className="text-[11px] font-bold text-amber-300 mr-1">🪵 Mural de Madeira:</span>
                <button onClick={() => setActiveModal('quests')} className="px-2.5 py-1 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-300 font-semibold text-[11px] cursor-pointer">
                  📜 Missões
                </button>
                <button onClick={() => setActiveModal('caravan')} className="px-2.5 py-1 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-300 font-semibold text-[11px] cursor-pointer">
                  🐫 Caravanas & Contratos do Poço
                </button>
                <button className="px-2.5 py-1 rounded bg-sky-600/35 border border-sky-500 text-sky-200 font-bold text-[11px]">
                  🏛 Facções & Emissários
                </button>
              </div>

              {/* Corpo Principal (2 Colunas) */}
              <div className="flex-1 flex overflow-hidden">
                {/* Coluna Esquerda: Lista de Facções & Filtros */}
                <div className="w-80 border-r border-neutral-800 bg-neutral-900/90 flex flex-col shrink-0">
                  {/* Busca e Filtro de Categoria */}
                  <div className="p-3 border-b border-neutral-800 space-y-2 bg-neutral-950/70">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Buscar facção, líder ou bioma..."
                        value={factionSearchQuery}
                        onChange={(e) => setFactionSearchQuery(e.target.value)}
                        className="w-full pl-8 pr-2 py-1 rounded bg-black/60 border border-neutral-700 text-xs text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-sky-500"
                      />
                    </div>

                    <div className="flex items-center gap-1 text-[11px]">
                      {(
                        [
                          ['all', 'Todas (15)'],
                          ['major', 'Grandes (5)'],
                          ['minor', 'Médias (10)'],
                        ] as const
                      ).map(([fKey, fLabel]) => (
                        <button
                          key={fKey}
                          onClick={() => setFactionCategoryFilter(fKey)}
                          className={`flex-1 py-1 rounded border text-center font-bold cursor-pointer transition ${
                            factionCategoryFilter === fKey
                              ? 'bg-sky-900/60 border-sky-500 text-sky-200 shadow'
                              : 'bg-black/40 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                          }`}
                        >
                          {fLabel}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Lista com Scroll */}
                  <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
                    {filteredFactions.map((fac) => {
                      const isSelected = fac.def.id === selectedFaction.def.id;
                      const rep = fac.reputation;
                      const repPercent = Math.round(((rep + 100) / 200) * 100);

                      return (
                        <div
                          key={fac.def.id}
                          onClick={() => setSelectedFactionId(fac.def.id)}
                          className={`p-2.5 rounded border cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-neutral-800/90 border-sky-500 shadow-md ring-1 ring-sky-500/50'
                              : 'bg-neutral-900/60 border-neutral-800 hover:border-neutral-700 hover:bg-neutral-800/40'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1.5 mb-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-base">{fac.def.bannerIcon}</span>
                              <div>
                                <span className="font-bold text-xs text-neutral-200 block leading-tight">
                                  {fac.def.shortName}
                                </span>
                                <span className="text-[10px] text-neutral-400">{fac.def.primaryBiome}</span>
                              </div>
                            </div>
                            <span
                              className={`text-[9px] px-1.5 py-0.2 rounded border font-mono uppercase font-bold shrink-0 ${
                                fac.def.category === 'major'
                                  ? 'bg-amber-950/80 border-amber-600 text-amber-300'
                                  : 'bg-slate-800 border-slate-700 text-slate-300'
                              }`}
                            >
                              {fac.def.category === 'major' ? 'Grande' : 'Média'}
                            </span>
                          </div>

                          {/* Mini Barra de Reputação do Jogador */}
                          <div className="mt-1.5 pt-1 border-t border-neutral-800/80">
                            <div className="flex items-center justify-between text-[10px] font-mono">
                              <span
                                className={`font-semibold ${
                                  rep >= 25
                                    ? 'text-emerald-400'
                                    : rep <= -25
                                    ? 'text-rose-400'
                                    : 'text-neutral-400'
                                }`}
                              >
                                {fac.tier.name}
                              </span>
                              <span
                                className={`font-bold ${
                                  rep > 0 ? 'text-emerald-400' : rep < 0 ? 'text-rose-400' : 'text-neutral-400'
                                }`}
                              >
                                {rep > 0 ? `+${rep}` : rep} / 100
                              </span>
                            </div>

                            <div className="w-full h-1 bg-black rounded-full overflow-hidden mt-0.5 border border-neutral-800">
                              <div
                                className={`h-full transition-all duration-300 ${
                                  rep >= 25
                                    ? 'bg-emerald-500'
                                    : rep <= -25
                                    ? 'bg-rose-500'
                                    : 'bg-neutral-500'
                                }`}
                                style={{ width: `${Math.max(4, Math.min(100, repPercent))}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {filteredFactions.length === 0 && (
                      <div className="text-center py-8 text-neutral-500 text-xs">
                        Nenhuma facção encontrada com o termo "{factionSearchQuery}".
                      </div>
                    )}
                  </div>
                </div>

                {/* Coluna Direita: Dossiê Completo da Facção Selecionada */}
                <div className="flex-1 overflow-y-auto p-5 bg-neutral-950 space-y-5">
                  {/* Topo do Dossiê */}
                  <div className="p-4 rounded-lg bg-neutral-900 border border-neutral-800 space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-14 h-14 rounded-lg flex items-center justify-center text-3xl shadow-lg border shrink-0"
                          style={{
                            backgroundColor: `${selectedFaction.def.color}22`,
                            borderColor: selectedFaction.def.color,
                          }}
                        >
                          <span>{selectedFaction.def.bannerIcon}</span>
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold text-base text-neutral-100">{selectedFaction.def.name}</h3>
                            <span
                              className={`text-[10px] font-mono px-2 py-0.5 rounded border uppercase font-bold ${
                                selectedFaction.def.category === 'major'
                                  ? 'bg-amber-950/80 border-amber-600 text-amber-300'
                                  : 'bg-slate-800 border-slate-700 text-slate-300'
                              }`}
                            >
                              {selectedFaction.def.category === 'major' ? 'Grande Potência' : 'Guilda / Clã Médio'}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-xs text-neutral-400 mt-0.5">
                            <span>
                              🏛 Preferência Z: <strong className="text-neutral-200">{selectedFaction.def.zLevelPreference}</strong>
                            </span>
                            <span>•</span>
                            <span>
                              🌲 Bioma: <strong className="text-neutral-200">{selectedFaction.def.primaryBiome}</strong>
                            </span>
                            <span>•</span>
                            <span>
                              👥 Raça: <strong className="text-neutral-200">{selectedFaction.def.race}</strong>
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] text-neutral-500 block uppercase font-mono">Governante</span>
                        <span className="text-xs text-amber-300 block font-serif font-bold">{selectedFaction.def.leader}</span>
                      </div>
                    </div>

                    <p className="text-xs text-neutral-300 italic leading-relaxed border-t border-neutral-800 pt-2">
                      "{selectedFaction.def.description}"
                    </p>
                  </div>

                  {/* Painel de Reputação & Privilégios Comerciais */}
                  <div className="p-4 rounded-lg bg-neutral-900 border border-neutral-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Crown className="w-4 h-4 text-amber-400" />
                        <h4 className="font-bold text-xs text-neutral-200 uppercase tracking-wider">
                          Seu Status Diplomático & Reputação
                        </h4>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs px-2.5 py-0.5 rounded-full border font-bold uppercase tracking-wider ${
                            selectedFaction.tier.attitude === 'hostile'
                              ? 'bg-rose-950 border-rose-600 text-rose-300'
                              : selectedFaction.reputation >= 25
                              ? 'bg-emerald-950 border-emerald-600 text-emerald-300'
                              : selectedFaction.reputation <= -25
                              ? 'bg-amber-950 border-amber-600 text-amber-300'
                              : 'bg-slate-900 border-slate-700 text-slate-300'
                          }`}
                        >
                          {selectedFaction.tier.name} ({selectedFaction.reputation > 0 ? `+${selectedFaction.reputation}` : selectedFaction.reputation})
                        </span>
                      </div>
                    </div>

                    {/* Régua de Reputação (-100 a +100) */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] font-mono text-neutral-400 px-1">
                        <span className="text-rose-400 font-bold">-100 Hostil</span>
                        <span className="text-amber-400">-25 Desconfiado</span>
                        <span className="text-neutral-400">0 Neutro</span>
                        <span className="text-emerald-400">+25 Amigável</span>
                        <span className="text-sky-300 font-bold">+100 Exaltado</span>
                      </div>
                      <div className="relative w-full h-3 bg-neutral-950 rounded-full border border-neutral-700 overflow-hidden">
                        {/* Linhas de marcação */}
                        <div className="absolute inset-y-0 left-1/4 w-px bg-neutral-800" />
                        <div className="absolute inset-y-0 left-1/2 w-px bg-neutral-600" />
                        <div className="absolute inset-y-0 left-3/4 w-px bg-neutral-800" />

                        {/* Indicador de Reputação */}
                        <div
                          className={`h-full transition-all duration-300 ${
                            selectedFaction.reputation >= 25
                              ? 'bg-gradient-to-r from-emerald-600 to-emerald-400'
                              : selectedFaction.reputation <= -25
                              ? 'bg-gradient-to-r from-rose-600 to-rose-400'
                              : 'bg-gradient-to-r from-neutral-600 to-neutral-400'
                          }`}
                          style={{
                            width: `${Math.max(2, Math.min(100, Math.round(((selectedFaction.reputation + 100) / 200) * 100)))}%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Vantagens / Penalidades Ativas */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div className="p-2 rounded bg-black/40 border border-neutral-800">
                        <span className="text-[10px] text-neutral-400 block font-semibold">Impacto nos Preços:</span>
                        <span className="font-mono font-bold text-neutral-200">
                          {selectedFaction.tier.priceModifier === 1.0 ? (
                            'Preços padrão de mercado (1.0x)'
                          ) : selectedFaction.tier.priceModifier < 1.0 ? (
                            <span className="text-emerald-400">
                              {Math.round((1 - selectedFaction.tier.priceModifier) * 100)}% de Desconto em Compras
                            </span>
                          ) : (
                            <span className="text-rose-400">
                              +{Math.round((selectedFaction.tier.priceModifier - 1) * 100)}% de Sobretaxa por Desconfiança
                            </span>
                          )}
                        </span>
                      </div>

                      <div className="p-2 rounded bg-black/40 border border-neutral-800">
                        <span className="text-[10px] text-neutral-400 block font-semibold">Acesso Comercial:</span>
                        <span className="font-mono font-bold">
                          {selectedFaction.tier.canTrade ? (
                            <span className="text-emerald-400">Liberado (NPCs aceitam negociar)</span>
                          ) : (
                            <span className="text-rose-400">Bloqueado (Hostil - Comércio recusado!)</span>
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Ação de Doação Cívica */}
                    <div className="flex items-center justify-between p-2.5 rounded bg-amber-950/20 border border-amber-900/60 text-xs">
                      <div className="space-y-0.5">
                        <span className="font-bold text-amber-200 flex items-center gap-1">
                          <Coins className="w-3.5 h-3.5 text-amber-400" />
                          <span>Doação Cívica aos Cofres Faccionais</span>
                        </span>
                        <p className="text-[11px] text-neutral-400">
                          Doe <strong>25 Cobres 🟤</strong> para demonstrar boa vontade e receber <strong>+5 de Reputação</strong> com esta facção.
                        </p>
                      </div>

                      <button
                        onClick={() => {
                          if (engineRef.current) {
                            const res = engineRef.current.makeCivicDonation(selectedFaction.def.id, 25);
                            showToast(res.message);
                          }
                        }}
                        disabled={totalPlayerCopper < 25}
                        className={`px-3 py-1.5 rounded font-bold text-xs shadow transition cursor-pointer flex items-center gap-1 ${
                          totalPlayerCopper >= 25
                            ? 'bg-amber-600 hover:bg-amber-500 text-black'
                            : 'bg-neutral-800 text-neutral-500 cursor-not-allowed border border-neutral-700'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Doar 25🟤 (+5 Rep)</span>
                      </button>
                    </div>
                  </div>

                  {/* Pilares Culturais: Filosofia & Religião */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg bg-neutral-900 border border-neutral-800 space-y-1">
                      <span className="text-[10px] uppercase font-mono text-neutral-400 font-bold block">
                        📜 Filosofia & Doutrina
                      </span>
                      <p className="text-xs text-neutral-300 leading-relaxed font-serif">
                        "{selectedFaction.def.philosophy}"
                      </p>
                    </div>

                    <div className="p-3 rounded-lg bg-neutral-900 border border-neutral-800 space-y-1">
                      <span className="text-[10px] uppercase font-mono text-neutral-400 font-bold block">
                        🕯 Crença & Religião
                      </span>
                      <p className="text-xs text-neutral-300 leading-relaxed font-serif">
                        "{selectedFaction.def.religion}"
                      </p>
                    </div>
                  </div>

                  {/* Assentamentos e Cidades desta Facção (Patch 1.2 Etapa D) */}
                  {(() => {
                    const factionSettlements = (gameState.settlements || []).filter(
                      (s) => s.factionId === selectedFaction.def.id
                    );
                    return (
                      <div className="p-4 rounded-lg bg-neutral-900 border border-neutral-800 space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="font-bold text-xs text-neutral-200 uppercase tracking-wider flex items-center gap-1.5">
                            <Home className="w-4 h-4 text-amber-400" />
                            <span>Assentamentos & Territórios Sob Controle ({factionSettlements.length})</span>
                          </h4>
                          <span className="text-[10px] text-neutral-400">
                            Crescimento dinâmico por comércio e prosperidade diária
                          </span>
                        </div>

                        {factionSettlements.length > 0 ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                            {factionSettlements.map((st) => {
                              const tInfo = SETTLEMENT_TYPE_INFO[st.type] || SETTLEMENT_TYPE_INFO.village;
                              const stageNames = ['Rudimentar', 'Estabelecido', 'Próspero', 'Florescente'];
                              return (
                                <div key={st.id} className="p-2.5 rounded bg-black/40 border border-neutral-800 space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-neutral-200">{st.name}</span>
                                    <span
                                      className="text-[9px] font-mono px-1.5 py-0.2 rounded border font-semibold"
                                      style={{ backgroundColor: `${tInfo.color}22`, borderColor: tInfo.color, color: tInfo.color }}
                                    >
                                      {tInfo.badge}
                                    </span>
                                  </div>

                                  <div className="flex items-center justify-between text-[10px] text-neutral-400">
                                    <span>Chunk ({st.chunkX}, {st.chunkY}) • {st.zLevel === -1 ? 'Subsolo' : st.zLevel === 1 ? 'Montanhas' : 'Superfície'}</span>
                                    <span>👥 {st.population} hab.</span>
                                  </div>

                                  <div className="space-y-0.5 pt-1 border-t border-neutral-800">
                                    <div className="flex justify-between text-[10px] font-mono">
                                      <span className="text-neutral-400">Estágio: <strong className="text-amber-300">{stageNames[st.growthStage]}</strong></span>
                                      <span className="text-emerald-400 font-bold">{st.prosperity}% Prosperidade</span>
                                    </div>
                                    <div className="w-full h-1.5 bg-neutral-950 rounded-full overflow-hidden border border-neutral-800">
                                      <div
                                        className="h-full bg-gradient-to-r from-amber-600 to-emerald-400"
                                        style={{ width: `${Math.max(4, Math.min(100, st.prosperity))}%` }}
                                      />
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-xs text-neutral-500 italic">
                            Nenhum assentamento formal registrado nos mapas conhecidos desta região.
                          </p>
                        )}
                      </div>
                    );
                  })()}

                  {/* Grafo de Relações Diplomáticas */}
                  <div className="p-4 rounded-lg bg-neutral-900 border border-neutral-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-xs text-neutral-200 uppercase tracking-wider flex items-center gap-1.5">
                        <Flag className="w-4 h-4 text-sky-400" />
                        <span>Grafo Diplomático & Alianças Históricas</span>
                      </h4>
                      <span className="text-[10px] text-neutral-400">
                        Ações geram +35% de simpatia em aliados e -40% em rivais
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      {/* Aliados */}
                      <div className="p-2.5 rounded bg-black/40 border border-emerald-950/80 space-y-1.5">
                        <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block">
                          🤝 Aliados Formais (+35% de Boatos)
                        </span>
                        {allies.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {allies.map(([targetId]) => {
                              const target = factionsList.find((f) => f.def.id === targetId);
                              return (
                                <span
                                  key={targetId}
                                  onClick={() => setSelectedFactionId(targetId)}
                                  className="px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-700 text-emerald-200 text-[10px] font-mono cursor-pointer hover:border-emerald-400 transition"
                                >
                                  {target ? target.def.shortName : targetId}
                                </span>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="text-[11px] text-neutral-500 italic">Nenhum aliado formal registrado.</span>
                        )}
                      </div>

                      {/* Amigáveis */}
                      <div className="p-2.5 rounded bg-black/40 border border-sky-950/80 space-y-1.5">
                        <span className="text-[10px] font-bold text-sky-400 uppercase tracking-wider block">
                          🕊 Amigáveis & Cordiais
                        </span>
                        {friendlies.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {friendlies.map(([targetId]) => {
                              const target = factionsList.find((f) => f.def.id === targetId);
                              return (
                                <span
                                  key={targetId}
                                  onClick={() => setSelectedFactionId(targetId)}
                                  className="px-2 py-0.5 rounded bg-sky-950/80 border border-sky-700 text-sky-200 text-[10px] font-mono cursor-pointer hover:border-sky-400 transition"
                                >
                                  {target ? target.def.shortName : targetId}
                                </span>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="text-[11px] text-neutral-500 italic">Relações comerciais neutras.</span>
                        )}
                      </div>

                      {/* Rivais */}
                      <div className="p-2.5 rounded bg-black/40 border border-amber-950/80 space-y-1.5">
                        <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block">
                          ⚔ Rivais Históricos (-40% Penalidade)
                        </span>
                        {rivals.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {rivals.map(([targetId]) => {
                              const target = factionsList.find((f) => f.def.id === targetId);
                              return (
                                <span
                                  key={targetId}
                                  onClick={() => setSelectedFactionId(targetId)}
                                  className="px-2 py-0.5 rounded bg-amber-950/80 border border-amber-700 text-amber-200 text-[10px] font-mono cursor-pointer hover:border-amber-400 transition"
                                >
                                  {target ? target.def.shortName : targetId}
                                </span>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="text-[11px] text-neutral-500 italic">Sem rivalidades declaradas.</span>
                        )}
                      </div>

                      {/* Em Guerra */}
                      <div className="p-2.5 rounded bg-black/40 border border-rose-950/80 space-y-1.5">
                        <span className="text-[10px] font-bold text-rose-400 uppercase tracking-wider block">
                          🔥 Em Estado de Guerra Aberta
                        </span>
                        {atWar.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {atWar.map(([targetId]) => {
                              const target = factionsList.find((f) => f.def.id === targetId);
                              return (
                                <span
                                  key={targetId}
                                  onClick={() => setSelectedFactionId(targetId)}
                                  className="px-2 py-0.5 rounded bg-rose-950/80 border border-rose-700 text-rose-200 text-[10px] font-mono cursor-pointer hover:border-rose-400 transition"
                                >
                                  {target ? target.def.shortName : targetId}
                                </span>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="text-[11px] text-neutral-500 italic">Nenhuma guerra total ativa no momento.</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Disputa Geopolítica em O Poço & Extensões Pacificadas (Patch 3.0 Etapa E.1 / E.2 / E.4) */}
                  <div className="p-4 rounded-lg bg-neutral-900 border border-purple-900/70 space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h4 className="font-bold text-xs text-purple-200 uppercase tracking-wider flex items-center gap-1.5">
                        <span>🕳</span>
                        <span>O Poço: Disputas de Domínio & Extensões da Cidade</span>
                      </h4>
                      <span className="text-[10px] text-neutral-400">
                        Exploração Destrutiva (Ferro Rubro) vs Proteção (Druidas) · Tier 10 Pacificação
                      </span>
                    </div>

                    {gameState.pacifiedWellsInfo.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-mono uppercase text-emerald-400 font-bold block">
                          🌟 Dungeons Pacificadas (Extensão de Cidade + Recurso Raro Único)
                        </span>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {gameState.pacifiedWellsInfo.map((pw) => (
                            <div
                              key={pw.wellId}
                              className="p-2.5 rounded bg-emerald-950/25 border border-emerald-700/70 flex items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <div className="font-bold text-emerald-200">{pw.wellName}</div>
                                <div className="text-[10px] text-neutral-400">{pw.districtName}</div>
                                <div className="text-[10px] font-mono text-purple-300 mt-0.5">
                                  💎 Núcleo Etéreo: {pw.rareStock}/{pw.maxStock}
                                </div>
                              </div>
                              <button
                                onClick={() => {
                                  const res = engineRef.current?.collectPacifiedWellResource(pw.wellId);
                                  if (res) showToast(res.message);
                                }}
                                disabled={pw.rareStock <= 0}
                                className={`px-2.5 py-1.5 rounded text-[11px] font-bold cursor-pointer transition ${
                                  pw.rareStock > 0
                                    ? 'bg-purple-600 hover:bg-purple-500 text-white'
                                    : 'bg-neutral-800 text-neutral-500 border border-neutral-700 cursor-not-allowed'
                                }`}
                              >
                                Coletar ({pw.rareStock})
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {gameState.dungeonContests.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {gameState.dungeonContests.map((contest) => (
                          <div
                            key={contest.wellId}
                            className="p-3 rounded bg-black/50 border border-neutral-800 space-y-2 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-neutral-100">{contest.wellName}</span>
                              <span
                                className={`text-[9px] font-mono px-1.5 py-0.5 rounded border font-bold uppercase ${
                                  contest.status === 'pacified'
                                    ? 'bg-emerald-950/80 border-emerald-600 text-emerald-300'
                                    : contest.status === 'exploited'
                                    ? 'bg-rose-950/80 border-rose-600 text-rose-300'
                                    : contest.status === 'protected'
                                    ? 'bg-sky-950/80 border-sky-600 text-sky-300'
                                    : 'bg-amber-950/80 border-amber-600 text-amber-300'
                                }`}
                              >
                                {contest.status === 'pacified'
                                  ? 'Pacificado'
                                  : contest.status === 'exploited'
                                  ? 'Explorado'
                                  : contest.status === 'protected'
                                  ? 'Protegido'
                                  : 'Em Disputa'}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-[10px] font-mono">
                              <div>
                                <div className="flex justify-between text-emerald-300 mb-0.5">
                                  <span>Estabilidade</span>
                                  <span>{contest.stabilityPct}%</span>
                                </div>
                                <div className="w-full h-1.5 bg-neutral-900 rounded-full overflow-hidden border border-neutral-800">
                                  <div className="h-full bg-emerald-500" style={{ width: `${contest.stabilityPct}%` }} />
                                </div>
                              </div>
                              <div>
                                <div className="flex justify-between text-orange-300 mb-0.5">
                                  <span>Exploração</span>
                                  <span>{contest.exploitationPct}%</span>
                                </div>
                                <div className="w-full h-1.5 bg-neutral-900 rounded-full overflow-hidden border border-neutral-800">
                                  <div className="h-full bg-orange-500" style={{ width: `${contest.exploitationPct}%` }} />
                                </div>
                              </div>
                            </div>

                            {contest.status !== 'pacified' && (
                              <div className="flex items-center gap-1.5 pt-1">
                                <button
                                  onClick={() => {
                                    const res = engineRef.current?.helpWellFaction(contest.wellId);
                                    if (res) showToast(res.message);
                                  }}
                                  className="flex-1 px-2 py-1 rounded bg-orange-950/70 hover:bg-orange-900 border border-orange-600/70 text-orange-200 text-[10px] font-bold cursor-pointer"
                                >
                                  🤝 Ajudar Exploração (+180🟤)
                                </button>
                                <button
                                  onClick={() => {
                                    const res = engineRef.current?.defendWellFromFaction(contest.wellId);
                                    if (res) showToast(res.message);
                                  }}
                                  className="flex-1 px-2 py-1 rounded bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-600/70 text-emerald-200 text-[10px] font-bold cursor-pointer"
                                >
                                  🛡 Impedir (+160🟤)
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-neutral-500 italic">
                        Aproxime-se ou explore um Poço no Overworld para detectar disputas de facções.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Footer Modal de Diplomacia */}
              <div className="px-5 py-2.5 bg-neutral-950 border-t border-neutral-800 flex items-center justify-between text-xs text-neutral-400">
                <span className="text-[11px] flex items-center gap-1">
                  <span>💡</span>
                  <span>
                    Dica: Pressione <kbd className="px-1 py-0.5 bg-neutral-800 border rounded text-sky-300 font-mono text-[10px]">Y</kbd> para abrir o Códice Geopolítico de Facções a qualquer momento.
                  </span>
                </span>
                <button
                  onClick={() => setActiveModal('none')}
                  className="px-4 py-1.5 rounded rpg-button text-neutral-200 cursor-pointer font-bold"
                >
                  Voltar ao Jogo [Esc]
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL: CONTRATOS DE CARAVANA COMERCIAL & ROTAS DE TRÂNSITO (PATCH 1.2 ETAPA E) */}
      {activeModal === 'caravan' && (() => {
        const contracts = gameState.availableCaravans || [];
        const active = gameState.caravan;
        const playerDist = active && engineRef.current
          ? engineRef.current.caravanManager.getDistanceToDestination(
              gameState.playerX,
              gameState.playerY,
              gameState.playerZ,
              gameState.dungeonFloor,
              gameState.activeWellId
            )
          : 0;
        const canDeliver = active && engineRef.current
          ? engineRef.current.caravanManager.canDeliver(
              gameState.playerX,
              gameState.playerY,
              gameState.playerZ,
              gameState.dungeonFloor,
              gameState.activeWellId
            )
          : false;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
            <div className="relative w-full max-w-4xl max-h-[85vh] rounded-lg rpg-panel shadow-2xl flex flex-col border border-amber-600/80 overflow-hidden text-neutral-200">
              {/* Header Modal de Caravana */}
              <div className="px-5 py-3 border-b border-neutral-800 bg-neutral-900/90 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded bg-amber-950 border border-amber-700 text-amber-400">
                    <Compass className="w-5 h-5 animate-pulse" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-neutral-100 flex items-center gap-2">
                      <span>Rotas de Caravana Comercial & Contratos de Trânsito</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-950 border border-amber-700 text-amber-300">
                        Patch 1.2
                      </span>
                    </h2>
                    <span className="text-[10px] text-neutral-400">
                      Transporte cargas entre cidades • Enfrente salteadores • Aumente reputação e prosperidade
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => setActiveModal('none')}
                  className="text-neutral-400 hover:text-white cursor-pointer p-1"
                  title="Fechar Janela [Esc]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Navegação do Mural de Madeira (UI Diegética) */}
              <div className="px-5 py-1.5 border-b border-amber-800/60 bg-amber-950/35 flex items-center gap-2 text-xs">
                <span className="text-[11px] font-bold text-amber-300 mr-1">🪵 Mural de Madeira:</span>
                <button onClick={() => setActiveModal('quests')} className="px-2.5 py-1 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-300 font-semibold text-[11px] cursor-pointer">
                  📜 Missões
                </button>
                <button className="px-2.5 py-1 rounded bg-amber-600/35 border border-amber-500 text-amber-200 font-bold text-[11px]">
                  🐫 Caravanas & Contratos do Poço
                </button>
                <button onClick={() => setActiveModal('factions')} className="px-2.5 py-1 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-300 font-semibold text-[11px] cursor-pointer">
                  🏛 Facções & Emissários
                </button>
              </div>

              {/* Corpo Modal com Scroll */}
              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* 1. SEÇÃO DE CONTRATO EM ANDAMENTO (se houver) */}
                {active ? (
                  <div className="p-4 rounded-lg bg-neutral-900/95 border-2 border-amber-500 shadow-xl space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">📦</span>
                        <div>
                          <span className="text-[10px] font-mono uppercase text-amber-400 font-bold block">
                            Comboio Comercial em Trânsito
                          </span>
                          <h3 className="text-base font-bold text-neutral-100">
                            {active.contract.title}
                          </h3>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {active.isEscorted && (
                          <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold uppercase border bg-amber-500/20 border-amber-400 text-amber-300">
                            ★ ESCOLTA PESSOAL (2.2x)
                          </span>
                        )}
                        <span className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold uppercase border ${
                          active.contract.riskLevel === 'baixo'
                            ? 'bg-emerald-950/80 border-emerald-700 text-emerald-300'
                            : active.contract.riskLevel === 'médio'
                            ? 'bg-amber-950/80 border-amber-700 text-amber-300'
                            : 'bg-rose-950/80 border-rose-700 text-rose-300 animate-pulse'
                        }`}>
                          Risco {active.contract.riskLevel}
                        </span>
                        <span className="text-xs font-mono text-neutral-300 bg-black/60 px-2 py-0.5 rounded border border-neutral-800">
                          Peso: {active.contract.cargoWeightKg}kg
                        </span>
                      </div>
                    </div>

                    {/* Detalhes de Rota e Integridade */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      <div className="p-2.5 rounded bg-black/50 border border-neutral-800 space-y-1">
                        <span className="text-neutral-400 block text-[10px]">Carga Transportada:</span>
                        <span className="font-semibold text-neutral-200 block truncate">{active.contract.cargoName}</span>
                        <p className="text-[10px] text-neutral-400 italic leading-tight">{active.contract.cargoDescription}</p>
                      </div>

                      <div className="p-2.5 rounded bg-black/50 border border-neutral-800 space-y-1.5">
                        <span className="text-neutral-400 block text-[10px]">Destino & Coordenadas:</span>
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sky-300">{active.contract.destinationName}</span>
                          <span className="font-mono text-[10px] text-neutral-400">
                            [{active.contract.destX}, {active.contract.destY}, Z:{active.contract.destZ}]
                          </span>
                        </div>
                        <div className="text-[11px] font-mono flex items-center justify-between text-neutral-300">
                          <span>Distância Atual:</span>
                          <strong className={canDeliver ? 'text-emerald-400 animate-pulse' : 'text-amber-300'}>
                            {canDeliver ? 'No Local! (Pronto para Entrega)' : `${playerDist} tiles restantes`}
                          </strong>
                        </div>
                      </div>

                      <div className="p-2.5 rounded bg-black/50 border border-neutral-800 space-y-1.5">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="text-neutral-400">Integridade da Carga:</span>
                          <strong className="font-mono text-neutral-100">{active.cargoHealth}%</strong>
                        </div>
                        <div className="w-full h-2 bg-neutral-950 rounded-full overflow-hidden border border-neutral-800">
                          <div
                            className={`h-full transition-all duration-300 ${
                              active.cargoHealth > 70
                                ? 'bg-emerald-500'
                                : active.cargoHealth > 40
                                ? 'bg-amber-500'
                                : 'bg-rose-500 animate-pulse'
                            }`}
                            style={{ width: `${active.cargoHealth}%` }}
                          />
                        </div>
                        <span className="text-[9px] text-neutral-400 block leading-tight">
                          Danos sofridos reduzem a remuneração final em até 60%.
                        </span>
                      </div>
                    </div>

                    {/* Botões de Ação para o Contrato Ativo */}
                    <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-800">
                      <div className="text-[11px] font-mono text-neutral-300 flex items-center gap-2 flex-wrap">
                        <span>Recompensa Estimada:</span>
                        <strong className="text-amber-400">
                          {formatCurrency(
                            Math.round(
                              active.contract.rewardCopper *
                                (active.isEscorted ? 2.2 : 1) *
                                Math.max(0.4, active.cargoHealth / 100)
                            )
                          )}
                        </strong>
                        <span className="text-neutral-500">•</span>
                        <span className="text-sky-300">
                          +{active.isEscorted ? Math.round(active.contract.rewardReputation * 1.6) : active.contract.rewardReputation} Rep
                        </span>
                        <span className="text-neutral-500">•</span>
                        <span className="text-emerald-400">
                          +{active.isEscorted ? Math.round(active.contract.prosperityBonus * 1.4) : active.contract.prosperityBonus}% Prosperidade
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            if (!confirmAbandonCaravan) {
                              setConfirmAbandonCaravan(true);
                              return;
                            }
                            setConfirmAbandonCaravan(false);
                            engineRef.current?.cancelCaravanContract();
                          }}
                          onMouseLeave={() => setConfirmAbandonCaravan(false)}
                          className={`px-3 py-1.5 rounded border text-xs cursor-pointer font-semibold transition ${
                            confirmAbandonCaravan
                              ? 'bg-rose-700 border-rose-400 text-white'
                              : 'bg-rose-950/60 hover:bg-rose-900 border-rose-800 text-rose-200'
                          }`}
                        >
                          {confirmAbandonCaravan ? 'Confirmar Abandono (-8 Rep)?' : 'Abandonar Contrato'}
                        </button>

                        <button
                          onClick={() => {
                            engineRef.current?.deliverCaravanContract();
                          }}
                          disabled={!canDeliver}
                          className={`px-4 py-1.5 rounded text-xs font-bold cursor-pointer transition flex items-center gap-1.5 shadow-lg ${
                            canDeliver
                              ? 'bg-gradient-to-r from-emerald-600 to-green-500 hover:from-emerald-500 hover:to-green-400 text-black animate-pulse'
                              : 'bg-neutral-800 text-neutral-500 border border-neutral-700 cursor-not-allowed'
                          }`}
                        >
                          <span>★</span>
                          <span>{canDeliver ? 'Entregar Carga Agora!' : `Viaje até o Destino (${playerDist}m)`}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-lg bg-amber-950/20 border border-amber-800/60 flex items-center gap-3 text-xs text-amber-200/90">
                    <span className="text-2xl shrink-0">ℹ️</span>
                    <div>
                      <strong className="block text-amber-300 font-semibold mb-0.5">
                        Nenhum comboio comercial ativo no momento.
                      </strong>
                      <span>
                        Selecione um contrato abaixo para carregar as mercadorias. Atenção: ao viajar por áreas selvagens, salteadores de estrada tentarão emboscar sua rota!
                      </span>
                    </div>
                  </div>
                )}

                {/* 2. CATÁLOGO DE CONTRATOS DISPONÍVEIS */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
                      <span>Contratos Comerciais Disponíveis</span>
                      <span className="text-xs font-mono text-amber-400">({contracts.length})</span>
                    </h3>
                    <span className="text-[11px] text-neutral-400">
                      Entregas fortalecem a prosperidade do destino e geram boatos entre aliados e rivais
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {contracts.map((contract) => {
                      const isCarryingOther = active !== null && active.contract.id !== contract.id;
                      const isCurrentActive = active !== null && active.contract.id === contract.id;

                      return (
                        <div
                          key={contract.id}
                          className={`p-3.5 rounded-lg border transition-all flex flex-col justify-between gap-3 ${
                            isCurrentActive
                              ? 'bg-amber-950/40 border-amber-500 shadow-md ring-1 ring-amber-500'
                              : 'bg-neutral-900/80 border-neutral-800 hover:border-neutral-700'
                          }`}
                        >
                          <div className="space-y-2">
                            {/* Topo do Card */}
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="text-xl">{contract.icon}</span>
                                <div>
                                  <h4 className="font-bold text-xs text-neutral-100 leading-tight">
                                    {contract.title}
                                  </h4>
                                  <span className="text-[10px] text-sky-300 font-mono flex items-center gap-1.5 flex-wrap">
                                    <span>Rumo a: {contract.destinationName}</span>
                                    {contract.destDungeonFloor ? (
                                      <span className="px-1 py-0.2 rounded bg-purple-950/90 border border-purple-600/80 text-purple-200 text-[9px] font-bold">
                                        🕳 O Poço · Andar {contract.destDungeonFloor}
                                      </span>
                                    ) : null}
                                  </span>
                                </div>
                              </div>

                              <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold uppercase shrink-0 border ${
                                contract.riskLevel === 'baixo'
                                  ? 'bg-emerald-950/80 border-emerald-700 text-emerald-300'
                                  : contract.riskLevel === 'médio'
                                  ? 'bg-amber-950/80 border-amber-700 text-amber-300'
                                  : 'bg-rose-950/80 border-rose-700 text-rose-300'
                              }`}>
                                Risco {contract.riskLevel}
                              </span>
                            </div>

                            {/* Carga & Descrição */}
                            <div className="text-[11px] text-neutral-300 bg-black/40 p-2 rounded border border-neutral-800/80 space-y-1">
                              <div className="flex justify-between font-semibold">
                                <span className="truncate text-amber-200">📦 {contract.cargoName}</span>
                                <span className="font-mono text-neutral-400 shrink-0">{contract.cargoWeightKg}kg</span>
                              </div>
                              <p className="text-[10px] text-neutral-400 italic leading-snug">
                                {contract.cargoDescription}
                              </p>
                            </div>

                            {/* Lore da Rota */}
                            <p className="text-[10px] text-neutral-400 leading-tight">
                              📜 {contract.loreSnippet}
                            </p>
                          </div>

                          {/* Recompensas e Botão Aceitar */}
                          <div className="pt-2 border-t border-neutral-800 flex items-center justify-between gap-2 text-xs">
                            <div className="space-y-0.5">
                              <div className="font-mono font-bold text-amber-300 text-xs">
                                {formatCurrency(contract.rewardCopper)}
                              </div>
                              <div className="text-[10px] font-mono text-neutral-400 flex items-center gap-1.5">
                                <span className="text-sky-300">+{contract.rewardReputation} Rep</span>
                                <span>•</span>
                                <span className="text-emerald-400">+{contract.prosperityBonus}% Prosperidade</span>
                              </div>
                            </div>

                            {isCurrentActive ? (
                              <span className="px-3 py-1 rounded bg-amber-600/30 text-amber-300 border border-amber-500 text-xs font-semibold">
                                Em Rota {active?.isEscorted ? '(Escolta)' : ''}
                              </span>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() => {
                                    engineRef.current?.acceptCaravanContract(contract.id, false);
                                  }}
                                  disabled={isCarryingOther}
                                  className={`px-2.5 py-1.5 rounded font-bold text-xs cursor-pointer transition shadow-xs ${
                                    isCarryingOther
                                      ? 'bg-neutral-800 text-neutral-500 border border-neutral-700 cursor-not-allowed'
                                      : 'bg-neutral-700 hover:bg-neutral-600 text-neutral-100 border border-neutral-500'
                                  }`}
                                  title="Transporte comercial padrão (1.0x)"
                                >
                                  {isCarryingOther ? 'Ocupado' : 'Despacho'}
                                </button>
                                <button
                                  onClick={() => {
                                    engineRef.current?.acceptCaravanContract(contract.id, true);
                                  }}
                                  disabled={isCarryingOther}
                                  className={`px-2.5 py-1.5 rounded font-bold text-xs cursor-pointer transition shadow-xs ${
                                    isCarryingOther
                                      ? 'bg-neutral-800 text-neutral-500 border border-neutral-700 cursor-not-allowed'
                                      : 'bg-amber-500 hover:bg-amber-400 text-black'
                                  }`}
                                  title="Escolta Pessoal: 2.2x Ouro, +60% Rep no destino, +50% Rep na origem e +40% Prosperidade!"
                                >
                                  {isCarryingOther ? 'Ocupado' : '★ Escolta (2.2x)'}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Footer Modal de Caravana */}
              <div className="px-5 py-2.5 bg-neutral-950 border-t border-neutral-800 flex items-center justify-between text-xs text-neutral-400">
                <span className="text-[11px] flex items-center gap-1">
                  <span>🪵</span>
                  <span>
                    Contratos acessados pelo Mural de Madeira [E] e Emissários da Borda. Bandidos atacam fora das rotas seguras!
                  </span>
                </span>
                <button
                  onClick={() => setActiveModal('none')}
                  className="px-4 py-1.5 rounded rpg-button text-neutral-200 cursor-pointer font-bold"
                >
                  Voltar ao Jogo [Esc]
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL DE CASAS COMPRÁVEIS & EVENTOS MUNDIAIS AUTÔNOMOS [H] (Patch 1.3 - Etapa C) */}
      {activeModal === 'housing' && (() => {
        const properties: PropertyDefinition[] = gameState.properties || [];
        const ownedCount = properties.filter((p) => p.isOwned).length;
        const totalCopper =
          (gameState.wallet?.gold ?? 0) * 10000 +
          (gameState.wallet?.silver ?? 0) * 100 +
          (gameState.wallet?.copper ?? 0);

        return (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4">
            <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-xl rpg-panel shadow-2xl border-2 border-emerald-700/80 overflow-hidden text-neutral-100">
              {/* Header */}
              <div className="px-5 py-3.5 bg-gradient-to-r from-emerald-950 via-neutral-900 to-neutral-950 border-b border-neutral-800 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Home className="w-5 h-5 text-emerald-400" />
                  <div>
                    <h2 className="text-base font-bold text-emerald-200 tracking-wide">
                      Registro Imobiliário & Eventos Mundiais [H]
                    </h2>
                    <p className="text-[11px] text-neutral-400">
                      Adquira casas com Moedas de Ouro, descanse em camas para avançar ao amanhecer (100% HP/MP) e use a Pedra do Lar.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="px-2.5 py-1 rounded bg-black/60 border border-neutral-700 text-xs font-mono">
                    {formatCurrency(totalCopper)}
                  </div>
                  <button
                    onClick={() => {
                      engineRef.current?.closePropertyModal();
                      setActiveModal('none');
                    }}
                    className="p-1.5 rounded rpg-button text-neutral-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Conteúdo */}
              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* Barra da Pedra do Lar & Eventos Mundiais */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-lg bg-sky-950/30 border border-sky-800/70 flex flex-col justify-between gap-2">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                          <Home className="w-4 h-4 text-sky-400" />
                          Pedra do Lar (Teleporte Residencial)
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-black/50 text-sky-200">
                          {ownedCount > 0 ? `${ownedCount} Casa(s) Vinculada(s)` : 'Sem Casa'}
                        </span>
                      </div>
                      <p className="text-[11px] text-neutral-300 mt-1">
                        Ao comprar qualquer propriedade, você recebe a <strong>Pedra do Lar</strong> para retornar à porta de casa em segurança (Recarga: 1 dia de jogo).
                      </p>
                    </div>
                    <button
                      onClick={() => engineRef.current?.recallToHome()}
                      disabled={ownedCount === 0 || gameState.recallCooldownRemainingSec > 0}
                      className={`px-3 py-1.5 rounded text-xs font-bold cursor-pointer transition ${
                        ownedCount === 0 || gameState.recallCooldownRemainingSec > 0
                          ? 'bg-neutral-800 text-neutral-500 border border-neutral-700 cursor-not-allowed'
                          : 'bg-sky-600 hover:bg-sky-500 text-white shadow'
                      }`}
                    >
                      {ownedCount === 0
                        ? 'Compre uma casa primeiro'
                        : gameState.recallCooldownRemainingSec > 0
                        ? `Em Recarga (${Math.ceil(gameState.recallCooldownRemainingSec / 60)}m)`
                        : '🏠 Teletransportar ao Lar Agora'}
                    </button>
                  </div>

                  {/* Painel de Eventos Mundiais Autônomos */}
                  <div className="p-3.5 rounded-lg bg-amber-950/25 border border-amber-800/70 flex flex-col justify-between gap-2">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-amber-400" />
                          Eventos Mundiais Autônomos
                        </span>
                        {gameState.activeWorldEvent && (
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-200">
                            Ativo ({gameState.activeWorldEvent.remainingSec}s)
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-neutral-300 mt-1">
                        {gameState.activeWorldEvent
                          ? `${gameState.activeWorldEvent.title} em [${gameState.activeWorldEvent.tileX}, ${gameState.activeWorldEvent.tileY}]`
                          : 'O mundo gera autonomamente Fendas Dimensionais (4 waves + baú exclusivo), incursões, veios raros de gemas, mercadores nômades e nevascas.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'rift_event', label: '🌀 Fenda (4 Waves)' },
                          { id: 'rare_vein', label: '💎 Veio' },
                          { id: 'meteor_shower', label: '☄ Meteoro' },
                          { id: 'traveling_merchant', label: '🐫 Nômade' },
                          { id: 'wolf_pack_hunt', label: '🐺 Alcateia' },
                          { id: 'caravan_distress', label: '🛡 Comboio' },
                          { id: 'bandit_raid', label: '⚔ Incursão' },
                          { id: 'mystic_blizzard', label: '❄ Nevasca' },
                        ] as { id: WorldEventType; label: string }[]
                      ).map((evBtn) => (
                        <button
                          key={evBtn.id}
                          onClick={() => {
                            engineRef.current?.triggerWorldEvent(evBtn.id);
                          }}
                          className="px-2 py-1 rounded bg-neutral-900 hover:bg-amber-900/60 border border-amber-700/70 text-[10px] font-semibold text-amber-200 cursor-pointer transition"
                          title="Iniciar este evento mundial nas proximidades"
                        >
                          {evBtn.label}
                        </button>
                      ))}
                    </div>
                    <div className="pt-2 border-t border-amber-900/40 flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] text-sky-300 font-semibold mr-1">Clima ({gameState.weather.icon} {gameState.weather.label}):</span>
                      {(
                        [
                          { id: 'clear', label: '☀ Limpo' },
                          { id: 'rain', label: '🌧 Chuva' },
                          { id: 'storm', label: '⛈ Tempestade' },
                          { id: 'fog', label: '🌫 Neblina' },
                          { id: 'snow', label: '🌨 Neve' },
                        ] as { id: WeatherType; label: string }[]
                      ).map((wBtn) => (
                        <button
                          key={wBtn.id}
                          onClick={() => engineRef.current?.triggerWeather(wBtn.id)}
                          className={`px-1.5 py-0.5 rounded border text-[10px] cursor-pointer transition ${
                            gameState.weather.type === wBtn.id
                              ? 'bg-sky-700/60 border-sky-400 text-white'
                              : 'bg-neutral-900 hover:bg-sky-950/60 border-sky-800/70 text-sky-200'
                          }`}
                        >
                          {wBtn.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Lista de Propriedades */}
                <div>
                  <h3 className="text-sm font-bold text-neutral-100 mb-3 flex items-center gap-2">
                    <span>Propriedades Disponíveis no Reino</span>
                    <span className="text-xs font-mono text-emerald-400">({ownedCount}/{properties.length} adquiridas)</span>
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {properties.map((prop) => {
                      const priceCopper = prop.priceGold * 10000;
                      const canAfford = totalCopper >= priceCopper;
                      const isInspected = gameState.activePropertyId === prop.id;

                      return (
                        <div
                          key={prop.id}
                          className={`p-4 rounded-lg border transition-all flex flex-col justify-between gap-3 ${
                            prop.isOwned
                              ? 'bg-emerald-950/35 border-emerald-500/80 shadow-md'
                              : isInspected
                              ? 'bg-amber-950/30 border-amber-400 ring-1 ring-amber-400'
                              : 'bg-neutral-900/85 border-neutral-800 hover:border-neutral-700'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h4 className="font-bold text-sm text-neutral-100 flex items-center gap-1.5">
                                  <span>{prop.isOwned ? '🔑' : '🏠'}</span>
                                  <span>{prop.name}</span>
                                </h4>
                                <span className="text-[11px] text-sky-300 font-mono">
                                  {prop.settlementName} • [{prop.signTileX}, {prop.signTileY}]
                                </span>
                              </div>

                              <span
                                className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold border ${
                                  prop.isOwned
                                    ? 'bg-emerald-900/70 border-emerald-500 text-emerald-200'
                                    : 'bg-amber-950/80 border-amber-600 text-amber-300'
                                }`}
                              >
                                {prop.isOwned ? 'SUA CASA' : `${prop.priceGold} 🟡 Ouro`}
                              </span>
                            </div>

                            <p className="text-xs text-neutral-300 leading-relaxed bg-black/40 p-2.5 rounded border border-neutral-800/80">
                              {prop.description}
                            </p>

                            <div className="text-[10px] text-neutral-400 flex items-center justify-between font-mono">
                              <span>Área: {prop.bounds.maxX - prop.bounds.minX + 1}x{prop.bounds.maxY - prop.bounds.minY + 1} tiles</span>
                              <span>Bônus: +8°C Abrigo & Zona Segura</span>
                            </div>
                          </div>

                          <div className="pt-2.5 border-t border-neutral-800 flex items-center justify-between gap-2">
                            <button
                              onClick={() => {
                                engineRef.current?.addCustomMapMarker(
                                  prop.signTileX,
                                  prop.signTileY,
                                  `🏠 ${prop.name}`,
                                  '#10b981',
                                  '🏠'
                                );
                                showToast(`Casa marcada no mapa em [${prop.signTileX}, ${prop.signTileY}]!`);
                              }}
                              className="px-2.5 py-1.5 rounded rpg-button text-[11px] text-neutral-200 cursor-pointer"
                              title="Adicionar marcador permanente desta propriedade no Mapa Global [M]"
                            >
                              📍 Marcar no Mapa
                            </button>

                            {prop.isOwned ? (
                              <button
                                onClick={() => {
                                  engineRef.current?.sleepInPropertyBed(prop.id);
                                }}
                                className="px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs cursor-pointer transition shadow"
                                title="Descansar até o amanhecer do próximo dia e restaurar 100% HP, MP e Estamina"
                              >
                                🛏️ Dormir (Amanhecer + 100%)
                              </button>
                            ) : (
                              <button
                                onClick={() => {
                                  engineRef.current?.buyProperty(prop.id);
                                }}
                                disabled={!canAfford}
                                className={`px-3 py-1.5 rounded font-bold text-xs cursor-pointer transition shadow ${
                                  canAfford
                                    ? 'bg-emerald-500 hover:bg-emerald-400 text-black'
                                    : 'bg-neutral-800 text-neutral-500 border border-neutral-700 cursor-not-allowed'
                                }`}
                              >
                                {canAfford
                                  ? `Comprar (${prop.priceGold} Ouro)`
                                  : `Requer ${prop.priceGold} Ouro`}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="px-5 py-2.5 bg-neutral-950 border-t border-neutral-800 flex items-center justify-between text-xs text-neutral-400">
                <span className="text-[11px]">
                  💡 Dica: Aproxime-se da placa ou da cama de qualquer casa e pressione <kbd className="px-1 py-0.5 bg-neutral-800 border rounded text-emerald-300 font-mono text-[10px]">E</kbd>.
                </span>
                <button
                  onClick={() => {
                    engineRef.current?.closePropertyModal();
                    setActiveModal('none');
                  }}
                  className="px-4 py-1.5 rounded rpg-button text-neutral-200 cursor-pointer font-bold"
                >
                  Voltar ao Jogo [Esc]
                </button>
              </div>
            </div>
          </div>
        );
      })()}
      {worldHoverTooltip && activeModal === 'none' && !hoveredTooltip && (
        <div
          className="fixed z-40 pointer-events-none px-3 py-2 rounded-lg bg-neutral-950/92 border border-neutral-700/90 shadow-xl backdrop-blur-sm max-w-[260px] text-xs select-none"
          style={{
            left: Math.max(12, Math.min(window.innerWidth - 275, worldHoverTooltip.x + 16)),
            top: Math.max(12, Math.min(window.innerHeight - 140, worldHoverTooltip.y + 16)),
          }}
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-semibold truncate" style={{ color: worldHoverTooltip.data.accentColor }}>
              {worldHoverTooltip.data.title}
            </span>
            <span className="text-[10px] font-mono tabular-nums text-neutral-500 shrink-0">
              {worldHoverTooltip.data.tileX},{worldHoverTooltip.data.tileY}
            </span>
          </div>
          <div className="text-[11px] text-neutral-400">
            <span>{worldHoverTooltip.data.category}</span>
            {worldHoverTooltip.data.subtitle && (
              <>
                <span aria-hidden="true"> · </span>
                <span>{worldHoverTooltip.data.subtitle}</span>
              </>
            )}
          </div>
          {worldHoverTooltip.data.details.length > 0 && (
            <div className="mt-1.5 pt-1.5 border-t border-neutral-800 space-y-0.5 text-[11px] text-neutral-300 font-mono tabular-nums">
              {worldHoverTooltip.data.details.map((line, i) => (
                <div key={i} className="leading-snug">
                  {line}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {hoveredTooltip && (
        <div
          className="fixed z-50 pointer-events-none p-3 rounded-lg rpg-panel shadow-2xl border flex flex-col gap-1.5 w-68 text-xs select-none backdrop-blur-md transition-all duration-75"
          style={{
            left: Math.max(12, Math.min(window.innerWidth - 290, hoveredTooltip.x)),
            top: Math.max(12, Math.min(window.innerHeight - 340, hoveredTooltip.y)),
            borderColor: getItemRarity(hoveredTooltip.def).borderColor,
          }}
        >
          {/* Top: Nome e Badge de Raridade */}
          <div className="flex items-start justify-between gap-2 border-b border-neutral-700/80 pb-1.5">
            <div className="flex items-center gap-2">
              <div className="p-1 rounded bg-black/50 border border-neutral-700">
                {getItemIcon(hoveredTooltip.def.id)}
              </div>
              <div>
                <span className={`font-bold text-xs block leading-tight ${getItemRarity(hoveredTooltip.def).textColor}`}>
                  {hoveredTooltip.def.name}
                </span>
                <span className="text-[10px] text-neutral-400 capitalize">{hoveredTooltip.def.type}</span>
              </div>
            </div>
            <span
              className={`text-[9px] px-1.5 py-0.5 rounded border uppercase tracking-wider font-bold ${
                getItemRarity(hoveredTooltip.def).bgColor
              } ${getItemRarity(hoveredTooltip.def).borderColor} ${getItemRarity(hoveredTooltip.def).textColor}`}
            >
              {getItemRarity(hoveredTooltip.def).label}
            </span>
          </div>

          {/* Atributos / Stats */}
          <div className="space-y-0.5 text-[11px] text-neutral-300">
            {hoveredTooltip.def.damage && (
              <div className="flex justify-between text-rose-300 font-mono">
                <span>⚔ Dano:</span>
                <span className="font-bold">{hoveredTooltip.def.damage[0]} - {hoveredTooltip.def.damage[1]}</span>
              </div>
            )}
            {hoveredTooltip.def.defense !== undefined && (
              <div className="flex justify-between text-sky-300 font-mono">
                <span>🛡 Defesa:</span>
                <span className="font-bold">+{hoveredTooltip.def.defense}</span>
              </div>
            )}
            {hoveredTooltip.def.toolType && (
              <div className="flex justify-between text-amber-300 font-mono">
                <span>⚒ Ferramenta:</span>
                <span className="capitalize">{hoveredTooltip.def.toolType} (Poder {hoveredTooltip.def.toolPower || 1})</span>
              </div>
            )}
            {hoveredTooltip.def.hpRestore && (
              <div className="flex justify-between text-emerald-300 font-mono">
                <span>❤ Regenera Vida:</span>
                <span className="font-bold">+{hoveredTooltip.def.hpRestore}</span>
              </div>
            )}
            {hoveredTooltip.def.foodRestore && (
              <div className="flex justify-between text-amber-300 font-mono">
                <span>🍗 Restaura Fome:</span>
                <span className="font-bold">+{hoveredTooltip.def.foodRestore}%</span>
              </div>
            )}
            {hoveredTooltip.def.staminaRestore && (
              <div className="flex justify-between text-emerald-300 font-mono">
                <span>⚡ Restaura Estamina:</span>
                <span className="font-bold">+{hoveredTooltip.def.staminaRestore}%</span>
              </div>
            )}

            {/* Peso */}
            <div className="flex justify-between text-neutral-400 font-mono pt-0.5 border-t border-neutral-800">
              <span>⚖ Peso:</span>
              <span>
                {hoveredTooltip.def.weight} kg
                {hoveredTooltip.item && hoveredTooltip.item.quantity > 1
                  ? ` (total: ${(hoveredTooltip.def.weight * hoveredTooltip.item.quantity).toFixed(1)} kg)`
                  : ''}
              </span>
            </div>

            {/* Preço Base Comercial (Patch 1.2) */}
            {hoveredTooltip.def.tradeable && (hoveredTooltip.def.basePrice || 0) > 0 && (
              <div className="flex justify-between text-yellow-300 font-mono text-[11px] pt-0.5 border-t border-neutral-800">
                <span className="flex items-center gap-1 text-neutral-300">💰 Preço Base:</span>
                <span className="font-bold flex items-center gap-0.5">
                  {hoveredTooltip.def.basePrice} <span className="text-[10px]">🟤</span>
                  {hoveredTooltip.item && hoveredTooltip.item.quantity > 1 && (
                    <span className="text-neutral-400 text-[10px]">
                      (total: {(hoveredTooltip.def.basePrice * hoveredTooltip.item.quantity)}🟤)
                    </span>
                  )}
                </span>
              </div>
            )}

            {/* Barra de Durabilidade */}
            {hoveredTooltip.def.maxDurability && hoveredTooltip.item?.currentDurability !== undefined && (
              <div className="space-y-0.5 pt-1">
                <div className="flex justify-between text-[10px]">
                  <span className="text-neutral-400">Durabilidade:</span>
                  <span className="font-mono text-neutral-200">
                    {hoveredTooltip.item.currentDurability} / {hoveredTooltip.def.maxDurability}
                  </span>
                </div>
                <div className="w-full h-1 bg-black rounded-full overflow-hidden border border-neutral-800">
                  <div
                    className={`h-full ${
                      hoveredTooltip.item.currentDurability / hoveredTooltip.def.maxDurability > 0.5
                        ? 'bg-emerald-500'
                        : hoveredTooltip.item.currentDurability / hoveredTooltip.def.maxDurability > 0.25
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${Math.min(100, (hoveredTooltip.item.currentDurability / hoveredTooltip.def.maxDurability) * 100)}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Descrição / Lore */}
          <p className="text-[10px] text-neutral-400 italic leading-snug pt-1 border-t border-neutral-800">
            "{hoveredTooltip.def.description}"
          </p>

          {/* Usado em: [Receitas] */}
          {(() => {
            const usedIn = getItemRecipeUsage(hoveredTooltip.def.id, GameRegistry.recipes);
            return (
              <div className="pt-1 border-t border-neutral-800 text-[10px]">
                <span className="font-semibold text-neutral-300 block mb-0.5">Usado em receitas:</span>
                {usedIn.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {usedIn.slice(0, 4).map((recName) => (
                      <span key={recName} className="px-1.5 py-0.2 rounded bg-neutral-800/80 border border-neutral-700 text-amber-200 text-[9px]">
                        {recName}
                      </span>
                    ))}
                    {usedIn.length > 4 && (
                      <span className="text-[9px] text-neutral-500">+{usedIn.length - 4} mais...</span>
                    )}
                  </div>
                ) : (
                  <span className="text-neutral-500 italic text-[9px]">Recurso base de sobrevivência</span>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* Modal de Tutorial Interativo com Consequências Reais (Patch 1.3 - Etapa D) */}
      {gameState.tutorial?.isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-xl rounded-lg rpg-panel border-amber-500/80 flex flex-col max-h-[90vh] shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-800 bg-neutral-900/90">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-5 h-5 text-amber-400" />
                <div>
                  <h2 className="font-bold text-sm text-amber-200 tracking-wide">
                    TREINAMENTO DA GUARDA DE PORTO SEGURO
                  </h2>
                  <p className="text-[11px] text-neutral-400">
                    Tutorial Interativo com Consequência Permanente • Progresso: {gameState.tutorial.completedCount}/5
                  </p>
                </div>
              </div>
              <button
                onClick={() => engineRef.current?.closeTutorialModal()}
                className="text-neutral-400 hover:text-white cursor-pointer p-1"
                title="Minimizar janela e continuar jogando"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 overflow-y-auto space-y-4 text-xs text-neutral-200">
              {/* Banner de Consequência */}
              {gameState.tutorial.status === 'active' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-600/70 space-y-1">
                    <div className="font-bold text-emerald-300 flex items-center gap-1">
                      <span>★</span>
                      <span>Juramento do Sobrevivente</span>
                    </div>
                    <p className="text-[11px] text-neutral-300 leading-snug">
                      Ao concluir os 5 marcos práticos: <strong className="text-emerald-300">+15 HP Máx</strong>, <strong className="text-sky-300">+10 MP Máx</strong>, <strong className="text-amber-300">+2 Atributos</strong>, <strong className="text-amber-200">Manual: Golpe Furioso</strong> e <strong className="text-emerald-300">+10 Rep</strong>.
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-700/70 space-y-1">
                    <div className="font-bold text-rose-300 flex items-center gap-1">
                      <span>⚠</span>
                      <span>Ignorar (Modo Temerário)</span>
                    </div>
                    <p className="text-[11px] text-neutral-300 leading-snug">
                      Recusar o treinamento aplica <strong className="text-rose-300">-10 HP Máx</strong>, <strong className="text-rose-300">-15 Rep Porto Seguro</strong> e <strong className="text-amber-300">+15% dreno de Fome</strong> até atingir <strong>Nível 4</strong> ou derrotar <strong>1 Chefe</strong>.
                    </p>
                  </div>
                </div>
              )}

              {gameState.tutorial.status === 'completed' && (
                <div className="p-3.5 rounded-lg bg-emerald-950/50 border border-emerald-500 text-emerald-200 space-y-1">
                  <div className="font-bold text-sm text-emerald-300">
                    ★ Bênção Ativa: Juramento do Sobrevivente
                  </div>
                  <p className="text-[11px] text-neutral-200">
                    Você completou todos os marcos da Guarda de Porto Seguro e recebeu +15 HP Máximo, +10 MP Máximo, +2 Pontos de Atributo e o Manual de Golpe Furioso!
                  </p>
                </div>
              )}

              {gameState.tutorial.status === 'skipped' && (
                <div className="p-3.5 rounded-lg bg-rose-950/55 border border-rose-500 text-rose-200 space-y-1">
                  <div className="font-bold text-sm text-rose-300">
                    ⚠ Penalidade Ativa: Despreparado (Modo Temerário)
                  </div>
                  <p className="text-[11px] text-neutral-200">
                    Você recusou o treinamento inicial (-10 HP Máx, -15 Reputação, +15% Fome).
                    <br />
                    <strong>Redenção:</strong> Alcance o <strong>Nível 4</strong> (atual: Nível {gameState.survival.level}) ou derrote <strong>1 Chefe Regional</strong> para remover a marca e ganhar +15 HP Máx!
                  </p>
                </div>
              )}

              {gameState.tutorial.status === 'redeemed' && (
                <div className="p-3.5 rounded-lg bg-amber-950/50 border border-amber-500 text-amber-200 space-y-1">
                  <div className="font-bold text-sm text-amber-300">
                    🔥 Redimido em Campo de Batalha!
                  </div>
                  <p className="text-[11px] text-neutral-200">
                    Você superou as adversidades do Modo Temerário, removeu a penalidade e conquistou +15 HP Máx e +10 Reputação!
                  </p>
                </div>
              )}

              {/* Lista dos 5 Marcos Práticos */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                  Marcos Práticos de Sobrevivência
                </div>
                {gameState.tutorial.milestones.map((step) => (
                  <div
                    key={step.id}
                    className={`p-2.5 rounded border flex items-center justify-between gap-3 transition-all ${
                      step.completed
                        ? 'bg-emerald-950/35 border-emerald-600/80 text-emerald-200'
                        : 'bg-neutral-900/85 border-neutral-800 text-neutral-300'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className={`font-bold text-xs ${step.completed ? 'text-emerald-300 line-through' : 'text-amber-200'}`}>
                        {step.title}
                      </div>
                      <div className="text-[11px] text-neutral-400">{step.description}</div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 border ${
                        step.completed
                          ? 'bg-emerald-900/80 border-emerald-500 text-emerald-200'
                          : 'bg-neutral-950 border-neutral-700 text-neutral-400'
                      }`}
                    >
                      {step.completed ? '✓ FEITO' : 'PENDENTE'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-3 bg-neutral-950 border-t border-neutral-800 flex flex-wrap items-center justify-between gap-2">
              {gameState.tutorial.status === 'active' ? (
                <>
                  <button
                    onClick={() => engineRef.current?.skipTutorial()}
                    className="px-3 py-1.5 rounded bg-rose-950 hover:bg-rose-900 border border-rose-700 text-rose-200 text-xs font-bold cursor-pointer transition"
                    title="Recusar o treinamento imediatamente (Aplica penalidade permanente até redenção)"
                  >
                    ⚠ Ignorar Treinamento (Temerário)
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => engineRef.current?.closeTutorialModal()}
                      className="px-3 py-1.5 rounded rpg-button text-neutral-200 text-xs font-semibold cursor-pointer"
                    >
                      Minimizar & Jogar
                    </button>

                    <button
                      disabled={!gameState.tutorial.allMilestonesDone}
                      onClick={() => engineRef.current?.completeTutorial()}
                      className={`px-3.5 py-1.5 rounded text-xs font-bold transition ${
                        gameState.tutorial.allMilestonesDone
                          ? 'bg-gradient-to-r from-emerald-500 to-green-400 hover:from-emerald-400 hover:to-green-300 text-black shadow-lg cursor-pointer animate-pulse'
                          : 'bg-neutral-800 text-neutral-500 border border-neutral-700 cursor-not-allowed'
                      }`}
                    >
                      ★ Reivindicar Juramento ({gameState.tutorial.completedCount}/5)
                    </button>
                  </div>
                </>
              ) : (
                <button
                  onClick={() => engineRef.current?.closeTutorialModal()}
                  className="ml-auto px-4 py-1.5 rounded rpg-button text-amber-200 text-xs font-bold cursor-pointer"
                >
                  Voltar ao Jogo [?]
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}

      {toastMessage && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 px-4 py-2 rounded rpg-panel text-xs text-amber-200 border-amber-500/60 shadow-lg pointer-events-none z-30 flex items-center gap-2">
          <Info className="w-4 h-4 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* MODAL: ÁRVORE DE SKILLS 8x8 (FORAGER) + BANCO CÍVICO + SKILLS DE BOSS [N] */}
      {activeModal === 'skilltree' && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-3 sm:p-4">
          <div className="relative w-full max-w-6xl rounded-lg rpg-panel border-purple-500/80 flex flex-col max-h-[92vh] shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-neutral-700 bg-neutral-950/90">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-5 h-5 text-purple-400" />
                <div>
                  <h2 className="font-bold text-neutral-100 text-sm flex items-center gap-2">
                    <span>Matriz de Perks 8x8 (Forager), Banco Cívico & Skills de Boss</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950 border border-amber-600 text-amber-300 font-bold">
                      {gameState.progression.skillPointsAvailable} Ponto(s) Disponíveis
                    </span>
                  </h2>
                  <p className="text-[10px] text-neutral-400">
                    Desbloqueie nós revelados na névoa para expandir os 4 quadrantes. Atributos base e Perícias preservados [C].
                  </p>
                </div>
              </div>
              <button onClick={() => setActiveModal('none')} className="text-neutral-400 hover:text-white cursor-pointer p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 overflow-y-auto text-xs flex-1">
              {/* Esquerda: Matriz 8x8 com Fog of War */}
              <div className="lg:col-span-7 space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px]">
                  <div className="px-2 py-1 rounded bg-amber-950/50 border border-amber-700/60 text-amber-200 flex items-center justify-between">
                    <span>⛏️ Extração</span>
                    <span className="font-mono font-bold">
                      {gameState.skillTree.quadrantCounts.industry.purchased}/{gameState.skillTree.quadrantCounts.industry.total}
                    </span>
                  </div>
                  <div className="px-2 py-1 rounded bg-emerald-950/50 border border-emerald-700/60 text-emerald-200 flex items-center justify-between">
                    <span>🏦 Economia</span>
                    <span className="font-mono font-bold">
                      {gameState.skillTree.quadrantCounts.economy.purchased}/{gameState.skillTree.quadrantCounts.economy.total}
                    </span>
                  </div>
                  <div className="px-2 py-1 rounded bg-lime-950/50 border border-lime-700/60 text-lime-200 flex items-center justify-between">
                    <span>🌿 Forrageamento</span>
                    <span className="font-mono font-bold">
                      {gameState.skillTree.quadrantCounts.foraging.purchased}/{gameState.skillTree.quadrantCounts.foraging.total}
                    </span>
                  </div>
                  <div className="px-2 py-1 rounded bg-purple-950/50 border border-purple-700/60 text-purple-200 flex items-center justify-between">
                    <span>✨ Magia</span>
                    <span className="font-mono font-bold">
                      {gameState.skillTree.quadrantCounts.magic.purchased}/{gameState.skillTree.quadrantCounts.magic.total}
                    </span>
                  </div>
                </div>

                {/* Grid 8x8 */}
                <div className="p-2.5 bg-neutral-950 rounded-lg border border-neutral-800">
                  <div className="grid grid-cols-8 gap-1">
                    {gameState.skillTree.nodes.map((node) => {
                      const isSelected = selectedTreeNodeId === node.id;
                      const quadBorder =
                        node.quadrant === 'industry'
                          ? 'border-amber-600/60'
                          : node.quadrant === 'economy'
                          ? 'border-emerald-600/60'
                          : node.quadrant === 'foraging'
                          ? 'border-lime-600/60'
                          : 'border-purple-600/60';
                      const boughtBg =
                        node.quadrant === 'industry'
                          ? 'bg-amber-600/35 border-amber-400 text-amber-100'
                          : node.quadrant === 'economy'
                          ? 'bg-emerald-600/35 border-emerald-400 text-emerald-100'
                          : node.quadrant === 'foraging'
                          ? 'bg-lime-600/35 border-lime-400 text-lime-100'
                          : 'bg-purple-600/35 border-purple-400 text-purple-100';

                      return (
                        <button
                          key={node.id}
                          onClick={() => setSelectedTreeNodeId(node.id)}
                          onDoubleClick={() => {
                            if (node.canPurchase) {
                              const res = engineRef.current?.purchaseSkillTreeNode(node.row, node.col);
                              if (res) showToast(res.message);
                            }
                          }}
                          className={`aspect-square rounded border flex flex-col items-center justify-center relative transition-all cursor-pointer ${
                            node.col === 3 ? 'mr-1' : ''
                          } ${node.row === 3 ? 'mb-1' : ''} ${
                            !node.revealed
                              ? 'bg-neutral-900/80 border-neutral-800/80 opacity-45 hover:opacity-70'
                              : node.purchased
                              ? boughtBg
                              : node.canPurchase
                              ? `bg-neutral-900 ${quadBorder} hover:bg-neutral-800 ring-1 ring-amber-400/35`
                              : `bg-neutral-900/90 ${quadBorder} opacity-75`
                          } ${isSelected ? 'ring-2 ring-white scale-105 z-10' : ''}`}
                          title={node.revealed ? `${node.title}: ${node.description}` : 'Névoa de Guerra — compre um nó adjacente para revelar'}
                        >
                          <span className="text-sm sm:text-base leading-none">{node.revealed ? node.icon : '🌫️'}</span>
                          {node.revealed && (
                            <span className="text-[8px] font-mono leading-none mt-0.5 text-neutral-300">
                              {node.purchased ? '✓' : `T${node.tier}`}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Inspetor do nó selecionado */}
                {(() => {
                  const selNode =
                    gameState.skillTree.nodes.find((n) => n.id === selectedTreeNodeId) ||
                    gameState.skillTree.nodes[0];
                  if (!selNode) return null;
                  const quadLabel =
                    selNode.quadrant === 'industry'
                      ? 'Extração & Engenharia'
                      : selNode.quadrant === 'economy'
                      ? 'Economia (Bancos)'
                      : selNode.quadrant === 'foraging'
                      ? 'Forrageamento (Coleta)'
                      : 'Magia (Combate)';

                  return (
                    <div className="p-3 rounded bg-neutral-900/90 border border-neutral-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{selNode.revealed ? selNode.icon : '🌫️'}</span>
                          <span className="font-bold text-neutral-100">
                            {selNode.revealed ? selNode.title : `Nó Oculto (${selNode.row + 1}, ${selNode.col + 1})`}
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-300">
                            {quadLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-300">
                          {selNode.revealed
                            ? selNode.description
                            : 'Oculto pela Névoa de Guerra (Fog of War). Desbloqueie um nó ortogonal adjacente para revelar.'}
                        </p>
                      </div>
                      <button
                        disabled={!selNode.canPurchase}
                        onClick={() => {
                          const res = engineRef.current?.purchaseSkillTreeNode(selNode.row, selNode.col);
                          if (res) showToast(res.message);
                        }}
                        className={`px-4 py-2 rounded text-xs font-bold shrink-0 cursor-pointer transition ${
                          selNode.purchased
                            ? 'bg-emerald-950/70 border border-emerald-700 text-emerald-300 cursor-default'
                            : selNode.canPurchase
                            ? 'bg-amber-600 hover:bg-amber-500 text-white shadow'
                            : 'bg-neutral-800 border border-neutral-700 text-neutral-500 cursor-not-allowed'
                        }`}
                      >
                        {selNode.purchased
                          ? 'Já Adquirido'
                          : !selNode.revealed
                          ? 'Na Névoa'
                          : gameState.progression.skillPointsAvailable < selNode.cost
                          ? 'Sem Pontos'
                          : `Desbloquear (${selNode.cost} pt)`}
                      </button>
                    </div>
                  );
                })()}
              </div>

              {/* Direita: Banco Cívico + Loadout Skills de Boss */}
              <div className="lg:col-span-5 space-y-3">
                {/* Banco Cívico (C.2) */}
                <div className="p-3 rounded bg-emerald-950/25 border border-emerald-700/60 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                      <Coins className="w-4 h-4 text-emerald-400" />
                      <span>Banco Cívico (Economia)</span>
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-700 text-emerald-300">
                      Juros: {Math.round(gameState.skillTree.bonuses.bankInterestRate * 100)}%/dia
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="p-2 rounded bg-black/45 border border-neutral-800">
                      <span className="text-neutral-400 block text-[10px]">Na Mochila</span>
                      <span className="font-mono font-bold text-amber-300">
                        {formatCurrency(
                          gameState.wallet.copper + gameState.wallet.silver * 100 + gameState.wallet.gold * 10000
                        )}
                      </span>
                    </div>
                    <div className="p-2 rounded bg-black/45 border border-emerald-800/60">
                      <span className="text-neutral-400 block text-[10px]">Depositado no Banco</span>
                      <span className="font-mono font-bold text-emerald-300">
                        {formatCurrency(gameState.bankBalanceCopper)}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    {[
                      { label: '+10 🟤', amt: 10 },
                      { label: '+1 ⚪', amt: 100 },
                      { label: '+5 ⚪', amt: 500 },
                    ].map((b) => (
                      <button
                        key={`dep_${b.amt}`}
                        onClick={() => {
                          const r = engineRef.current?.depositToBank(b.amt);
                          if (r) showToast(r.message);
                        }}
                        className="px-2 py-1 rounded bg-emerald-800/70 hover:bg-emerald-700 text-emerald-100 font-mono font-bold cursor-pointer"
                      >
                        Depositar {b.label}
                      </button>
                    ))}
                    <button
                      onClick={() => {
                        const totalWallet =
                          gameState.wallet.copper + gameState.wallet.silver * 100 + gameState.wallet.gold * 10000;
                        const r = engineRef.current?.depositToBank(totalWallet);
                        if (r) showToast(r.message);
                      }}
                      className="px-2 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-bold cursor-pointer"
                    >
                      Depositar Tudo
                    </button>
                    <button
                      onClick={() => {
                        const r = engineRef.current?.withdrawFromBank(Math.min(100, gameState.bankBalanceCopper));
                        if (r) showToast(r.message);
                      }}
                      className="px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold cursor-pointer"
                    >
                      Sacar 1 ⚪
                    </button>
                    <button
                      onClick={() => {
                        const r = engineRef.current?.withdrawFromBank(gameState.bankBalanceCopper);
                        if (r) showToast(r.message);
                      }}
                      className="px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-amber-200 font-bold cursor-pointer"
                    >
                      Sacar Tudo
                    </button>
                  </div>
                </div>

                {/* Skills de Boss & Loadout [1-6] (C.4) */}
                <div className="p-3 rounded bg-neutral-900/90 border border-purple-700/60 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-purple-200 flex items-center gap-1.5">
                      <Crown className="w-4 h-4 text-amber-400" />
                      <span>Skills de Boss & Loadout [1–6]</span>
                    </span>
                    <span className="text-[10px] font-mono text-neutral-400">
                      {gameState.bossSkillLoadout.filter((s) => s.isUnlocked).length}/{gameState.bossSkillLoadout.length} obtidas
                    </span>
                  </div>
                  <p className="text-[10px] text-neutral-400">
                    Skills antigas foram removidas do início/crafting. Cada Boss derruba 1 Tomo para equipar nos atalhos [1–6].
                  </p>

                  {/* Barra atual [1..6] */}
                  <div className="grid grid-cols-6 gap-1">
                    {gameState.activeSkills.map((slot) => (
                      <div
                        key={`loadout_slot_${slot.slotIndex ?? slot.keyNumber}`}
                        className={`p-1.5 rounded border text-center flex flex-col items-center gap-0.5 ${
                          slot.isUnlocked
                            ? 'bg-purple-950/40 border-purple-500/70'
                            : 'bg-black/50 border-neutral-800 opacity-65'
                        }`}
                      >
                        <span className="text-[9px] font-mono text-amber-300 font-bold">[{slot.keyNumber}]</span>
                        <span className="text-sm leading-none">{slot.isUnlocked ? slot.icon : '—'}</span>
                        <span className="text-[8px] text-neutral-300 truncate max-w-full">
                          {slot.isUnlocked ? slot.name.split(' ')[0] : 'Vazio'}
                        </span>
                        {slot.isUnlocked && (
                          <button
                            onClick={() => {
                              const r = engineRef.current?.unequipBossSkill((slot.slotIndex ?? slot.keyNumber - 1));
                              if (r) showToast(r.message);
                            }}
                            className="text-[8px] text-rose-400 hover:text-rose-200 cursor-pointer"
                          >
                            Remover
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Catálogo de Tomos de Boss */}
                  <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                    {gameState.bossSkillLoadout.map((bs) => (
                      <div
                        key={bs.id}
                        className={`p-2 rounded border flex flex-col gap-1 ${
                          bs.isUnlocked
                            ? 'bg-neutral-950 border-purple-700/60'
                            : 'bg-neutral-950/60 border-neutral-800 opacity-65'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-sm">{bs.icon}</span>
                            <div className="min-w-0">
                              <span className="font-bold text-neutral-100 block truncate">{bs.name}</span>
                              <span className="text-[9px] text-neutral-400 block truncate">{bs.description}</span>
                            </div>
                          </div>
                          {bs.isUnlocked ? (
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700 shrink-0">
                              {bs.equippedSlot !== null ? `Slot [${bs.equippedSlot + 1}]` : 'Desbloqueada'}
                            </span>
                          ) : (
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-neutral-900 text-amber-300 border border-neutral-700 shrink-0">
                              Drop de Boss
                            </span>
                          )}
                        </div>
                        {bs.isUnlocked && (
                          <div className="flex items-center gap-1">
                            <span className="text-[9px] text-neutral-400 mr-1">Equipar em:</span>
                            {[0, 1, 2, 3, 4, 5].map((sIdx) => (
                              <button
                                key={`${bs.id}_eq_${sIdx}`}
                                onClick={() => {
                                  const r = engineRef.current?.equipBossSkill(bs.id, sIdx);
                                  if (r) showToast(r.message);
                                }}
                                className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold cursor-pointer border ${
                                  bs.equippedSlot === sIdx
                                    ? 'bg-purple-600 border-purple-400 text-white'
                                    : 'bg-neutral-900 border-neutral-700 text-neutral-300 hover:border-amber-400'
                                }`}
                              >
                                {sIdx + 1}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="px-5 py-2.5 bg-neutral-950 border-t border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-[10px] text-neutral-400">
              <span>
                Bônus Ativos: Vel {Math.round((gameState.skillTree.bonuses.moveSpeedMult - 1) * 100)}% · Carga +{gameState.skillTree.bonuses.carryWeightBonus}kg · Coleta +{Math.round(gameState.skillTree.bonuses.gatherExtraChance * 100)}% · Dano Skill +{Math.round((gameState.skillTree.bonuses.skillDamageMult - 1) * 100)}%
              </span>
              <button onClick={() => setActiveModal('none')} className="px-3 py-1 rounded rpg-button text-neutral-200 cursor-pointer text-xs">
                Fechar [Esc]
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Inicial de Seleção de Modo de Renderização (Patch 2.0 - Etapa 1) */}
      {showRenderModeModal && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-amber-500/80 rounded-xl p-6 max-w-md w-full shadow-2xl text-neutral-100 space-y-4">
            <div className="flex items-center gap-3 text-amber-400 border-b border-neutral-800 pb-3">
              <Layers className="w-6 h-6 text-amber-400" />
              <div>
                <h3 className="text-lg font-bold">Escolha o Modo de Renderização</h3>
                <span className="text-xs text-amber-300/80">Patch 2.0 — Arquitetura Híbrida 2D / 2.5D</span>
              </div>
            </div>
            <p className="text-sm text-neutral-300 leading-relaxed">
              Você pode alternar entre os modos a qualquer momento pelo menu sem perder seu progresso.
            </p>
            <div className="grid grid-cols-1 gap-2.5">
              <button
                onClick={() => {
                  setStoredRenderMode('2d');
                  setRenderMode('2d');
                  setShowRenderModeModal(false);
                }}
                className="w-full p-3 bg-neutral-950 hover:bg-neutral-800 border border-emerald-500/70 rounded-lg text-left transition cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-emerald-300 text-sm">Modo 2D (Canvas Clássico)</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700">Padrão Estável</span>
                </div>
                <p className="text-xs text-neutral-400 mt-1">
                  Renderizador Canvas 2D completo com todos os sistemas do Patch 1.0–1.6.
                </p>
              </button>
              <button
                onClick={() => {
                  setStoredRenderMode('2.5d');
                  setRenderMode('2.5d');
                  setShowRenderModeModal(false);
                }}
                className="w-full p-3 bg-neutral-950 hover:bg-neutral-800 border border-amber-500/60 rounded-lg text-left transition cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-300 text-sm">Modo 2.5D (Three.js — Etapa 2)</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-700">Câmera + Terreno 3D</span>
                </div>
                <p className="text-xs text-neutral-400 mt-1">
                  Câmera orthographic isométrica leve (~63°), iluminação dinâmica dia/noite, sombras e terreno 3D com elevação real (fallback automático para 2D se WebGL falhar).
                </p>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Patch 5.1 E.4: Saves antigos Top-Down são apagados automaticamente na inicialização */}

      {/* Menu de Pausa [ESC] & Configurações completas (Patch 4.0 - Etapa C) */}
      <PauseAndSettingsModal
        view={pauseModalView}
        onClosePause={closePauseMenu}
        onOpenSettings={() => setPauseModalView('settings')}
        onBackToPause={() => setPauseModalView('pause')}
        onSaveGame={async () => {
          if (!engineRef.current) return;
          if ((engineRef.current.player.dungeonFloor ?? 0) > 0) {
            showToast(t('pause.saveBlockedInWell'));
            return;
          }
          const res = engineRef.current.manualSave();
          showToast(res.message);
          if (res.success && authSession && activeSlotId) {
            setCloudSyncStatus('syncing');
            const cloudRes = await syncFullSessionToCloud(authSession, activeSlotId);
            setCloudSyncStatus(cloudRes.offlineSkipped ? 'offline' : cloudRes.synced ? 'synced' : 'idle');
          }
        }}
        canSaveInCurrentLocation={(gameState.dungeonFloor ?? 0) === 0}
        saveDisabledReason={t('pause.saveBlockedInWell')}
        onOpenLeaderboard={(tab) => {
          setPauseModalView('none');
          setLeaderboardTab(tab);
        }}
        cloudSyncStatus={cloudSyncStatus}
        onReturnToMainMenu={
          onReturnToMainMenu
            ? async () => {
                if (engineRef.current && (engineRef.current.player.dungeonFloor ?? 0) === 0) {
                  engineRef.current.manualSave();
                  if (authSession && activeSlotId) {
                    await syncFullSessionToCloud(authSession, activeSlotId).catch(() => {});
                  }
                }
                engineRef.current?.setPaused(false);
                setPauseModalView('none');
                onReturnToMainMenu();
              }
            : undefined
        }
        settings={gameSettings}
        onUpdateSettings={(patch) => updateGameSettings(patch)}
        onResetHudLayout={handleResetHudLayout}
        renderMode={renderMode}
        onChangeRenderMode={(nextMode) => {
          setStoredRenderMode(nextMode);
          setRenderMode(nextMode);
        }}
        render25dConfig={render25dConfig}
        onUpdateRender25dConfig={updateRender25dConfig}
        onReset25dCamera={() => {
          reset25dCamera();
          showToast('Câmera 2.5D restaurada (0° / 100%).');
        }}
        playerProfile={{
          name: engineRef.current?.player.name || 'Aventureiro',
          level: gameState.survival.level,
          appearance: engineRef.current?.player.appearance || DEFAULT_CHARACTER_APPEARANCE,
          playtimeSec: gameState.playtimeSec,
          deathCount: gameState.deathCount,
          favoriteFaction: gameState.favoriteFaction,
        }}
      />

      {achievementBanner && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 pointer-events-none">
          <div className="rpg-retro-panel border-amber-400 px-5 py-3 flex items-center gap-3 shadow-2xl">
            <span className="text-2xl leading-none">{achievementBanner.icon}</span>
            <div>
              <div className="font-pixel text-[10px] text-amber-300">
                {t('achievements.unlockedBanner')}
              </div>
              <div className="text-sm font-bold text-slate-100 mt-0.5">
                {t(achievementBanner.titleKey)} · +{achievementBanner.points}{' '}
                {t('achievements.points')}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Reutilizável de Seleção de Quantidade (Patch 5.2 - Etapa A.3) */}
      <QuantityModal
        isOpen={!!qtyPrompt}
        mode={qtyPrompt?.mode || 'drop'}
        itemName={qtyPrompt?.itemName || ''}
        maxQty={qtyPrompt?.maxQty || 1}
        unitPriceCopper={qtyPrompt?.unitPriceCopper || 0}
        unitWeight={qtyPrompt?.unitWeight || 0}
        maxAffordableQty={qtyPrompt?.maxAffordableQty}
        cannotPayReason={qtyPrompt?.cannotPayReason}
        onClose={() => setQtyPrompt(null)}
        onConfirm={(qty) => {
          if (!qtyPrompt || !engineRef.current) {
            setQtyPrompt(null);
            return;
          }
          if (qtyPrompt.mode === 'drop' && typeof qtyPrompt.slotIndex === 'number') {
            engineRef.current.discardInventoryItem(qtyPrompt.slotIndex, qty);
            setSelectedInvIndex(null);
          } else if (qtyPrompt.mode === 'sell' && typeof qtyPrompt.slotIndex === 'number') {
            if (qtyPrompt.merchantId) {
              const res = engineRef.current.sellToShop(qtyPrompt.merchantId, qtyPrompt.slotIndex, qty);
              showToast(res.message);
            } else {
              const res = engineRef.current.sellItem(qtyPrompt.slotIndex, qty);
              if (res.message) showToast(res.message);
              setSelectedInvIndex(null);
            }
          } else if (qtyPrompt.mode === 'buy' && qtyPrompt.merchantId) {
            const res = engineRef.current.buyFromShop(qtyPrompt.merchantId, qtyPrompt.itemId, qty);
            showToast(res.message);
          }
          setQtyPrompt(null);
        }}
      />

      {/* Patch 5.3 Etapa 3: Draft Roguelike de Level Up (3 Cartas) */}
      <LevelUpDraftModal
        draft={gameState.pendingLevelUpDraft}
        onSelectCard={(cardId) => {
          engineRef.current?.pickLevelUpDraftCard(cardId);
        }}
        onReroll={() => {
          engineRef.current?.rerollLevelUpDraft();
        }}
        reducedMotion={gameSettings.reducedMotion}
      />

      {/* Patch 5.4 Etapa 8 + Patch 5.5 Tarefa 16: O Grimório / Codex [J] */}
      <CodexModal
        isOpen={activeModal === 'codex'}
        onClose={() => setActiveModal('none')}
        initialTab={codexInitialTab}
        initialItemId={codexTargetItemId}
        merchants={gameState.merchants}
        renderItemIcon={getItemIcon}
        discoveredMobIds={discoveredMobIds}
      />

      {authSession && (
        <LeaderboardModal
          isOpen={leaderboardTab !== 'none'}
          initialTab={leaderboardTab === 'achievements' ? 'achievements' : 'ranking'}
          session={authSession}
          liveAchievements={gameState.achievements}
          onClose={() => {
            setLeaderboardTab('none');
            engineRef.current?.setPaused(false);
          }}
        />
      )}
    </div>
  );
}

type ScreenFlowState = 'loading' | 'cinematic' | 'auth' | 'menu' | 'slots' | 'creator' | 'playing';

export default function App({
  initialRenderMode = getStoredRenderMode(),
  initialHasChosenRenderMode = true,
}: {
  initialRenderMode?: RenderMode;
  initialHasChosenRenderMode?: boolean;
}) {
  const [screenFlow, setScreenFlow] = useState<ScreenFlowState>('loading');
  const [cinematicChapter, setCinematicChapter] = useState(0);
  const [authSession, setAuthSession] = useState<AuthSession | null>(() => getGuestSession());
  const [pendingCreateSlotId, setPendingCreateSlotId] = useState<SaveSlotId>('slot_1');
  const [activeSlotId, setActiveSlotId] = useState<SaveSlotId | null>(null);
  const authSessionRef = useRef<AuthSession | null>(authSession);
  const activeSlotRef = useRef<SaveSlotId | null>(activeSlotId);

  useEffect(() => {
    authSessionRef.current = authSession;
  }, [authSession]);

  useEffect(() => {
    activeSlotRef.current = activeSlotId;
  }, [activeSlotId]);

  useEffect(() => {
    SaveManager.onAfterSave = (payload) => {
      const curSession = authSessionRef.current;
      const curSlot = activeSlotRef.current;
      if (curSession && curSlot) {
        syncSlotAfterSave(curSession, curSlot, payload).catch(() => {});
      }
    };
    return () => {
      SaveManager.onAfterSave = undefined;
    };
  }, []);

  useEffect(() => {
    SaveManager.purgeOldTopDownSaves();
  }, []);

  useEffect(() => {
    const unsub = subscribeAuthState((session) => {
      setAuthSession(session);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (screenFlow === 'auth' && authSession) {
      setScreenFlow('menu');
    } else if ((screenFlow === 'slots' || screenFlow === 'creator') && !authSession) {
      setScreenFlow('auth');
    }
  }, [screenFlow, authSession]);

  if (screenFlow === 'playing') {
    return (
      <GameSessionView
        initialRenderMode={getStoredRenderMode() || initialRenderMode}
        initialHasChosenRenderMode={initialHasChosenRenderMode}
        authSession={authSession}
        activeSlotId={activeSlotId}
        onReturnToMainMenu={() => setScreenFlow('menu')}
      />
    );
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#06080f] select-none">
      {screenFlow !== 'loading' && (
        <ThreeMenuBackdrop
          mode={screenFlow === 'cinematic' ? 'cinematic' : 'menu'}
          chapterIndex={cinematicChapter}
        />
      )}

      {screenFlow === 'loading' && (
        <LoadingScreen onComplete={() => setScreenFlow('cinematic')} />
      )}

      {screenFlow === 'cinematic' && (
        <LoreCinematicScreen
          chapterIndex={cinematicChapter}
          onChapterChange={setCinematicChapter}
          onFinish={() => setScreenFlow(authSessionRef.current ? 'menu' : 'auth')}
        />
      )}

      {screenFlow === 'auth' && (
        <AuthScreen
          onAuthenticated={(session) => {
            setAuthSession(session);
            setScreenFlow('menu');
          }}
        />
      )}

      {screenFlow === 'menu' &&
        (authSession ? (
          <MainMenuScreen
            session={authSession}
            onPlay={() => setScreenFlow('slots')}
            onLoggedOut={() => {
              setAuthSession(null);
              setActiveSlotId(null);
              setScreenFlow('auth');
            }}
          />
        ) : (
          <AuthScreen
            onAuthenticated={(session) => {
              setAuthSession(session);
              setScreenFlow('menu');
            }}
          />
        ))}

      {screenFlow === 'slots' && authSession && (
        <SaveSlotsScreen
          session={authSession}
          onBackToMenu={() => setScreenFlow('menu')}
          onSelectExistingSlot={(slot) => {
            const result = activateSaveSlot(authSession, slot);
            if (!result.ok) {
              return result;
            }
            setActiveSlotId(slot.slotId);
            setScreenFlow('playing');
            return result;
          }}
          onCreateNewSlot={(slotId) => {
            setPendingCreateSlotId(slotId);
            setScreenFlow('creator');
          }}
        />
      )}

      {screenFlow === 'creator' && authSession && (
        <CharacterCreatorScreen
          slotId={pendingCreateSlotId}
          defaultName={authSession.displayName || 'Aldric'}
          onCancel={() => setScreenFlow('slots')}
          onConfirm={async (characterName, appearance) => {
            await createCharacterInSlot(
              authSession,
              pendingCreateSlotId,
              characterName,
              appearance
            );
            setActiveSlotId(pendingCreateSlotId);
            setScreenFlow('playing');
          }}
        />
      )}
    </div>
  );
}

