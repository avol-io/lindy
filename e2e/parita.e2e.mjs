// Provvisorio, finché c'è originale/: confronta la nuova app con quella di
// partenza, stesse azioni e stessi dati. `npm run parita`.
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { servi } from './server.mjs';

let a, b;
test.beforeAll(async () => {
  a = await servi('originale');
  b = await servi('dist');
});
test.afterAll(() => Promise.all([a.chiudi(), b.chiudi()]));

const fisso = () => {
  let n = 0;
  crypto.randomUUID = () =>
    (++n).toString(16).padStart(8, '0') + '-0000-4000-8000-000000000000';
  Date.now = () => 1_800_000_000_000;
};
// I segni ora sono disegni (app/ui/segno.tsx). Nei nomi dei pulsanti non ci sono
// più, e per confrontare i pixel si rimettono i caratteri di prima.
const nome = (n) =>
  new RegExp(`^([+▶] )?${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
const CARATTERI = {
  piu: '+ ',
  meno: '−',
  chiudi: '×',
  su: '↑',
  giu: '↓',
  indietro: '←',
  avanti: '→',
  annulla: '↶',
  mostra: '▴',
  nascondi: '▾',
  segue: '↳ ',
  completa: '✓ ',
  ripasso: '▶ ',
  nota: '♪ ',
  attenzione: '⚠ ',
};
const COME_PRIMA =
  `#impostazioniBtn, #installaBtn, nav i, nav svg, .segno svg, .logo { display: none !important }
  header h1 { font-size: 19px !important }
  #driveBtn { font-size: 14px !important; padding-inline: 12px !important }
  .segno { display: contents !important }
  summary { list-style: inside disclosure-closed !important }
  [open] > summary { list-style-type: disclosure-open !important }` +
  Object.entries(CARATTERI)
    .map(([n, c]) => `.segno-${n}::before { content: '${c}' }`)
    .join('');
const b_ =
  (n, o = {}) =>
  (p) =>
    p
      .getByRole('button', { name: nome(n), ...o })
      .first()
      .click();
const in_ = (sel, n) => (p) =>
  p
    .locator(sel)
    .getByRole('button', { name: nome(n) })
    .first()
    .click();
const chip = (n) => (p) => p.locator('.chip', { hasText: n }).first().click();
const pezzo = (n) => (p) => p.locator('.pezzo', { hasText: n }).first().click();
const drag =
  (da, a, lato = 0.5) =>
  async (p) => {
    const x = p.locator(da).first(),
      y = p.locator(a).first();
    await x.scrollIntoViewIfNeeded();
    const r = await x.boundingBox(),
      s = await y.boundingBox();
    await p.mouse.move(r.x + 10, r.y + 30);
    await p.mouse.down();
    await p.mouse.move(r.x + 30, r.y + 32, { steps: 3 });
    await p.mouse.move(s.x + s.width * lato, s.y + 30, { steps: 5 });
    await p.mouse.up();
  };

const PERCORSI = {
  sequenze: [
    ['avvio', () => {}],
    ['tocca blocco', pezzo('Blocco 1')],
    ['separa', b_('Separa')],
    ['tocca passo', pezzo('Cambio Basic')],
    ['più uno', b_('Un tempo in più')],
    ['più uno ancora', b_('Un tempo in più')],
    ['durata normale', b_('Durata normale')],
    ['metti prima', b_('Metti prima')],
    ['aggiungi prima', chip('Rock Step')],
    ['altri', (p) => p.locator('.chip.altri').click()],
    [
      'aggiungi chi non si collega',
      (p) => p.locator('.chip.bad').first().click(),
    ],
    [
      'tocca chi non si collega',
      (p) => p.locator('.pezzo.bad:not(.segue)').first().click(),
    ],
    ['togli', b_('Togli')],
    ['annulla', b_('Annulla ultima modifica')],
    ['tocca di nuovo', pezzo('Pull In')],
    ['avanti', b_('Sposta avanti')],
    ['indietro', b_('Sposta indietro')],
    ['togli secondo', b_('Togli')],
    [
      'fondo',
      async (p) => {
        const x = p.getByRole('button', { name: 'Vai in fondo' });
        if (await x.count()) await x.click();
      },
    ],
    ['filtro break', in_('.foglio', 'Break')],
    ['chiudi foglio', b_('Nascondi i suggerimenti')],
    ['apri foglio', b_('Mostra i suggerimenti')],
    [
      'compatta',
      async (p) => {
        const x = p.getByRole('button', { name: 'Compatta' });
        if (await x.count()) await x.first().click();
      },
    ],
    ['trascina su buco', drag('.pezzo:not(.segue)', '#v-S1-c1-f3 .buco')],
    [
      'trascina dopo un passo',
      drag('.pezzo:not(.segue)', '#v-S1-c1-f1 .pezzo:nth-last-of-type(1)', 0.9),
    ],
    ['recap chiuso', (p) => p.locator('summary').click()],
    ['recap aperto', (p) => p.locator('summary').click()],
    ['ripasso', b_('Ripasso')],
    ['chiudi ripasso', (p) => p.keyboard.press('Escape')],
  ],
  struttura: [
    ['nuova', b_('Nuova')],
    ['blues', (p) => p.getByText('Chorus Blues').click()],
    ['crea', b_('Crea sequenza')],
    ...['Break', 'Break', 'Send Out', 'Cambio Basic', 'Break'].map((n, i) => [
      `riempi ${i}`,
      chip(n),
    ]),
    ['dettagli', b_('Dettagli')],
    [
      'salva dettagli',
      async (p) => {
        await p.locator('[name=titolo]').fill('Shiny "Stockings" <b>');
        await p.locator('[name=link]').fill('https://example.com/x');
        await p.locator('[name=bpm]').fill('136');
        await p.locator('dialog button.main').click();
      },
    ],
    ['struttura', b_('Struttura')],
    [
      'rinomina',
      async (p) => {
        await p.locator('dialog input').first().fill('Intro');
        await p.locator('dialog input').first().press('Enter');
      },
    ],
    ['aggiungi sezione', b_('Sezione')],
    [
      'aggiungi frase',
      (p) =>
        p
          .locator('dialog fieldset')
          .last()
          .getByRole('button', { name: nome('Frase') })
          .click(),
    ],
    [
      'aggiungi aaba',
      (p) =>
        p
          .locator('dialog fieldset')
          .last()
          .getByRole('button', { name: nome('AABA') })
          .click(),
    ],
    [
      'sezione su',
      (p) => p.getByRole('button', { name: 'Sposta su' }).last().click(),
    ],
    [
      'via parte',
      (p) => p.getByRole('button', { name: 'Elimina Chorus AABA' }).click(),
    ],
    [
      'annulla',
      (p) =>
        p
          .locator('dialog')
          .getByRole('button', { name: 'Annulla ultima modifica' })
          .click(),
    ],
    ['fatto', b_('Fatto')],
    ['ripasso', b_('Ripasso')],
    ['chiudi', (p) => p.keyboard.press('Escape')],
    [
      'duplica',
      async (p) => {
        await b_('Dettagli')(p);
        await b_('Duplica')(p);
      },
    ],
    [
      'conferma',
      async (p) => {
        await b_('Dettagli')(p);
        await b_('Elimina')(p);
      },
    ],
    ['elimina', b_('Conferma: elimina')],
    ['scegli altra', (p) => p.locator('#pick').selectOption({ index: 0 })],
    [
      'via tutte le sezioni',
      async (p) => {
        await b_('Struttura')(p);
        await b_('Elimina la sezione')(p);
        await b_('Fatto')(p);
      },
    ],
    ['aggiungi da pieno', chip('Chorus AABA')],
    [
      'elimina tutto',
      async (p) => {
        for (let i = 0; i < 2; i++) {
          await b_('Dettagli')(p);
          await b_('Elimina')(p);
          await b_('Conferma: elimina')(p);
        }
      },
    ],
  ],
  blocchi: [
    ['blocchi', in_('nav', 'Blocchi')],
    ['tocca', pezzo('Send Out')],
    ['avanti', b_('Sposta avanti')],
    ['togli', b_('Togli')],
    ['aggiungi', chip('Break')],
    [
      'meno',
      async (p) => {
        await pezzo('Break')(p);
        await b_('Un tempo in meno')(p);
      },
    ],
    [
      'non si elimina',
      async (p) => {
        await b_('Dettagli')(p);
        await b_('Elimina')(p);
      },
    ],
    ['chiudi', (p) => p.keyboard.press('Escape')],
    ['nuovo', b_('Nuovo')],
    [
      'salva',
      async (p) => {
        await p.keyboard.type('Finale');
        await p.keyboard.press('Enter');
      },
    ],
    ['riempi', chip('Pull In')],
    ['riempi 2', chip('Send Out')],
    ['trascina', drag('.pezzo', '.pezzo:nth-of-type(2)', 0.9)],
    ['torna', in_('nav', 'Sequenze')],
  ],
  passi: [
    ['passi', in_('nav', 'Passi')],
    ['apri', b_('Modifica Cambio Basic')],
    [
      'salva',
      async (p) => {
        await p.locator('[name=durata]').fill('7');
        await p.locator('[name=video]').fill('https://youtu.be/dQw4w9WgXcQ');
        await b_('Salva passo')(p);
      },
    ],
    ['nuovo', b_('Nuovo')],
    [
      'categoria nuova',
      async (p) => {
        await p.locator('[name=nome]').fill('Kick');
        await p.locator('#catSel').selectOption('+');
      },
    ],
    ['manca il nome', b_('Salva passo')],
    [
      'salva nuovo',
      async (p) => {
        await p.locator('[name=catNome]').fill('Charleston');
        await b_('Salva passo')(p);
      },
    ],
    ['filtro', in_('.filtri', 'Charleston')],
    ['tutti', in_('.filtri', 'Tutti')],
    ['cerca', (p) => p.locator('#search').fill('cambio')],
    ['cerca niente', (p) => p.locator('#search').fill('zzz')],
    ['pulisci', (p) => p.locator('#search').fill('')],
    ['gestisci', b_('Gestisci…')],
    [
      'aggiungi categoria',
      async (p) => {
        await p.locator('dialog [name=nome]').fill('Aerials');
        await b_('Aggiungi')(p);
      },
    ],
    [
      'rinomina',
      async (p) => {
        const x = p.getByLabel('Nome della categoria').first();
        await x.fill('Fondamentali');
        await p.keyboard.press('Tab');
      },
    ],
    ['togli categoria', b_('Elimina Aerials')],
    ['chiudi', (p) => p.keyboard.press('Escape')],
    [
      'ripristina',
      async (p) => {
        await b_('Modifica Cambio Basic')(p);
        await b_('Ripristina originale')(p);
      },
    ],
    [
      'elimina',
      async (p) => {
        await b_('Modifica Kick')(p);
        await b_('Elimina')(p);
        await b_('Conferma: elimina')(p);
      },
    ],
    [
      'usato',
      async (p) => {
        await b_('Nuovo')(p);
        await p.locator('[name=nome]').fill('Usato');
        await b_('Salva passo')(p);
      },
    ],
    [
      'in sequenza',
      async (p) => {
        await in_('nav', 'Sequenze')(p);
        await chip('Usato')(p);
      },
    ],
  ],
};

// Differenze note: dietro la finestra Categorie l'elenco si aggiorna subito,
// nell'originale solo alla chiusura. Lì si confronta la finestra, non lo sfondo.
const SOLO_FINESTRA = ['aggiungi categoria', 'rinomina', 'togli categoria'];

// Stesse posizioni e misure di ogni elemento del foglio, ma il browser disegna
// in modo un po' diverso i bordi di alcune lettere (circa 120 pixel).
const SBAVATURE = { 'blocchi 1280 avanti': 1000 };

// Ridisegnati apposta: si aprono, ma non si confrontano.
const CAMBIATI = ['ripasso'];

const leggi = (p, k) =>
  p.evaluate((k) => JSON.parse(localStorage.getItem(k)), k);

for (const [largo, alto] of [
  [390, 844],
  [1280, 900],
])
  for (const [nome, passi] of Object.entries(PERCORSI))
    test(`${nome} ${largo}`, async ({ browser }) => {
      const apri = async (url) => {
        const c = await browser.newContext({
          viewport: { width: largo, height: alto },
          serviceWorkers: 'block',
          reducedMotion: 'reduce',
        });
        await c.route(/google|youtube/, (r) => r.abort());
        // L'app di partenza ha i default di allora.
        await c.route(/base\/(it|en)\.json/, (r) =>
          r.fulfill({
            path: `tests/base/${/en\.json/.test(r.request().url()) ? 'en' : 'it'}.json`,
          }),
        );
        const p = await c.newPage();
        p.errori = [];
        p.on('pageerror', (e) => p.errori.push(String(e)));
        await p.addInitScript(fisso);
        await p.goto(url);
        await p.addStyleTag({ content: COME_PRIMA });
        await p.evaluate(() => document.fonts.ready);
        return p;
      };
      const [v, n] = await Promise.all([apri(a.url), apri(`${b.url}/lindy/`)]);
      const diversi = [];
      for (const [i, [passo, f]] of passi.entries()) {
        for (const [chi, p] of [
          ['originale', v],
          ['nuova', n],
        ])
          await Promise.resolve(f(p)).catch((e) => {
            throw new Error(`${passo}, ${chi}: ${e.message}`);
          });
        if (CAMBIATI.includes(passo)) continue;
        // via dal mouse, e tempo al trascinamento di finire
        await Promise.all([v, n].map((p) => p.mouse.move(1, 1)));
        await Promise.all([v, n].map((p) => p.waitForTimeout(80)));
        const scroll = await Promise.all(
          [v, n].map((p) => p.evaluate(() => Math.round(scrollY))),
        );
        if (Math.abs(scroll[0] - scroll[1]) > 1)
          diversi.push(`${passo}: scorrimento ${scroll}`);
        const [x, y] = (
          await Promise.all(
            [v, n].map((p) =>
              (nome === 'passi' && SOLO_FINESTRA.includes(passo)
                ? p.locator('dialog')
                : p
              ).screenshot({ caret: 'hide' }),
            ),
          )
        ).map((s) => PNG.sync.read(s));
        const d = new PNG({ width: x.width, height: x.height });
        // Accanto a un segno le lettere cadono su frazioni di pixel diverse:
        // quei riquadri si lasciano fuori, tutto il resto deve coincidere.
        const fuori = await n.evaluate(
          (soloFinestra) => {
            const o = soloFinestra
              ? document.querySelector('dialog').getBoundingClientRect()
              : { left: 0, top: 0 };
            return [...document.querySelectorAll('.segno')].map((e) => {
              const r = e.parentElement.getBoundingClientRect();
              return [
                r.left - o.left - 1,
                r.top - o.top - 1,
                r.right - o.left + 1,
                r.bottom - o.top + 1,
              ];
            });
          },
          nome === 'passi' && SOLO_FINESTRA.includes(passo),
        );
        for (const [l, t, r, b] of fuori)
          for (
            let i = Math.max(0, Math.floor(t));
            i < Math.min(x.height, b);
            i++
          )
            for (const im of [x, y])
              im.data.fill(
                0,
                (i * x.width + Math.min(x.width, Math.max(0, Math.floor(l)))) *
                  4,
                (i * x.width + Math.min(x.width, Math.max(0, Math.ceil(r)))) *
                  4,
              );
        const k = pixelmatch(x.data, y.data, d.data, x.width, x.height, {
          threshold: 0.1,
        });
        if (k > (SBAVATURE[`${nome} ${largo} ${passo}`] ?? 0)) {
          diversi.push(`${passo}: ${k} pixel`);
          mkdirSync('e2e/.risultati/diff', { recursive: true });
          for (const [s, im] of [
            ['a', x],
            ['b', y],
            ['d', d],
          ])
            writeFileSync(
              `e2e/.risultati/diff/${nome}-${largo}-${String(i).padStart(2, '0')}-${s}.png`,
              PNG.sync.write(im),
            );
        }
        const [da, db] = await Promise.all([
          leggi(v, 'lindy-hop.data'),
          leggi(n, 'lindy.data'),
        ]);
        if (JSON.stringify(da) !== JSON.stringify(db))
          diversi.push(`${passo}: dati diversi`);
      }
      expect({ diversi, errori: n.errori }).toEqual({
        diversi: [],
        errori: [],
      });
    });
