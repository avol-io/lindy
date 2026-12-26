// Scarica la configurazione di base da public/base/. Va fatto prima di caricare
// app/stato.ts, che legge i dati appena importato.
import { impostaBase, type Lingua } from './model';

async function leggi(lingua: Lingua): Promise<unknown> {
  const r = await fetch(`${import.meta.env.BASE_URL}base/${lingua}.json`);
  if (!r.ok) throw new Error(`base/${lingua}.json: ${r.status}`);
  return r.json();
}

/** Tutte e due le lingue: si può cambiare lingua anche senza rete. */
export async function caricaBase() {
  const [it, en] = await Promise.all([leggi('it'), leggi('en')]);
  impostaBase({ it, en });
}
