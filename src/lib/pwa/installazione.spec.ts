import {
  dispositivo,
  installaApp,
  osservaInstallazione,
  useInstallazione,
} from './installazione';

const stato = () => useInstallazione.getState();
const invita = (outcome: 'accepted' | 'dismissed') => {
  const prompt = vi.fn(async () => undefined);
  dispatchEvent(
    Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome }),
    }),
  );
  return prompt;
};

beforeAll(osservaInstallazione);
beforeEach(() =>
  useInstallazione.setState({ installata: false, invito: undefined }),
);

it('ricorda che è installata, finché il browser non la propone di nuovo', () => {
  dispatchEvent(new Event('appinstalled'));
  expect(stato().installata).toBe(true);
  expect(localStorage.getItem('lindy.installata')).toBe('1');
  invita('dismissed');
  expect(stato().installata).toBe(false);
  expect(localStorage.getItem('lindy.installata')).toBeNull();
});

it('usa l’invito del browser una volta sola', async () => {
  expect(await installaApp()).toBe(false);
  const prompt = invita('accepted');
  expect(await installaApp()).toBe(true);
  expect(await installaApp()).toBe(false);
  expect(prompt).toHaveBeenCalledTimes(1);
  invita('dismissed');
  expect(await installaApp()).toBe(false);
});

it.each([
  ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)', 5, 'iphone'],
  ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5, 'iphone'],
  ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0, 'computer'],
  ['Mozilla/5.0 (Linux; Android 10; K)', 5, 'android'],
  ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 10, 'computer'],
])('%s con %i tocchi: %s', (userAgent, maxTouchPoints, atteso) => {
  expect(dispositivo({ userAgent, maxTouchPoints })).toBe(atteso);
});
