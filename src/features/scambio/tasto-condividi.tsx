import { useState } from 'react';
import { apri } from '../../app/stato';
import { Tasto } from '../../app/ui/tasto';
import { useTesti } from '../../i18n';
import type { Tipo } from '../../lib/model';
import { useNonSalvato } from '../../lib/non-salvato';
import { chiaveDi } from '../../lib/scambio';

/** Condivide un elemento con ciò che gli serve, com'è salvato. */
export function TastoCondividi({
  kind,
  id,
  className,
}: {
  kind: Tipo;
  id: string;
  className?: string;
}) {
  const { t } = useTesti();
  const daSalvare = useNonSalvato((s) => s.motivi.includes('modulo'));
  const [provato, setProvato] = useState(false);
  return (
    <>
      <Tasto
        className={className}
        onClick={() => {
          if (daSalvare) return setProvato(true);
          apri({ tipo: 'condividi', scelti: [chiaveDi(kind, id)] });
        }}
      >
        {t('scambio.condividi')}
      </Tasto>
      {provato && daSalvare && (
        <span role="alert" className="text-(--warn)">
          {t('condividi.primaSalva')}
        </span>
      )}
    </>
  );
}
