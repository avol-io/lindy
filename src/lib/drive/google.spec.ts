import type { Doc } from '../model';
import { baseIn, seed } from '../model';

// Un Drive finto: file per id, con l'app a cui appartengono.
interface File {
  app: string;
  doc: unknown;
}
let file: Record<string, File>;
let scritture: string[];

function finto(url: string, o: RequestInit = {}) {
  const u = new URL(url);
  const id = u.pathname.split('/files/')[1];
  if (o.method === 'PATCH') {
    scritture.push(`aggiorna ${id}`);
    file[id].doc = JSON.parse(String(o.body));
  } else if (o.method === 'POST') {
    const [meta, doc] = String(o.body)
      .split('\r\n\r\n')
      .slice(1)
      .map((x) => JSON.parse(x.split('\r\n--')[0]));
    scritture.push(`crea ${meta.name}`);
    file.nuovo = { app: meta.appProperties.app, doc };
  } else if (id) return new Response(JSON.stringify(file[id].doc));
  else {
    const app = /value='([^']+)'/.exec(u.searchParams.get('q')!)![1];
    const trovato = Object.entries(file).find(([, f]) => f.app === app);
    return Response.json({ files: trovato ? [{ id: trovato[0] }] : [] });
  }
  return Response.json({});
}

async function app(canale: 'production' | 'beta') {
  vi.resetModules();
  vi.stubGlobal('__APP_BUILD__', { version: 'v1.0.0', channel: canale });
  vi.doMock('../build-info', async () => {
    const { CANALI } = await import('../canale');
    const c = CANALI[canale];
    return {
      APP_BUILD: { version: 'v1.0.0', channel: canale },
      CANALE: c,
      chiave: (n: string) => c.prefisso + n,
    };
  });
  const prefisso = canale === 'beta' ? 'lindy-beta.' : 'lindy.';
  sessionStorage.setItem(
    `${prefisso}token`,
    JSON.stringify({ value: 'x', exp: Date.now() + 1e6 }),
  );
  // Moduli nuovi: la base va messa di nuovo, prima dello store.
  (await import('../model')).impostaBase({
    it: baseIn('it'),
    en: baseIn('en'),
  });
  return import('../../app/stato');
}
const con = (nome: string): Doc => {
  const d = seed();
  d.sequenze[0] = { ...d.sequenze[0], nome, upd: 5 };
  return d;
};

beforeEach(() => {
  file = {};
  scritture = [];
  vi.stubGlobal('fetch', async (url: string, o?: RequestInit) => finto(url, o));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.doUnmock('../build-info');
});

it('la beta parte da una copia dei dati di produzione, che non tocca', async () => {
  file.p = { app: 'lindy-hop', doc: con('Vera') };
  const { sync, useApp } = await app('beta');
  await sync();
  expect(useApp.getState().D.sequenze[0].nome).toBe('Vera');
  expect(useApp.getState().pending).toBe(false);
  expect(scritture).toEqual(['crea Lindy Hop Beta - dati app.json']);
  expect(file.nuovo.app).toBe('lindy-hop-beta');
  expect(file.p.doc).toEqual(con('Vera'));
});
it('poi la beta usa solo il suo file', async () => {
  file.p = { app: 'lindy-hop', doc: con('Vera') };
  file.b = { app: 'lindy-hop-beta', doc: con('Prova') };
  const { sync, useApp } = await app('beta');
  await sync();
  expect(useApp.getState().D.sequenze[0].nome).toBe('Prova');
  expect(scritture.filter((s) => s !== 'aggiorna b')).toEqual([]);
});
it('la produzione non guarda mai il file della beta', async () => {
  file.b = { app: 'lindy-hop-beta', doc: con('Prova') };
  const { sync, useApp } = await app('production');
  await sync();
  expect(useApp.getState().D.sequenze[0].nome).toBe(
    'Example sequence', // jsdom ha il browser in inglese
  );
  expect(scritture).toEqual(['crea Lindy Hop - dati app.json']);
  expect(file.nuovo.app).toBe('lindy-hop');
});
it('un file illeggibile non si sovrascrive', async () => {
  file.p = { app: 'lindy-hop', doc: { v: 99 } };
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const { sync, useApp } = await app('production');
  await sync();
  expect(useApp.getState().note).toBe('format');
  expect(scritture).toEqual([]);
});
it('al ritorno in primo piano sincronizza solo con modifiche o dopo 5 minuti', async () => {
  file.p = { app: 'lindy-hop', doc: con('Vera') };
  const { sync, alRitorno, useApp } = await app('production');
  await sync();
  const ultima = useApp.getState().ultimaSync!;
  expect(ultima).toBeGreaterThan(0);
  const rete = vi.fn(async (url: string, o?: RequestInit) => finto(url, o));
  vi.stubGlobal('fetch', rete);
  const finita = () =>
    vi.waitFor(() => expect(useApp.getState().busy).toBe(false));

  alRitorno();
  expect(rete).not.toHaveBeenCalled();

  useApp.setState({ pending: true });
  alRitorno();
  expect(rete).toHaveBeenCalled();
  await finita();
  expect(useApp.getState().pending).toBe(false);

  rete.mockClear();
  useApp.setState({ ultimaSync: Date.now() - 5 * 60_000 });
  alRitorno();
  expect(rete).toHaveBeenCalled();
  await finita();
});
it('una sincronizzazione fallita non conta come ultima', async () => {
  localStorage.clear();
  file.p = { app: 'lindy-hop', doc: { v: 99 } };
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const { sync, useApp } = await app('production');
  await sync();
  expect(useApp.getState().ultimaSync).toBeNull();
});
