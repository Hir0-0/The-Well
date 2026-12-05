/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * MainMenuScreen.tsx - Menu Principal do jogo (Etapa A.5).
 * Botões Jogar, Leaderboard, Config, Sair + Usuário logado + Verificação de Atualização no Firestore.
 */

import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Play,
  Trophy,
  Sliders,
  LogOut,
  DownloadCloud,
  User,
  Wifi,
  WifiOff,
  Volume2,
  VolumeX,
  Layers,
  Globe,
  X,
  RefreshCw,
  Bug,
} from 'lucide-react';
import {
  APP_VERSION,
  AuthSession,
  VersionUpdateStatus,
  checkAppVersionUpdate,
  logoutUser,
} from '../../services/auth';
import {
  RenderMode,
  getStoredRenderMode,
  setStoredRenderMode,
} from '../../renderCommon/renderConfig';
import { SoundManager } from '../../renderCommon/game/audio';
import {
  applyStoredAudioSettings,
  saveGameSettings,
} from '../../services/gameSettings';
import {
  SUPPORTED_LANGUAGES,
  SupportedLang,
  changeAppLanguage,
} from '../../i18n';
import { LeaderboardModal } from './LeaderboardModal';
import { BugReportModal } from './BugReportModal';

interface MainMenuScreenProps {
  session: AuthSession;
  onPlay: () => void;
  onLoggedOut: () => void;
}

export const MainMenuScreen: React.FC<MainMenuScreenProps> = ({
  session,
  onPlay,
  onLoggedOut,
}) => {
  const { t, i18n } = useTranslation();
  const [updateStatus, setUpdateStatus] = useState<VersionUpdateStatus | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [showLeaderboardModal, setShowLeaderboardModal] = useState(false);
  const [showBugReportModal, setShowBugReportModal] = useState(false);
  const [renderMode, setRenderMode] = useState<RenderMode>(() => getStoredRenderMode());
  const [isMuted, setIsMuted] = useState(() => applyStoredAudioSettings().isMuted);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    let active = true;
    checkAppVersionUpdate().then((status) => {
      if (active) setUpdateStatus(status);
    });
    return () => {
      active = false;
    };
  }, [isOnline]);

  const handleLogout = async () => {
    await logoutUser();
    onLoggedOut();
  };

  const handleToggleAudio = () => {
    const nextMuted = SoundManager.toggleMute();
    saveGameSettings({ isMuted: nextMuted });
    setIsMuted(nextMuted);
  };

  const handleSelectRenderMode = (mode: RenderMode) => {
    setStoredRenderMode(mode);
    setRenderMode(mode);
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 font-ui">
      <div
        className="fixed inset-0 bg-gradient-to-r from-[#05070d]/88 via-[#05070d]/42 to-transparent pointer-events-none"
        aria-hidden="true"
      />

      {/* Top status bar */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 px-3.5 py-2 bg-[#0c101b]/95 border border-slate-700 text-xs">
          <User className="w-4 h-4 text-amber-400 shrink-0" />
          <div className="flex items-center gap-2">
            <span className="text-slate-400">{t('menu.loggedAs')}:</span>
            <span className="font-semibold text-amber-200">{session.displayName}</span>
            {session.mode === 'guest' && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-cyan-300">{t('menu.guestTag')}</span>
              </>
            )}
          </div>
          <span aria-hidden="true" className="text-slate-700">|</span>
          <span className="flex items-center gap-1.5 text-slate-300">
            {isOnline ? (
              <>
                <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                <span>{t('menu.online')}</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                <span>{t('menu.offline')}</span>
              </>
            )}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {updateStatus?.hasUpdate && (
            <button
              type="button"
              onClick={() => setShowUpdateModal(true)}
              className="rpg-retro-btn border-cyan-400 px-3.5 py-2 text-xs font-semibold text-cyan-200 flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <DownloadCloud className="w-4 h-4 text-cyan-300" />
              <span>{t('menu.updateAvailable')} (v{updateStatus.latestVersion})</span>
            </button>
          )}
          <span className="font-mono tabular-nums text-xs text-slate-400">
            v{APP_VERSION}
          </span>
        </div>
      </header>

      {/* Main Left-Anchored Menu Column */}
      <main className="relative z-10 max-w-md w-full my-auto space-y-7">
        <div className="space-y-3">
          <p className="text-xs tracking-[0.22em] text-amber-400 uppercase font-semibold">
            {t('game.subtitle')}
          </p>
          <h1 className="font-pixel text-2xl sm:text-3xl text-amber-300 leading-relaxed drop-shadow-[0_4px_20px_rgba(0,0,0,0.95)]">
            {t('game.title')}
          </h1>
        </div>

        <nav className="rpg-retro-panel p-4 space-y-2.5" aria-label="Main Menu">
          <button
            type="button"
            onClick={onPlay}
            className="w-full rpg-retro-btn border-amber-500 px-5 py-3.5 text-left flex items-center justify-between text-amber-200 font-semibold text-base cursor-pointer"
          >
            <span className="flex items-center gap-3">
              <Play className="w-5 h-5 text-amber-400" />
              <span className="font-pixel text-xs sm:text-sm">{t('menu.play')}</span>
            </span>
            <span className="font-mono text-xs text-amber-400/90">{renderMode.toUpperCase()}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowLeaderboardModal(true)}
            className="w-full rpg-retro-btn px-5 py-3 text-left flex items-center gap-3 text-slate-100 text-sm font-semibold cursor-pointer"
          >
            <Trophy className="w-4 h-4 text-amber-400" />
            <span>{t('menu.leaderboard')}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowConfigModal(true)}
            className="w-full rpg-retro-btn px-5 py-3 text-left flex items-center gap-3 text-slate-100 text-sm font-semibold cursor-pointer"
          >
            <Sliders className="w-4 h-4 text-cyan-400" />
            <span>{t('menu.settings')}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowBugReportModal(true)}
            className="w-full rpg-retro-btn px-5 py-3 text-left flex items-center gap-3 text-amber-100 text-sm font-semibold cursor-pointer"
          >
            <Bug className="w-4 h-4 text-amber-400" />
            <span>{t('menu.reportBug', 'Reportar Bug')}</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full rpg-retro-btn px-5 py-3 text-left flex items-center gap-3 text-rose-200 text-sm font-semibold cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-rose-400" />
            <span>{t('menu.logout')}</span>
          </button>
        </nav>
      </main>

      <footer className="relative z-10 text-xs text-slate-500">
        <span>Tibia Survival 2.5D · O Poço</span>
      </footer>

      {/* Modal de Configurações */}
      {showConfigModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="rpg-retro-panel max-w-md w-full p-6 space-y-5 text-slate-100">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-pixel text-sm text-amber-300">{t('menu.settings')}</h3>
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
                aria-label={t('menu.close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-sm">
              <div className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-2 text-slate-200">
                  <Layers className="w-4 h-4 text-amber-400" />
                  <span>{t('menu.renderMode')}</span>
                </span>
                <div className="flex items-center gap-1.5">
                  {(['2d', '2.5d'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => handleSelectRenderMode(mode)}
                      className={`px-3 py-1.5 text-xs font-mono font-bold border cursor-pointer ${
                        renderMode === mode
                          ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                          : 'bg-[#080b12] border-slate-700 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {mode.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-2 text-slate-200">
                  <Globe className="w-4 h-4 text-cyan-400" />
                  <span>{t('menu.language')}</span>
                </span>
                <select
                  value={i18n.language}
                  onChange={(e) => changeAppLanguage(e.target.value as SupportedLang)}
                  className="bg-[#080b12] border border-slate-700 px-3 py-1.5 text-xs text-slate-100 cursor-pointer"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-2 text-slate-200">
                  {isMuted ? (
                    <VolumeX className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-emerald-400" />
                  )}
                  <span>{t('menu.audio')}</span>
                </span>
                <button
                  type="button"
                  onClick={handleToggleAudio}
                  className="rpg-retro-btn px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  {isMuted ? t('menu.muted') : t('menu.unmuted')}
                </button>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="rpg-retro-btn px-4 py-2 text-xs font-semibold text-amber-200 cursor-pointer"
              >
                {t('menu.close')}
              </button>
            </div>
          </div>
        </div>
      )}

      <LeaderboardModal
        isOpen={showLeaderboardModal}
        session={session}
        onClose={() => setShowLeaderboardModal(false)}
      />

      <BugReportModal
        isOpen={showBugReportModal}
        session={session}
        onClose={() => setShowBugReportModal(false)}
      />

      {/* Modal Atualização Disponível */}
      {showUpdateModal && updateStatus && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="rpg-retro-panel max-w-md w-full p-6 space-y-4 text-slate-100">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-pixel text-sm text-cyan-300">{t('menu.updateTitle')}</h3>
              <button
                type="button"
                onClick={() => setShowUpdateModal(false)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs font-mono tabular-nums text-slate-300">
              <p>{t('menu.updateCurrent')}: v{updateStatus.currentVersion}</p>
              <p className="text-cyan-300">{t('menu.updateLatest')}: v{updateStatus.latestVersion}</p>
            </div>
            {updateStatus.releaseNotes && (
              <p className="text-xs text-slate-300 bg-[#070a12] p-3 border border-slate-800 leading-relaxed">
                {updateStatus.releaseNotes}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowUpdateModal(false)}
                className="rpg-retro-btn px-4 py-2 text-xs cursor-pointer"
              >
                {t('menu.close')}
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rpg-retro-btn border-cyan-400 px-4 py-2 text-xs font-semibold text-cyan-200 flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t('menu.reloadUpdate')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
