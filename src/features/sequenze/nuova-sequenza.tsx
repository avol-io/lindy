import { chiudi, elementi, useApp } from '../../app/stato';
import { Campo, invio } from '../../app/ui/campo';
import { TitoloFinestra } from '../../app/ui/finestra';
import { useTesti } from '../../i18n';
import { PARTI, type TipoParte } from '../../lib/model';

export function NuovaSequenza() {
  const { t } = useTesti();
  const n = useApp((s) => s.D.sequenze.length + 1);
  return (
    <form
      onSubmit={invio((v) => {
        if (v.nome) elementi.creaSequenza(v.nome, v.tipo as TipoParte);
      })}
    >
      <TitoloFinestra onChiudi={chiudi}>{t('nuova.titolo')}</TitoloFinestra>
      <Campo
        name="nome"
        testo={t('comuni.nome')}
        val={t('sequenze.nomeNuova', { n })}
        required
        maxLength={80}
      />
      <fieldset>
        <legend>{t('nuova.struttura')}</legend>
        {(['aaba', 'blues'] as const).map((x) => (
          <label key={x} className="radio">
            <input
              type="radio"
              name="tipo"
              value={x}
              defaultChecked={x === 'aaba'}
            />
            <span>
              <b>{t(`parti.${x}`)}</b>
              <br />
              <small>
                {t('nuova.frasi', {
                  n: PARTI[x].frasi.length,
                  len: PARTI[x].len,
                })}
              </small>
            </span>
          </label>
        ))}
      </fieldset>
      <button className="main">{t('nuova.crea')}</button>
    </form>
  );
}
