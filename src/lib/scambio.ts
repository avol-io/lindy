// Condividi e Carica file: che cosa si esporta, che cosa cambia caricando un
// file, e come si unisce. Senza DOM né traduzioni.
import {
  baseIn,
  dataDopo,
  frasiDi,
  KINDS,
  resolve,
  sanitize,
  text,
  type Blocco,
  type Categoria,
  type Doc,
  type Lingua,
  type Passo,
  type Sequenza,
  type Tipo,
} from './model';

type Elemento = Passo | Blocco | Categoria | Sequenza;
export type Esito = 'nuovo' | 'diverso' | 'uguale';

/** Un elemento del file, confrontato con quello dell'utente. */
export interface Voce {
  chiave: string;
  kind: Tipo;
  id: string;
  o: Elemento;
  /** Quello dell'utente, se c'è già. */
  mio?: Elemento;
  esito: Esito;
}

/**
 * Tutto ciò che si vede nell'app, passi e categorie di base compresi: il file
 * basta a se stesso e può stare in public/base/. Le eliminazioni restano fuori,
 * perché riguardano solo chi le ha fatte.
 */
export const esporta = (doc: Doc, lingua: Lingua): Doc =>
  sanitize({ ...resolve(doc, lingua), tomb: {} });

const contenuto = (o: Elemento) => text({ ...o, upd: 0 });
const diBase = (kind: Tipo, id: string): Elemento[] =>
  kind === 'passi' || kind === 'categorie'
    ? (['it', 'en'] as const).flatMap((l) =>
        (baseIn(l)[kind] as Elemento[]).filter((x) => x.id === id),
      )
    : [];
/** È un default non modificato, in una qualunque delle lingue. */
const originale = (kind: Tipo, o: Elemento) =>
  diBase(kind, o.id).some((x) => contenuto(x) === contenuto(o));

/** Le eliminazioni scritte nel file si ignorano: caricarlo non toglie nulla. */
export function confronta(doc: Doc, file: Doc, lingua: Lingua): Voce[] {
  const mieiDati = resolve(sanitize(doc), lingua);
  return KINDS.flatMap((kind) => {
    const miei = new Map<string, Elemento>(
      mieiDati[kind].map((x) => [x.id, x]),
    );
    // Con un id ripetuto vale l'ultimo.
    const suoi = new Map<string, Elemento>(file[kind].map((x) => [x.id, x]));
    return [...suoi.values()].map((o): Voce => {
      const mio = miei.get(o.id);
      const uguale =
        mio &&
        (contenuto(mio) === contenuto(o) ||
          (originale(kind, mio) && originale(kind, o)));
      return {
        chiave: `${kind}:${o.id}`,
        kind,
        id: o.id,
        o,
        mio,
        esito: !mio ? 'nuovo' : uguale ? 'uguale' : 'diverso',
      };
    });
  });
}

/** Le chiavi degli elementi che servono a questo. */
function serve({ kind, o }: Voce): string[] {
  if (kind === 'passi') return [`categorie:${(o as Passo).cat}`];
  if (kind === 'blocchi')
    return (o as Blocco).items.map((i) => `passi:${i.ref}`);
  if (kind === 'sequenze')
    return frasiDi(o as Sequenza).flatMap((f) =>
      f.items.flatMap((i) => [`blocchi:${i.ref}`, `passi:${i.ref}`]),
    );
  return [];
}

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
      for (const k of serve(v))
        if (nuovi.has(k) && !servono.has(k)) servono.set(k, v.o.nome);
    }
  return servono;
}

/**
 * Mette nel documento le voci scelte. Hanno la data di adesso: vincono anche
 * alla prossima unione con Drive, e ciò che era stato eliminato ritorna.
 */
export function applica(doc: Doc, voci: Voce[], adesso: number): Doc {
  const n: Doc = { ...doc, tomb: { ...doc.tomb } };
  for (const { kind, id, o } of voci) {
    const upd = dataDopo(n, kind, id, adesso);
    const lista = n[kind] as Elemento[];
    let nuova: Elemento[];
    if (originale(kind, o)) {
      // Torna al default, come "Ripristina originale".
      nuova = lista.filter((x) => x.id !== id);
      n.tomb[id] = upd;
    } else if (lista.some((x) => x.id === id))
      nuova = lista.map((x) => (x.id === id ? { ...o, upd } : x));
    else nuova = [...lista, { ...o, upd }];
    Object.assign(n, { [kind]: nuova });
  }
  return n;
}
