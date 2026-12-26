// Elenco dei passi per categoria, scheda del passo, gestione categorie.
import { stepLine, isDefault, usedIn } from '../model.js';
import { esc, tinta, tasto, campo, catNome, youtube } from '../util.js';
import { titoloDlg } from './sequenza.js';

export function elenco({ db, D, ui }) {
  const q = ui.cerca.trim().toLowerCase();
  const l = db.passi.filter(s => (s.nome + ' ' + s.desc).toLowerCase().includes(q)).sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
  const ids = [...db.categorie.map(c => c.id), ...new Set(l.map(s => s.cat).filter(k => !db.categorie.some(c => c.id === k)))];
  const f = ids.includes(ui.cat) ? ui.cat : '';
  return ids.filter(k => !f || k === f).map(k => {
    const x = l.filter(s => s.cat === k);
    if (!x.length) return '';
    return `<section class="gruppo"><h2>${esc(catNome(db, k))} <span class="soft">${x.length}</span></h2><div class="cards">${x.map(s => {
      const miss = [!s.durata && 'durata', !s.da && 'partenza', !s.a && 'arrivo'].filter(Boolean);
      const mod = isDefault(s.id) && D.passi.some(z => z.id === s.id);
      const v = youtube(s.video || ''), on = v && ui.video === s.id;
      return `<article class="card ${tinta(db, k)}"><button type="button" class="apri" data-do="editStep" data-id="${esc(s.id)}" aria-label="Modifica ${esc(s.nome)}"><b>${esc(s.nome)}</b>${mod ? '<span class="tag">modificato</span>' : ''}<span>${esc(stepLine(s))}</span>${s.desc ? `<span class="soft">${esc(s.desc)}</span>` : ''}${miss.length ? `<span class="bad">Da completare: ${miss.join(', ')}</span>` : ''}</button>${on ? `<iframe class="video" src="https://www.youtube-nocookie.com/embed/${v.id}?rel=0&amp;playsinline=1${v.inizio ? `&amp;start=${v.inizio}` : ''}" title="Video: ${esc(s.nome)}" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>` : ''}${v ? tasto('video', on ? 'Chiudi video' : '▶ Guarda il video', `data-id="${esc(s.id)}" aria-expanded="${!!on}"`, 'mini') : ''}</article>`;
    }).join('')}</div></section>`;
  }).join('') || `<p class="empty">${q ? 'Nessun passo trovato.' : 'Nessun passo in questa categoria.'}</p>`;
}
export function vistaPassi(c) {
  const { db, ui } = c;
  return `<div class="bar"><label><span class="sr">Cerca un passo</span><input id="search" type="search" placeholder="Cerca un passo" value="${esc(ui.cerca)}"></label>${tasto('newStep', '+ Nuovo', '', 'main')}</div>
  <div class="filtri" role="group" aria-label="Filtra per categoria">${[{ id: '', nome: 'Tutti' }, ...db.categorie].map(k => tasto('catFiltro', esc(k.nome), `data-k="${esc(k.id)}" aria-pressed="${ui.cat === k.id}"`)).join('')}${tasto('categorie', 'Gestisci…')}</div><div id="cards">${elenco(c)}</div>`;
}
const opz = (l, v) => l.map(([k, t]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(t)}</option>`).join('');
export function schedaPasso({ db, D }, s, conferma, msg = '') {
  const def = isDefault(s.id), mod = def && D.passi.some(x => x.id === s.id);
  return `<form data-form="passo">${titoloDlg(s.id ? 'Modifica passo' : 'Nuovo passo')}${campo('nome', 'Nome', s.nome, 'required maxlength="80"')}
  <div class="two"><label>Categoria<select name="cat" id="catSel">${opz([...db.categorie.map(c => [c.id, c.nome]), ...(db.categorie.some(c => c.id === s.cat) ? [] : [[s.cat, 'Senza categoria']]), ['+', 'Nuova categoria…']], s.cat)}</select></label>
  ${campo('durata', 'Durata in tempi', s.durata, 'type="number" inputmode="numeric" min="1" max="64" placeholder="Da precisare"')}</div>
  <label id="catNew" hidden>Nome della nuova categoria<input name="catNome" maxlength="40"></label>
  <div class="two"><label>Parte da<select name="da">${opz([['', 'Da precisare'], ['aperta', 'Aperta'], ['chiusa', 'Chiusa'], ['ovunque', 'Ovunque']], s.da)}</select></label>
  <label>Arriva a<select name="a">${opz([['', 'Da precisare'], ['aperta', 'Aperta'], ['chiusa', 'Chiusa'], ['come partenza', 'Come alla partenza']], s.a)}</select></label></div>
  <label>Descrizione<textarea name="desc" rows="3">${esc(s.desc)}</textarea></label>
  ${campo('video', 'Video YouTube (facoltativo)', s.video, 'inputmode="url" maxlength="300" placeholder="https://youtu.be/…"')}
  <button class="main">Salva passo</button><div class="row">${mod ? tasto('ripristina', 'Ripristina originale') : ''}${s.id && !def ? tasto('delStep', conferma ? 'Conferma: elimina' : 'Elimina', '', 'warn') : ''}</div><p class="bad" role="alert">${esc(msg)}</p></form>`;
}
export function categorie({ db }) {
  return `<form data-form="categoria">${titoloDlg('Categorie')}${db.categorie.map(c => {
    const n = db.passi.filter(s => s.cat === c.id).length;
    return `<div class="capo voce"><input data-cat="${esc(c.id)}" value="${esc(c.nome)}" aria-label="Nome della categoria" maxlength="40"><small class="soft">${n} ${n === 1 ? 'passo' : 'passi'}</small>${isDefault(c.id) ? '' : tasto('catVia', '×', `data-id="${esc(c.id)}" aria-label="Elimina ${esc(c.nome)}" ${n ? 'disabled title="Prima sposta i suoi passi"' : ''}`, 'icona warn')}</div>`;
  }).join('')}<p class="soft">Si elimina solo una categoria senza passi.</p><div class="bar">${campo('nome', 'Nuova categoria', '', 'required maxlength="40" placeholder="Es. Charleston"')}<button class="main">Aggiungi</button></div></form>`;
}
export const usoDi = (db, id) => { const u = usedIn(db, id); return u.length ? `È usato in: ${u.join(', ')}. Toglilo da lì prima di eliminarlo.` : ''; };
