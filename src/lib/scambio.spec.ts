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
import {
  applica as applicaVoci,
  confronta,
  esporta,
  leggiFile,
  necessari,
  proposta,
  type Scelta,
  type Voce,
} from './scambio';

const passo = (id: string, altro: Partial<Passo> = {}): Passo => ({
  ...baseIn('it').passi[0],
  id,
  nome: id,
  upd: 1,
  ...altro,
});
const cambiate = (d: Doc, f: Doc) =>
  confronta(d, f, 'it').filter((v) => v.esito !== 'uguale');
const applica = (d: Doc, voci: Voce[], adesso: number, s?: Scelta) =>
  applicaVoci(
    d,
    voci.map((v) => ({ ...v, scelta: s ?? 'file' })),
    adesso,
    'it',
  ).doc;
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

describe('esportare a scelta', () => {
  const io = { cod: 'me', nick: 'Anna', upd: 1, altri: ['vecchio'] };
  it('una sequenza porta blocchi, passi e categorie, e nient’altro', () => {
    const f = esporta(amico(), 'it', new Set(['sequenze:S9']));
    expect(f.sequenze.map((x) => x.id)).toEqual(['S9']);
    expect(f.blocchi.map((x) => x.id)).toEqual(['B9']);
    expect(f.passi.map((x) => x.id)).toEqual(['P20']);
    expect(f.categorie.map((x) => x.id)).toEqual(['C1']);
    const p = esporta(amico(), 'it', new Set(['passi:P1']));
    expect([p.passi.length, p.categorie.length, p.blocchi.length]).toEqual([
      1, 1, 0,
    ]);
  });
  it('firma con il nick, senza i dati dell’utente', () => {
    const d = { ...amico(), io };
    d.passi[0].autori = [
      { cod: 'vecchio', quando: 1 },
      { cod: 'altro', nick: 'Marco', quando: 2 },
    ];
    const f = esporta(d, 'it', new Set(['blocchi:B9']));
    expect(f.io).toBeUndefined();
    expect(f.blocchi[0].autori).toEqual([
      { cod: 'me', nick: 'Anna', quando: 5 },
    ]);
    expect(f.passi[0].autori!.map((a) => [a.cod, a.nick])).toEqual([
      ['me', 'Anna'],
      ['altro', 'Marco'],
    ]);
  });
  it('in un file di prima gli autori non sono l’utente', () => {
    const f = leggiFile(JSON.stringify({ ...amico(), v: 4 }));
    expect(f.passi[0].autori).toEqual([]);
    expect(f.sequenze[0].autori![0].cod).toBe('lindy');
  });
});

describe('stesso nome, id diverso', () => {
  /** L'utente ha P30 "Swing", usato in B30; il file ha P40 "swing" in B40. */
  function due(): [Doc, Doc] {
    const d = seed();
    d.passi.push(passo('P30', { nome: 'Swing' }));
    d.blocchi.push({ id: 'B30', nome: 'mio', items: [{ ref: 'P30' }], upd: 1 });
    const f = { ...seed(), blocchi: [], sequenze: [] } as Doc;
    f.passi.push(
      passo('P40', {
        nome: ' swing',
        durata: 12,
        autori: [{ cod: 'm', nick: 'Marco', quando: 1 }],
      }),
    );
    f.blocchi.push({ id: 'B40', nome: 'suo', items: [{ ref: 'P40' }], upd: 1 });
    return [d, f];
  }
  const ref = (d: Doc, id: string) =>
    d.blocchi.find((b) => b.id === id)!.items[0].ref;
  const unisci = (d: Doc, f: Doc, s: Scelta) =>
    applicaVoci(
      d,
      confronta(d, f, 'it').map((v) => ({
        ...v,
        scelta: v.esito === 'diverso' ? s : ('file' as const),
      })),
      100,
      'it',
    );

  it('si riconosce e propone di duplicare', () => {
    const [d, f] = due();
    const v = cambiate(d, f).find((x) => x.id === 'P40')!;
    expect([v.per, v.mio!.id, proposta(v)]).toEqual(['nome', 'P30', 'duplica']);
    const g = seed();
    g.passi.push(passo('P30', { nome: 'Altro' }));
    const w = cambiate(d, g)[0];
    expect([w.per, proposta(w)]).toEqual(['id', 'file']);
  });
  it('Sostituisci prende l’id del file e aggiorna i riferimenti', () => {
    const [d, f] = due();
    const { doc, sostituiti } = unisci(d, f, 'file');
    expect(doc.passi.map((p) => [p.id, p.durata])).toEqual([['P40', 12]]);
    expect([ref(doc, 'B30'), ref(doc, 'B40')]).toEqual(['P40', 'P40']);
    expect([...sostituiti]).toEqual([['passi:P30', 'P40']]);
    // Anche dopo l'unione con la vecchia copia su Drive.
    const m = merge(d, doc);
    expect(m.passi.map((p) => p.id)).toEqual(['P40']);
    expect(ref(m, 'B30')).toBe('P40');
  });
  it('Tieni il mio: il file usa il passo dell’utente', () => {
    const [d, f] = due();
    const { doc } = unisci(d, f, 'mio');
    expect(doc.passi).toEqual(d.passi);
    expect([ref(doc, 'B30'), ref(doc, 'B40')]).toEqual(['P30', 'P30']);
    // Ricaricandolo non resta nulla da decidere, se non il passo.
    expect(esiti(doc, f)).toEqual([
      ['passi:P40', 'diverso'],
      ['blocchi:B40', 'diverso'],
    ]);
  });
  it('Duplica: id nuovo, nome con l’autore, e ognuno usa il suo', () => {
    const [d, f] = due();
    const { doc } = unisci(d, f, 'duplica');
    const copia = doc.passi[1];
    expect(doc.passi[0]).toEqual(d.passi[0]);
    expect(copia.nome.trim()).toBe('swing (Marco)');
    expect(['P30', 'P40']).not.toContain(copia.id);
    expect([ref(doc, 'B30'), ref(doc, 'B40')]).toEqual(['P30', copia.id]);
    delete f.passi.at(-1)!.autori;
    d.passi.push(passo('P31', { nome: 'Swing (2)' }));
    expect(unisci(d, f, 'duplica').doc.passi.at(-1)!.nome.trim()).toBe(
      'swing (3)',
    );
  });
  it('un default sostituito per nome tiene il suo id', () => {
    const d = seed();
    const f = { ...seed(), blocchi: [], sequenze: [] } as Doc;
    f.passi.push(
      passo('P40', { nome: baseIn('it').passi[0].nome, durata: 12 }),
    );
    const { doc, sostituiti } = unisci(d, f, 'file');
    expect(doc.passi.map((p) => [p.id, p.durata])).toEqual([['P1', 12]]);
    expect(sostituiti.size).toBe(0);
  });
  it('se è identico è già uguale, anche per chi lo usa', () => {
    const d = amico();
    const f = JSON.parse(
      JSON.stringify(amico()).replaceAll('P20', 'P77').replaceAll('C1', 'C7'),
    ) as Doc;
    f.passi[0].nome = 'P20';
    expect(esiti(d, f)).toEqual([]);
  });
});
