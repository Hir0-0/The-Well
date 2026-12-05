/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * LoreCinematicScreen.tsx - Cinemática inicial de Lore (Etapa A.3).
 * Textos com fade-in sequencial sobre o fundo 3D de O Poço + botão Pular.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight, FastForward } from 'lucide-react';

interface LoreCinematicScreenProps {
  chapterIndex: number;
  onChapterChange: (nextIndex: number) => void;
  onFinish: () => void;
}

export const LoreCinematicScreen: React.FC<LoreCinematicScreenProps> = ({
  chapterIndex,
  onChapterChange,
  onFinish,
}) => {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);

  const chapters = useMemo(() => {
    const raw = t('lore.chapters', { returnObjects: true });
    return Array.isArray(raw) && raw.length > 0
      ? raw.map(String)
      : [
          'Porto Seguro ergueu-se sobre a borda de O Poço — cem andares suspensos sobre o abismo.',
        ];
  }, [t]);

  useEffect(() => {
    setVisible(false);
    const fadeTimer = window.setTimeout(() => setVisible(true), 80);

    const advanceTimer = window.setTimeout(() => {
      if (chapterIndex < chapters.length - 1) {
        onChapterChange(chapterIndex + 1);
      }
    }, 5200);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(advanceTimer);
    };
  }, [chapterIndex, chapters.length, onChapterChange]);

  const isLastChapter = chapterIndex >= chapters.length - 1;

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 pointer-events-none font-ui">
      {/* Contrast scrim without backdrop-filter */}
      <div
        className="fixed inset-0 bg-gradient-to-t from-[#05070d]/92 via-[#05070d]/35 to-[#05070d]/70 pointer-events-none"
        aria-hidden="true"
      />

      <header className="relative z-10 flex items-center justify-between gap-4 pointer-events-auto">
        <div className="space-y-1">
          <h1 className="font-pixel text-base sm:text-lg text-amber-300">
            {t('game.title')}
          </h1>
          <p className="text-xs text-slate-400">
            {t('game.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={onFinish}
          className="rpg-retro-btn px-4 py-2 text-xs font-semibold text-slate-200 flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <FastForward className="w-3.5 h-3.5 text-amber-400" />
          <span>{t('lore.skip')}</span>
        </button>
      </header>

      <main className="relative z-10 max-w-3xl mx-auto w-full text-center space-y-6 my-auto">
        <div
          className={`transition-all duration-700 ease-out ${
            visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
          }`}
        >
          <p className="font-retro text-2xl sm:text-4xl text-slate-100 leading-snug tracking-wide drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
            {chapters[chapterIndex] || chapters[0]}
          </p>
        </div>

        <div className="flex items-center justify-center gap-2 pointer-events-auto">
          {chapters.map((_, idx) => (
            <button
              key={`chapter_dot_${idx}`}
              type="button"
              onClick={() => onChapterChange(idx)}
              aria-label={`Chapter ${idx + 1}`}
              className={`h-2 transition-all cursor-pointer ${
                idx === chapterIndex
                  ? 'w-8 bg-amber-400'
                  : 'w-3 bg-slate-600 hover:bg-slate-400'
              }`}
            />
          ))}
        </div>
      </main>

      <footer className="relative z-10 flex items-center justify-center pointer-events-auto">
        <button
          type="button"
          onClick={() => {
            if (!isLastChapter) {
              onChapterChange(chapterIndex + 1);
            } else {
              onFinish();
            }
          }}
          className="rpg-retro-btn border-amber-500/80 px-6 py-3 text-sm font-semibold text-amber-200 flex items-center gap-2.5 cursor-pointer whitespace-nowrap"
        >
          <span>{isLastChapter ? t('lore.continue') : `${chapterIndex + 1} / ${chapters.length}`}</span>
          <ArrowRight className="w-4 h-4 text-amber-400" />
        </button>
      </footer>
    </div>
  );
};
