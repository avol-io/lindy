// Controlla la configurazione di base vera, quella pubblicata. Le altre prove
// usano una copia fissa in tests/base/, così i contenuti possono cambiare.
import { readFileSync } from 'node:fs';
import { frasiDi, NOTA, sanitize, type Doc } from './model';

const leggi = (percorso: string): Doc =>
  sanitize(JSON.parse(readFileSync(percorso, 'utf8')));
const it_ = leggi('public/base/it.json');
const en = leggi('public/base/en.json');

it('è la stessa nelle due lingue, testi a parte', () => {
  const senzaTesti = (d: Doc) =>
    JSON.parse(
      JSON.stringify(d, (k, x) =>
        ['nome', 'desc', 'nota'].includes(k) ? undefined : x,
      ),
    );
  expect(senzaTesti(en)).toEqual(senzaTesti(it_));
  expect(it_.passi.length && it_.sequenze.length).toBeTruthy();
});

it('ogni riferimento esiste e ogni id è unico', () => {
  const passi = it_.passi.map((x) => x.id);
  const blocchi = it_.blocchi.map((x) => x.id);
  const categorie = it_.categorie.map((x) => x.id);
  const tutti = [...passi, ...blocchi, ...categorie];
  expect(new Set(tutti).size).toBe(tutti.length);
  for (const p of it_.passi) expect(categorie).toContain(p.cat);
  for (const b of it_.blocchi)
    for (const i of b.items) expect([...passi, NOTA]).toContain(i.ref);
  for (const s of it_.sequenze)
    for (const i of frasiDi(s).flatMap((f) => f.items))
      expect([...passi, ...blocchi, NOTA]).toContain(i.ref);
});

it('passi e categorie della prima base ci sono ancora', () => {
  const prima = leggi('tests/base/it.json');
  for (const k of ['passi', 'categorie'] as const)
    expect(it_[k].map((x) => x.id)).toEqual(
      expect.arrayContaining(prima[k].map((x) => x.id)),
    );
});
