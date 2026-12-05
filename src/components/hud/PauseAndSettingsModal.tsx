/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * PauseAndSettingsModal.tsx - Menu de Pausa (ESC) e Modal completo de Configurações
 * (Áudio, Gráficos 2D/2.5D, Idioma e Acessibilidade/HUD).
 */

import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Play,
  Sliders,
  Save,
  Home,
  Volume2,
  VolumeX,
  Layers,
  Globe,
  Eye,
  Move,
  RotateCcw,
  Clock,
  Skull,
  Shield,
  X,
  Lock,
  Unlock,
  Trophy,
  Award,
  Cloud,
} from 'lucide-react';
import {
  CharacterAppearance,
  drawLayeredCharacterFrame,
} from '../../renderCommon/game/characterAppearance';
import {
  Render25DConfig,
  RenderMode,
} from '../../renderCommon/renderConfig';
import {
  SUPPORTED_LANGUAGES,
  SupportedLang,
  changeAppLanguage,
} from '../../i18n';
import {
  GameSettingsState,
  HudScalePreset,
  formatPlaytime,
} from '../../services/gameSettings';

export type PauseModalView = 'none' | 'pause' | 'settings';

interface PauseAndSettingsModalProps {
  view: PauseModalView;
  onClosePause: () => void;
  onOpenSettings: () => void;
  onBackToPause: () => void;
  onSaveGame: () => void;
  canSaveInCurrentLocation?: boolean;
  saveDisabledReason?: string;
  onReturnToMainMenu?: () => void;
  settings: GameSettingsState;
  onUpdateSettings: (patch: Partial<GameSettingsState>) => void;
  onResetHudLayout: () => void;
  renderMode: RenderMode;
  onChangeRenderMode: (mode: RenderMode) => void;
  render25dConfig: Render25DConfig;
  onUpdateRender25dConfig: (patch: Partial<Render25DConfig>) => void;
  onReset25dCamera: () => void;
  onOpenLeaderboard?: (tab: 'ranking' | 'achievements') => void;
  cloudSyncStatus?: 'idle' | 'syncing' | 'synced' | 'offline';
  playerProfile: {
    name: string;
    level: number;
    appearance: CharacterAppearance;
    playtimeSec: number;
    deathCount: number;
    favoriteFaction: {
      id: string;
      name: string;
      shortName: string;
      icon: string;
      reputation: number;
    } | null;
  };
}

export const PauseAndSettingsModal: React.FC<PauseAndSettingsModalProps> = ({
  view,
  onClosePause,
  onOpenSettings,
  onBackToPause,
  onSaveGame,
  canSaveInCurrentLocation = true,
  saveDisabledReason,
  onReturnToMainMenu,
  settings,
  onUpdateSettings,
  onResetHudLayout,
  renderMode,
  onChangeRenderMode,
  render25dConfig,
  onUpdateRender25dConfig,
  onReset25dCamera,
  onOpenLeaderboard,
  cloudSyncStatus = 'idle',
  playerProfile,
}) => {
  const { t, i18n } = useTranslation();
  const [settingsTab, setSettingsTab] = useState<'audio' | 'graphics' | 'accessibility'>('audio');
  const portraitCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (view !== 'pause') return;
    const canvas = portraitCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawLayeredCharacterFrame(ctx, 0, 0, playerProfile.appearance, 0, 0, {
      drawShadow: true,
      drawWeapon: true,
    });
  }, [view, playerProfile.appearance]);

  if (view === 'none') return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 font-ui">
      {view === 'pause' && (
        <div className="rpg-retro-panel max-w-md w-full p-6 space-y-5 text-slate-100">
          <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h2 className="font-pixel text-base text-amber-300">{t('pause.title')}</h2>
              <p className="text-xs text-slate-400 mt-1">{t('pause.subtitle')}</p>
            </div>
            <button
              type="button"
              onClick={onClosePause}
              className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              aria-label={t('pause.resume')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Perfil Resumido do Aventureiro (Tempo, Mortes, Facção Favorita) */}
          <div className="bg-[#080b12] border border-slate-800 p-3.5 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-[#0e1422] border border-amber-500/40 flex items-center justify-center shrink-0">
                <canvas
                  ref={portraitCanvasRef}
                  width={32}
                  height={32}
                  className="w-11 h-11 block [image-rendering:pixelated]"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-amber-200 truncate">
                  {playerProfile.name}
                </div>
                <div className="text-xs font-mono tabular-nums text-slate-400">
                  {t('hud.levelShort')} {playerProfile.level} · {renderMode.toUpperCase()}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-xs">
              <div className="space-y-0.5">
                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-cyan-400" />
                  <span className="truncate">{t('profile.playtime')}</span>
                </span>
                <div className="font-mono tabular-nums font-bold text-slate-100">
                  {formatPlaytime(playerProfile.playtimeSec)}
                </div>
              </div>

              <div className="space-y-0.5">
                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                  <Skull className="w-3 h-3 text-rose-400" />
                  <span className="truncate">{t('profile.deaths')}</span>
                </span>
                <div className="font-mono tabular-nums font-bold text-rose-300">
                  {playerProfile.deathCount}
                </div>
              </div>

              <div className="space-y-0.5 min-w-0">
                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                  <Shield className="w-3 h-3 text-amber-400" />
                  <span className="truncate">{t('profile.favoriteFaction')}</span>
                </span>
                <div
                  className="font-semibold text-amber-200 truncate"
                  title={playerProfile.favoriteFaction?.name || t('profile.none')}
                >
                  {playerProfile.favoriteFaction
                    ? `${playerProfile.favoriteFaction.icon} ${playerProfile.favoriteFaction.shortName}`
                    : t('profile.none')}
                </div>
              </div>
            </div>
          </div>

          {/* Ações do Menu de Pausa */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onClosePause}
              className="w-full rpg-retro-btn border-amber-500 px-4 py-3 flex items-center justify-center gap-2 text-amber-200 font-semibold text-sm cursor-pointer"
            >
              <Play className="w-4 h-4 text-amber-400" />
              <span>{t('pause.resume')}</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="w-full rpg-retro-btn px-4 py-2.5 flex items-center justify-center gap-2 text-slate-100 font-semibold text-sm cursor-pointer"
            >
              <Sliders className="w-4 h-4 text-cyan-400" />
              <span>{t('pause.settings')}</span>
            </button>

            <div className="space-y-1.5">
              <button
                type="button"
                disabled={!canSaveInCurrentLocation}
                onClick={canSaveInCurrentLocation ? onSaveGame : undefined}
                title={canSaveInCurrentLocation ? t('pause.save') : (saveDisabledReason || t('pause.saveBlockedInWell'))}
                className={`w-full rpg-retro-btn px-4 py-2.5 flex items-center justify-center gap-2 font-semibold text-sm ${
                  canSaveInCurrentLocation
                    ? 'border-emerald-600/70 text-emerald-200 cursor-pointer'
                    : 'border-slate-700/70 bg-slate-900/70 text-slate-500 opacity-55 cursor-not-allowed'
                }`}
              >
                {canSaveInCurrentLocation ? (
                  <Save className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Lock className="w-4 h-4 text-slate-500" />
                )}
                <span>{t('pause.save')}</span>
              </button>
              {!canSaveInCurrentLocation && (
                <div className="w-full px-3 py-1.5 bg-amber-950/50 border border-amber-700/60 text-amber-200 text-[11px] text-center font-semibold">
                  {saveDisabledReason || t('pause.saveBlockedInWell')}
                </div>
              )}
            </div>

            {onOpenLeaderboard && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onOpenLeaderboard('ranking')}
                  className="rpg-retro-btn px-3 py-2 flex items-center justify-center gap-1.5 text-amber-200 font-semibold text-xs cursor-pointer"
                >
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  <span className="truncate">{t('leaderboard.tabRanking')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenLeaderboard('achievements')}
                  className="rpg-retro-btn px-3 py-2 flex items-center justify-center gap-1.5 text-cyan-200 font-semibold text-xs cursor-pointer"
                >
                  <Award className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="truncate">{t('leaderboard.tabAchievements')}</span>
                </button>
              </div>
            )}

            {onReturnToMainMenu && (
              <button
                type="button"
                onClick={onReturnToMainMenu}
                className="w-full rpg-retro-btn border-rose-700/70 px-4 py-2.5 flex items-center justify-center gap-2 text-rose-200 font-semibold text-sm cursor-pointer"
              >
                <Home className="w-4 h-4 text-rose-400" />
                <span>{t('pause.mainMenu')}</span>
              </button>
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
            <span className="flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5 text-cyan-400" />
              <span>
                {cloudSyncStatus === 'syncing'
                  ? t('cloud.syncing')
                  : cloudSyncStatus === 'synced'
                  ? t('cloud.syncedOk')
                  : cloudSyncStatus === 'offline'
                  ? t('cloud.offlineMode')
                  : t('cloud.autoSyncLabel')}
              </span>
            </span>
          </div>

          <p className="text-center text-[11px] text-slate-500">
            {t('pause.escHint')}
          </p>
        </div>
      )}

      {view === 'settings' && (
        <div className="rpg-retro-panel max-w-xl w-full p-6 space-y-5 text-slate-100 max-h-[90vh] flex flex-col">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 shrink-0">
            <h2 className="font-pixel text-sm text-amber-300 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-cyan-400" />
              <span>{t('settings.title')}</span>
            </h2>
            <button
              type="button"
              onClick={onBackToPause}
              className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              aria-label={t('menu.close')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Abas de Configuração */}
          <div className="grid grid-cols-3 gap-2 shrink-0">
            {(
              [
                { id: 'audio', label: t('settings.tabAudio'), icon: Volume2 },
                { id: 'graphics', label: t('settings.tabGraphics'), icon: Layers },
                { id: 'accessibility', label: t('settings.tabAccessibility'), icon: Eye },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = settingsTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSettingsTab(tab.id)}
                  className={`px-3 py-2 text-xs font-semibold border flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-[#080b12] border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Conteúdo da Aba */}
          <div className="overflow-y-auto space-y-4 pr-1 text-sm">
            {settingsTab === 'audio' && (
              <div className="space-y-4">
                <div className="p-3.5 bg-[#080b12] border border-slate-800 flex items-center justify-between gap-4">
                  <span className="flex items-center gap-2 text-slate-200">
                    {settings.isMuted ? (
                      <VolumeX className="w-4 h-4 text-rose-400" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-emerald-400" />
                    )}
                    <span>{t('settings.muteAudio')}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ isMuted: !settings.isMuted })}
                    className={`px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
                      settings.isMuted
                        ? 'bg-rose-950/60 border-rose-500 text-rose-200'
                        : 'bg-emerald-950/50 border-emerald-500 text-emerald-200'
                    }`}
                  >
                    {settings.isMuted ? t('menu.muted') : t('menu.unmuted')}
                  </button>
                </div>

                <div className="p-3.5 bg-[#080b12] border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">{t('settings.masterVolume')}</span>
                    <span className="font-mono tabular-nums text-amber-300 font-bold">
                      {settings.masterVolume}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={settings.masterVolume}
                    onChange={(e) =>
                      onUpdateSettings({
                        masterVolume: Number(e.target.value),
                        isMuted: Number(e.target.value) === 0 ? true : settings.isMuted,
                      })
                    }
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>
              </div>
            )}

            {settingsTab === 'graphics' && (
              <div className="space-y-4">
                <div className="p-3.5 bg-[#080b12] border border-slate-800 flex items-center justify-between gap-4">
                  <span className="flex items-center gap-2 text-slate-200">
                    <Layers className="w-4 h-4 text-amber-400" />
                    <span>{t('settings.renderMode')}</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    {(['2d', '2.5d'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onChangeRenderMode(mode)}
                        className={`px-3 py-1.5 text-xs font-mono font-bold border cursor-pointer ${
                          renderMode === mode
                            ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                            : 'bg-[#0c111d] border-slate-700 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {mode.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                {renderMode === '2.5d' && (
                  <>
                    <div className="p-3.5 bg-[#080b12] border border-slate-800 flex items-center justify-between gap-4">
                      <span className="text-slate-200">{t('settings.distance25d')}</span>
                      <div className="flex items-center gap-1.5">
                        {[
                          { r: 1, label: t('settings.distShort') },
                          { r: 2, label: t('settings.distMedium') },
                          { r: 3, label: t('settings.distLong') },
                        ].map((opt) => (
                          <button
                            key={opt.r}
                            type="button"
                            onClick={() => onUpdateRender25dConfig({ sectorRadius: opt.r })}
                            className={`px-2.5 py-1 text-xs font-mono border cursor-pointer ${
                              render25dConfig.sectorRadius === opt.r
                                ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-bold'
                                : 'bg-[#0c111d] border-slate-700 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateRender25dConfig({ shadowsEnabled: !render25dConfig.shadowsEnabled })
                        }
                        className={`p-3 border text-left space-y-1 cursor-pointer ${
                          render25dConfig.shadowsEnabled
                            ? 'bg-emerald-950/40 border-emerald-600/80 text-emerald-200'
                            : 'bg-[#080b12] border-slate-800 text-slate-400'
                        }`}
                      >
                        <div className="text-xs font-semibold">{t('settings.shadows25d')}</div>
                        <div className="font-mono text-xs">
                          {render25dConfig.shadowsEnabled
                            ? t('settings.enabled')
                            : t('settings.disabled')}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateRender25dConfig({ bloomEnabled: !render25dConfig.bloomEnabled })
                        }
                        className={`p-3 border text-left space-y-1 cursor-pointer ${
                          render25dConfig.bloomEnabled
                            ? 'bg-amber-950/40 border-amber-500/80 text-amber-200'
                            : 'bg-[#080b12] border-slate-800 text-slate-400'
                        }`}
                      >
                        <div className="text-xs font-semibold">{t('settings.bloom25d')}</div>
                        <div className="font-mono text-xs">
                          {render25dConfig.bloomEnabled
                            ? t('settings.enabled')
                            : t('settings.disabled')}
                        </div>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={onReset25dCamera}
                      className="w-full rpg-retro-btn px-4 py-2 text-xs font-semibold text-slate-200 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                      <span>{t('settings.resetCamera')}</span>
                    </button>
                  </>
                )}
              </div>
            )}

            {settingsTab === 'accessibility' && (
              <div className="space-y-3.5">
                <div className="p-3.5 bg-[#080b12] border border-slate-800 flex items-center justify-between gap-4">
                  <span className="flex items-center gap-2 text-slate-200">
                    <Globe className="w-4 h-4 text-cyan-400" />
                    <span>{t('settings.language')}</span>
                  </span>
                  <select
                    value={i18n.language}
                    onChange={(e) => changeAppLanguage(e.target.value as SupportedLang)}
                    className="bg-[#0c111d] border border-slate-700 px-3 py-1.5 text-xs text-slate-100 cursor-pointer"
                  >
                    {SUPPORTED_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="p-3.5 bg-[#080b12] border border-slate-800 flex items-center justify-between gap-4">
                  <span className="text-slate-200">{t('settings.hudScale')}</span>
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        { id: 'compact', label: t('settings.scaleCompact') },
                        { id: 'normal', label: t('settings.scaleNormal') },
                        { id: 'large', label: t('settings.scaleLarge') },
                      ] as Array<{ id: HudScalePreset; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateSettings({ hudScale: opt.id })}
                        className={`px-2.5 py-1 text-xs border cursor-pointer ${
                          settings.hudScale === opt.id
                            ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-bold'
                            : 'bg-[#0c111d] border-slate-700 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3.5 bg-[#080b12] border border-slate-800 flex items-center justify-between gap-4">
                  <span className="flex items-center gap-2 text-slate-200">
                    <Move className="w-4 h-4 text-amber-400" />
                    <span>{t('settings.hudMovable')}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ hudLocked: !settings.hudLocked })}
                    className={`px-3 py-1.5 text-xs font-semibold border flex items-center gap-1.5 cursor-pointer ${
                      !settings.hudLocked
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#0c111d] border-slate-700 text-slate-300'
                    }`}
                  >
                    {settings.hudLocked ? (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>{t('settings.disabled')}</span>
                      </>
                    ) : (
                      <>
                        <Unlock className="w-3.5 h-3.5" />
                        <span>{t('settings.enabled')}</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ highContrastHud: !settings.highContrastHud })
                    }
                    className={`p-3 border text-left space-y-1 cursor-pointer ${
                      settings.highContrastHud
                        ? 'bg-amber-950/40 border-amber-400 text-amber-100'
                        : 'bg-[#080b12] border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="text-xs font-semibold">{t('settings.highContrast')}</div>
                    <div className="font-mono text-xs">
                      {settings.highContrastHud
                        ? t('settings.enabled')
                        : t('settings.disabled')}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ reducedMotion: !settings.reducedMotion })
                    }
                    className={`p-3 border text-left space-y-1 cursor-pointer ${
                      settings.reducedMotion
                        ? 'bg-cyan-950/40 border-cyan-500 text-cyan-200'
                        : 'bg-[#080b12] border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="text-xs font-semibold">{t('settings.reducedMotion')}</div>
                    <div className="font-mono text-xs">
                      {settings.reducedMotion ? t('settings.enabled') : t('settings.disabled')}
                    </div>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onResetHudLayout}
                  className="w-full rpg-retro-btn px-4 py-2 text-xs font-semibold text-amber-200 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                  <span>{t('settings.resetHudLayout')}</span>
                </button>
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-slate-800 flex justify-end shrink-0">
            <button
              type="button"
              onClick={onBackToPause}
              className="rpg-retro-btn border-amber-500 px-5 py-2 text-xs font-semibold text-amber-200 cursor-pointer"
            >
              {t('menu.close')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
