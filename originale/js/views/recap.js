// Recap grafico: curva aperta/chiusa sull'intera struttura musicale.
import { esc } from '../util.js';
const Y = { aperta: 74, chiusa: 138 }, y = q => Y[q] ?? 106, PX = 12, X0 = 14;

export function recap(L, aperto) {
  const x = b => X0 + b * PX, W = x(Math.max(L.tot, L.fine)) + 20;
  let g = '';
  const fascia = (a, b, top, cls, t) => `<rect class="${cls}" x="${x(a)}" y="${top}" width="${(b - a) * PX - 2}" height="18" rx="5"/><text class="su" x="${x(a) + 7}" y="${top + 13}">${esc(t)}</text>`;
  const gruppi = k => { const m = new Map(); for (const f of L.frasi) { const o = m.get(k(f)) || { a: f.abs, f }; o.b = f.abs + f.len; m.set(k(f), o); } return [...m.values()]; };
  gruppi(f => f.sez).forEach(o => { g += fascia(o.a, o.b, 4, 'f-sez', o.f.sez.nome || 'Sezione'); });
  let n = 0;
  gruppi(f => f.parte).forEach(o => { g += fascia(o.a, o.b, 25, 'f-cho', o.f.parte.tipo === 'frase' ? 'Frase sciolta' : `Chorus ${++n}`); });
  for (const f of L.frasi) {
    g += `<path class="conf-f" d="M${x(f.abs)} 48V196"/><text class="fr" x="${x(f.abs) + 5}" y="58">${f.sigla ? f.sigla + ' · ' : ''}frase ${f.fi + 1}</text>`;
    for (const b of f.buchi) if (b.mezzo || f.stato !== 'vuota') g += `<rect class="vuoto" x="${x(f.abs + b.t)}" y="64" width="${b.len * PX}" height="84"/><text class="n" x="${x(f.abs + b.t) + 4}" y="110">${b.mezzo ? 'buco ' : ''}${b.len}</text>`;
  }
  L.items.forEach((it, i) => {
    let t = it.start;
    const prev = L.items[i - 1];
    if (it.st === 'bad' && prev) g += `<path class="salto" d="M${x(it.start)} ${y(prev.to)}V${y(it.segs[0]?.from)}"/>`;
    if (it.conflitto) g += `<rect class="troppo" x="${x(it.start)}" y="64" width="${it.durata * PX}" height="84"/>`;
    for (const s of it.segs) {
      const a = x(t), b = x(t + s.dur), m = (a + b) / 2, ya = y(s.from), yb = y(s.to), max = Math.max(2, Math.floor(s.dur * PX / 6.2));
      if (s.s.cat === 'break') g += `<rect class="brk" x="${a}" y="64" width="${b - a}" height="84"/>`;
      g += `<path class="curva ${s.s.cat === 'break' ? 'c-brk' : ''} ${Y[s.from] && Y[s.to] ? '' : 'ignota'}" d="M${a} ${ya}C${m} ${ya} ${m} ${yb} ${b} ${yb}"/><circle class="${s.st}" cx="${a}" cy="${ya}" r="4.5"/>`;
      const righe = [''];
      for (const w of s.s.nome.split(' ')) { const l = righe.length - 1; if (righe[l] && (righe[l] + ' ' + w).length > max) righe.push(w); else righe[l] = (righe[l] + ' ' + w).trim(); }
      righe.slice(0, 2).forEach((l, j) => { g += `<text class="nome" x="${a}" y="${166 + j * 12}">${esc(l.length > max ? l.slice(0, max - 1) + '…' : l)}</text>`; });
      t += s.dur;
    }
  });
  for (const f of L.frasi) {
    if (f.oltre) g += `<text class="extra" x="${x(f.abs + f.len) + 3}" y="196">+${f.oltre} oltre</text>`;
    g += `<rect class="tocco" x="${x(f.abs)}" y="44" width="${f.len * PX}" height="156" data-do="vai" data-fid="${esc(f.id)}"/>`;
  }
  return `<details class="recap" id="recap" ${aperto ? 'open' : ''}><summary>Recap aperta / chiusa</summary><div class="lanes"><span style="top:74px">Aperta</span><span style="top:138px">Chiusa</span><div class="scroll" tabindex="0" role="img" aria-label="Andamento tra posizione aperta e chiusa lungo frasi, Chorus e sezioni"><svg width="${W}" height="204">
  <path class="binari" d="M0 74H${W}M0 138H${W}"/>${g}</svg></div></div><p class="legenda"><span class="l-brk">break</span><span class="l-vuoto">spazio libero</span><span class="l-troppo">sovrapposizione</span></p></details>`;
}
