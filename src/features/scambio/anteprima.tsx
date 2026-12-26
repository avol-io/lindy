import { useEffect, useMemo, useState } from 'react';
import { chiudi, unisciFile, useApp } from '../../app/stato';
import { TitoloFinestra } from '../../app/ui/finestra';
import { Tasto } from '../../app/ui/tasto';
import { useTesti } from '../../i18n';
import { KINDS, type Doc } from '../../lib/model';
import { segnala } from '../../lib/non-salvato';
import { confronta, necessari, type Voce } from '../../lib/scambio';

const TITOLI = {
  passi: 'nav.passi',
  blocchi: 'nav.blocchi',
  categorie: 'categorie.titolo',
  sequenze: 'nav.sequenze',
} as const;

/** Che cosa cambia caricando il file. Non tocca nulla finché non si conferma. */
export function Anteprima({ file }: { file: Doc }) {
  const { t, lingua } = useTesti();
  const D = useApp((s) => s.D);
  // Si rifà se una sincronizzazione cambia i dati mentre la finestra è aperta.
  const voci = useMemo(() => confronta(D, file, lingua), [D, file, lingua]);
  // Si parte con tutto scelto: vince il file.
  const [esclusi, setEsclusi] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    segnala('caricamento', true);
    return () => segnala('caricamento', false);
  }, []);

  const servono = necessari(voci, (v) => !esclusi.has(v.chiave));
  const presa = (v: Voce) => servono.has(v.chiave) || !esclusi.has(v.chiave);
  const imposta = (quali: Voce[], si: boolean) => {
    const n = new Set(esclusi);
    for (const v of quali)
      if (si) n.delete(v.chiave);
      else n.add(v.chiave);
    setEsclusi(n);
  };
  const nuovi = voci.filter((v) => v.esito === 'nuovo');
  const diversi = voci.filter((v) => v.esito === 'diverso');
  const scelte = [...nuovi, ...diversi].filter(presa);

  const riga = (v: Voce) => {
    const per = servono.get(v.chiave);
    const nota = per
      ? t('scambio.serveA', { nome: per })
      : v.mio && v.mio.nome !== v.o.nome
        ? t('scambio.orDetto', { nome: v.mio.nome })
        : '';
    return (
      <label key={v.chiave} className="radio">
        <input
          type="checkbox"
          checked={presa(v)}
          disabled={!!per}
          onChange={(e) => imposta([v], e.target.checked)}
        />
        <span className="min-w-0 wrap-anywhere">
          {v.o.nome}
          {nota && <small className="soft block">{nota}</small>}
        </span>
      </label>
    );
  };
  const perTipo = (l: Voce[]) =>
    KINDS.map((kind) => {
      const suoi = l.filter((v) => v.kind === kind);
      return (
        !!suoi.length && (
          <div key={kind} className="grid gap-2">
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
          {perTipo(nuovi)}
        </fieldset>
      )}
      {!!diversi.length && (
        <fieldset>
          <legend>{t('scambio.diversi')}</legend>
          <label className="radio">
            <input
              type="checkbox"
              checked={diversi.every(presa)}
              onChange={(e) => imposta(diversi, e.target.checked)}
            />
            <b>{t('scambio.sovrascrivi')}</b>
          </label>
          {perTipo(diversi)}
        </fieldset>
      )}
      <div className="two">
        <Tasto onClick={chiudi}>{t('scambio.annulla')}</Tasto>
        <Tasto
          className="main"
          disabled={!scelte.length}
          onClick={() => unisciFile(scelte)}
        >
          {t('scambio.unisci', { n: scelte.length })}
        </Tasto>
      </div>
    </div>
  );
}
