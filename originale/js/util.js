// Piccole funzioni condivise dalle viste.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const tempi = n => `${n} ${n === 1 ? 'tempo' : 'tempi'}`;
export const minuti = (beats, bpm) => { const s = Math.round(beats / bpm * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const catNome = (db, id) => (id === 'blocchi' ? 'Blocchi' : db.categorie.find(c => c.id === id)?.nome || 'Senza categoria');
// Da un link YouTube a {id, inizio}, oppure null. Accetta watch, youtu.be, shorts, live, embed.
export function youtube(link) {
  let u;
  try { u = new URL(/^https?:\/\//i.test(link) ? link : 'https://' + link); } catch { return null; }
  const host = u.hostname.replace(/^(www|m|music)\./, ''), parti = u.pathname.split('/').filter(Boolean);
  const id = host === 'youtu.be' ? parti[0]
    : ['youtube.com', 'youtube-nocookie.com'].includes(host) ? (parti[0] === 'watch' ? u.searchParams.get('v') : ['shorts', 'live', 'embed'].includes(parti[0]) ? parti[1] : null) : null;
  if (!/^[\w-]{11}$/.test(id || '')) return null;
  const t = (u.searchParams.get('t') || u.searchParams.get('start') || '').match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
  return { id, inizio: t ? (+t[1] || 0) * 3600 + (+t[2] || 0) * 60 + (+t[3] || 0) : 0 };
}
// Colore: blocchi e categorie di default fissi, le altre a rotazione.
export function tinta(db, id) {
  if (id === 'blocchi') return 'tB';
  const i = db.categorie.findIndex(c => c.id === id);
  return i < 0 ? 'tX' : i < 2 ? 't' + i : 't' + (2 + (i - 2) % 4);
}
export const tasto = (azione, testo, attr = '', cls = '') => `<button type="button" data-do="${azione}" class="${cls}" ${attr}>${testo}</button>`;
export const campo = (nome, testo, val, attr = '') => `<label>${testo}<input name="${nome}" value="${esc(val)}" autocomplete="off" ${attr}></label>`;
