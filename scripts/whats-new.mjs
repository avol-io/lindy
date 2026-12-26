// Le novità: trasforma whats-new.json (scritto a mano, voci recenti in cima)
// nel file servito accanto all'app, con le voci raggruppate per versione.
//
// Nessuno scrive numeri di versione: una voce appartiene al primo tag del
// canale il cui whats-new.json contiene il suo id (beta: vX.Y.Z-beta.N;
// produzione: vX.Y.Z). Ciò che nessun tag ha ancora va nella versione in
// compilazione. Adattato da Spoticast.
import { execFileSync } from 'node:child_process';

export const SOURCE = 'whats-new.json';
const TYPES = ['new', 'improved', 'fixed'];
const LANGUAGES = ['en', 'it'];
const BETA_TAG = /^v(\d+)\.(\d+)\.(\d+)-beta\.(\d+)$/;
const STABLE_TAG = /^v(\d+)\.(\d+)\.(\d+)$/;

/**
 * Controlla le voci: id unici, tipo noto, testo in ogni lingua. Se il file è
 * sbagliato si ferma la compilazione, non l'app.
 */
export function validate(entries) {
  if (!Array.isArray(entries)) throw new Error(`${SOURCE}: expected an array`);
  const ids = new Set();
  for (const entry of entries) {
    const where = `${SOURCE}: entry ${JSON.stringify(entry?.id)}`;
    if (typeof entry?.id !== 'string' || !entry.id)
      throw new Error(`${where}: missing id`);
    if (ids.has(entry.id)) throw new Error(`${where}: duplicate id`);
    ids.add(entry.id);
    if (!TYPES.includes(entry.type))
      throw new Error(`${where}: type must be one of ${TYPES.join(', ')}`);
    for (const language of LANGUAGES)
      if (typeof entry[language] !== 'string' || !entry[language].trim())
        throw new Error(`${where}: missing "${language}" text`);
  }
  return entries;
}

/** I tag del canale, dal più vecchio. */
export function channelTags(tags, channel) {
  const pattern = channel === 'beta' ? BETA_TAG : STABLE_TAG;
  const key = (tag) => tag.match(pattern).slice(1).map(Number);
  return tags
    .filter((tag) => pattern.test(tag))
    .sort((a, b) => {
      const [ka, kb] = [key(a), key(b)];
      const i = ka.findIndex((n, j) => n !== kb[j]);
      return i < 0 ? 0 : ka[i] - kb[i];
    });
}

/**
 * Raggruppa le voci per versione, dalla più recente.
 *
 * - `tagged`: i tag del canale, dal più vecchio, con data e id contenuti nel
 *   loro whats-new.json.
 * - `current`: la versione in compilazione e la sua data; raccoglie ciò che
 *   nessun tag contiene (può essere essa stessa il tag più recente).
 */
export function groupByVersion(entries, { channel, tagged, current }) {
  const versions = new Map(
    [...tagged, current].map(({ version, date }) => [
      version,
      { version, date, changes: [] },
    ]),
  );
  for (const entry of entries) {
    if (entry.beta && channel !== 'beta') continue;
    const version =
      tagged.find((tag) => tag.ids.has(entry.id))?.version ?? current.version;
    versions.get(version).changes.push({
      type: entry.type,
      en: entry.en,
      it: entry.it,
    });
  }
  const order = channelTags([...versions.keys()], channel);
  const rank = (version) => {
    const i = order.indexOf(version);
    // La build locale (es. v1.0.0-beta.13-2-gabc1234) viene dopo ogni tag.
    return i < 0 ? Infinity : i;
  };
  return [...versions.values()]
    .filter((v) => v.changes.length > 0)
    .sort((a, b) => rank(b.version) - rank(a.version));
}

function git(...args) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
}

/** Gli id di whats-new.json a un certo tag (nessuno se il file non c'era). */
function idsAt(tag) {
  try {
    const entries = JSON.parse(git('show', `${tag}:${SOURCE}`));
    return new Set(Array.isArray(entries) ? entries.map((e) => e?.id) : []);
  } catch {
    return new Set();
  }
}

/**
 * Il file da servire, dal file di lavoro e dai tag. Senza tag (checkout
 * parziale) finisce tutto nella versione in compilazione.
 */
export function buildWhatsNew(entries, { channel, version, date }) {
  let tags = [];
  try {
    tags = channelTags(git('tag', '-l', 'v*').split('\n'), channel);
  } catch {
    // Non è un repo git.
  }
  const tagged = tags.map((tag) => ({
    version: tag,
    date: git('log', '-1', '--format=%cI', tag),
    ids: idsAt(tag),
  }));
  return groupByVersion(validate(entries), {
    channel,
    tagged,
    current: { version, date },
  });
}
