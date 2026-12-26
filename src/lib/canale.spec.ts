import { CANALI } from './canale';

const { production, beta } = CANALI;

it('i canali non si confondono, pur avendo la stessa origine', () => {
  for (const c of [production, beta]) {
    expect(c.base).toMatch(/^\/.+\/$/); // barra finale: /lindy/ non copre /lindy-beta/
    expect(c.prefisso).toMatch(/\.$/);
  }
  expect(beta.prefisso.startsWith(production.prefisso)).toBe(false);
  expect(beta.base.startsWith(production.base)).toBe(false);
  expect(beta.drive.app).not.toBe(production.drive.app);
});
it('nessun file cancella o legge dati fuori dal prefisso', () => {
  const sorgenti = import.meta.glob('/src/**/*.{ts,tsx}', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>;
  for (const [file, testo] of Object.entries(sorgenti)) {
    if (/\.spec\.|test-setup/.test(file)) continue;
    expect(testo, file).not.toMatch(/Storage\.clear\(|caches\.delete\(/);
    // Le chiavi passano da chiave(), mai scritte per esteso.
    expect(testo, file).not.toMatch(/Storage\.\w+\(\s*['"`]/);
  }
});
