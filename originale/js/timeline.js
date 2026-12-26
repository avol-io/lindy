// Il "trenino": dove cade ogni passo nelle frasi, buchi, sforamenti, spostamenti, suggerimenti.
// Funzioni pure sui dati. Quelle che modificano cambiano la sequenza ricevuta.
import { PARTI, durOf, run, newId, frasiDi } from './model.js';

const sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
const byT = f => f.items.sort((a, b) => a.t - b.t);

// Calcola tutto ciò che serve per disegnare. `len` si può forzare (vista blocchi).
export function layout(db, seq) {
  const frasi = [], items = [];
  let abs = 0;
  seq.sezioni.forEach((sez, si) => sez.parti.forEach((parte, pi) => parte.frasi.forEach((f, fi) => {
    const len = parte.len || PARTI[parte.tipo].len;
    const fr = { id: f.id, i: frasi.length, sez, si, parte, pi, fi, len, abs, sigla: PARTI[parte.tipo]?.frasi[fi] ?? '', troppo: 0 };
    frasi.push(fr);
    for (const it of f.items) {
      const dur = durOf(db, it);
      items.push({ ...it, fr, durata: dur, start: abs + it.t, end: abs + it.t + dur });
    }
    abs += len;
  })));
  items.sort((a, b) => a.start - b.start);
  let pos = 'libera';
  for (const it of items) { Object.assign(it, run(db, it, pos)); pos = it.to; }
  items.forEach((a, i) => {
    for (const b of items.slice(i + 1)) {
      const k = Math.min(a.end, b.end) - b.start;
      if (k <= 0) break; // ordinati per inizio
      a.conflitto = b.conflitto = true;
      for (const f of new Set([a.fr, b.fr])) f.troppo += k;
    }
  });
  for (const f of frasi) {
    const fine = f.abs + f.len, own = items.filter(i => i.fr === f);
    f.items = items.filter(i => i.start < fine && i.end > f.abs); // anche quelli che arrivano dalla frase prima
    f.buchi = [];
    let at = f.abs;
    for (const i of f.items) {
      if (i.start > at) f.buchi.push({ t: at - f.abs, len: i.start - at, mezzo: true });
      at = Math.max(at, i.end);
    }
    if (at < fine) f.buchi.push({ t: at - f.abs, len: fine - at, mezzo: false });
    f.liberi = sum(f.buchi, b => b.len);
    f.oltre = Math.max(0, ...own.map(i => i.end - fine));
    f.stato = f.troppo ? 'troppo' : !f.liberi ? 'completa' : f.liberi === f.len ? 'vuota' : f.buchi.some(b => b.mezzo) ? 'buco' : 'aperta';
  }
  return { frasi, items, tot: abs, usati: abs - sum(frasi, f => f.liberi), fine: Math.max(0, ...items.map(i => i.end)) };
}

// ---------- Punto di inserimento ----------
function at(L, abs) {
  const fr = L.frasi.find(f => abs >= f.abs && abs < f.abs + f.len);
  return fr ? { fid: fr.id, t: abs - fr.abs } : null;
}
// ui: {sel, prima} blocchetto toccato, {punto} buco toccato, altrimenti in fondo. null = non c'è spazio.
export function punto(L, ui = {}) {
  const it = ui.sel && L.items.find(i => i.id === ui.sel);
  if (it) return ui.prima ? { fid: it.fr.id, t: it.t } : at(L, it.end);
  if (ui.punto && L.frasi.some(f => f.id === ui.punto.fid)) return ui.punto;
  return at(L, L.fine);
}

// ---------- Modifiche ----------
const trova = (seq, id) => { for (const f of frasiDi(seq)) { const it = f.items.find(i => i.id === id); if (it) return { f, it }; } return {}; };
// I passi dopo `it`, nella stessa frase, slittano solo quanto serve: i buchi assorbono.
function spingi(db, f, it) {
  let end = it.t + durOf(db, it);
  for (const x of byT(f)) {
    if (x === it || x.t < it.t) continue;
    if (x.t >= end) break;
    x.t = end;
    end += durOf(db, x);
  }
}
// Un passo finito tutto oltre la frase passa alla successiva, se lì c'è posto (o sempre, con `forza`).
function assesta(db, seq, forza) {
  const frasi = layout(db, seq).frasi, dati = frasiDi(seq);
  frasi.forEach((fr, i) => {
    for (const x of [...byT(dati[i])]) {
      const nt = x.t - fr.len, dopo = dati[i + 1];
      if (nt < 0 || !dopo) continue;
      if (!forza && dopo.items.some(y => y.t < nt + durOf(db, x) && y.t + durOf(db, y) > nt)) continue;
      dati[i].items.splice(dati[i].items.indexOf(x), 1);
      x.t = nt;
      dopo.items.push(x);
    }
  });
}
function metti(db, seq, { fid, t }, it) {
  const f = frasiDi(seq).find(x => x.id === fid);
  it.t = t;
  f.items.unshift(it); // a parità di tempo il nuovo viene prima
  spingi(db, f, it);
}
export function inserisci(db, seq, dove, ref) {
  const it = { id: newId('item'), ref, t: 0 };
  metti(db, seq, dove, it);
  assesta(db, seq);
  return it.id;
}
export function togli(seq, id) {
  const { f, it } = trova(seq, id);
  if (it) f.items.splice(f.items.indexOf(it), 1);
}
export function cambiaDurata(db, seq, id, dur) {
  const { f, it } = trova(seq, id);
  if (dur) it.dur = dur; else delete it.dur;
  spingi(db, f, it);
  assesta(db, seq);
}
export function compatta(db, seq, fid) {
  const L = layout(db, seq), fr = L.frasi.find(f => f.id === fid), f = frasiDi(seq).find(x => x.id === fid);
  let t = Math.max(0, ...L.items.filter(i => i.fr.i < fr.i).map(i => i.end - fr.abs));
  for (const x of byT(f)) { x.t = t; t += durOf(db, x); }
}
export function separa(db, seq, id) {
  const { f, it } = trova(seq, id), b = db.blocchi.find(x => x.id === it?.ref);
  if (!b) return;
  let t = it.t;
  const nuovi = b.items.map(i => { const n = { ...i, id: newId('item'), t }; t += durOf(db, i); return n; });
  f.items.splice(f.items.indexOf(it), 1, ...nuovi);
  assesta(db, seq, true);
}

// Frecce: verso il vicino si scambia, verso un buco si scorre. Restituisce false se non può.
export function sposta(db, seq, id, dir) {
  const L = layout(db, seq), me = L.items.find(i => i.id === id);
  if (!me) return false;
  const { f, it } = trova(seq, id), fr = me.fr, own = byT(f), i = own.indexOf(it), dati = frasiDi(seq);
  const vicino = own[i + dir], altra = dati[fr.i + dir], altraFr = L.frasi[fr.i + dir];
  const entrata = Math.max(0, ...L.items.filter(x => x.fr.i < fr.i).map(x => x.end - fr.abs));
  const gap = dir > 0 ? (vicino ? vicino.t : fr.len) - (it.t + me.durata) : it.t - (vicino ? vicino.t + durOf(db, vicino) : entrata);
  if (gap > 0) { it.t += dir * gap; return true; }
  if (vicino) {
    const [a, b] = dir > 0 ? [it, vicino] : [vicino, it];
    b.t = a.t;
    a.t = b.t + durOf(db, b);
    spingi(db, f, a);
    return true;
  }
  if (!altra) return false;
  const lista = byT(altra), v = dir > 0 ? lista[0] : lista.at(-1);
  const oltre = Math.max(0, it.t + me.durata - fr.len);
  const posto = dir > 0 ? !v || v.t > oltre : !v || v.t + durOf(db, v) < altraFr.len;
  own.splice(i, 1);
  if (posto) {
    const prima = Math.max(0, ...L.items.filter(x => x.fr.i < altraFr.i).map(x => x.end - altraFr.abs));
    metti(db, seq, { fid: altra.id, t: dir > 0 ? 0 : v ? v.t + durOf(db, v) : Math.max(prima, altraFr.len - me.durata) }, it);
  } else {
    lista.splice(lista.indexOf(v), 1);
    const [ta, tb] = [it.t, v.t];
    metti(db, seq, { fid: f.id, t: ta }, v);
    metti(db, seq, { fid: altra.id, t: tb }, it);
  }
  return true;
}

// Trascinamento su un buco o tra due passi.
export function trascina(db, seq, id, dove) {
  const { f, it } = trova(seq, id);
  if (!it) return;
  const dur = durOf(db, it), da = it.t;
  if (f.id === dove.fid && (dove.t === da || dove.t === da + dur && !f.items.every(x => x === it || x.t < da || x.t > dove.t))) return;
  f.items.splice(f.items.indexOf(it), 1);
  let t = dove.t;
  // Più avanti nella stessa frase, davanti a un passo: quelli in mezzo arretrano al suo posto.
  if (f.id === dove.fid && t > da && f.items.some(x => x.t === t)) {
    for (const x of f.items) if (x.t > da && x.t < t) x.t -= dur;
    t -= dur;
  }
  metti(db, seq, { fid: dove.fid, t }, it);
  assesta(db, seq);
}

// ---------- Suggerimenti ----------
const ORD = { chiude: 0, resta: 1, oltre: 2 };
export function suggerimenti(db, seq, dove, L = layout(db, seq)) {
  const fr = L.frasi.find(f => f.id === dove.fid), abs = fr.abs + dove.t;
  const prima = L.items.findLast(i => i.start < abs), dopo = L.items.find(i => i.start >= abs);
  const pos = prima ? prima.to : 'libera';
  const buco = fr.buchi.find(b => b.t <= dove.t && dove.t < b.t + b.len);
  const spazio = sum(fr.buchi.filter(b => b.t + b.len > dove.t), b => b.t + b.len - Math.max(b.t, dove.t));
  const nelBuco = buco?.mezzo ? buco.t + buco.len - dove.t : 0;
  const lista = [...db.passi, ...db.blocchi.filter(b => b.items.length)].map(o => {
    const r = run(db, { ref: o.id }, pos), dur = durOf(db, { ref: o.id });
    let { st, why } = r;
    if (st !== 'bad' && dopo && abs + dur >= dopo.start) {
      const n = run(db, dopo, r.to);
      if (n.segs[0]?.st === 'bad') { st = 'bad'; why = `Dopo c'è ${dopo.name}, che non parte da ${r.to}`; }
    }
    const diff = spazio - dur;
    const tipo = dur === nelBuco || !diff ? 'chiude' : diff > 0 ? 'resta' : 'oltre';
    const testo = dur === nelBuco && diff ? 'riempie il buco' : !diff ? 'chiude' : diff > 0 ? `restano ${diff}` : `+${-diff} oltre`;
    return { id: o.id, nome: o.nome, cat: r.isBlock ? 'blocchi' : o.cat, isBlock: r.isBlock, dur, stima: r.stima, st, why, tipo, testo, diff };
  });
  const val = x => (x.st === 'ok' ? 0 : x.st === 'unk' ? 1 : 2);
  lista.sort((a, b) => val(a) - val(b) || a.stima - b.stima || ORD[a.tipo] - ORD[b.tipo] || Math.abs(a.diff) - Math.abs(b.diff) || a.nome.localeCompare(b.nome, 'it'));
  return { pos, spazio: nelBuco || spazio, nelBuco: !!nelBuco, fr, lista };
}

// ---------- Blocchi: un blocco si modifica come un trenino di una sola frase ----------
export function comeSequenza(db, b) {
  let t = 0;
  const items = b.items.map((i, n) => { const x = { ...i, id: `n${n}`, t }; t += durOf(db, i); return x; });
  return { sezioni: [{ id: 's', nome: '', parti: [{ id: 'p', tipo: 'blocco', len: Math.max(8, t + (8 - t % 8)), frasi: [{ id: 'f', items }] }] }] };
}
export function daSequenza(seq) {
  const l = byT(frasiDi(seq)[0]);
  return { items: l.map(({ ref, dur }) => (dur ? { ref, dur } : { ref })), ids: l.map(x => x.id) };
}
