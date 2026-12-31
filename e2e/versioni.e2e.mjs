// Le build vere dei due canali, sulla stessa origine come su www.avol.io:
// caricamento, uso senza rete, passaggio da una versione alla successiva.
import { expect, test as base } from '@playwright/test';
import { SITI, VERSIONI } from './build.mjs';
import { servi } from './server.mjs';

const test = base.extend({
  // Un sito per prova: `pubblica(2)` mette online la seconda versione.
  sito: async ({ context }, usa) => {
    let n = 1;
    const server = await servi((path) => `${SITI}/${n}${path}`);
    await context.route(/accounts\.google/, (r) => r.abort());
    await usa({ url: server.url, pubblica: (v) => (n = v) });
    await server.chiudi();
  },
});

/** Apre la pagina e aspetta che il service worker la controlli. */
async function apri(context, url) {
  const p = await context.newPage();
  p.errori = [];
  p.on('pageerror', (e) => p.errori.push(String(e)));
  await p.goto(url);
  await p.evaluate(() => navigator.serviceWorker.ready);
  if (!(await p.evaluate(() => !!navigator.serviceWorker.controller)))
    await p.reload();
  await expect(p.locator('.treno')).toBeVisible();
  return p;
}
const torna = (p) =>
  p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
const versione = async (p) => {
  await p.goto(p.url().split('#')[0] + '#novita');
  return p.locator('main p b').first().innerText();
};
const bottone = (p, name) => p.getByRole('button', { name, exact: true });

for (const [canale, [v1, v2]] of Object.entries(VERSIONI)) {
  const beta = canale === 'lindy-beta';
  const nome = beta ? 'Lindy Beta' : 'Lindy Hop';

  test.describe(canale, () => {
    test('identità, chiavi e cache del canale', async ({ context, sito }) => {
      const p = await apri(context, `${sito.url}/${canale}/`);
      await expect(p).toHaveTitle(beta ? 'Lindy Beta' : 'Sequenze Lindy Hop');
      await expect(p.locator('.beta')).toHaveCount(beta ? 1 : 0);
      await expect(p.locator('meta[name=robots]')).toHaveCount(beta ? 1 : 0);
      const m = await p.evaluate(async () =>
        (await fetch(document.querySelector('link[rel=manifest]').href)).json(),
      );
      const percorso = `/${canale}/`;
      expect([m.id, m.scope, m.start_url]).toEqual(Array(3).fill(percorso));
      expect(
        m.icons.every((i) => i.src.startsWith(beta ? 'icons-beta/' : 'icons/')),
      ).toBe(true);
      for (const i of m.icons)
        expect(
          (await p.request.get(`${sito.url}${percorso}${i.src}`)).status(),
        ).toBe(200);
      const dove = await p.evaluate(async () => ({
        scope: (await navigator.serviceWorker.ready).scope,
        chiavi: Object.keys(localStorage),
        cache: await caches.keys(),
        db: (await indexedDB.databases()).map((d) => d.name),
      }));
      expect(dove.scope).toBe(sito.url + percorso);
      expect(dove.db).toEqual([]);
      expect(dove.cache.length).toBeGreaterThan(0);
      for (const k of [...dove.chiavi, ...dove.cache])
        expect(k.startsWith(`${canale}.`), k).toBe(true);
      expect(p.errori).toEqual([]);
    });

    test('funziona senza rete', async ({ context, sito }) => {
      const p = await apri(context, `${sito.url}/${canale}/`);
      await context.setOffline(true);
      await p.reload();
      await expect(p.locator('.treno')).toBeVisible();
      await expect
        .poll(() => p.evaluate(() => document.fonts.check('16px Outfit')))
        .toBe(true);
      // Anche le modifiche restano.
      const pezzi = p.locator('.pezzo:not(.segue)');
      const prima = await pezzi.count();
      await p.locator('.chip:not(.tN)').first().click();
      await p.reload();
      await expect(pezzi).toHaveCount(prima + 1);
    });

    test('senza rete ci sono anche i passi di base, nelle due lingue', async ({
      context,
      sito,
    }) => {
      const p = await apri(context, `${sito.url}/${canale}/`);
      await context.setOffline(true);
      await p.goto(p.url().split('#')[0] + '#passi');
      await p.reload();
      await expect(p.getByText('Cambio di posto (Basic)')).toBeVisible();
      await bottone(p, 'Impostazioni').click();
      await p.getByLabel('Lingua').selectOption('en');
      await expect(p.getByText('Change of Places (Basic)')).toBeVisible();
      expect(p.errori).toEqual([]);
    });

    test('la privacy si legge da sola e senza rete', async ({
      context,
      sito,
    }) => {
      const url = `${sito.url}/${canale}/privacy.html`;
      const p = await context.newPage();
      await p.goto(url);
      const titolo = p.getByRole('heading', { name: 'Informativa sulla' });
      await expect(titolo).toBeVisible();
      await expect(p.locator('#root')).toHaveCount(0);
      await apri(context, `${sito.url}/${canale}/`);
      await context.setOffline(true);
      await p.reload();
      await expect(titolo).toBeVisible();
    });

    test('se la base non si carica si può riprovare', async ({
      context,
      sito,
    }) => {
      const p = await context.newPage();
      await context.route(/base\/it\.json/, (r) => r.abort());
      await p.goto(`${sito.url}/${canale}/`);
      await expect(bottone(p, 'Riprova')).toBeVisible();
      await context.unroute(/base\/it\.json/);
      await bottone(p, 'Riprova').click();
      await expect(p.locator('.treno')).toBeVisible();
    });

    test('Condividi, poi Carica file', async ({ context, sito }) => {
      const p = await apri(context, `${sito.url}/${canale}/`);
      const pezzi = p.locator('.pezzo:not(.segue)');
      const prima = await pezzi.count();
      await bottone(p, 'Impostazioni').click();
      await p
        .getByRole('dialog')
        .getByText('Condividi', { exact: true })
        .click();
      await p.screenshot({ path: `e2e/.risultati/condividi-${canale}.png` });
      const [scaricato] = await Promise.all([
        p.waitForEvent('download'),
        bottone(p, 'Scarica file').click(),
      ]);
      expect(scaricato.suggestedFilename()).toMatch(
        /^Lindy (Hop|Beta) - \d{4}-\d\d-\d\d\.json$/,
      );
      const file = await scaricato.path();
      await bottone(p, 'Impostazioni').click();
      const carica = async () => {
        const [scelta] = await Promise.all([
          p.waitForEvent('filechooser'),
          bottone(p, 'Carica file').click(),
        ]);
        await scelta.setFiles(file);
      };
      await carica();
      const d = p.getByRole('dialog', { name: 'Unisci un file' });
      await expect(d.getByText('Hai già tutto')).toBeVisible();
      await bottone(p, 'Annulla').click();

      // Dopo una modifica il file riporta la sequenza di prima.
      await p.locator('.chip:not(.tN)').first().click();
      await expect(pezzi).toHaveCount(prima + 1);
      await bottone(p, 'Impostazioni').click();
      await carica();
      await expect(d.getByLabel('Sequenza lezione')).toHaveValue('file');
      await p.screenshot({ path: `e2e/.risultati/anteprima-${canale}.png` });
      await bottone(p, 'Unisci (1)').click();
      await expect(d).toHaveCount(0);
      await expect(pezzi).toHaveCount(prima);
      expect(p.errori).toEqual([]);
    });

    test('annuncia la versione nuova, poi banner, poi installa', async ({
      context,
      sito,
    }) => {
      const p = await apri(context, `${sito.url}/${canale}/`);
      await expect(p.getByRole('dialog')).toHaveCount(0);
      sito.pubblica(2);
      await torna(p);
      const d = p.getByRole('dialog', { name: `${nome} ${v2} è pronta` });
      await expect(d).toBeVisible();
      await expect(d.getByText(`Voce ${v2}`)).toBeVisible();
      await expect(d.getByText(`Voce ${v1}`)).toHaveCount(0);
      await bottone(p, 'Più tardi').click();
      await expect(d).toHaveCount(0);
      await expect(p.getByText(`È pronta la versione ${v2}.`)).toBeVisible();
      await Promise.all([
        p.waitForEvent('load'),
        bottone(p, 'Installa ora').click(),
      ]);
      expect(await versione(p)).toBe(v2);
      await expect(p.getByRole('dialog')).toHaveCount(0);
      await expect(bottone(p, 'Installa ora')).toHaveCount(0);
      expect(p.errori).toEqual([]);
    });

    test('installata da sola alla riapertura, mostra le novità perse', async ({
      context,
      sito,
    }) => {
      let p = await apri(context, `${sito.url}/${canale}/`);
      sito.pubblica(2);
      await torna(p);
      await expect(p.getByRole('dialog')).toBeVisible();
      await p.close();
      // Chiusa l'ultima scheda, il browser attiva da solo la versione nuova.
      p = await context.newPage();
      const d = p.getByRole('dialog', { name: `Ora hai ${nome} ${v2}` });
      await expect(async () => {
        await p.goto(`${sito.url}/${canale}/`);
        await expect(d).toBeVisible({ timeout: 1000 });
      }).toPass();
      await expect(d.getByText(`Voce ${v2}`)).toBeVisible();
      await bottone(p, 'Ho capito').click();
      await p.reload();
      await expect(p.locator('.treno')).toBeVisible();
      await expect(p.getByRole('dialog')).toHaveCount(0);
    });

    test('due schede: quella con modifiche in corso non si ricarica', async ({
      context,
      sito,
    }) => {
      const url = `${sito.url}/${canale}/`;
      const a = await apri(context, url);
      const b = await apri(context, url);
      await bottone(b, 'Dettagli').click();
      await b.getByLabel('Brano', { exact: true }).fill('Shiny Stockings');
      let ricaricata = false;
      b.on('load', () => (ricaricata = true));
      sito.pubblica(2);
      await torna(a);
      await expect(bottone(a, 'Installa ora')).toBeVisible();
      await expect(b.getByRole('dialog', { name: /è pronta/ })).toHaveCount(0);
      await Promise.all([
        a.waitForEvent('load'),
        bottone(a, 'Installa ora').click(),
      ]);
      await b.waitForTimeout(500);
      expect(ricaricata).toBe(false);
      await expect(b.getByLabel('Brano', { exact: true })).toHaveValue(
        'Shiny Stockings',
      );
      await Promise.all([b.waitForEvent('load'), bottone(b, 'Salva').click()]);
      await expect(b.getByText('Shiny Stockings')).toBeVisible();
      expect(await versione(b)).toBe(v2);
    });
  });
}

test('alla prima visita, prima di ricaricare, si può già installare', async ({
  context,
  sito,
}) => {
  const p = await context.newPage();
  await p.goto(`${sito.url}/lindy/`);
  await p.evaluate(() => navigator.serviceWorker.ready);
  expect(await p.evaluate(() => !!navigator.serviceWorker.controller)).toBe(
    false,
  );
  sito.pubblica(2);
  await torna(p);
  await Promise.all([
    p.waitForEvent('load'),
    bottone(p, 'Installa ora').click(),
  ]);
  expect(await versione(p)).toBe('v1.1.0');
});

test('aggiornare un canale non tocca l’altro né le altre app', async ({
  context,
  sito,
}) => {
  const prod = await apri(context, `${sito.url}/lindy/`);
  const beta = await apri(context, `${sito.url}/lindy-beta/`);
  await prod.evaluate(async () => {
    localStorage.setItem('spoticast.settings', 'x');
    await (
      await caches.open('workbox-precache-v2-/spoticast/')
    ).put('/x', new Response('x'));
  });
  const foto = () =>
    prod.evaluate(async () => ({
      chiavi: Object.entries(localStorage)
        .filter(([k]) => !k.startsWith('lindy-beta.'))
        .sort(),
      cache: (await caches.keys())
        .filter((k) => !k.startsWith('lindy-beta.'))
        .sort(),
    }));
  const prima = await foto();
  sito.pubblica(2);
  await torna(beta);
  await Promise.all([
    beta.waitForEvent('load'),
    bottone(beta, 'Installa ora').click(),
  ]);
  expect(await versione(beta)).toBe('v1.0.0-beta.2');
  const dopo = await foto();
  expect(dopo.chiavi).toEqual(prima.chiavi);
  // La produzione può aggiungerne di sue, ma non ne sparisce nessuna.
  expect(dopo.cache).toEqual(expect.arrayContaining(prima.cache));
  expect(prima.cache.some((k) => k.startsWith('lindy.'))).toBe(true);
});
