import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { VersionNotes } from '../features/novita/novita';
import i18n from '../i18n';
import { segnala, useNonSalvato } from '../lib/non-salvato';
import { useInstallazione } from '../lib/pwa/installazione';
import * as update from '../lib/pwa/update';
import { App } from './app';
import { elementi, passi, ripartiDaCapo, trenino, useApp, vai } from './stato';

vi.mock('../lib/build-info', async (originale) => ({
  ...(await originale<typeof import('../lib/build-info')>()),
  APP_BUILD: { version: 'v1.0.0', channel: 'production' },
}));

const elenco = (...versioni: string[]): VersionNotes[] =>
  versioni.map((version) => ({
    version,
    changes: [{ type: 'new', it: `Nella ${version}`, en: `In ${version}` }],
  }));
const pubblica = (v: VersionNotes[]) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(v)),
  );
const pronta = (version: string) =>
  act(() =>
    update.useUpdate.setState({ needRefresh: true, next: { version } }),
  );
const mostrate = () =>
  screen.queryAllByText(/^Nella v/).map((e) => e.textContent);
const premi = (nome: string) =>
  userEvent.click(screen.getByRole('button', { name: nome }));
const annuncio = (v: string) =>
  screen.queryByRole('dialog', { name: `Lindy Hop ${v} è pronta` });

beforeEach(() => {
  ripartiDaCapo();
  update.resetUpdate();
  pubblica(elenco('v1.3.0', 'v1.2.0', 'v1.1.0', 'v1.0.0', 'v0.9.0'));
});
afterEach(() => {
  act(() => ripartiDaCapo());
  segnala('memoria', false);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('novità e aggiornamenti', () => {
  it('al primo avvio non mostra nulla', async () => {
    render(<App />);
    await act(async () => undefined);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('annuncia la versione pronta con tutte le novità non viste, poi lascia il banner', async () => {
    render(<App />);
    pronta('v1.2.0');
    expect(annuncio('v1.2.0')).toBeInTheDocument();
    await screen.findByText('Nella v1.2.0');
    expect(mostrate()).toEqual(['Nella v1.2.0', 'Nella v1.1.0']);

    await premi('Più tardi');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('È pronta la versione v1.2.0.')).toBeVisible();

    pronta('v1.3.0');
    await screen.findByText('Nella v1.3.0');
    expect(mostrate()).toEqual(['Nella v1.3.0']);
  });

  it('mostra una volta le novità di una versione installata da sola', async () => {
    update.useUpdate.setState({ seen: 'v0.8.0' });
    render(<App />);
    await screen.findByRole('dialog', { name: 'Ora hai Lindy Hop v1.0.0' });
    expect(mostrate()).toEqual(['Nella v1.0.0', 'Nella v0.9.0']);
    await premi('Ho capito');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(update.useUpdate.getState().seen).toBe('v1.0.0');
  });

  it('se le novità non si leggono riprova al prossimo avvio', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    update.useUpdate.setState({ seen: 'v0.8.0' });
    render(<App />);
    await act(async () => undefined);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(update.useUpdate.getState().seen).toBe('v0.8.0');
  });

  it('"Sincronizza ora" compare solo a chi usa Drive', async () => {
    render(<App />);
    await premi('Impostazioni');
    const tasto = () =>
      screen.queryByRole('button', { name: 'Sincronizza ora' });
    expect(tasto()).not.toBeInTheDocument();
    act(() => useApp.setState({ ricordato: true, ultimaSync: Date.now() }));
    expect(tasto()).toBeInTheDocument();
    expect(screen.getByText(/^Ultima sincronizzazione: /)).toBeInTheDocument();
  });

  it('da Impostazioni si apre la privacy nella lingua in uso', async () => {
    render(<App />);
    await premi('Impostazioni');
    expect(
      screen.getByRole('link', { name: 'Informativa sulla privacy' }),
    ).toHaveAttribute('href', expect.stringMatching(/privacy\.html#it$/));
  });

  it('da Impostazioni si arriva alla pagina Novità', async () => {
    render(<App />);
    await premi('Impostazioni');
    await premi('Novità e aggiornamenti');
    expect(await screen.findByText('Nella v0.9.0')).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Cerca aggiornamenti' }),
    ).toBeVisible();
  });
});

describe('modifiche non salvate', () => {
  it('la schermata aspetta che una finestra modificata sia salvata', async () => {
    render(<App />);
    await premi('Dettagli');
    const finestra = within(screen.getByRole('dialog'));
    await userEvent.type(finestra.getByLabelText('Brano'), 'Shiny Stockings');
    pronta('v1.1.0');
    expect(annuncio('v1.1.0')).not.toBeInTheDocument();
    await userEvent.click(finestra.getByRole('button', { name: 'Salva' }));
    expect(annuncio('v1.1.0')).toBeInTheDocument();
    expect(useApp.getState().D.sequenze[0].brano.titolo).toBe(
      'Shiny Stockings',
    );
  });

  it('oppure annullata, chiudendola o rimettendo il testo di prima', async () => {
    render(<App />);
    await premi('Dettagli');
    const brano = screen.getByLabelText('Brano');
    await userEvent.type(brano, 'x');
    expect(useNonSalvato.getState().motivi).toEqual(['modulo']);
    await userEvent.clear(brano);
    expect(useNonSalvato.getState().motivi).toEqual([]);
    await userEvent.type(brano, 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi' }));
    expect(useNonSalvato.getState().motivi).toEqual([]);
  });

  it('una finestra di sole scelte non modificata non blocca', async () => {
    render(<App />);
    act(() => useApp.setState({ view: 'passi' }));
    await premi('Modifica Send Out');
    expect(useNonSalvato.getState().motivi).toEqual([]);
    await userEvent.selectOptions(screen.getByLabelText('Parte da'), 'aperta');
    expect(useNonSalvato.getState().motivi).toEqual(['modulo']);
  });

  it('il nome di una sezione blocca finché non è confermato', async () => {
    render(<App />);
    await premi('Struttura');
    const nome = screen.getByLabelText('Nome della sezione 1');
    await userEvent.type(nome, ' 2');
    expect(useNonSalvato.getState().motivi).toEqual(['modulo']);
    await userEvent.tab();
    expect(useNonSalvato.getState().motivi).toEqual([]);
    expect(useApp.getState().D.sequenze[0].sezioni[0].nome).toBe('Tema 2');
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Annulla ultima modifica',
      }),
    );
    expect(nome).toHaveValue('Tema');
    expect(useNonSalvato.getState().motivi).toEqual([]);
  });

  it('se il browser non conserva i dati il banner non installa', async () => {
    const applica = vi.spyOn(update, 'applyUpdate');
    render(<App />);
    act(() => update.useUpdate.setState({ needRefresh: true }));
    expect(screen.getByRole('button', { name: 'Installa ora' })).toBeEnabled();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('pieno');
    });
    await userEvent.click(document.querySelector('.chip:not(.tN)')!);
    expect(useNonSalvato.getState().motivi).toEqual(['memoria']);
    await premi('Installa ora');
    expect(applica).not.toHaveBeenCalled();
  });

  it('il Ripasso non si interrompe', async () => {
    render(<App />);
    await premi('Ripasso');
    pronta('v1.1.0');
    expect(annuncio('v1.1.0')).not.toBeInTheDocument();
    await premi('Chiudi');
    expect(annuncio('v1.1.0')).toBeInTheDocument();
  });
});

it('cambia lingua: interfaccia e default, non i dati', async () => {
  render(<App />);
  await act(async () => void (await i18n.changeLanguage('en')));
  expect(screen.getByRole('button', { name: 'Structure' })).toBeVisible();
  expect(screen.getByText('Basic Change')).toBeVisible();
  expect(
    screen.getByRole('option', { name: 'Sequenza di esempio' }),
  ).toBeInTheDocument();
});

describe('Carica file', () => {
  const carica = async (testo: string) => {
    render(<App />);
    await premi('Impostazioni');
    await userEvent.upload(
      document.querySelector<HTMLInputElement>('input[type=file]')!,
      new File([testo], 'dati.json', { type: 'application/json' }),
    );
  };
  const file = () => {
    const f = structuredClone(useApp.getState().D);
    const p = { cat: 'base', durata: 8, da: '', a: '', desc: '', upd: 1 };
    f.passi.push(
      { ...p, id: 'P20', nome: 'Swing Out' } as (typeof f.passi)[0],
      { ...p, id: 'P21', nome: 'Tuck Turn' } as (typeof f.passi)[0],
    );
    f.sequenze[0].nome = 'Dal file';
    return JSON.stringify(f);
  };

  it('mostra che cosa cambia e unisce solo ciò che è scelto', async () => {
    await carica(file());
    await screen.findByRole('dialog', { name: 'Unisci un file' });
    expect(useNonSalvato.getState().motivi).toContain('caricamento');
    expect(
      screen.getByText('Nuovi: 2 · Diversi dai tuoi: 1 · Già uguali: 2'),
    ).toBeVisible();
    await userEvent.click(screen.getByLabelText('Tuck Turn'));
    await premi('Unisci (2)');
    const { D } = useApp.getState();
    expect(D.passi.map((p) => p.nome)).toEqual(['Swing Out']);
    expect(D.sequenze[0].nome).toBe('Dal file');
    expect(useNonSalvato.getState().motivi).toEqual([]);
    // La sequenza sostituita si recupera.
    await premi('Annulla ultima modifica');
    expect(useApp.getState().D.sequenze[0].nome).toBe('Sequenza di esempio');
  });

  it('si può non sovrascrivere, o annullare tutto', async () => {
    const prima = useApp.getState().D;
    await carica(file());
    await userEvent.selectOptions(
      await screen.findByLabelText('Dal file'),
      'Tieni il mio',
    );
    expect(screen.getByRole('button', { name: 'Unisci (2)' })).toBeEnabled();
    await premi('Annulla');
    expect(useApp.getState().D).toBe(prima);
  });

  it('dopo una sostituzione per nome Annulla riporta tutto, senza passi mancanti', async () => {
    const f = structuredClone(useApp.getState().D);
    const p = { cat: 'base', durata: 8, da: '', a: '', desc: '', upd: 1 };
    type P = (typeof f.passi)[0];
    act(() => passi.salva({ ...p, id: 'P50', nome: 'Swing' } as P));
    act(() => trenino.aggiungi('P50'));
    act(() => trenino.aggiungi('P50'));
    f.passi.push({ ...p, id: 'P60', nome: 'Swing', durata: 12 } as P);
    f.sequenze = [];
    await carica(JSON.stringify(f));
    const scelta = await screen.findByLabelText('Swing');
    expect(scelta).toHaveValue('duplica');
    await userEvent.selectOptions(scelta, 'Sostituisci');
    await premi('Unisci (1)');
    const usati = () =>
      JSON.stringify(useApp.getState().D.sequenze[0]).match(/P[56]0/g);
    expect(usati()).toEqual(['P60', 'P60']);
    await premi('Annulla ultima modifica');
    expect(usati()).toEqual(['P60']);
  });

  it('rifiuta un file che non è dell’app', async () => {
    const prima = useApp.getState().D;
    await carica('{"ciao":1}');
    expect(await screen.findByRole('alert')).toHaveTextContent('Questo file');
    expect(useApp.getState().D).toBe(prima);
  });
});

describe('frasi e sezioni nella sequenza', () => {
  const frasi = () =>
    useApp
      .getState()
      .D.sequenze[0].sezioni.flatMap((s) => s.parti.flatMap((p) => p.frasi));
  const scrivi = async (nome: string) => {
    const campo = screen.getByLabelText('Nome');
    await userEvent.clear(campo);
    if (nome) await userEvent.type(campo, nome);
    await premi('Salva');
  };

  it('una frase si rinomina, si sposta e si annulla', async () => {
    render(<App />);
    const [a, b] = frasi().map((f) => f.id);
    await premi('Rinomina Frase 1');
    await scrivi('Entrata');
    expect(frasi()[0].nome).toBe('Entrata');
    expect(
      screen.getByRole('button', { name: 'Sposta su Entrata' }),
    ).toBeDisabled();
    await premi('Sposta giù Entrata');
    expect(
      frasi()
        .slice(0, 2)
        .map((f) => f.id),
    ).toEqual([b, a]);
    await premi('Annulla ultima modifica');
    expect(frasi()[0].id).toBe(a);
    await premi('Rinomina Entrata');
    await scrivi('');
    expect(frasi()[0]).not.toHaveProperty('nome');
    expect(
      screen.getByRole('button', { name: 'Rinomina Frase 1' }),
    ).toBeVisible();
  });

  it('in fondo si aggiungono sezioni, Chorus e frasi', async () => {
    render(<App />);
    const n = frasi().length;
    const sezioni = () => useApp.getState().D.sequenze[0].sezioni;
    await premi('Sezione');
    await scrivi('Finale');
    await premi('Chorus Blues');
    await premi('Frase sciolta');
    expect(sezioni().at(-1)!.nome).toBe('Finale');
    expect(
      sezioni()
        .at(-1)!
        .parti.map((p) => p.tipo),
    ).toEqual(['blues', 'frase']);
    expect(frasi()).toHaveLength(n + 4);
  });

  it('si eliminano frasi, Chorus e sezioni; con passi serve conferma', async () => {
    render(<App />);
    const n = frasi().length;
    await premi('Elimina Frase 1');
    expect(frasi()).toHaveLength(n);
    await premi('Conferma: elimina Frase 1');
    expect(frasi()).toHaveLength(n - 1);
    expect(screen.getByText('AAB')).toBeVisible();
    await premi('Annulla ultima modifica');
    expect(frasi()).toHaveLength(n);
    await premi('Chorus Blues');
    await premi('Elimina Chorus 2'); // vuoto: subito
    expect(frasi()).toHaveLength(n);
    await premi('Elimina Tema');
    await premi('Conferma: elimina Tema');
    expect(useApp.getState().D.sequenze[0].sezioni).toEqual([]);
  });

  it('Ripeti rimette ciò che si è annullato, fino a una modifica nuova', async () => {
    render(<App />);
    const n = frasi().length;
    const ripeti = () =>
      screen.getByRole('button', { name: 'Ripeti modifica annullata' });
    expect(ripeti()).toBeDisabled();
    await premi('Frase sciolta');
    await premi('Chorus Blues');
    await premi('Annulla ultima modifica');
    await premi('Annulla ultima modifica');
    expect(frasi()).toHaveLength(n);
    await userEvent.click(ripeti());
    expect(frasi()).toHaveLength(n + 1);
    await userEvent.click(ripeti());
    expect(frasi()).toHaveLength(n + 4);
    expect(ripeti()).toBeDisabled();
    await premi('Annulla ultima modifica');
    expect(frasi()).toHaveLength(n + 1);
    await premi('Frase sciolta');
    expect(ripeti()).toBeDisabled();
  });
});

describe('segnaposto', () => {
  const pezzi = () =>
    useApp
      .getState()
      .D.sequenze.map((s) =>
        s.sezioni.flatMap((x) =>
          x.parti.flatMap((p) => p.frasi.flatMap((f) => f.items)),
        ),
      );
  const scrivi = async (testo: string) => {
    const campo = screen.getByLabelText('Testo');
    await userEvent.clear(campo);
    await userEvent.type(campo, testo);
    await premi('Salva');
  };
  const crea = async (nome: string, a?: string) => {
    act(() => vai('passi'));
    await premi('Nuovo');
    await userEvent.type(screen.getByLabelText('Nome'), nome);
    await userEvent.type(screen.getByLabelText('Durata in tempi'), '0');
    if (a) {
      await userEvent.selectOptions(
        screen.getByLabelText('Parte da'),
        'Ovunque',
      );
      await userEvent.selectOptions(screen.getByLabelText('Arriva a'), a);
    }
    await premi('Salva passo');
  };

  it('un passo con durata 0 cambia posizione e si inserisce come gli altri', async () => {
    render(<App />);
    await crea('Ora chiusi', 'Chiusa');
    expect(useApp.getState().D.passi).toMatchObject([
      { nome: 'Ora chiusi', durata: 0, cat: 'base', a: 'chiusa' },
    ]);
    expect(screen.getByText('Ovunque → Chiusa, segnaposto')).toBeVisible();
    await crea('Respira');
    expect(
      screen.getByText('Segnaposto, la posizione non cambia'),
    ).toBeVisible();
    expect(screen.queryByText(/^Da completare/)).not.toBeInTheDocument();
    act(() => vai('sequenze'));
    await userEvent.click(screen.getByRole('button', { name: /^Ora chiusi/ }));
    await premi('Segnaposto: Ora chiusi');
    expect(screen.getByText('Da qui siete in posizione chiusa.')).toBeVisible();
    expect(
      screen.queryByRole('group', { name: 'Durata solo qui' }),
    ).not.toBeInTheDocument();
  });

  it('una nota resta nella sequenza, non tra i passi; Annulla e Ripeti', async () => {
    render(<App />);
    await premi('Nota');
    await scrivi('Guarda qui');
    const nota = () =>
      screen.queryByRole('button', { name: 'Nota: Guarda qui' });
    expect(nota()).toBeVisible();
    expect(useApp.getState().D.passi).toEqual([]);
    await premi('Annulla ultima modifica');
    expect(nota()).not.toBeInTheDocument();
    await premi('Ripeti modifica annullata');
    expect(nota()).toBeVisible();
    act(() => vai('passi'));
    expect(screen.queryByText('Guarda qui')).not.toBeInTheDocument();
  });

  it('il testo di un segnaposto cambia ovunque dai Passi, solo lì dalla sequenza', async () => {
    render(<App />);
    await crea('Respira');
    act(() => vai('sequenze'));
    await userEvent.click(screen.getByRole('button', { name: /^Respira/ }));
    act(() => elementi.duplica());
    await premi('Segnaposto: Respira');
    await premi('Modifica');
    await scrivi('Respira forte');
    const [passo] = useApp.getState().D.passi;
    expect(passo.nome).toBe('Respira');
    expect(pezzi().map((l) => l.find((i) => i.ref === passo.id)?.nota)).toEqual(
      [undefined, 'Respira forte'],
    );
    act(() => passi.salva({ ...passo, nome: 'Rilassa' }));
    expect(
      screen.getByRole('button', { name: 'Segnaposto: Respira forte' }),
    ).toBeVisible();
    await premi('Torna al testo originale');
    expect(
      screen.getByRole('button', { name: 'Segnaposto: Rilassa' }),
    ).toBeVisible();
  });

  it('nota in un blocco, e con la sequenza piena', async () => {
    render(<App />);
    act(() => vai('blocchi'));
    await premi('Nota');
    await scrivi('Nel blocco');
    expect(useApp.getState().D.blocchi[0].items.at(-1)).toEqual({
      ref: 'nota',
      nota: 'Nel blocco',
    });
    act(() => {
      vai('sequenze');
      elementi.creaSequenza('Piena', 'frase');
      trenino.aggiungi('P1');
      const s = useApp.getState().D.sequenze.at(-1)!;
      trenino.durata(s.sezioni[0].parti[0].frasi[0].items[0].id, 32);
    });
    expect(screen.getByText('Tutto pieno')).toBeVisible();
    await premi('Nota');
    await scrivi('Inchino');
    expect(screen.getByRole('button', { name: 'Nota: Inchino' })).toBeVisible();
    expect(screen.getByText('completa')).toBeVisible();
  });
});

describe('Installa', () => {
  afterEach(() =>
    act(() =>
      useInstallazione.setState({ installata: false, invito: undefined }),
    ),
  );

  it('spiega come fare su ogni dispositivo', async () => {
    render(<App />);
    await premi('Installa');
    const finestra = within(
      screen.getByRole('dialog', { name: 'Installa l’app' }),
    );
    // jsdom non è un telefono.
    expect(finestra.getByRole('button', { name: 'Computer' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(finestra.getAllByRole('listitem')).toHaveLength(2);
    await premi('iPhone');
    expect(finestra.getAllByRole('listitem')).toHaveLength(3);
    expect(finestra.getByText(/In Safari tocca Condividi/)).toBeVisible();
    expect(useNonSalvato.getState().motivi).toEqual([]);
  });

  it('sparisce dal menu quando l’app è installata', () => {
    render(<App />);
    expect(screen.getByRole('button', { name: 'Installa' })).toBeVisible();
    act(() => useInstallazione.setState({ installata: true }));
    expect(
      screen.queryByRole('button', { name: 'Installa' }),
    ).not.toBeInTheDocument();
  });
});

describe('Condividi e autori', () => {
  const autori = () =>
    useApp
      .getState()
      .D.sequenze.at(-1)!
      .autori?.map((a) => a.cod);
  /** Nella finestra: la pagina sotto ha un pulsante uguale. */
  const condividi = () =>
    userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Condividi',
      }),
    );
  const io = () => useApp.getState().D.io!.cod;

  it('la catena segue modifiche, Annulla e copia', () => {
    act(() => trenino.aggiungi('P1'));
    expect(autori()).toEqual(['lindy', io()]);
    act(() => trenino.aggiungi('P1'));
    expect(autori()).toEqual(['lindy', io()]);
    act(() => elementi.duplica());
    expect(useApp.getState().D.sequenze).toHaveLength(2);
    expect(autori()).toEqual(['lindy', io()]);
  });

  it('i puntini mostrano tutta la catena', async () => {
    act(() => {
      const { D } = useApp.getState();
      const chi = (nick: string) => ({ cod: nick, nick, quando: 1e12 });
      const s = { ...D.sequenze[0], autori: ['Anna', 'Ugo', 'Marco'].map(chi) };
      useApp.setState({ D: { ...D, sequenze: [s] } });
    });
    render(<App />);
    await premi('Dettagli');
    expect(screen.getByText('Anna')).toBeVisible();
    expect(screen.getByText('Marco')).toBeVisible();
    expect(screen.queryByText(/Ugo/)).not.toBeInTheDocument();
    await premi('Mostra tutti gli autori');
    expect(screen.getByText(/^Ugo, /)).toBeVisible();
  });

  it('un passo si scarica con la sua categoria e il nick, che si ricorda', async () => {
    let blob: Blob | undefined;
    vi.stubGlobal(
      'URL',
      Object.assign(URL, {
        createObjectURL: (b: Blob) => ((blob = b), 'blob:x'),
        revokeObjectURL: () => undefined,
      }),
    );
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    render(<App />);
    act(() => useApp.setState({ dlg: { tipo: 'passo', id: 'P1' } }));
    await condividi();
    // Senza un indirizzo configurato l'invio non c'è.
    expect(
      screen.queryByRole('button', { name: 'Invia allo sviluppatore' }),
    ).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Il tuo nick/), 'Anna');
    await premi('Scarica file');
    expect(click).toHaveBeenCalled();
    const f = JSON.parse(await blob!.text());
    expect([f.passi.length, f.categorie.length, f.sequenze.length]).toEqual([
      1, 1, 0,
    ]);
    expect(JSON.stringify(f)).not.toContain('"io"');
    expect(useApp.getState().D.io!.nick).toBe('Anna');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('con campi non salvati chiede prima di salvare', async () => {
    render(<App />);
    act(() => useApp.setState({ dlg: { tipo: 'passo', id: 'P1' } }));
    await userEvent.type(screen.getByLabelText('Nome'), '!');
    await condividi();
    expect(screen.getByText('Prima salva le modifiche.')).toBeVisible();
    expect(useApp.getState().dlg!.tipo).toBe('passo');
  });
});

describe('Invia allo sviluppatore', () => {
  it('parte solo con nick e tutti i consensi', async () => {
    const google = await import('../lib/drive/google');
    vi.spyOn(google, 'connected').mockReturnValue(true);
    vi.spyOn(google, 'emailAccount').mockResolvedValue('anna@example.com');
    const crea = vi.spyOn(google, 'creaECondividi').mockResolvedValue();
    render(<App />);
    act(() =>
      useApp.setState({
        collegato: true,
        dlg: { tipo: 'invia', scelti: ['passi:P1'] },
      }),
    );
    await screen.findByText('anna@example.com');
    const caselle = screen.getAllByRole('checkbox');
    expect(caselle).toHaveLength(3);
    for (const c of caselle) expect(c).not.toBeChecked();
    await premi('Invia');
    await userEvent.type(screen.getByLabelText('Il tuo nick'), 'Anna');
    for (const c of caselle) {
      await premi('Invia');
      expect(crea).not.toHaveBeenCalled();
      await userEvent.click(c);
    }
    await premi('Invia');
    await screen.findByRole('dialog', { name: 'Inviato' });
    const [, dati] = crea.mock.calls[0] as unknown as [
      string,
      { passi: unknown[]; invio: { email: string; consensi: object } },
    ];
    expect(dati.passi).toHaveLength(1);
    expect(dati.invio).toMatchObject({
      email: 'anna@example.com',
      nick: 'Anna',
      consensi: { testi: expect.arrayContaining(['Ho almeno 14 anni.']) },
    });
  });
});
