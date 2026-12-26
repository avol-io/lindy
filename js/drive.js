// Accesso a Google e lettura/scrittura del file dell'app su Drive.
// Il permesso drive.file riguarda solo i file creati da questa app, non il resto del Drive.
import { GOOGLE_CLIENT_ID, FILE_NAME } from './config.js';

const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const TOKEN = 'lindy-hop.token', KNOWN = 'lindy-hop.google';

let token = null;
try { token = JSON.parse(sessionStorage.getItem(TOKEN)); } catch { /* storage non disponibile */ }

export const configured = () => !!GOOGLE_CLIENT_ID;
export const connected = () => !!token && token.exp > Date.now();
export const remembered = () => { try { return !!localStorage.getItem(KNOWN); } catch { return false; } };

function setToken(t) {
  token = t;
  try { t ? sessionStorage.setItem(TOKEN, JSON.stringify(t)) : sessionStorage.removeItem(TOKEN); } catch { /* resta in memoria */ }
}

// Va chiamata da un clic, altrimenti il browser blocca la finestra di Google.
export function connect() {
  return new Promise((resolve, reject) => {
    const oauth = window.google?.accounts?.oauth2;
    if (!oauth) return reject({ code: 'offline' });
    oauth.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: SCOPE,
      callback(r) {
        if (r.error) return reject({ code: r.error });
        if (!String(r.scope).split(' ').includes(SCOPE)) return reject({ code: 'scope' });
        setToken({ value: r.access_token, exp: Date.now() + (r.expires_in - 60) * 1000 });
        try { localStorage.setItem(KNOWN, '1'); } catch { /* solo una comodità */ }
        resolve();
      },
      error_callback: e => reject({ code: e.type }),
    }).requestAccessToken({ prompt: remembered() ? '' : 'select_account' });
  });
}

export function disconnect() {
  setToken(null);
  try { localStorage.removeItem(KNOWN); } catch { /* niente da togliere */ }
}

async function api(url, options = {}) {
  if (!connected()) throw { code: 'expired' };
  let r;
  try {
    r = await fetch(url, { ...options, headers: { ...options.headers, Authorization: 'Bearer ' + token.value } });
  } catch { throw { code: 'offline' }; }
  if (r.status === 401) { setToken(null); throw { code: 'expired' }; }
  if (!r.ok) throw { code: 'http', status: r.status, body: await r.text() };
  return r;
}

// Restituisce {id, doc}; entrambi null se il file non esiste ancora.
export async function readRemote() {
  const q = new URLSearchParams({
    q: "appProperties has { key='app' and value='lindy-hop' } and trashed = false",
    orderBy: 'createdTime', fields: 'files(id)', pageSize: '1',
  });
  const id = (await (await api(`${API}?${q}`)).json()).files[0]?.id;
  if (!id) return { id: null, doc: null };
  const text = await (await api(`${API}/${encodeURIComponent(id)}?alt=media`)).text();
  try { return { id, doc: JSON.parse(text) }; } catch { throw { code: 'format' }; }
}

export async function writeRemote(id, doc) {
  const json = JSON.stringify(doc, null, 1);
  if (id) {
    return api(`${UPLOAD}/${encodeURIComponent(id)}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: json });
  }
  const cut = 'lindy' + crypto.randomUUID();
  const meta = JSON.stringify({ name: FILE_NAME, mimeType: 'application/json', appProperties: { app: 'lindy-hop' } });
  const part = s => `--${cut}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${s}\r\n`;
  return api(`${UPLOAD}?uploadType=multipart`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${cut}` }, body: `${part(meta)}${part(json)}--${cut}--` });
}
