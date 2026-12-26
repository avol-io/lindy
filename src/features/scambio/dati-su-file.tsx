import { useRef, useState } from 'react';
import { apri, useApp } from '../../app/stato';
import { Tasto } from '../../app/ui/tasto';
import { useTesti } from '../../i18n';
import { CANALE } from '../../lib/build-info';
import { sanitize, type Doc } from '../../lib/model';
import { esporta } from '../../lib/scambio';

function scarica(doc: Doc) {
  const oggi = new Date().toLocaleDateString('sv-SE'); // AAAA-MM-GG
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(doc, null, 1)], { type: 'application/json' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = `${CANALE.nomeBreve} - ${oggi}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Condividi e Carica file, nelle Impostazioni. */
export function DatiSuFile() {
  const { t, lingua } = useTesti();
  const campo = useRef<HTMLInputElement>(null);
  const [errore, setErrore] = useState(false);

  async function carica(f: File) {
    setErrore(false);
    try {
      apri({ tipo: 'anteprima', file: sanitize(JSON.parse(await f.text())) });
    } catch {
      setErrore(true);
    }
  }

  return (
    <fieldset>
      <legend>{t('scambio.dati')}</legend>
      <div className="two">
        <Tasto onClick={() => scarica(esporta(useApp.getState().D, lingua))}>
          {t('scambio.condividi')}
        </Tasto>
        <Tasto onClick={() => campo.current!.click()}>
          {t('scambio.carica')}
        </Tasto>
      </div>
      <input
        ref={campo}
        type="file"
        hidden
        accept=".json,application/json"
        aria-label={t('scambio.carica')}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = ''; // così si può riprovare con lo stesso file
          if (f) void carica(f);
        }}
      />
      <p className="soft m-0">{t('scambio.aiuto')}</p>
      {errore && (
        <p role="alert" className="m-0 text-(--warn)">
          {t('scambio.errore')}
        </p>
      )}
    </fieldset>
  );
}
