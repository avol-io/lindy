// Condividi e Carica file: che cosa si esporta, che cosa cambia caricando un
// file, e come si unisce. Senza DOM né traduzioni.
import {
  autoriDi,
  autoriNelFile,
  baseIn,
  contenuto,
  dataDopo,
  frasiDi,
  isDefault,
  KINDS,
  LINDY,
  newId,
  resolve,
  sanitize,
  sonoIo,
  type Autore,
  type Blocco,
  type Categoria,
  type Doc,
  type Lingua,
  type Passo,
  type Sequenza,
  type Tipo,
  type Voce as VoceDiBlocco,
} from './model';

type Elemento = Passo | Blocco | Categoria | Sequenza;
export type Esito = 'nuovo' | 'diverso' | 'uguale';
/** Per un elemento nuovo 'file' vuol dire aggiungerlo e 'mio' lasciarlo fuori. */
export type Scelta = 'mio' | 'file' | 'duplica';

/** Un elemento del file, confrontato con quello dell'utente. */
export interface Voce {
  chiave: string;
  kind: Tipo;
  id: string;
  o: Elemento;
  /** Quello dell'utente, se c'è già. */
  mio?: Elemento;
  /** Come si è riconosciuto `mio`. */
  per?: 'id' | 'nome';
  esito: Esito;
}
export type VoceScelta = Voce & { scelta: Scelta };

export const chiaveDi = (kind: Tipo, id: string) => `${kind}:${id}`;

// ---------- Che cosa serve a che cosa ----------
/** Le chiavi degli elementi che servono a questo. */
function serve(kind: Tipo, o: Elemento): string[] {
  if (kind === 'passi') return [chiaveDi('categorie', (o as Passo).cat)];
  if (kind === 'blocchi')
    return (o as Blocco).items.map((i) => chiaveDi('passi', i.ref));
  if (kind === 'sequenze')
    return frasiDi(o as Sequenza).flatMap((f) =>
      f.items.flatMap((i) => [
        chiaveDi('blocchi', i.ref),
        chiaveDi('passi', i.ref),
      ]),
    );
  return [];
}

/** Elementi non scelti che servono a quelli scelti: chiave → chi ne ha bisogno. */
export function dipendenze(
  doc: Doc,
  scelti: ReadonlySet<string>,
): Map<string, string> {
  const servono = new Map<string, string>();
  // In quest'ordine chi serve viene sempre dopo chi ne ha bisogno.
  for (const kind of ['sequenze', 'blocchi', 'passi'] as const)
    for (const o of doc[kind] as Elemento[]) {
      const chiave = chiaveDi(kind, o.id);
      if (!scelti.has(chiave) && !servono.has(chiave)) continue;
      for (const k of serve(kind, o))
        if (!scelti.has(k) && !servono.has(k)) servono.set(k, o.nome);
    }
  // Un riferimento non dice se è un passo o un blocco: resta ciò che esiste.
  const esistenti = new Set(
    KINDS.flatMap((k) => doc[k].map((x) => chiaveDi(k, x.id))),
  );
  return new Map([...servono].filter(([k]) => esistenti.has(k)));
}

// ---------- Condividi ----------
/**
 * Gli elementi scelti e ciò che serve loro, passi e categorie di base compresi:
 * il file basta a se stesso. Senza `scelti` tutto ciò che si vede nell'app, e
 * può stare in public/base/. Le eliminazioni restano fuori, perché riguardano
 * solo chi le ha fatte; dell'utente ci sono solo nick e codice, negli autori.
 */
export function esporta(
  doc: Doc,
  lingua: Lingua,
  scelti?: ReadonlySet<string>,
): Doc {
  const tutto = resolve(doc, lingua);
  const servono = scelti && dipendenze(tutto, scelti);
  const { io } = doc;
  const firma = (a: Autore): Autore =>
    io && sonoIo(doc, a.cod)
      ? { cod: io.cod, nick: io.nick, quando: a.quando }
      : a;
  const di = (kind: Tipo) =>
    (tutto[kind] as Elemento[])
      .filter((o) => {
        const k = chiaveDi(kind, o.id);
        return !scelti || scelti.has(k) || servono!.has(k);
      })
      .map((o) => ({ ...o, autori: autoriDi(doc, kind, o).map(firma) }));
  return sanitize({
    v: 5,
    passi: di('passi'),
    blocchi: di('blocchi'),
    categorie: di('categorie'),
    sequenze: di('sequenze'),
    tomb: {},
  });
}

// ---------- Carica file ----------
/** Un file scelto dall'utente. Lancia ErroreFormato se non è dell'app. */
export function leggiFile(testo: string): Doc {
  const doc = sanitize(JSON.parse(testo));
  const conAutori = Object.fromEntries(
    KINDS.map((kind) => [
      kind,
      (doc[kind] as Elemento[]).map((o) => ({
        ...o,
        autori: autoriNelFile(kind, o),
      })),
    ]),
  );
  return { ...doc, ...conAutori };
}

const diBase = (kind: Tipo, id: string): Elemento[] =>
  kind === 'passi' || kind === 'categorie'
    ? (['it', 'en'] as const).flatMap((l) =>
        (baseIn(l)[kind] as Elemento[]).filter((x) => x.id === id),
      )
    : [];
/** È un default non modificato, in una qualunque delle lingue. */
const originale = (kind: Tipo, o: Elemento) =>
  diBase(kind, o.id).some((x) => contenuto(x) === contenuto(o));

const semplice = (nome: string) => nome.trim().toLowerCase();

/** Chiave di un elemento → id che prende il suo posto. */
export type Cambi = ReadonlyMap<string, string>;
/** Cambia i riferimenti. Restituisce lo stesso oggetto se non c'è nulla da cambiare. */
export function conRiferimenti<E extends Elemento>(
  kind: Tipo,
  o: E,
  cambi: Cambi,
): E {
  if (!serve(kind, o).some((k) => cambi.has(k))) return o;
  const n = structuredClone(o);
  const aggiorna = (i: VoceDiBlocco) => {
    i.ref =
      (kind === 'sequenze' && cambi.get(chiaveDi('blocchi', i.ref))) ||
      cambi.get(chiaveDi('passi', i.ref)) ||
      i.ref;
  };
  if (kind === 'passi') {
    const p = n as Passo;
    p.cat = cambi.get(chiaveDi('categorie', p.cat)) ?? p.cat;
  } else if (kind === 'blocchi') (n as Blocco).items.forEach(aggiorna);
  else frasiDi(n as Sequenza).forEach((f) => f.items.forEach(aggiorna));
  return n;
}

/**
 * Un elemento si riconosce dall'id, altrimenti dal nome. Le eliminazioni
 * scritte nel file si ignorano: caricarlo non toglie nulla.
 */
export function confronta(doc: Doc, file: Doc, lingua: Lingua): Voce[] {
  const mieiDati = resolve(sanitize(doc), lingua);
  const uguali = new Map<string, string>();
  const trovate = {} as Record<Tipo, Voce[]>;
  // Prima ciò a cui gli altri si riferiscono: un blocco con un passo già
  // presente con un altro id è comunque uguale.
  for (const kind of ['categorie', 'passi', 'blocchi', 'sequenze'] as const) {
    const miei = new Map<string, Elemento>(
      mieiDati[kind].map((x) => [x.id, x]),
    );
    // Con un id ripetuto vale l'ultimo.
    const suoi = new Map<string, Elemento>(file[kind].map((x) => [x.id, x]));
    const liberi = [...miei.values()].filter((x) => !suoi.has(x.id));
    const conNome = (nome: string) => {
      const i = liberi.findIndex(
        (x) => semplice(nome) && semplice(x.nome) === semplice(nome),
      );
      return i < 0 ? undefined : liberi.splice(i, 1)[0];
    };
    trovate[kind] = [...suoi.values()].map((o): Voce => {
      const chiave = chiaveDi(kind, o.id);
      const stesso = miei.get(o.id);
      const mio = stesso ?? conNome(o.nome);
      const voce = { chiave, kind, id: o.id, o };
      if (!mio) return { ...voce, esito: 'nuovo' };
      const per = stesso ? 'id' : 'nome';
      // Per nome contano meno anche maiuscole e spazi.
      const suo = {
        ...conRiferimenti(kind, o, uguali),
        id: mio.id,
        ...(!stesso && { nome: mio.nome }),
      };
      const uguale =
        contenuto(mio) === contenuto(suo) ||
        (originale(kind, mio) && originale(kind, suo));
      if (uguale && !stesso) uguali.set(chiave, mio.id);
      return { ...voce, mio, per, esito: uguale ? 'uguale' : 'diverso' };
    });
  }
  return KINDS.flatMap((kind) => trovate[kind]);
}

/** Stesso id: una versione dello stesso elemento. Solo lo stesso nome: forse un altro. */
export const proposta = (v: Voce): Scelta =>
  v.esito === 'diverso' && v.per === 'nome' ? 'duplica' : 'file';

/**
 * Elementi nuovi che servono a quelli scelti: senza, una sequenza avrebbe passi
 * mancanti. Restituisce chiave → nome di chi ne ha bisogno.
 */
export function necessari(
  voci: Voce[],
  scelta: (v: Voce) => boolean,
): Map<string, string> {
  const nuovi = new Set(
    voci.filter((v) => v.esito === 'nuovo').map((v) => v.chiave),
  );
  const servono = new Map<string, string>();
  // In quest'ordine chi serve viene sempre dopo chi ne ha bisogno.
  for (const kind of ['sequenze', 'blocchi', 'passi'] as const)
    for (const v of voci) {
      if (v.kind !== kind || v.esito === 'uguale') continue;
      if (!scelta(v) && !servono.has(v.chiave)) continue;
      for (const k of serve(v.kind, v.o))
        if (nuovi.has(k) && !servono.has(k)) servono.set(k, v.o.nome);
    }
  return servono;
}

/** "Swing out (Anna)", oppure "Swing out (2)". */
function nomeCopia(doc: Doc, o: Elemento, usati: Set<string>): string {
  const ultimo = o.autori?.at(-1);
  const chi =
    ultimo?.cod === LINDY
      ? 'Lindy Hop'
      : ultimo && !sonoIo(doc, ultimo.cod) && ultimo.nick;
  const conAutore = `${o.nome} (${chi})`;
  if (chi && !usati.has(semplice(conAutore))) return conAutore;
  let n = 2;
  while (usati.has(semplice(`${o.nome} (${n})`))) n++;
  return `${o.nome} (${n})`;
}

/**
 * Unisce le voci secondo la scelta fatta per ognuna: vanno passate tutte, anche
 * quelle uguali, perché dicono a chi si riferiscono blocchi e sequenze del file.
 * Ciò che entra ha la data di adesso: vince anche alla prossima unione con
 * Drive, e ciò che era stato eliminato ritorna.
 *
 * `sostituiti`: elementi dell'utente che ora hanno l'id di quelli del file.
 */
export function applica(
  doc: Doc,
  voci: VoceScelta[],
  adesso: number,
  lingua: Lingua,
): { doc: Doc; sostituiti: Map<string, string> } {
  const n: Doc = { ...doc, tomb: { ...doc.tomb } };
  const entrano = voci.filter(
    (v) => v.esito !== 'uguale' && v.scelta !== 'mio',
  );
  const sostituiti = new Map<string, string>();
  const cambi = new Map<string, string>();
  for (const v of voci) {
    if (!v.mio) continue;
    if (entrano.includes(v)) {
      if (v.scelta === 'duplica') cambi.set(v.chiave, newId(v.kind));
      // Un default non si elimina: tiene il suo id e prende il contenuto.
      else if (isDefault(v.mio.id)) cambi.set(v.chiave, v.mio.id);
      else if (v.per === 'nome')
        sostituiti.set(chiaveDi(v.kind, v.mio.id), v.id);
    } else cambi.set(v.chiave, v.mio.id);
  }

  const mostrati = resolve(doc, lingua);
  for (const kind of KINDS) {
    const usati = new Set(
      [
        ...mostrati[kind],
        ...entrano.filter((v) => v.kind === kind).map((v) => v.o),
      ].map((x) => semplice(x.nome)),
    );
    let lista = n[kind] as Elemento[];
    for (const v of entrano) {
      if (v.kind !== kind) continue;
      const id = cambi.get(v.chiave) ?? v.id;
      const upd = dataDopo(n, kind, id, adesso);
      const o = { ...conRiferimenti(kind, v.o, cambi), id, upd };
      if (v.scelta === 'duplica') {
        o.nome = nomeCopia(doc, v.o, usati);
        usati.add(semplice(o.nome));
      }
      const vecchio = v.scelta === 'file' && v.per === 'nome' && v.mio!.id;
      if (vecchio && vecchio !== id)
        n.tomb[vecchio] = dataDopo(n, kind, vecchio, adesso);
      if (originale(kind, o)) {
        // Torna al default, come "Ripristina originale".
        lista = lista.filter((x) => x.id !== id);
        n.tomb[id] = upd;
        continue;
      }
      const i = lista.findIndex((x) => x.id === (vecchio || id));
      lista = i < 0 ? [...lista, o] : lista.with(i, o);
    }
    // Anche ciò che è dell'utente segue gli elementi sostituiti.
    lista = lista.map((x) => {
      const y = conRiferimenti(kind, x, sostituiti);
      if (y === x) return x;
      const autori = x.upd ? x.autori : autoriDi(doc, kind, x);
      const upd = dataDopo(n, kind, x.id, adesso);
      return { ...y, upd, ...(autori && { autori }) };
    });
    Object.assign(n, { [kind]: lista });
  }
  return { doc: n, sostituiti };
}
