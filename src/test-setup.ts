import '@testing-library/jest-dom/vitest';
import { readFileSync } from 'node:fs';
import { cleanup } from '@testing-library/react';
import { impostaBase } from './lib/model';

// Una base fissa per le prove. Quella vera la controlla lib/base.spec.ts.
const file = (lingua: string) =>
  JSON.parse(readFileSync(`tests/base/${lingua}.json`, 'utf8'));
impostaBase({ it: file('it'), en: file('en') });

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
  // Come nei browser, l'evento arriva dopo.
  queueMicrotask(() => this.dispatchEvent(new Event('close')));
};
// jsdom non ha Blob.text().
Blob.prototype.text ??= function () {
  return new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => no(r.error);
    r.readAsText(this);
  });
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
