import { Tasto } from '../../app/ui/tasto';
import { useTesti } from '../../i18n';
import { useNonSalvato } from '../../lib/non-salvato';
import { applyUpdate } from '../../lib/pwa/update';

/** "Installa ora": spento finché ci sono modifiche non salvate. */
export function Installa({ className }: { className?: string }) {
  const { t } = useTesti();
  const bloccato = useNonSalvato((s) => s.motivi.length > 0);
  return (
    <Tasto
      className={className}
      disabled={bloccato}
      title={bloccato ? t('aggiornamento.primaSalva') : undefined}
      onClick={() => applyUpdate()}
    >
      {t('aggiornamento.installa')}
    </Tasto>
  );
}
