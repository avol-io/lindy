import { apri, struttura } from '../../app/stato';
import { Segno } from '../../app/ui/segno';
import { Tasto } from '../../app/ui/tasto';
import { vaiAllaFrase } from '../../app/vai-alla-frase';
import { useTesti } from '../../i18n';
import { TIPI_PARTE } from '../../lib/model';

/** Sotto il trenino: allunga la sequenza senza aprire Struttura. */
export function Aggiungi() {
  const { t } = useTesti();
  return (
    <div className="aggiungi" role="group" aria-label={t('sequenze.aggiungi')}>
      {TIPI_PARTE.map((x) => (
        <Tasto key={x} onClick={() => vaiAllaFrase(struttura.aggiungiParte(x))}>
          <Segno n="piu" />
          {t(`parti.${x}`)}
        </Tasto>
      ))}
      <Tasto
        onClick={() =>
          apri({
            tipo: 'nome',
            cosa: 'sezione',
            id: struttura.aggiungiSezione(),
          })
        }
      >
        <Segno n="piu" />
        {t('struttura.sezione')}
      </Tasto>
    </div>
  );
}
