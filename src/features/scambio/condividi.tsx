// Che cosa mettere nel file, e con quale nick. Poi si scarica o si invia.
import { useState } from 'react';
import { apri, chiudi, impostaNick, useApp, useDb } from '../../app/stato';
import { Campo } from '../../app/ui/campo';
import { TitoloFinestra } from '../../app/ui/finestra';
import { Tasto } from '../../app/ui/tasto';
import { linguaAttuale, useTesti } from '../../i18n';
import { CANALE } from '../../lib/build-info';
import { SVILUPPATORE } from '../../lib/drive/invio';
import { MAX_NICK, type Doc } from '../../lib/model';
import { chiaveDi, dipendenze, esporta } from '../../lib/scambio';
import { TITOLI } from './titoli';

const TIPI = ['sequenze', 'blocchi', 'passi'] as const;

function scarica(doc: Doc, nome?: string) {
  const oggi = new Date().toLocaleDateString('sv-SE'); // AAAA-MM-GG
  // Fuori i caratteri che un sistema può rifiutare nel nome di un file.
  const cosa = nome?.replace(/[\\/:*?"<>|]+/g, ' ').trim();
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(doc, null, 1)], { type: 'application/json' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = `${[CANALE.nomeBreve, cosa, oggi].filter(Boolean).join(' - ')}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function Condividi({ iniziali }: { iniziali?: string[] }) {
  const { t } = useTesti();
  const db = useDb();
  const nick = useApp((s) => s.D.io?.nick ?? '');
  const voci = TIPI.flatMap((kind) =>
    db[kind].map((o) => ({ kind, nome: o.nome, chiave: chiaveDi(kind, o.id) })),
  );
  // Si ricorda ciò che è escluso: all'inizio è scelto tutto.
  const [esclusi, setEsclusi] = useState<ReadonlySet<string>>(new Set());
  const scelti = new Set(
    iniziali ?? voci.map((v) => v.chiave).filter((k) => !esclusi.has(k)),
  );
  const servono = dipendenze(db, scelti);
  const tutto = !iniziali && !esclusi.size;
  const imposta = (chiavi: string[], si: boolean) => {
    const n = new Set(esclusi);
    for (const k of chiavi)
      if (si) n.delete(k);
      else n.add(k);
    setEsclusi(n);
  };
  const nomi = (quali: { has(k: string): boolean }) =>
    voci.filter((v) => quali.has(v.chiave)).map((v) => v.nome);
  const inclusi = nomi(servono);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const invia =
          (e.nativeEvent as SubmitEvent).submitter?.id === 'inviaDev';
        impostaNick(
          String(new FormData(e.currentTarget).get('nick') ?? '').trim(),
        );
        const chiavi = tutto ? undefined : [...scelti];
        if (invia) return apri({ tipo: 'invia', scelti: chiavi });
        scarica(
          esporta(
            useApp.getState().D,
            linguaAttuale(),
            chiavi && new Set(chiavi),
          ),
          scelti.size === 1 ? nomi(scelti)[0] : undefined,
        );
        chiudi();
      }}
    >
      <TitoloFinestra onChiudi={chiudi}>{t('condividi.titolo')}</TitoloFinestra>
      {iniziali ? (
        <>
          <b className="wrap-anywhere">{nomi(scelti).join(', ')}</b>
          {!!inclusi.length && (
            <p className="soft m-0 wrap-anywhere">
              {t('condividi.include', { nomi: inclusi.join(', ') })}
            </p>
          )}
        </>
      ) : (
        <>
          <p className="soft m-0">{t('condividi.aiuto')}</p>
          <label className="radio">
            <input
              type="checkbox"
              checked={!esclusi.size}
              onChange={(e) =>
                imposta(
                  voci.map((v) => v.chiave),
                  e.target.checked,
                )
              }
            />
            <b>{t('condividi.tutto')}</b>
          </label>
          {TIPI.map((kind) => {
            const suoi = voci.filter((v) => v.kind === kind);
            return (
              !!suoi.length && (
                <fieldset key={kind}>
                  <legend>{t(TITOLI[kind])}</legend>
                  {suoi.map(({ chiave, nome }) => {
                    const per = servono.get(chiave);
                    return (
                      <label key={chiave} className="radio">
                        <input
                          type="checkbox"
                          checked={!!per || scelti.has(chiave)}
                          disabled={!!per}
                          onChange={(e) => imposta([chiave], e.target.checked)}
                        />
                        <span className="min-w-0 wrap-anywhere">
                          {nome}
                          {per && (
                            <small className="soft block">
                              {t('scambio.serveA', { nome: per })}
                            </small>
                          )}
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
              )
            );
          })}
        </>
      )}
      <Campo
        name="nick"
        testo={t('condividi.nick')}
        val={nick}
        maxLength={MAX_NICK}
      />
      <p className="soft m-0">{t('condividi.aiutoNick')}</p>
      <button className="main" disabled={!scelti.size}>
        {t('condividi.scarica')}
      </button>
      {SVILUPPATORE && (
        <button id="inviaDev" disabled={!scelti.size}>
          {t('condividi.invia')}
        </button>
      )}
      <Tasto onClick={chiudi}>{t('scambio.annulla')}</Tasto>
    </form>
  );
}
