import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';

// jsdom non ha matchMedia.
window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }) as unknown as MediaQueryList;

// jsdom non apre le finestre: bastano `open` e l'evento `close`.
HTMLDialogElement.prototype.showModal ??= function () {
  this.setAttribute('open', '');
};
HTMLDialogElement.prototype.close ??= function () {
  if (!this.open) return;
  this.removeAttribute('open');
  this.dispatchEvent(new Event('close'));
};
Element.prototype.scrollIntoView ??= () => undefined;
window.scrollTo = () => undefined;

// Dopo gli aggiusti qui sopra: preferenze.ts usa matchMedia appena caricato.
const { default: i18n } = await import('./i18n');

beforeEach(async () => {
  await i18n.changeLanguage('it');
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});
