// Dati, passi di default, regole di collegamento, unione delle copie.
// Nessun accesso alla pagina, alla rete o alle traduzioni.

export type Tipo = 'passi' | 'blocchi' | 'categorie' | 'sequenze';
export type Lingua = 'it' | 'en';
/** Posizioni: sono codici salvati nei dati, non testi da tradurre. */
export type Partenza = '' | 'aperta' | 'chiusa' | 'ovunque';
export type Arrivo = '' | 'aperta' | 'chiusa' | 'come partenza';
/** 'libera': inizio della sequenza. null: non si sa. */
export type Posizione = 'libera' | 'aperta' | 'chiusa' | null;
export type TipoParte = 'aaba' | 'blues' | 'frase';

interface Base {
  id: string;
  nome: string;
  upd: number;
}
export interface Passo extends Base {
  cat: string;
  durata: number | '';
  da: Partenza;
  a: Arrivo;
  desc: string;
  video?: string;
}
export interface Voce {
  ref: string;
  dur?: number;
}
export interface Blocco extends Base {
  items: Voce[];
}
export type Categoria = Base;
export interface Pezzo extends Voce {
  id: string;
  t: number;
}
export interface Frase {
  id: string;
  items: Pezzo[];
}
export interface Parte {
  id: string;
  tipo: TipoParte | 'blocco';
  /** Forzata solo nella vista blocchi; non si salva. */
  len?: number;
  frasi: Frase[];
}
export interface Sezione {
  id: string;
  nome: string;
  parti: Parte[];
}
/** Ciò che serve al trenino: una sequenza, o un blocco visto come sequenza. */
export interface Treno {
  sezioni: Sezione[];
}
export interface Brano {
  titolo: string;
  link: string;
  bpm: number | '';
}
export interface Sequenza extends Base, Treno {
  brano: Brano;
}
/** Il documento salvato: solo ciò che è dell'utente. */
export interface Doc {
  v: 2;
  passi: Passo[];
  blocchi: Blocco[];
  categorie: Categoria[];
  sequenze: Sequenza[];
  /** Eliminazioni e ripristini: id → quando. */
  tomb: Record<string, number>;
}
/** Doc con i default aggiunti: lo restituisce resolve(). */
export interface Db extends Doc {
  /** Nome mostrato al posto di un passo che non esiste più. */
  mancante: string;
}
export interface Elementi {
  passi: Passo;
  blocchi: Blocco;
  categorie: Categoria;
  sequenze: Sequenza;
}

/** Perché un passo non si collega o è da verificare. Il testo sta in i18n. */
export type Avviso =
  | { k: 'mancante' }
  | { k: 'partenzaIgnota'; nome: string }
  | { k: 'arrivoIgnoto' }
  | { k: 'posizione'; nome: string; pos: Partenza; da: Partenza }
  | { k: 'dopo'; nome: string; pos: Posizione };

/** ok: si collega. unk: manca un dato. bad: non si collega. */
export type Stato = 'ok' | 'unk' | 'bad';

export const KINDS: Tipo[] = ['passi', 'blocchi', 'categorie', 'sequenze'];
const START = ['aperta', 'chiusa', 'ovunque'];
const END = ['aperta', 'chiusa', 'come partenza'];
export const PROVVISORIA = 8; // tempi occupati da un passo senza durata

// Tipi di parte musicale: lettera di ogni frase e tempi per frase.
export const PARTI: Record<TipoParte, { frasi: string[]; len: number }> = {
  aaba: { frasi: ['A', 'A', 'B', 'A'], len: 32 },
  blues: { frasi: ['1', '2', '3'], len: 16 },
  frase: { frasi: [''], len: 32 },
};
export const TIPI_PARTE: TipoParte[] = ['aaba', 'blues', 'frase'];
export const isTipoParte = (t: unknown): t is TipoParte =>
  typeof t === 'string' && Object.hasOwn(PARTI, t);

// ---------- Default: stanno nell'app, su Drive va solo la versione modificata ----------
const p = (
  id: string,
  nome: string,
  cat: string,
  durata: number,
  da: Partenza,
  a: Arrivo,
  desc: string,
): Passo => ({ id, nome, cat, durata, da, a, desc, upd: 0 });

export const DEFAULT_PASSI: Passo[] = [
  p(
    'P1',
    'Send Out',
    'base',
    8,
    'chiusa',
    'aperta',
    'Crea distanza tra leader e follower. Spesso apre la sequenza.',
  ),
  p(
    'P2',
    'Cambio Basic',
    'base',
    6,
    'aperta',
    'aperta',
    'Leader e follower si scambiano di posto.',
  ),
  p(
    'P3',
    'Cambio Cross Hand',
    'base',
    6,
    'aperta',
    'aperta',
    'Cambio di posto con connessione delle mani incrociata.',
  ),
  p(
    'P4',
    'Pull In',
    'base',
    6,
    'aperta',
    'chiusa',
    'Richiama il follower verso il leader e riduce la distanza.',
  ),
  p(
    'P5',
    'Rock Step',
    'base',
    2,
    'ovunque',
    'come partenza',
    'Movimento ritmico: trasferimento del peso avanti e indietro.',
  ),
  p(
    'P6',
    'Break',
    'break',
    8,
    'ovunque',
    'come partenza',
    'Pausa o accento, collegato alla musica.',
  ),
];
export const DEFAULT_CATEGORIE: Categoria[] = [
  { id: 'base', nome: 'Passi base', upd: 0 },
  { id: 'break', nome: 'Break', upd: 0 },
];
// Traduzioni dei default. Valgono finché l'utente non li modifica.
const INGLESE: Record<string, { nome: string; desc?: string }> = {
  P1: {
    nome: 'Send Out',
    desc: 'Creates distance between leader and follower. Often opens the sequence.',
  },
  P2: {
    nome: 'Basic Change',
    desc: 'Leader and follower change places.',
  },
  P3: {
    nome: 'Cross Hand Change',
    desc: 'Change of places with a crossed hand connection.',
  },
  P4: {
    nome: 'Pull In',
    desc: 'Brings the follower back towards the leader and closes the distance.',
  },
  P5: {
    nome: 'Rock Step',
    desc: 'Rhythmic movement: the weight shifts back and forth.',
  },
  P6: { nome: 'Break', desc: 'A pause or an accent, tied to the music.' },
  base: { nome: 'Basic moves' },
  break: { nome: 'Break' },
};
const inLingua = <T extends Base>(l: T[], lingua: Lingua): T[] =>
  lingua === 'it' ? l : l.map((x) => ({ ...x, ...INGLESE[x.id] }));

export const isDefault = (id: string | null) =>
  DEFAULT_PASSI.some((x) => x.id === id) ||
  DEFAULT_CATEGORIE.some((x) => x.id === id);

// Documento salvato + default = ciò che l'app mostra e controlla.
const over = <T extends Base>(def: T[], list: T[]): T[] => [
  ...def.map((d) => list.find((x) => x.id === d.id) || d),
  ...list.filter((x) => !def.some((d) => d.id === x.id)),
];
export const resolve = (doc: Doc, lingua: Lingua = 'it'): Db => ({
  ...doc,
  passi: over(inLingua(DEFAULT_PASSI, lingua), doc.passi),
  categorie: over(inLingua(DEFAULT_CATEGORIE, lingua), doc.categorie),
  mancante: lingua === 'it' ? 'Passo mancante' : 'Missing move',
});

export const newId = (kind: string) =>
  kind[0].toUpperCase() + crypto.randomUUID().slice(0, 8);
export function newParte(tipo: TipoParte, id = newId('parte')): Parte {
  return {
    id,
    tipo,
    frasi: PARTI[tipo].frasi.map((_, i) => ({
      id: `${id}-f${i + 1}`,
      items: [],
    })),
  };
}

export function seed(lingua: Lingua = 'it'): Doc {
  const [blocco, sequenza] =
    lingua === 'it'
      ? ['Blocco', 'Sequenza di esempio']
      : ['Block', 'Example sequence'];
  return sanitize(
    {
      v: 1,
      passi: [],
      tomb: {},
      blocchi: [
        {
          id: 'B1',
          nome: `${blocco} 1`,
          items: ['P1', 'P2', 'P3', 'P4'],
          upd: 0,
        },
        { id: 'B2', nome: `${blocco} 2`, items: ['P5', 'P6'], upd: 0 },
      ],
      sequenze: [{ id: 'S1', nome: sequenza, items: ['B1', 'B2'], upd: 0 }],
    },
    lingua,
  );
}

// ---------- Lettura e migrazione ----------
// Dati di provenienza ignota: ogni campo si controlla prima di usarlo.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ignoto = any;
export class ErroreFormato extends Error {
  code = 'format' as const;
}

const int = (x: unknown, min: number, max: number) => {
  const n = Math.round(Number(x));
  return n >= min && n <= max ? n : 0;
};
const arr = (x: unknown): Ignoto[] => (Array.isArray(x) ? x : []);
const ok = (o: Ignoto) => o && o.id;
const base = (o: Ignoto): Base => ({
  id: String(o.id),
  nome: String(o.nome ?? ''),
  upd: +o.upd || 0,
});
const withDur = <T extends object>(o: T, dur: unknown): T & { dur?: number } =>
  int(dur, 1, 64) ? { ...o, dur: int(dur, 1, 64) } : o;
const passo = (o: Ignoto): Passo => ({
  ...base(o),
  cat: String(o.cat || 'base'),
  durata: int(o.durata, 1, 64) || '',
  da: START.includes(o.da) ? o.da : '',
  a: END.includes(o.a) ? o.a : '',
  desc: String(o.desc ?? ''),
  ...(o.video && { video: String(o.video) }), // link YouTube, facoltativo
});

/**
 * Accetta solo un documento riconoscibile; lancia ErroreFormato se non lo è.
 * `lingua` è solo per seed(): i dati veri migrano sempre allo stesso modo, così
 * due dispositivi in lingue diverse ottengono lo stesso risultato.
 */
export function sanitize(doc: Ignoto, lingua: Lingua = 'it'): Doc {
  if (doc?.v === 1) doc = migrate(doc, lingua);
  if (!doc || doc.v !== 2 || !KINDS.every((k) => Array.isArray(doc[k])))
    throw new ErroreFormato('Documento non riconosciuto');
  return {
    v: 2,
    passi: doc.passi.filter(ok).map(passo),
    blocchi: doc.blocchi.filter(ok).map((o: Ignoto) => ({
      ...base(o),
      items: arr(o.items)
        .filter((i) => i?.ref)
        .map((i) => withDur({ ref: String(i.ref) }, i.dur)),
    })),
    categorie: doc.categorie.filter(ok).map(base),
    sequenze: doc.sequenze.filter(ok).map((o: Ignoto) => ({
      ...base(o),
      brano: {
        titolo: String(o.brano?.titolo ?? ''),
        link: String(o.brano?.link ?? ''),
        bpm: int(o.brano?.bpm, 1, 400) || '',
      },
      sezioni: arr(o.sezioni)
        .filter(ok)
        .map((s) => ({
          id: String(s.id),
          nome: String(s.nome ?? ''),
          parti: arr(s.parti)
            .filter((x) => ok(x) && isTipoParte(x.tipo))
            .map((x) => {
              const frasi = arr(x.frasi)
                .filter(ok)
                .map((f) => ({
                  id: String(f.id),
                  items: arr(f.items)
                    .filter((i) => ok(i) && i.ref)
                    .map((i) =>
                      withDur(
                        {
                          id: String(i.id),
                          ref: String(i.ref),
                          t: Math.max(0, Math.round(+i.t) || 0),
                        },
                        i.dur,
                      ),
                    ),
                }));
              return {
                id: String(x.id),
                tipo: x.tipo,
                frasi: [
                  ...frasi,
                  ...newParte(x.tipo, String(x.id)).frasi.slice(frasi.length),
                ],
              };
            }),
        })),
    })),
    tomb: Object.fromEntries(
      Object.entries(doc.tomb || {}).map(([id, t]) => [id, Number(t) || 0]),
    ),
  };
}

// v1 → v2. Gli id derivano da quelli esistenti: due dispositivi ottengono lo stesso risultato.
function migrate(doc: Ignoto, lingua: Lingua): Ignoto {
  if (!['passi', 'blocchi', 'sequenze'].every((k) => Array.isArray(doc[k])))
    throw new ErroreFormato('Documento v1 non riconosciuto');
  const passi = doc.passi
    .filter(ok)
    .filter((o: Ignoto) => +o.upd > 0 || !isDefault(o.id))
    .map((o: Ignoto) => {
      const d = DEFAULT_PASSI.find((x) => x.id === o.id);
      return {
        ...o,
        cat: d?.cat || 'base',
        durata: o.durata || d?.durata || '',
        da: o.da || d?.da || '',
        a: o.a || d?.a || '',
      };
    });
  const blocchi = doc.blocchi.filter(ok).map((o: Ignoto) => ({
    ...o,
    items: arr(o.items).map((ref) => ({ ref })),
  }));
  const db = resolve({
    v: 2,
    passi: passi.map(passo),
    blocchi,
    categorie: [],
    sequenze: [],
    tomb: {},
  });
  const sequenze = doc.sequenze.filter(ok).map((o: Ignoto) => {
    const parti = [newParte('aaba', `${o.id}-c1`)];
    let T = 0;
    arr(o.items)
      .map(String)
      .forEach((ref, n) => {
        while (T >= parti.length * 128)
          parti.push(newParte('aaba', `${o.id}-c${parti.length + 1}`));
        parti
          .at(-1)!
          .frasi[
            Math.floor((T % 128) / 32)
          ].items.push({ id: `${o.id}-i${n + 1}`, ref, t: T % 32 });
        T += durOf(db, { ref });
      });
    const nome = lingua === 'it' ? 'Tema' : 'Theme';
    return { ...o, sezioni: [{ id: `${o.id}-s1`, nome, parti }] };
  });
  return { v: 2, passi, blocchi, categorie: [], sequenze, tomb: doc.tomb };
}

// ---------- Unione ----------
const canon = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(canon)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.entries(v)
            .sort(([a], [b]) => (a < b ? -1 : 1))
            .map(([k, x]) => [k, canon(x)]),
        )
      : v;
const text = (o: unknown) => JSON.stringify(canon(o));
const newer = (x: Base, y: Base) =>
  x.upd > y.upd || (x.upd === y.upd && text(x) > text(y));

// Per ogni elemento vince la modifica più recente, eliminazioni e ripristini compresi.
export function merge(a: Doc, b: Doc): Doc {
  const tomb = { ...a.tomb };
  for (const [id, t] of Object.entries(b.tomb))
    tomb[id] = Math.max(t, tomb[id] || 0);
  const unisci = <T extends Base>(x: T[], y: T[]): T[] => {
    const m = new Map(x.map((o) => [o.id, o]));
    for (const o of y) {
      const c = m.get(o.id);
      if (!c || newer(o, c)) m.set(o.id, o);
    }
    return [...m.values()].filter((o) => !(tomb[o.id] >= o.upd));
  };
  return {
    v: 2,
    tomb,
    passi: unisci(a.passi, b.passi),
    blocchi: unisci(a.blocchi, b.blocchi),
    categorie: unisci(a.categorie, b.categorie),
    sequenze: unisci(a.sequenze, b.sequenze),
  };
}
const byId = (d: Ignoto) => ({
  ...d,
  ...Object.fromEntries(
    KINDS.map((k) => [
      k,
      [...(d[k] || [])].sort((x, y) => (x.id < y.id ? -1 : 1)),
    ]),
  ),
});
/** `b` può essere anche un documento letto da Drive e non ancora controllato. */
export const same = (a: Doc, b: unknown) => text(byId(a)) === text(byId(b));

// ---------- Regole ----------
export const frasiDi = (seq: Treno): Frase[] =>
  seq.sezioni.flatMap((s) => s.parti.flatMap((x) => x.frasi));
export const usedIn = (db: Doc, id: string): string[] =>
  [
    ...db.blocchi.filter((b) => b.items.some((i) => i.ref === id)),
    ...db.sequenze.filter((s) =>
      frasiDi(s).some((f) => f.items.some((i) => i.ref === id)),
    ),
  ].map((x) => x.nome);

// Durata di un elemento {ref, dur?}: passo o blocco.
export function durOf(db: Doc, item: Voce): number {
  if (item.dur) return item.dur;
  const b = db.blocchi.find((x) => x.id === item.ref);
  if (b?.items.length)
    return b.items.reduce((n, i) => n + durOf({ ...db, blocchi: [] }, i), 0);
  return db.passi.find((x) => x.id === item.ref)?.durata || PROVVISORIA;
}

/** Un passo dentro il percorso: da dove parte, dove arriva, se si collega. */
export interface Segmento {
  st: Stato;
  why: Avviso | null;
  from: Posizione;
  to: Posizione;
  dur: number;
  stima: boolean;
  s: Pick<Passo, 'nome' | 'cat'>;
}
export interface Percorso {
  st: Stato;
  why: Avviso | null;
  segs: Segmento[];
  to: Posizione;
  name: string;
  isBlock: boolean;
  stima: boolean;
}

// Controlla un passo partendo da `pos`.
function runStep(db: Db, item: Voce, pos: Posizione): Segmento {
  const s = db.passi.find((x) => x.id === item.ref);
  const dur = durOf({ ...db, blocchi: [] }, item);
  if (!s)
    return {
      st: 'bad',
      why: { k: 'mancante' },
      from: pos,
      to: null,
      dur,
      stima: !item.dur,
      s: { nome: db.mancante, cat: '' },
    };
  let st: Stato = 'ok';
  let why: Avviso | null = null;
  let from = pos;
  if (!s.da) {
    st = 'unk';
    why = { k: 'partenzaIgnota', nome: s.nome };
    if (pos === 'libera') from = null;
  } else if (s.da !== 'ovunque') {
    from = s.da;
    if (pos === null) {
      st = 'unk';
      why = { k: 'arrivoIgnoto' };
    } else if (pos !== 'libera' && pos !== s.da) {
      st = 'bad';
      why = { k: 'posizione', nome: s.nome, pos, da: s.da };
    }
  }
  return {
    st,
    why,
    from,
    to: s.a === 'come partenza' ? from : s.a || null,
    dur,
    stima: !item.dur && !s.durata,
    s,
  };
}

const RANK: Record<Stato, number> = { ok: 0, unk: 1, bad: 2 };

// Come runStep, ma l'elemento può essere anche un blocco: si controllano tutti i suoi passi.
export function run(db: Db, item: Voce, pos: Posizione): Percorso {
  const b = db.blocchi.find((x) => x.id === item.ref);
  const segs: Segmento[] = [];
  let st: Stato = 'ok';
  let why: Avviso | null = null;
  let q = pos;
  for (const i of b ? b.items : [item]) {
    const r = runStep(db, i, q);
    segs.push(r);
    if (RANK[r.st] > RANK[st]) ({ st, why } = r);
    q = r.to;
  }
  return {
    st,
    why,
    segs,
    to: q,
    name: b ? b.nome : segs[0].s.nome,
    isBlock: !!b,
    stima: !segs.length || segs.some((s) => s.stima),
  };
}
