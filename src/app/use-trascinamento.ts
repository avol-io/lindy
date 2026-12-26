import { useEffect, type RefObject } from 'react';
import { segnala } from '../lib/non-salvato';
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
        const p = el.closest<HTMLElement>('.pezzo');
        if (!p || p.dataset.id === id) return null;
        const it = contestoAttuale()?.L.items.find(
          (i) => i.id === p.dataset.id,
        );
        if (!it) return null;
        const r = p.getBoundingClientRect();
        const dopo = x > r.left + r.width / 2;
        return {
          fid: it.fr.id,
          t: it.t + (dopo ? it.durata : 0),
          el: p,
          lato: dopo ? 'dopo' : 'prima',
        };
      },
      fine: (id, { fid, t }) => trenino.trascina(id, { fid, t }),
      attivo: (si) => segnala('trascinamento', si),
    });
  }, [ref]);
}
