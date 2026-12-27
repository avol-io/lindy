import { apri, struttura, trenino, type Contesto } from '../../app/stato';
import { Togli } from '../../app/ui/elimina';
import { Segno } from '../../app/ui/segno';
import { Tasto } from '../../app/ui/tasto';
import { vaiAllaFrase } from '../../app/vai-alla-frase';
import { useTesti } from '../../i18n';
import { formaParte, nomeFrase, statoFrase } from '../../i18n/testi';
import type { Parte, Treno as Dati } from '../../lib/model';
import type { Vagone as Frase } from '../../lib/timeline';
import { Vagone } from './vagone';

/** Un titolo che si tocca per cambiare nome. */
function Titolo({
  cosa,
  id,
  children,
}: {
  cosa: 'frase' | 'sezione';
  id: string;
  children: string;
}) {
  const { t } = useTesti();
  return (
    <Tasto
      className="titolo"
      aria-label={t('nome.rinomina', { nome: children })}
      onClick={() => apri({ tipo: 'nome', cosa, id })}
    >
      {children} <Segno n="modifica" />
    </Tasto>
  );
}

/** Ha passi suoi, non solo quelli che arrivano dalla frase prima. */
const vagoneConPassi = (f: Frase) => f.parte.frasi[f.fi].items.length > 0;
const vuota = (p: Parte) => p.frasi.every((f) => !f.items.length);

function Capo({ f, ultima }: { f: Frase; ultima: boolean }) {
  const { t } = useTesti();
  const nome = nomeFrase(t, f);
  const sposta = (dir: 1 | -1) => {
    struttura.spostaFrase(f.id, dir);
    vaiAllaFrase(f.id);
  };
  return (
    <>
      <div className="capo">
        <h4>
          {f.sigla && <span className="sigla">{f.sigla}</span>}
          <Titolo cosa="frase" id={f.id}>
            {nome}
          </Titolo>
        </h4>
        <Tasto
          className="icona"
          aria-label={t('sequenze.fraseSu', { nome })}
          disabled={f.i === 0}
          onClick={() => sposta(-1)}
        >
          <Segno n="su" />
        </Tasto>
        <Tasto
          className="icona"
          aria-label={t('sequenze.fraseGiu', { nome })}
          disabled={ultima}
          onClick={() => sposta(1)}
        >
          <Segno n="giu" />
        </Tasto>
        <Togli
          nome={nome}
          vuoto={!vagoneConPassi(f)}
          onElimina={() => struttura.elimina('frase', f.id)}
        />
      </div>
      <div className="flex items-center gap-2">
        <span className="stato">
          {f.stato === 'completa' && <Segno n="completa" />}
          {statoFrase(t, f)}
        </span>
        {f.buchi.some((b) => b.mezzo) && (
          <Tasto
            className="mini ml-auto"
            onClick={() => trenino.compatta(f.id)}
          >
            {t('sequenze.compatta')}
          </Tasto>
        )}
      </div>
    </>
  );
}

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
      <div className="capo">
        <h2>
          <Titolo cosa="sezione" id={s.id}>
            {s.nome || t('comuni.sezione')}
          </Titolo>
        </h2>
        <Togli
          nome={s.nome || t('comuni.sezione')}
          vuoto={s.parti.every(vuota)}
          onElimina={() => struttura.elimina('sezione', s.id)}
        />
      </div>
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
                    <span className="soft">{formaParte(t, parte)}</span>
                  </>
                )}
              </h3>
              <span className="conto">
                {usati}/{tot}
              </span>
              {!sciolta && (
                <Togli
                  nome={t('sequenze.chorus', { n: chorus.indexOf(parte) + 1 })}
                  vuoto={vuota(parte)}
                  onElimina={() => struttura.elimina('parte', parte.id)}
                />
              )}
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
                <Capo f={f} ultima={f.i === c.L.frasi.length - 1} />
                <Vagone f={f} c={c} />
              </article>
            ))}
          </div>
        );
      })}
    </section>
  ));
}
