/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * BugReportModal.tsx - Fórum & Formulário de Report de Bugs no Menu Principal (Patch 5.2 - Etapa A.5).
 * Envia relatos para o Firebase Firestore (/bug_reports) vinculados ao UID do jogador logado.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Bug,
  Send,
  RefreshCw,
  MessageSquare,
  X,
  CheckCircle2,
  AlertTriangle,
  WifiOff,
  User,
} from 'lucide-react';
import type { AuthSession } from '../../services/auth';
import {
  BugReportCategory,
  BugReportEntry,
  fetchRecentBugReports,
  submitBugReport,
} from '../../services/bugReports';
import { isFirebaseConfigured } from '../../config/firebase';

interface BugReportModalProps {
  isOpen: boolean;
  session: AuthSession;
  onClose: () => void;
}

const CATEGORY_OPTIONS: { value: BugReportCategory; labelPt: string; labelEn: string }[] = [
  { value: 'combat', labelPt: 'Combate & IA', labelEn: 'Combat & AI' },
  { value: 'inventory', labelPt: 'Inventário & Economia', labelEn: 'Inventory & Economy' },
  { value: 'dungeon', labelPt: 'O Poço (Dungeon)', labelEn: 'The Pit (Dungeon)' },
  { value: 'overworld', labelPt: 'Overworld & Vila', labelEn: 'Overworld & Village' },
  { value: 'save', labelPt: 'Save & Nuvem', labelEn: 'Save & Cloud' },
  { value: 'ui', labelPt: 'Interface & Menus', labelEn: 'UI & Menus' },
  { value: 'other', labelPt: 'Outros', labelEn: 'Other' },
];

function formatFriendlyError(err: unknown, fallback: string): string {
  if (!(err instanceof Error) || !err.message) {
    return fallback;
  }

  let rawMsg = err.message.trim();
  let parsedFromJson = false;

  if (rawMsg.startsWith('{') && rawMsg.endsWith('}')) {
    try {
      const parsed = JSON.parse(rawMsg);
      if (parsed && typeof parsed === 'object') {
        parsedFromJson = true;
        rawMsg = typeof parsed.error === 'string' ? parsed.error.trim() : '';
      }
    } catch {
      return fallback;
    }
  }

  const lower = rawMsg.toLowerCase();
  if (
    lower.includes('missing or insufficient permissions') ||
    lower.includes('permission-denied')
  ) {
    return 'Permissão negada ao acessar o fórum de bugs. Verifique seu login e tente novamente.';
  }
  if (
    lower.includes('offline') ||
    lower.includes('unavailable') ||
    lower.includes('network')
  ) {
    return 'Sem conexão com o servidor. Verifique sua internet e tente novamente.';
  }
  if (lower.includes('quota exceeded') || lower.includes('resource-exhausted')) {
    return 'Limite temporário do servidor atingido. Tente novamente mais tarde.';
  }

  // Nunca expõe JSON cru ou metadados internos do Firestore na UI
  if (parsedFromJson || !rawMsg || rawMsg.includes('{') || rawMsg.includes('"authInfo"')) {
    return fallback;
  }

  return rawMsg;
}

export const BugReportModal: React.FC<BugReportModalProps> = ({
  isOpen,
  session,
  onClose,
}) => {
  const { t, i18n } = useTranslation();
  const isPt = i18n.language.toLowerCase().startsWith('pt');

  const [activeTab, setActiveTab] = useState<'form' | 'forum'>('form');
  const [category, setCategory] = useState<BugReportCategory>('combat');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const [reports, setReports] = useState<BugReportEntry[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const loadReports = useCallback(async () => {
    setLoadingReports(true);
    setListError(null);
    try {
      const entries = await fetchRecentBugReports();
      setReports(entries);
    } catch (err) {
      setListError(
        formatFriendlyError(
          err,
          'Não foi possível carregar os relatos recentes.'
        )
      );
    } finally {
      setLoadingReports(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen && activeTab === 'forum') {
      loadReports();
    }
  }, [isOpen, activeTab, loadReports]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const canSubmit =
    isFirebaseConfigured &&
    session.mode === 'firebase' &&
    isOnline;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);

    if (title.trim().length < 3) {
      setSubmitError(
        t(
          'bugReport.errTitleShort',
          'Informe um título com pelo menos 3 caracteres.'
        )
      );
      return;
    }
    if (description.trim().length < 10) {
      setSubmitError(
        t(
          'bugReport.errDescShort',
          'Descreva os passos para reproduzir o bug (mínimo 10 caracteres).'
        )
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await submitBugReport(session, {
        category,
        title,
        description,
      });
      setTitle('');
      setDescription('');
      setSubmitSuccess(
        t(
          'bugReport.submitOk',
          'Relato enviado para o fórum (/bug_reports) com sucesso!'
        )
      );
      setReports((prev) => [created, ...prev]);
    } catch (err) {
      setSubmitError(
        formatFriendlyError(err, 'Erro ao enviar relato de bug.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const getCategoryLabel = (cat: BugReportCategory) => {
    const found = CATEGORY_OPTIONS.find((c) => c.value === cat);
    return found ? (isPt ? found.labelPt : found.labelEn) : cat;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 font-ui"
      onClick={onClose}
    >
      <div
        className="rpg-retro-panel max-w-2xl w-full p-5 sm:p-6 text-slate-100 flex flex-col max-h-[88vh] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <Bug className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="font-pixel text-xs sm:text-sm text-amber-300">
                {t('bugReport.title', 'Fórum de Reportar Bugs')}
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {t(
                  'bugReport.subtitle',
                  'Envie problemas encontrados para a coleção /bug_reports no Firebase.'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
            aria-label={t('menu.close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 py-3 border-b border-slate-800/80 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('form')}
            className={`px-3.5 py-1.5 text-xs font-semibold border cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'form'
                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                : 'bg-[#080b12] border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>{t('bugReport.tabForm', 'Novo Relato')}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('forum')}
            className={`px-3.5 py-1.5 text-xs font-semibold border cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'forum'
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                : 'bg-[#080b12] border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{t('bugReport.tabForum', 'Fórum Recente')}</span>
          </button>
        </div>

        {/* Conteúdo */}
        <div className="overflow-y-auto flex-1 pt-4 pr-1">
          {activeTab === 'form' ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Autor logado (UID) */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#070a12] border border-slate-800 text-xs">
                <span className="flex items-center gap-2 text-slate-300">
                  <User className="w-3.5 h-3.5 text-amber-400" />
                  <span>{t('bugReport.authorLabel', 'Autor')}:</span>
                  <strong className="text-amber-200">{session.displayName}</strong>
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  UID: {session.uid}
                </span>
              </div>

              {session.mode === 'guest' && (
                <div className="flex items-start gap-2.5 p-3 bg-amber-950/35 border border-amber-700/70 text-xs text-amber-200">
                  <WifiOff className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    {t(
                      'bugReport.guestNotice',
                      'Você está no modo Convidado (local). Entre com uma conta Google ou E-mail para publicar relatos autenticados no Firestore.'
                    )}
                  </span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-200">
                  {t('bugReport.categoryLabel', 'Categoria')}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as BugReportCategory)}
                  className="w-full bg-[#070a12] border border-slate-700 focus:border-amber-400 outline-none px-3 py-2 text-xs text-slate-100"
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {isPt ? opt.labelPt : opt.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <label className="font-semibold text-slate-200">
                    {t('bugReport.titleLabel', 'Título do Problema')}
                  </label>
                  <span className="font-mono text-[10px] text-slate-400">
                    {title.length}/100
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={100}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t(
                    'bugReport.titlePlaceholder',
                    'Ex: Gancho atravessa parede no andar 12'
                  )}
                  className="w-full bg-[#070a12] border border-slate-700 focus:border-amber-400 outline-none px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <label className="font-semibold text-slate-200">
                    {t('bugReport.descLabel', 'Descrição & Passos para Reproduzir')}
                  </label>
                  <span className="font-mono text-[10px] text-slate-400">
                    {description.length}/2000
                  </span>
                </div>
                <textarea
                  rows={5}
                  maxLength={2000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t(
                    'bugReport.descPlaceholder',
                    'Descreva o que você estava fazendo, o que aconteceu e o que esperava que acontecesse...'
                  )}
                  className="w-full bg-[#070a12] border border-slate-700 focus:border-amber-400 outline-none px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 resize-y"
                />
              </div>

              {submitError && (
                <div className="flex items-start gap-2 p-2.5 bg-rose-950/50 border border-rose-700 text-xs text-rose-200">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              {submitSuccess && (
                <div className="flex items-start gap-2 p-2.5 bg-emerald-950/50 border border-emerald-700 text-xs text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{submitSuccess}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800/80">
                <button
                  type="button"
                  onClick={onClose}
                  className="rpg-retro-btn px-4 py-2 text-xs text-slate-300 cursor-pointer"
                >
                  {t('menu.close')}
                </button>
                <button
                  type="submit"
                  disabled={!canSubmit || submitting}
                  className={`rpg-retro-btn px-4 py-2 text-xs font-semibold flex items-center gap-2 ${
                    !canSubmit || submitting
                      ? 'opacity-50 cursor-not-allowed border-slate-700 text-slate-400'
                      : 'border-amber-400 text-amber-200 cursor-pointer'
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {submitting
                      ? t('bugReport.submitting', 'Enviando...')
                      : t('bugReport.submitBtn', 'Enviar Bug Report')}
                  </span>
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">
                  {t('bugReport.recentCount', 'Relatos públicos recentes')}:{' '}
                  <strong className="text-slate-200">{reports.length}</strong>
                </span>
                <button
                  type="button"
                  onClick={loadReports}
                  disabled={loadingReports}
                  className="rpg-retro-btn px-3 py-1.5 text-xs flex items-center gap-1.5 text-cyan-200 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${loadingReports ? 'animate-spin' : ''}`}
                  />
                  <span>{t('leaderboard.refresh', 'Atualizar')}</span>
                </button>
              </div>

              {listError && (
                <div className="p-3 bg-rose-950/50 border border-rose-700 text-xs text-rose-200">
                  {listError}
                </div>
              )}

              {loadingReports ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  {t('bugReport.loading', 'Carregando relatos do fórum...')}
                </div>
              ) : reports.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400 bg-[#070a12] border border-slate-800">
                  {t(
                    'bugReport.empty',
                    'Nenhum bug report publicado ainda. Seja o primeiro a contribuir!'
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {reports.map((rep) => (
                    <article
                      key={rep.reportId}
                      className="p-3.5 bg-[#070a12] border border-slate-800 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-1.5 py-0.5 text-[10px] font-mono bg-amber-950/70 border border-amber-700/70 text-amber-200">
                            {getCategoryLabel(rep.category)}
                          </span>
                          <span className="px-1.5 py-0.5 text-[10px] font-mono bg-emerald-950/70 border border-emerald-700/70 text-emerald-300 uppercase">
                            {rep.status}
                          </span>
                          <h4 className="text-xs sm:text-sm font-bold text-slate-100">
                            {rep.title}
                          </h4>
                        </div>
                        <span className="font-mono text-[10px] text-slate-500">
                          v{rep.clientVersion}
                        </span>
                      </div>

                      <p className="text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">
                        {rep.description}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800/70 text-[10px] font-mono text-slate-500">
                        <span>
                          {t('bugReport.byAuthor', 'Por')}{' '}
                          <strong className="text-slate-300">{rep.authorName}</strong> ·{' '}
                          UID: {rep.authorUid.slice(0, 12)}
                          {rep.authorUid.length > 12 ? '…' : ''}
                        </span>
                        <span>
                          {new Date(rep.createdAtMs).toLocaleString()}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
