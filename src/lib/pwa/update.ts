// Aggiornamenti: chi li cerca, quale versione è in attesa, quando si installa.
// Adattato da Spoticast (src/lib/pwa/update.ts).
import { create } from 'zustand';
import { APP_BUILD, chiave, type BuildInfo } from '../build-info';
import { quandoSiPuo, siPuoRicaricare } from '../non-salvato';

/** Ogni quanto un'app rimasta aperta cerca una versione nuova. */
export const UPDATE_INTERVAL_MS = 60 * 60 * 1000;

interface UpdateState {
  /** Il service worker c'è: si possono cercare aggiornamenti. */
  available: boolean;
  /** Una versione nuova è scaricata e aspetta di essere installata. */
  needRefresh: boolean;
  checking: boolean;
  /** Esito dell'ultima ricerca fatta a mano. */
  lastCheck?: 'upToDate' | 'downloading' | 'error';
  /** Versione in attesa, letta dal version.json pubblicato. */
  next?: Pick<BuildInfo, 'version' | 'releaseUrl'>;
  /** Ultima versione di cui si sono mostrate le novità su questo dispositivo. */
  seen: string;
}

export const SEEN_KEY = chiave('novita-viste');

function storeSeen(version: string) {
  try {
    localStorage.setItem(SEEN_KEY, version);
  } catch {
    // Navigazione privata: le novità potrebbero ricomparire.
  }
}

/** Al primo avvio in assoluto si parte dalla versione in uso: niente da recuperare. */
export function readSeen(): string {
  try {
    const seen = localStorage.getItem(SEEN_KEY);
    if (seen) return seen;
  } catch {
    // Navigazione privata.
  }
  storeSeen(APP_BUILD.version);
  return APP_BUILD.version;
}

export const useUpdate = create<UpdateState>()(() => ({
  available: false,
  needRefresh: false,
  checking: false,
  seen: readSeen(),
}));

/**
 * La prima volta una versione si annuncia a schermo intero; poi resta il
 * banner. Senza il suo nome (version.json non letto) c'è solo il banner.
 */
export const selectUpdatePrompt = (s: UpdateState): boolean =>
  s.needRefresh && s.next !== undefined && s.seen !== s.next.version;

/** Le novità fino a questa versione sono state mostrate, o non ce n'erano. */
export function markSeen(version: string) {
  useUpdate.setState({ seen: version });
  storeSeen(version);
}

/** "Più tardi": da ora si vede il banner. */
export function markUpdatePrompted() {
  const version = useUpdate.getState().next?.version;
  if (version) markSeen(version);
}

let registration: ServiceWorkerRegistration | undefined;
let ricarica = () => window.location.reload();
let ricaricaDecisa = false;

/** Ricarica la pagina appena non c'è nulla da perdere. */
export function ricaricaQuandoSiPuo() {
  if (ricaricaDecisa) return;
  ricaricaDecisa = true;
  quandoSiPuo(() => ricarica());
}

/**
 * Installa la versione in attesa e ricarica. Non fa nulla finché ci sono
 * modifiche non salvate: è l'unica strada, per schermata, banner e Novità.
 */
export function applyUpdate(): boolean {
  if (!siPuoRicaricare()) return false;
  const { next } = useUpdate.getState();
  // Solo salvata: la schermata resta aperta fino alla ricarica.
  if (next) storeSeen(next.version);
  const worker = registration?.waiting;
  if (!worker) {
    ricaricaQuandoSiPuo();
    return true;
  }
  // Alla prima visita la pagina non è ancora controllata da un service worker
  // e `controllerchange` non arriva: si guarda anche lo stato di quello nuovo.
  worker.addEventListener('statechange', () => {
    if (worker.state === 'activated') ricaricaQuandoSiPuo();
  });
  worker.postMessage({ type: 'SKIP_WAITING' });
  return true;
}

/**
 * Il browser cerca un service worker nuovo solo quando si apre una pagina:
 * qui si cerca ogni ora, al ritorno in primo piano e quando torna la rete.
 */
export function watchForUpdates(reg: ServiceWorkerRegistration): () => void {
  registration = reg;
  useUpdate.setState({ available: true });

  const check = () => {
    // Se il nome della versione in attesa non si era letto, si riprova.
    const { needRefresh, next } = useUpdate.getState();
    if (needRefresh && !next) void loadNextVersion();
    if (!navigator.onLine || reg.installing) return;
    reg.update().catch(() => undefined);
  };
  const onVisible = () => {
    if (document.visibilityState === 'visible') check();
  };
  const timer = setInterval(check, UPDATE_INTERVAL_MS);
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('online', check);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('online', check);
  };
}

export function markUpdateReady() {
  useUpdate.setState({ needRefresh: true, lastCheck: undefined });
  void loadNextVersion();
}

/**
 * Nome della versione in attesa. Resta vuoto se version.json non si legge o
 * descrive ancora la versione in uso (Pages può tenerne una copia vecchia).
 */
async function loadNextVersion(): Promise<void> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}version.json`, {
      cache: 'no-store',
    });
    if (!res.ok) return;
    const { version, releaseUrl } = (await res.json()) as Partial<BuildInfo>;
    if (typeof version !== 'string' || version === APP_BUILD.version) return;
    useUpdate.setState({
      next: {
        version,
        releaseUrl: typeof releaseUrl === 'string' ? releaseUrl : undefined,
      },
    });
  } catch {
    // Senza rete: resta il messaggio generico.
  }
}

/** Ricerca a mano, dalla pagina Novità. */
export async function checkForUpdate(): Promise<void> {
  if (!registration) return;
  useUpdate.setState({ checking: true, lastCheck: undefined });
  try {
    await registration.update();
    if (useUpdate.getState().needRefresh) return;
    if (registration.waiting) markUpdateReady();
    else
      useUpdate.setState({
        lastCheck: registration.installing ? 'downloading' : 'upToDate',
      });
  } catch {
    useUpdate.setState({ lastCheck: 'error' });
  } finally {
    useUpdate.setState({ checking: false });
  }
}

/** Per le prove. */
export function resetUpdate(finta: () => void = () => undefined) {
  registration = undefined;
  ricarica = finta;
  ricaricaDecisa = false;
  try {
    localStorage.removeItem(SEEN_KEY);
  } catch {
    // niente da togliere
  }
  useUpdate.setState({
    available: false,
    needRefresh: false,
    checking: false,
    lastCheck: undefined,
    next: undefined,
    seen: APP_BUILD.version,
  });
}
