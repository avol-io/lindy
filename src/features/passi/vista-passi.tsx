// Elenco dei passi per categoria.
import { apri, cambiaUi, useApp, useDb } from '../../app/stato';
import { Segno } from '../../app/ui/segno';
import { Tasto } from '../../app/ui/tasto';
import { useTesti } from '../../i18n';
import { catNome, rigaPasso } from '../../i18n/testi';
import {
  arrivoDi,
  isDefault,
  partenzaDi,
  type Db,
  type Passo,
} from '../../lib/model';
import { tinta, youtube } from '../../lib/util';

function Scheda({ s, db }: { s: Passo; db: Db }) {
  const { t } = useTesti();
  const modificato = useApp(
    (x) => isDefault(s.id) && x.D.passi.some((z) => z.id === s.id),
  );
  const aperto = useApp((x) => x.ui.video === s.id);
  const manca = [
    s.durata === '' && t('passi.durata'),
    !partenzaDi(s) && t('passi.partenza'),
    !arrivoDi(s) && t('passi.arrivo'),
  ].filter(Boolean);
  const v = youtube(s.video || '');
  return (
    <article className={`card ${tinta(db, s.cat)}`}>
      <Tasto
        className="apri"
        aria-label={t('passi.modifica', { nome: s.nome })}
        onClick={() => apri({ tipo: 'passo', id: s.id })}
      >
        <b>{s.nome}</b>
        {modificato && <span className="tag">{t('passi.modificato')}</span>}
        <span>{rigaPasso(t, s)}</span>
        {s.desc && <span className="soft">{s.desc}</span>}
        {manca.length > 0 && (
          <span className="bad">
            {t('passi.daCompletare', { cosa: manca.join(', ') })}
          </span>
        )}
      </Tasto>
      {v && aperto && (
        <iframe
          className="video"
          src={`https://www.youtube-nocookie.com/embed/${v.id}?rel=0&playsinline=1${v.inizio ? `&start=${v.inizio}` : ''}`}
          title={t('passi.videoTitolo', { nome: s.nome })}
          allow="encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      )}
      {v && (
        <Tasto
          className="mini"
          aria-expanded={aperto}
          onClick={() => cambiaUi({ video: aperto ? null : s.id })}
        >
          {!aperto && <Segno n="ripasso" />}
          {aperto ? t('passi.videoChiudi') : t('passi.videoApri')}
        </Tasto>
      )}
    </article>
  );
}

function Elenco({ db }: { db: Db }) {
  const { t } = useTesti();
  const cerca = useApp((s) => s.ui.cerca);
  const cat = useApp((s) => s.ui.cat);
  const q = cerca.trim().toLowerCase();
  const passi = db.passi
    .filter((s) => (s.nome + ' ' + s.desc).toLowerCase().includes(q))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
  // Prima le categorie note, poi quelle rimaste solo nei passi.
  const ids = [
    ...new Set([...db.categorie.map((c) => c.id), ...passi.map((s) => s.cat)]),
  ];
  const gruppi = ids
    .filter((k) => !ids.includes(cat) || k === cat)
    .map((k) => ({ k, l: passi.filter((s) => s.cat === k) }))
    .filter((g) => g.l.length);
  if (!gruppi.length)
    return (
      <p className="empty">
        {q ? t('passi.nessunoTrovato') : t('passi.nessunoInCategoria')}
      </p>
    );
  return gruppi.map(({ k, l }) => (
    <section key={k} className="gruppo">
      <h2>
        {catNome(t, db, k)} <span className="soft">{l.length}</span>
      </h2>
      <div className="cards">
        {l.map((s) => (
          <Scheda key={s.id} s={s} db={db} />
        ))}
      </div>
    </section>
  ));
}

export function VistaPassi() {
  const { t } = useTesti();
  const db = useDb();
  const cerca = useApp((s) => s.ui.cerca);
  const cat = useApp((s) => s.ui.cat);
  return (
    <>
      <div className="bar">
        <label>
          <span className="sr">{t('passi.cerca')}</span>
          <input
            id="search"
            type="search"
            placeholder={t('passi.cerca')}
            value={cerca}
            onChange={(e) => cambiaUi({ cerca: e.target.value })}
          />
        </label>
        <Tasto
          className="main"
          onClick={() => apri({ tipo: 'passo', id: null })}
        >
          <Segno n="piu" />
          {t('comuni.nuovo')}
        </Tasto>
      </div>
      <div
        className="filtri"
        role="group"
        aria-label={t('comuni.filtraCategoria')}
      >
        {[{ id: '', nome: t('comuni.tutti') }, ...db.categorie].map((k) => (
          <Tasto
            key={k.id}
            aria-pressed={cat === k.id}
            onClick={() => cambiaUi({ cat: k.id })}
          >
            {k.nome}
          </Tasto>
        ))}
        <Tasto onClick={() => apri({ tipo: 'categorie' })}>
          {t('passi.gestisci')}
        </Tasto>
      </div>
      <div id="cards">
        <Elenco db={db} />
      </div>
    </>
  );
}
