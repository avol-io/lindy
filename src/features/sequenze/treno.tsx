import { trenino, type Contesto } from '../../app/stato';
import { Segno } from '../../app/ui/segno';
import { Tasto } from '../../app/ui/tasto';
import { useTesti } from '../../i18n';
import { statoFrase } from '../../i18n/testi';
import type { Treno as Dati } from '../../lib/model';
import { Vagone } from './vagone';

/** Sezioni, Chorus e frasi della sequenza aperta. */
export function Treno({ seq, c }: { seq: Dati; c: Contesto }) {
  const { t } = useTesti();
  const chorus = seq.sezioni
    .flatMap((x) => x.parti)
    .filter((x) => x.tipo !== 'frase');
  if (!seq.sezioni.length)
    return <p className="empty">{t('sequenze.nessunaSezione')}</p>;
  return seq.sezioni.map((s, si) => (
    <section key={s.id} className="sezione">
      <h2>{s.nome || t('comuni.sezione')}</h2>
      {!s.parti.length && <p className="soft">{t('sequenze.sezioneVuota')}</p>}
      {s.parti.map((parte, pi) => {
        const frasi = c.L.frasi.filter((f) => f.si === si && f.pi === pi);
        const tot = frasi.reduce((n, f) => n + f.len, 0);
        const usati = tot - frasi.reduce((n, f) => n + f.liberi, 0);
        const sciolta = parte.tipo === 'frase';
        return (
          <div key={parte.id} className="parte">
            <div className="capo">
              <h3>
                {sciolta ? (
                  t('parti.frase')
                ) : (
                  <>
                    {t('sequenze.chorus', { n: chorus.indexOf(parte) + 1 })}{' '}
                    <span className="soft">
                      {parte.tipo === 'aaba'
                        ? t('parti.breve.aaba')
                        : t('parti.breve.blues')}
                    </span>
                  </>
                )}
              </h3>
              <span className="conto">
                {usati}/{tot}
              </span>
            </div>
            <div className="barra" aria-hidden="true">
              <i style={{ width: `${(usati / tot) * 100}%` }} />
            </div>
            {frasi.map((f) => (
              <article
                key={f.id}
                className={`vagone s-${f.stato}`}
                id={`v-${f.id}`}
              >
                <div className="capo">
                  <h4>
                    {sciolta ? (
                      t('sequenze.frase')
                    ) : (
                      <>
                        <span className="sigla">{f.sigla}</span>{' '}
                        {t('sequenze.fraseN', { n: f.fi + 1 })}
                      </>
                    )}
                  </h4>
                  <span className="stato">
                    {f.stato === 'completa' && <Segno n="completa" />}
                    {statoFrase(t, f)}
                  </span>
                  {f.buchi.some((b) => b.mezzo) && (
                    <Tasto
                      className="mini"
                      onClick={() => trenino.compatta(f.id)}
                    >
                      {t('sequenze.compatta')}
                    </Tasto>
                  )}
                </div>
                <Vagone f={f} c={c} />
              </article>
            ))}
          </div>
        );
      })}
    </section>
  ));
}
