// Ripasso: sola lettura, caratteri grandi.
import { esc, minuti, tempi } from '../util.js';
import { titoloDlg } from './sequenza.js';

export function ripasso(o, L) {
  let sez, parte, n = 0, html = '';
  for (const f of L.frasi) {
    if (f.sez !== sez) { sez = f.sez; html += `<h3 class="r-sez">${esc(sez.nome || 'Sezione')}</h3>`; }
    if (f.parte !== parte) { parte = f.parte; if (parte.tipo !== 'frase') html += `<h4 class="r-cho">Chorus ${++n}</h4>`; }
    const righe = [
      ...L.items.filter(i => i.fr === f).map(i => ({ t: i.t, h: i.segs.map((s, k) => `<li class="${s.s.cat === 'break' ? 'brk' : ''}"><b>${esc(s.s.nome)}</b>${i.isBlock && !k ? `<small>${esc(i.name)}</small>` : ''}<span>${s.dur}</span></li>`).join('') })),
      ...f.buchi.map(b => ({ t: b.t, h: `<li class="libero">${b.mezzo ? 'Buco' : 'Libero'}<span>${b.len}</span></li>` })),
    ].sort((a, b) => a.t - b.t);
    html += `<section class="r-frase"><h5>${f.sigla ? `<span class="sigla">${f.sigla}</span> ` : ''}Frase ${f.fi + 1}</h5><ol>${righe.map(r => r.h).join('')}</ol></section>`;
  }
  const { titolo, bpm } = o.brano;
  return `<div class="ripasso">${titoloDlg(esc(o.nome))}<p class="soft">${[esc(titolo), bpm && `${bpm} BPM, circa ${minuti(L.tot, bpm)} min`, tempi(L.tot)].filter(Boolean).join(' · ')}</p>${html}</div>`;
}
