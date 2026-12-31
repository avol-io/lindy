// "Invia allo sviluppatore": un file nel Drive dell'utente, condiviso con chi
// realizza l'app. Lo sviluppatore lo apre con Carica file, che ignora `invio`.
import { CANALE } from '../build-info';
import type { Doc, Lingua } from '../model';
import { creaECondividi } from './google';

/**
 * Chi riceve gli invii. Vuoto: la funzione non compare.
 * Da scrivere solo quando la casella esiste ed è dello sviluppatore, altrimenti
 * chi la registra per primo riceverebbe nomi ed email degli utenti.
 */
export const SVILUPPATORE: string = '';

/** Da cambiare insieme ai testi dei consensi in i18n. */
export const VERSIONE_CONSENSI = '2026-12-31';

export interface Invio {
  nick: string;
  email: string;
  messaggio: string;
  lingua: Lingua;
  /** I testi accettati, com'erano sullo schermo. */
  consensi: string[];
}

export const inviaAlloSviluppatore = (
  doc: Doc,
  dati: Invio,
  a = SVILUPPATORE,
) =>
  creaECondividi(
    `${CANALE.nomeBreve} - invio di ${dati.nick}.json`,
    {
      ...doc,
      invio: {
        ...dati,
        consensi: {
          versione: VERSIONE_CONSENSI,
          quando: new Date().toISOString(),
          testi: dati.consensi,
        },
        canale: CANALE.drive.app,
      },
    },
    a,
  );
