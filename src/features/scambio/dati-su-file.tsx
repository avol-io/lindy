import { useRef, useState } from 'react';
import { apri, impostaNick, useApp } from '../../app/stato';
import { CampoDiretto } from '../../app/ui/campo';
import { Tasto } from '../../app/ui/tasto';
import { useTesti } from '../../i18n';
import { MAX_NICK } from '../../lib/model';
import { leggiFile } from '../../lib/scambio';

/** Nick, Condividi e Carica file, nelle Impostazioni. */
export function DatiSuFile() {
  const { t } = useTesti();
  const io = useApp((s) => s.D.io);
  const campo = useRef<HTMLInputElement>(null);
  const [errore, setErrore] = useState(false);

  async function carica(f: File) {
    setErrore(false);
    try {
      apri({ tipo: 'anteprima', file: leggiFile(await f.text()) });
    } catch {
      setErrore(true);
    }
  }

  return (
    <fieldset>
      <legend>{t('scambio.dati')}</legend>
      {/* Si chiede alla prima esportazione: qui si cambia. */}
      {io?.nick && (
        <label>
          {t('condividi.tuoNick')}
          <CampoDiretto
            val={io.nick}
            maxLength={MAX_NICK}
            autoComplete="off"
            onSalva={impostaNick}
          />
        </label>
      )}
      <div className="two">
        <Tasto onClick={() => apri({ tipo: 'condividi' })}>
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
