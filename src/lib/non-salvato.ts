// Che cosa andrebbe perso ricaricando la pagina, e che cosa non va interrotto.
// È l'unico punto in cui si decide: lo usano schermata, banner e pagina Novità.
//
// Quasi tutto si salva subito sul dispositivo. Restano fuori i campi scritti
// e non confermati, un trascinamento in corso e i dati che il browser non
// riesce a conservare. La cronologia di "Annulla" si perde come sempre.
import { create } from 'zustand';

export type Motivo =
  | 'modulo' // campi modificati in una finestra
  | 'trascinamento'
  | 'memoria' // modifiche né sul dispositivo né su Drive
  | 'caricamento' // anteprima di un file, ancora da unire
  | 'ripasso'; // niente da perdere, ma non si interrompe chi balla

export const useNonSalvato = create<{ motivi: readonly Motivo[] }>()(() => ({
  motivi: [],
}));

export function segnala(motivo: Motivo, attivo: boolean) {
  const { motivi } = useNonSalvato.getState();
  if (motivi.includes(motivo) === attivo) return;
  useNonSalvato.setState({
    motivi: attivo ? [...motivi, motivo] : motivi.filter((m) => m !== motivo),
  });
}

export const siPuoRicaricare = () =>
  useNonSalvato.getState().motivi.length === 0;

/** Esegue `f` subito, o appena non c'è più nulla in sospeso. */
export function quandoSiPuo(f: () => void) {
  if (siPuoRicaricare()) return f();
  const smetti = useNonSalvato.subscribe(() => {
    if (!siPuoRicaricare()) return;
    smetti();
    f();
  });
}
