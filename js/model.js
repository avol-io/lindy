// Dati, passi di default, regole di collegamento, unione delle copie.
// Nessun accesso alla pagina o alla rete: si prova con `npm test`.
export const KINDS = ['passi', 'blocchi', 'categorie', 'sequenze'];
const START = ['aperta', 'chiusa', 'ovunque'];
const END = ['aperta', 'chiusa', 'come partenza'];
export const PROVVISORIA = 8; // tempi occupati da un passo senza durata

// Tipi di parte musicale: numero di frasi e tempi per frase.
export const PARTI = {
  aaba: { nome: 'Chorus AABA', frasi: ['A', 'A', 'B', 'A'], len: 32 },
  blues: { nome: 'Chorus Blues', frasi: ['1', '2', '3'], len: 16 },
  frase: { nome: 'Frase sciolta', frasi: [''], len: 32 },
};

// ---------- Default: stanno nell'app, su Drive va solo la versione modificata ----------
const p = (id, nome, cat, durata, da, a, desc) => ({ id, nome, cat, durata, da, a, desc, upd: 0 });
export const DEFAULT_PASSI = [
  p('P1', 'Send Out', 'base', 8, 'chiusa', 'aperta', 'Crea distanza tra leader e follower. Spesso apre la sequenza.'),
  p('P2', 'Cambio Basic', 'base', 6, 'aperta', 'aperta', 'Leader e follower si scambiano di posto.'),
  p('P3', 'Cambio Cross Hand', 'base', 6, 'aperta', 'aperta', 'Cambio di posto con connessione delle mani incrociata.'),
  p('P4', 'Pull In', 'base', 6, 'aperta', 'chiusa', 'Richiama il follower verso il leader e riduce la distanza.'),
  p('P5', 'Rock Step', 'base', 2, 'ovunque', 'come partenza', 'Movimento ritmico: trasferimento del peso avanti e indietro.'),
  p('P6', 'Break', 'break', 8, 'ovunque', 'come partenza', 'Pausa o accento, collegato alla musica.'),
];
export const DEFAULT_CATEGORIE = [{ id: 'base', nome: 'Passi base', upd: 0 }, { id: 'break', nome: 'Break', upd: 0 }];
export const isDefault = id => DEFAULT_PASSI.some(x => x.id === id) || DEFAULT_CATEGORIE.some(x => x.id === id);

// Documento salvato + default = ciò che l'app mostra e controlla.
const over = (def, list) => [...def.map(d => list.find(x => x.id === d.id) || d), ...list.filter(x => !def.some(d => d.id === x.id))];
export const resolve = doc => ({ ...doc, passi: over(DEFAULT_PASSI, doc.passi), categorie: over(DEFAULT_CATEGORIE, doc.categorie) });

export const newId = kind => kind[0].toUpperCase() + crypto.randomUUID().slice(0, 8);
export function newParte(tipo, id = newId('parte')) {
  return { id, tipo, frasi: PARTI[tipo].frasi.map((_, i) => ({ id: `${id}-f${i + 1}`, items: [] })) };
}

export function seed() {
  return sanitize({
    v: 1, passi: [], tomb: {},
    blocchi: [
      { id: 'B1', nome: 'Blocco 1', items: ['P1', 'P2', 'P3', 'P4'], upd: 0 },
      { id: 'B2', nome: 'Blocco 2', items: ['P5', 'P6'], upd: 0 },
    ],
    sequenze: [{ id: 'S1', nome: 'Sequenza di esempio', items: ['B1', 'B2'], upd: 0 }],
  });
}

// ---------- Lettura e migrazione ----------
const int = (x, min, max) => { const n = Math.round(+x); return n >= min && n <= max ? n : 0; };
const arr = x => (Array.isArray(x) ? x : []);
const ok = o => o && o.id;
const base = o => ({ id: String(o.id), nome: String(o.nome ?? ''), upd: +o.upd || 0 });
const withDur = (o, dur) => (int(dur, 1, 64) ? { ...o, dur: int(dur, 1, 64) } : o);
const passo = o => ({
  ...base(o),
  cat: String(o.cat || 'base'),
  durata: int(o.durata, 1, 64) || '',
  da: START.includes(o.da) ? o.da : '',
  a: END.includes(o.a) ? o.a : '',
  desc: String(o.desc ?? ''),
  ...(o.video && { video: String(o.video) }), // link YouTube, facoltativo
});

// Accetta solo un documento riconoscibile; lancia {code:'format'} se non lo è.
export function sanitize(doc) {
  if (doc?.v === 1) doc = migrate(doc);
  if (!doc || doc.v !== 2 || !KINDS.every(k => Array.isArray(doc[k]))) throw { code: 'format' };
  return {
    v: 2,
    passi: doc.passi.filter(ok).map(passo),
    blocchi: doc.blocchi.filter(ok).map(o => ({ ...base(o), items: arr(o.items).filter(i => i?.ref).map(i => withDur({ ref: String(i.ref) }, i.dur)) })),
    categorie: doc.categorie.filter(ok).map(base),
    sequenze: doc.sequenze.filter(ok).map(o => ({
      ...base(o),
      brano: { titolo: String(o.brano?.titolo ?? ''), link: String(o.brano?.link ?? ''), bpm: int(o.brano?.bpm, 1, 400) || '' },
      sezioni: arr(o.sezioni).filter(ok).map(s => ({
        id: String(s.id), nome: String(s.nome ?? ''),
        parti: arr(s.parti).filter(x => ok(x) && Object.hasOwn(PARTI, x.tipo)).map(x => {
          const frasi = arr(x.frasi).filter(ok).map(f => ({
            id: String(f.id),
            items: arr(f.items).filter(i => ok(i) && i.ref).map(i => withDur({ id: String(i.id), ref: String(i.ref), t: Math.max(0, Math.round(+i.t) || 0) }, i.dur)),
          }));
          return { id: String(x.id), tipo: x.tipo, frasi: [...frasi, ...newParte(x.tipo, String(x.id)).frasi.slice(frasi.length)] };
        }),
      })),
    })),
    tomb: Object.fromEntries(Object.entries(doc.tomb || {}).map(([id, t]) => [id, +t || 0])),
  };
}

// v1 → v2. Gli id derivano da quelli esistenti: due dispositivi ottengono lo stesso risultato.
function migrate(doc) {
  if (!['passi', 'blocchi', 'sequenze'].every(k => Array.isArray(doc[k]))) throw { code: 'format' };
  const passi = doc.passi.filter(ok).filter(o => +o.upd > 0 || !isDefault(o.id)).map(o => {
    const d = DEFAULT_PASSI.find(x => x.id === o.id) || {};
    return { ...o, cat: d.cat || 'base', durata: o.durata || d.durata || '', da: o.da || d.da || '', a: o.a || d.a || '' };
  });
  const blocchi = doc.blocchi.filter(ok).map(o => ({ ...o, items: arr(o.items).map(ref => ({ ref })) }));
  const db = resolve({ passi: passi.map(passo), blocchi, categorie: [] });
  const sequenze = doc.sequenze.filter(ok).map(o => {
    const parti = [newParte('aaba', `${o.id}-c1`)];
    let T = 0;
    arr(o.items).map(String).forEach((ref, n) => {
      while (T >= parti.length * 128) parti.push(newParte('aaba', `${o.id}-c${parti.length + 1}`));
      parti.at(-1).frasi[Math.floor((T % 128) / 32)].items.push({ id: `${o.id}-i${n + 1}`, ref, t: T % 32 });
      T += durOf(db, { ref });
    });
    return { ...o, sezioni: [{ id: `${o.id}-s1`, nome: 'Tema', parti }] };
  });
  return { v: 2, passi, blocchi, categorie: [], sequenze, tomb: doc.tomb };
}

// ---------- Unione ----------
const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object'
  ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
const text = o => JSON.stringify(canon(o));
const newer = (x, y) => x.upd > y.upd || (x.upd === y.upd && text(x) > text(y));

// Per ogni elemento vince la modifica più recente, eliminazioni e ripristini compresi.
export function merge(a, b) {
  const tomb = { ...a.tomb };
  for (const [id, t] of Object.entries(b.tomb)) tomb[id] = Math.max(t, tomb[id] || 0);
  const out = { v: 2, tomb };
  for (const k of KINDS) {
    const m = new Map(a[k].map(o => [o.id, o]));
    for (const o of b[k]) if (!m.has(o.id) || newer(o, m.get(o.id))) m.set(o.id, o);
    out[k] = [...m.values()].filter(o => !(tomb[o.id] >= o.upd));
  }
  return out;
}
const byId = d => ({ ...d, ...Object.fromEntries(KINDS.map(k => [k, [...(d[k] || [])].sort((x, y) => (x.id < y.id ? -1 : 1))])) });
export const same = (a, b) => text(byId(a)) === text(byId(b));

// ---------- Regole ----------
export const frasiDi = seq => seq.sezioni.flatMap(s => s.parti.flatMap(x => x.frasi));
export const usedIn = (db, id) => [
  ...db.blocchi.filter(b => b.items.some(i => i.ref === id)),
  ...db.sequenze.filter(s => frasiDi(s).some(f => f.items.some(i => i.ref === id))),
].map(x => x.nome);

// Durata di un elemento {ref, dur?}: passo o blocco.
export function durOf(db, item) {
  if (item.dur) return item.dur;
  const b = db.blocchi.find(x => x.id === item.ref);
  if (b?.items.length) return b.items.reduce((n, i) => n + durOf({ ...db, blocchi: [] }, i), 0);
  return db.passi.find(x => x.id === item.ref)?.durata || PROVVISORIA;
}

// Controlla un passo partendo da `pos`: 'libera' (inizio), 'aperta', 'chiusa' o null (non si sa).
// st: 'ok' si collega, 'unk' manca un dato, 'bad' non si collega.
function runStep(db, item, pos) {
  const s = db.passi.find(x => x.id === item.ref), dur = durOf({ ...db, blocchi: [] }, item);
  if (!s) return { st: 'bad', why: 'Questo passo non esiste più', from: pos, to: null, dur, stima: !item.dur, s: { nome: 'Passo mancante', cat: '' } };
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
  return { st, why, from, to: s.a === 'come partenza' ? from : s.a || null, dur, stima: !item.dur && !s.durata, s };
}

const RANK = { ok: 0, unk: 1, bad: 2 };

// Come runStep, ma l'elemento può essere anche un blocco: si controllano tutti i suoi passi.
export function run(db, item, pos) {
  const b = db.blocchi.find(x => x.id === item.ref);
  const segs = [];
  let st = 'ok', why = '', q = pos;
  for (const i of b ? b.items : [item]) {
    const r = runStep(db, i, q);
    segs.push(r);
    if (RANK[r.st] > RANK[st]) ({ st, why } = r);
    q = r.to;
  }
  return { st, why, segs, to: q, name: b ? b.nome : segs[0].s.nome, isBlock: !!b, stima: !segs.length || segs.some(s => s.stima) };
}

const posName = x => ({ aperta: 'Aperta', chiusa: 'Chiusa', ovunque: 'Ovunque', 'come partenza': 'Come alla partenza' })[x] || 'Da precisare';
export const stepLine = s => `${posName(s.da)} → ${posName(s.a)}, ${s.durata ? s.durata + ' tempi' : 'durata da precisare'}`;
