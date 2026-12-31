import assert from 'node:assert/strict';
import {
  autoriDi,
  conMe,
  seed,
  merge,
  same,
  sanitize,
  resolve,
  run,
  usedIn,
  baseIn,
  durOf,
  NOTA,
  type Db,
  type Posizione,
} from './model';
import { esporta } from './scambio';

const chain = (db: Db, refs: string[]) => {
  let pos: Posizione = 'libera';
  return refs.map((ref) => {
    const r = run(db, { ref }, pos);
    pos = r.to;
    return r.st;
  });
};
const v1 = () => ({
  v: 1,
  tomb: { X: 3 },
  passi: [
    {
      id: 'P1',
      nome: 'Send Out',
      durata: '',
      da: 'chiusa',
      a: 'aperta',
      desc: '',
      upd: 0,
    },
    {
      id: 'P2',
      nome: 'Mio cambio',
      durata: 10,
      da: 'aperta',
      a: '',
      desc: '',
      upd: 5,
    },
    { id: 'P9', nome: 'Extra', durata: '', da: '', a: '', desc: '', upd: 4 },
  ],
  blocchi: [{ id: 'B1', nome: 'B', items: ['P1', 'P2'], upd: 2 }],
  sequenze: [{ id: 'S1', nome: 'S', items: ['B1', 'P2', 'P1', 'P9'], upd: 3 }],
});

it('i dati mancanti danno "da verificare", mai "si collega"', () => {
  const d = seed();
  d.passi.push({
    id: 'N',
    nome: 'N',
    cat: 'base',
    durata: '',
    da: '',
    a: '',
    desc: '',
    upd: 1,
  });
  assert.deepEqual(chain(resolve(d), ['P1', 'N', 'P2']), ['ok', 'unk', 'unk']);
});
it('posizioni diverse interrompono la sequenza', () => {
  const db = resolve(seed());
  assert.deepEqual(chain(db, ['P1', 'P1']), ['ok', 'bad']);
  assert.deepEqual(chain(db, ['P1', 'P2', 'P4', 'P1']), [
    'ok',
    'ok',
    'ok',
    'ok',
  ]);
});
it('"ovunque" mantiene la posizione, anche a inizio sequenza', () => {
  const db = resolve(seed());
  assert.deepEqual(chain(db, ['P5', 'P1', 'P5', 'P2']), [
    'ok',
    'ok',
    'ok',
    'ok',
  ]);
  assert.deepEqual(chain(db, ['P1', 'P5', 'P1']), ['ok', 'ok', 'bad']);
});
it('un blocco si controlla passo per passo', () => {
  const d = seed();
  d.blocchi.push({
    id: 'BX',
    nome: 'X',
    items: [{ ref: 'P1' }, { ref: 'P1' }],
    upd: 1,
  });
  assert.equal(run(resolve(d), { ref: 'BX' }, 'chiusa').st, 'bad');
});
it('unione: vince la modifica più recente e le eliminazioni restano', () => {
  const a = seed(),
    b = seed();
  a.passi.push({ ...baseIn('it').passi[0], nome: 'vecchio', upd: 5 });
  b.passi.push({ ...baseIn('it').passi[0], nome: 'nuovo', upd: 9 });
  b.blocchi = [];
  b.tomb.B2 = 7;
  a.categorie.push({ id: 'C1', nome: 'Charleston', upd: 3 });
  for (const m of [merge(a, b), merge(b, a)]) {
    assert.equal(resolve(m).passi.find((p) => p.id === 'P1')?.nome, 'nuovo');
    assert.ok(!m.blocchi.some((p) => p.id === 'B2'));
    assert.ok(resolve(m).categorie.some((s) => s.id === 'C1'));
  }
  assert.ok(same(merge(a, b), merge(b, a)));
});
it('unione: a parità di data il risultato non dipende dal lato', () => {
  const a = seed(),
    b = seed();
  a.sequenze[0].nome = 'uno';
  b.sequenze[0].nome = 'due';
  assert.ok(same(merge(a, b), merge(b, a)));
});
it('un default modificato si ripristina su tutti i dispositivi', () => {
  const a = seed(),
    b = seed();
  a.passi.push({ ...baseIn('it').passi[0], durata: 10, upd: 5 });
  b.tomb.P1 = 6;
  assert.equal(resolve(a).passi[0].durata, 10);
  const m = merge(a, b);
  assert.equal(m.passi.length, 0);
  assert.equal(resolve(m).passi[0].durata, 8);
});
it('i default non modificati non finiscono nel documento', () =>
  assert.deepEqual(seed().passi, []));
it('un file non riconosciuto viene rifiutato', () => {
  for (const x of [{ ciao: 1 }, null, { v: 4 }, { v: 1 }])
    assert.throws(() => sanitize(x), { code: 'format' });
});
it('da v2 a v3: stesso contenuto, e le frasi possono avere un nome', () => {
  const v2 = { ...structuredClone(seed()), v: 2 };
  assert.deepEqual(sanitize(v2), seed());
  const d = seed();
  const { frasi } = d.sequenze[0].sezioni[0].parti[0];
  frasi[0].nome = ' Entrata ';
  frasi[1].nome = '  ';
  const f = sanitize(d).sequenze[0].sezioni[0].parti[0].frasi;
  assert.equal(f[0].nome, 'Entrata');
  assert.ok(!('nome' in f[1]));
});
it('un Chorus a cui manca una frase resta così, in v2 si completa', () => {
  const d = seed();
  const { frasi } = d.sequenze[0].sezioni[0].parti[0];
  frasi.splice(1, 1);
  const quante = (x: unknown) =>
    sanitize(x).sequenze[0].sezioni[0].parti[0].frasi.length;
  assert.equal(quante(d), 3);
  assert.equal(quante({ ...d, v: 2 }), 4);
});
it('migrazione v1: conserva le modifiche, completa i vuoti, dispone nelle frasi', () => {
  const m = sanitize(v1());
  assert.deepEqual(
    m.passi.map((p) => [p.id, p.durata, p.da, p.a]),
    [
      ['P2', 10, 'aperta', 'aperta'],
      ['P9', '', '', ''],
    ],
  );
  const f = m.sequenze[0].sezioni[0].parti[0].frasi;
  assert.deepEqual(
    f.map((x) => x.items.map((i) => [i.ref, i.t])),
    [
      [
        ['B1', 0],
        ['P2', 18],
        ['P1', 28],
      ],
      [['P9', 4]],
      [],
      [],
    ],
  );
  assert.equal(m.tomb.X, 3);
  assert.ok(same(m, sanitize(JSON.parse(JSON.stringify(m)))));
});
it('migrazione v1 su due dispositivi e poi unione: nessun doppione', () => {
  const m = sanitize(v1());
  assert.ok(same(merge(m, sanitize(v1())), m));
});
it('dove è usato un passo', () =>
  assert.deepEqual(usedIn(resolve(sanitize(v1())), 'P2'), ['B', 'S']));
it('in inglese si traducono solo i default non modificati', () => {
  const d = seed('en');
  assert.equal(d.sequenze[0].nome, 'Example sequence');
  d.passi.push({ ...baseIn('it').passi[1], nome: 'Il mio cambio', upd: 1 });
  const { passi, categorie } = resolve(d, 'en');
  assert.deepEqual(
    passi.slice(1, 3).map((p) => p.nome),
    ['Il mio cambio', 'Cross Hand Change'],
  );
  assert.equal(categorie[0].nome, 'Basic moves');
  assert.equal(passi[2].da, 'aperta');
});

const conSegnaposto = () => {
  const d = seed();
  const p = { upd: 1, cat: 'base', durata: 0, desc: '' } as const;
  d.passi.push(
    { ...p, id: 'MC', nome: 'Chiusi', da: 'ovunque', a: 'chiusa' },
    { ...p, id: 'MA', nome: 'Aperti?', da: 'aperta', a: '' },
    { ...p, id: 'MN', nome: 'Respira', da: '', a: '' },
  );
  return d;
};
it('da v3 a v4: stesso contenuto', () =>
  assert.deepEqual(sanitize({ ...structuredClone(seed()), v: 3 }), seed()));
it('durata 0 e durata vuota restano diverse', () => {
  const d = conSegnaposto();
  d.passi.push({ ...d.passi[2], id: 'V', durata: '' });
  const letto = sanitize(JSON.parse(JSON.stringify(d)));
  assert.deepEqual(letto, d);
  const db = resolve(letto);
  assert.equal(durOf(db, { ref: 'MN', dur: 5 }), 0);
  assert.equal(durOf(db, { ref: 'V' }), 8);
  assert.equal(run(db, { ref: 'MN' }, 'aperta').stima, false);
  assert.equal(run(db, { ref: 'V' }, 'aperta').stima, true);
});
it('la nota resta nel blocco e non diventa un passo', () => {
  const d = conSegnaposto();
  d.blocchi.push({
    id: 'BN',
    nome: 'BN',
    items: [
      { ref: 'P1' },
      { ref: 'MN', nota: 'qui' },
      { ref: NOTA, nota: 'x' },
    ],
    upd: 1,
  });
  assert.deepEqual(sanitize(JSON.parse(JSON.stringify(d))), d);
  assert.ok(same(merge(d, seed()), merge(seed(), d)));
  assert.deepEqual(
    esporta(d, 'it').blocchi.map(
      (b) =>
        sanitize({ ...seed(), blocchi: [{ ...b, autori: undefined }] })
          .blocchi[0],
    ),
    d.blocchi,
  );
  const db = resolve(d);
  assert.ok(!db.passi.some((p) => p.id === NOTA));
  assert.equal(durOf(db, { ref: 'BN' }), 8);
  assert.deepEqual(
    run(db, { ref: 'BN' }, 'chiusa').segs.map((s) => s.s.nome),
    ['Send Out', 'qui', 'x'],
  );
});
it('un segnaposto cambia posizione solo se lo dice, senza "da precisare"', () => {
  const db = resolve(conSegnaposto());
  // P1 va da chiusa ad aperta
  assert.deepEqual(chain(db, ['P1', 'MC', 'P1']), ['ok', 'ok', 'ok']);
  assert.deepEqual(chain(db, ['P1', 'MN', 'P1']), ['ok', 'ok', 'bad']);
  assert.deepEqual(chain(db, ['MC', 'P2']), ['ok', 'bad']);
  assert.deepEqual(chain(db, [NOTA, 'P2']), ['ok', 'ok']);
  // Con la sola partenza è un controllo.
  assert.deepEqual(chain(db, ['P1', 'MA', 'P2']), ['ok', 'ok', 'ok']);
  assert.deepEqual(chain(db, ['MC', 'MA']), ['ok', 'bad']);
});

describe('autori e formato v5', () => {
  it('da v4 cambia solo la versione, uguale in ogni lingua', () => {
    const d = { ...seed('it'), v: 4 };
    const n = sanitize(d);
    expect(n).toEqual({ ...d, v: 5 });
    expect(JSON.stringify(n)).not.toMatch(/autori|"io"/);
  });
  it('chi non è scritto si ricava: base, utente o entrambi', () => {
    const d = { ...seed(), io: { cod: 'me', nick: '', upd: 0, altri: [] } };
    const cod = (o: { id: string; nome: string; upd: number }) =>
      autoriDi(d, 'passi', o).map((a) => a.cod);
    expect(cod({ id: 'P1', nome: '', upd: 0 })).toEqual(['lindy']);
    expect(cod({ id: 'P1', nome: '', upd: 9 })).toEqual(['lindy', 'me']);
    expect(cod({ id: 'Pmio', nome: '', upd: 9 })).toEqual(['me']);
    const ignoto = { id: 'Px', nome: '', upd: 9, autori: [] };
    expect(autoriDi(d, 'passi', ignoto)).toEqual([]);
  });
  it('la catena non ripete l’utente e tiene sempre il primo', () => {
    const d = { ...seed(), io: { cod: 'me', nick: '', upd: 0, altri: ['x'] } };
    expect(conMe(d, [{ cod: 'x', quando: 1 }], 5)).toEqual([
      { cod: 'me', quando: 5 },
    ]);
    const lunga = Array.from({ length: 20 }, (_, i) => ({
      cod: `a${i}`,
      quando: i,
    }));
    const n = conMe(d, lunga, 99);
    expect(n).toHaveLength(20);
    expect([n[0].cod, n[1].cod, n[19].cod]).toEqual(['a0', 'a2', 'me']);
  });
  it('due dispositivi concordano su chi è l’utente', () => {
    const a = {
      ...seed(),
      io: { cod: 'b', nick: 'Vecchio', upd: 1, altri: [] },
    };
    const b = {
      ...seed(),
      io: { cod: 'a', nick: 'Nuovo', upd: 0, altri: ['c'] },
    };
    b.io.upd = 2;
    const m = merge(a, b);
    expect(m.io).toEqual({
      cod: 'a',
      nick: 'Nuovo',
      upd: 2,
      altri: ['b', 'c'],
    });
    expect(same(m, merge(b, a))).toBe(true);
    expect(same(m, sanitize(JSON.parse(JSON.stringify(m))))).toBe(true);
  });
});
