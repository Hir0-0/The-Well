import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import ptBr from './locales/pt-br.json';
import en from './locales/en.json';
import es from './locales/es.json';
import de from './locales/de.json';
import fr from './locales/fr.json';
import ja from './locales/ja.json';

export const LANGUAGE_STORAGE_KEY = 'tibia_survival_lang';

export type SupportedLang = 'pt-br' | 'en' | 'es' | 'de' | 'fr' | 'ja';

export const SUPPORTED_LANGUAGES: Array<{ code: SupportedLang; label: string }> = [
  { code: 'pt-br', label: 'Português (BR)' },
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'de', label: 'Deutsch' },
  { code: 'fr', label: 'Français' },
  { code: 'ja', label: '日本語' },
];

function getInitialLanguage(): SupportedLang {
  if (typeof localStorage !== 'undefined') {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY) as SupportedLang | null;
    if (saved && SUPPORTED_LANGUAGES.some((l) => l.code === saved)) {
      return saved;
    }
  }
  return 'pt-br';
}

i18n.use(initReactI18next).init({
  resources: {
    'pt-br': { translation: ptBr },
    en: { translation: en },
    es: { translation: es },
    de: { translation: de },
    fr: { translation: fr },
    ja: { translation: ja },
  },
  lng: getInitialLanguage(),
  fallbackLng: 'pt-br',
  interpolation: {
    escapeValue: false,
  },
});

export function changeAppLanguage(lang: SupportedLang): void {
  i18n.changeLanguage(lang);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  }
}

export default i18n;
