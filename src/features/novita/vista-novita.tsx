// Pagina Novità: storico, versione in uso, ricerca di aggiornamenti.
import { Tasto } from '../../app/ui/tasto';
import { useTesti } from '../../i18n';
import { APP_BUILD } from '../../lib/build-info';
import { checkForUpdate, useUpdate } from '../../lib/pwa/update';
import { Installa } from './installa';
import { NoteVersione } from './note-versione';
import { useWhatsNew } from './novita';

function Versione() {
  const { t } = useTesti();
  const { available, needRefresh, checking, lastCheck, next } = useUpdate();
  const esito = needRefresh
    ? next
      ? t('aggiornamento.bannerVersione', { versione: next.version })
      : t('aggiornamento.banner')
    : !available
      ? t('novita.nonDisponibile')
      : lastCheck === 'upToDate'
        ? t('novita.aggiornata')
        : lastCheck === 'downloading'
          ? t('novita.scarico')
          : lastCheck === 'error'
            ? t('novita.erroreCerca')
            : '';
  return (
    <section className="grid justify-items-start gap-2 rounded-2xl bg-card p-4 shadow-sm">
      <p>
        <span className="soft">{t('novita.inUso')}</span>{' '}
        <b>
          {APP_BUILD.releaseUrl ? (
            <a href={APP_BUILD.releaseUrl} target="_blank" rel="noreferrer">
              {APP_BUILD.version}
            </a>
          ) : (
            APP_BUILD.version
          )}
        </b>
      </p>
      {needRefresh ? (
        <Installa className="main" />
      ) : (
        <Tasto
          disabled={checking || !available}
          onClick={() => void checkForUpdate()}
        >
          {checking ? t('novita.cerco') : t('novita.cerca')}
        </Tasto>
      )}
      <p className="soft" role="status">
        {esito}
      </p>
    </section>
  );
}

export function VistaNovita() {
  const { t } = useTesti();
  const next = useUpdate((s) => s.next?.version);
  const { data, errore, riprova } = useWhatsNew(true, next);
  return (
    <div className="grid gap-3 py-2">
      <h2>{t('novita.titolo')}</h2>
      <Versione />
      {data?.map((n) => (
        <NoteVersione key={n.version} note={n} />
      ))}
      {data?.length === 0 && <p className="empty">{t('novita.vuoto')}</p>}
      {!data && errore && (
        <div className="empty">
          <p>{t('novita.errore')}</p>
          <Tasto onClick={riprova}>{t('novita.riprova')}</Tasto>
        </div>
      )}
    </div>
  );
}
