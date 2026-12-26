import { useState } from 'react';
import { useTesti } from '../../i18n';
import { Tasto } from './tasto';

/** "Elimina": al primo tocco chiede conferma, senza perdere ciò che si stava scrivendo. */
export function Elimina({
  impedito,
  onElimina,
}: {
  /** Controlla se si può; se non si può avvisa e restituisce true. */
  impedito: () => boolean;
  onElimina: () => void;
}) {
  const { t } = useTesti();
  const [conferma, setConferma] = useState(false);
  return (
    <Tasto
      className="warn"
      onClick={() => {
        if (impedito()) return;
        if (conferma) onElimina();
        else setConferma(true);
      }}
    >
      {conferma ? t('comuni.confermaElimina') : t('comuni.elimina')}
    </Tasto>
  );
}
