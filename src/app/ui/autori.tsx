// Chi ha creato un elemento e chi l'ha modificato per ultimo. I puntini aprono
// la catena completa.
import { useState } from 'react';
import { useTesti } from '../../i18n';
import { LINDY, sonoIo, type Autore } from '../../lib/model';
import { useApp } from '../stato';
import { Segno } from './segno';
import { Tasto } from './tasto';

export function Autori({
  autori,
  testo,
}: {
  autori: Autore[];
  /** Al posto di "Autore". */
  testo?: string;
}) {
  const { t, lingua } = useTesti();
  const D = useApp((s) => s.D);
  const [aperta, setAperta] = useState(false);
  const nome = (a: Autore) => {
    if (a.cod === LINDY) return 'Lindy Hop';
    return sonoIo(D, a.cod) ? t('autori.tu') : a.nick || t('autori.senzaNome');
  };
  const data = new Intl.DateTimeFormat(lingua, { dateStyle: 'medium' });
  const primo = autori[0];
  const ultimo = autori.at(-1);
  return (
    <div className="soft text-sm">
      <div className="flex flex-wrap items-center gap-x-1.5 wrap-anywhere">
        <span>{testo ?? t('autori.titolo')}:</span>
        <b>{primo ? nome(primo) : t('autori.ignoto')}</b>
        {autori.length > 2 ? (
          <Tasto
            className="icona"
            aria-label={t('autori.tutti')}
            aria-expanded={aperta}
            onClick={() => setAperta(!aperta)}
          >
            <Segno n="puntini" />
          </Tasto>
        ) : (
          autori.length > 1 && <Segno n="avanti" />
        )}
        {ultimo && autori.length > 1 && <b>{nome(ultimo)}</b>}
      </div>
      {aperta && autori.length > 2 && (
        <ol className="m-0 grid gap-1 pl-5 wrap-anywhere">
          {autori.map((a, i) => (
            <li key={i}>
              {nome(a)}
              {!!a.quando && `, ${data.format(a.quando)}`}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
