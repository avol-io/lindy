// Numero della prossima beta. Lo usa beta.yml:
//   node scripts/next-beta.mjs   → scrive il tag, per esempio v1.3.0-beta.2
//
// Base: la minor dopo l'ultima release (1.0.0 se non ce ne sono), oppure la
// variabile NEXT_VERSION quando è più alta. N conta da 1 per ogni base.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const STABILE = /^v(\d+)\.(\d+)\.(\d+)$/;
const BETA = /^v(\d+\.\d+\.\d+)-beta\.(\d+)$/;

const confronta = (a, b) => {
  const i = a.findIndex((n, j) => n !== b[j]);
  return i < 0 ? 0 : a[i] - b[i];
};

/** `tags`: tutti i tag del repo; `forzata`: NEXT_VERSION, anche vuota. */
export function prossimaBeta(tags, forzata = '') {
  const ultima = tags
    .map((t) => STABILE.exec(t)?.slice(1).map(Number))
    .filter(Boolean)
    .sort(confronta)
    .at(-1);
  let base = ultima ? [ultima[0], ultima[1] + 1, 0] : [1, 0, 0];
  if (forzata) {
    if (!/^\d+\.\d+\.\d+$/.test(forzata))
      throw new Error(`NEXT_VERSION deve essere X.Y.Z, non "${forzata}".`);
    const f = forzata.split('.').map(Number);
    if (confronta(f, base) > 0) base = f;
  }
  const versione = base.join('.');
  const n = tags
    .map((t) => BETA.exec(t))
    .filter((m) => m?.[1] === versione)
    .map((m) => Number(m[2]));
  return `v${versione}-beta.${Math.max(0, ...n) + 1}`;
}

/** Il tag beta più alto già sul commit: un workflow ripetuto lo riusa. */
export function betaDelCommit(tags) {
  return tags
    .filter((t) => BETA.test(t))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .at(-1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const git = (...args) =>
    execFileSync('git', args, { encoding: 'utf8' }).split('\n').filter(Boolean);
  try {
    console.log(
      betaDelCommit(git('tag', '--points-at', 'HEAD')) ??
        prossimaBeta(git('tag', '-l', 'v*'), process.env.NEXT_VERSION),
    );
  } catch (e) {
    console.error(`::error::${e.message}`);
    process.exit(1);
  }
}
