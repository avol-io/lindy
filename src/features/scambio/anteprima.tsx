import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { chiudi, unisciFile, useApp } from '../../app/stato';
import { Autori } from '../../app/ui/autori';
import { TitoloFinestra } from '../../app/ui/finestra';
import { Tasto } from '../../app/ui/tasto';
import { useTesti } from '../../i18n';
import { autoriDi, autoriNelFile, KINDS, type Doc } from '../../lib/model';
import { segnala } from '../../lib/non-salvato';
import {
  confronta,
  necessari,
  proposta,
  type Scelta,
  type Voce,
} from '../../lib/scambio';
import { TITOLI } from './titoli';

const SCELTE: Scelta[] = ['mio', 'file', 'duplica'];

/** Che cosa cambia caricando il file. Non tocca nulla finché non si conferma. */
export function Anteprima({ file }: { file: Doc }) {
  const { t, lingua } = useTesti();
  const D = useApp((s) => s.D);
  // Si rifà se una sincronizzazione cambia i dati mentre la finestra è aperta.
  const voci = useMemo(() => confronta(D, file, lingua), [D, file, lingua]);
  /** Solo ciò che l'utente ha cambiato rispetto alla proposta. */
  const [decise, setDecise] = useState<ReadonlyMap<string, Scelta>>(new Map());
  useEffect(() => {
    segnala('caricamento', true);
    return () => segnala('caricamento', false);
  }, []);

  const voluta = (v: Voce) => decise.get(v.chiave) ?? proposta(v);
  const servono = necessari(voci, (v) => voluta(v) !== 'mio');
  const scelta = (v: Voce) => (servono.has(v.chiave) ? 'file' : voluta(v));
  const decidi = (quali: Voce[], s: Scelta | null) => {
    const n = new Map(decise);
    for (const v of quali)
      if (s) n.set(v.chiave, s);
      else n.delete(v.chiave);
    setDecise(n);
  };
  const nuovi = voci.filter((v) => v.esito === 'nuovo');
  const diversi = voci.filter((v) => v.esito === 'diverso');
  const quanti = [...nuovi, ...diversi].filter(
    (v) => scelta(v) !== 'mio',
  ).length;
  const uguale = SCELTE.find((s) => diversi.every((v) => scelta(v) === s));

  const rigaNuovo = (v: Voce) => {
    const per = servono.get(v.chiave);
    return (
      <div key={v.chiave}>
        <label className="radio">
          <input
            type="checkbox"
            checked={scelta(v) !== 'mio'}
            disabled={!!per}
            onChange={(e) => decidi([v], e.target.checked ? 'file' : 'mio')}
          />
          <span className="min-w-0 wrap-anywhere">
            {v.o.nome}
            {per && (
              <small className="soft block">
                {t('scambio.serveA', { nome: per })}
              </small>
            )}
          </span>
        </label>
        <Autori autori={autoriNelFile(v.kind, v.o)} />
      </div>
    );
  };
  const rigaDiverso = (v: Voce) => (
    <div key={v.chiave} className="grid gap-1">
      <label>
        <span className="wrap-anywhere">{v.o.nome}</span>
        <select
          value={scelta(v)}
          onChange={(e) => decidi([v], e.target.value as Scelta)}
        >
          {SCELTE.map((s) => (
            <option key={s} value={s}>
              {t(`scambio.scelte.${s}`)}
            </option>
          ))}
        </select>
      </label>
      <small className="soft wrap-anywhere">
        {v.per === 'nome'
          ? t('scambio.stessoNome')
          : v.mio!.nome === v.o.nome
            ? t('scambio.altraVersione')
            : t('scambio.orDetto', { nome: v.mio!.nome })}
      </small>
      <Autori
        testo={t('scambio.nelFile')}
        autori={autoriNelFile(v.kind, v.o)}
      />
      <Autori testo={t('scambio.ilTuo')} autori={autoriDi(D, v.kind, v.mio!)} />
    </div>
  );
  const perTipo = (l: Voce[], riga: (v: Voce) => ReactNode) =>
    KINDS.map((kind) => {
      const suoi = l.filter((v) => v.kind === kind);
      return (
        !!suoi.length && (
          <div key={kind} className="grid gap-3">
            <b>{t(TITOLI[kind])}</b>
            {suoi.map(riga)}
          </div>
        )
      );
    });

  return (
    <div>
      <TitoloFinestra onChiudi={chiudi}>{t('scambio.titolo')}</TitoloFinestra>
      <p className="soft m-0">
        {nuovi.length || diversi.length
          ? t('scambio.riepilogo', {
              nuovi: nuovi.length,
              diversi: diversi.length,
              uguali: voci.length - nuovi.length - diversi.length,
            })
          : t('scambio.tuttoUguale')}
      </p>
      {!!nuovi.length && (
        <fieldset>
          <legend>{t('scambio.nuovi')}</legend>
          {perTipo(nuovi, rigaNuovo)}
        </fieldset>
      )}
      {!!diversi.length && (
        <fieldset>
          <legend>{t('scambio.diversi')}</legend>
          <p className="soft m-0">{t('scambio.aiutoScelte')}</p>
          {diversi.length > 1 && (
            <label>
              {t('scambio.perTutti')}
              <select
                value={uguale ?? ''}
                onChange={(e) =>
                  decidi(diversi, (e.target.value || null) as Scelta | null)
                }
              >
                <option value="">{t('scambio.casoPerCaso')}</option>
                {SCELTE.map((s) => (
                  <option key={s} value={s}>
                    {t(`scambio.scelte.${s}`)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {perTipo(diversi, rigaDiverso)}
        </fieldset>
      )}
      <div className="two">
        <Tasto onClick={chiudi}>{t('scambio.annulla')}</Tasto>
        <Tasto
          className="main"
          disabled={!quanti}
          onClick={() =>
            unisciFile(voci.map((v) => ({ ...v, scelta: scelta(v) })))
          }
        >
          {t('scambio.unisci', { n: quanti })}
        </Tasto>
      </div>
    </div>
  );
}
