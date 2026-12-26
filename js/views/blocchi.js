// Un blocco si modifica con lo stesso trenino delle sequenze, senza frasi.
import { esc, tempi, tasto } from '../util.js';
import { vagone, foglio, scegli } from './sequenza.js';

export function vistaBlocco(o, seq, c) {
  const { L, D } = c, usato = c.uso.length ? `Usato in: ${c.uso.map(esc).join(', ')}. Le modifiche valgono anche lì.` : 'Non ancora usato in una sequenza.';
  return `<div class="bar">${scegli(D.blocchi, o, 'Blocco')}${tasto('nuova', '+ Nuovo', '', 'main')}</div><p class="info">${tempi(L.fine)} · ${usato}</p>
  <div class="row">${tasto('dettagli', 'Dettagli', '', 'mini')}</div><div class="treno"><article class="vagone">${vagone(L.frasi[0], c)}</article></div>${foglio(seq, c)}`;
}
