import { useTesti, LINGUE } from '../i18n';
import {
  scegliLingua,
  scegliTema,
  usePreferenze,
  type SceltaLingua,
  type SceltaTema,
} from '../lib/preferenze';
import { DatiSuFile } from '../features/scambio/dati-su-file';
import { chiudi, vai } from './stato';
import { Sincronizza } from './sincronizza';
import { TitoloFinestra } from './ui/finestra';
import { Tasto } from './ui/tasto';

/** Le scelte si applicano subito: non c'è nulla da confermare. */
export function Impostazioni() {
  const { t, lingua: linguaInUso } = useTesti();
  const { lingua, tema } = usePreferenze();
  return (
    <div>
      <TitoloFinestra onChiudi={chiudi}>
        {t('impostazioni.titolo')}
      </TitoloFinestra>
      <label>
        {t('impostazioni.lingua')}
        <select
          value={lingua}
          onChange={(e) => scegliLingua(e.target.value as SceltaLingua)}
        >
          <option value="auto">{t('impostazioni.linguaAuto')}</option>
          {Object.entries(LINGUE).map(([k, nome]) => (
            <option key={k} value={k}>
              {nome}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('impostazioni.tema')}
        <select
          value={tema}
          onChange={(e) => scegliTema(e.target.value as SceltaTema)}
        >
          <option value="auto">{t('impostazioni.temaAuto')}</option>
          <option value="chiaro">{t('impostazioni.temaChiaro')}</option>
          <option value="scuro">{t('impostazioni.temaScuro')}</option>
        </select>
      </label>
      <Sincronizza />
      <DatiSuFile />
      <Tasto
        onClick={() => {
          chiudi();
          vai('novita');
        }}
      >
        {t('impostazioni.novita')}
      </Tasto>
      {/* In un'altra scheda, così non si perde la cronologia di "Annulla". */}
      <a
        href={`${import.meta.env.BASE_URL}privacy.html#${linguaInUso}`}
        target="_blank"
        rel="noreferrer"
        className="block py-3 text-center"
      >
        {t('impostazioni.privacy')}
      </a>
    </div>
  );
}
