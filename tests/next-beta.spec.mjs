import { betaDelCommit, prossimaBeta } from '../scripts/next-beta.mjs';

describe('prossimaBeta', () => {
  it('parte da 1.0.0-beta.1 senza release', () => {
    expect(prossimaBeta([])).toBe('v1.0.0-beta.1');
    expect(prossimaBeta(['v1.0.0-beta.1', 'v1.0.0-beta.2'])).toBe(
      'v1.0.0-beta.3',
    );
  });
  it('dopo una release passa alla minor successiva e riparte da 1', () => {
    expect(prossimaBeta(['v1.0.0-beta.9', 'v1.0.0'])).toBe('v1.1.0-beta.1');
    expect(prossimaBeta(['v1.0.0', 'v1.1.3', 'v1.1.0-beta.4'])).toBe(
      'v1.2.0-beta.1',
    );
  });
  it('ordina per numero, non per testo', () => {
    const tags = ['v1.9.0', 'v1.10.0', 'v1.11.0-beta.9', 'v1.11.0-beta.10'];
    expect(prossimaBeta(tags)).toBe('v1.11.0-beta.11');
  });
  it('usa NEXT_VERSION solo se è più alta', () => {
    expect(prossimaBeta(['v1.4.0'], '2.0.0')).toBe('v2.0.0-beta.1');
    expect(prossimaBeta(['v1.4.0'], '1.5.0')).toBe('v1.5.0-beta.1');
    expect(prossimaBeta(['v1.4.0'], '1.2.0')).toBe('v1.5.0-beta.1');
    expect(() => prossimaBeta([], '2.0')).toThrow(/NEXT_VERSION/);
  });
  it('ignora i tag che non sono versioni', () => {
    expect(prossimaBeta(['v2', 'prova', 'v3.0.0-rc.1'])).toBe('v1.0.0-beta.1');
  });
  it('riusa il tag beta del commit', () => {
    expect(betaDelCommit(['v1.0.0-beta.2', 'v1.0.0-beta.10', 'v1.0.0'])).toBe(
      'v1.0.0-beta.10',
    );
    expect(betaDelCommit(['v1.0.0'])).toBeUndefined();
  });
});
