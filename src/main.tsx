import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Tasto } from './app/ui/tasto';
import i18n from './i18n';
import { caricaBase } from './lib/base';
import './lib/preferenze';
import { osservaInstallazione } from './lib/pwa/installazione';
import { registerServiceWorker } from './lib/pwa/register';
import './stili/index.css';

const radice = createRoot(document.getElementById('root')!);

osservaInstallazione();

async function parti() {
  await caricaBase();
  // Solo adesso: lo store legge i dati appena importato, e gli serve la base.
  const [{ App }, { avvia }] = await Promise.all([
    import('./app/app'),
    import('./app/stato'),
  ]);
  avvia();
  radice.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

parti()
  .catch((e) => {
    console.error(e);
    radice.render(
      <div className="empty">
        <p>{i18n.t('avvio.errore')}</p>
        <Tasto className="main" onClick={() => location.reload()}>
          {i18n.t('avvio.riprova')}
        </Tasto>
      </div>,
    );
  })
  // Anche dopo un errore: una versione nuova può risolverlo.
  .finally(registerServiceWorker);
