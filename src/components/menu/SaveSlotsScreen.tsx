/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * SaveSlotsScreen.tsx - Tela de Seleção de Slots de Save (Etapa B.1).
 * Exibe 3 slots por conta com preview procedural do sprite, nível, dias, andar e ação Criar/Continuar/Excluir.
 */

import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowLeft,
  Play,
  Plus,
  Trash2,
  Cloud,
  HardDrive,
  Sparkles,
  X,
} from 'lucide-react';
import type { AuthSession } from '../../services/auth';
import {
  SaveConflictInfo,
  SaveSlotId,
  SaveSlotInfo,
  checkSlotCloudConflict,
  deleteSaveSlot,
  listSaveSlots,
  resolveSlotConflict,
} from '../../services/saveSlots';
import { CloudConflictModal } from './CloudConflictModal';
import {
  CharacterAppearance,
  cloneCharacterAppearance,
  drawLayeredCharacterFrame,
} from '../../renderCommon/game/characterAppearance';
import { formatCurrency } from '../../renderCommon/game/data/economy';

interface SaveSlotsScreenProps {
  session: AuthSession;
  onSelectExistingSlot: (slot: SaveSlotInfo) => { ok: boolean; error?: string } | void;
  onCreateNewSlot: (slotId: SaveSlotId) => void;
  onBackToMenu: () => void;
}

function SlotSpritePortrait({ appearance }: { appearance: CharacterAppearance }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 96, 96);
    ctx.fillStyle = '#070a12';
    ctx.fillRect(0, 0, 96, 96);

    ctx.save();
    ctx.scale(3, 3);
    drawLayeredCharacterFrame(ctx, 0, 0, appearance, 0, 0, {
      drawShadow: true,
      drawWeapon: true,
    });
    ctx.restore();
  }, [appearance]);

  return (
    <canvas
      ref={canvasRef}
      width={96}
      height={96}
      className="w-20 h-20 border-2 border-slate-700 bg-[#070a12] shrink-0"
      style={{ imageRendering: 'pixelated' }}
    />
  );
}

export const SaveSlotsScreen: React.FC<SaveSlotsScreenProps> = ({
  session,
  onSelectExistingSlot,
  onCreateNewSlot,
  onBackToMenu,
}) => {
  const { t } = useTranslation();
  const [slots, setSlots] = useState<SaveSlotInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<SaveSlotId | null>(null);
  const [busyDeleteId, setBusyDeleteId] = useState<SaveSlotId | null>(null);
  const [busyEnterId, setBusyEnterId] = useState<SaveSlotId | null>(null);
  const [pendingConflict, setPendingConflict] = useState<{
    slot: SaveSlotInfo;
    conflict: SaveConflictInfo;
  } | null>(null);
  const [resolvingConflict, setResolvingConflict] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const formatSlotError = (err: unknown, fallback: string): string => {
    if (!(err instanceof Error) || !err.message) return fallback;
    const msg = err.message.trim();
    if (!msg || msg.startsWith('{') || msg.includes('"authInfo"')) {
      return fallback;
    }
    return msg;
  };

  const reloadSlots = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await listSaveSlots(session);
      setSlots(list);
    } catch (err) {
      setErrorMsg(
        formatSlotError(
          err,
          'Não foi possível carregar os slots de save. Verifique sua conexão e tente novamente.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reloadSlots();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.uid, session.mode]);

  const handleEnterExistingSlot = async (slot: SaveSlotInfo) => {
    setErrorMsg(null);
    setBusyEnterId(slot.slotId);
    try {
      const check = await checkSlotCloudConflict(session, slot);
      if (check.status === 'conflict') {
        setPendingConflict({ slot, conflict: check.conflict });
        return;
      }
      const res = onSelectExistingSlot(slot);
      if (res && !res.ok) {
        setErrorMsg(
          res.error ||
            'Aviso: não foi possível carregar o save completo da nuvem para este slot.'
        );
      }
    } catch (err) {
      setErrorMsg(
        formatSlotError(
          err,
          'Erro ao abrir o slot selecionado. Verifique sua conexão e tente novamente.'
        )
      );
    } finally {
      setBusyEnterId(null);
    }
  };

  const handleResolveConflict = async (choice: 'local' | 'cloud') => {
    if (!pendingConflict) return;
    setErrorMsg(null);
    setResolvingConflict(true);
    try {
      await resolveSlotConflict(session, pendingConflict.conflict, choice);
      const { slot, conflict } = pendingConflict;
      const chosenSlot: SaveSlotInfo =
        choice === 'cloud'
          ? {
              slotId: conflict.slotId,
              isEmpty: false,
              characterName: (
                conflict.cloudPayload.player?.name ||
                conflict.characterName ||
                slot.characterName
              ).slice(0, 32),
              appearance: cloneCharacterAppearance(
                conflict.cloudPayload.player?.appearance || slot.appearance
              ),
              summary: conflict.cloudSummary,
              updatedAt: conflict.cloudSavedAt,
              source: 'cloud',
            }
          : slot;
      setPendingConflict(null);
      const res = onSelectExistingSlot(chosenSlot);
      if (res && !res.ok) {
        setErrorMsg(
          res.error ||
            'Aviso: não foi possível carregar o save completo da nuvem para este slot.'
        );
      }
    } catch (err) {
      setErrorMsg(
        formatSlotError(
          err,
          'Não foi possível resolver o conflito de save. Tente novamente.'
        )
      );
    } finally {
      setResolvingConflict(false);
    }
  };

  const handleConfirmDelete = async (slotId: SaveSlotId) => {
    setErrorMsg(null);
    setBusyDeleteId(slotId);
    try {
      await deleteSaveSlot(session, slotId);
      setConfirmDeleteId(null);
      await reloadSlots();
    } catch (err) {
      setErrorMsg(
        formatSlotError(
          err,
          'Não foi possível excluir o slot selecionado. Tente novamente.'
        )
      );
    } finally {
      setBusyDeleteId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-8 overflow-y-auto font-ui">
      <div
        className="fixed inset-0 bg-[#05070d]/65 pointer-events-none"
        aria-hidden="true"
      />

      <header className="relative z-10 max-w-5xl w-full mx-auto flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToMenu}
          className="rpg-retro-btn px-4 py-2 text-xs font-semibold text-slate-200 flex items-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4 text-amber-400" />
          <span>{t('slots.back')}</span>
        </button>

        <div className="text-right">
          <h1 className="font-pixel text-base sm:text-lg text-amber-300">
            {t('slots.title')}
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            {session.displayName} · {session.mode === 'firebase' ? t('slots.cloudReady') : t('slots.localOnly')}
          </p>
        </div>
      </header>

      <main className="relative z-10 max-w-5xl w-full mx-auto my-auto py-6">
        {errorMsg && (
          <div
            role="alert"
            className="mb-5 rpg-retro-panel border-amber-500/80 bg-amber-950/75 px-4 py-3 flex items-start justify-between gap-3 text-xs text-amber-100"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <p className="leading-relaxed">{errorMsg}</p>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              aria-label={t('slots.cancel')}
              className="text-amber-300 hover:text-amber-100 p-0.5 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {loading ? (
          <div className="rpg-retro-panel p-10 text-center text-sm text-slate-300">
            {t('slots.loading')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {slots.map((slot, index) => {
              const slotNumber = index + 1;
              return (
                <div
                  key={slot.slotId}
                  className="rpg-retro-panel p-5 flex flex-col justify-between gap-5 min-h-[300px]"
                >
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <span className="font-pixel text-xs text-amber-300">
                      {t('slots.slotLabel')} {slotNumber}
                    </span>
                    {!slot.isEmpty && (
                      <span className="flex items-center gap-1 text-[11px] text-slate-400">
                        {slot.source === 'cloud' ? (
                          <>
                            <Cloud className="w-3.5 h-3.5 text-cyan-400" />
                            <span>{t('slots.cloudTag')}</span>
                          </>
                        ) : (
                          <>
                            <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
                            <span>{t('slots.localTag')}</span>
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  {slot.isEmpty ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-4">
                      <div className="w-20 h-20 border-2 border-dashed border-slate-700 bg-[#070a12]/80 flex items-center justify-center text-slate-500">
                        <Sparkles className="w-7 h-7" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-slate-200">
                          {t('slots.emptyTitle')}
                        </p>
                        <p className="text-xs text-slate-400">
                          {t('slots.emptySubtitle')}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col gap-4">
                      <div className="flex items-center gap-4">
                        <SlotSpritePortrait appearance={slot.appearance} />
                        <div className="min-w-0 space-y-1">
                          <h2 className="text-base font-bold text-slate-100 truncate">
                            {slot.characterName}
                          </h2>
                          <p className="font-mono tabular-nums text-xs text-amber-300">
                            {t('slots.level')} {slot.summary.level}
                          </p>
                          <p className="font-mono tabular-nums text-[11px] text-slate-400">
                            {formatCurrency(slot.summary.moneyCopper)}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800/80 text-xs font-mono tabular-nums">
                        <div className="bg-[#070a12] border border-slate-800 p-2">
                          <span className="text-slate-400 block text-[10px]">
                            {t('slots.days')}
                          </span>
                          <span className="text-slate-100 font-bold">
                            {slot.summary.daysSurvived}
                          </span>
                        </div>
                        <div className="bg-[#070a12] border border-slate-800 p-2">
                          <span className="text-slate-400 block text-[10px]">
                            {t('slots.floor')}
                          </span>
                          <span className="text-purple-300 font-bold">
                            {typeof slot.summary.exactDepth === 'number' && slot.summary.exactDepth > 0
                              ? slot.summary.exactDepth.toFixed(1)
                              : slot.summary.dungeonFloor}
                            /100
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {slot.isEmpty ? (
                    <button
                      type="button"
                      onClick={() => onCreateNewSlot(slot.slotId)}
                      className="w-full rpg-retro-btn border-amber-500 py-2.5 px-4 text-xs font-semibold text-amber-200 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Plus className="w-4 h-4 text-amber-400" />
                      <span>{t('slots.createNew')}</span>
                    </button>
                  ) : (
                    <div className="space-y-2">
                      <button
                        type="button"
                        disabled={busyEnterId === slot.slotId}
                        onClick={() => handleEnterExistingSlot(slot)}
                        className="w-full rpg-retro-btn border-emerald-500/80 py-2.5 px-4 text-xs font-semibold text-emerald-200 flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Play className="w-4 h-4 text-emerald-400" />
                        <span>
                          {busyEnterId === slot.slotId ? t('cloud.syncing') : t('slots.continue')}
                        </span>
                      </button>

                      {confirmDeleteId === slot.slotId ? (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={busyDeleteId === slot.slotId}
                            onClick={() => handleConfirmDelete(slot.slotId)}
                            className="rpg-retro-btn border-rose-500 py-1.5 px-2 text-[11px] font-semibold text-rose-200 cursor-pointer"
                          >
                            {t('slots.confirmDelete')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rpg-retro-btn py-1.5 px-2 text-[11px] text-slate-300 cursor-pointer"
                          >
                            {t('slots.cancel')}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(slot.slotId)}
                          className="w-full py-1.5 text-[11px] text-slate-400 hover:text-rose-300 flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{t('slots.delete')}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      <div className="relative z-10 h-2" />

      <CloudConflictModal
        conflict={pendingConflict?.conflict ?? null}
        busy={resolvingConflict}
        onResolve={handleResolveConflict}
        onCancel={() => setPendingConflict(null)}
      />
    </div>
  );
};
