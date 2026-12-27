// Testo di una nota nuova, o di un segnaposto già nella sequenza o nel blocco.
import { chiudi, trenino, type Contesto } from '../../app/stato';
import { invio } from '../../app/ui/campo';
import { TitoloFinestra } from '../../app/ui/finestra';
import { useTesti } from '../../i18n';

export function Nota({ c, id }: { c: Contesto; id: string | null }) {
  const { t } = useTesti();
  const it = c.L.items.find((i) => i.id === id);
  const salva = invio((v) => {
    if (!v.testo) return;
    if (id) trenino.nota(id, v.testo);
    else trenino.nuovaNota(v.testo);
  });
  return (
    <form onSubmit={salva}>
      <TitoloFinestra onChiudi={chiudi}>
        {id ? t('segnaposto.modificaTesto') : t('segnaposto.nuova')}
      </TitoloFinestra>
      <label>
        {t('segnaposto.testo')}
        <textarea
          name="testo"
          rows={3}
          required
          maxLength={200}
          defaultValue={it?.name}
        />
      </label>
      <p className="soft">
        {c.blocco ? t('segnaposto.soloBlocco') : t('segnaposto.soloSequenza')}
      </p>
      <button className="main">{t('comuni.salva')}</button>
    </form>
  );
}
