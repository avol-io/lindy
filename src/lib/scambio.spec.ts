import {
  baseIn,
  merge,
  resolve,
  same,
  sanitize,
  seed,
  type Doc,
  type Passo,
} from './model';
import { applica, confronta, esporta, necessari } from './scambio';

const passo = (id: string, altro: Partial<Passo> = {}): Passo => ({
  ...baseIn('it').passi[0],
  id,
  nome: id,
  upd: 1,
  ...altro,
});
const cambiate = (d: Doc, f: Doc) =>
  confronta(d, f, 'it').filter((v) => v.esito !== 'uguale');
const esiti = (d: Doc, f: Doc) =>
  cambiate(d, f).map((v) => [v.chiave, v.esito]);
/** Un amico con una categoria, un passo, un blocco e una sequenza suoi. */
function amico(): Doc {
  const d = seed();
  d.categorie.push({ id: 'C1', nome: 'Charleston', upd: 5 });
  d.passi.push(passo('P20', { cat: 'C1' }));
  d.blocchi.push({ id: 'B9', nome: 'B9', items: [{ ref: 'P20' }], upd: 5 });
  const s = structuredClone(d.sequenze[0]);
  s.sezioni[0].parti[0].frasi[0].items = [{ id: 'x', ref: 'B9', t: 0 }];
  d.sequenze.push({ ...s, id: 'S9', nome: 'S9', upd: 5 });
  return d;
}

it('ciò che si esporta, ricaricato, è tutto uguale', () => {
  const d = amico();
  d.passi.push(passo('P1', { durata: 10 }));
  d.tomb.X = 9;
  const f = esporta(d, 'it');
  expect(f.tomb).toEqual({});
  expect(f.passi).toHaveLength(baseIn('it').passi.length + 1);
  expect(same(f, sanitize(JSON.parse(JSON.stringify(f))))).toBe(true);
  expect(esiti(d, f)).toEqual([]);
});
it('i default non modificati sono uguali anche in un’altra lingua', () => {
  const d = seed('it');
  const f = { ...esporta(d, 'en'), blocchi: [], sequenze: [] };
  expect(esiti(d, f)).toEqual([]);
});
it('distingue nuovi e diversi, e la data non conta', () => {
  const d = seed();
  d.passi.push(passo('P30', { upd: 999 }));
  const f = seed();
  f.passi.push(passo('P30', { nome: 'altro' }), passo('P31'));
  expect(esiti(d, f)).toEqual([
    ['passi:P30', 'diverso'],
    ['passi:P31', 'nuovo'],
  ]);
});
it('vince il file, anche dopo l’unione con la vecchia copia di Drive', () => {
  const d = seed();
  d.passi.push(passo('P30', { upd: 5000 }));
  d.tomb.P31 = 6000;
  const f = seed();
  f.passi.push(passo('P30', { nome: 'dal file' }), passo('P31'));
  const m = merge(d, applica(d, cambiate(d, f), 100));
  expect(m.passi.map((p) => p.nome)).toEqual(['dal file', 'P31']);
});
it('ciò che non si sceglie resta com’era, e il file non elimina nulla', () => {
  const d = seed();
  d.passi.push(passo('P30'), passo('P31'));
  const f = seed();
  f.passi.push(passo('P30', { nome: 'a' }), passo('P31', { nome: 'b' }));
  f.tomb = { B1: 1e15 };
  const voci = cambiate(d, f).filter((v) => v.id === 'P31');
  const m = applica(d, voci, 100);
  expect(m.passi.map((p) => p.nome)).toEqual(['P30', 'b']);
  expect(m.blocchi).toEqual(d.blocchi);
  expect(m.tomb).toEqual({});
});
it('un default originale nel file toglie la modifica', () => {
  const d = seed();
  d.passi.push(passo('P1', { durata: 10 }));
  const f = esporta(seed(), 'it');
  const m = merge(d, applica(d, cambiate(d, f), 100));
  expect(m.passi).toEqual([]);
  expect(resolve(m).passi[0].durata).toBe(8);
});
it('una sequenza porta con sé ciò che le serve, se non c’è già', () => {
  const f = amico();
  const solo = (d: Doc) =>
    necessari(confronta(d, f, 'it'), (v) => v.id === 'S9');
  expect([...solo(seed())]).toEqual([
    ['blocchi:B9', 'S9'],
    ['passi:P20', 'B9'],
    ['categorie:C1', 'P20'],
  ]);
  const d = seed();
  d.passi.push(passo('P20', { nome: 'il mio' }));
  expect([...solo(d).keys()]).toEqual(['blocchi:B9']);
});
