// Il "trenino": dove cade ogni passo nelle frasi, buchi, sforamenti, spostamenti, suggerimenti.
// Funzioni pure sui dati. Quelle che modificano cambiano la sequenza ricevuta.
import {
  PARTI,
  durOf,
  frasiDi,
  isTipoParte,
  newId,
  run,
  type Avviso,
  type Blocco,
  type Db,
  type Frase,
  type Parte,
  type Percorso,
  type Pezzo,
  type Posizione,
  type Sezione,
  type Stato,
  type Treno,
  type Voce,
} from './model';

export interface Buco {
  t: number;
  len: number;
  /** Seguito da un altro passo. */
  mezzo: boolean;
}
export type StatoFrase = 'troppo' | 'completa' | 'vuota' | 'buco' | 'aperta';
export interface Vagone {
  id: string;
  /** Vuoto se l'utente non l'ha scelto. */
  nome: string;
  i: number;
  sez: Sezione;
  si: number;
  parte: Parte;
  pi: number;
  fi: number;
  len: number;
  abs: number;
  sigla: string;
  troppo: number;
  items: Blocchetto[];
  buchi: Buco[];
  liberi: number;
  oltre: number;
  stato: StatoFrase;
}
export interface Blocchetto extends Pezzo, Percorso {
  fr: Vagone;
  durata: number;
  start: number;
  end: number;
  conflitto?: boolean;
}
export interface Disposizione {
  frasi: Vagone[];
  items: Blocchetto[];
  tot: number;
  usati: number;
  fine: number;
}
/** Punto di inserimento: frase e tempo. */
export interface Punto {
  fid: string;
  t: number;
}

const sum = <T>(l: T[], f: (x: T) => number) => l.reduce((n, x) => n + f(x), 0);
const byT = (f: Frase) => f.items.sort((a, b) => a.t - b.t);

// Calcola tutto ciò che serve per disegnare. `len` si può forzare (vista blocchi).
export function layout(db: Db, seq: Treno): Disposizione {
  const frasi: Vagone[] = [];
  const items: Blocchetto[] = [];
  let abs = 0;
  seq.sezioni.forEach((sez, si) =>
    sez.parti.forEach((parte, pi) =>
      parte.frasi.forEach((f, fi) => {
        const tipo = isTipoParte(parte.tipo) ? PARTI[parte.tipo] : undefined;
        const len = parte.len || tipo!.len;
        const fr: Vagone = {
          id: f.id,
          nome: f.nome ?? '',
          i: frasi.length,
          sez,
          si,
          parte,
          pi,
          fi,
          len,
          abs,
          sigla: tipo?.frasi[fi] ?? '',
          troppo: 0,
          items: [],
          buchi: [],
          liberi: 0,
          oltre: 0,
          stato: 'vuota',
        };
        frasi.push(fr);
        for (const it of f.items) {
          const dur = durOf(db, it);
          items.push({
            ...it,
            fr,
            durata: dur,
            start: abs + it.t,
            end: abs + it.t + dur,
          } as Blocchetto); // il Percorso si aggiunge qui sotto, in ordine
        }
        abs += len;
      }),
    ),
  );
  items.sort((a, b) => a.start - b.start);
  let pos: Posizione = 'libera';
  for (const it of items) {
    Object.assign(it, run(db, it, pos));
    pos = it.to;
  }
  items.forEach((a, i) => {
    for (const b of items.slice(i + 1)) {
      const k = Math.min(a.end, b.end) - b.start;
      if (k <= 0) break; // ordinati per inizio
      a.conflitto = b.conflitto = true;
      for (const f of new Set([a.fr, b.fr])) f.troppo += k;
    }
  });
  for (const f of frasi) {
    const fine = f.abs + f.len;
    const own = items.filter((i) => i.fr === f);
    f.items = items.filter((i) => i.start < fine && i.end > f.abs); // anche quelli che arrivano dalla frase prima
    let at = f.abs;
    for (const i of f.items) {
      if (i.start > at)
        f.buchi.push({ t: at - f.abs, len: i.start - at, mezzo: true });
      at = Math.max(at, i.end);
    }
    if (at < fine)
      f.buchi.push({ t: at - f.abs, len: fine - at, mezzo: false });
    f.liberi = sum(f.buchi, (b) => b.len);
    f.oltre = Math.max(0, ...own.map((i) => i.end - fine));
    f.stato = f.troppo
      ? 'troppo'
      : !f.liberi
        ? 'completa'
        : f.liberi === f.len
          ? 'vuota'
          : f.buchi.some((b) => b.mezzo)
            ? 'buco'
            : 'aperta';
  }
  return {
    frasi,
    items,
    tot: abs,
    usati: abs - sum(frasi, (f) => f.liberi),
    fine: Math.max(0, ...items.map((i) => i.end)),
  };
}

// ---------- Punto di inserimento ----------
function at(L: Disposizione, abs: number): Punto | null {
  const fr = L.frasi.find((f) => abs >= f.abs && abs < f.abs + f.len);
  return fr ? { fid: fr.id, t: abs - fr.abs } : null;
}
// ui: {sel, prima} blocchetto toccato, {punto} buco toccato, altrimenti in fondo. null = non c'è spazio.
export function punto(
  L: Disposizione,
  ui: { sel?: string | null; prima?: boolean; punto?: Punto | null } = {},
): Punto | null {
  const it = ui.sel && L.items.find((i) => i.id === ui.sel);
  if (it) return ui.prima ? { fid: it.fr.id, t: it.t } : at(L, it.end);
  if (ui.punto && L.frasi.some((f) => f.id === ui.punto!.fid)) return ui.punto;
  return at(L, L.fine);
}

// ---------- Modifiche ----------
function trova(seq: Treno, id: string): { f: Frase; it: Pezzo } | null {
  for (const f of frasiDi(seq)) {
    const it = f.items.find((i) => i.id === id);
    if (it) return { f, it };
  }
  return null;
}
// I passi dopo `it`, nella stessa frase, slittano solo quanto serve: i buchi assorbono.
function spingi(db: Db, f: Frase, it: Pezzo) {
  let end = it.t + durOf(db, it);
  for (const x of byT(f)) {
    if (x === it || x.t < it.t) continue;
    if (x.t >= end) break;
    x.t = end;
    end += durOf(db, x);
  }
}
// Un passo finito tutto oltre la frase passa alla successiva, se lì c'è posto (o sempre, con `forza`).
function assesta(db: Db, seq: Treno, forza = false) {
  const { frasi } = layout(db, seq);
  const dati = frasiDi(seq);
  frasi.forEach((fr, i) => {
    for (const x of [...byT(dati[i])]) {
      const nt = x.t - fr.len;
      const dopo = dati[i + 1];
      if (nt < 0 || !dopo) continue;
      if (
        !forza &&
        dopo.items.some(
          (y) => y.t < nt + durOf(db, x) && y.t + durOf(db, y) > nt,
        )
      )
        continue;
      dati[i].items.splice(dati[i].items.indexOf(x), 1);
      x.t = nt;
      dopo.items.push(x);
    }
  });
}
function metti(db: Db, seq: Treno, { fid, t }: Punto, it: Pezzo) {
  const f = frasiDi(seq).find((x) => x.id === fid)!;
  it.t = t;
  f.items.unshift(it); // a parità di tempo il nuovo viene prima
  spingi(db, f, it);
}
export function inserisci(db: Db, seq: Treno, dove: Punto, ref: string) {
  const it: Pezzo = { id: newId('item'), ref, t: 0 };
  metti(db, seq, dove, it);
  assesta(db, seq);
  return it.id;
}
export function togli(seq: Treno, id: string) {
  const x = trova(seq, id);
  if (x) x.f.items.splice(x.f.items.indexOf(x.it), 1);
}
/** Durata solo per questa volta; 0 torna a quella del passo. */
export function cambiaDurata(db: Db, seq: Treno, id: string, dur: number) {
  const x = trova(seq, id);
  if (!x) return;
  if (dur) x.it.dur = dur;
  else delete x.it.dur;
  spingi(db, x.f, x.it);
  assesta(db, seq);
}
export function compatta(db: Db, seq: Treno, fid: string) {
  const L = layout(db, seq);
  const fr = L.frasi.find((f) => f.id === fid)!;
  const f = frasiDi(seq).find((x) => x.id === fid)!;
  let t = Math.max(
    0,
    ...L.items.filter((i) => i.fr.i < fr.i).map((i) => i.end - fr.abs),
  );
  for (const x of byT(f)) {
    x.t = t;
    t += durOf(db, x);
  }
}
export function separa(db: Db, seq: Treno, id: string) {
  const x = trova(seq, id);
  const b = db.blocchi.find((y) => y.id === x?.it.ref);
  if (!x || !b) return;
  let t = x.it.t;
  const nuovi = b.items.map((i) => {
    const n: Pezzo = { ...i, id: newId('item'), t };
    t += durOf(db, i);
    return n;
  });
  x.f.items.splice(x.f.items.indexOf(x.it), 1, ...nuovi);
  assesta(db, seq, true);
}

// Frecce: verso il vicino si scambia, verso un buco si scorre. Restituisce false se non può.
export function sposta(db: Db, seq: Treno, id: string, dir: 1 | -1): boolean {
  const L = layout(db, seq);
  const me = L.items.find((i) => i.id === id);
  const x = trova(seq, id);
  if (!me || !x) return false;
  const { f, it } = x;
  const fr = me.fr;
  const own = byT(f);
  const i = own.indexOf(it);
  const dati = frasiDi(seq);
  const vicino = own[i + dir] as Pezzo | undefined;
  const altra = dati[fr.i + dir] as Frase | undefined;
  const altraFr = L.frasi[fr.i + dir];
  const entrata = Math.max(
    0,
    ...L.items.filter((y) => y.fr.i < fr.i).map((y) => y.end - fr.abs),
  );
  const gap =
    dir > 0
      ? (vicino ? vicino.t : fr.len) - (it.t + me.durata)
      : it.t - (vicino ? vicino.t + durOf(db, vicino) : entrata);
  if (gap > 0) {
    it.t += dir * gap;
    return true;
  }
  if (vicino) {
    const [a, b] = dir > 0 ? [it, vicino] : [vicino, it];
    b.t = a.t;
    a.t = b.t + durOf(db, b);
    spingi(db, f, a);
    return true;
  }
  if (!altra) return false;
  const lista = byT(altra);
  const v = dir > 0 ? lista[0] : lista.at(-1);
  const oltre = Math.max(0, it.t + me.durata - fr.len);
  const posto =
    !v || (dir > 0 ? v.t > oltre : v.t + durOf(db, v) < altraFr.len);
  own.splice(i, 1);
  if (posto) {
    const prima = Math.max(
      0,
      ...L.items
        .filter((y) => y.fr.i < altraFr.i)
        .map((y) => y.end - altraFr.abs),
    );
    const t =
      dir > 0
        ? 0
        : v
          ? v.t + durOf(db, v)
          : Math.max(prima, altraFr.len - me.durata);
    metti(db, seq, { fid: altra.id, t }, it);
  } else {
    lista.splice(lista.indexOf(v), 1);
    const [ta, tb] = [it.t, v.t];
    metti(db, seq, { fid: f.id, t: ta }, v);
    metti(db, seq, { fid: altra.id, t: tb }, it);
  }
  return true;
}

/**
 * Scambia la frase con quella vicina, anche di un altro Chorus o di un'altra
 * sezione. Si muovono passi e nome; lettera e lunghezza restano del posto. I
 * tempi non si toccano: tornando indietro tutto è come prima.
 */
export function spostaFrase(seq: Treno, fid: string, dir: 1 | -1): boolean {
  const posti = seq.sezioni.flatMap((s) =>
    s.parti.flatMap((p) => p.frasi.map((f, i) => ({ frasi: p.frasi, i, f }))),
  );
  const n = posti.findIndex((x) => x.f.id === fid);
  const a = posti[n];
  const b = posti[n + dir];
  if (!a || !b) return false;
  a.frasi[a.i] = b.f;
  b.frasi[b.i] = a.f;
  return true;
}

/**
 * Elimina la frase con i suoi passi. Quelle dopo prendono il suo posto: nel
 * Chorus manca quindi l'ultima lettera. Una parte senza frasi sparisce.
 */
export function eliminaFrase(seq: Treno, fid: string) {
  for (const s of seq.sezioni) {
    for (const p of s.parti) p.frasi = p.frasi.filter((f) => f.id !== fid);
    s.parti = s.parti.filter((p) => p.frasi.length);
  }
}

// Trascinamento su un buco o tra due passi.
export function trascina(db: Db, seq: Treno, id: string, dove: Punto) {
  const trovato = trova(seq, id);
  if (!trovato) return;
  const { f, it } = trovato;
  const dur = durOf(db, it);
  const da = it.t;
  const stessa = f.id === dove.fid;
  if (
    stessa &&
    (dove.t === da ||
      (dove.t === da + dur &&
        !f.items.every((x) => x === it || x.t < da || x.t > dove.t)))
  )
    return;
  f.items.splice(f.items.indexOf(it), 1);
  let t = dove.t;
  // Più avanti nella stessa frase, davanti a un passo: quelli in mezzo arretrano al suo posto.
  if (stessa && t > da && f.items.some((x) => x.t === t)) {
    for (const x of f.items) if (x.t > da && x.t < t) x.t -= dur;
    t -= dur;
  }
  metti(db, seq, { fid: dove.fid, t }, it);
  assesta(db, seq);
}

// ---------- Suggerimenti ----------
/** Che cosa succede alla frase aggiungendo il passo. */
export type Esito = 'riempie' | 'chiude' | 'resta' | 'oltre';
export interface Suggerimento {
  id: string;
  nome: string;
  cat: string;
  isBlock: boolean;
  dur: number;
  stima: boolean;
  st: Stato;
  why: Avviso | null;
  /** Colore e ordine del chip. */
  tipo: 'chiude' | 'resta' | 'oltre';
  esito: Esito;
  /** Tempi che restano; negativo se sfora. */
  diff: number;
}
export interface Suggerimenti {
  pos: Posizione;
  spazio: number;
  nelBuco: boolean;
  fr: Vagone;
  lista: Suggerimento[];
}

const ORD = { chiude: 0, resta: 1, oltre: 2 };
export function suggerimenti(
  db: Db,
  seq: Treno,
  dove: Punto,
  L = layout(db, seq),
): Suggerimenti {
  const fr = L.frasi.find((f) => f.id === dove.fid)!;
  const abs = fr.abs + dove.t;
  const prima = L.items.findLast((i) => i.start < abs);
  const dopo = L.items.find((i) => i.start >= abs);
  const pos = prima ? prima.to : 'libera';
  const buco = fr.buchi.find((b) => b.t <= dove.t && dove.t < b.t + b.len);
  const spazio = sum(
    fr.buchi.filter((b) => b.t + b.len > dove.t),
    (b) => b.t + b.len - Math.max(b.t, dove.t),
  );
  const nelBuco = buco?.mezzo ? buco.t + buco.len - dove.t : 0;
  const lista = [...db.passi, ...db.blocchi.filter((b) => b.items.length)].map(
    (o): Suggerimento => {
      const r = run(db, { ref: o.id }, pos);
      const dur = durOf(db, { ref: o.id });
      let { st, why } = r;
      if (st !== 'bad' && dopo && abs + dur >= dopo.start) {
        const n = run(db, dopo, r.to);
        if (n.segs[0]?.st === 'bad') {
          st = 'bad';
          why = { k: 'dopo', nome: dopo.name, pos: r.to };
        }
      }
      const diff = spazio - dur;
      const chiude = dur === nelBuco || !diff;
      const tipo = chiude ? 'chiude' : diff > 0 ? 'resta' : 'oltre';
      return {
        id: o.id,
        nome: o.nome,
        cat: r.isBlock ? 'blocchi' : 'cat' in o ? o.cat : '',
        isBlock: r.isBlock,
        dur,
        stima: r.stima,
        st,
        why,
        tipo,
        esito: dur === nelBuco && diff ? 'riempie' : tipo,
        diff,
      };
    },
  );
  const val = (x: Suggerimento) => (x.st === 'ok' ? 0 : x.st === 'unk' ? 1 : 2);
  lista.sort(
    (a, b) =>
      val(a) - val(b) ||
      Number(a.stima) - Number(b.stima) ||
      ORD[a.tipo] - ORD[b.tipo] ||
      Math.abs(a.diff) - Math.abs(b.diff) ||
      a.nome.localeCompare(b.nome, 'it'),
  );
  return { pos, spazio: nelBuco || spazio, nelBuco: !!nelBuco, fr, lista };
}

// ---------- Blocchi: un blocco si modifica come un trenino di una sola frase ----------
export function comeSequenza(db: Db, b: Blocco): Treno {
  let t = 0;
  const items = b.items.map((i, n): Pezzo => {
    const x = { ...i, id: `n${n}`, t };
    t += durOf(db, i);
    return x;
  });
  const len = Math.max(8, t + (8 - (t % 8)));
  return {
    sezioni: [
      {
        id: 's',
        nome: '',
        parti: [{ id: 'p', tipo: 'blocco', len, frasi: [{ id: 'f', items }] }],
      },
    ],
  };
}
export function daSequenza(seq: Treno): { items: Voce[]; ids: string[] } {
  const l = byT(frasiDi(seq)[0]);
  return {
    items: l.map(({ ref, dur }) => (dur ? { ref, dur } : { ref })),
    ids: l.map((x) => x.id),
  };
}
