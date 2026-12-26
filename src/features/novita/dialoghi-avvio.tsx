// Le schermate che l'app apre da sola: una versione nuova pronta, oppure le
// novità di una versione che si è installata da sola alla riapertura.
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Tasto } from '../../app/ui/tasto';
import { useTesti } from '../../i18n';
import { APP_BUILD, CANALE, LOGO_URL } from '../../lib/build-info';
import { useNonSalvato } from '../../lib/non-salvato';
import {
  markSeen,
  markUpdatePrompted,
  selectUpdatePrompt,
  useUpdate,
} from '../../lib/pwa/update';
import { Installa } from './installa';
import { NoteVersione } from './note-versione';
import {
  compareVersions,
  unseenVersions,
  useWhatsNew,
  type VersionNotes,
} from './novita';

function Schermata({
  titolo,
  intro,
  versioni,
  onChiudi,
  children,
}: {
  titolo: string;
  intro: string;
  versioni: VersionNotes[];
  onChiudi: () => void;
  /** Pulsanti in fondo. */
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="novita"
      aria-labelledby="novitaT"
      onClose={() => {
        if (ref.current && !ref.current.open) onChiudi();
      }}
    >
      <div className="mx-auto flex min-h-full max-w-xl flex-col gap-4 px-4">
        <div className="grid justify-items-center gap-3 pt-8 text-center">
          <img src={LOGO_URL} alt="" className="size-16 rounded-2xl" />
          <h2 id="novitaT">{titolo}</h2>
          <p className="soft">{intro}</p>
        </div>
        {versioni.map((n) => (
          <NoteVersione key={n.version} note={n} />
        ))}
        <div className="sticky bottom-0 mt-auto grid gap-2 bg-bg py-3 pb-[calc(12px+var(--safe))]">
          {children}
        </div>
      </div>
    </dialog>
  );
}

function VersionePronta() {
  const { t } = useTesti();
  const version = useUpdate((s) => s.next?.version) ?? '';
  const seen = useUpdate((s) => s.seen);
  const { data = [] } = useWhatsNew(true, version);
  return (
    <Schermata
      titolo={t('aggiornamento.pronta', {
        nome: CANALE.nomeBreve,
        versione: version,
      })}
      intro={t('aggiornamento.intro')}
      versioni={unseenVersions(data, seen, version)}
      onChiudi={markUpdatePrompted}
    >
      <Installa className="main" />
      <Tasto onClick={markUpdatePrompted}>{t('aggiornamento.dopo')}</Tasto>
    </Schermata>
  );
}

/** Versioni installate senza averne mostrato le novità. */
function useNovitaPerse(): VersionNotes[] {
  const seen = useUpdate((s) => s.seen);
  const indietro = (compareVersions(seen, APP_BUILD.version) ?? 0) < 0;
  const { data } = useWhatsNew(indietro);
  const perse =
    indietro && data ? unseenVersions(data, seen, APP_BUILD.version) : [];
  const nessuna = indietro && !!data && !perse.length;
  useEffect(() => {
    if (nessuna) markSeen(APP_BUILD.version);
  }, [nessuna]);
  return perse;
}

/**
 * Una schermata alla volta. Quella dell'aggiornamento aspetta che non ci sia
 * nulla di non salvato, perché installare ricarica la pagina.
 */
export function DialoghiAvvio() {
  const { t } = useTesti();
  const pronta = useUpdate(selectUpdatePrompt);
  const libero = useNonSalvato((s) => !s.motivi.length);
  const perse = useNovitaPerse();
  if (!libero) return null;
  if (pronta) return <VersionePronta />;
  if (!perse.length) return null;
  const { version } = APP_BUILD;
  const capito = () => markSeen(version);
  return (
    <Schermata
      titolo={t('aggiornamento.installata', {
        nome: CANALE.nomeBreve,
        versione: version,
      })}
      intro={t('aggiornamento.introInstallata')}
      versioni={perse}
      onChiudi={capito}
    >
      <Tasto className="main" onClick={capito}>
        {t('aggiornamento.capito')}
      </Tasto>
    </Schermata>
  );
}
