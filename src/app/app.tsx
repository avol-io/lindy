import { useLayoutEffect, useRef } from 'react';
import { VistaBlocchi } from '../features/blocchi/vista-blocchi';
import { BannerAggiornamento } from '../features/novita/banner';
import { DialoghiAvvio } from '../features/novita/dialoghi-avvio';
import { VistaNovita } from '../features/novita/vista-novita';
import { VistaPassi } from '../features/passi/vista-passi';
import { VistaSequenze } from '../features/sequenze/vista-sequenze';
import { useTesti } from '../i18n';
import { Finestre } from './finestre';
import { Intestazione } from './intestazione';
import { Navigazione } from './navigazione';
import { elementi, useApp, useContesto } from './stato';
import { Tasto } from './ui/tasto';
import { useTrascinamento } from './use-trascinamento';

function Vuoto({ vista }: { vista: 'sequenze' | 'blocchi' }) {
  const { t } = useTesti();
  return (
    <div className="empty">
      <h2>{t(`${vista}.vuotoTitolo`)}</h2>
      <p>{t(`${vista}.vuotoTesto`)}</p>
      <Tasto className="main" onClick={elementi.nuovo}>
        {t(`${vista}.crea`)}
      </Tasto>
    </div>
  );
}

function Vista() {
  const view = useApp((s) => s.view);
  const c = useContesto();
  if (view === 'passi') return <VistaPassi />;
  if (view === 'novita') return <VistaNovita />;
  if (!c) return <Vuoto vista={view} />;
  return 'sezioni' in c.o ? (
    <VistaSequenze o={c.o} c={c} />
  ) : (
    <VistaBlocchi c={c} />
  );
}

export function App() {
  const main = useRef<HTMLElement>(null);
  useTrascinamento(main);
  // Porta il punto di lavoro sopra il foglio "Prossimo", dopo averlo disegnato.
  const mostra = useApp((s) => s.mostra);
  useLayoutEffect(() => {
    if (!mostra) return;
    const punto =
      document.querySelector('.pezzo.sel') ??
      document.querySelector('.segnaposto.sel') ??
      document.querySelector('.cursore');
    punto?.closest('.riga')?.scrollIntoView({ block: 'nearest' });
  }, [mostra]);
  return (
    <>
      <Intestazione />
      <BannerAggiornamento />
      <main id="main" ref={main}>
        <Vista />
      </main>
      <Navigazione />
      <Finestre />
      <DialoghiAvvio />
    </>
  );
}
