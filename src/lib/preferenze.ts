// Lingua e tema: valgono per questo dispositivo e non vanno su Drive.
import { create } from 'zustand';
import i18n, { linguaDelBrowser } from '../i18n';
import { chiave } from './build-info';
import type { Lingua } from './model';

export type SceltaLingua = 'auto' | Lingua;
export type SceltaTema = 'auto' | 'chiaro' | 'scuro';

// `lindy.tema` lo legge anche lo script in index.html, prima del disegno.
const LINGUA = chiave('lingua');
const TEMA = chiave('tema');

function leggi<T extends string>(k: string, valori: readonly T[]): T | 'auto' {
  try {
    const v = localStorage.getItem(k) as T | null;
    return v && valori.includes(v) ? v : 'auto';
  } catch {
    return 'auto';
  }
}
function scrivi(k: string, v: string) {
  try {
    if (v === 'auto') localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* vale fino alla chiusura */
  }
}

export const usePreferenze = create<{
  lingua: SceltaLingua;
  tema: SceltaTema;
}>()(() => ({
  lingua: leggi(LINGUA, ['it', 'en'] as const),
  tema: leggi(TEMA, ['chiaro', 'scuro'] as const),
}));

const sistemaScuro = matchMedia('(prefers-color-scheme: dark)');

export function applicaPreferenze() {
  const { lingua, tema } = usePreferenze.getState();
  const l = lingua === 'auto' ? linguaDelBrowser() : lingua;
  if (i18n.language !== l) void i18n.changeLanguage(l);
  const scuro = tema === 'auto' ? sistemaScuro.matches : tema === 'scuro';
  const html = document.documentElement;
  html.lang = l;
  html.dataset.tema = scuro ? 'scuro' : 'chiaro';
  // Il colore della barra del telefono segue lo sfondo.
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', scuro ? '#1a1224' : '#fffaf5');
}

export function scegliLingua(lingua: SceltaLingua) {
  scrivi(LINGUA, lingua);
  usePreferenze.setState({ lingua });
  applicaPreferenze();
}
export function scegliTema(tema: SceltaTema) {
  scrivi(TEMA, tema);
  usePreferenze.setState({ tema });
  applicaPreferenze();
}

/** All'avvio, prima del primo disegno. */
export function avviaPreferenze() {
  applicaPreferenze();
  sistemaScuro.addEventListener('change', applicaPreferenze);
  addEventListener('languagechange', applicaPreferenze);
}
