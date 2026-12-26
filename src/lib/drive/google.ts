// Accesso a Google e lettura/scrittura del file dell'app su Drive.
// Il permesso drive.file riguarda solo i file creati da questa app, non il resto del Drive.
import { CANALE, chiave } from '../build-info';
import { CANALI } from '../canale';
import type { Doc } from '../model';

// Client ID OAuth di tipo "Applicazione web", creato in Google Cloud.
// Non è un segreto: può stare in un sito pubblico. Non mettere mai qui il client secret.
const GOOGLE_CLIENT_ID =
  '670052095375-jeovbev6r3uofhhhj56hve0edoobq043.apps.googleusercontent.com';

const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const TOKEN = chiave('token');
const KNOWN = chiave('google');

interface Token {
  value: string;
  exp: number;
}
interface RispostaToken {
  error?: string;
  scope?: string;
  access_token: string;
  expires_in: number;
}
declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient(o: {
            client_id: string;
            scope: string;
            callback(r: RispostaToken): void;
            error_callback(e: { type: string }): void;
          }): { requestAccessToken(o: { prompt: string }): void };
        };
      };
    };
  }
}

export class ErroreDrive extends Error {
  constructor(
    public code: string,
    dettaglio = '',
  ) {
    super(`Drive: ${code} ${dettaglio}`.trim());
  }
}

let token: Token | null = null;
try {
  token = JSON.parse(sessionStorage.getItem(TOKEN) ?? 'null');
} catch {
  /* storage non disponibile */
}

export const connected = () => !!token && token.exp > Date.now();
export const remembered = () => {
  try {
    return !!localStorage.getItem(KNOWN);
  } catch {
    return false;
  }
};

function setToken(t: Token | null) {
  token = t;
  try {
    if (t) sessionStorage.setItem(TOKEN, JSON.stringify(t));
    else sessionStorage.removeItem(TOKEN);
  } catch {
    /* resta in memoria */
  }
}

// Va chiamata da un clic, altrimenti il browser blocca la finestra di Google.
export function connect(): Promise<void> {
  return new Promise((resolve, reject) => {
    const oauth = window.google?.accounts?.oauth2;
    if (!oauth) return reject(new ErroreDrive('offline'));
    oauth
      .initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: SCOPE,
        callback(r) {
          if (r.error) return reject(new ErroreDrive(r.error));
          if (!String(r.scope).split(' ').includes(SCOPE))
            return reject(new ErroreDrive('scope'));
          setToken({
            value: r.access_token,
            exp: Date.now() + (r.expires_in - 60) * 1000,
          });
          try {
            localStorage.setItem(KNOWN, '1');
          } catch {
            /* solo una comodità */
          }
          resolve();
        },
        error_callback: (e) => reject(new ErroreDrive(e.type)),
      })
      .requestAccessToken({ prompt: remembered() ? '' : 'select_account' });
  });
}

export function disconnect() {
  setToken(null);
  try {
    localStorage.removeItem(KNOWN);
  } catch {
    /* niente da togliere */
  }
}

async function api(url: string, options: RequestInit = {}): Promise<Response> {
  if (!token || !connected()) throw new ErroreDrive('expired');
  let r: Response;
  try {
    r = await fetch(url, {
      ...options,
      headers: { ...options.headers, Authorization: 'Bearer ' + token.value },
    });
  } catch {
    throw new ErroreDrive('offline');
  }
  if (r.status === 401) {
    setToken(null);
    throw new ErroreDrive('expired');
  }
  if (!r.ok) throw new ErroreDrive('http', `${r.status} ${await r.text()}`);
  return r;
}

async function trovaFile(app: string): Promise<string | null> {
  const q = new URLSearchParams({
    q: `appProperties has { key='app' and value='${app}' } and trashed = false`,
    orderBy: 'createdTime',
    fields: 'files(id)',
    pageSize: '1',
  });
  return (await (await api(`${API}?${q}`)).json()).files[0]?.id ?? null;
}
async function leggiFile(id: string): Promise<unknown> {
  const testo = await (
    await api(`${API}/${encodeURIComponent(id)}?alt=media`)
  ).text();
  try {
    return JSON.parse(testo);
  } catch {
    throw new ErroreDrive('format');
  }
}

export interface Remoto {
  /** null: il file del canale non esiste ancora. */
  id: string | null;
  doc: unknown;
}

/**
 * Legge il file del canale. Se la beta non ne ha ancora uno, restituisce i
 * dati di produzione senza il loro id: chi scrive crea così un file nuovo e
 * quello di produzione non si tocca.
 */
export async function readRemote(): Promise<Remoto> {
  const id = await trovaFile(CANALE.drive.app);
  if (id) return { id, doc: await leggiFile(id) };
  const produzione = CANALI.production.drive.app;
  if (CANALE.drive.app === produzione) return { id: null, doc: null };
  const altro = await trovaFile(produzione);
  return { id: null, doc: altro ? await leggiFile(altro) : null };
}

export async function writeRemote(id: string | null, doc: Doc) {
  const json = JSON.stringify(doc, null, 1);
  if (id) {
    await api(`${UPLOAD}/${encodeURIComponent(id)}?uploadType=media`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: json,
    });
    return;
  }
  const { app, file } = CANALE.drive;
  const cut = 'lindy' + crypto.randomUUID();
  const meta = JSON.stringify({
    name: file,
    mimeType: 'application/json',
    appProperties: { app },
  });
  const part = (s: string) =>
    `--${cut}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${s}\r\n`;
  await api(`${UPLOAD}?uploadType=multipart`, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${cut}` },
    body: `${part(meta)}${part(json)}--${cut}--`,
  });
}
