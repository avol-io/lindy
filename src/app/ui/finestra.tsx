import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useTesti } from '../../i18n';
import { segnala } from '../../lib/non-salvato';
import { Segno } from './segno';
import { Tasto } from './tasto';

/** C'è qualcosa di scritto e non ancora confermato? */
function modificata(d: HTMLElement): boolean {
  return [
    ...d.querySelectorAll<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >('input,select,textarea'),
  ].some((e) => {
    if (e instanceof HTMLSelectElement)
      return [...e.options].some((o) => o.selected !== o.defaultSelected);
    if (e instanceof HTMLInputElement && /^(radio|checkbox)$/.test(e.type))
      return e.checked !== e.defaultChecked;
    return e.value.trim() !== e.defaultValue.trim();
  });
}

/**
 * Finestra sopra la pagina. Mentre ha campi modificati e non confermati lo
 * segnala, così un aggiornamento non li fa perdere (lib/non-salvato.ts).
 */
export function Finestra({
  tipo,
  seleziona,
  onChiudi,
  children,
}: {
  tipo: string;
  /** Seleziona il testo di questo campo appena aperta. */
  seleziona?: string;
  onChiudi: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const controlla = () => segnala('modulo', modificata(ref.current!));

  useLayoutEffect(() => {
    const d = ref.current!;
    d.showModal();
    if (seleziona)
      d.querySelector<HTMLInputElement>(`[name=${seleziona}]`)?.select();
    return () => {
      d.close();
      segnala('modulo', false);
    };
  }, [seleziona]);
  // Anche dopo un salvataggio, che cambia i valori di partenza.
  useEffect(controlla);

  return (
    <dialog
      ref={ref}
      id="dlg"
      className={tipo}
      aria-labelledby="dlgT"
      onInput={controlla}
      onChange={controlla}
      onClose={() => {
        if (ref.current && !ref.current.open) onChiudi();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onChiudi(); // tocco fuori dalla finestra
      }}
    >
      {children}
    </dialog>
  );
}

export function TitoloFinestra({
  children,
  onChiudi,
}: {
  children: ReactNode;
  onChiudi: () => void;
}) {
  const { t } = useTesti();
  return (
    <div className="capo">
      <h2 id="dlgT">{children}</h2>
      <Tasto
        className="icona"
        aria-label={t('comuni.chiudi')}
        onClick={onChiudi}
      >
        <Segno n="chiudi" />
      </Tasto>
    </div>
  );
}
