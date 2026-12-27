import { useTesti } from '../i18n';
import { useInstallazione } from '../lib/pwa/installazione';
import { apri, useApp, vai } from './stato';
import { Disco, Impronte, Scarpa, Telefono } from './ui/simboli';
import { Tasto } from './ui/tasto';

const VOCI = [
  ['sequenze', Disco],
  ['blocchi', Impronte],
  ['passi', Scarpa],
] as const;

export function Navigazione() {
  const { t } = useTesti();
  const view = useApp((s) => s.view);
  const installata = useInstallazione((s) => s.installata);
  return (
    <nav aria-label={t('nav.sezioni')}>
      {VOCI.map(([v, Icona]) => (
        <Tasto
          key={v}
          aria-current={v === view ? 'page' : undefined}
          onClick={() => vai(v)}
        >
          <Icona />
          {t(`nav.${v}`)}
        </Tasto>
      ))}
      {!installata && (
        <Tasto
          id="installaBtn"
          aria-haspopup="dialog"
          onClick={() => apri({ tipo: 'installa' })}
        >
          <Telefono />
          {t('nav.installa')}
        </Tasto>
      )}
    </nav>
  );
}
