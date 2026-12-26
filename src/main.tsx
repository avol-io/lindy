import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/app';
import { avvia } from './app/stato';
import { registerServiceWorker } from './lib/pwa/register';
import './stili/index.css';

avvia();
registerServiceWorker();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
