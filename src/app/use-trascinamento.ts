import { useEffect, type RefObject } from 'react';
import { segnala } from '../lib/non-salvato';
import { punto } from '../lib/timeline';
import { trascinabile } from '../lib/trascinamento';
import { contestoAttuale, trenino } from './stato';

/** Trascinamento dei blocchetti dentro `ref`, su un buco o tra due passi. */
export function useTrascinamento(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!ref.current) return;
    return trascinabile(ref.current, {
      trova(el, x, id) {
        const b = el.closest<HTMLElement>('.buco');
        if (b)
          return {
            fid: b.dataset.fid!,
            t: Number(b.dataset.t),
            el: b,
            lato: 'dentro',
          };
        const p = el.closest<HTMLElement>('.pezzo,.segnaposto');
        if (!p || p.dataset.id === id) return null;
        const L = contestoAttuale()?.L;
        const it = L?.items.find((i) => i.id === p.dataset.id);
        if (!L || !it) return null;
        const r = p.getBoundingClientRect();
        const dopo = x > r.left + r.width / 2;
        // Accanto a un segnaposto il tempo non basta: conta l'ordine.
        const preciso = it.zero && punto(L, { sel: it.id, prima: !dopo });
        return {
          ...(preciso || {
            fid: it.fr.id,
            t: it.t + (dopo ? it.durata : 0),
          }),
          el: p,
          lato: dopo ? 'dopo' : 'prima',
        };
      },
      fine: (id, { fid, t, prima }) =>
        trenino.trascina(id, { fid, t, ...(prima && { prima }) }),
      attivo: (si) => segnala('trascinamento', si),
    });
  }, [ref]);
}
