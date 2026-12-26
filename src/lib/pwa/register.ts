import { registerSW } from 'virtual:pwa-register';
import {
  markUpdateReady,
  ricaricaQuandoSiPuo,
  watchForUpdates,
} from './update';

/** Registra il service worker, che rende l'app utilizzabile senza rete. */
export function registerServiceWorker() {
  registerSW({
    onNeedRefresh: markUpdateReady,
    onNeedReload: ricaricaQuandoSiPuo,
    onRegisteredSW: (_url, registration) => {
      if (registration) watchForUpdates(registration);
    },
    onRegisterError: (e) => console.warn('Uso offline non disponibile', e),
  });
  // Installando da una scheda cambia versione anche per le altre: si ricaricano
  // anche loro, ma ognuna aspetta le proprie modifiche non salvate.
  if (navigator.serviceWorker?.controller)
    navigator.serviceWorker.addEventListener(
      'controllerchange',
      ricaricaQuandoSiPuo,
    );
}
