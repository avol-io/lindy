import { segnala } from '../non-salvato';
import {
  applyUpdate,
  checkForUpdate,
  markUpdatePrompted,
  markUpdateReady,
  readSeen,
  resetUpdate,
  ricaricaQuandoSiPuo,
  SEEN_KEY,
  selectUpdatePrompt,
  UPDATE_INTERVAL_MS,
  useUpdate,
  watchForUpdates,
} from './update';

const registrazione = (o: Partial<ServiceWorkerRegistration> = {}) =>
  ({
    installing: null,
    waiting: null,
    update: vi.fn().mockResolvedValue(undefined),
    ...o,
  }) as unknown as ServiceWorkerRegistration;
/** Un service worker in attesa, che si attiva quando glielo si chiede. */
function inAttesa() {
  const w = Object.assign(new EventTarget(), {
    state: 'installed',
    postMessage: vi.fn(() => {
      w.state = 'activated';
      w.dispatchEvent(new Event('statechange'));
    }),
  });
  return w;
}
const pubblicata = (version: string) =>
  vi.fn(async () => Response.json({ version }));

describe('aggiornamenti', () => {
  let ferma: (() => void) | undefined;
  const ricarica = vi.fn();

  beforeEach(() => {
    ricarica.mockClear();
    resetUpdate(ricarica);
  });
  afterEach(() => {
    ferma?.();
    ferma = undefined;
    for (const m of ['modulo', 'trascinamento', 'memoria', 'ripasso'] as const)
      segnala(m, false);
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('cerca ogni ora, al ritorno in primo piano e quando torna la rete', () => {
    vi.useFakeTimers();
    const reg = registrazione();
    ferma = watchForUpdates(reg);
    vi.advanceTimersByTime(UPDATE_INTERVAL_MS);
    expect(reg.update).toHaveBeenCalledTimes(1);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(reg.update).toHaveBeenCalledTimes(2);
    window.dispatchEvent(new Event('online'));
    expect(reg.update).toHaveBeenCalledTimes(3);
  });

  it('non cerca senza rete', () => {
    vi.useFakeTimers();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const reg = registrazione();
    ferma = watchForUpdates(reg);
    vi.advanceTimersByTime(UPDATE_INTERVAL_MS);
    expect(reg.update).not.toHaveBeenCalled();
  });

  it("dice l'esito della ricerca a mano", async () => {
    vi.stubGlobal('fetch', pubblicata('v9.0.0'));
    const reg = registrazione();
    ferma = watchForUpdates(reg);
    await checkForUpdate();
    expect(useUpdate.getState().lastCheck).toBe('upToDate');
    vi.mocked(reg.update).mockRejectedValueOnce(new Error('offline'));
    await checkForUpdate();
    expect(useUpdate.getState().lastCheck).toBe('error');
    Object.assign(reg, { waiting: {} });
    await checkForUpdate();
    expect(useUpdate.getState().needRefresh).toBe(true);
  });

  it('annuncia una versione una volta sola', async () => {
    vi.stubGlobal('fetch', pubblicata('v9.0.0'));
    markUpdateReady();
    expect(selectUpdatePrompt(useUpdate.getState())).toBe(false); // manca il nome
    await vi.waitFor(() =>
      expect(selectUpdatePrompt(useUpdate.getState())).toBe(true),
    );
    markUpdatePrompted();
    expect(selectUpdatePrompt(useUpdate.getState())).toBe(false);
    expect(localStorage.getItem(SEEN_KEY)).toBe('v9.0.0');
    useUpdate.setState({ next: { version: 'v9.1.0' } });
    expect(selectUpdatePrompt(useUpdate.getState())).toBe(true);
  });

  it('riprova a leggere il nome della versione al ritorno in primo piano', async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new Error('offline'));
    fetchMock.mockImplementation(pubblicata('v9.0.0'));
    vi.stubGlobal('fetch', fetchMock);
    ferma = watchForUpdates(registrazione());
    markUpdateReady();
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r));
    expect(useUpdate.getState().next).toBeUndefined();
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.waitFor(() =>
      expect(useUpdate.getState().next?.version).toBe('v9.0.0'),
    );
  });

  it('al primo avvio parte dalla versione in uso', () => {
    expect(readSeen()).toBe(__APP_BUILD__.version);
    localStorage.setItem(SEEN_KEY, 'v1.0.0');
    expect(readSeen()).toBe('v1.0.0');
  });

  it('installa e ricarica una volta sola', () => {
    const w = inAttesa();
    ferma = watchForUpdates(
      registrazione({ waiting: w as unknown as ServiceWorker }),
    );
    expect(applyUpdate()).toBe(true);
    expect(w.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
    ricaricaQuandoSiPuo(); // arriva anche controllerchange
    expect(ricarica).toHaveBeenCalledTimes(1);
  });

  it.each(['modulo', 'trascinamento', 'memoria', 'ripasso'] as const)(
    'non installa mentre c’è qualcosa in sospeso: %s',
    (motivo) => {
      const w = inAttesa();
      ferma = watchForUpdates(
        registrazione({ waiting: w as unknown as ServiceWorker }),
      );
      segnala(motivo, true);
      expect(applyUpdate()).toBe(false);
      expect(w.postMessage).not.toHaveBeenCalled();
      segnala(motivo, false);
      expect(applyUpdate()).toBe(true);
      expect(ricarica).toHaveBeenCalledTimes(1);
    },
  );

  it("se installa un'altra scheda, questa aspetta le proprie modifiche", () => {
    segnala('modulo', true);
    segnala('trascinamento', true);
    ricaricaQuandoSiPuo();
    segnala('trascinamento', false);
    expect(ricarica).not.toHaveBeenCalled();
    segnala('modulo', false);
    expect(ricarica).toHaveBeenCalledTimes(1);
  });
});
