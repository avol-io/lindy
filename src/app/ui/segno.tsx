// I segni nei pulsanti e nei testi, disegnati tutti sulla stessa griglia 24×24:
// tratto da 2.5 con punte tonde, colore del testo. Sono solo decorativi: il nome
// del pulsante sta nel testo o in aria-label.
import type { ReactNode } from 'react';

const SEGNI = {
  piu: <path d="M12 5v14M5 12h14" />,
  meno: <path d="M5 12h14" />,
  chiudi: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  su: <path d="M12 19V5M6 11l6-6 6 6" />,
  giu: <path d="M12 5v14M6 13l6 6 6-6" />,
  indietro: <path d="M19 12H5M11 6l-6 6 6 6" />,
  avanti: <path d="M5 12h14M13 6l6 6-6 6" />,
  modifica: <path d="M4 20l1-4.500L16.5 4l3.500 3.500L8.500 19z" />,
  annulla: (
    <path d="M8.5 4L4 8.500l4.5 4.500M4.5 8.500H14a5.5 5.5 0 0 1 0 11H8" />
  ),
  ripeti: (
    <path d="M15.500 4L20 8.500l-4.500 4.500M19.500 8.500H10a5.500 5.500 0 0 0 0 11h6" />
  ),
  mostra: <path d="M5.5 15l6.5-6.5 6.5 6.5" />,
  nascondi: <path d="M5.5 9l6.5 6.500L18.5 9" />,
  apri: <path d="M9 5.500l6.5 6.500L9 18.5" />,
  puntini: (
    <>
      <circle cx="5" cy="12" r="1" fill="currentColor" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
      <circle cx="19" cy="12" r="1" fill="currentColor" />
    </>
  ),
  segue: <path d="M5 4v6a5 5 0 0 0 5 5h9M14 10l5 5-5 5" />,
  completa: <path d="M4.5 12.500l5 5L19.5 7" />,
  ripasso: <path d="M7 5v14l11.5-7z" fill="currentColor" />,
  nota: (
    <>
      <path d="M9 17.500V6l10-2v11.5" />
      <circle cx="6.5" cy="17.5" r="2.5" fill="currentColor" />
      <circle cx="16.5" cy="15.5" r="2.5" fill="currentColor" />
    </>
  ),
  foglietto: <path d="M5 4h14v10l-5 6H5zM19 14h-5v6M9 9h6" />,
  posizione: (
    <>
      <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" />
      <circle cx="12" cy="10" r="1.5" fill="currentColor" />
    </>
  ),
  attenzione: (
    <>
      <path d="M12 3.500L2.5 20.500h19z" />
      <path d="M12 10v4M12 17.200v.1" />
    </>
  ),
  impostazioni: (
    <>
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <path d="M12 6V2.800M12 18v3.200M6 12H2.800M18 12h3.200M7.760 7.760L5.5 5.500M16.240 16.240l2.260 2.260M7.760 16.240L5.5 18.500M16.240 7.760l2.260-2.260" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type NomeSegno = keyof typeof SEGNI;

export const Segno = ({ n }: { n: NomeSegno }) => (
  <i className={`segno segno-${n}`} aria-hidden="true">
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {SEGNI[n]}
    </svg>
  </i>
);
