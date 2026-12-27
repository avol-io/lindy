// Il "trenino": dove cade ogni passo nelle frasi, buchi, sforamenti, spostamenti, suggerimenti.
// Funzioni pure sui dati. Quelle che modificano cambiano la sequenza ricevuta.
import {
  NOTA,
  PARTI,
  conPosizione,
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
  /** Dura 0 tempi: un segnaposto, o un blocco che contiene solo quelli. */
  zero: boolean;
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
  /** Davanti a questo elemento. Se manca, dopo i segnaposto che stanno a `t`. */
  prima?: string;
}

const sum = <T>(l: T[], f: (x: T) => number) => l.reduce((n, x) => n + f(x), 0);
// A parità di tempo un segnaposto sta prima del passo che inizia lì. Tra più
// segnaposto vale l'ordine della lista.
const byT = (db: Db, f: Frase) => {
  const passo = new Map(f.items.map((i) => [i, durOf(db, i) ? 1 : 0]));
  return f.items.sort((a, b) => a.t - b.t || passo.get(a)! - passo.get(b)!);
};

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
            zero: !dur,
          } as Blocchetto); // il Percorso si aggiunge qui sotto, in ordine
        }
        abs += len;
      }),
    ),
  );
  items.sort((a, b) => a.start - b.start || Number(b.zero) - Number(a.zero));
  // Buchi, sovrapposizioni e sforamenti riguardano solo ciò che occupa tempo.
  const passi = items.filter((i) => !i.zero);
  let pos: Posizione = 'libera';
  for (const it of items) {
    Object.assign(it, run(db, it, pos));
    pos = it.to;
  }
  passi.forEach((a, i) => {
    for (const b of passi.slice(i + 1)) {
      const k = Math.min(a.end, b.end) - b.start;
      if (k <= 0) break; // ordinati per inizio
      a.conflitto = b.conflitto = true;
      for (const f of new Set([a.fr, b.fr])) f.troppo += k;
    }
  });
  for (const f of frasi) {
    const fine = f.abs + f.len;
    const own = passi.filter((i) => i.fr === f);
    // Un segnaposto sta nella sua frase, anche se è proprio alla fine.
    f.items = items.filter((i) =>
      i.zero ? i.fr === f : i.start < fine && i.end > f.abs,
    ); // anche quelli che arrivano dalla frase prima
    let at = f.abs;
    for (const i of f.items) {
      if (i.zero) continue;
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
    fine: Math.max(0, ...passi.map((i) => i.end)),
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
  if (it && ui.prima) return { fid: it.fr.id, t: it.t, prima: it.id };
  if (it) {
    const p = at(L, it.end);
    const dopo = L.items[L.items.indexOf(it) + 1] as Blocchetto | undefined;
    return p && dopo?.start === it.end && dopo.fr.id === p.fid
      ? { ...p, prima: dopo.id }
      : p;
  }
  if (ui.punto && L.frasi.some((f) => f.id === ui.punto!.fid)) return ui.punto;
  return at(L, L.fine);
}

/** Dopo tutto, anche se è pieno: solo per i segnaposto, che non occupano spazio. */
export function puntoFinale(L: Disposizione): Punto | null {
  const fr = L.frasi.at(-1);
  return fr ? { fid: fr.id, t: Math.max(fr.len, L.fine - fr.abs) } : null;
}
/** Dove entra un nuovo elemento in una lista già in ordine. */
const indice = <X extends { id: string }>(
  l: X[],
  { t, prima }: { t: number; prima?: string },
  inizio: (x: X) => number,
  zero: (x: X) => boolean,
) => {
  const i = prima ? l.findIndex((x) => x.id === prima) : -1;
  if (i >= 0) return i;
  const n = l.findIndex((x) => inizio(x) > t || (inizio(x) === t && !zero(x)));
  return n < 0 ? l.length : n;
};

// ---------- Modifiche ----------
function trova(seq: Treno, id: string): { f: Frase; it: Pezzo } | null {
  for (const f of frasiDi(seq)) {
    const it = f.items.find((i) => i.id === id);
    if (it) return { f, it };
  }
  return null;
}
// `f.items` è già in ordine. I passi dopo `it`, nella stessa frase, slittano solo quanto serve: i buchi assorbono.
function spingi(db: Db, f: Frase, it: Pezzo) {
  let end = it.t + durOf(db, it);
  for (const x of f.items.slice(f.items.indexOf(it) + 1)) {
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
    const passati = new Set<Pezzo>();
    for (const x of [...byT(db, dati[i])]) {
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
      // Davanti a ciò che c'era: veniva dalla frase prima.
      const n = dopo.items.findIndex((y) => !passati.has(y) && y.t >= nt);
      if (durOf(db, x) || n < 0) dopo.items.push(x);
      else dopo.items.splice(n, 0, x);
      passati.add(x);
    }
  });
}
const indiceIn = (db: Db, l: Pezzo[], dove: { t: number; prima?: string }) =>
  indice(
    l,
    dove,
    (x) => x.t,
    (x) => !durOf(db, x),
  );
function metti(db: Db, seq: Treno, dove: Punto, it: Pezzo) {
  const f = frasiDi(seq).find((x) => x.id === dove.fid)!;
  const l = byT(db, f);
  it.t = dove.t;
  l.splice(indiceIn(db, l, dove), 0, it);
  spingi(db, f, it);
}
export function inserisci(
  db: Db,
  seq: Treno,
  dove: Punto,
  ref: string,
  nota?: string,
) {
  const it: Pezzo = { id: newId('item'), ref, t: 0, ...(nota && { nota }) };
  metti(db, seq, dove, it);
  assesta(db, seq);
  return it.id;
}
export function togli(seq: Treno, id: string) {
  const x = trova(seq, id);
  if (x) x.f.items.splice(x.f.items.indexOf(x.it), 1);
}
/** Testo solo per questa volta; vuoto torna al nome del passo. */
export function cambiaNota(db: Db, seq: Treno, id: string, nota: string) {
  const it = trova(seq, id)?.it;
  if (!it) return;
  const originale = db.passi.find((x) => x.id === it.ref)?.nome;
  if (nota && nota !== originale) it.nota = nota;
  else if (it.ref !== NOTA) delete it.nota;
}
/** Durata solo per questa volta; 0 torna a quella del passo. */
export function cambiaDurata(db: Db, seq: Treno, id: string, dur: number) {
  const x = trova(seq, id);
  if (!x) return;
  if (dur) x.it.dur = dur;
  else delete x.it.dur;
  byT(db, x.f);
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
  for (const x of byT(db, f)) {
    x.t = t;
    t += durOf(db, x);
  }
}
export function separa(db: Db, seq: Treno, id: string) {
  const x = trova(seq, id);
  const b = db.blocchi.find((y) => y.id === x?.it.ref);
  if (!x || !b) return;
  byT(db, x.f);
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
  const own = byT(db, f);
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
  // Un segnaposto in fondo alla frase sarebbe già all'inizio della prossima.
  if (gap > 0 && !(me.zero && dir > 0 && !vicino && altra)) {
    it.t += dir * gap;
    return true;
  }
  if (vicino) {
    const [a, b] = dir > 0 ? [it, vicino] : [vicino, it];
    b.t = a.t;
    a.t = b.t + durOf(db, b);
    own.splice(Math.min(i, i + dir), 2, b, a);
    spingi(db, f, a);
    return true;
  }
  if (!altra) return false;
  const lista = byT(db, altra);
  const entrataAltra = Math.max(
    0,
    ...L.items
      .filter((y) => y.fr.i < altraFr.i)
      .map((y) => y.end - altraFr.abs),
  );
  if (me.zero) {
    // Non occupa posto: entra nella frase vicina senza scambiarsi con nessuno.
    own.splice(i, 1);
    const ultimo = lista.at(-1);
    const fine = ultimo ? ultimo.t + durOf(db, ultimo) : entrataAltra;
    const dove =
      dir > 0
        ? { t: 0, prima: lista[0]?.id }
        : ultimo && fine >= altraFr.len
          ? { t: ultimo.t, prima: ultimo.id }
          : { t: Math.min(fine, altraFr.len) };
    metti(db, seq, { fid: altra.id, ...dove }, it);
    return true;
  }
  const passi = lista.filter((y) => durOf(db, y));
  const v = dir > 0 ? passi[0] : passi.at(-1);
  const oltre = Math.max(0, it.t + me.durata - fr.len);
  const posto =
    !v || (dir > 0 ? v.t > oltre : v.t + durOf(db, v) < altraFr.len);
  own.splice(i, 1);
  if (posto) {
    const t =
      dir > 0
        ? 0
        : v
          ? v.t + durOf(db, v)
          : Math.max(entrataAltra, altraFr.len - me.durata);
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
  if (dove.prima === id) return;
  const dur = durOf(db, it);
  const da = it.t;
  const stessa = f.id === dove.fid;
  const l = byT(db, f);
  const passoA = (t: number) => l.some((x) => x.t === t && durOf(db, x) > 0);
  if (stessa && dove.t === da && !dove.prima) return;
  if (stessa && dove.t === da + dur && !dove.prima && !passoA(dove.t)) return;
  const i = l.indexOf(it);
  const n = stessa ? indiceIn(db, l, dove) : -1;
  const prossimo = l[n] as Pezzo | undefined;
  let punto = dove;
  // Più avanti nella stessa frase, davanti a un altro: quelli in mezzo arretrano al suo posto.
  if (stessa && dove.t > da && prossimo?.t === dove.t) {
    for (const x of l.slice(i + 1, n)) if (x.t > da) x.t -= dur;
    punto = { fid: dove.fid, t: dove.t - dur, prima: prossimo.id };
  }
  l.splice(i, 1);
  metti(db, seq, punto, it);
  assesta(db, seq);
}

// ---------- Suggerimenti ----------
/** Che cosa succede alla frase aggiungendo il passo. */
export type Esito = 'segnaposto' | 'riempie' | 'chiude' | 'resta' | 'oltre';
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
  const n = indice(
    L.items,
    { t: abs, prima: dove.prima },
    (i) => i.start,
    (i) => i.zero,
  );
  const prima = L.items[n - 1] as Blocchetto | undefined;
  // Il primo che dipende dalla posizione: le note si saltano.
  const dopo = L.items
    .slice(n)
    .find((i) => !i.zero || i.segs.some((g) => conPosizione(g.s)));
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
      // Chi non cambia la posizione non c'entra con ciò che viene dopo.
      const cambia = dur > 0 || r.to !== pos;
      if (cambia && st !== 'bad' && dopo && abs + dur >= dopo.start) {
        const n = run(db, dopo, r.to);
        const primo = n.segs.find((g) => g.dur || conPosizione(g.s));
        if (primo?.st === 'bad') {
          st = 'bad';
          why = { k: 'dopo', nome: dopo.name, pos: r.to };
        }
      }
      const diff = spazio - dur;
      const chiude = dur > 0 && (dur === nelBuco || !diff);
      const tipo = chiude ? 'chiude' : !dur || diff > 0 ? 'resta' : 'oltre';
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
        esito: !dur ? 'segnaposto' : dur === nelBuco && diff ? 'riempie' : tipo,
        diff,
      };
    },
  );
  const val = (x: Suggerimento) => (x.st === 'ok' ? 0 : x.st === 'unk' ? 1 : 2);
  lista.sort(
    (a, b) =>
      val(a) - val(b) ||
      Number(!a.dur) - Number(!b.dur) ||
      Number(a.stima) - Number(b.stima) ||
      ORD[a.tipo] - ORD[b.tipo] ||
      Math.abs(a.diff) - Math.abs(b.diff) ||
      a.nome.localeCompare(b.nome, 'it'),
  );
  return {
    pos,
    spazio: nelBuco || spazio,
    nelBuco: !!nelBuco,
    fr,
    lista,
  };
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
export function daSequenza(
  db: Db,
  seq: Treno,
): { items: Voce[]; ids: string[] } {
  const l = byT(db, frasiDi(seq)[0]);
  return {
    items: l.map(({ ref, dur, nota }) => ({
      ref,
      ...(dur && { dur }),
      ...(nota && { nota }),
    })),
    ids: l.map((x) => x.id),
  };
}

// ---------- Segnali: dove si disegnano i segnaposto in una riga del trenino ----------
export interface Segnale {
  chiave: string;
  /** L'elemento da scegliere: il segnaposto, o il blocco che lo contiene. */
  id: string;
  nome: string;
  cat: string;
  /** Riguarda la posizione; altrimenti è solo una nota. */
  posizione: boolean;
  st: Stato;
  /** Tempo nella riga. */
  t: number;
  /** Da dove parte l'etichetta e fin dove può arrivare. */
  da: number;
  a: number;
  /** 0 è il livello più vicino alla riga. */
  livello: number;
}
const LARGA = 6; // tempi: l'etichetta più stretta che si legge e si tocca

/** I segnaposto della riga che va da `r` a `r + w`, con le etichette senza sovrapposizioni. */
export function segnali(f: Vagone, r: number, w: number): Segnale[] {
  const a = f.abs + r;
  const z = a + w;
  const ultima = r + w >= f.len;
  const l: Segnale[] = [];
  for (const i of f.items) {
    let at = i.start;
    i.segs.forEach((g, n) => {
      const qui = at;
      at += g.dur;
      if (g.dur || qui < a) return;
      // Alla fine della frase resta sull'ultima riga, se è proprio di questa frase.
      const inFondo = ultima && (i.zero || (qui === z && i.end === z));
      if (qui >= z && !inFondo) return;
      const t = Math.min(qui - a, w);
      l.push({
        chiave: `${i.id}:${n}`,
        id: i.id,
        nome: g.s.nome,
        cat: g.s.cat,
        posizione: conPosizione(g.s),
        st: g.st,
        t,
        da: Math.max(0, Math.min(t, w - LARGA)),
        a: w,
        livello: 0,
      });
    });
  }
  const ultimi: Segnale[] = [];
  for (const s of l) {
    const n = ultimi.findIndex((u) => u.da + LARGA <= s.da);
    s.livello = n < 0 ? ultimi.length : n;
    if (n >= 0) ultimi[n].a = s.da;
    ultimi[s.livello] = s;
  }
  return l;
}
