import { chiudi, struttura, trenino } from '../../app/stato';
import { CampoDiretto } from '../../app/ui/campo';
import { TitoloFinestra } from '../../app/ui/finestra';
import { Segno } from '../../app/ui/segno';
import { Tasto } from '../../app/ui/tasto';
import { useTesti } from '../../i18n';
import { formaParte } from '../../i18n/testi';
import { TIPI_PARTE, type Sequenza } from '../../lib/model';

/** Sezioni, Chorus e frasi: si salva a ogni tocco. */
export function Struttura({ o }: { o: Sequenza }) {
  const { t } = useTesti();
  const ultima = o.sezioni.length - 1;
  return (
    <div>
      <TitoloFinestra onChiudi={chiudi}>{t('struttura.titolo')}</TitoloFinestra>
      <p className="soft">{t('struttura.aiuto')}</p>
      {o.sezioni.map((s, i) => (
        <fieldset key={s.id} className="sez">
          <div className="capo">
            <CampoDiretto
              val={s.nome}
              aria-label={t('struttura.nomeSezione', { n: i + 1 })}
              maxLength={40}
              onSalva={(nome) => struttura.rinomina(i, nome)}
            />
            <Tasto
              className="icona"
              aria-label={t('struttura.su')}
              disabled={i === 0}
              onClick={() => struttura.spostaSezione(i, -1)}
            >
              <Segno n="su" />
            </Tasto>
            <Tasto
              className="icona"
              aria-label={t('struttura.giu')}
              disabled={i === ultima}
              onClick={() => struttura.spostaSezione(i, 1)}
            >
              <Segno n="giu" />
            </Tasto>
            <Tasto
              className="icona warn"
              aria-label={t('struttura.eliminaSezione')}
              onClick={() => struttura.togliSezione(i)}
            >
              <Segno n="chiudi" />
            </Tasto>
          </div>
          {s.parti.map((x, j) => {
            const n = x.frasi.reduce((k, f) => k + f.items.length, 0);
            const nome =
              x.tipo === 'frase'
                ? t('parti.frase')
                : `Chorus ${formaParte(t, x)}`;
            return (
              <div key={x.id} className="capo voce">
                <span>
                  {nome}{' '}
                  <small className="soft">
                    {n
                      ? t('comuni.elementi', { count: n })
                      : t('struttura.vuoto')}
                  </small>
                </span>
                <Tasto
                  className="icona warn"
                  aria-label={t('struttura.eliminaParte', { nome })}
                  onClick={() => struttura.togliParte(i, j)}
                >
                  <Segno n="chiudi" />
                </Tasto>
              </div>
            );
          })}
          <div className="row">
            {TIPI_PARTE.map((x) => (
              <Tasto
                key={x}
                className="mini"
                onClick={() => struttura.aggiungiParte(x, i)}
              >
                <Segno n="piu" />
                {t(`parti.breve.${x}`)}
              </Tasto>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="row">
        <Tasto onClick={struttura.aggiungiSezione}>
          <Segno n="piu" />
          {t('struttura.sezione')}
        </Tasto>
        <Tasto onClick={trenino.annulla}>{t('prossimo.annulla')}</Tasto>
        <Tasto className="main" onClick={chiudi}>
          {t('struttura.fatto')}
        </Tasto>
      </div>
    </div>
  );
}
