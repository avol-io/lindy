// Nome e brano della sequenza, o nome del blocco.
import { useState } from 'react';
import {
  chiudi,
  elementi,
  useApp,
  usoDi,
  type Contesto,
} from '../../app/stato';
import { Autori } from '../../app/ui/autori';
import { Campo, invio } from '../../app/ui/campo';
import { Elimina } from '../../app/ui/elimina';
import { TitoloFinestra } from '../../app/ui/finestra';
import { Tasto } from '../../app/ui/tasto';
import { useTesti } from '../../i18n';
import { autoriDi } from '../../lib/model';
import { TastoCondividi } from '../scambio/tasto-condividi';

export function Dettagli({ c: { o } }: { c: Contesto }) {
  const { t } = useTesti();
  const [msg, setMsg] = useState('');
  const D = useApp((s) => s.D);
  const kind = 'brano' in o ? 'sequenze' : 'blocchi';
  const brano = 'brano' in o ? o.brano : null;
  return (
    <form
      onSubmit={invio((v) => {
        if (!v.nome) return;
        const { titolo = '', link = '', bpm } = v;
        elementi.salvaDettagli(v.nome, {
          titolo,
          link,
          bpm: Number(bpm) || '',
        });
      })}
    >
      <TitoloFinestra onChiudi={chiudi}>
        {brano ? t('dettagli.titoloSequenza') : t('dettagli.titoloBlocco')}
      </TitoloFinestra>
      <Campo
        name="nome"
        testo={t('comuni.nome')}
        val={o.nome}
        required
        maxLength={80}
      />
      {brano && (
        <>
          <Campo
            name="titolo"
            testo={t('dettagli.brano')}
            val={brano.titolo}
            maxLength={120}
          />
          <Campo
            name="link"
            testo={t('dettagli.link')}
            val={brano.link}
            type="url"
            placeholder="https://"
          />
          <Campo
            name="bpm"
            testo={t('dettagli.bpm')}
            val={brano.bpm}
            type="number"
            inputMode="numeric"
            min={1}
            max={400}
          />
        </>
      )}
      <Autori autori={autoriDi(D, kind, o)} />
      <button className="main">{t('comuni.salva')}</button>
      <div className="row">
        <TastoCondividi kind={kind} id={o.id} />
        <Tasto onClick={elementi.duplica}>{t('dettagli.duplica')}</Tasto>
        <Elimina
          impedito={() => {
            const uso = usoDi(o.id);
            if (uso) setMsg(uso);
            return !!uso;
          }}
          onElimina={elementi.elimina}
        />
      </div>
      <p className="bad" role="alert">
        {msg}
      </p>
    </form>
  );
}
