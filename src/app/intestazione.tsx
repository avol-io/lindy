import { useTesti } from '../i18n';
import { it } from '../i18n/it';
import { IS_BETA, LOGO_URL } from '../lib/build-info';
import { apri, drive, useApp } from './stato';
import { Segno } from './ui/segno';
import { Tasto } from './ui/tasto';

type Errore = keyof typeof it.drive.errori;
const isErrore = (k: string): k is Errore => k in it.drive.errori;

/** A che punto è il salvataggio, in una riga. */
function StatoDrive() {
  const { t } = useTesti();
  const { note, pending, busy, collegato, ricordato } = useApp();
  const testo = () => {
    if (note)
      return (
        t(`drive.errori.${isErrore(note) ? note : 'altro'}`) +
        (pending ? t('drive.restano') : ' ')
      );
    if (busy) return t('drive.sincronizza');
    if (collegato) return pending ? t('drive.daSalvare') : t('drive.salvato');
    return ricordato ? t('drive.accedi') : t('drive.soloQui');
  };
  return (
    <p id="status" role="status">
      {IS_BETA && <small className="beta">Beta</small>}
      {testo()}
      {note && !busy && (
        <Tasto onClick={drive.riprova}>{t('drive.riprova')}</Tasto>
      )}
    </p>
  );
}

export function Intestazione() {
  const { t } = useTesti();
  const collegato = useApp((s) => s.collegato);
  return (
    <header>
      <div className="flex-1">
        <div className="titolo">
          <img src={LOGO_URL} alt="" width="30" height="30" />
          <h1>
            Sequenze <span>Lindy Hop</span>
          </h1>
        </div>
        <StatoDrive />
      </div>
      <Tasto id="driveBtn" onClick={drive.collegaOEsci}>
        {collegato ? t('drive.esci') : t('drive.collega')}
      </Tasto>
      <Tasto
        id="impostazioniBtn"
        aria-label={t('impostazioni.titolo')}
        onClick={() => apri({ tipo: 'impostazioni' })}
      >
        <Segno n="impostazioni" />
      </Tasto>
    </header>
  );
}
