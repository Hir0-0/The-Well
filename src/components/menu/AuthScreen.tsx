/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * AuthScreen.tsx - Tela de Login, Registro, Recuperação de Senha, Google e Guest Mode (Etapa A.4).
 */

import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Mail,
  Lock,
  User,
  LogIn,
  UserPlus,
  KeyRound,
  Compass,
  WifiOff,
  AlertCircle,
  CheckCircle2,
  Globe,
} from 'lucide-react';
import {
  AuthSession,
  enterGuestMode,
  loginWithEmail,
  loginWithGoogle,
  registerWithEmail,
  resetPassword,
} from '../../services/auth';
import {
  SUPPORTED_LANGUAGES,
  SupportedLang,
  changeAppLanguage,
} from '../../i18n';

interface AuthScreenProps {
  onAuthenticated: (session: AuthSession) => void;
}

type AuthTab = 'login' | 'register' | 'reset';

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const { t, i18n } = useTranslation();
  const [tab, setTab] = useState<AuthTab>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      if (tab === 'login') {
        const session = await loginWithEmail(email, password);
        onAuthenticated(session);
      } else if (tab === 'register') {
        const session = await registerWithEmail(email, password, displayName);
        onAuthenticated(session);
      } else {
        await resetPassword(email);
        setInfoMsg(t('auth.resetSent'));
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao autenticar.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const session = await loginWithGoogle();
      onAuthenticated(session);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Falha ao entrar com Google.');
    } finally {
      setBusy(false);
    }
  };

  const handleGuestMode = () => {
    const session = enterGuestMode(displayName || undefined);
    onAuthenticated(session);
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-8 overflow-y-auto font-ui">
      <div
        className="fixed inset-0 bg-[#05070d]/55 pointer-events-none"
        aria-hidden="true"
      />

      <header className="relative z-10 flex items-center justify-between gap-4">
        <div>
          <h1 className="font-pixel text-sm sm:text-base text-amber-300">
            {t('game.title')}
          </h1>
          <p className="text-xs text-slate-400 mt-1">{t('game.subtitle')}</p>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-300 bg-[#0c101b]/95 border border-slate-700 px-2.5 py-1.5">
          <Globe className="w-3.5 h-3.5 text-cyan-400" />
          <select
            value={i18n.language}
            onChange={(e) => changeAppLanguage(e.target.value as SupportedLang)}
            className="bg-transparent text-slate-200 focus:outline-none cursor-pointer text-xs"
            aria-label={t('menu.language')}
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code} className="bg-[#0d111a] text-slate-100">
                {lang.label}
              </option>
            ))}
          </select>
        </label>
      </header>

      <main className="relative z-10 w-full max-w-md mx-auto my-6">
        <div className="rpg-retro-panel p-6 sm:p-7 space-y-5">
          <div className="space-y-1.5">
            <h2 className="font-pixel text-base text-amber-300 leading-snug">
              {t('auth.title')}
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              {t('auth.subtitle')}
            </p>
          </div>

          {!isOnline && (
            <div className="flex items-start gap-2.5 p-3 bg-amber-950/60 border border-amber-600/60 text-xs text-amber-200">
              <WifiOff className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{t('auth.offlineBanner')}</span>
            </div>
          )}

          {/* Tabs */}
          <div className="grid grid-cols-3 gap-1 bg-[#070a12] p-1 border border-slate-800">
            {(
              [
                { id: 'login', label: t('auth.tabLogin') },
                { id: 'register', label: t('auth.tabRegister') },
                { id: 'reset', label: t('auth.tabReset') },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`py-2 px-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/70'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 p-3 bg-rose-950/70 border border-rose-500/70 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div className="flex items-start gap-2 p-3 bg-emerald-950/70 border border-emerald-500/70 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {tab === 'register' && (
              <div className="space-y-1">
                <label className="text-xs text-slate-300 block">{t('auth.displayName')}</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={48}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Sir Aldric"
                    className="w-full bg-[#070a12] border border-slate-700 focus:border-amber-400 focus:outline-none pl-9 pr-3 py-2 text-sm text-slate-100"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs text-slate-300 block">{t('auth.email')}</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="hero@aetheria.rpg"
                  className="w-full bg-[#070a12] border border-slate-700 focus:border-amber-400 focus:outline-none pl-9 pr-3 py-2 text-sm text-slate-100"
                />
              </div>
            </div>

            {tab !== 'reset' && (
              <div className="space-y-1">
                <label className="text-xs text-slate-300 block">{t('auth.password')}</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full bg-[#070a12] border border-slate-700 focus:border-amber-400 focus:outline-none pl-9 pr-3 py-2 text-sm text-slate-100"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={busy || !isOnline}
              className="w-full rpg-retro-btn border-amber-500/80 py-2.5 px-4 text-sm font-semibold text-amber-200 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {tab === 'login' && <LogIn className="w-4 h-4 text-amber-400" />}
              {tab === 'register' && <UserPlus className="w-4 h-4 text-amber-400" />}
              {tab === 'reset' && <KeyRound className="w-4 h-4 text-amber-400" />}
              <span>
                {tab === 'login'
                  ? t('auth.loginBtn')
                  : tab === 'register'
                  ? t('auth.registerBtn')
                  : t('auth.resetBtn')}
              </span>
            </button>
          </form>

          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="h-px flex-1 bg-slate-800" />
            <span>{t('auth.or')}</span>
            <span className="h-px flex-1 bg-slate-800" />
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={busy || !isOnline}
              onClick={handleGoogleLogin}
              className="w-full rpg-retro-btn py-2.5 px-4 text-xs sm:text-sm font-semibold text-slate-100 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <span>{t('auth.googleBtn')}</span>
            </button>

            <button
              type="button"
              onClick={handleGuestMode}
              className="w-full rpg-retro-btn border-cyan-500/70 py-2.5 px-4 text-xs sm:text-sm font-semibold text-cyan-200 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Compass className="w-4 h-4 text-cyan-400" />
              <span>{t('auth.guestBtn')}</span>
            </button>
          </div>

          <p className="text-[11px] text-slate-400 text-center leading-relaxed">
            {t('auth.guestNote')}
          </p>
        </div>
      </main>

      <div className="relative z-10 h-2" />
    </div>
  );
};
