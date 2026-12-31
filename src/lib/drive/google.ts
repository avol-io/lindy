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
const ABOUT = 'https://www.googleapis.com/drive/v3/about';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const TOKEN = chiave('token');
// L'email dell'account, o '1' se non si conosce: c'è finché non si preme "Esci".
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
            login_hint?: string;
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

// Resta sul dispositivo anche chiudendo l'app. Vale circa un'ora e solo per i
// file dell'app; senza un server Google non dà un accesso più lungo.
function leggiToken(): Token | null {
  try {
    return JSON.parse(localStorage.getItem(TOKEN) ?? 'null');
  } catch {
    return null; // storage non disponibile
  }
}
let token = leggiToken();
// Accesso, rinnovo o uscita in un'altra scheda. `key` è null se si svuota tutto.
addEventListener('storage', (e) => {
  if (e.key === TOKEN || e.key === null) token = leggiToken();
});

export const connected = () => !!token && token.exp > Date.now();
function noto(): string | null {
  try {
    return localStorage.getItem(KNOWN);
  } catch {
    return null;
  }
}
function ricorda(chi: string) {
  try {
    localStorage.setItem(KNOWN, chi);
  } catch {
    /* solo una comodità */
  }
}
export const remembered = () => !!noto();
/** Lo script di Google è caricato e c'è rete. */
export const raggiungibile = () =>
  navigator.onLine && !!window.google?.accounts?.oauth2;

function setToken(t: Token | null) {
  token = t;
  try {
    if (t) localStorage.setItem(TOKEN, JSON.stringify(t));
    else localStorage.removeItem(TOKEN);
  } catch {
    /* resta in memoria */
  }
}

export async function emailAccount(): Promise<string> {
  const r = await api(`${ABOUT}?fields=user(emailAddress)`);
  return (await r.json()).user?.emailAddress ?? '';
}
// Con l'email Google non chiede quale account usare.
async function leggiEmail() {
  if (noto() !== '1') return;
  try {
    const email = await emailAccount();
    if (email && remembered()) ricorda(email);
  } catch {
    /* solo una comodità */
  }
}

let inCorso: { da: number; esito: Promise<void> } | null = null;
/**
 * Va chiamata da un clic, altrimenti il browser blocca la finestra di Google.
 * Due richieste nello stesso clic (rinnovo e pulsante) aprono una sola finestra.
 */
export function connect(): Promise<void> {
  if (inCorso && Date.now() - inCorso.da < 1000) return inCorso.esito;
  const questa = { da: Date.now(), esito: chiedi() };
  inCorso = questa;
  const finita = () => {
    if (inCorso === questa) inCorso = null;
  };
  questa.esito.then(finita, finita);
  return questa.esito;
}
function chiedi(): Promise<void> {
  const chi = noto();
  return new Promise((resolve, reject) => {
    const oauth = window.google?.accounts?.oauth2;
    if (!oauth) return reject(new ErroreDrive('offline'));
    oauth
      .initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: SCOPE,
        ...(chi?.includes('@') && { login_hint: chi }),
        callback(r) {
          if (r.error) return reject(new ErroreDrive(r.error));
          if (!String(r.scope).split(' ').includes(SCOPE))
            return reject(new ErroreDrive('scope'));
          setToken({
            value: r.access_token,
            exp: Date.now() + (r.expires_in - 60) * 1000,
          });
          if (!remembered()) ricorda('1');
          resolve();
          void leggiEmail();
        },
        error_callback: (e) => reject(new ErroreDrive(e.type)),
      })
      .requestAccessToken({ prompt: chi ? '' : 'select_account' });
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
  await creaFile(file, { app }, json);
}

/** Restituisce l'id del file creato. */
async function creaFile(
  name: string,
  appProperties: Record<string, string>,
  json: string,
): Promise<string> {
  const cut = 'lindy' + crypto.randomUUID();
  const meta = JSON.stringify({
    name,
    mimeType: 'application/json',
    appProperties,
  });
  const part = (s: string) =>
    `--${cut}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${s}\r\n`;
  const r = await api(`${UPLOAD}?uploadType=multipart&fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${cut}` },
    body: `${part(meta)}${part(json)}--${cut}--`,
  });
  return (await r.json()).id;
}

/**
 * Crea un file nel Drive dell'utente e lo fa leggere a `email`, che Google
 * avvisa. La proprietà non è `app`: trovaFile() non deve scambiarlo per i dati.
 */
export async function creaECondividi(
  nome: string,
  dati: unknown,
  email: string,
) {
  const id = await creaFile(
    nome,
    { invio: CANALE.drive.app },
    JSON.stringify(dati, null, 1),
  );
  const file = `${API}/${encodeURIComponent(id)}`;
  try {
    await api(`${file}/permissions?sendNotificationEmail=true`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'user',
        role: 'reader',
        emailAddress: email,
      }),
    });
  } catch (e) {
    // Meglio nessun file che uno mai arrivato, o arrivato senza saperlo.
    await api(file, { method: 'DELETE' }).catch(() => undefined);
    throw e;
  }
}
