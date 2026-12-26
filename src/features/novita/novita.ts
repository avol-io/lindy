// Le novità pubblicate accanto all'app (scripts/whats-new.mjs). Da Spoticast.
import { useCallback, useEffect, useState } from 'react';
import { APP_BUILD } from '../../lib/build-info';
import type { Lingua } from '../../lib/model';

export type ChangeType = 'new' | 'improved' | 'fixed';
export interface Change {
  type: ChangeType;
  en: string;
  it: string;
}
export interface VersionNotes {
  version: string;
  date?: string;
  changes: Change[];
}

/**
 * Legge il file pubblicato, non quello della versione in uso: quando una
 * versione nuova è in attesa, le sue novità ci sono già.
 */
async function fetchWhatsNew(): Promise<VersionNotes[]> {
  const res = await fetch(`${import.meta.env.BASE_URL}whats-new.json`, {
    cache: 'no-cache',
  });
  if (!res.ok) throw new Error(`whats-new.json: HTTP ${res.status}`);
  const versions: unknown = await res.json();
  if (!Array.isArray(versions))
    throw new Error('whats-new.json: non è un elenco');
  return versions as VersionNotes[];
}

/** Rilegge il file a ogni apertura e quando cambia `versione`. */
export function useWhatsNew(enabled = true, versione?: string) {
  const [data, setData] = useState<VersionNotes[]>();
  const [errore, setErrore] = useState(false);
  const [giro, setGiro] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let attuale = true;
    fetchWhatsNew().then(
      (d) => {
        if (!attuale) return;
        setData(d);
        setErrore(false);
      },
      () => attuale && setErrore(true),
    );
    return () => {
      attuale = false;
    };
  }, [enabled, versione, giro]);
  return {
    data,
    errore,
    riprova: useCallback(() => setGiro((n) => n + 1), []),
  };
}

const TAG = /^v(\d+)\.(\d+)\.(\d+)(?:-beta\.(\d+))?$/;

/**
 * Ordine di due versioni (negativo: `a` è più vecchia); una stabile viene dopo
 * le sue beta. Undefined se una delle due è una build locale.
 */
export function compareVersions(a: string, b: string): number | undefined {
  const [ma, mb] = [TAG.exec(a), TAG.exec(b)];
  if (!ma || !mb) return undefined;
  for (let i = 1; i <= 4; i++) {
    const [na, nb] = [ma[i], mb[i]].map((n) =>
      n === undefined ? Number.MAX_SAFE_INTEGER : Number(n),
    );
    if (na !== nb) return na - nb;
  }
  return 0;
}

/**
 * Novità dopo la versione `seen` fino a `target` compresa, dalla più recente.
 * Le versioni senza voci non sono nel file: nessuna delle due deve esserci.
 */
export function unseenVersions(
  versions: VersionNotes[],
  seen: string,
  target: string,
): VersionNotes[] {
  const from = [seen, APP_BUILD.version].find(
    (v) => compareVersions(v, target) !== undefined,
  );
  // Una build locale non ha un posto nell'ordine: solo l'ultima versione.
  if (from === undefined) return versions.slice(0, 1);
  return versions.filter(
    ({ version }) =>
      (compareVersions(version, from) ?? 0) > 0 &&
      (compareVersions(version, target) ?? 1) <= 0,
  );
}

export const changeText = (c: Change, lingua: Lingua) => c[lingua];
