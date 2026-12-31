// "Invia allo sviluppatore": account Google, nick, messaggio e consensi.
import { useEffect, useState } from 'react';
import { chiudi, drive, impostaNick, useApp } from '../../app/stato';
import { testoErrore } from '../../app/testo-drive';
import { Campo, invio } from '../../app/ui/campo';
import { TitoloFinestra } from '../../app/ui/finestra';
import { Tasto } from '../../app/ui/tasto';
import { useTesti } from '../../i18n';
import { emailAccount } from '../../lib/drive/google';
import { inviaAlloSviluppatore } from '../../lib/drive/invio';
import { autoriDi, KINDS, LINDY, MAX_NICK, sonoIo } from '../../lib/model';
import { esporta } from '../../lib/scambio';

const LICENZA = {
  it: 'https://creativecommons.org/licenses/by/4.0/deed.it',
  en: 'https://creativecommons.org/licenses/by/4.0/deed.en',
};
const CONSENSI = ['liberatoria', 'privacy', 'eta'] as const;

export function Invia({ scelti }: { scelti?: string[] }) {
  const { t, lingua } = useTesti();
  const D = useApp((s) => s.D);
  const collegato = useApp((s) => s.collegato);
  const [email, setEmail] = useState('');
  const [stato, setStato] = useState<'scrivi' | 'invio' | 'fatto'>('scrivi');
  const [errore, setErrore] = useState('');
  const fallito = (e: unknown) => {
    console.error(e);
    setErrore(testoErrore(t, (e as { code?: string })?.code ?? 'altro'));
  };

  useEffect(() => {
    if (!collegato) return;
    let attuale = true;
    emailAccount().then(
      (x) => attuale && setEmail(x),
      () => attuale && setEmail(''),
    );
    return () => {
      attuale = false;
    };
  }, [collegato]);

  const file = esporta(D, lingua, scelti && new Set(scelti));
  const altrui = KINDS.flatMap((kind) =>
    file[kind].filter((o) =>
      autoriDi(D, kind, o).some((a) => a.cod !== LINDY && !sonoIo(D, a.cod)),
    ),
  );

  if (stato === 'fatto')
    return (
      <div>
        <TitoloFinestra onChiudi={chiudi}>{t('invia.fatto')}</TitoloFinestra>
        <p className="m-0" role="status">
          {t('invia.grazie')}
        </p>
        <Tasto className="main" onClick={chiudi}>
          {t('comuni.chiudi')}
        </Tasto>
      </div>
    );

  return (
    <form
      onSubmit={invio(async (v) => {
        if (stato === 'invio' || !v.nick) return;
        setStato('invio');
        setErrore('');
        try {
          await drive.accedi();
          // L'account può essere cambiato: vale quello di adesso, se è quello mostrato.
          const attuale = await emailAccount();
          if (!attuale || attuale !== email) {
            setEmail(attuale);
            setErrore(t('invia.account'));
            return setStato('scrivi');
          }
          impostaNick(v.nick);
          await inviaAlloSviluppatore(
            esporta(useApp.getState().D, lingua, scelti && new Set(scelti)),
            {
              nick: v.nick,
              email: attuale,
              messaggio: v.messaggio,
              lingua,
              consensi: CONSENSI.map((k) => t(`invia.${k}`)),
            },
          );
          setStato('fatto');
        } catch (e) {
          fallito(e);
          setStato('scrivi');
        }
      })}
    >
      <TitoloFinestra onChiudi={chiudi}>{t('invia.titolo')}</TitoloFinestra>
      <p className="m-0">{t('invia.intro')}</p>
      <p className="soft m-0 wrap-anywhere">
        {[...file.sequenze, ...file.blocchi, ...file.passi]
          .map((o) => o.nome)
          .join(', ')}
      </p>
      <fieldset>
        <legend>{t('invia.accountGoogle')}</legend>
        {email ? (
          <b className="wrap-anywhere">{email}</b>
        ) : (
          <>
            <p className="soft m-0">{t('invia.serveGoogle')}</p>
            <Tasto
              onClick={() => {
                setErrore('');
                drive.accedi().then(emailAccount).then(setEmail).catch(fallito);
              }}
            >
              {t('drive.collega')}
            </Tasto>
          </>
        )}
      </fieldset>
      <Campo
        name="nick"
        testo={t('invia.nick')}
        val={D.io?.nick}
        required
        maxLength={MAX_NICK}
      />
      <label>
        {t('invia.messaggio')}
        <textarea name="messaggio" rows={3} maxLength={1000} />
      </label>
      {!!altrui.length && (
        <p className="m-0 text-(--warn) wrap-anywhere">
          {t('invia.altrui', { nomi: altrui.map((o) => o.nome).join(', ') })}
        </p>
      )}
      <fieldset>
        <legend>{t('invia.consensi')}</legend>
        {CONSENSI.map((k) => (
          <label key={k} className="radio">
            <input type="checkbox" name={k} required />
            <span className="min-w-0">{t(`invia.${k}`)}</span>
          </label>
        ))}
        <a href={LICENZA[lingua]} target="_blank" rel="noreferrer">
          {t('invia.leggiLicenza')}
        </a>
        <a
          href={`${import.meta.env.BASE_URL}privacy.html#${lingua}`}
          target="_blank"
          rel="noreferrer"
        >
          {t('impostazioni.privacy')}
        </a>
      </fieldset>
      <button className="main" disabled={!email || stato === 'invio'}>
        {stato === 'invio' ? t('invia.inCorso') : t('invia.invia')}
      </button>
      <p role="alert" className="bad">
        {errore}
      </p>
    </form>
  );
}
