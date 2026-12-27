import { readFileSync } from 'node:fs';

const css = readFileSync('src/stili/tema.css', 'utf8');

// Testo su fondo, come sono abbinati nei fogli di stile. Minimo 4,5:1.
const COPPIE = [
  ...['ink', 'soft', 'link', 'bad'].flatMap((t) => [
    [t, 'bg'],
    [t, 'card'],
  ]),
  ['soft', 'tenue'],
  ['soft', 'riga'],
  ['su-ink', 'ink'],
  ['ok', 'okbg'],
  ['warn', 'warnbg'],
  ['warn', 'card'],
  ['bad', 'badbg'],
  ['link', 'qui'],
  ['testo-break', 'bg'],
  ['viola', 'bg'],
  ['testo-nota', 'bg'],
];
const TINTE = ['t0', 't1', 't2', 't3', 't4', 't5', 'tB', 'tN', 'tX'];

const colore = (blocco: string, nome: string) => {
  const c = new RegExp(`--${nome}:\\s*(#\\w+)`).exec(blocco)?.[1];
  return c && c.length === 4 ? c.replace(/\w/g, '$&$&') : c;
};
const luce = (c: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(c.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrasto = (a: string, b: string) => {
  const [x, y] = [luce(a), luce(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

const inizioScuro = css.indexOf(':root[data-tema');
const temi = {
  chiaro: css.slice(0, inizioScuro),
  scuro: css.slice(inizioScuro),
};

it.each(Object.entries(temi))('il tema %s è leggibile', (_nome, blocco) => {
  const c = (nome: string) => colore(blocco, nome)!;
  for (const [testo, fondo] of COPPIE)
    expect(
      contrasto(c(testo), c(fondo)),
      `${testo} su ${fondo}`,
    ).toBeGreaterThan(4.5);
  for (const t of TINTE) {
    const f = colore(
      blocco.slice(blocco.search(new RegExp(`\\.${t}\\b`))),
      'f',
    )!;
    for (const testo of ['ink', 'soft'])
      expect(contrasto(c(testo), f), `${testo} su ${t}`).toBeGreaterThan(4.5);
  }
});
