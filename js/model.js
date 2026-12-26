// Dati e regole dei passi. Nessun accesso alla pagina o alla rete: si prova con `npm test`.
export const KINDS = ['passi', 'blocchi', 'sequenze'];
const START = ['aperta', 'chiusa', 'ovunque'];
const END = ['aperta', 'chiusa', 'come partenza'];

// Un campo vuoto significa "da precisare". upd: 0 fa vincere i dati già presenti su Drive.
export function seed() {
  const p = (id, nome, da, a, desc) => ({ id, nome, durata: '', da, a, desc, upd: 0 });
  return {
    v: 1,
    passi: [
      p('P1', 'Send Out', 'chiusa', 'aperta', 'Crea distanza tra leader e follower. Spesso apre la sequenza.'),
      p('P2', 'Cambio posto Basic', 'aperta', '', 'Leader e follower si scambiano di posto.'),
      p('P3', 'Cambio posto Cross Hand', 'aperta', '', 'Cambio di posto con connessione delle mani incrociata.'),
      p('P4', 'Pull In', '', '', 'Richiama il follower verso il leader e riduce la distanza.'),
      p('P5', 'Rock Step', '', '', 'Movimento ritmico: trasferimento del peso avanti e indietro.'),
      p('P6', 'Break', '', '', 'Pausa o accento, collegato alla musica.'),
    ],
    blocchi: [
      { id: 'B1', nome: 'Blocco 1', items: ['P1', 'P2', 'P3', 'P4'], upd: 0 },
      { id: 'B2', nome: 'Blocco 2', items: ['P5', 'P6'], upd: 0 },
    ],
    sequenze: [{ id: 'S1', nome: 'Sequenza di esempio', items: ['B1', 'B2'], upd: 0 }],
    tomb: {},
  };
}

export const newId = kind => kind[0].toUpperCase() + crypto.randomUUID().slice(0, 8);

// Accetta solo un documento riconoscibile; lancia {code:'format'} se non lo è.
export function sanitize(doc) {
  if (!doc || doc.v !== 1 || !KINDS.every(k => Array.isArray(doc[k]))) throw { code: 'format' };
  const base = o => ({ id: String(o.id), nome: String(o.nome ?? ''), upd: +o.upd || 0 });
  const ok = o => o && o.id;
  const list = k => doc[k].filter(ok).map(o => ({ ...base(o), items: (Array.isArray(o.items) ? o.items : []).map(String) }));
  return {
    v: 1,
    passi: doc.passi.filter(ok).map(o => ({
      ...base(o),
      durata: +o.durata > 0 ? +o.durata : '',
      da: START.includes(o.da) ? o.da : '',
      a: END.includes(o.a) ? o.a : '',
      desc: String(o.desc ?? ''),
    })),
    blocchi: list('blocchi'),
    sequenze: list('sequenze'),
    tomb: Object.fromEntries(Object.entries(doc.tomb || {}).map(([id, t]) => [id, +t || 0])),
  };
}

// Unisce due copie: per ogni elemento vince la modifica più recente, eliminazioni comprese.
export function merge(a, b) {
  const tomb = { ...a.tomb };
  for (const [id, t] of Object.entries(b.tomb)) tomb[id] = Math.max(t, tomb[id] || 0);
  const out = { v: 1, tomb };
  for (const k of KINDS) {
    const m = new Map(a[k].map(o => [o.id, o]));
    for (const o of b[k]) if (!m.has(o.id) || o.upd > m.get(o.id).upd) m.set(o.id, o);
    out[k] = [...m.values()].filter(o => !(tomb[o.id] >= o.upd));
  }
  return out;
}

const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object'
  ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
const byId = d => ({ ...d, ...Object.fromEntries(KINDS.map(k => [k, [...d[k]].sort((x, y) => (x.id < y.id ? -1 : 1))])) });
export const same = (a, b) => JSON.stringify(canon(byId(a))) === JSON.stringify(canon(byId(b)));

export const usedIn = (db, id) => [...db.blocchi, ...db.sequenze].filter(x => x.items.includes(id)).map(x => x.nome);

// Controlla un passo partendo da `pos`: 'libera' (inizio), 'aperta', 'chiusa' o null (non si sa).
// st: 'ok' si collega, 'unk' manca un dato, 'bad' non si collega.
function runStep(db, id, pos) {
  const s = db.passi.find(x => x.id === id);
  if (!s) return { st: 'bad', why: 'Questo passo non esiste più', from: pos, to: null, s: { nome: 'Passo mancante', durata: '' } };
  let st = 'ok', why = '', from = pos;
  if (!s.da) {
    st = 'unk';
    why = `Da dove parte ${s.nome} è da precisare`;
    if (pos === 'libera') from = null;
  } else if (s.da !== 'ovunque') {
    from = s.da;
    if (pos === null) {
      st = 'unk';
      why = 'La posizione di arrivo del passo prima è da precisare';
    } else if (pos !== 'libera' && pos !== s.da) {
      st = 'bad';
      why = `Qui siete in posizione ${pos}, ma ${s.nome} parte da ${s.da}`;
    }
  }
  return { st, why, from, to: s.a === 'come partenza' ? from : s.a || null, s };
}

const RANK = { ok: 0, unk: 1, bad: 2 };

// Come runStep, ma `id` può essere anche un blocco: si controllano tutti i suoi passi.
export function run(db, id, pos) {
  const b = db.blocchi.find(x => x.id === id);
  const segs = [];
  let st = 'ok', why = '', p = pos;
  for (const i of b ? b.items : [id]) {
    const r = runStep(db, i, p);
    segs.push(r);
    if (RANK[r.st] > RANK[st]) ({ st, why } = r);
    p = r.to;
  }
  return { st, why, segs, to: p, name: b ? b.nome : segs[0].s.nome, isBlock: !!b };
}

export function walk(db, items) {
  let pos = 'libera';
  const out = items.map(id => { const r = run(db, id, pos); pos = r.to; return r; });
  return { out, pos };
}

const num = x => x.toLocaleString('it-IT', { maximumFractionDigits: 2 });
export function durText(segs) {
  if (!segs.length) return 'Nessun passo';
  const n = segs.reduce((t, g) => t + (+g.s.durata || 0), 0), miss = segs.filter(g => !g.s.durata).length;
  if (!n) return 'Durata da precisare';
  return `${n} tempi (${num(n / 8)} ${n === 8 ? 'ottava' : 'ottave'})` +
    (miss ? `, più ${miss} ${miss === 1 ? 'passo' : 'passi'} con durata da precisare` : '');
}

const posName = p => ({ aperta: 'Aperta', chiusa: 'Chiusa', ovunque: 'Ovunque', 'come partenza': 'Come alla partenza' })[p] || 'Da precisare';
export const stepLine = s => `${posName(s.da)} → ${posName(s.a)}, ${s.durata ? s.durata + ' tempi' : 'durata da precisare'}`;
