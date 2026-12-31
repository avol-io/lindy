// Un blocco si modifica con lo stesso trenino delle sequenze, senza frasi.
import { apri, useApp, type Contesto } from '../../app/stato';
import { Tasto } from '../../app/ui/tasto';
import { useTesti } from '../../i18n';
import { tempi } from '../../i18n/testi';
import { usedIn } from '../../lib/model';
import { Foglio } from '../prossimo/foglio';
import { TastoCondividi } from '../scambio/tasto-condividi';
import { Scegli } from '../sequenze/scegli';
import { Vagone } from '../sequenze/vagone';

export function VistaBlocchi({ c }: { c: Contesto }) {
  const { t } = useTesti();
  const blocchi = useApp((s) => s.D.blocchi);
  const uso = usedIn(c.db, c.o.id);
  return (
    <>
      <Scegli
        lista={blocchi}
        id={c.o.id}
        testo={t('blocchi.uno')}
        nuovo={t('comuni.nuovo')}
      />
      <p className="info">
        {tempi(t, c.L.fine)} ·{' '}
        {uso.length
          ? t('blocchi.usato', { nomi: uso.join(', ') })
          : t('blocchi.nonUsato')}
      </p>
      <div className="row">
        <Tasto className="mini" onClick={() => apri({ tipo: 'dettagli' })}>
          {t('comuni.dettagli')}
        </Tasto>
        <TastoCondividi className="mini" kind="blocchi" id={c.o.id} />
      </div>
      <div className="treno">
        <article className="vagone">
          <Vagone f={c.L.frasi[0]} c={c} />
        </article>
      </div>
      <Foglio c={c} />
    </>
  );
}
