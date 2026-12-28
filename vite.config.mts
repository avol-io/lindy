/// <reference types='vitest/config' />
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { buildWhatsNew, SOURCE as WHATS_NEW } from './scripts/whats-new.mjs';
import { CANALI, type Canale, type DatiCanale } from './src/lib/canale.ts';

export interface BuildInfo {
  version: string;
  sha: string;
  date: string;
  channel: Canale;
  /** Pagina GitHub della versione, passata dai workflow. */
  releaseUrl?: string;
}

function git(...args: string[]): string | undefined {
  try {
    return execFileSync('git', args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return undefined;
  }
}

/**
 * version.json e whats-new.json accanto all'app: descrivono ciò che è
 * pubblicato, anche a una versione più vecchia ancora aperta. In sviluppo le
 * novità si calcolano a ogni richiesta.
 */
function fileDiVersione(info: BuildInfo, base: string): Plugin[] {
  let dir = '';
  const json = (dati: unknown) => `${JSON.stringify(dati, null, 2)}\n`;
  const novita = () =>
    json(
      buildWhatsNew(
        JSON.parse(
          readFileSync(resolve(import.meta.dirname, WHATS_NEW), 'utf8'),
        ),
        info,
      ),
    );
  return [
    {
      name: 'lindy:versione',
      apply: 'build',
      configResolved({ root, build }) {
        dir = resolve(root, build.outDir);
      },
      closeBundle() {
        writeFileSync(resolve(dir, 'version.json'), json(info));
        writeFileSync(resolve(dir, 'whats-new.json'), novita());
      },
    },
    {
      name: 'lindy:novita-dev',
      apply: 'serve',
      configureServer(server) {
        server.middlewares.use(`${base}whats-new.json`, (_req, res) => {
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-cache');
          res.end(novita());
        });
      },
    },
  ];
}

/** Titolo, icone e chiavi del canale in index.html e privacy.html. */
function identita(canale: DatiCanale, beta: boolean): Plugin {
  return {
    name: 'lindy:identita',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) =>
        html
          .replaceAll('%NOME%', canale.nome)
          .replaceAll('%ICONE%', canale.icone)
          .replaceAll('%PREFISSO%', canale.prefisso)
          .replace(
            '<!-- robots -->',
            // Pages non può mandare l'intestazione X-Robots-Tag.
            beta ? '<meta name="robots" content="noindex, nofollow" />' : '',
          ),
    },
  };
}

export default defineConfig(({ command, mode, isPreview }) => {
  // In sviluppo si lavora sulla beta, così non si toccano i dati veri su Drive.
  const sviluppo = command === 'serve' && mode !== 'test' && !isPreview;
  const channel: Canale =
    (process.env.VITE_CHANNEL || (sviluppo ? 'beta' : 'production')) === 'beta'
      ? 'beta'
      : 'production';
  const canale = CANALI[channel];
  const { base } = canale;
  // Una cartella per canale, con lo stesso percorso che ha su www.avol.io.
  const outDir = `dist${base}`;
  const info: BuildInfo = {
    version: process.env.APP_VERSION || git('describe', '--tags') || 'dev',
    sha: git('rev-parse', '--short', 'HEAD') ?? 'dev',
    date: new Date().toISOString(),
    channel,
    releaseUrl: process.env.APP_RELEASE_URL || undefined,
  };

  return {
    base,
    define: { __APP_BUILD__: JSON.stringify(info) },
    // Google accetta l'accesso solo da http://localhost:5173.
    server: { port: 5173, strictPort: true },
    preview: { port: 5173, strictPort: true },
    build: {
      outDir,
      emptyOutDir: true,
      // privacy.html è una pagina a sé: si legge anche senza caricare l'app.
      rollupOptions: { input: ['index.html', 'privacy.html'] },
    },
    plugins: [
      react(),
      tailwindcss(),
      identita(canale, channel === 'beta'),
      VitePWA({
        // La versione nuova resta in attesa: la installa src/lib/pwa/update.ts.
        registerType: 'prompt',
        injectRegister: false,
        manifest: {
          id: base,
          start_url: base,
          scope: base,
          name: canale.nome,
          short_name: canale.nomeBreve,
          lang: 'it',
          display: 'standalone',
          background_color: '#fffaf5',
          theme_color: '#fffaf5',
          icons: [
            {
              src: `${canale.icone}icon.svg`,
              sizes: 'any',
              type: 'image/svg+xml',
            },
            {
              src: `${canale.icone}icon-192.png`,
              sizes: '192x192',
              type: 'image/png',
            },
            {
              src: `${canale.icone}icon-512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any maskable',
            },
          ],
        },
        workbox: {
          cacheId: `${canale.prefisso}app`,
          globPatterns: [
            '**/*.{js,css,html,woff2}',
            'base/*.json',
            `${canale.icone}*`,
          ],
          navigateFallback: 'index.html',
          runtimeCaching: [
            {
              // Prima la rete: mostra anche le novità della versione in attesa.
              // Niente `expiration`: userebbe un database IndexedDB dal nome
              // fisso, in comune con le altre app della stessa origine.
              urlPattern: /\/whats-new\.json$/,
              handler: 'NetworkFirst',
              options: { cacheName: `${canale.prefisso}novita` },
            },
          ],
        },
      }),
      fileDiVersione(info, base),
    ],
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./src/test-setup.ts'],
      include: ['{src,tests}/**/*.spec.{ts,tsx,mjs}'],
    },
  };
});
