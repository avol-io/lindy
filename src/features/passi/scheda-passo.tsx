import { useEffect, useRef, useState } from 'react';
import {
  categorie,
  chiudi,
  passi,
  useApp,
  useDb,
  usoDi,
} from '../../app/stato';
import { Autori } from '../../app/ui/autori';
import { Campo, invio } from '../../app/ui/campo';
import { Elimina } from '../../app/ui/elimina';
import { TitoloFinestra } from '../../app/ui/finestra';
import { Tasto } from '../../app/ui/tasto';
import { useTesti } from '../../i18n';
import { posizione } from '../../i18n/testi';
import {
  autoriDi,
  isDefault,
  newId,
  type Arrivo,
  type Partenza,
  type Passo,
} from '../../lib/model';
import { youtube } from '../../lib/util';
import { TastoCondividi } from '../scambio/tasto-condividi';

const PARTENZE: Partenza[] = ['', 'aperta', 'chiusa', 'ovunque'];
const ARRIVI: Arrivo[] = ['', 'aperta', 'chiusa', 'come partenza'];

export function SchedaPasso({ id }: { id: string | null }) {
  const { t } = useTesti();
  const db = useDb();
  const filtro = useApp((s) => s.ui.cat);
  const def = isDefault(id);
  const modificato = useApp((x) => def && x.D.passi.some((z) => z.id === id));
  const [msg, setMsg] = useState('');
  const esistente = db.passi.find((x) => x.id === id);
  const s: Omit<Passo, 'upd' | 'id'> = esistente ?? {
    nome: '',
    cat: filtro || 'base',
    durata: '',
    da: '',
    a: '',
    desc: '',
  };
  const [cat, setCat] = useState(s.cat);
  const nuovaCat = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (cat === '+') nuovaCat.current?.focus();
  }, [cat]);

  const salva = invio((v) => {
    if (!v.nome) return;
    if (v.video && !youtube(v.video)) return setMsg(t('passo.linkSbagliato'));
    if (v.cat === '+' && !v.catNome) return setMsg(t('passo.categoriaVuota'));
    const cat = v.cat === '+' ? categorie.nuova(v.catNome) : v.cat;
    passi.salva({
      id: id || newId('passi'),
      nome: v.nome,
      cat,
      durata: v.durata === '' ? '' : Number(v.durata),
      da: v.da as Partenza,
      a: v.a as Arrivo,
      desc: v.desc,
      ...(v.video && { video: v.video }),
    });
  });

  return (
    <form onSubmit={salva}>
      <TitoloFinestra onChiudi={chiudi}>
        {id ? t('passo.modifica') : t('passo.nuovo')}
      </TitoloFinestra>
      <Campo
        name="nome"
        testo={t('comuni.nome')}
        val={s.nome}
        required
        maxLength={80}
      />
      <div className="two">
        <label>
          {t('passo.categoria')}
          <select
            name="cat"
            id="catSel"
            defaultValue={s.cat}
            onChange={(e) => setCat(e.target.value)}
          >
            {db.categorie.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
            {!db.categorie.some((c) => c.id === s.cat) && (
              <option value={s.cat}>{t('comuni.senzaCategoria')}</option>
            )}
            <option value="+">{t('passo.nuovaCategoria')}</option>
          </select>
        </label>
        <Campo
          name="durata"
          testo={t('passo.durata')}
          val={s.durata}
          type="number"
          inputMode="numeric"
          min={0}
          max={64}
          placeholder={t('posizioni.ignota')}
        />
      </div>
      <p className="soft">{t('passo.aiutoDurata')}</p>
      <label id="catNew" hidden={cat !== '+'}>
        {t('passo.nomeCategoria')}
        <input ref={nuovaCat} name="catNome" maxLength={40} />
      </label>
      <div className="two">
        <label>
          {t('passo.da')}
          <select name="da" defaultValue={s.da}>
            {PARTENZE.map((x) => (
              <option key={x} value={x}>
                {posizione(t, x)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('passo.a')}
          <select name="a" defaultValue={s.a}>
            {ARRIVI.map((x) => (
              <option key={x} value={x}>
                {posizione(t, x)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        {t('passo.descrizione')}
        <textarea name="desc" rows={3} defaultValue={s.desc} />
      </label>
      <Campo
        name="video"
        testo={t('passo.video')}
        val={s.video}
        inputMode="url"
        maxLength={300}
        placeholder="https://youtu.be/…"
      />
      {esistente && <Autori autori={autoriDi(db, 'passi', esistente)} />}
      <button className="main">{t('passo.salva')}</button>
      <div className="row">
        {esistente && <TastoCondividi kind="passi" id={esistente.id} />}
        {id && modificato && (
          <Tasto onClick={() => passi.togli(id)}>{t('passo.ripristina')}</Tasto>
        )}
        {id && !def && (
          <Elimina
            impedito={() => {
              const uso = usoDi(id);
              if (uso) setMsg(uso);
              return !!uso;
            }}
            onElimina={() => passi.togli(id)}
          />
        )}
      </div>
      <p className="bad" role="alert">
        {msg}
      </p>
    </form>
  );
}
