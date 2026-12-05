/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * CloudConflictModal.tsx - UI de Resolução de Conflitos entre Save Local e Save na Nuvem (Etapa D.3).
 */

import React from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Cloud, HardDrive, X } from 'lucide-react';
import type { SaveConflictInfo } from '../../services/saveSlots';
import { formatCurrency } from '../../renderCommon/game/data/economy';

interface CloudConflictModalProps {
  conflict: SaveConflictInfo | null;
  busy: boolean;
  onResolve: (choice: 'local' | 'cloud') => void;
  onCancel: () => void;
}

export const CloudConflictModal: React.FC<CloudConflictModalProps> = ({
  conflict,
  busy,
  onResolve,
  onCancel,
}) => {
  const { t } = useTranslation();

  if (!conflict) return null;

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString();
    } catch {
      return iso;
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 font-ui">
      <div className="rpg-retro-panel max-w-2xl w-full p-6 space-y-5 text-slate-100">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-pixel text-sm text-amber-300">{t('cloud.conflictTitle')}</h2>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                {t('cloud.conflictSubtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
            aria-label={t('cloud.cancel')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Local */}
          <div className="bg-[#080b12] border border-emerald-500/50 p-4 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                <HardDrive className="w-4 h-4" />
                <span>{t('cloud.localTitle')}</span>
              </div>
              <div className="text-sm font-bold text-slate-100">{conflict.characterName}</div>
              <div className="text-xs font-mono tabular-nums text-slate-300 space-y-1">
                <p>
                  {t('slots.level')}: <strong className="text-amber-300">{conflict.localSummary.level}</strong>
                </p>
                <p>
                  {t('slots.days')}: <strong>{conflict.localSummary.daysSurvived}</strong>
                </p>
                <p>
                  {t('slots.floor')}: <strong className="text-purple-300">{conflict.localSummary.dungeonFloor}/100</strong>
                </p>
                <p>{formatCurrency(conflict.localSummary.moneyCopper)}</p>
              </div>
              <p className="text-[11px] text-slate-400">
                {t('cloud.savedAt')}: {formatDate(conflict.localSavedAt)}
              </p>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => onResolve('local')}
              className="rpg-retro-btn border-emerald-400 py-2.5 px-4 text-xs font-semibold text-emerald-200 cursor-pointer"
            >
              {t('cloud.useLocal')}
            </button>
          </div>

          {/* Cloud */}
          <div className="bg-[#080b12] border border-cyan-500/50 p-4 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-cyan-300">
                <Cloud className="w-4 h-4" />
                <span>{t('cloud.cloudTitle')}</span>
              </div>
              <div className="text-sm font-bold text-slate-100">{conflict.characterName}</div>
              <div className="text-xs font-mono tabular-nums text-slate-300 space-y-1">
                <p>
                  {t('slots.level')}: <strong className="text-amber-300">{conflict.cloudSummary.level}</strong>
                </p>
                <p>
                  {t('slots.days')}: <strong>{conflict.cloudSummary.daysSurvived}</strong>
                </p>
                <p>
                  {t('slots.floor')}: <strong className="text-purple-300">{conflict.cloudSummary.dungeonFloor}/100</strong>
                </p>
                <p>{formatCurrency(conflict.cloudSummary.moneyCopper)}</p>
              </div>
              <p className="text-[11px] text-slate-400">
                {t('cloud.savedAt')}: {formatDate(conflict.cloudSavedAt)}
              </p>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => onResolve('cloud')}
              className="rpg-retro-btn border-cyan-400 py-2.5 px-4 text-xs font-semibold text-cyan-200 cursor-pointer"
            >
              {t('cloud.useCloud')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
