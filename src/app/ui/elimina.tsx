import { useEffect, useState } from 'react';
import { useTesti } from '../../i18n';
import { Segno } from './segno';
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

/**
 * La × accanto a un titolo. Se si perderebbero dei passi chiede conferma: un
 * secondo tocco entro pochi secondi, poi torna com'era.
 */
export function Togli({
  nome,
  vuoto,
  onElimina,
}: {
  nome: string;
  vuoto: boolean;
  onElimina: () => void;
}) {
  const { t } = useTesti();
  const [conferma, setConferma] = useState(false);
  useEffect(() => {
    if (!conferma) return;
    const timer = setTimeout(() => setConferma(false), 4000);
    return () => clearTimeout(timer);
  }, [conferma]);
  return (
    <Tasto
      className={conferma ? 'mini warn' : 'icona togli'}
      aria-label={t(
        conferma ? 'struttura.conferma' : 'struttura.eliminaParte',
        {
          nome,
        },
      )}
      onClick={() => (vuoto || conferma ? onElimina() : setConferma(true))}
    >
      {conferma ? t('struttura.confermaBreve') : <Segno n="chiudi" />}
    </Tasto>
  );
}
