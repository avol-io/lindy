// L'app è già installata? E il browser sa installarla da un pulsante?
import { create } from 'zustand';
import { chiave } from '../build-info';

export type Dispositivo = 'iphone' | 'android' | 'computer';

/** Solo nei browser basati su Chromium: manca nei tipi del DOM. */
export interface InvitoInstallazione extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const INSTALLATA = chiave('installata');

function ricordata(): boolean {
  try {
    return localStorage.getItem(INSTALLATA) === '1';
  } catch {
    return false;
  }
}

/** Aperta dalla sua icona, senza la barra del browser. */
const apertaComeApp = () =>
  matchMedia('(display-mode: standalone)').matches ||
  (navigator as { standalone?: boolean }).standalone === true; // iPhone

export const useInstallazione = create<{
  installata: boolean;
  /** L'invito del browser, da usare una volta sola. */
  invito?: InvitoInstallazione;
}>()(() => ({ installata: ricordata() }));

function segna(installata: boolean) {
  try {
    if (installata) localStorage.setItem(INSTALLATA, '1');
    else localStorage.removeItem(INSTALLATA);
  } catch {
    /* vale fino alla chiusura */
  }
  useInstallazione.setState({ installata });
}

/** Da chiamare subito: il browser manda l'invito poco dopo il caricamento. */
export function osservaInstallazione() {
  if (apertaComeApp()) segna(true);
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    // Arriva solo se l'app non c'è: vale anche per chi l'ha disinstallata.
    segna(false);
    useInstallazione.setState({ invito: e as InvitoInstallazione });
  });
  addEventListener('appinstalled', () => {
    segna(true);
    useInstallazione.setState({ invito: undefined });
  });
}

/** Apre la richiesta del browser. Vero se la persona accetta. */
export async function installaApp(): Promise<boolean> {
  const { invito } = useInstallazione.getState();
  if (!invito) return false;
  useInstallazione.setState({ invito: undefined });
  await invito.prompt();
  return (await invito.userChoice).outcome === 'accepted';
}

export function dispositivo(
  { userAgent, maxTouchPoints } = navigator as Pick<
    Navigator,
    'userAgent' | 'maxTouchPoints'
  >,
): Dispositivo {
  if (/iPhone|iPad|iPod/.test(userAgent)) return 'iphone';
  // L'iPad si presenta come un Mac, ma ha lo schermo a tocco.
  if (/Macintosh/.test(userAgent) && maxTouchPoints > 1) return 'iphone';
  return /Android/.test(userAgent) ? 'android' : 'computer';
}
