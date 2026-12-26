// Stato, eventi, sincronizzazione. Il disegno sta in js/views, le regole in model.js e timeline.js.
import { seed, sanitize, resolve, merge, same, newId, newParte, usedIn, DEFAULT_CATEGORIE } from './model.js';
import * as T from './timeline.js';
import { configured, connected, remembered, connect, disconnect, readRemote, writeRemote } from './drive.js';
import * as VS from './views/sequenza.js';
import * as VP from './views/passi.js';
import { vistaBlocco } from './views/blocchi.js';
import { recap } from './views/recap.js';
import { ripasso } from './views/ripasso.js';
import { trascinabile } from './drag.js';
import { tasto, youtube } from './util.js';

// ---------- Stato ----------
const KEY = 'lindy-hop.data', VISTE = ['sequenze', 'blocchi', 'passi'];
const $ = i => document.getElementById(i);
function copiaV1(doc, dove) { // copia di sicurezza prima di passare al nuovo formato
  if (doc?.v !== 1) return;
  try { localStorage.getItem(`${KEY}.v1.${dove}`) || localStorage.setItem(`${KEY}.v1.${dove}`, JSON.stringify(doc)); } catch { /* spazio finito */ }
}
function readLocal() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (!s) return null;
    copiaV1(s.doc, 'dispositivo');
    return { doc: sanitize(s.doc), pending: !!s.pending || s.doc.v === 1 };
  } catch { return null; }
}
const local = readLocal() || { doc: seed(), pending: true };
let D = local.doc, pending = local.pending;
let view = 'sequenze', cur = leggiAperti(), undo = [];
let ui = { sel: null, prima: false, punto: null, filtro: '', altri: false, chiuso: false, cerca: '', cat: '', recap: true };
let dlg = null, arm = false; // finestra aperta: {tipo, id}
let busy = false, again = false, rev = 0, timer, note = '', lock = null;
const largo = matchMedia('(min-width:760px)');
// Ultima sequenza e ultimo blocco aperti: vale solo per questo dispositivo.
function leggiAperti() { try { const a = JSON.parse(localStorage.getItem(KEY + '.aperti')); return { sequenze: a?.sequenze ?? null, blocchi: a?.blocchi ?? null }; } catch { return { sequenze: null, blocchi: null }; } }
function persist() { try { localStorage.setItem(KEY, JSON.stringify({ doc: D, pending })); } catch { note = 'Questo browser non riesce a conservare i dati sul dispositivo.'; } }
function changed() { rev++; pending = true; persist(); showStatus(); clearTimeout(timer); timer = setTimeout(sync, 1200); }
// Sempre più recente di ciò che sostituisce, anche se l'orologio di un dispositivo è indietro.
const ora = (kind, id) => Math.max(Date.now(), (D[kind].find(x => x.id === id)?.upd || 0) + 1, (D.tomb[id] || 0) + 1);
function salva(kind, o) { const upd = ora(kind, o.id), n = { ...o, upd }, i = D[kind].findIndex(x => x.id === o.id); i < 0 ? D[kind].push(n) : D[kind][i] = n; changed(); }
function remove(kind, id) { const t = ora(kind, id); D[kind] = D[kind].filter(x => x.id !== id); D.tomb[id] = t; changed(); }

const obj = () => D[view]?.find(x => x.id === cur[view]) || D[view]?.[0];
const nulla = () => { Object.assign(ui, { sel: null, prima: false, punto: null }); arm = false; };
// Contesto per le viste: dati completi di default, disposizione calcolata, punto d'inserimento.
function ctx() {
  const db = resolve(D), c = { D, db, ui, largo: largo.matches };
  if (view === 'passi') return c;
  const o = obj();
  if (!o) return c;
  cur[view] = o.id;
  c.o = o; c.blocco = view === 'blocchi';
  c.seq = c.blocco ? T.comeSequenza(db, o) : o;
  c.L = T.layout(db, c.seq);
  if (ui.sel && !c.L.items.some(i => i.id === ui.sel)) ui.sel = null;
  c.dove = T.punto(c.L, ui);
  c.undo = undo.some(u => u.id === o.id);
  c.uso = usedIn(db, o.id);
  return c;
}
// Applica una modifica alla sequenza o al blocco aperto, annullabile.
function change(f) {
  const { db, seq, o, blocco } = ctx();
  undo.push({ id: o.id, prima: structuredClone(o) }); undo = undo.slice(-50);
  f(seq, db);
  let n = o;
  if (blocco) {
    const r = T.daSequenza(seq), nuovo = id => { const i = r.ids.indexOf(id); return i < 0 ? null : `n${i}`; };
    n = { ...o, items: r.items };
    ui.sel = ui.sel && nuovo(ui.sel); ui.punto = null;
  }
  salva(view, n); render();
}

// ---------- Disegno ----------
function render() {
  const a = document.activeElement?.closest?.('[data-do]'), chiave = a && !a.closest('dialog') && { ...a.dataset }, sx = [...document.querySelectorAll('.chips,.filtri,.recap .scroll')].map(e => [e.className, e.scrollLeft]);
  document.querySelectorAll('nav button').forEach(b => b.dataset.v === view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const c = ctx();
  $('main').innerHTML = view === 'passi' ? VP.vistaPassi(c) : !c.o ? vuoto() : c.blocco ? vistaBlocco(c.o, c.seq, c) : VS.vistaSequenza(c.o, c, recap(c.L, ui.recap));
  misura();
  try { localStorage.setItem(KEY + '.aperti', JSON.stringify(cur)); } catch { /* solo una comodità */ }
  document.querySelectorAll('.chips,.filtri,.recap .scroll').forEach(e => { const s = sx.find(x => x[0] === e.className); if (s && !e.matches('.chips')) e.scrollLeft = s[1]; });
  if (chiave) [...$('main').querySelectorAll(`[data-do="${chiave.do}"]`)].find(e => Object.entries(chiave).every(([k, v]) => e.dataset[k] === v))?.focus({ preventScroll: true });
  showStatus();
}
// Porta il punto di lavoro sopra il foglio "Prossimo".
const mostraPunto = () => (document.querySelector('.pezzo.sel') || document.querySelector('.cursore'))?.closest('.riga').scrollIntoView({ block: 'nearest' });
const misura = () => document.documentElement.style.setProperty('--foglio', (document.querySelector('.foglio')?.offsetHeight || 0) + 'px');
const vuoto = () => `<div class="empty"><h2>${view === 'blocchi' ? 'Nessun blocco' : 'Nessuna sequenza'}</h2><p>${view === 'blocchi' ? 'Un blocco riunisce più passi da riusare nelle sequenze.' : 'Scegli la struttura del brano e riempi le frasi un passo alla volta.'}</p>${tasto('nuova', view === 'blocchi' ? 'Crea un blocco' : 'Crea una sequenza', '', 'main')}</div>`;

function drawDlg(msg = '') {
  const c = ctx(), o = c.o, d = $('dlg');
  d.className = dlg.tipo;
  d.innerHTML = {
    nuova: () => VS.nuovaSequenza(`Sequenza ${D.sequenze.length + 1}`),
    dettagli: () => VS.dettagli(o, c.blocco, arm, msg),
    struttura: () => VS.struttura(o),
    ripasso: () => ripasso(o, c.L),
    passo: () => VP.schedaPasso(c, c.db.passi.find(x => x.id === dlg.id) || { id: null, nome: '', cat: ui.cat || 'base', durata: '', da: '', a: '', desc: '' }, arm, msg),
    categorie: () => VP.categorie(c),
  }[dlg.tipo]();
  if (!d.open) d.showModal();
}
function apri(tipo, id) { dlg = { tipo, id }; arm = false; drawDlg(); }
const chiudi = () => $('dlg').close();
// "Conferma: elimina" senza perdere ciò che si stava scrivendo.
function chiediConferma(b) { if (arm) return true; arm = true; b.textContent = 'Conferma: elimina'; return false; }
const avvisa = t => { $('dlg').querySelector('[role=alert]').textContent = t; };

async function sveglio() {
  if (dlg?.tipo !== 'ripasso' || document.hidden) return;
  try { const l = await navigator.wakeLock?.request('screen'); dlg?.tipo === 'ripasso' ? lock = l : l?.release(); } catch { /* non disponibile */ }
}
$('dlg').addEventListener('close', () => { dlg = null; arm = false; lock?.release(); lock = null; $('dlg').innerHTML = ''; render(); });

// ---------- Azioni ----------
function sezioni(f) { change(s => f(s.sezioni)); if (dlg?.tipo === 'struttura') drawDlg(); }
const acts = {
  view(b) { view = b.dataset.v; ui.video = null; nulla(); history.replaceState(null, '', '#' + view); render(); scrollTo(0, 0); },
  drive() { connected() ? (disconnect(), showStatus()) : connect().then(() => { note = ''; sync(); }, fail); },
  retry() { connected() ? sync() : acts.drive(); },
  close: chiudi,
  // trenino
  sel(b) { const via = ui.sel === b.dataset.id; nulla(); if (!via) ui.sel = b.dataset.id; render(); mostraPunto(); },
  chiudiSel() { nulla(); render(); },
  buco(b) { nulla(); ui.punto = { fid: b.dataset.fid, t: +b.dataset.t }; ui.chiuso = false; render(); mostraPunto(); },
  fondo() { nulla(); render(); mostraPunto(); },
  prima() { ui.prima = !ui.prima; ui.chiuso = false; render(); },
  filtro(b) { ui.filtro = b.dataset.k; render(); },
  altri() { ui.altri = !ui.altri; render(); },
  foglio() { ui.chiuso = !ui.chiuso; render(); },
  add(b) {
    const { dove, blocco } = ctx(), preciso = ui.sel || ui.punto;
    change((s, db) => {
      const id = T.inserisci(db, s, dove, b.dataset.id);
      nulla();
      if (blocco) { if (preciso) ui.sel = id; return; }
      if (!preciso) return;
      // Si continua da dove si stava inserendo, finché in quel punto c'è un buco.
      const L = T.layout(db, s), p = T.punto(L, { sel: id });
      if (p && L.frasi.find(f => f.id === p.fid).buchi.some(x => x.t === p.t)) ui.punto = p;
    });
    mostraPunto();
  },
  sposta(b) { change((s, db) => T.sposta(db, s, b.dataset.id, +b.dataset.dir)); mostraPunto(); },
  dur(b) { const d = +b.dataset.d, it = ctx().L.items.find(i => i.id === b.dataset.id); change((s, db) => T.cambiaDurata(db, s, it.id, d && it.durata + d)); },
  separa(b) { change((s, db) => { T.separa(db, s, b.dataset.id); nulla(); }); },
  togli(b) {
    const { L, blocco } = ctx(), it = L.items.find(i => i.id === b.dataset.id);
    change(s => { T.togli(s, it.id); nulla(); if (!blocco) ui.punto = { fid: it.fr.id, t: it.t }; });
    const { L: N } = ctx(); // il buco appena nato resta scelto, se c'è davvero
    if (ui.punto && !N.frasi.find(f => f.id === ui.punto.fid)?.buchi.some(x => x.t <= ui.punto.t && ui.punto.t < x.t + x.len)) { ui.punto = null; render(); }
  },
  compatta(b) { change((s, db) => { T.compatta(db, s, b.dataset.fid); nulla(); }); },
  vai(b) { const v = $('v-' + b.dataset.fid); v?.scrollIntoView({ block: 'center', behavior: 'smooth' }); v?.animate([{ outline: '4px solid #ff7a59' }, { outline: '4px solid transparent' }], 1400); },
  undo() {
    const o = obj(), i = undo.findLastIndex(u => u.id === o.id);
    if (i < 0) return;
    const { prima } = undo.splice(i, 1)[0];
    nulla(); salva(view, prima); render();
    if (dlg?.tipo === 'struttura') drawDlg();
  },
  // sequenze e blocchi
  nuova() {
    if (view === 'sequenze') return apri('nuova');
    const id = newId(view); salva(view, { id, nome: `Blocco ${D.blocchi.length + 1}`, items: [] }); cur[view] = id; nulla(); render(); apri('dettagli');
    $('dlg').querySelector('[name=nome]').select();
  },
  dettagli() { apri('dettagli'); },
  struttura() { apri('struttura'); },
  ripasso() { apri('ripasso'); sveglio(); },
  dup() { const o = structuredClone(obj()), id = newId(view); salva(view, { ...o, id, nome: o.nome + ' (copia)' }); cur[view] = id; nulla(); chiudi(); },
  del(b) {
    const o = obj(), u = VP.usoDi(resolve(D), o.id);
    if (u) return avvisa(u);
    if (!chiediConferma(b)) return;
    remove(view, o.id); cur[view] = null; nulla(); chiudi();
  },
  parte(b) { sezioni(l => { if (!l.length) l.push({ id: newId('sezione'), nome: 'Tema', parti: [] }); (b.dataset.i ? l[+b.dataset.i] : l.at(-1)).parti.push(newParte(b.dataset.tipo)); }); },
  parteVia(b) { sezioni(l => l[+b.dataset.i].parti.splice(+b.dataset.j, 1)); },
  sezNuova() { sezioni(l => l.push({ id: newId('sezione'), nome: 'Nuova sezione', parti: [] })); },
  sezVia(b) { sezioni(l => l.splice(+b.dataset.i, 1)); },
  sezSu(b) { const i = +b.dataset.i; sezioni(l => l.splice(i - 1, 0, ...l.splice(i, 1))); },
  sezGiu(b) { const i = +b.dataset.i; sezioni(l => l.splice(i + 1, 0, ...l.splice(i, 1))); },
  // passi e categorie
  newStep() { apri('passo', null); },
  editStep(b) { apri('passo', b.dataset.id); },
  ripristina() { remove('passi', dlg.id); chiudi(); },
  delStep(b) { const u = VP.usoDi(resolve(D), dlg.id); if (u) return avvisa(u); if (chiediConferma(b)) { remove('passi', dlg.id); chiudi(); } },
  video(b) { ui.video = ui.video === b.dataset.id ? null : b.dataset.id; render(); },
  catFiltro(b) { ui.cat = b.dataset.k; render(); },
  categorie() { apri('categorie'); },
  catVia(b) { if (resolve(D).passi.some(s => s.cat === b.dataset.id)) return; remove('categorie', b.dataset.id); if (ui.cat === b.dataset.id) ui.cat = ''; drawDlg(); },
};
const forms = {
  nuova(v) { const id = newId('sequenze'); salva('sequenze', { id, nome: v.nome, brano: { titolo: '', link: '', bpm: '' }, sezioni: [{ id: newId('sezione'), nome: 'Tema', parti: [newParte(v.tipo)] }] }); cur.sequenze = id; nulla(); chiudi(); },
  dettagli(v) { const o = obj(); salva(view, view === 'blocchi' ? { ...o, nome: v.nome } : { ...o, nome: v.nome, brano: { titolo: v.titolo, link: v.link, bpm: +v.bpm || '' } }); chiudi(); },
  passo(v) {
    if (v.video && !youtube(v.video)) return avvisa('Il link non è di un video YouTube.');
    let cat = v.cat;
    if (cat === '+') { if (!v.catNome) return avvisa('Scrivi il nome della nuova categoria.'); cat = nuovaCat(v.catNome); }
    salva('passi', { id: dlg.id || newId('passi'), nome: v.nome, cat, durata: +v.durata || '', da: v.da, a: v.a, desc: v.desc, ...(v.video && { video: v.video }) }); chiudi();
  },
  categoria(v) { nuovaCat(v.nome); drawDlg(); $('dlg').querySelector('[name=nome]').focus(); },
};
function nuovaCat(nome) {
  const c = resolve(D).categorie.find(x => x.nome.toLowerCase() === nome.toLowerCase());
  if (c) return c.id;
  const id = newId('categorie'); salva('categorie', { id, nome }); return id;
}

// ---------- Eventi ----------
document.addEventListener('click', e => {
  const b = e.target.closest('[data-do]');
  if (b && !b.disabled) return acts[b.dataset.do](b);
  if (e.target === $('dlg')) chiudi(); // tocco fuori dalla finestra
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const v = Object.fromEntries([...new FormData(e.target)].map(([k, x]) => [k, String(x).trim()]));
  if (!v.nome) return;
  forms[e.target.dataset.form](v);
});
$('main').addEventListener('input', e => { if (e.target.id === 'search') { ui.cerca = e.target.value; $('cards').innerHTML = VP.elenco(ctx()); } });
$('main').addEventListener('toggle', e => { if (e.target.id === 'recap') ui.recap = e.target.open; }, true);
document.addEventListener('change', e => {
  const el = e.target, val = el.value.trim();
  if (el.id === 'pick') { cur[view] = el.value; nulla(); render(); }
  if (el.id === 'catSel') { $('catNew').hidden = el.value !== '+'; if (el.value === '+') $('catNew').querySelector('input').focus(); }
  if (el.dataset.sez) change(s => { s.sezioni[+el.dataset.sez].nome = val; });
  if (el.dataset.cat) { const c = resolve(D).categorie.find(x => x.id === el.dataset.cat); if (val) salva('categorie', { ...c, nome: val }); else el.value = c.nome || DEFAULT_CATEGORIE[0].nome; }
});
const inTrascinamento = trascinabile($('main'), {
  trova(el, x, id) {
    const b = el.closest('.buco');
    if (b) return { fid: b.dataset.fid, t: +b.dataset.t, el: b, lato: 'dentro' };
    const p = el.closest('.pezzo');
    if (!p || p.dataset.id === id) return null;
    const it = ctx().L.items.find(i => i.id === p.dataset.id), r = p.getBoundingClientRect(), dopo = x > r.left + r.width / 2;
    return { fid: it.fr.id, t: it.t + (dopo ? it.durata : 0), el: p, lato: dopo ? 'dopo' : 'prima' };
  },
  mostra(d) {
    document.querySelectorAll('[data-lato]').forEach(e => delete e.dataset.lato);
    if (d) d.el.dataset.lato = d.lato;
  },
  fine(id, d) { change((s, db) => { T.trascina(db, s, id, d); nulla(); }); },
});
largo.addEventListener('change', render);
addEventListener('resize', misura);

// ---------- Google Drive ----------
const WHY = { popup_failed_to_open: 'Il browser ha bloccato la finestra di Google.', popup_closed: 'Accesso annullato.', access_denied: 'Accesso a Drive non concesso.', scope: 'Serve il permesso di salvare il file su Drive.', expired: 'Accesso a Google scaduto.', format: 'Il file su Drive non è leggibile: non lo sovrascrivo.', offline: 'Drive non è raggiungibile.' };
function fail(e) { console.error(e); note = WHY[e?.code] || 'Drive ha risposto con un errore.'; showStatus(); }
async function sync() {
  if (!connected()) return showStatus();
  if (busy) { again = true; return; }
  busy = true; note = ''; showStatus();
  try {
    const remote = await readRemote();
    // D può essere cambiato durante la lettura: si unisce sempre la versione attuale.
    const before = D;
    if (remote.doc) { copiaV1(remote.doc, 'drive'); D = merge(D, sanitize(remote.doc)); }
    const at = rev;
    if (!remote.doc || !same(D, remote.doc)) await writeRemote(remote.id, D);
    if (at === rev) pending = false;
    persist();
    if (!same(before, D) && !dlg && !inTrascinamento() && !document.activeElement?.matches('main input')) render();
  } catch (e) { fail(e); }
  busy = false; showStatus();
  if (again) { again = false; sync(); }
}
function showStatus() {
  const s = $('status'), b = $('driveBtn');
  b.hidden = !configured(); b.textContent = connected() ? 'Esci' : 'Collega Drive';
  s.textContent = !configured() ? 'Dati solo su questo dispositivo: manca il Client ID in js/config.js.' : note ? note + (pending ? ' Le modifiche restano su questo dispositivo. ' : ' ') : busy ? 'Sincronizzazione…' : connected() ? (pending ? 'Modifiche da salvare…' : 'Salvato su Google Drive') : remembered() ? 'Accedi a Google per aggiornare i dati' : 'Dati solo su questo dispositivo';
  if (note && configured() && !busy) { const r = document.createElement('button'); r.textContent = 'Riprova'; r.dataset.do = 'retry'; s.append(r); }
}

// ---------- Avvio ----------
const route = () => { const h = location.hash.slice(1); if (VISTE.includes(h)) view = h; };
addEventListener('hashchange', () => { route(); nulla(); render(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { sync(); sveglio(); } });
addEventListener('online', sync);
route(); persist(); render(); sync();
navigator.serviceWorker?.register('sw.js').catch(e => console.warn('Uso offline non disponibile', e));
