import { compareVersions, unseenVersions, type VersionNotes } from './novita';

vi.mock('../../lib/build-info', () => ({
  APP_BUILD: { version: 'v1.0.0-beta.9' },
}));

const lista = (...v: string[]): VersionNotes[] =>
  v.map((version) => ({ version, changes: [] }));
const nomi = (v: VersionNotes[]) => v.map((x) => x.version);

it('ordina le beta per numero e prima della loro stabile', () => {
  const v = ['v1.1.0-beta.1', 'v1.0.0', 'v1.0.0-beta.10', 'v1.0.0-beta.9'];
  expect(v.sort((a, b) => compareVersions(a, b) ?? 0)).toEqual([
    'v1.0.0-beta.9',
    'v1.0.0-beta.10',
    'v1.0.0',
    'v1.1.0-beta.1',
  ]);
  expect(compareVersions('v1.0.0', 'v1.0.0')).toBe(0);
  expect(compareVersions('v1.0.0-beta.9-2-gabc1234', 'v1.0.0')).toBeUndefined();
});

describe('unseenVersions', () => {
  const v = lista(
    'v1.0.0-beta.14',
    'v1.0.0-beta.13',
    'v1.0.0-beta.10',
    'v1.0.0-beta.8',
  );
  it('va dalla versione vista, elencata o no, a quella indicata', () => {
    expect(nomi(unseenVersions(v, 'v1.0.0-beta.9', 'v1.0.0-beta.13'))).toEqual([
      'v1.0.0-beta.13',
      'v1.0.0-beta.10',
    ]);
  });
  it('se quella vista è una build locale parte da quella in uso', () => {
    expect(nomi(unseenVersions(v, 'dev', 'v1.0.0-beta.10'))).toEqual([
      'v1.0.0-beta.10',
    ]);
  });
  it('per una build locale mostra solo la più recente', () => {
    expect(nomi(unseenVersions(v, 'dev', 'dev'))).toEqual(['v1.0.0-beta.14']);
  });
});
