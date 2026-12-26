// Compila due versioni di ogni canale in e2e/.risultati/siti/<n>/<canale>/.
import { execFileSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';

export const SITI = 'e2e/.risultati/siti';
export const VERSIONI = {
  lindy: ['v1.0.0', 'v1.1.0'],
  'lindy-beta': ['v1.0.0-beta.1', 'v1.0.0-beta.2'],
};

export default function compila() {
  rmSync(SITI, { recursive: true, force: true });
  // In fila: Vite non accetta due build insieme nello stesso progetto.
  for (const [canale, versioni] of Object.entries(VERSIONI))
    versioni.forEach((APP_VERSION, i) => {
      const dir = `${SITI}/${i + 1}/${canale}`;
      execFileSync('npx', ['vite', 'build', '--outDir', dir], {
        env: {
          ...process.env,
          APP_VERSION,
          VITE_CHANNEL: canale === 'lindy' ? 'production' : 'beta',
        },
      });
      // Una voce per versione, così si vede quali novità compaiono.
      const novita = versioni.slice(0, i + 1).map((version) => ({
        version,
        changes: [
          { type: 'new', it: `Voce ${version}`, en: `Entry ${version}` },
        ],
      }));
      writeFileSync(`${dir}/whats-new.json`, JSON.stringify(novita.reverse()));
    });
}
