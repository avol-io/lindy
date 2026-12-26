import { categorie, chiudi, useDb } from '../../app/stato';
import { Campo, CampoDiretto, invio } from '../../app/ui/campo';
import { TitoloFinestra } from '../../app/ui/finestra';
import { Segno } from '../../app/ui/segno';
import { Tasto } from '../../app/ui/tasto';
import { useTesti } from '../../i18n';
import { isDefault } from '../../lib/model';

export function GestioneCategorie() {
  const { t } = useTesti();
  const db = useDb();
  return (
    <form
      onSubmit={(e) => {
        const campo = e.currentTarget.elements.namedItem('nome');
        invio((v) => {
          if (!v.nome) return;
          categorie.nuova(v.nome);
          (campo as HTMLInputElement).value = '';
          (campo as HTMLInputElement).focus();
        })(e);
      }}
    >
      <TitoloFinestra onChiudi={chiudi}>{t('categorie.titolo')}</TitoloFinestra>
      {db.categorie.map((c) => {
        const n = db.passi.filter((s) => s.cat === c.id).length;
        return (
          <div key={c.id} className="capo voce">
            <CampoDiretto
              val={c.nome}
              aria-label={t('categorie.nome')}
              maxLength={40}
              onSalva={(nome, el) => {
                if (nome) categorie.rinomina(c.id, nome);
                else el.value = c.nome;
              }}
            />
            <small className="soft">
              {n} {t('comuni.passi', { count: n })}
            </small>
            {!isDefault(c.id) && (
              <Tasto
                className="icona warn"
                aria-label={t('categorie.elimina', { nome: c.nome })}
                disabled={!!n}
                title={n ? t('categorie.primaSposta') : undefined}
                onClick={() => categorie.elimina(c.id)}
              >
                <Segno n="chiudi" />
              </Tasto>
            )}
          </div>
        );
      })}
      <p className="soft">{t('categorie.aiuto')}</p>
      <div className="bar">
        <Campo
          name="nome"
          testo={t('categorie.nuova')}
          required
          maxLength={40}
          placeholder={t('categorie.esempio')}
        />
        <button className="main">{t('categorie.aggiungi')}</button>
      </div>
    </form>
  );
}
