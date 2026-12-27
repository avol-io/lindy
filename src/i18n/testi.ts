// Frasi composte che servono in più punti.
import {
  PARTI,
  type Avviso,
  type Db,
  type Parte,
  type Passo,
  type Posizione,
  type TipoParte,
} from '../lib/model';
import type { Vagone } from '../lib/timeline';
import type { T } from './index';

export const tempi = (t: T, n: number) => t('comuni.tempi', { count: n });

export const catNome = (t: T, db: Db, id: string) =>
  id === 'blocchi'
    ? t('comuni.blocchi')
    : db.categorie.find((c) => c.id === id)?.nome || t('comuni.senzaCategoria');

/** Posizione in mezzo a una frase. */
const pos = (t: T, p: Posizione | Passo['da']) =>
  t(`posizioni.in.${p === 'aperta' || p === 'chiusa' ? p : 'ignota'}`);

export function avviso(t: T, a: Avviso | null): string {
  switch (a?.k) {
    case undefined:
      return '';
    case 'mancante':
      return t('avvisi.mancante');
    case 'arrivoIgnoto':
      return t('avvisi.arrivoIgnoto');
    case 'partenzaIgnota':
      return t('avvisi.partenzaIgnota', { nome: a.nome });
    case 'dopo':
      return t('avvisi.dopo', { nome: a.nome, pos: pos(t, a.pos) });
    case 'posizione':
      return t('avvisi.posizione', {
        nome: a.nome,
        pos: pos(t, a.pos),
        da: pos(t, a.da),
      });
  }
}

/** Titolo di una posizione, come nelle scelte del passo. */
export const posizione = (t: T, p: Passo['da'] | Passo['a']) =>
  t(
    `posizioni.${p === 'come partenza' ? 'comePartenza' : p === '' ? 'ignota' : p}`,
  );
export const rigaPasso = (t: T, s: Passo) =>
  `${posizione(t, s.da)} → ${posizione(t, s.a)}, ${s.durata ? tempi(t, s.durata) : t('passi.durataIgnota')}`;

/** Il nome scelto, o la posizione nel Chorus. */
export const nomeFrase = (t: T, f: Vagone) =>
  f.nome ||
  (f.parte.tipo === 'frase'
    ? t('sequenze.frase')
    : t('sequenze.fraseN', { n: f.fi + 1 }));

/** "AABA" o "Blues"; le sole lettere rimaste se una frase è stata eliminata. */
export function formaParte(t: T, p: Parte): string {
  const tipo = p.tipo as TipoParte;
  const { frasi } = PARTI[tipo];
  return tipo === 'aaba' && p.frasi.length < frasi.length
    ? frasi.slice(0, p.frasi.length).join('')
    : t(`parti.breve.${tipo}`);
}

export function statoFrase(t: T, f: Vagone): string {
  const testo = {
    completa: () => t('frase.completa'),
    vuota: () => t('frase.vuota', { tempi: tempi(t, f.len) }),
    aperta: () => t('frase.mancano', { n: f.liberi }),
    buco: () => t('frase.buco', { n: f.liberi }),
    troppo: () => t('frase.troppo', { tempi: tempi(t, f.troppo) }),
  }[f.stato]();
  return testo + (f.oltre && !f.troppo ? t('frase.oltre', { n: f.oltre }) : '');
}
