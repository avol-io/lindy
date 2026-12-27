// Piccole funzioni condivise dalle viste.
import { NOTA, type Db } from './model';

/** Unisce i nomi di classe, saltando quelli vuoti. */
export const cx = (...c: (string | false | null | undefined)[]) =>
  c.filter(Boolean).join(' ') || undefined;

export const minuti = (beats: number, bpm: number) => {
  const s = Math.round((beats / bpm) * 60);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// Da un link YouTube a {id, inizio}, oppure null. Accetta watch, youtu.be, shorts, live, embed.
export function youtube(link: string): { id: string; inizio: number } | null {
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(link) ? link : 'https://' + link);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  const parti = u.pathname.split('/').filter(Boolean);
  let id: string | null | undefined;
  if (host === 'youtu.be') id = parti[0];
  else if (['youtube.com', 'youtube-nocookie.com'].includes(host)) {
    if (parti[0] === 'watch') id = u.searchParams.get('v');
    else if (['shorts', 'live', 'embed'].includes(parti[0])) id = parti[1];
  }
  if (!id || !/^[\w-]{11}$/.test(id)) return null;
  const t = (
    u.searchParams.get('t') ||
    u.searchParams.get('start') ||
    ''
  ).match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
  return {
    id,
    inizio: t
      ? (Number(t[1]) || 0) * 3600 +
        (Number(t[2]) || 0) * 60 +
        (Number(t[3]) || 0)
      : 0,
  };
}

// Colore: blocchi e categorie di default fissi, le altre a rotazione.
export function tinta(db: Db, id: string) {
  if (id === 'blocchi') return 'tB';
  if (id === NOTA) return 'tN';
  const i = db.categorie.findIndex((c) => c.id === id);
  return i < 0 ? 'tX' : i < 2 ? 't' + i : 't' + (2 + ((i - 2) % 4));
}
