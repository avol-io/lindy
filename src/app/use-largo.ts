import { useSyncExternalStore } from 'react';

const largo = matchMedia('(min-width:760px)');
const ascolta = (f: () => void) => {
  largo.addEventListener('change', f);
  return () => largo.removeEventListener('change', f);
};

/** Schermo largo: 32 tempi per riga invece di 16. */
export const useLargo = () =>
  useSyncExternalStore(ascolta, () => largo.matches);
