import type { ReactNode } from 'react';
import { GuidaInstallazione } from '../features/installazione/guida';
import { GestioneCategorie } from '../features/passi/gestione-categorie';
import { SchedaPasso } from '../features/passi/scheda-passo';
import { Nota } from '../features/prossimo/nota';
import { Ripasso } from '../features/ripasso/ripasso';
import { Anteprima } from '../features/scambio/anteprima';
import { Condividi } from '../features/scambio/condividi';
import { Invia } from '../features/scambio/invia';
import { Dettagli } from '../features/sequenze/dettagli';
import { Nome } from '../features/sequenze/nome';
import { NuovaSequenza } from '../features/sequenze/nuova-sequenza';
import { Struttura } from '../features/sequenze/struttura';
import type { Sequenza } from '../lib/model';
import { Impostazioni } from './impostazioni';
import { chiudi, useApp, useContesto, type Finestra as Dati } from './stato';
import { Finestra } from './ui/finestra';

/** La finestra aperta, se c'è. */
export function Finestre() {
  const dlg = useApp((s) => s.dlg);
  const c = useContesto();
  if (!dlg) return null;
  const contenuto: Record<Dati['tipo'], () => ReactNode> = {
    nuova: () => <NuovaSequenza />,
    dettagli: () => c && <Dettagli c={c} />,
    struttura: () => c && <Struttura o={c.o as Sequenza} />,
    nome: () =>
      c && dlg.tipo === 'nome' && <Nome c={c} cosa={dlg.cosa} id={dlg.id} />,
    nota: () => c && dlg.tipo === 'nota' && <Nota c={c} id={dlg.id} />,
    ripasso: () => c && <Ripasso c={c} />,
    passo: () => <SchedaPasso id={dlg.tipo === 'passo' ? dlg.id : null} />,
    categorie: () => <GestioneCategorie />,
    impostazioni: () => <Impostazioni />,
    installa: () => <GuidaInstallazione />,
    anteprima: () => dlg.tipo === 'anteprima' && <Anteprima file={dlg.file} />,
    condividi: () =>
      dlg.tipo === 'condividi' && <Condividi iniziali={dlg.scelti} />,
    invia: () => dlg.tipo === 'invia' && <Invia scelti={dlg.scelti} />,
  };
  return (
    <Finestra
      key={dlg.tipo}
      tipo={dlg.tipo}
      seleziona={
        (dlg.tipo === 'dettagli' && dlg.seleziona) || dlg.tipo === 'nome'
          ? 'nome'
          : undefined
      }
      onChiudi={chiudi}
    >
      {contenuto[dlg.tipo]()}
    </Finestra>
  );
}
