/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * LoadingScreen.tsx - Tela de Carregamento inicial (Etapa A.2).
 * Barra de progresso animada + dicas de gameplay aleatórias via i18n + teste de conexão Firebase.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Compass, Wifi, WifiOff } from 'lucide-react';
import { testConnection } from '../../config/firebase';

interface LoadingScreenProps {
  onComplete: () => void;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ onComplete }) => {
  const { t } = useTranslation();
  const [progress, setProgress] = useState(8);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const tips = useMemo(() => {
    const raw = t('loading.tips', { returnObjects: true });
    return Array.isArray(raw) && raw.length > 0
      ? raw.map(String)
      : ['Use [G] para o Gancho em O Poço.'];
  }, [t]);

  const [tipIndex, setTipIndex] = useState(() => Math.floor(Math.random() * tips.length));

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
    const tipTimer = window.setInterval(() => {
      setTipIndex((prev) => (prev + 1) % tips.length);
    }, 2400);

    // Run real connection probe in background while stepping loading progress
    testConnection().catch(() => false);

    const start = performance.now();
    const durationMs = 1500;
    let rafId = 0;

    const step = (now: number) => {
      if (!active) return;
      const ratio = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - ratio, 2.2);
      const pct = Math.round(8 + eased * 92);
      setProgress(pct);
      if (ratio < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        window.setTimeout(() => {
          if (active) onComplete();
        }, 220);
      }
    };
    rafId = requestAnimationFrame(step);

    return () => {
      active = false;
      cancelAnimationFrame(rafId);
      clearInterval(tipTimer);
    };
  }, [onComplete, tips.length]);

  const statusText =
    progress < 40
      ? t('loading.initializing')
      : progress < 75
      ? t('loading.checkingCloud')
      : progress < 98
      ? t('loading.loadingAssets')
      : t('loading.ready');

  return (
    <div className="fixed inset-0 z-40 bg-[#06080f] text-slate-100 flex flex-col items-center justify-center p-6 font-ui">
      <div className="w-full max-w-xl space-y-8">
        <div className="text-center space-y-3">
          <p className="text-xs tracking-[0.22em] text-amber-400/90 uppercase font-semibold">
            {t('game.subtitle')}
          </p>
          <h1 className="font-pixel text-2xl sm:text-3xl text-amber-300 leading-relaxed drop-shadow-[0_4px_18px_rgba(245,158,11,0.28)]">
            {t('game.title')}
          </h1>
        </div>

        <div className="rpg-retro-panel p-6 space-y-5">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span className="truncate">{statusText}</span>
            <span className="font-mono tabular-nums text-amber-300 font-semibold">
              {progress}%
            </span>
          </div>

          <div className="h-4 w-full bg-[#07090f] border-2 border-[#3b4763] p-0.5 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-300 origin-left transition-transform duration-100"
              style={{ transform: `scaleX(${Math.max(0.02, progress / 100)})` }}
            />
          </div>

          <div className="pt-2 border-t border-slate-800/90 flex items-start gap-3">
            <Compass className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed text-slate-300 min-h-[2.75rem]">
              <span className="text-cyan-300 font-semibold mr-1.5">{t('loading.tipLabel')}:</span>
              <span>{tips[tipIndex] || tips[0]}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="flex items-center gap-1.5">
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
          <button
            type="button"
            onClick={onComplete}
            className="text-slate-300 hover:text-amber-300 underline underline-offset-4 cursor-pointer whitespace-nowrap"
          >
            {t('lore.skip')}
          </button>
        </div>
      </div>
    </div>
  );
};
