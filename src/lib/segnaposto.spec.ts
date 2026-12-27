// I segnaposto nel trenino: durano 0 tempi, quindi conta anche l'ordine.
import {
  frasiDi,
  newParte,
  NOTA,
  resolve,
  seed,
  type TipoParte,
  type Treno,
} from './model';
import * as T from './timeline';

const doc = seed();
const p = { upd: 1, cat: 'base', durata: 0, da: '', a: '', desc: '' } as const;
doc.passi.push(
  { ...p, id: 'MC', nome: 'Chiusi', da: 'ovunque', a: 'chiusa' },
  { ...p, id: 'MN', nome: 'Respira' },
);
const db = resolve(doc);

// P1: 8 tempi, chiusa → aperta. P2 e P3: 6 tempi, aperta → aperta.
type Riga = [id: string, t: number, dur?: number][];
function seq(tipo: TipoParte, ...frasi: Riga[]): Treno {
  const parte = newParte(tipo, 'c');
  frasi.forEach((l, i) => {
    parte.frasi[i].items = l.map(([id, t, dur]) => ({
      id,
      ref: id.split('#')[0],
      t,
      ...(dur && { dur }),
    }));
  });
  return { sezioni: [{ id: 's', nome: '', parti: [parte] }] };
}
/** Come si vede: elementi in ordine, frase per frase. */
const vedi = (s: Treno) => {
  const L = T.layout(db, s);
  return frasiDi(s).map((f) =>
    L.items.filter((i) => i.fr.id === f.id).map((i) => `${i.id}@${i.t}`),
  );
};
const punto = (s: Treno, sel: string, prima = false) =>
  T.punto(T.layout(db, s), { sel, prima })!;

it('non cambia buchi, conflitti, sforamenti e spazio', () => {
  const senza = T.layout(
    db,
    seq('blues', [
      ['P1', 0],
      ['P2', 10],
      ['P3', 14],
    ]),
  );
  const con = T.layout(
    db,
    seq('blues', [
      ['MN', 0],
      ['P1', 0],
      ['MC', 9],
      ['P2', 10],
      ['MN#2', 12],
      ['P3', 14],
      ['MN#3', 20],
    ]),
  );
  const conta = (L: T.Disposizione) => [
    L.fine,
    L.usati,
    ...L.frasi.map((f) => [f.buchi, f.troppo, f.oltre, f.stato, f.liberi]),
  ];
  expect(conta(con)).toEqual(conta(senza));
  expect(con.items.filter((i) => i.zero).some((i) => i.conflitto)).toBe(false);
});

it('si inserisce prima o dopo quello toccato, anche allo stesso tempo', () => {
  const nuovo = (sel: string, prima: boolean, ref: string) => {
    const s = seq('blues', [
      ['P1', 0],
      ['MN', 8],
      ['P2', 8],
    ]);
    const id = T.inserisci(db, s, punto(s, sel, prima), ref, 'x');
    return vedi(s)[0].map((x) => x.replace(id, 'N'));
  };
  expect(nuovo('P1', false, NOTA)).toEqual(['P1@0', 'N@8', 'MN@8', 'P2@8']);
  expect(nuovo('MN', false, NOTA)).toEqual(['P1@0', 'MN@8', 'N@8', 'P2@8']);
  expect(nuovo('P2', true, NOTA)).toEqual(['P1@0', 'MN@8', 'N@8', 'P2@8']);
  expect(nuovo('P1', false, 'P2')).toEqual(['P1@0', 'N@8', 'MN@14', 'P2@14']);
  expect(nuovo('MN', false, 'P2')).toEqual(['P1@0', 'MN@8', 'N@8', 'P2@14']);
});

it('in un buco il passo va dopo il segnaposto che sta lì', () => {
  const s = seq('blues', [
    ['P1', 0],
    ['MC', 8],
  ]);
  const id = T.inserisci(db, s, { fid: 'c-f1', t: 8 }, 'P1');
  expect(vedi(s)[0]).toEqual(['P1@0', 'MC@8', `${id}@8`]);
  expect(T.layout(db, s).items.every((i) => i.st === 'ok')).toBe(true);
});

it('frecce: un salto per volta, avanti e indietro', () => {
  const s = seq(
    'blues',
    [
      ['P1', 0],
      ['MN', 8],
      ['P2', 8],
    ],
    [['P3', 0]],
  );
  const passi: string[][][] = [vedi(s)];
  while (T.sposta(db, s, 'MN', 1)) passi.push(vedi(s));
  expect(passi.map((p) => p.map((f) => f.join(' ')))).toEqual([
    ['P1@0 MN@8 P2@8', 'P3@0', ''],
    ['P1@0 P2@8 MN@14', 'P3@0', ''],
    ['P1@0 P2@8', 'MN@0 P3@0', ''],
    ['P1@0 P2@8', 'P3@0 MN@6', ''],
    ['P1@0 P2@8', 'P3@0', 'MN@0'],
    ['P1@0 P2@8', 'P3@0', 'MN@16'],
  ]);
  for (let i = 0; i < 12; i++) T.sposta(db, s, 'MN', -1);
  expect(vedi(s)).toEqual([['MN@0', 'P1@0', 'P2@8'], ['P3@0'], []]);
});

it('un passo scavalca il segnaposto, poi il vicino', () => {
  const s = seq('blues', [
    ['P1', 0],
    ['MN', 8],
    ['P2', 8],
  ]);
  T.sposta(db, s, 'P1', 1);
  expect(vedi(s)[0]).toEqual(['MN@0', 'P1@0', 'P2@8']);
  T.sposta(db, s, 'P1', 1);
  expect(vedi(s)[0]).toEqual(['MN@0', 'P2@0', 'P1@6']);
  T.sposta(db, s, 'P2', -1);
  expect(vedi(s)[0]).toEqual(['P2@0', 'MN@6', 'P1@6']);
});

it('un passo che cambia frase non si scambia con un segnaposto', () => {
  const s = seq(
    'blues',
    [
      ['P1', 0],
      ['P1#2', 8],
    ],
    [['MN', 0]],
  );
  T.sposta(db, s, 'P1#2', 1);
  expect(vedi(s)).toEqual([['P1@0'], ['MN@0', 'P1#2@0'], []]);
});

it('durata cambiata e Compatta: segue il passo che ha davanti', () => {
  const s = seq('blues', [
    ['P1', 0],
    ['MN', 8],
    ['MC', 8],
    ['P2', 8],
  ]);
  T.cambiaDurata(db, s, 'P1', 10);
  expect(vedi(s)[0]).toEqual(['P1@0', 'MN@10', 'MC@10', 'P2@10']);
  const b = seq('blues', [
    ['P1', 2],
    ['MN', 10],
    ['P2', 10],
  ]);
  T.compatta(db, b, 'c-f1');
  expect(vedi(b)[0]).toEqual(['P1@0', 'MN@8', 'P2@8']);
});

it('spinti oltre la frase, passano alla prossima nello stesso ordine', () => {
  const s = seq(
    'blues',
    [
      ['P1', 0],
      ['P1#2', 8],
      ['MN', 16],
      ['MC', 16],
    ],
    [
      ['MN#2', 0],
      ['P2', 0],
    ],
  );
  T.cambiaDurata(db, s, 'P1', 8);
  expect(vedi(s)[1]).toEqual(['MN@0', 'MC@0', 'MN#2@0', 'P2@0']);
});

it('togliere un passo vicino non li muove', () => {
  const s = seq('blues', [
    ['P1', 0],
    ['MN', 8],
    ['P2', 8],
  ]);
  T.togli(s, 'P1');
  expect(vedi(s)[0]).toEqual(['MN@8', 'P2@8']);
});

it('trascinamento: ordine rispettato', () => {
  const s = seq('blues', [
    ['P1', 0],
    ['MN', 8],
    ['P2', 8],
  ]);
  T.trascina(db, s, 'MN', punto(s, 'P1', true));
  expect(vedi(s)[0]).toEqual(['MN@0', 'P1@0', 'P2@8']);
  T.trascina(db, s, 'P1', { fid: 'c-f1', t: 14 });
  expect(vedi(s)[0]).toEqual(['MN@0', 'P2@8', 'P1@14']);
  const b = seq('blues', [
    ['P1', 0],
    ['MN', 8],
    ['P2', 8],
  ]);
  T.trascina(db, b, 'P1', punto(b, 'MN'));
  expect(vedi(b)[0]).toEqual(['MN@0', 'P1@0', 'P2@8']);
});

it('entra in fondo anche quando è tutto pieno, e si vede', () => {
  const s = seq('frase', [['P1', 0, 32]]);
  const L = T.layout(db, s);
  expect(T.punto(L)).toBeNull();
  T.inserisci(db, s, T.puntoFinale(L)!, NOTA, 'fine');
  const f = T.layout(db, s).frasi[0];
  expect(f.stato).toBe('completa');
  expect(T.segnali(f, 0, 16)).toEqual([]);
  expect(T.segnali(f, 16, 16)).toMatchObject([{ nome: 'fine', t: 16, da: 10 }]);
});

it('suggerimenti: tra gli altri passi, e il passo dopo si controlla saltando le note', () => {
  // Dopo c'è P2, che parte da aperta. P4 arriva in chiusa.
  const s = seq('blues', [
    ['P1', 0],
    ['MN', 14],
    ['P2', 14],
  ]);
  const dove = { fid: 'c-f1', t: 8 };
  const g = T.suggerimenti(db, s, dove);
  const trova = (id: string) => g.lista.find((x) => x.id === id);
  expect(trova('MN')).toMatchObject({ st: 'ok', esito: 'segnaposto', dur: 0 });
  expect(g.lista.find((x) => x.id === 'P4')?.st).toBe('bad');
  expect(g.lista.find((x) => x.id === 'P2')?.st).toBe('ok');
  // Con la posizione forzata in mezzo, ciò che si inserisce non conta più.
  const forzata = seq('blues', [
    ['P1', 0],
    ['MC', 14],
    ['P2', 14],
  ]);
  const g2 = T.suggerimenti(db, forzata, dove);
  expect(g2.lista.find((x) => x.id === 'P4')?.st).toBe('ok');
  expect(T.suggerimenti(db, forzata, punto(forzata, 'MC')).pos).toBe('chiusa');
});

it('testo solo qui: cambia, torna originale, passa dai blocchi e da Separa', () => {
  const b = {
    id: 'B',
    nome: 'B',
    upd: 1,
    items: [{ ref: 'P1' }, { ref: 'MN' }, { ref: 'P2' }],
  };
  const s = T.comeSequenza(db, b);
  T.cambiaNota(db, s, 'n1', 'qui');
  const { items } = T.daSequenza(db, s);
  expect(items).toEqual([
    { ref: 'P1' },
    { ref: 'MN', nota: 'qui' },
    { ref: 'P2' },
  ]);
  const conB = { ...db, blocchi: [{ ...b, items }] };
  const t = seq('blues', [['B', 0]]);
  T.separa(conB, t, 'B');
  expect(T.layout(conB, t).items.map((i) => `${i.name}@${i.t}`)).toEqual([
    'Send Out@0',
    'qui@8',
    'Cambio Basic@8',
  ]);
  T.cambiaNota(db, s, 'n1', 'Respira');
  expect(T.daSequenza(db, s).items[1]).toEqual({ ref: 'MN' });
});

it('etichette vicine su livelli diversi, anche dentro un blocco', () => {
  const conB = {
    ...db,
    blocchi: [
      {
        id: 'B',
        nome: 'B',
        upd: 1,
        items: [{ ref: 'P1' }, { ref: 'MN' }, { ref: 'P2' }],
      },
    ],
  };
  const s = seq('frase', [
    ['MC', 0],
    ['MN', 0],
    ['B', 0],
    ['MN#2', 20],
  ]);
  const f = T.layout(conB, s).frasi[0];
  const dati = (r: number) =>
    T.segnali(f, r, 16).map((x) => [x.id, x.t, x.da, x.a, x.livello]);
  expect(dati(0)).toEqual([
    ['MC', 0, 0, 8, 0],
    ['MN', 0, 0, 16, 1],
    ['B', 8, 8, 16, 0],
  ]);
  expect(dati(16)).toEqual([['MN#2', 4, 4, 16, 0]]);
});

it('una nota si può sempre mettere, anche davanti a un passo che non si collega', () => {
  const s = seq('blues', [
    ['P1', 0],
    ['P1#2', 8],
  ]);
  const g = T.suggerimenti(db, s, punto(s, 'P1'));
  expect(g.lista.find((x) => x.id === 'MN')?.st).toBe('ok');
  expect(g.lista.find((x) => x.id === 'MC')?.st).toBe('ok');
  // In una frase piena non "chiude" nulla.
  const pieno = seq('frase', [
    ['P1', 0, 16],
    ['P1#2', 16, 16],
  ]);
  const g2 = T.suggerimenti(db, pieno, punto(pieno, 'P1'));
  expect(g2.lista.find((x) => x.id === 'MN')?.esito).toBe('segnaposto');
});
