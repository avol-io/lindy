import { Fragment } from 'react';
import { apri, useApp, type Contesto } from '../../app/stato';
import { Segno } from '../../app/ui/segno';
import { Tasto } from '../../app/ui/tasto';
import { useTesti } from '../../i18n';
import { tempi } from '../../i18n/testi';
import type { Sequenza } from '../../lib/model';
import { minuti } from '../../lib/util';
import { Foglio } from '../prossimo/foglio';
import { Recap } from '../recap/recap';
import { TastoCondividi } from '../scambio/tasto-condividi';
import { Aggiungi } from './aggiungi';
import { Scegli } from './scegli';
import { Treno } from './treno';

export function VistaSequenze({ o, c }: { o: Sequenza; c: Contesto }) {
  const { t } = useTesti();
  const sequenze = useApp((s) => s.D.sequenze);
  const { L } = c;
  const { titolo, link, bpm } = o.brano;
  const sicuro = /^https?:\/\//i.test(link);
  const brano = titolo || (sicuro ? t('sequenze.apriBrano') : '');
  const info = [
    brano &&
      (sicuro ? (
        <a href={link} target="_blank" rel="noopener noreferrer">
          <Segno n="nota" />
          {brano}
        </a>
      ) : (
        <>
          <Segno n="nota" />
          {brano}
        </>
      )),
    bpm && `${bpm} BPM`,
    bpm && t('sequenze.durata', { min: minuti(L.tot, bpm) }),
    `${L.usati}/${tempi(t, L.tot)}`,
  ].filter(Boolean);
  return (
    <>
      <Scegli
        lista={sequenze}
        id={o.id}
        testo={t('sequenze.una')}
        nuovo={t('comuni.nuova')}
      />
      <p className="info">
        {info.map((x, i) => (
          <Fragment key={i}>
            {i > 0 && ' · '}
            {x}
          </Fragment>
        ))}
      </p>
      <div className="row">
        <Tasto className="mini" onClick={() => apri({ tipo: 'dettagli' })}>
          {t('comuni.dettagli')}
        </Tasto>
        <Tasto className="mini" onClick={() => apri({ tipo: 'struttura' })}>
          {t('sequenze.struttura')}
        </Tasto>
        <Tasto className="mini" onClick={() => apri({ tipo: 'ripasso' })}>
          <Segno n="ripasso" />
          {t('sequenze.ripasso')}
        </Tasto>
        <TastoCondividi className="mini" kind="sequenze" id={o.id} />
      </div>
      <div className="treno">
        <Treno seq={o} c={c} />
      </div>
      <Aggiungi />
      <Recap L={L} />
      <Foglio c={c} />
    </>
  );
}
