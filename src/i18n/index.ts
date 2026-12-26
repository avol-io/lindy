import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import type { Lingua } from '../lib/model';
import { en } from './en';
import { it, type Dizionario } from './it';

declare module 'i18next' {
  interface CustomTypeOptions {
    resources: { translation: Dizionario };
  }
}

export const LINGUE = { it: 'Italiano', en: 'English' };

export function linguaDelBrowser(): Lingua {
  const preferite = navigator.languages?.length
    ? navigator.languages
    : [navigator.language];
  for (const l of preferite) {
    const base = l.slice(0, 2).toLowerCase();
    if (base === 'it' || base === 'en') return base;
  }
  return 'en';
}

void i18n.use(initReactI18next).init({
  resources: { it: { translation: it }, en: { translation: en } },
  lng: linguaDelBrowser(),
  fallbackLng: 'it',
  interpolation: { escapeValue: false }, // ci pensa React
});

export const linguaAttuale = () => i18n.language as Lingua;

/** t e lingua, che ridisegnano il componente quando la lingua cambia. */
export function useTesti() {
  const { t, i18n } = useTranslation();
  return { t, lingua: i18n.language as Lingua };
}
export type T = ReturnType<typeof useTesti>['t'];

export default i18n;
