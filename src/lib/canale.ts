// I due canali di pubblicazione. Tutto ciò che li distingue si decide qui:
// lo leggono l'app (tramite build-info.ts) e vite.config.mts.
export type Canale = 'production' | 'beta';

export interface DatiCanale {
  /** Percorso su www.avol.io: id, scope e start_url dell'app installata. */
  base: string;
  /**
   * Davanti a ogni chiave di localStorage e sessionStorage e a ogni cache.
   * I canali e la beta di Spoticast hanno la stessa origine.
   */
  prefisso: string;
  nome: string;
  nomeBreve: string;
  icone: string;
  /** File dell'app su Google Drive: uno per canale. */
  drive: { app: string; file: string };
}

export const CANALI: Record<Canale, DatiCanale> = {
  production: {
    base: '/lindy/',
    prefisso: 'lindy.',
    nome: 'Sequenze Lindy Hop',
    nomeBreve: 'Lindy Hop',
    icone: 'icons/',
    drive: { app: 'lindy-hop', file: 'Lindy Hop - dati app.json' },
  },
  beta: {
    base: '/lindy-beta/',
    prefisso: 'lindy-beta.',
    nome: 'Lindy Beta',
    nomeBreve: 'Lindy Beta',
    icone: 'icons-beta/',
    drive: { app: 'lindy-hop-beta', file: 'Lindy Hop Beta - dati app.json' },
  },
};
