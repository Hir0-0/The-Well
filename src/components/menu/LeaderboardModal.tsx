/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * LeaderboardModal.tsx - Ranking Global, Seasons e Catálogo de Conquistas (Etapa D.1 & D.2).
 * Acessível tanto pelo Menu Principal quanto in-game pela HUD/Menu de Pausa.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  Trophy,
  Award,
  RefreshCw,
  Clock,
  WifiOff,
  X,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import {
  CharacterAppearance,
  DEFAULT_CHARACTER_APPEARANCE,
  drawLayeredCharacterFrame,
} from '../../renderCommon/game/characterAppearance';
import {
  AchievementManager,
  AchievementSnapshot,
} from '../../renderCommon/game/achievements';
import type { AuthSession } from '../../services/auth';
import {
  LeaderboardEntry,
  LeaderboardSortKey,
  SeasonDefinition,
  fetchLeaderboardEntries,
  formatSeasonCountdown,
  getAvailableSeasons,
} from '../../services/leaderboard';
import { SAVE_SLOT_IDS, getSlotStorageKey } from '../../services/saveSlots';
import type { GameSaveData } from '../../renderCommon/game/saveManager';
import { walletToCopper } from '../../renderCommon/game/data/economy';
import { WORLD_CONFIG } from '../../renderCommon/game/data/worldConfig';

interface LeaderboardModalProps {
  isOpen: boolean;
  initialTab?: 'ranking' | 'achievements';
  session: AuthSession;
  liveAchievements?: AchievementSnapshot | null;
  onClose: () => void;
}

function MiniSpriteAvatar({ appearance }: { appearance: CharacterAppearance }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 32, 32);
    drawLayeredCharacterFrame(ctx, 0, 0, appearance, 0, 0, {
      drawShadow: true,
      drawWeapon: false,
    });
  }, [appearance]);

  return (
    <canvas
      ref={canvasRef}
      width={32}
      height={32}
      className="w-8 h-8 bg-[#070a12] border border-slate-700 shrink-0 [image-rendering:pixelated]"
    />
  );
}

function buildAchievementsFromLocalSlots(session: AuthSession): AchievementSnapshot {
  const manager = new AchievementManager();
  let bestLevel = 1;
  let bestDays = 1;
  let bestFloor = 0;
  let bestMoney = 0;

  if (typeof localStorage !== 'undefined') {
    for (const slotId of SAVE_SLOT_IDS) {
      const raw = localStorage.getItem(getSlotStorageKey(session.uid, slotId));
      if (!raw) continue;
      try {
        const save = JSON.parse(raw) as GameSaveData;
        if (!save || !save.player) continue;
        bestLevel = Math.max(bestLevel, save.player.survival?.level ?? 1);
        const totalSec = save.world?.totalTimeSec ?? save.world?.worldTimeSec ?? 60;
        bestDays = Math.max(bestDays, Math.floor(totalSec / WORLD_CONFIG.cycleDurationSec) + 1);
        bestFloor = Math.max(bestFloor, save.player.dungeonFloor ?? 0);
        const copper =
          (save.player.wallet ? walletToCopper(save.player.wallet) : 0) +
          (save.player.bankBalanceCopper ?? 0);
        bestMoney = Math.max(bestMoney, copper);

        if (save.achievements) {
          const temp = new AchievementManager();
          temp.deserialize(save.achievements);
          for (const id of temp.unlockedIds) {
            manager.unlockedIds.add(id);
            if (temp.unlockedAt[id] && !manager.unlockedAt[id]) {
              manager.unlockedAt[id] = temp.unlockedAt[id];
            }
          }
          manager.stats.maxWellFloor = Math.max(manager.stats.maxWellFloor, temp.stats.maxWellFloor);
          manager.stats.lootSlimesKilled = Math.max(manager.stats.lootSlimesKilled, temp.stats.lootSlimesKilled);
          manager.stats.bossesKilled = Math.max(manager.stats.bossesKilled, temp.stats.bossesKilled);
          manager.stats.mobsKilled = Math.max(manager.stats.mobsKilled, temp.stats.mobsKilled);
          manager.stats.questsCompleted = Math.max(manager.stats.questsCompleted, temp.stats.questsCompleted);
        }
      } catch {
        // Ignore invalid local payload
      }
    }
  }

  manager.evaluate({
    level: bestLevel,
    daysSurvived: bestDays,
    dungeonFloor: bestFloor,
    moneyCopper: bestMoney,
  });

  return manager.toSnapshot({
    level: bestLevel,
    daysSurvived: bestDays,
    dungeonFloor: bestFloor,
    moneyCopper: bestMoney,
  });
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  isOpen,
  initialTab = 'ranking',
  session,
  liveAchievements,
  onClose,
}) => {
  const { t } = useTranslation();
  const seasons = useMemo(() => getAvailableSeasons(), []);
  const [activeTab, setActiveTab] = useState<'ranking' | 'achievements'>(initialTab);
  const [selectedSeasonId, setSelectedSeasonId] = useState<string>(seasons[0].id);
  const [sortBy, setSortBy] = useState<LeaderboardSortKey>('score');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [fromCache, setFromCache] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const loadReqIdRef = useRef(0);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  const loadRanking = async () => {
    const reqId = ++loadReqIdRef.current;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchLeaderboardEntries(selectedSeasonId, sortBy, 50);
      if (reqId !== loadReqIdRef.current) return;
      setEntries(res.entries);
      setFromCache(res.fromCache);
    } catch (err) {
      if (reqId !== loadReqIdRef.current) return;
      const raw = err instanceof Error ? err.message.trim() : '';
      const friendly =
        raw && !raw.startsWith('{') && !raw.includes('"authInfo"')
          ? raw
          : 'Não foi possível carregar o ranking agora. Tente atualizar novamente.';
      setErrorMsg(friendly);
    } finally {
      if (reqId === loadReqIdRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (isOpen && activeTab === 'ranking') {
      loadRanking();
    }
    return () => {
      loadReqIdRef.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, activeTab, selectedSeasonId, sortBy]);

  const achievementSnapshot = useMemo(() => {
    if (liveAchievements) return liveAchievements;
    return buildAchievementsFromLocalSlots(session);
  }, [liveAchievements, session, isOpen]);

  if (!isOpen) return null;

  const activeSeasonObj: SeasonDefinition =
    seasons.find((s) => s.id === selectedSeasonId) || seasons[0];

  const myBestRankIndex = entries.findIndex((e) => e.ownerUid === session.uid);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-5 font-ui">
      <div className="rpg-retro-panel max-w-4xl w-full max-h-[90vh] flex flex-col text-slate-100 overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-[#090d16]">
          <div className="flex items-center gap-3">
            <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h2 className="font-pixel text-sm sm:text-base text-amber-300">
                {t('leaderboard.title')}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {activeSeasonObj.title}
                <span aria-hidden="true"> · </span>
                {activeSeasonObj.isActive
                  ? `${t('leaderboard.endsIn')}: ${formatSeasonCountdown(activeSeasonObj, nowMs)}`
                  : t('leaderboard.pastSeason')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
            aria-label={t('menu.close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 sm:px-5 pt-3 border-b border-slate-800 flex items-center justify-between gap-3 bg-[#080b12]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('ranking')}
              className={`px-4 py-2 text-xs font-semibold border-b-2 flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                activeTab === 'ranking'
                  ? 'border-amber-400 text-amber-200'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span>{t('leaderboard.tabRanking')}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('achievements')}
              className={`px-4 py-2 text-xs font-semibold border-b-2 flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                activeTab === 'achievements'
                  ? 'border-amber-400 text-amber-200'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Award className="w-3.5 h-3.5 text-cyan-400" />
              <span>
                {t('leaderboard.tabAchievements')} ({achievementSnapshot.unlockedCount}/
                {achievementSnapshot.totalCount})
              </span>
            </button>
          </div>

          {activeTab === 'ranking' && myBestRankIndex >= 0 && (
            <span className="text-xs font-mono tabular-nums text-amber-300 hidden sm:inline">
              {t('leaderboard.yourBest')}: #{myBestRankIndex + 1} · {entries[myBestRankIndex].score} pts
            </span>
          )}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {activeTab === 'ranking' ? (
            <>
              {/* Filters Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#080b12] border border-slate-800 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-xs text-slate-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    <span>{t('leaderboard.seasonLabel')}:</span>
                  </label>
                  <select
                    value={selectedSeasonId}
                    onChange={(e) => setSelectedSeasonId(e.target.value)}
                    className="bg-[#0e1422] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100 cursor-pointer"
                  >
                    {seasons.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} ({s.isActive ? t('leaderboard.activeSeason') : t('leaderboard.pastSeason')})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { key: 'score', label: t('leaderboard.sortScore') },
                      { key: 'maxFloor', label: t('leaderboard.sortFloor') },
                      { key: 'daysSurvived', label: t('leaderboard.sortDays') },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setSortBy(opt.key)}
                      className={`px-3 py-1.5 text-xs border cursor-pointer whitespace-nowrap ${
                        sortBy === opt.key
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-semibold'
                          : 'bg-[#0e1422] border-slate-700 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={loadRanking}
                    disabled={loading}
                    className="rpg-retro-btn px-3 py-1.5 text-xs text-cyan-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    <span>{t('leaderboard.refresh')}</span>
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start justify-between gap-2 text-xs text-rose-100 bg-rose-950/60 border border-rose-600/70 px-3 py-2.5"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setErrorMsg(null)}
                    aria-label={t('menu.close')}
                    className="text-rose-300 hover:text-rose-100 cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {fromCache && (
                <div className="flex items-center gap-2 text-xs text-amber-200 bg-amber-950/30 border border-amber-700/50 px-3 py-2">
                  <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{t('leaderboard.offlineNotice')}</span>
                </div>
              )}

              {loading ? (
                <div className="py-12 text-center text-sm text-slate-400">
                  {t('leaderboard.loading')}
                </div>
              ) : entries.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-400 bg-[#080b12] border border-slate-800">
                  {t('leaderboard.empty')}
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-800 bg-[#080b12]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 bg-[#0b101b] text-slate-400">
                        <th className="py-2.5 px-3 font-semibold">{t('leaderboard.colRank')}</th>
                        <th className="py-2.5 px-3 font-semibold">{t('leaderboard.colPlayer')}</th>
                        <th className="py-2.5 px-3 font-semibold text-right">{t('leaderboard.colFloor')}</th>
                        <th className="py-2.5 px-3 font-semibold text-right">{t('leaderboard.colDays')}</th>
                        <th className="py-2.5 px-3 font-semibold text-right">{t('leaderboard.colLevel')}</th>
                        <th className="py-2.5 px-3 font-semibold text-right">{t('leaderboard.colScore')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entries.map((entry, idx) => {
                        const rank = idx + 1;
                        const isSelf = entry.ownerUid === session.uid;
                        const rankColor =
                          rank === 1
                            ? 'text-amber-300 font-bold'
                            : rank === 2
                            ? 'text-slate-200 font-bold'
                            : rank === 3
                            ? 'text-orange-300 font-bold'
                            : 'text-slate-400';

                        return (
                          <tr
                            key={entry.entryId}
                            className={`border-b border-slate-800/70 ${
                              isSelf ? 'bg-amber-500/10' : 'hover:bg-slate-900/50'
                            }`}
                          >
                            <td className={`py-2.5 px-3 font-mono tabular-nums ${rankColor}`}>
                              #{rank}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <MiniSpriteAvatar
                                  appearance={entry.appearance || DEFAULT_CHARACTER_APPEARANCE}
                                />
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-100 truncate">
                                    {entry.characterName}
                                    {isSelf && (
                                      <span className="text-amber-300 text-[11px] ml-1.5">
                                        ({t('leaderboard.youTag')})
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-slate-400 truncate">
                                    {entry.displayName}
                                    <span aria-hidden="true"> · </span>
                                    {entry.achievementsCount}/12 🏆
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-purple-300">
                              {entry.maxFloor}/100
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-200">
                              {entry.daysSurvived}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-cyan-300">
                              {entry.level}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-amber-300">
                              {entry.score.toLocaleString()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : (
            /* Tab Conquistas */
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-[#080b12] border border-slate-800 p-3 text-xs">
                <span className="text-slate-300">
                  {t('achievements.unlockedCount')}:{' '}
                  <strong className="text-amber-300 font-mono tabular-nums">
                    {achievementSnapshot.unlockedCount} / {achievementSnapshot.totalCount}
                  </strong>
                </span>
                <span className="font-mono tabular-nums text-slate-400">
                  Bosses: {achievementSnapshot.stats.bossesKilled} · Slimes:{' '}
                  {achievementSnapshot.stats.lootSlimesKilled} · O Poço:{' '}
                  {achievementSnapshot.stats.maxWellFloor}/100
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {achievementSnapshot.entries.map(({ def, unlocked, unlockedAt, currentValue }) => {
                  const pct = Math.min(100, Math.round((currentValue / def.target) * 100));
                  return (
                    <div
                      key={def.id}
                      className={`p-3.5 border space-y-2 ${
                        unlocked
                          ? 'bg-[#0f1626] border-amber-500/60'
                          : 'bg-[#080b12] border-slate-800 opacity-85'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span className="text-xl leading-none shrink-0 mt-0.5">{def.icon}</span>
                          <div className="min-w-0">
                            <h3
                              className={`text-xs font-bold truncate ${
                                unlocked ? 'text-amber-200' : 'text-slate-300'
                              }`}
                            >
                              {t(def.titleKey)}
                            </h3>
                            <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                              {t(def.descKey)}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 flex items-center gap-1 text-[11px] font-mono tabular-nums">
                          {unlocked ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-slate-500" />
                          )}
                          <span className={unlocked ? 'text-amber-300' : 'text-slate-500'}>
                            +{def.points} {t('achievements.points')}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="w-full h-1.5 bg-[#05070d] border border-slate-800 overflow-hidden">
                          <div
                            className={`h-full ${unlocked ? 'bg-emerald-500' : 'bg-amber-500/70'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-400">
                          <span>
                            {currentValue.toLocaleString()} / {def.target.toLocaleString()}
                          </span>
                          <span>
                            {unlocked && unlockedAt
                              ? `${t('achievements.unlockedAt')}: ${unlockedAt.slice(0, 10)}`
                              : t('achievements.locked')}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
