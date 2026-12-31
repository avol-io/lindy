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

async function app(canale: 'production' | 'beta', exp = Date.now() + 1e6) {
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
  localStorage.setItem(`${prefisso}token`, JSON.stringify({ value: 'x', exp }));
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

describe('invio allo sviluppatore', () => {
  const invia = async (permesso: number) => {
    const fatte: [string, string, string][] = [];
    vi.stubGlobal('fetch', async (url: string, o: RequestInit = {}) => {
      const { pathname } = new URL(url);
      fatte.push([o.method ?? 'GET', pathname, String(o.body ?? '')]);
      return pathname.endsWith('/permissions')
        ? Response.json({}, { status: permesso })
        : Response.json({ id: 'nuovo' });
    });
    await app('production');
    const { inviaAlloSviluppatore } = await import('./invio');
    const esito = inviaAlloSviluppatore(
      seed(),
      {
        nick: 'Anna',
        email: 'anna@example.com',
        messaggio: 'Ciao',
        lingua: 'it',
        consensi: ['ok'],
      },
      'dev@example.com',
    ).then(
      () => 'inviato',
      (e: { code: string }) => e.code,
    );
    return { esito: await esito, fatte };
  };
  it('crea un file a parte e lo condivide in sola lettura', async () => {
    const { esito, fatte } = await invia(200);
    expect(esito).toBe('inviato');
    expect(fatte.map(([m, p]) => [m, p.split('/files')[1]])).toEqual([
      ['POST', ''],
      ['POST', '/nuovo/permissions'],
    ]);
    // Senza la proprietà `app` non si confonde con i dati dell'utente.
    expect(fatte[0][2]).toContain('"appProperties":{"invio":"lindy-hop"}');
    expect(fatte[0][2]).toContain('anna@example.com');
    expect(JSON.parse(fatte[1][2])).toEqual({
      type: 'user',
      role: 'reader',
      emailAddress: 'dev@example.com',
    });
  });
  it('se la condivisione fallisce elimina il file', async () => {
    const { esito, fatte } = await invia(403);
    expect(esito).toBe('http');
    expect(fatte.at(-1)!.slice(0, 2)).toEqual([
      'DELETE',
      '/drive/v3/files/nuovo',
    ]);
  });
});

describe('accesso ricordato', () => {
  /** Google finto: `rispondi` chiude la finestra aperta per ultima. */
  function google() {
    const chieste: { login_hint?: string; prompt: string }[] = [];
    let ultima: Parameters<
      NonNullable<
        NonNullable<NonNullable<typeof window.google>['accounts']>['oauth2']
      >['initTokenClient']
    >[0];
    vi.stubGlobal('google', {
      accounts: {
        oauth2: {
          initTokenClient: (o: typeof ultima) => ({
            requestAccessToken({ prompt }: { prompt: string }) {
              ultima = o;
              chieste.push({ login_hint: o.login_hint, prompt });
            },
          }),
        },
      },
    });
    return {
      chieste,
      concedi: () =>
        ultima.callback({
          access_token: 'nuovo',
          expires_in: 3600,
          scope: 'https://www.googleapis.com/auth/drive.file',
        }),
      chiudi: () => ultima.error_callback({ type: 'popup_closed' }),
    };
  }
  const scaduto = async (chi = 'io@example.com') => {
    localStorage.setItem('lindy.google', chi);
    file.p = { app: 'lindy-hop', doc: con('Vera') };
    return app('production', 1);
  };

  it('scaduto, si rinnova da solo una volta e sincronizza', async () => {
    const g = google();
    const { drive, useApp } = await scaduto();
    expect(useApp.getState().collegato).toBe(false);
    drive.rinnova();
    drive.rinnova();
    drive.collegaOEsci(); // il pulsante, nello stesso tocco
    expect(g.chieste).toEqual([{ login_hint: 'io@example.com', prompt: '' }]);
    g.concedi();
    await vi.waitFor(() =>
      expect(useApp.getState().D.sequenze[0].nome).toBe('Vera'),
    );
    expect(useApp.getState().collegato).toBe(true);
    drive.rinnova();
    expect(g.chieste).toHaveLength(1);
    // Resta anche riaprendo l'app.
    expect(JSON.parse(localStorage.getItem('lindy.token')!).value).toBe(
      'nuovo',
    );
  });
  it('impara l’email dell’account per il rinnovo dopo', async () => {
    const g = google();
    vi.stubGlobal('fetch', async (url: string, o?: RequestInit) =>
      url.includes('/about?')
        ? Response.json({ user: { emailAddress: 'io@example.com' } })
        : finto(url, o),
    );
    const { drive } = await scaduto('1');
    drive.rinnova();
    expect(g.chieste[0].login_hint).toBeUndefined();
    g.concedi();
    await vi.waitFor(() =>
      expect(localStorage.getItem('lindy.google')).toBe('io@example.com'),
    );
  });
  it('se non riesce non insiste a ogni tocco', async () => {
    const g = google();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { drive, useApp } = await scaduto();
    drive.rinnova();
    g.chiudi();
    await vi.waitFor(() => expect(useApp.getState().note).toBe('popup_closed'));
    drive.rinnova();
    expect(g.chieste).toHaveLength(1);
    drive.sincronizzaOra(); // "Riprova"
    expect(g.chieste).toHaveLength(2);
  });
  it('non parte durante il Ripasso né dopo "Esci"', async () => {
    const g = google();
    const { drive } = await scaduto();
    const { segnala } = await import('../non-salvato');
    segnala('ripasso', true);
    drive.rinnova();
    segnala('ripasso', false);
    (await import('./google')).disconnect();
    drive.rinnova();
    expect(g.chieste).toEqual([]);
    expect(localStorage.getItem('lindy.token')).toBeNull();
  });
});
