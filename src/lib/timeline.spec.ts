import assert from 'node:assert/strict';
import {
  seed,
  resolve,
  newParte,
  frasiDi,
  type TipoParte,
  type Treno,
} from './model';
import * as T from './timeline';

const db = resolve(seed());
// Ogni frase: lista di [ref, t] o [ref, t, dur]; l'id è il riferimento con un numero progressivo.
function seq(tipo: TipoParte, ...frasi: [string, number, number?][][]): Treno {
  const parte = newParte(tipo, 'c');
  let n = 0;
  frasi.forEach((l, i) => {
    parte.frasi[i].items = l.map(([ref, t, dur]) => ({
      id: `${ref}#${++n}`,
      ref,
      t,
      ...(dur && { dur }),
    }));
  });
  return { sezioni: [{ id: 's', nome: 'Tema', parti: [parte] }] };
}
const see = (s: Treno) => {
  T.layout(db, s);
  return frasiDi(s).map((f) =>
    [...f.items].sort((a, b) => a.t - b.t).map((i) => [i.ref, i.t]),
  );
};
const st = (s: Treno) => T.layout(db, s).frasi.map((f) => f.stato);

it('AABA: 4 frasi da 32. Blues: 3 da 16', () => {
  const a = T.layout(db, seq('aaba')),
    b = T.layout(db, seq('blues'));
  assert.deepEqual(
    [a.frasi.length, a.tot, b.frasi.length, b.tot],
    [4, 128, 3, 48],
  );
});
it('togliere un passo lascia il buco lì, gli altri restano fermi', () => {
  const s = seq(
    'blues',
    [
      ['P1', 0],
      ['P2', 8],
      ['P5', 14],
    ],
    [['P6', 0]],
  );
  T.togli(s, 'P2#2');
  assert.deepEqual(see(s), [
    [
      ['P1', 0],
      ['P5', 14],
    ],
    [['P6', 0]],
    [],
  ]);
  const f = T.layout(db, s).frasi[0];
  assert.deepEqual(
    [f.stato, f.buchi],
    ['buco', [{ t: 8, len: 6, mezzo: true }]],
  );
  T.compatta(db, s, f.id);
  assert.deepEqual(see(s)[0], [
    ['P1', 0],
    ['P5', 8],
  ]);
});
it('inserire tra due passi: i seguenti slittano e i buchi assorbono', () => {
  const s = seq(
    'aaba',
    [
      ['P1', 0],
      ['P2', 8],
      ['P3', 20],
    ],
    [['P6', 0]],
  );
  T.inserisci(db, s, { fid: 'c-f1', t: 8 }, 'P6');
  assert.deepEqual(see(s).slice(0, 2), [
    [
      ['P1', 0],
      ['P6', 8],
      ['P2', 16],
      ['P3', 22],
    ],
    [['P6', 0]],
  ]);
});
it('sforamento libero e in conflitto', () => {
  const s = seq('blues', [
    ['P1', 0],
    ['P6', 10],
  ]);
  let f = T.layout(db, s).frasi;
  assert.deepEqual([f[0].oltre, f[0].troppo, f[1].liberi], [2, 0, 14]);
  assert.deepEqual(T.punto(T.layout(db, s)), { fid: 'c-f2', t: 2 });
  frasiDi(s)[1].items.push({ id: 'z', ref: 'P1', t: 0 });
  f = T.layout(db, s).frasi;
  assert.deepEqual(
    [f[0].troppo, f[1].troppo, f[0].stato, f[1].stato],
    [2, 2, 'troppo', 'troppo'],
  );
});
it("un passo spinto tutto fuori passa alla frase dopo solo se c'è posto", () => {
  const libera = seq('blues', [
      ['P1', 0],
      ['P1', 8],
    ]),
    piena = seq(
      'blues',
      [
        ['P1', 0],
        ['P1', 8],
      ],
      [['P6', 0]],
    );
  for (const s of [libera, piena])
    T.inserisci(db, s, { fid: 'c-f1', t: 8 }, 'P6');
  assert.deepEqual(see(libera), [
    [
      ['P1', 0],
      ['P6', 8],
    ],
    [['P1', 0]],
    [],
  ]);
  assert.deepEqual(st(piena).slice(0, 2), ['troppo', 'troppo']);
});
it('frecce: scambio, scorrimento nel buco, passaggio di frase', () => {
  let s = seq('blues', [
    ['P1', 0],
    ['P2', 8],
  ]);
  T.sposta(db, s, 'P1#1', 1);
  assert.deepEqual(see(s)[0], [
    ['P2', 0],
    ['P1', 6],
  ]);
  T.sposta(db, s, 'P1#1', 1);
  assert.deepEqual(see(s)[0], [
    ['P2', 0],
    ['P1', 8],
  ]);
  T.sposta(db, s, 'P1#1', 1);
  assert.deepEqual(see(s), [[['P2', 0]], [['P1', 0]], []]);
  T.sposta(db, s, 'P1#1', -1);
  assert.deepEqual(see(s)[0], [
    ['P2', 0],
    ['P1', 6],
  ]);
  s = seq(
    'blues',
    [
      ['P1', 0],
      ['P6', 8],
    ],
    [
      ['P2', 0],
      ['P3', 6],
    ],
  );
  T.sposta(db, s, 'P6#2', 1); // scambio tra frasi piene: cambiano solo queste due
  assert.deepEqual(see(s), [
    [
      ['P1', 0],
      ['P2', 8],
    ],
    [
      ['P6', 0],
      ['P3', 8],
    ],
    [],
  ]);
  assert.equal(T.sposta(db, seq('blues', [['P1', 0]]), 'P1#1', -1), false);
});
it("trascinamento: su un buco, avanti e indietro nella frase, in un'altra frase", () => {
  const s = seq('aaba', [
    ['P1', 0],
    ['P2', 8],
    ['P6', 14],
  ]);
  T.trascina(db, s, 'P1#1', { fid: 'c-f1', t: 14 });
  assert.deepEqual(see(s)[0], [
    ['P2', 0],
    ['P1', 6],
    ['P6', 14],
  ]);
  T.trascina(db, s, 'P6#3', { fid: 'c-f1', t: 0 });
  assert.deepEqual(see(s)[0], [
    ['P6', 0],
    ['P2', 8],
    ['P1', 14],
  ]);
  T.trascina(db, s, 'P2#2', { fid: 'c-f3', t: 0 });
  assert.deepEqual(see(s), [
    [
      ['P6', 0],
      ['P1', 14],
    ],
    [],
    [['P2', 0]],
    [],
  ]);
  T.trascina(db, s, 'P2#2', { fid: 'c-f1', t: 8 });
  assert.deepEqual(see(s)[0], [
    ['P6', 0],
    ['P2', 8],
    ['P1', 14],
  ]);
  const prima = see(s);
  T.trascina(db, s, 'P2#2', { fid: 'c-f1', t: 14 }); // subito dopo se stesso: nulla
  assert.deepEqual(see(s), prima);
});
it('separa: il blocco diventa passi singoli, anche a cavallo della frase', () => {
  const s = seq('blues', [['B1', 0]]);
  T.separa(db, s, 'B1#1');
  assert.deepEqual(see(s), [
    [
      ['P1', 0],
      ['P2', 8],
      ['P3', 14],
    ],
    [['P4', 4]],
    [],
  ]);
});
it('durata locale: allungare spinge, accorciare lascia un buco', () => {
  const s = seq('blues', [
    ['P6', 0],
    ['P5', 8],
  ]);
  T.cambiaDurata(db, s, 'P6#1', 10);
  assert.deepEqual(see(s)[0], [
    ['P6', 0],
    ['P5', 10],
  ]);
  T.cambiaDurata(db, s, 'P6#1', 4);
  assert.deepEqual(T.layout(db, s).frasi[0].buchi[0], {
    t: 4,
    len: 6,
    mezzo: true,
  });
});
it('chip: prima chi chiude, poi chi ci sta, poi chi sfora; in fondo chi non si collega', () => {
  const s = seq('blues', [
      ['P1', 0],
      ['P5', 8],
    ]),
    g = T.suggerimenti(db, s, { fid: 'c-f1', t: 10 });
  assert.deepEqual([g.pos, g.spazio], ['aperta', 6]);
  assert.deepEqual(
    g.lista.map((x) => [x.nome, x.esito, x.diff, x.st]),
    [
      ['Cambio Basic', 'chiude', 0, 'ok'],
      ['Cambio Cross Hand', 'chiude', 0, 'ok'],
      ['Pull In', 'chiude', 0, 'ok'],
      ['Rock Step', 'resta', 4, 'ok'],
      ['Break', 'oltre', -2, 'ok'],
      ['Blocco 2', 'oltre', -4, 'ok'],
      ['Send Out', 'oltre', -2, 'bad'],
      ['Blocco 1', 'oltre', -20, 'bad'],
    ],
  );
});
it('chip in un buco: controlla anche il passo dopo', () => {
  const s = seq('blues', [
      ['P1', 0],
      ['P2', 14],
    ]),
    g = T.suggerimenti(db, s, { fid: 'c-f1', t: 8 });
  const di = (n: string) => g.lista.find((x) => x.nome === n);
  assert.equal(di('Cambio Cross Hand')?.tipo, 'chiude');
  assert.equal(di('Pull In')?.st, 'bad'); // arriva chiusa, il Cambio parte da aperta
});
it('sequenza piena: nessun punto in fondo', () => {
  assert.equal(T.punto(T.layout(db, seq('blues', [['P1', 0, 48]]))), null);
});
it('un blocco si modifica come un trenino e torna blocco', () => {
  const s = T.comeSequenza(db, db.blocchi[0]);
  T.sposta(db, s, 'n0', 1);
  assert.deepEqual(T.daSequenza(db, s), {
    items: [{ ref: 'P2' }, { ref: 'P1' }, { ref: 'P3' }, { ref: 'P4' }],
    ids: ['n1', 'n0', 'n2', 'n3'],
  });
});

describe('spostare una frase', () => {
  const due = () => {
    const s = seq('aaba', [['P1', 0]], [['P2', 24]]);
    const blues = newParte('blues', 'b');
    s.sezioni.push({ id: 's2', nome: 'Assolo', parti: [blues] });
    frasiDi(s)[0].nome = 'Entrata';
    return s;
  };
  const ids = (s: Treno) => frasiDi(s).map((f) => f.id);

  it('scambia passi e nome, la lettera resta al suo posto', () => {
    const s = due();
    assert.ok(T.spostaFrase(s, 'c-f1', 1));
    assert.deepEqual(see(s).slice(0, 2), [[['P2', 24]], [['P1', 0]]]);
    const { frasi } = T.layout(db, s);
    assert.deepEqual(
      frasi.slice(0, 3).map((f) => [f.sigla, f.nome]),
      [
        ['A', ''],
        ['A', 'Entrata'],
        ['B', ''],
      ],
    );
  });
  it('passa a un’altra sezione, anche più corta, e torna identica', () => {
    const s = due();
    const prima = structuredClone(s);
    for (let i = 0; i < 3; i++) T.spostaFrase(s, 'c-f2', 1);
    assert.equal(s.sezioni[1].parti[0].frasi[0].id, 'c-f2');
    const f = T.layout(db, s).frasi[4];
    assert.equal(f.len, 16);
    assert.ok(f.oltre > 0);
    for (let i = 0; i < 3; i++) T.spostaFrase(s, 'c-f2', -1);
    assert.deepEqual(s, prima);
  });
  it('agli estremi non succede nulla', () => {
    const s = due();
    const prima = ids(s);
    assert.ok(!T.spostaFrase(s, 'c-f1', -1));
    assert.ok(!T.spostaFrase(s, 'b-f3', 1));
    assert.deepEqual(ids(s), prima);
  });
});

it('eliminare una frase: le altre avanzano, la parte vuota sparisce', () => {
  const s = seq('aaba', [['P1', 0]], [['P2', 0]], [['P5', 0]]);
  T.eliminaFrase(s, 'c-f2');
  assert.deepEqual(see(s), [[['P1', 0]], [['P5', 0]], []]);
  assert.deepEqual(
    T.layout(db, s).frasi.map((f) => f.sigla),
    ['A', 'A', 'B'],
  );
  for (const id of ['c-f1', 'c-f3', 'c-f4']) T.eliminaFrase(s, id);
  assert.deepEqual(s.sezioni[0].parti, []);
});
