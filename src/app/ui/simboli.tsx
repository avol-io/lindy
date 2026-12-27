// I simboli del menu. Prendono il colore del testo; le parti chiare sono lo stesso colore velato.
import type { ReactNode } from 'react';

function Simbolo({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {children}
    </svg>
  );
}

/** Sequenze: un disco sul giradischi, col braccio appoggiato. */
export function Disco() {
  return (
    <Simbolo>
      <circle cx="10" cy="13" r="9" opacity=".3" />
      <path
        d="M10 7.2A5.8 5.8 0 0 0 4.2 13M10 18.8A5.8 5.8 0 0 0 15.8 13"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="10" cy="13" r="2.8" />
      <path
        d="M20.5 3.5V10L15.5 14.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="20.5" cy="3.5" r="2" />
    </Simbolo>
  );
}

/** Blocchi: due impronte di scarpa nella stessa cornice, cioè più passi insieme. */
export function Impronte() {
  const impronta = (
    <>
      <path d="M0-6.5C2-6.5 2.7-4.5 2.5-2.5C2.3-1 1.9 0 1.8 1.2H-1.8C-1.9 0-2.3-1-2.5-2.5C-2.7-4.5-2-6.5 0-6.5Z" />
      <path d="M-1.8 2.7H1.8V4.2A1.8 1.8 0 0 1-1.8 4.2Z" />
    </>
  );
  return (
    <Simbolo>
      <rect x="1.5" y="1.5" width="21" height="21" rx="5.5" opacity=".25" />
      <g transform="translate(7.8 13.8) rotate(-8)">{impronta}</g>
      <g transform="translate(16.2 11.2) rotate(8)">{impronta}</g>
    </Simbolo>
  );
}

/** Passi: la scarpa bicolore da swing. */
export function Scarpa() {
  return (
    <Simbolo>
      <path
        d="M2.5 6H9.5C10.5 9 13 10.5 16 11.2C20 12 22 13.5 22 16.5H2.5Z"
        opacity=".3"
      />
      <path d="M2.5 6H5.5C5.3 10 6.2 13 8.5 16.5H2.5Z" />
      <path d="M16 11.2C20 12 22 13.5 22 16.5H14.5C14.3 14.5 14.8 12.7 16 11.2Z" />
      <path d="M2 17.5H22.5V18A1.5 1.5 0 0 1 21 19.5H8.5V21H2Z" />
      <path
        d="M9.3 10.2L11.3 8.6M11.3 12L13.2 10.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </Simbolo>
  );
}

/** Installa: un telefono con la freccia che porta dentro l'app. */
export function Telefono() {
  return (
    <Simbolo>
      <rect x="5" y="1.5" width="14" height="21" rx="3.5" opacity=".3" />
      <path
        d="M12 5.5V14M8.300 10.500L12 14.200L15.700 10.500M9.500 18.800H14.500"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Simbolo>
  );
}
