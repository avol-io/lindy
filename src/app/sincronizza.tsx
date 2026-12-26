import { useTesti } from '../i18n';
import { drive, useApp } from './stato';
import { useErroreDrive } from './testo-drive';
import { Tasto } from './ui/tasto';

/** "Sincronizza ora", nelle Impostazioni. Solo per chi usa Drive su questo dispositivo. */
export function Sincronizza() {
  const { t, lingua } = useTesti();
  const { busy, ultimaSync, collegato, ricordato } = useApp();
  const errore = useErroreDrive();
  if (!collegato && !ricordato) return null;
  const quando =
    ultimaSync &&
    new Intl.DateTimeFormat(lingua, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(ultimaSync);
  return (
    <fieldset>
      <legend>Google Drive</legend>
      <Tasto disabled={busy} onClick={drive.sincronizzaOra}>
        {busy ? t('drive.sincronizza') : t('drive.sincronizzaOra')}
      </Tasto>
      <p className="soft m-0">
        {quando ? t('drive.ultima', { quando }) : t('drive.maiSincronizzato')}
      </p>
      {errore && !busy && (
        <p role="alert" className="m-0 text-(--warn)">
          {errore}
        </p>
      )}
    </fieldset>
  );
}
