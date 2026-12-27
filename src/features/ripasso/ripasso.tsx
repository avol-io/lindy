// Ripasso: sola lettura, caratteri grandi, schermo acceso.
import { Fragment, useEffect } from 'react';
import { chiudi, type Contesto } from '../../app/stato';
import { TitoloFinestra } from '../../app/ui/finestra';
import { Segno } from '../../app/ui/segno';
import { useTesti } from '../../i18n';
import { nomeFrase, tempi } from '../../i18n/testi';
import { conPosizione, type Sequenza } from '../../lib/model';
import { segnala } from '../../lib/non-salvato';
import type { Disposizione, Vagone } from '../../lib/timeline';
import { minuti } from '../../lib/util';
import { segnoDi } from '../sequenze/vagone';

function useSchermoAcceso() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let chiuso = false;
    const accendi = async () => {
      if (document.hidden) return;
      try {
        const l = await navigator.wakeLock?.request('screen');
        if (chiuso) void l?.release();
        else lock = l;
      } catch {
        /* non disponibile */
      }
    };
    void accendi();
    // Il browser lo spegne quando la pagina va in secondo piano.
    document.addEventListener('visibilitychange', accendi);
    return () => {
      chiuso = true;
      document.removeEventListener('visibilitychange', accendi);
      void lock?.release();
    };
  }, []);
}

function Righe({ f, L }: { f: Vagone; L: Disposizione }) {
  const { t } = useTesti();
  const passi = L.items
    .filter((i) => i.fr === f)
    .map((i) => {
      const righe = i.segs.map((s, k) =>
        !s.dur ? (
          <li key={k} className="r-nota">
            <Segno n={segnoDi(conPosizione(s.s))} />
            <div>
              {s.s.nome}
              {s.s.desc && <small>{s.s.desc}</small>}
            </div>
          </li>
        ) : (
          <li key={k} className={s.s.cat === 'break' ? 'brk' : undefined}>
            <b>{s.s.nome}</b>
            <span>{s.dur}</span>
          </li>
        ),
      );
      return {
        t: i.t,
        riga: i.isBlock ? (
          <li key={i.id} className="r-blocco">
            <small>{i.name}</small>
            <ol>{righe}</ol>
          </li>
        ) : (
          <Fragment key={i.id}>{righe}</Fragment>
        ),
      };
    });
  const buchi = f.buchi.map((b) => ({
    t: b.t,
    riga: (
      <li key={`b${b.t}`} className="libero">
        {b.mezzo ? t('ripasso.buco') : t('ripasso.libero')}
        <span>{b.len}</span>
      </li>
    ),
  }));
  return (
    <ol>{[...passi, ...buchi].sort((a, b) => a.t - b.t).map((r) => r.riga)}</ol>
  );
}

export function Ripasso({ c }: { c: Contesto }) {
  const { t } = useTesti();
  useSchermoAcceso();
  useEffect(() => {
    segnala('ripasso', true);
    return () => segnala('ripasso', false);
  }, []);
  const { L } = c;
  const { titolo, bpm } = (c.o as Sequenza).brano;
  const chorus = [
    ...new Set(L.frasi.map((f) => f.parte).filter((p) => p.tipo !== 'frase')),
  ];
  return (
    <div className="ripasso">
      <TitoloFinestra onChiudi={chiudi}>{c.o.nome}</TitoloFinestra>
      <p className="soft">
        {[
          titolo,
          bpm && t('ripasso.durata', { bpm, min: minuti(L.tot, bpm) }),
          tempi(t, L.tot),
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {L.frasi.map((f, i) => {
        const prima = L.frasi[i - 1];
        return (
          <Fragment key={f.id}>
            {f.sez !== prima?.sez && (
              <h3 className="r-sez">{f.sez.nome || t('comuni.sezione')}</h3>
            )}
            {f.parte !== prima?.parte && f.parte.tipo !== 'frase' && (
              <h4 className="r-cho">
                {t('sequenze.chorus', { n: chorus.indexOf(f.parte) + 1 })}
              </h4>
            )}
            <section className="r-frase">
              <h5>
                {f.sigla && (
                  <>
                    <span className="sigla">{f.sigla}</span>{' '}
                  </>
                )}
                {nomeFrase(t, f)}
              </h5>
              <Righe f={f} L={L} />
            </section>
          </Fragment>
        );
      })}
    </div>
  );
}
