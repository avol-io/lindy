// Trenino, foglio "Prossimo", intestazione e finestre della sequenza.
import { PARTI, frasiDi } from '../model.js';
import { punto, suggerimenti } from '../timeline.js';
import { esc, tempi, minuti, catNome, tinta, tasto, campo } from '../util.js';

const STATO = {
  completa: () => '✓ completa',
  vuota: f => `vuota, ${tempi(f.len)}`,
  aperta: f => `mancano ${f.liberi}`,
  buco: f => `buco: mancano ${f.liberi}`,
  troppo: f => `${tempi(f.troppo)} di troppo`,
};
export const statoFrase = f => STATO[f.stato](f) + (f.oltre && !f.troppo ? `, +${f.oltre} oltre` : '');

// Un vagone: la frase divisa in righe, ogni pezzo largo quanto i suoi tempi.
// I passi dentro un blocco, limitati al tratto [s, e) visibile in quella riga.
function dentro(db, i, s, e) {
  let t = i.start;
  return `<span class="dentro">${i.segs.map(g => {
    const a = t, b = t += g.dur;
    if (b <= s || a >= e) return '';
    const l = Math.max(a, s), r = Math.min(b, e);
    return `<span class="${tinta(db, g.s.cat)} ${g.st}" style="left:${(l - s) / (e - s) * 100}%;width:${(r - l) / (e - s) * 100}%"><span>${a < s ? '↳ ' : ''}${esc(g.s.nome)}</span><i>${g.st === 'bad' ? '⚠ ' : ''}${g.dur}${g.stima ? '?' : ''}</i></span>`;
  }).join('')}</span>`;
}
export function vagone(f, { db, L, ui, largo, dove, blocco }) {
  const riga = blocco ? (largo ? 32 : 16) : Math.min(f.len, largo ? 32 : 16);
  let righe = '';
  for (let r = 0; r < f.len; r += riga) {
    const a = f.abs + r, w = Math.min(riga, f.len - r), z = a + w;
    const box = (s, e) => `left:${(Math.max(s, a) - a) / w * 100}%;width:${(Math.min(e, z) - Math.max(s, a)) / w * 100}%`;
    const pezzi = f.items.filter(i => i.start < z && i.end > a);
    const doppia = pezzi.some((i, n) => pezzi.slice(0, n).some(p => p.end > Math.max(i.start, a)));
    let html = '';
    f.buchi.forEach(b => {
      const s = f.abs + b.t, e = s + b.len;
      if (s >= z || e <= a) return;
      const on = dove?.fid === f.id && dove.t === b.t;
      html += `<button type="button" class="buco ${b.mezzo ? 'mezzo' : ''} ${on ? 'qui' : ''}" style="${box(s, e)}" data-do="buco" data-fid="${esc(f.id)}" data-t="${b.t}" ${s < a ? 'tabindex="-1" aria-hidden="true"' : `aria-label="${b.mezzo ? 'Buco' : 'Spazio libero'} di ${tempi(b.len)}: scegli cosa mettere"`}>${s >= a ? `<span>${b.mezzo || on ? '+' : ''} ${b.len}</span>` : ''}</button>`;
    });
    let fineA = -1;
    pezzi.forEach(i => {
      const sotto = doppia && Math.max(i.start, a) < fineA;
      if (!sotto) fineA = i.end;
      const segue = i.start < a, cat = i.isBlock ? 'blocchi' : i.segs[0].s.cat;
      html += `<button type="button" class="pezzo ${i.isBlock ? 'blocco' : ''} ${tinta(db, cat)} ${i.id === ui.sel ? 'sel' : ''} ${i.conflitto ? 'conf' : ''} ${i.st} ${segue ? 'segue' : ''} ${i.end > z ? 'continua' : ''} ${sotto ? 'sotto' : ''}" style="${box(i.start, i.end)}" data-do="sel" data-id="${esc(i.id)}" ${segue ? 'tabindex="-1" aria-hidden="true"' : `aria-pressed="${i.id === ui.sel}" aria-label="${esc(i.name)}, ${tempi(i.durata)}${i.isBlock ? `: ${esc(i.segs.map(g => g.s.nome).join(', '))}` : ''}${i.st === 'bad' ? ', non si collega' : i.st === 'unk' ? ', da verificare' : ''}"`}><b>${segue ? '↳ ' : ''}${esc(i.name)}</b><small>${i.st === 'bad' ? '⚠ ' : ''}${i.durata}${i.stima ? '?' : ''}</small>${i.isBlock ? dentro(db, i, Math.max(i.start, a), Math.min(i.end, z)) : ''}</button>`;
    });
    const qui = dove?.fid === f.id && dove.t >= r && dove.t < r + w ? `<i class="cursore" style="left:${(dove.t - r) / w * 100}%"></i>` : '';
    righe += `<div class="riga ${doppia ? 'doppia' : ''}" style="width:${w / riga * 100}%;--n:${w / 8}">${html}${qui}</div>`;
  }
  return righe;
}

function treno(seq, c) {
  const { L } = c;
  return seq.sezioni.map((s, si) => `<section class="sezione"><h2>${esc(s.nome || 'Sezione')}</h2>${s.parti.map((parte, pi) => {
    const fr = L.frasi.filter(f => f.si === si && f.pi === pi), tot = fr.reduce((n, f) => n + f.len, 0), us = tot - fr.reduce((n, f) => n + f.liberi, 0);
    const stesse = seq.sezioni.flatMap(x => x.parti).filter(x => x.tipo !== 'frase'), n = stesse.indexOf(parte) + 1;
    return `<div class="parte"><div class="capo"><h3>${parte.tipo === 'frase' ? 'Frase sciolta' : `Chorus ${n} <span class="soft">${parte.tipo === 'aaba' ? 'AABA' : 'Blues'}</span>`}</h3><span class="conto">${us}/${tot}</span></div><div class="barra" aria-hidden="true"><i style="width:${us / tot * 100}%"></i></div>
    ${fr.map(f => `<article class="vagone s-${f.stato}" id="v-${esc(f.id)}"><div class="capo"><h4>${parte.tipo === 'frase' ? 'Frase' : `<span class="sigla">${f.sigla}</span> Frase ${f.fi + 1}`}</h4><span class="stato">${statoFrase(f)}</span>${f.buchi.some(b => b.mezzo) ? tasto('compatta', 'Compatta', `data-fid="${esc(f.id)}"`, 'mini') : ''}</div>${vagone(f, c)}</article>`).join('')}</div>`;
  }).join('') || '<p class="soft">Sezione vuota. Aggiungi un Chorus da Struttura.</p>'}</section>`).join('');
}

// Pannello del blocchetto toccato.
function scelto(it, c) {
  const id = `data-id="${esc(it.id)}"`, { L, blocco } = c;
  const primo = L.items[0] === it, ultimo = L.items.at(-1) === it;
  const giu = blocco ? ultimo : ultimo && it.end >= L.tot && it.fr.i === L.frasi.length - 1;
  const su = blocco ? primo : primo && it.start === 0;
  return `<div class="scelto"><div class="capo"><b>${esc(it.name)}</b>${tasto('chiudiSel', '×', 'aria-label="Chiudi"', 'icona')}</div>
  ${it.st !== 'ok' ? `<p class="avviso ${it.st}">${it.st === 'bad' ? 'Non si collega. ' : 'Da verificare. '}${esc(it.why)}</p>` : ''}
  ${it.isBlock ? `<p class="soft">${esc(it.segs.map(g => g.s.nome).join(' + ')) || 'Blocco vuoto'}</p>` : ''}
  <div class="azioni">${tasto('togli', 'Togli', id, 'warn')}${tasto('sposta', '←', `${id} data-dir="-1" aria-label="Sposta indietro" ${su ? 'disabled' : ''}`, 'icona')}${tasto('sposta', '→', `${id} data-dir="1" aria-label="Sposta avanti" ${giu ? 'disabled' : ''}`, 'icona')}
  ${it.isBlock ? tasto('separa', 'Separa', id) : `<span class="durata" role="group" aria-label="Durata solo qui">${tasto('dur', '−', `${id} data-d="-1" aria-label="Un tempo in meno" ${it.durata <= 1 ? 'disabled' : ''}`, 'icona')}<b>${it.durata}${it.stima ? '?' : ''}</b>${tasto('dur', '+', `${id} data-d="1" aria-label="Un tempo in più" ${it.durata >= 64 ? 'disabled' : ''}`, 'icona')}</span>${it.dur ? tasto('dur', 'Durata normale', `${id} data-d="0"`) : ''}`}</div></div>`;
}

// Foglio fisso in basso.
export function foglio(seq, c) {
  const { db, L, ui, dove, blocco } = c;
  const it = ui.sel && L.items.find(i => i.id === ui.sel);
  const undo = tasto('undo', '↶', `aria-label="Annulla ultima modifica" ${c.undo ? '' : 'disabled'}`, 'icona');
  const apri = tasto('foglio', ui.chiuso ? '▴' : '▾', `aria-label="${ui.chiuso ? 'Mostra' : 'Nascondi'} i suggerimenti" aria-expanded="${!ui.chiuso}"`, 'icona');
  let testa, corpo;
  if (!dove) {
    testa = '<b>Tutto pieno</b> <span class="soft">allunga la sequenza</span>';
    corpo = `<div class="chips">${['aaba', 'blues', 'frase'].map(t => tasto('parte', `+ ${PARTI[t].nome}`, `data-tipo="${t}"`, 'chip')).join('')}</div>`;
  } else {
    const g = suggerimenti(db, seq, dove, L);
    const lista = g.lista.filter(x => !(blocco && x.isBlock)), cats = [...db.categorie.map(k => k.id), ...new Set(lista.map(x => x.cat).filter(k => !db.categorie.some(d => d.id === k)))].filter(k => lista.some(x => x.cat === k));
    const filtro = !it && cats.includes(ui.filtro) ? ui.filtro : '';
    const vis = lista.filter(x => !filtro || x.cat === filtro), si = vis.filter(x => x.st !== 'bad'), no = vis.filter(x => x.st === 'bad');
    const chip = x => tasto('add', `<b>${esc(x.nome)}</b><span>${x.dur}${x.stima ? '?' : ''} · ${blocco ? `totale ${L.fine + x.dur}` : x.testo}</span>${x.st !== 'ok' ? `<em>${x.st === 'unk' ? 'Da verificare: ' : ''}${esc(x.why)}</em>` : ''}`, `data-id="${esc(x.id)}"`, `chip ${tinta(db, x.cat)} ${blocco ? '' : 'f-' + x.tipo} ${x.st}`);
    const pos = g.pos === 'libera' ? 'inizio libero' : g.pos || 'posizione da precisare';
    testa = `<b>${ui.sel ? (ui.prima ? 'Inserisci prima' : 'Inserisci dopo') : 'Prossimo'}</b> <span class="soft">${pos}${blocco ? '' : g.nelBuco ? ` · buco da ${g.spazio}` : g.spazio ? ` · mancano ${g.spazio}` : ' · frase piena'}</span>`;
    const riga = [['', 'Tutti'], ...cats.map(k => [k, catNome(db, k)])];
    corpo = `${it ? '' : `<div class="filtri" role="group" aria-label="Filtra per categoria">${riga.map(([k, n]) => tasto('filtro', esc(n), `data-k="${esc(k)}" aria-pressed="${filtro === k}"`)).join('')}</div>`}
    <div class="chips">${si.map(chip).join('') || '<p class="soft">Nessun passo si collega qui.</p>'}${no.length ? tasto('altri', ui.altri ? 'Nascondi altri' : `Mostra altri (${no.length})`, `aria-expanded="${!!ui.altri}"`, 'chip altri') : ''}${ui.altri ? no.map(chip).join('') : ''}</div>`;
  }
  const fondo = it ? tasto('prima', ui.prima ? 'Metti dopo' : 'Metti prima', '', 'mini') : !blocco && dove && ui.punto ? tasto('fondo', 'Vai in fondo', '', 'mini') : '';
  return `<aside class="foglio" aria-label="Prossimo passo">${it ? scelto(it, c) : ''}<div class="capo testa"><p>${testa}</p>${fondo}${undo}${apri}</div>${ui.chiuso ? '' : corpo}</aside>`;
}

export const scegli = (list, o, testo) => `<label class="scegli"><span class="sr">${testo}</span><select id="pick">${list.map(x => `<option value="${esc(x.id)}" ${x === o ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></label>`;

export function vistaSequenza(o, c, recap) {
  const { L } = c, { titolo, link, bpm } = o.brano, sicuro = /^https?:\/\//i.test(link);
  const brano = titolo || (sicuro ? 'Apri il brano' : '');
  const info = [brano && (sicuro ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer">♪ ${esc(brano)}</a>` : `♪ ${esc(brano)}`), bpm && `${bpm} BPM`, bpm && `circa ${minuti(L.tot, bpm)} min`, `${L.usati}/${tempi(L.tot)}`].filter(Boolean);
  return `<div class="bar">${scegli(c.D.sequenze, o, 'Sequenza')}${tasto('nuova', '+ Nuova', '', 'main')}</div>
  <p class="info">${info.join(' · ')}</p>
  <div class="row">${tasto('dettagli', 'Dettagli', '', 'mini')}${tasto('struttura', 'Struttura', '', 'mini')}${tasto('ripasso', '▶ Ripasso', '', 'mini')}</div>
  <div class="treno">${treno(o, c) || '<p class="empty">Nessuna sezione. Aggiungine una da Struttura.</p>'}</div>${recap}${foglio(o, c)}`;
}

// ---------- Finestre ----------
const chiudi = tasto('close', '×', 'aria-label="Chiudi"', 'icona');
export const titoloDlg = t => `<div class="capo"><h2 id="dlgT">${t}</h2>${chiudi}</div>`;
export const nuovaSequenza = nome => `<form data-form="nuova">${titoloDlg('Nuova sequenza')}${campo('nome', 'Nome', nome, 'required maxlength="80"')}
 <fieldset><legend>Struttura iniziale</legend>${['aaba', 'blues'].map((t, i) => `<label class="radio"><input type="radio" name="tipo" value="${t}" ${i ? '' : 'checked'}><span><b>${PARTI[t].nome}</b><br><small>${PARTI[t].frasi.length} frasi da ${PARTI[t].len} tempi</small></span></label>`).join('')}</fieldset>
 <button class="main">Crea sequenza</button></form>`;
export const dettagli = (o, blocco, conferma, msg) => `<form data-form="dettagli">${titoloDlg(blocco ? 'Dettagli del blocco' : 'Dettagli della sequenza')}${campo('nome', 'Nome', o.nome, 'required maxlength="80"')}
 ${blocco ? '' : campo('titolo', 'Brano', o.brano.titolo, 'maxlength="120"') + campo('link', 'Link al brano', o.brano.link, 'type="url" placeholder="https://"') + campo('bpm', 'Velocità (BPM)', o.brano.bpm, 'type="number" inputmode="numeric" min="1" max="400"')}
 <button class="main">Salva</button><div class="row">${tasto('dup', 'Duplica')}${tasto('del', conferma ? 'Conferma: elimina' : 'Elimina', '', 'warn')}</div><p class="bad" role="alert">${esc(msg)}</p></form>`;
export function struttura(o) {
  const n = o.sezioni.length;
  return `<div>${titoloDlg('Struttura')}<p class="soft">Una sezione è una parte del brano: Intro, Tema, Assolo, Finale.</p>
  ${o.sezioni.map((s, i) => `<fieldset class="sez"><div class="capo"><input data-sez="${i}" value="${esc(s.nome)}" aria-label="Nome della sezione ${i + 1}" maxlength="40">${tasto('sezSu', '↑', `data-i="${i}" aria-label="Sposta su" ${i ? '' : 'disabled'}`, 'icona')}${tasto('sezGiu', '↓', `data-i="${i}" aria-label="Sposta giù" ${i < n - 1 ? '' : 'disabled'}`, 'icona')}${tasto('sezVia', '×', `data-i="${i}" aria-label="Elimina la sezione"`, 'icona warn')}</div>
  ${s.parti.map((x, j) => { const k = x.frasi.reduce((t, f) => t + f.items.length, 0); return `<div class="capo voce"><span>${PARTI[x.tipo].nome} <small class="soft">${k ? `${k} ${k === 1 ? 'elemento' : 'elementi'}` : 'vuoto'}</small></span>${tasto('parteVia', '×', `data-i="${i}" data-j="${j}" aria-label="Elimina ${PARTI[x.tipo].nome}"`, 'icona warn')}</div>`; }).join('')}
  <div class="row">${['aaba', 'blues', 'frase'].map(t => tasto('parte', `+ ${{ aaba: 'AABA', blues: 'Blues', frase: 'Frase' }[t]}`, `data-tipo="${t}" data-i="${i}"`, 'mini')).join('')}</div></fieldset>`).join('')}
  <div class="row">${tasto('sezNuova', '+ Sezione')}${tasto('undo', 'Annulla ultima modifica')}${tasto('close', 'Fatto', '', 'main')}</div></div>`;
}
export const conta = seq => frasiDi(seq).reduce((n, f) => n + f.items.length, 0);
export { punto };
