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

/** Chi ha creato o modificato un elemento. */
export interface Autore {
  /** Codice casuale della persona, o LINDY per i contenuti di base. */
  cod: string;
  nick?: string;
  quando: number;
}
/** L'utente. Va su Drive con i dati, mai nei file condivisi. */
export interface Io {
  cod: string;
  nick: string;
  upd: number;
  /** Codici creati su altri dispositivi prima di unire i dati: sempre lui. */
  altri: string[];
}
interface Base {
  id: string;
  nome: string;
  upd: number;
  /**
   * Dal primo all'ultimo. Vuoto: non si sa. Se manca lo ricava autoriDi():
   * il formato v4 non lo aveva.
   */
  autori?: Autore[];
}
export interface Passo extends Base {
  cat: string;
  /** Vuota: da precisare. 0: segnaposto, non occupa tempi. */
  durata: number | '';
  da: Partenza;
  a: Arrivo;
  desc: string;
  video?: string;
}
export interface Voce {
  ref: string;
  dur?: number;
  /** Testo di un segnaposto valido solo qui, al posto del nome del passo. */
  nota?: string;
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
  /** Scelto dall'utente. Se manca vale la posizione: "Frase 1". */
  nome?: string;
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
  v: 5;
  passi: Passo[];
  blocchi: Blocco[];
  categorie: Categoria[];
  sequenze: Sequenza[];
  /** Eliminazioni e ripristini: id → quando. */
  tomb: Record<string, number>;
  /** Manca finché l'utente non modifica o esporta qualcosa. */
  io?: Io;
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
/** `ref` e `cat` di una nota scritta sul posto: non è tra i passi. */
export const NOTA = 'nota';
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

// ---------- Configurazione di base ----------
// Sta in public/base/, un file per lingua nello stesso formato di quello su
// Drive. La carica lib/base.ts prima di tutto il resto.
let base: Record<Lingua, Doc> | null = null;

const mai = <T extends Base>(l: T[]): T[] => l.map((x) => ({ ...x, upd: 0 }));
/** `upd` 0: qualunque modifica dell'utente è più recente. */
export function impostaBase(file: Record<Lingua, unknown>) {
  const leggi = (x: unknown): Doc => {
    const d = sanitize(x);
    return {
      v: 5,
      passi: mai(d.passi),
      blocchi: mai(d.blocchi),
      categorie: mai(d.categorie),
      sequenze: mai(d.sequenze),
      tomb: {},
    };
  };
  base = { it: leggi(file.it), en: leggi(file.en) };
}
export function baseIn(lingua: Lingua): Doc {
  if (!base) throw new Error('Configurazione di base non caricata');
  return base[lingua];
}

export const isDefault = (id: string | null) =>
  baseIn('it').passi.some((x) => x.id === id) ||
  baseIn('it').categorie.some((x) => x.id === id);

// Documento salvato + default = ciò che l'app mostra e controlla.
const over = <T extends Base>(def: T[], list: T[]): T[] => [
  ...def.map((d) => list.find((x) => x.id === d.id) || d),
  ...list.filter((x) => !def.some((d) => d.id === x.id)),
];
export const resolve = (doc: Doc, lingua: Lingua = 'it'): Db => ({
  ...doc,
  passi: over(baseIn(lingua).passi, doc.passi),
  categorie: over(baseIn(lingua).categorie, doc.categorie),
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

/** Primo avvio: blocchi e sequenze di base diventano dell'utente. */
export const seed = (lingua: Lingua = 'it'): Doc =>
  structuredClone({ ...baseIn(lingua), passi: [], categorie: [] });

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
const testo = (x: unknown) => String(x ?? '').trim();
const autore = (a: Ignoto): Autore => ({
  cod: String(a.cod),
  ...(testo(a.nick) && { nick: testo(a.nick).slice(0, MAX_NICK) }),
  quando: +a.quando || 0,
});
const comune = (o: Ignoto): Base => ({
  id: String(o.id),
  nome: String(o.nome ?? ''),
  upd: +o.upd || 0,
  ...(Array.isArray(o.autori) && {
    autori: o.autori.filter((a: Ignoto) => a?.cod).map(autore),
  }),
});
const chiSono = (x: Ignoto): { io?: Io } =>
  x?.cod
    ? {
        io: {
          cod: String(x.cod),
          nick: testo(x.nick).slice(0, MAX_NICK),
          upd: +x.upd || 0,
          altri: arr(x.altri).map(String),
        },
      }
    : {};
/** `dur` e `nota` si salvano solo se ci sono. */
const voce = (i: Ignoto): Voce => ({
  ref: String(i.ref),
  ...(int(i.dur, 1, 64) && { dur: int(i.dur, 1, 64) }),
  ...(testo(i.nota) && { nota: testo(i.nota) }),
});
const passo = (o: Ignoto): Passo => ({
  ...comune(o),
  cat: String(o.cat || 'base'),
  durata: o.durata === 0 ? 0 : int(o.durata, 1, 64) || '',
  da: START.includes(o.da) ? o.da : '',
  a: END.includes(o.a) ? o.a : '',
  desc: String(o.desc ?? ''),
  ...(o.video && { video: String(o.video) }), // link YouTube, facoltativo
});

/** Si salva solo se c'è, così due copie uguali restano uguali. */
const nomeFrase = (x: unknown): { nome?: string } => {
  const nome = testo(x);
  return nome ? { nome } : {};
};

/** Accetta solo un documento riconoscibile; lancia ErroreFormato se non lo è. */
export function sanitize(doc: Ignoto): Doc {
  if (doc?.v === 1) doc = migrate(doc);
  // Da v2 a v3 le frasi possono avere un nome e un Chorus può essere incompleto.
  // Da v3 a v4 un passo può durare 0 tempi. Da v4 a v5 ci sono gli autori.
  // In tutti i casi non c'è nulla da cambiare.
  if (
    !doc ||
    ![2, 3, 4, 5].includes(doc.v) ||
    !KINDS.every((k) => Array.isArray(doc[k]))
  )
    throw new ErroreFormato('Documento non riconosciuto');
  return {
    v: 5,
    passi: doc.passi.filter(ok).map(passo),
    blocchi: doc.blocchi.filter(ok).map((o: Ignoto) => ({
      ...comune(o),
      items: arr(o.items)
        .filter((i) => i?.ref)
        .map(voce),
    })),
    categorie: doc.categorie.filter(ok).map(comune),
    sequenze: doc.sequenze.filter(ok).map((o: Ignoto) => ({
      ...comune(o),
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
                  ...nomeFrase(f.nome),
                  items: arr(f.items)
                    .filter((i) => ok(i) && i.ref)
                    .map((i) => ({
                      id: String(i.id),
                      t: Math.max(0, Math.round(+i.t) || 0),
                      ...voce(i),
                    })),
                }));
              return {
                id: String(x.id),
                tipo: x.tipo,
                // Dalla v3 un Chorus può avere meno frasi, se l'utente ne ha
                // eliminata una. Prima erano sempre tutte: si completano.
                frasi:
                  doc.v >= 3 && frasi.length
                    ? frasi
                    : [
                        ...frasi,
                        ...newParte(x.tipo, String(x.id)).frasi.slice(
                          frasi.length,
                        ),
                      ],
              };
            }),
        })),
    })),
    tomb: Object.fromEntries(
      Object.entries(doc.tomb || {}).map(([id, t]) => [id, Number(t) || 0]),
    ),
    ...chiSono(doc.io),
  };
}

// v1 → v5. Gli id derivano da quelli esistenti e i testi sono sempre in italiano:
// due dispositivi, anche in lingue diverse, ottengono lo stesso risultato.
function migrate(doc: Ignoto): Ignoto {
  if (!['passi', 'blocchi', 'sequenze'].every((k) => Array.isArray(doc[k])))
    throw new ErroreFormato('Documento v1 non riconosciuto');
  const passi = doc.passi
    .filter(ok)
    .filter((o: Ignoto) => +o.upd > 0 || !isDefault(o.id))
    .map((o: Ignoto) => {
      const d = baseIn('it').passi.find((x) => x.id === o.id);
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
    v: 5,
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
    return { ...o, sezioni: [{ id: `${o.id}-s1`, nome: 'Tema', parti }] };
  });
  return { v: 5, passi, blocchi, categorie: [], sequenze, tomb: doc.tomb };
}

// ---------- Autori ----------
export const LINDY = 'lindy';
export const MAX_NICK = 40;
const MAX_AUTORI = 20;

export const nuovoIo = (): Io => ({
  cod: crypto.randomUUID(),
  nick: '',
  upd: 0,
  altri: [],
});
/** Il codice vuoto è di chi non ne ha ancora uno: l'utente. */
export const sonoIo = ({ io }: Doc, cod: string) =>
  !cod || cod === io?.cod || !!io?.altri.includes(cod);

/** È nella configurazione di base, o ci è nato e non è mai stato modificato. */
const natoInBase = (kind: Tipo, o: Base) =>
  !o.upd || (baseIn('it')[kind] as Base[]).some((x) => x.id === o.id);

export function autoriDi(doc: Doc, kind: Tipo, o: Base): Autore[] {
  if (o.autori) return o.autori;
  const io = { cod: doc.io?.cod ?? '', quando: o.upd };
  if (!natoInBase(kind, o)) return [io];
  const lindy = { cod: LINDY, quando: 0 };
  return o.upd ? [lindy, io] : [lindy];
}
/** Gli autori di un elemento letto da un file: quelli assenti non sono l'utente. */
export const autoriNelFile = (kind: Tipo, o: Base): Autore[] =>
  o.autori ?? (natoInBase(kind, o) ? [{ cod: LINDY, quando: 0 }] : []);

/** L'utente in fondo alla catena. Se c'è già cambia solo la data. */
export function conMe(doc: Doc, autori: Autore[], quando: number): Autore[] {
  const ultimo = autori.at(-1);
  const prima =
    ultimo && sonoIo(doc, ultimo.cod) ? autori.slice(0, -1) : autori;
  const tutti = [...prima, { cod: doc.io?.cod ?? '', quando }];
  return tutti.length > MAX_AUTORI
    ? [tutti[0], ...tutti.slice(1 - MAX_AUTORI)]
    : tutti;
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
export const text = (o: unknown) => JSON.stringify(canon(o));
/** Ciò che conta nel confronto: né la data né gli autori. */
export const contenuto = (o: Base) => text({ ...o, upd: 0, autori: undefined });
const newer = (x: Base, y: Base) =>
  x.upd > y.upd || (x.upd === y.upd && text(x) > text(y));

// Due dispositivi usati prima di collegare Drive hanno codici diversi: resta il
// minore, così il risultato è lo stesso ovunque.
function unisciIo(a?: Io, b?: Io): Io | undefined {
  if (!a || !b) return a ?? b;
  const [cod] = [a.cod, b.cod].sort();
  const { nick, upd } =
    a.upd > b.upd || (a.upd === b.upd && a.nick > b.nick) ? a : b;
  const altri = new Set([a.cod, b.cod, ...a.altri, ...b.altri]);
  altri.delete(cod);
  return { cod, nick, upd, altri: [...altri].sort() };
}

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
  const io = unisciIo(a.io, b.io);
  return {
    v: 5,
    ...(io && { io }),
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

/** Data per una modifica: sempre più recente di ciò che sostituisce, anche se l'orologio di un dispositivo è indietro. */
export function dataDopo(doc: Doc, kind: Tipo, id: string, adesso: number) {
  const lista: Base[] = doc[kind];
  const upd = lista.find((x) => x.id === id)?.upd || 0;
  return Math.max(adesso, upd + 1, (doc.tomb[id] || 0) + 1);
}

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

/** Il passo di una voce, con il testo valido solo lì. Non per i blocchi. */
export function passoDi(db: Doc, item: Voce): Passo | undefined {
  if (item.ref === NOTA)
    return {
      id: NOTA,
      nome: item.nota ?? '',
      upd: 0,
      cat: NOTA,
      durata: 0,
      da: '',
      a: '',
      desc: '',
    };
  const s = db.passi.find((x) => x.id === item.ref);
  return s?.durata === 0 && item.nota ? { ...s, nome: item.nota } : s;
}
/** In un segnaposto ciò che non è precisato non cambia nulla. */
export const partenzaDi = (s: Pick<Passo, 'durata' | 'da'>): Partenza =>
  s.da || (s.durata === 0 ? 'ovunque' : '');
export const arrivoDi = (s: Pick<Passo, 'durata' | 'a'>): Arrivo =>
  s.a || (s.durata === 0 ? 'come partenza' : '');
/** Un segnaposto che riguarda la posizione. Gli altri sono solo note. */
export const conPosizione = ({ da, a }: Pick<Passo, 'da' | 'a'>) =>
  [da, a].some((x) => x === 'aperta' || x === 'chiusa');

// Durata di un elemento {ref, dur?}: passo o blocco.
export function durOf(db: Doc, item: Voce): number {
  const s = passoDi(db, item);
  if (s?.durata === 0) return 0;
  if (item.dur) return item.dur;
  const b = db.blocchi.find((x) => x.id === item.ref);
  if (b?.items.length)
    return b.items.reduce((n, i) => n + durOf({ ...db, blocchi: [] }, i), 0);
  return s?.durata || PROVVISORIA;
}

/** Un passo dentro il percorso: da dove parte, dove arriva, se si collega. */
export interface Segmento {
  st: Stato;
  why: Avviso | null;
  from: Posizione;
  to: Posizione;
  dur: number;
  stima: boolean;
  s: Pick<Passo, 'nome' | 'cat' | 'desc' | 'da' | 'a'>;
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
  const s = passoDi(db, item);
  const dur = durOf({ ...db, blocchi: [] }, item);
  if (!s)
    return {
      st: 'bad',
      why: { k: 'mancante' },
      from: pos,
      to: null,
      dur,
      stima: !item.dur,
      s: { nome: db.mancante, cat: '', desc: '', da: '', a: '' },
    };
  const da = partenzaDi(s);
  const a = arrivoDi(s);
  let st: Stato = 'ok';
  let why: Avviso | null = null;
  let from = pos;
  if (!da) {
    st = 'unk';
    why = { k: 'partenzaIgnota', nome: s.nome };
    if (pos === 'libera') from = null;
  } else if (da !== 'ovunque') {
    from = da;
    if (pos === null) {
      st = 'unk';
      why = { k: 'arrivoIgnoto' };
    } else if (pos !== 'libera' && pos !== da) {
      st = 'bad';
      why = { k: 'posizione', nome: s.nome, pos, da };
    }
  }
  return {
    st,
    why,
    from,
    to: a === 'come partenza' ? from : a || null,
    dur,
    stima: !item.dur && s.durata === '',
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
