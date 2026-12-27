import { useState } from 'react';
import { chiudi } from '../../app/stato';
import { TitoloFinestra } from '../../app/ui/finestra';
import { Tasto } from '../../app/ui/tasto';
import { useTesti } from '../../i18n';
import {
  dispositivo,
  installaApp,
  useInstallazione,
  type Dispositivo,
} from '../../lib/pwa/installazione';
import { FIGURE } from './figure';

const DISPOSITIVI = ['iphone', 'android', 'computer'] as const;
const PASSAGGI = {
  iphone: ['iphone1', 'iphone2', 'iphone3'],
  android: ['android1', 'android2', 'android3'],
  computer: ['computer1', 'computer2'],
} as const satisfies Record<Dispositivo, readonly string[]>;

/** Come installare l'app, per dispositivo: si parte da quello in uso. */
export function GuidaInstallazione() {
  const { t } = useTesti();
  const [d, scegli] = useState<Dispositivo>(() => dispositivo());
  const invito = useInstallazione((s) => s.invito);
  return (
    <div>
      <TitoloFinestra onChiudi={chiudi}>{t('installa.titolo')}</TitoloFinestra>
      <p className="soft">{t('installa.perche')}</p>
      {invito && (
        <Tasto
          className="main"
          onClick={async () => {
            if (await installaApp()) chiudi();
          }}
        >
          {t('installa.subito')}
        </Tasto>
      )}
      <div
        role="group"
        aria-label={t('installa.dispositivo')}
        className="dispositivi"
      >
        {DISPOSITIVI.map((k) => (
          <Tasto key={k} aria-pressed={k === d} onClick={() => scegli(k)}>
            {t(`installa.${k}`)}
          </Tasto>
        ))}
      </div>
      <ol className="passaggi">
        {PASSAGGI[d].map((k, i) => (
          <li key={k}>
            {FIGURE[d][i]}
            <p>
              <b>{i + 1}.</b> {t(`installa.${k}`)}
            </p>
          </li>
        ))}
      </ol>
      <p className="info">{t(`installa.${d}Nota`)}</p>
    </div>
  );
}
