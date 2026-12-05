import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { LevelUpDraftCard, PendingLevelUpDraft } from '../../renderCommon/game/levelUpDraft';
import { ELEMENT_META } from '../../renderCommon/game/elements';

interface LevelUpDraftModalProps {
  draft: PendingLevelUpDraft | null;
  onSelectCard: (cardId: string) => void;
  onReroll: () => void;
  reducedMotion?: boolean;
}

const RARITY_STYLES: Record<
  LevelUpDraftCard['rarity'],
  { border: string; headerBg: string; badgeBg: string; text: string; glow: string }
> = {
  common: {
    border: 'border-stone-500/80 hover:border-amber-300',
    headerBg: 'from-stone-800/90 to-stone-900/95',
    badgeBg: 'bg-stone-700/90 text-stone-200 border-stone-500',
    text: 'text-stone-100',
    glow: 'hover:shadow-[0_0_24px_rgba(251,191,36,0.28)]',
  },
  rare: {
    border: 'border-sky-400/85 hover:border-sky-200',
    headerBg: 'from-sky-950/90 to-slate-900/95',
    badgeBg: 'bg-sky-900/90 text-sky-200 border-sky-400/80',
    text: 'text-sky-100',
    glow: 'hover:shadow-[0_0_28px_rgba(56,189,248,0.42)]',
  },
  epic: {
    border: 'border-amber-400/95 hover:border-yellow-200',
    headerBg: 'from-amber-950/90 via-purple-950/75 to-slate-950/95',
    badgeBg: 'bg-amber-900/90 text-amber-200 border-amber-400',
    text: 'text-amber-100',
    glow: 'hover:shadow-[0_0_32px_rgba(250,204,21,0.52)]',
  },
};

export const LevelUpDraftModal: React.FC<LevelUpDraftModalProps> = ({
  draft,
  onSelectCard,
  onReroll,
  reducedMotion = false,
}) => {
  const { t, i18n } = useTranslation();
  const isPt = (i18n.language || 'pt-br').toLowerCase().startsWith('pt');

  useEffect(() => {
    if (!draft) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.key === '1' && draft.cards[0]) {
        e.preventDefault();
        e.stopPropagation();
        onSelectCard(draft.cards[0].id);
      } else if (e.key === '2' && draft.cards[1]) {
        e.preventDefault();
        e.stopPropagation();
        onSelectCard(draft.cards[1].id);
      } else if (e.key === '3' && draft.cards[2]) {
        e.preventDefault();
        e.stopPropagation();
        onSelectCard(draft.cards[2].id);
      } else if ((e.key === 'r' || e.key === 'R') && draft.rerollsLeft > 0) {
        e.preventDefault();
        e.stopPropagation();
        onReroll();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [draft, onSelectCard, onReroll]);

  if (!draft || draft.cards.length === 0) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 backdrop-blur-[3px] p-4 select-none">
      <div className="w-full max-w-4xl rpg-retro-panel border-2 border-amber-500/80 shadow-[0_0_50px_rgba(0,0,0,0.9)] overflow-hidden">
        {/* Cabeçalho de Level Up */}
        <div className="px-5 py-4 bg-gradient-to-r from-amber-950/90 via-stone-900/95 to-amber-950/90 border-b border-amber-500/40 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-amber-300 text-lg">★</span>
              <h2 className="text-lg sm:text-xl font-black tracking-wide text-amber-200 uppercase">
                {t('draft.titlePrefix', 'Nível')} {draft.levelReached} {t('draft.titleSuffix', 'Alcançado — Escolha 1 Bênção')}
              </h2>
              {draft.queuedLevels > 0 && (
                <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-500/20 border border-amber-400/60 text-amber-200">
                  +{draft.queuedLevels} {t('draft.queued', 'NA FILA')}
                </span>
              )}
            </div>
            <p className="text-xs text-stone-300 mt-0.5">
              {t('draft.subtitle', 'O tempo está pausado. Selecione uma carta permanente (teclas [1], [2], [3]) para evoluir sua build.')}
            </p>
          </div>

          <button
            type="button"
            onClick={onReroll}
            disabled={draft.rerollsLeft <= 0}
            className={`px-3 py-1.5 text-xs font-bold border transition ${
              draft.rerollsLeft > 0
                ? 'bg-indigo-950/90 hover:bg-indigo-900 border-indigo-400/80 text-indigo-100 cursor-pointer'
                : 'bg-stone-900/70 border-stone-700 text-stone-500 cursor-not-allowed'
            }`}
            title={t('draft.rerollTooltip', 'Sortear 3 novas cartas (Atalho: R)')}
          >
            🎲 {t('draft.reroll', 'Re-roll [R]')} ({draft.rerollsLeft})
          </button>
        </div>

        {/* Grade de 3 Cartas */}
        <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#12100e]/95">
          {draft.cards.map((card, idx) => {
            const style = RARITY_STYLES[card.rarity];
            const elemMeta = card.element ? ELEMENT_META[card.element] : null;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelectCard(card.id)}
                className={`group text-left flex flex-col justify-between p-4 border-2 bg-gradient-to-b ${style.headerBg} ${style.border} ${style.glow} ${
                  reducedMotion ? '' : 'transition-all duration-150 hover:-translate-y-1'
                } cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-300`}
              >
                <div>
                  {/* Topo: Raridade + Hotkey */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      className={`px-2 py-0.5 text-[10px] font-black tracking-wider border ${style.badgeBg}`}
                    >
                      {t(`draft.rarity.${card.rarity}`, card.rarity.toUpperCase())}
                    </span>
                    <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-black/50 border border-stone-600 text-amber-300">
                      [{idx + 1}]
                    </span>
                  </div>

                  {/* Ícone & Elemento */}
                  <div className="flex items-center gap-3 mb-3">
                    <div
                      className="w-12 h-12 flex items-center justify-center text-2xl border bg-black/50 shrink-0"
                      style={{
                        borderColor: card.accentColor,
                        boxShadow: `0 0 14px ${card.accentColor}44`,
                      }}
                    >
                      {card.icon}
                    </div>
                    <div className="min-w-0">
                      <div className={`text-sm font-black leading-tight ${style.text}`}>
                        {card.title}
                      </div>
                      <div className="text-[11px] text-stone-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span>{t(`draft.category.${card.category}`, card.category)}</span>
                        {elemMeta && (
                          <span
                            className="px-1.5 py-0 text-[10px] font-bold border"
                            style={{
                              color: elemMeta.color,
                              borderColor: elemMeta.borderColor,
                              backgroundColor: elemMeta.badgeBg,
                            }}
                          >
                            {elemMeta.icon} {isPt ? elemMeta.namePt : elemMeta.nameEn}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Descrição */}
                  <p className="text-xs text-stone-300 leading-relaxed mb-4">
                    {card.description}
                  </p>
                </div>

                {/* Rodapé: Resumo do Efeito + Botão */}
                <div className="pt-3 border-t border-white/10">
                  <div
                    className="text-xs font-extrabold mb-2.5"
                    style={{ color: card.accentColor }}
                  >
                    {card.effectSummary}
                  </div>
                  <div className="w-full py-1.5 text-center text-xs font-black tracking-wide uppercase bg-amber-500/15 group-hover:bg-amber-400 group-hover:text-stone-950 text-amber-200 border border-amber-400/60 transition-colors">
                    {t('draft.pickCard', 'Escolher Carta')} [{idx + 1}]
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
