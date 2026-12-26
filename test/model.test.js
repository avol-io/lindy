import test from 'node:test';
import assert from 'node:assert/strict';
import { seed, merge, same, sanitize, walk, run, durText } from '../js/model.js';

const st = (db, items) => walk(db, items).out.map(r => r.st);
function full() {
  const db = seed();
  const set = (id, durata, da, a) => Object.assign(db.passi.find(p => p.id === id), { durata, da, a });
  set('P1', 8, 'chiusa', 'aperta'); set('P2', 6, 'aperta', 'aperta'); set('P4', 6, 'aperta', 'chiusa'); set('P5', 2, 'ovunque', 'come partenza');
  return db;
}
test('i dati mancanti danno "da verificare", mai "si collega"', () => {
  assert.deepEqual(st(seed(), ['P1', 'P2', 'P3', 'P4']), ['ok', 'ok', 'unk', 'unk']);
});
test('posizioni diverse interrompono la sequenza', () => {
  assert.deepEqual(st(full(), ['P1', 'P1']), ['ok', 'bad']);
  assert.deepEqual(st(full(), ['P1', 'P2', 'P4', 'P1']), ['ok', 'ok', 'ok', 'ok']);
});
test('"ovunque" mantiene la posizione, anche a inizio sequenza', () => {
  assert.deepEqual(st(full(), ['P5', 'P1', 'P5', 'P2']), ['ok', 'ok', 'ok', 'ok']);
  assert.deepEqual(st(full(), ['P1', 'P5', 'P1']), ['ok', 'ok', 'bad']);
});
test('un blocco si controlla passo per passo', () => {
  const db = full();
  db.blocchi.push({ id: 'BX', nome: 'X', items: ['P1', 'P1'], upd: 1 });
  assert.equal(run(db, 'BX', 'chiusa').st, 'bad');
});
test('durata in tempi e ottave', () => {
  const segs = walk(full(), ['P1', 'P2', 'P5', 'P3']).out.flatMap(r => r.segs);
  assert.equal(durText(segs), '16 tempi (2 ottave), più 1 passo con durata da precisare');
});
test('unione: vince la modifica più recente e le eliminazioni restano', () => {
  const a = seed(), b = seed();
  a.passi[0] = { ...a.passi[0], nome: 'vecchio', upd: 5 };
  b.passi[0] = { ...b.passi[0], nome: 'nuovo', upd: 9 };
  b.passi.splice(5, 1); b.tomb.P6 = 7;
  a.sequenze.push({ id: 'S2', nome: 'mia', items: [], upd: 3 });
  for (const m of [merge(a, b), merge(b, a)]) {
    assert.equal(m.passi.find(p => p.id === 'P1').nome, 'nuovo');
    assert.ok(!m.passi.some(p => p.id === 'P6'));
    assert.ok(m.sequenze.some(s => s.id === 'S2'));
  }
  assert.ok(same(merge(a, b), merge(b, a)));
});
test('un file non riconosciuto viene rifiutato', () => {
  assert.throws(() => sanitize({ ciao: 1 }));
  assert.throws(() => sanitize(null));
});
