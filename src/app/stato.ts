// Stato dell'app, azioni e sincronizzazione. Le regole stanno in lib/model.ts e lib/timeline.ts.
import { useMemo } from 'react';
import { create } from 'zustand';
import i18n, { linguaAttuale, useTesti } from '../i18n';
import { chiave } from '../lib/build-info';
import {
  connect,
  connected,
  disconnect,
  raggiungibile,
  readRemote,
  remembered,
  writeRemote,
} from '../lib/drive/google';
import {
  autoriDi,
  conMe,
  contenuto,
  dataDopo,
  durOf,
  frasiDi,
  merge,
  newId,
  newParte,
  NOTA,
  nuovoIo,
  resolve,
  same,
  sanitize,
  seed,
  usedIn,
  type Blocco,
  type Brano,
  type Db,
  type Doc,
  type Elementi,
  type Lingua,
  type Passo,
  type Sequenza,
  type Sezione,
  type Tipo,
  type TipoParte,
  type Treno,
} from '../lib/model';
import { segnala, useNonSalvato } from '../lib/non-salvato';
import '../lib/preferenze';
import {
  applica,
  chiaveDi,
  conRiferimenti,
  type VoceScelta,
} from '../lib/scambio';
import * as T from '../lib/timeline';

export const VISTE = ['sequenze', 'blocchi', 'passi', 'novita'] as const;
export type Vista = (typeof VISTE)[number];
type Apribile = 'sequenze' | 'blocchi';

export interface Ui {
  /** Blocchetto toccato, e se si inserisce prima di lui. */
  sel: string | null;
  prima: boolean;
  /** Buco toccato. */
  punto: T.Punto | null;
  filtro: string;
  altri: boolean;
  chiuso: boolean;
  cerca: string;
  cat: string;
  recap: boolean;
  video: string | null;
}
export type Finestra =
  | { tipo: 'nuova' | 'struttura' | 'ripasso' | 'categorie' }
  | { tipo: 'impostazioni' | 'installa' }
  | { tipo: 'dettagli'; seleziona?: boolean }
  | { tipo: 'nome'; cosa: 'frase' | 'sezione'; id: string }
  /** Senza `id` è una nota nuova. */
  | { tipo: 'nota'; id: string | null }
  | { tipo: 'passo'; id: string | null }
  | { tipo: 'anteprima'; file: Doc }
  /** Chiavi degli elementi scelti. Senza, si parte da tutto. */
  | { tipo: 'condividi' | 'invia'; scelti?: string[] };

/** Una sequenza o un blocco com'era. */
interface Versione {
  id: string;
  prima: Sequenza | Blocco;
}
interface Stato {
  D: Doc;
  /** Ci sono modifiche non ancora su Drive. */
  pending: boolean;
  view: Vista;
  /** Ultima sequenza e ultimo blocco aperti. */
  cur: Record<Apribile, string | null>;
  undo: Versione[];
  /** Versioni tolte con "Annulla", finché non si fa una modifica nuova. */
  redo: Versione[];
  ui: Ui;
  dlg: Finestra | null;
  busy: boolean;
  /** Codice dell'ultimo errore (drive.errori in i18n). */
  note: string | null;
  /** Quando è riuscita l'ultima sincronizzazione, su questo dispositivo. */
  ultimaSync: number | null;
  collegato: boolean;
  ricordato: boolean;
  /** Cambia quando il punto di lavoro va portato sullo schermo. */
  mostra: number;
}

// ---------- Copia sul dispositivo ----------
const KEY = chiave('data');
const APERTI = KEY + '.aperti';
const ULTIMA = chiave('ultima-sync');

// Copia di sicurezza prima di passare al nuovo formato.
function copiaV1(doc: unknown, dove: 'dispositivo' | 'drive') {
  if ((doc as { v?: number } | null)?.v !== 1) return;
  const k = `${KEY}.v1.${dove}`;
  try {
    if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(doc));
  } catch {
    /* spazio finito */
  }
}
function readLocal(): Pick<Stato, 'D' | 'pending'> {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (s) {
      copiaV1(s.doc, 'dispositivo');
      return { D: sanitize(s.doc), pending: !!s.pending || s.doc.v !== 5 };
    }
  } catch {
    /* illeggibile: si riparte dall'esempio */
  }
  return { D: seed(linguaAttuale()), pending: true };
}
function leggiAperti(): Stato['cur'] {
  try {
    const a = JSON.parse(localStorage.getItem(APERTI) ?? 'null');
    return { sequenze: a?.sequenze ?? null, blocchi: a?.blocchi ?? null };
  } catch {
    return { sequenze: null, blocchi: null };
  }
}
function leggiUltima(): number | null {
  try {
    return Number(localStorage.getItem(ULTIMA)) || null;
  } catch {
    return null;
  }
}
function sincronizzato() {
  const adesso = Date.now();
  set({ ultimaSync: adesso });
  try {
    localStorage.setItem(ULTIMA, String(adesso));
  } catch {
    /* solo una comodità */
  }
}
function persist() {
  const { D, pending } = get();
  let riuscito = true;
  try {
    localStorage.setItem(KEY, JSON.stringify({ doc: D, pending }));
  } catch {
    riuscito = false;
    set({ note: 'memoria' });
  }
  segnala('memoria', !riuscito && pending);
}

const iniziale = (): Stato => ({
  ...readLocal(),
  view: 'sequenze',
  cur: leggiAperti(),
  undo: [],
  redo: [],
  ui: {
    sel: null,
    prima: false,
    punto: null,
    filtro: '',
    altri: false,
    chiuso: false,
    cerca: '',
    cat: '',
    recap: true,
    video: null,
  },
  dlg: null,
  busy: false,
  note: null,
  ultimaSync: leggiUltima(),
  collegato: connected(),
  ricordato: remembered(),
  mostra: 0,
});

export const useApp = create<Stato>()(iniziale);
const get = useApp.getState;
const set = useApp.setState;

// ---------- Contesto ----------
const aperto = (s: Pick<Stato, 'D' | 'view' | 'cur'>) => {
  if (s.view !== 'sequenze' && s.view !== 'blocchi') return undefined;
  const lista: (Sequenza | Blocco)[] = s.D[s.view];
  return lista.find((x) => x.id === s.cur[s.view as Apribile]) ?? lista[0];
};

/** La sequenza o il blocco aperto, con disposizione calcolata e punto d'inserimento. */
export interface Contesto {
  db: Db;
  o: Sequenza | Blocco;
  blocco: boolean;
  seq: Treno;
  L: T.Disposizione;
  sel: string | null;
  dove: T.Punto | null;
  annullabile: boolean;
  ripetibile: boolean;
}
function contesto(
  s: Pick<Stato, 'D' | 'view' | 'cur' | 'ui' | 'undo' | 'redo'>,
  lingua: Lingua,
): Contesto | null {
  const o = aperto(s);
  if (!o) return null;
  const db = resolve(s.D, lingua);
  const blocco = !('sezioni' in o);
  const seq = 'sezioni' in o ? o : T.comeSequenza(db, o);
  const L = T.layout(db, seq);
  const sel = L.items.some((i) => i.id === s.ui.sel) ? s.ui.sel : null;
  return {
    db,
    o,
    blocco,
    seq,
    L,
    sel,
    dove: T.punto(L, { ...s.ui, sel }),
    annullabile: s.undo.some((u) => u.id === o.id),
    ripetibile: s.redo.some((u) => u.id === o.id),
  };
}
export function useContesto(): Contesto | null {
  const { lingua } = useTesti();
  const D = useApp((s) => s.D);
  const view = useApp((s) => s.view);
  const cur = useApp((s) => s.cur);
  const ui = useApp((s) => s.ui);
  const undo = useApp((s) => s.undo);
  const redo = useApp((s) => s.redo);
  return useMemo(
    () => contesto({ D, view, cur, ui, undo, redo }, lingua),
    [D, view, cur, ui, undo, redo, lingua],
  );
}
export function useDb(): Db {
  const { lingua } = useTesti();
  const D = useApp((s) => s.D);
  return useMemo(() => resolve(D, lingua), [D, lingua]);
}
/** Per le azioni e il trascinamento, fuori dal disegno. */
export const contestoAttuale = () => contesto(get(), linguaAttuale());
const db = () => resolve(get().D, linguaAttuale());

// Ricorda che cosa è aperto, anche quando è stato scelto il primo della lista.
useApp.subscribe((s, prima) => {
  if (s.D === prima.D && s.view === prima.view && s.cur === prima.cur) return;
  ricordaAperto();
});
function ricordaAperto() {
  const s = get();
  const o = aperto(s);
  if (o && s.cur[s.view as Apribile] !== o.id)
    return set({ cur: { ...s.cur, [s.view]: o.id } });
  try {
    localStorage.setItem(APERTI, JSON.stringify(s.cur));
  } catch {
    /* solo una comodità */
  }
}

// ---------- Modifiche ----------
export const cambiaUi = (p: Partial<Ui>) => set({ ui: { ...get().ui, ...p } });
const NULLA = { sel: null, prima: false, punto: null };
const nulla = () => cambiaUi(NULLA);
const mostraPunto = () => set({ mostra: get().mostra + 1 });

let rev = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
function changed() {
  rev++;
  set({ pending: true });
  persist();
  statoDrive();
  clearTimeout(timer);
  timer = setTimeout(() => void sync(), 1200);
}
const ora = (kind: Tipo, id: string) => dataDopo(get().D, kind, id, Date.now());
const conIo = (D: Doc): Doc => (D.io ? D : { ...D, io: nuovoIo() });
/** `comEra`: si rimette una versione di prima, con i suoi autori. */
function salva<K extends Tipo>(
  kind: K,
  o: Omit<Elementi[K], 'upd'>,
  comEra = false,
) {
  const D = conIo(get().D);
  const upd = ora(kind, o.id);
  const n = { ...o, upd } as Elementi[K];
  const attuale = (db()[kind] as Elementi[K][]).find((x) => x.id === o.id);
  if (!comEra) {
    const autori = attuale ? autoriDi(D, kind, attuale) : (o.autori ?? []);
    const uguale = attuale && contenuto(attuale) === contenuto(n);
    n.autori = uguale ? autori : conMe(D, autori, upd);
  }
  const lista = D[kind] as Elementi[K][];
  const nuova = lista.some((x) => x.id === o.id)
    ? lista.map((x) => (x.id === o.id ? n : x))
    : [...lista, n];
  // Dopo una modifica nuova non c'è più nulla da ripetere.
  const redo = get().redo.filter((u) => u.id !== o.id);
  set({ D: { ...D, [kind]: nuova }, redo });
  changed();
}
function remove(kind: Tipo, id: string) {
  const { D } = get();
  const t = ora(kind, id);
  const lista: { id: string }[] = D[kind];
  set({
    D: {
      ...D,
      [kind]: lista.filter((x) => x.id !== id),
      tomb: { ...D.tomb, [id]: t },
    },
  });
  changed();
}

/** Toglie l'ultima versione da una pila, la rimette e lascia l'attuale nell'altra. */
function torna(da: 'undo' | 'redo', a: 'undo' | 'redo') {
  const s = get();
  const o = aperto(s);
  const i = s[da].findLastIndex((u) => u.id === o?.id);
  if (!o || i < 0) return;
  const pile = {
    [da]: s[da].filter((_, n) => n !== i),
    [a]: [...s[a], { id: o.id, prima: o }].slice(-50),
  };
  nulla();
  const kind = s.view as Apribile;
  const { prima } = s[da][i];
  salva(kind, { ...prima, autori: autoriDi(s.D, kind, prima) }, true);
  set(pile); // dopo: salva() svuota "Ripeti"
}

// Applica una modifica alla sequenza o al blocco aperto, annullabile.
function change(f: (seq: Treno, db: Db) => void) {
  const c = contestoAttuale();
  if (!c) return;
  const prima = structuredClone(c.o);
  set({ undo: [...get().undo, { id: c.o.id, prima }].slice(-50) });
  if ('sezioni' in c.o) {
    const seq = structuredClone(c.o);
    f(seq, c.db);
    return salva('sequenze', seq);
  }
  f(c.seq, c.db);
  const r = T.daSequenza(c.db, c.seq);
  const { sel } = get().ui;
  const i = sel ? r.ids.indexOf(sel) : -1;
  cambiaUi({ sel: i < 0 ? null : `n${i}`, punto: null });
  salva('blocchi', { ...c.o, items: r.items });
}
const sezioni = (f: (l: Sezione[]) => void) => change((s) => f(s.sezioni));

export const apri = (dlg: Finestra) => set({ dlg });
export const chiudi = () => set({ dlg: null });

// ---------- Navigazione ----------
export function vai(view: Vista) {
  cambiaUi({ ...NULLA, video: null });
  set({ view });
  history.replaceState(null, '', '#' + view);
  scrollTo(0, 0);
}
export function scegliAperto(id: string) {
  const { cur, view } = get();
  set({ cur: { ...cur, [view]: id } });
  nulla();
}
function mostraNuovo(kind: Apribile, id: string) {
  set({ cur: { ...get().cur, [kind]: id } });
  nulla();
}

// ---------- Trenino ----------
export const trenino = {
  scegli(id: string) {
    const via = contestoAttuale()?.sel === id;
    cambiaUi({ ...NULLA, sel: via ? null : id });
    mostraPunto();
  },
  deseleziona: nulla,
  buco(punto: T.Punto) {
    cambiaUi({ ...NULLA, punto, chiuso: false });
    mostraPunto();
  },
  fondo() {
    nulla();
    mostraPunto();
  },
  /** `nota` è il testo di una nota scritta sul posto. */
  aggiungi(ref: string, nota?: string) {
    const c = contestoAttuale();
    if (!c) return;
    const { blocco, sel } = c;
    // Un segnaposto entra anche quando è tutto pieno.
    const dove =
      c.dove ?? (durOf(c.db, { ref, nota }) ? null : T.puntoFinale(c.L));
    if (!dove) return;
    const preciso = sel || get().ui.punto;
    change((s, db) => {
      const id = T.inserisci(db, s, dove, ref, nota);
      nulla();
      if (!preciso) return;
      if (blocco) return cambiaUi({ sel: id });
      // Si continua da dove si stava inserendo, finché in quel punto c'è un buco.
      const L = T.layout(db, s);
      const p = T.punto(L, { sel: id });
      const fr = L.frasi.find((f) => f.id === p?.fid);
      if (p && fr?.buchi.some((x) => x.t === p.t)) cambiaUi({ punto: p });
    });
    mostraPunto();
  },
  /** Una nota nel punto scelto: resta in questa sequenza o in questo blocco. */
  nuovaNota(testo: string) {
    chiudi();
    trenino.aggiungi(NOTA, testo);
  },
  /** Cambia il testo solo qui; vuoto torna al nome del passo. */
  nota(id: string, testo: string) {
    change((s, db) => T.cambiaNota(db, s, id, testo));
    chiudi();
  },
  sposta(id: string, dir: 1 | -1) {
    change((s, db) => T.sposta(db, s, id, dir));
    mostraPunto();
  },
  /** `dur` 0 torna alla durata del passo. */
  durata: (id: string, dur: number) =>
    change((s, db) => T.cambiaDurata(db, s, id, dur)),
  separa: (id: string) =>
    change((s, db) => {
      T.separa(db, s, id);
      nulla();
    }),
  togli(id: string) {
    const c = contestoAttuale();
    const it = c?.L.items.find((i) => i.id === id);
    if (!c || !it) return;
    change((s) => {
      T.togli(s, id);
      nulla();
    });
    if (c.blocco) return;
    // Il buco appena nato resta scelto, se c'è davvero.
    const fr = contestoAttuale()?.L.frasi.find((f) => f.id === it.fr.id);
    if (fr?.buchi.some((x) => x.t <= it.t && it.t < x.t + x.len))
      cambiaUi({ punto: { fid: fr.id, t: it.t } });
  },
  compatta: (fid: string) =>
    change((s, db) => {
      T.compatta(db, s, fid);
      nulla();
    }),
  trascina: (id: string, dove: T.Punto) =>
    change((s, db) => {
      T.trascina(db, s, id, dove);
      nulla();
    }),
  annulla: () => torna('undo', 'redo'),
  ripeti: () => torna('redo', 'undo'),
};

// ---------- Struttura ----------
export const struttura = {
  /** Senza `i` aggiunge all'ultima sezione. Restituisce l'id della prima frase. */
  aggiungiParte(tipo: TipoParte, i?: number): string {
    const parte = newParte(tipo);
    sezioni((l) => {
      if (!l.length)
        l.push({
          id: newId('sezione'),
          nome: i18n.t('sequenze.sezioneNuova'),
          parti: [],
        });
      (i === undefined ? l.at(-1)! : l[i]).parti.push(parte);
    });
    return parte.frasi[0].id;
  },
  togliParte: (i: number, j: number) => sezioni((l) => l[i].parti.splice(j, 1)),
  /** Restituisce l'id della sezione. */
  aggiungiSezione(): string {
    const id = newId('sezione');
    const nome = i18n.t('struttura.nuovaSezione');
    sezioni((l) => l.push({ id, nome, parti: [] }));
    return id;
  },
  togliSezione: (i: number) => sezioni((l) => l.splice(i, 1)),
  spostaSezione: (i: number, dir: 1 | -1) =>
    sezioni((l) => l.splice(i + dir, 0, ...l.splice(i, 1))),
  rinomina: (i: number, nome: string) =>
    sezioni((l) => {
      l[i].nome = nome;
    }),
  /** Dalla finestra del nome. Una frase senza nome torna a "Frase 1". */
  nomina(cosa: 'frase' | 'sezione', id: string, nome: string) {
    change((s) => {
      if (cosa === 'sezione') {
        const sez = s.sezioni.find((x) => x.id === id);
        if (sez) sez.nome = nome;
        return;
      }
      const f = frasiDi(s).find((x) => x.id === id);
      if (!f) return;
      if (nome) f.nome = nome;
      else delete f.nome;
    });
    chiudi();
  },
  /** Con i passi che contiene. Si recupera con "Annulla". */
  elimina: (cosa: 'frase' | 'parte' | 'sezione', id: string) =>
    change((s) => {
      if (cosa === 'frase') return T.eliminaFrase(s, id);
      if (cosa === 'sezione') s.sezioni = s.sezioni.filter((x) => x.id !== id);
      else
        for (const x of s.sezioni) x.parti = x.parti.filter((p) => p.id !== id);
    }),
  spostaFrase: (id: string, dir: 1 | -1) =>
    change((s) => T.spostaFrase(s, id, dir)),
};

// ---------- Sequenze e blocchi ----------
export const elementi = {
  nuovo() {
    const { view, D } = get();
    if (view === 'sequenze') return apri({ tipo: 'nuova' });
    const id = newId('blocchi');
    const nome = i18n.t('blocchi.nomeNuovo', { n: D.blocchi.length + 1 });
    salva('blocchi', { id, nome, items: [] });
    mostraNuovo('blocchi', id);
    apri({ tipo: 'dettagli', seleziona: true });
  },
  creaSequenza(nome: string, tipo: TipoParte) {
    const id = newId('sequenze');
    salva('sequenze', {
      id,
      nome,
      brano: { titolo: '', link: '', bpm: '' },
      sezioni: [
        {
          id: newId('sezione'),
          nome: i18n.t('sequenze.sezioneNuova'),
          parti: [newParte(tipo)],
        },
      ],
    });
    mostraNuovo('sequenze', id);
    chiudi();
  },
  salvaDettagli(nome: string, brano: Brano) {
    const o = aperto(get());
    if (!o) return;
    if ('sezioni' in o) salva('sequenze', { ...o, nome, brano });
    else salva('blocchi', { ...o, nome });
    chiudi();
  },
  duplica() {
    const o = aperto(get());
    if (!o) return;
    const kind = get().view as Apribile;
    const id = newId(kind);
    const nome = i18n.t('sequenze.copia', { nome: o.nome });
    const autori = autoriDi(get().D, kind, o);
    salva(kind, { ...structuredClone(o), id, nome, autori });
    mostraNuovo(kind, id);
    chiudi();
  },
  elimina() {
    const o = aperto(get());
    if (!o) return;
    const { view, cur } = get();
    set({ cur: { ...cur, [view]: null } });
    remove(view as Apribile, o.id);
    nulla();
    chiudi();
  },
};

// ---------- Passi e categorie ----------
export const passi = {
  salva(passo: Omit<Passo, 'upd'>) {
    salva('passi', passo);
    chiudi();
  },
  /** Elimina un passo dell'utente, o riporta un default all'originale. */
  togli(id: string) {
    remove('passi', id);
    chiudi();
  },
};
export const categorie = {
  /** Restituisce l'id, anche di una categoria che c'è già. */
  nuova(nome: string): string {
    const c = db().categorie.find(
      (x) => x.nome.toLowerCase() === nome.toLowerCase(),
    );
    if (c) return c.id;
    const id = newId('categorie');
    salva('categorie', { id, nome });
    return id;
  },
  rinomina(id: string, nome: string) {
    const c = db().categorie.find((x) => x.id === id);
    if (c) salva('categorie', { ...c, nome });
  },
  elimina(id: string) {
    if (db().passi.some((s) => s.cat === id)) return;
    remove('categorie', id);
    if (get().ui.cat === id) cambiaUi({ cat: '' });
  },
};
/** Messaggio se l'elemento è usato e quindi non si può eliminare. */
export function usoDi(id: string): string {
  const nomi = usedIn(db(), id);
  return nomi.length ? i18n.t('passi.usatoIn', { nomi: nomi.join(', ') }) : '';
}

// ---------- File caricato ----------
export function unisciFile(voci: VoceScelta[]) {
  const s = get();
  const D = conIo(s.D);
  const { doc, sostituiti } = applica(D, voci, Date.now(), linguaAttuale());
  // Le versioni di "Annulla" e ciò che è aperto seguono gli id nuovi.
  const segui = (kind: Apribile, x: Sequenza | Blocco): Versione => {
    const id = sostituiti.get(chiaveDi(kind, x.id)) ?? x.id;
    const autori = autoriDi(D, kind, x);
    return {
      id,
      prima: { ...conRiferimenti(kind, x, sostituiti), id, autori },
    };
  };
  const tipo = (x: Sequenza | Blocco) =>
    'sezioni' in x ? 'sequenze' : 'blocchi';
  const pila = (l: Versione[]) => l.map((u) => segui(tipo(u.prima), u.prima));
  // "Annulla ultima modifica" riporta le sequenze e i blocchi sostituiti.
  const prima = voci.flatMap(({ kind, mio, esito, scelta }) =>
    (kind === 'sequenze' || kind === 'blocchi') &&
    mio &&
    esito === 'diverso' &&
    scelta === 'file'
      ? [segui(kind, mio as Sequenza | Blocco)]
      : [],
  );
  const aperti = (kind: Apribile) => {
    const id = s.cur[kind];
    return id && (sostituiti.get(chiaveDi(kind, id)) ?? id);
  };
  set({
    D: doc,
    cur: { sequenze: aperti('sequenze'), blocchi: aperti('blocchi') },
    redo: pila(s.redo).filter((u) => !prima.some((p) => p.id === u.id)),
    undo: [...pila(s.undo), ...prima].slice(-50),
  });
  nulla();
  changed();
  chiudi();
}

// ---------- Condividi ----------
/** Il nick che firma ciò che si condivide. Crea il codice, se manca. */
export function impostaNick(nick: string) {
  const { D } = get();
  if (D.io && D.io.nick === nick) return;
  const { io } = conIo(D);
  const upd = Math.max(Date.now(), io!.upd + 1);
  set({ D: { ...D, io: { ...io!, nick, upd } } });
  changed();
}

// ---------- Google Drive ----------
const statoDrive = () =>
  set({ collegato: connected(), ricordato: remembered() });
function fail(e: unknown) {
  console.error(e);
  set({ note: (e as { code?: string })?.code || 'altro' });
  statoDrive();
}
let again = false;
export async function sync(): Promise<void> {
  if (!connected()) return statoDrive();
  if (get().busy) {
    again = true;
    return;
  }
  set({ busy: true, note: null });
  statoDrive();
  try {
    const remote = await readRemote();
    // I dati possono essere cambiati durante la lettura: si unisce sempre la versione attuale.
    if (remote.doc) {
      copiaV1(remote.doc, 'drive');
      const D = merge(get().D, sanitize(remote.doc));
      if (!same(D, get().D)) set({ D });
    }
    const at = rev;
    // Senza id il file del canale non c'è: si crea, anche se i dati sono uguali a quelli letti.
    if (!remote.id || !same(get().D, remote.doc))
      await writeRemote(remote.id, get().D);
    if (at === rev) set({ pending: false });
    sincronizzato();
    persist();
  } catch (e) {
    fail(e);
  }
  set({ busy: false });
  statoDrive();
  if (again) {
    again = false;
    void sync();
  }
}
const PAUSA_RITORNO = 5 * 60_000;
/** Al ritorno in primo piano: solo se c'è qualcosa da salvare o è passato abbastanza tempo. */
export function alRitorno() {
  const { pending, ultimaSync } = get();
  const recente =
    ultimaSync !== null && Math.abs(Date.now() - ultimaSync) < PAUSA_RITORNO;
  if (pending || !recente) void sync();
  else statoDrive(); // l'accesso può essere scaduto nel frattempo
}
// Dopo un rinnovo non riuscito non si riprova a ogni tocco: c'è "Riprova".
let rinnovoTentato = false;
function collega() {
  rinnovoTentato = true;
  connect().then(() => {
    rinnovoTentato = false;
    set({ note: null });
    void sync();
  }, fail);
}
export const drive = {
  /** Da un tocco. Si risolve quando l'accesso è pronto. */
  async accedi() {
    if (connected()) return;
    await connect();
    set({ note: null });
    void sync();
  },
  collegaOEsci() {
    if (connected()) {
      disconnect();
      return statoDrive();
    }
    collega();
  },
  /**
   * A ogni tocco sulla pagina: se l'accesso è scaduto lo rinnova. Google lo
   * permette solo da un tocco, e apre per un attimo la sua finestra.
   */
  rinnova() {
    if (rinnovoTentato || connected() || !remembered()) return;
    if (!raggiungibile()) return;
    if (useNonSalvato.getState().motivi.includes('ripasso')) return;
    collega();
  },
  /** Se l'accesso è scaduto lo chiede di nuovo, poi sincronizza. */
  sincronizzaOra: () => (connected() ? void sync() : drive.collegaOEsci()),
};

// ---------- Avvio ----------
function daIndirizzo() {
  const h = location.hash.slice(1) as Vista;
  if (VISTE.includes(h)) set({ view: h });
}
/** Una volta sola, da main.tsx. */
export function avvia() {
  daIndirizzo();
  ricordaAperto();
  persist();
  addEventListener('hashchange', () => {
    daIndirizzo();
    nulla();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) alRitorno();
  });
  addEventListener('online', () => void sync());
  // Prima dei pulsanti: "Collega" ed "Esci" trovano già la richiesta in corso.
  document.addEventListener('click', drive.rinnova, { capture: true });
  // Accesso o uscita in un'altra scheda.
  addEventListener('storage', () => {
    statoDrive();
    if (connected() && get().pending) void sync();
  });
  void sync();
}

/** Per le prove: rilegge tutto dalla copia sul dispositivo. */
export function ripartiDaCapo() {
  clearTimeout(timer);
  segnala('memoria', false);
  set(iniziale(), true);
}
