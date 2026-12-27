// Nome di una frase o di una sezione, toccando il suo titolo.
import { chiudi, struttura, type Contesto } from '../../app/stato';
import { Campo, invio } from '../../app/ui/campo';
import { TitoloFinestra } from '../../app/ui/finestra';
import { useTesti } from '../../i18n';
import { nomeFrase } from '../../i18n/testi';

export function Nome({
  c,
  cosa,
  id,
}: {
  c: Contesto;
  cosa: 'frase' | 'sezione';
  id: string;
}) {
  const { t } = useTesti();
  const f = c.L.frasi.find((x) => x.id === id);
  const s = c.seq.sezioni.find((x) => x.id === id);
  const frase = cosa === 'frase';
  return (
    <form onSubmit={invio((v) => struttura.nomina(cosa, id, v.nome))}>
      <TitoloFinestra onChiudi={chiudi}>
        {frase ? t('nome.frase') : t('nome.sezione')}
      </TitoloFinestra>
      <Campo
        name="nome"
        testo={t('comuni.nome')}
        val={(frase ? f?.nome : s?.nome) ?? ''}
        placeholder={
          frase && f ? nomeFrase(t, { ...f, nome: '' }) : t('comuni.sezione')
        }
        maxLength={40}
      />
      <button className="main">{t('comuni.salva')}</button>
    </form>
  );
}
