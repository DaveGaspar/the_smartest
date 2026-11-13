import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import type { I18nMessage, Lang } from '@smartest/shared';
import translations from './translations.json';

export const resources = {
  hy: { translation: translations.hy },
  en: { translation: translations.en },
} as const;

void i18n.use(initReactI18next).init({
  resources,
  lng: 'hy',
  fallbackLng: 'hy',
  interpolation: { escapeValue: false },
  returnNull: false,
});

/** Switch the UI language and keep <html lang> in sync. */
export function setLanguage(lang: Lang): void {
  if (i18n.language !== lang) void i18n.changeLanguage(lang);
  document.documentElement.lang = lang;
  document.title = i18n.t('common.appTitle', { lng: lang });
}

/** Translate a server message (i18n key + params). Unknown keys fall back to a generic error. */
export function tMessage(msg: I18nMessage | null | undefined): string {
  if (!msg) return '';
  return i18n.exists(msg.key) ? i18n.t(msg.key, { ...msg.params }) : i18n.t('errors.invalid');
}

const STORAGE_KEYS = { admin: 'smartest.admin.lang', player: 'smartest.player.lang' } as const;

export function storedLanguage(surface: keyof typeof STORAGE_KEYS): Lang {
  try {
    const v = localStorage.getItem(STORAGE_KEYS[surface]);
    return v === 'en' ? 'en' : 'hy';
  } catch {
    return 'hy';
  }
}

export function storeLanguage(surface: keyof typeof STORAGE_KEYS, lang: Lang): void {
  try {
    localStorage.setItem(STORAGE_KEYS[surface], lang);
  } catch {
    /* private mode */
  }
}

export default i18n;
