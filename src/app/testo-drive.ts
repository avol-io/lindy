import { useTesti, type T } from '../i18n';
import { it } from '../i18n/it';
import { useApp } from './stato';

type Errore = keyof typeof it.drive.errori;
const isErrore = (k: string): k is Errore => k in it.drive.errori;

export const testoErrore = (t: T, code: string) =>
  t(`drive.errori.${isErrore(code) ? code : 'altro'}`);

/** L'ultimo errore in parole, o null se non ce n'è uno. */
export function useErroreDrive(): string | null {
  const { t } = useTesti();
  const note = useApp((s) => s.note);
  return note && testoErrore(t, note);
}
