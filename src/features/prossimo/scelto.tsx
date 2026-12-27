// Pannello del blocchetto toccato.
import { apri, trenino, type Contesto } from '../../app/stato';
import { Segno } from '../../app/ui/segno';
import { Tasto } from '../../app/ui/tasto';
import { useTesti } from '../../i18n';
import { avviso } from '../../i18n/testi';
import { conPosizione, NOTA } from '../../lib/model';
import type { Blocchetto } from '../../lib/timeline';

export function Scelto({ it, c }: { it: Blocchetto; c: Contesto }) {
  const { t } = useTesti();
  const { L, blocco } = c;
  const solo = it.zero && !it.isBlock ? it.segs[0].s : null;
  const primo = L.items[0] === it;
  const ultimo = L.items.at(-1) === it;
  const inFondo = blocco
    ? ultimo
    : ultimo && it.end >= L.tot && it.fr.i === L.frasi.length - 1;
  const inCima = blocco ? primo : primo && it.start === 0;
  return (
    <div className="scelto">
      <div className="capo">
        <b>{it.name}</b>
        <Tasto
          className="icona"
          aria-label={t('comuni.chiudi')}
          onClick={trenino.deseleziona}
        >
          <Segno n="chiudi" />
        </Tasto>
      </div>
      {it.st !== 'ok' && (
        <p className={`avviso ${it.st}`}>
          {t(it.st === 'bad' ? 'avvisi.nonSiCollega' : 'avvisi.daVerificare')}
          {avviso(t, it.why)}
        </p>
      )}
      {solo?.desc && <p className="soft">{solo.desc}</p>}
      {solo && conPosizione(solo) && (
        <p className="soft">
          {t('segnaposto.daQui', {
            pos: t(`posizioni.in.${it.to === 'chiusa' ? 'chiusa' : 'aperta'}`),
          })}
        </p>
      )}
      {it.isBlock && (
        <p className="soft">
          {it.segs.map((g) => g.s.nome).join(' + ') ||
            t('prossimo.bloccoVuoto')}
        </p>
      )}
      <div className="azioni">
        <Tasto className="warn" onClick={() => trenino.togli(it.id)}>
          {t('prossimo.togli')}
        </Tasto>
        <Tasto
          className="icona"
          aria-label={t('prossimo.indietro')}
          disabled={inCima}
          onClick={() => trenino.sposta(it.id, -1)}
        >
          <Segno n="indietro" />
        </Tasto>
        <Tasto
          className="icona"
          aria-label={t('prossimo.avanti')}
          disabled={inFondo}
          onClick={() => trenino.sposta(it.id, 1)}
        >
          <Segno n="avanti" />
        </Tasto>
        {solo && (
          <Tasto onClick={() => apri({ tipo: 'nota', id: it.id })}>
            {t('segnaposto.modifica')}
          </Tasto>
        )}
        {solo && it.nota && it.ref !== NOTA && (
          <Tasto onClick={() => trenino.nota(it.id, '')}>
            {t('segnaposto.originale')}
          </Tasto>
        )}
        {solo ? null : it.isBlock ? (
          <Tasto onClick={() => trenino.separa(it.id)}>
            {t('prossimo.separa')}
          </Tasto>
        ) : (
          <>
            <span
              className="durata"
              role="group"
              aria-label={t('prossimo.durataQui')}
            >
              <Tasto
                className="icona"
                aria-label={t('prossimo.menoUno')}
                disabled={it.durata <= 1}
                onClick={() => trenino.durata(it.id, it.durata - 1)}
              >
                <Segno n="meno" />
              </Tasto>
              <b>
                {it.durata}
                {it.stima && '?'}
              </b>
              <Tasto
                className="icona"
                aria-label={t('prossimo.piuUno')}
                disabled={it.durata >= 64}
                onClick={() => trenino.durata(it.id, it.durata + 1)}
              >
                <Segno n="piu" />
              </Tasto>
            </span>
            {it.dur && (
              <Tasto onClick={() => trenino.durata(it.id, 0)}>
                {t('prossimo.durataNormale')}
              </Tasto>
            )}
          </>
        )}
      </div>
    </div>
  );
}
