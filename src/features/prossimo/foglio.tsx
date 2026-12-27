// Foglio fisso in basso: che cosa mettere nel punto scelto.
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import {
  apri,
  cambiaUi,
  struttura,
  trenino,
  useApp,
  type Contesto,
} from '../../app/stato';
import { Segno } from '../../app/ui/segno';
import { Tasto } from '../../app/ui/tasto';
import { useTesti, type T } from '../../i18n';
import { avviso, catNome } from '../../i18n/testi';
import { TIPI_PARTE } from '../../lib/model';
import {
  puntoFinale,
  suggerimenti,
  type Punto,
  type Suggerimento,
  type Suggerimenti,
} from '../../lib/timeline';
import { cx, tinta } from '../../lib/util';
import { Scelto } from './scelto';

function esito(t: T, x: Suggerimento) {
  if (x.esito === 'resta') return t('prossimo.resta', { n: x.diff });
  if (x.esito === 'oltre') return t('prossimo.oltre', { n: -x.diff });
  return t(`prossimo.${x.esito}`);
}

function Chip({ x, c }: { x: Suggerimento; c: Contesto }) {
  const { t } = useTesti();
  return (
    <Tasto
      className={cx(
        'chip',
        tinta(c.db, x.cat),
        !c.blocco && 'f-' + x.tipo,
        x.st,
      )}
      onClick={() => trenino.aggiungi(x.id)}
    >
      <b>{x.nome}</b>
      <span>
        {!c.blocco && x.tipo === 'chiude' && <Segno n="completa" />}
        {x.dur}
        {x.stima && '?'} ·{' '}
        {c.blocco && x.dur
          ? t('prossimo.totale', { n: c.L.fine + x.dur })
          : esito(t, x)}
      </span>
      {x.st !== 'ok' && (
        <em>
          {x.st === 'unk' && t('avvisi.daVerificareChip')}
          {avviso(t, x.why)}
        </em>
      )}
    </Tasto>
  );
}

/** Una nota scritta sul posto. */
function TastoNota() {
  const { t } = useTesti();
  return (
    <Tasto className="chip tN" onClick={() => apri({ tipo: 'nota', id: null })}>
      <b>
        <Segno n="piu" />
        {t('segnaposto.aggiungi')}
      </b>
    </Tasto>
  );
}

function Suggeriti({ g, c }: { g: Suggerimenti; c: Contesto }) {
  const { t } = useTesti();
  const altri = useApp((s) => s.ui.altri);
  const scelto = useApp((s) => s.ui.filtro);
  const { db } = c;
  const lista = g.lista.filter((x) => !(c.blocco && x.isBlock));
  const cats = [
    ...new Set([...db.categorie.map((k) => k.id), ...lista.map((x) => x.cat)]),
  ].filter((k) => lista.some((x) => x.cat === k));
  const filtro = !c.sel && cats.includes(scelto) ? scelto : '';
  const vis = lista.filter((x) => !filtro || x.cat === filtro);
  const si = vis.filter((x) => x.st !== 'bad');
  const no = vis.filter((x) => x.st === 'bad');
  // Cambiando punto o filtro si riparte dal primo suggerimento.
  const chips = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    chips.current!.scrollLeft = 0;
  }, [g, filtro, altri]);
  return (
    <>
      {!c.sel && (
        <div
          className="filtri"
          role="group"
          aria-label={t('comuni.filtraCategoria')}
        >
          {['', ...cats].map((k) => (
            <Tasto
              key={k}
              aria-pressed={filtro === k}
              onClick={() => cambiaUi({ filtro: k })}
            >
              {k ? catNome(t, db, k) : t('comuni.tutti')}
            </Tasto>
          ))}
        </div>
      )}
      <div className="chips" ref={chips}>
        <TastoNota />
        {si.map((x) => (
          <Chip key={x.id} x={x} c={c} />
        ))}
        {!si.length && <p className="soft">{t('prossimo.nessuno')}</p>}
        {no.length > 0 && (
          <Tasto
            className="chip altri"
            aria-expanded={altri}
            onClick={() => cambiaUi({ altri: !altri })}
          >
            {altri
              ? t('prossimo.nascondiAltri')
              : t('prossimo.mostraAltri', { n: no.length })}
          </Tasto>
        )}
        {altri && no.map((x) => <Chip key={x.id} x={x} c={c} />)}
      </div>
    </>
  );
}

/** Dove si sta inserendo e quanto spazio c'è. */
function dettaglio(t: T, g: Suggerimenti, blocco: boolean) {
  const pos =
    g.pos === 'libera'
      ? t('prossimo.inizioLibero')
      : g.pos
        ? t(`posizioni.in.${g.pos}`)
        : t('prossimo.posizioneIgnota');
  if (blocco) return pos;
  if (g.nelBuco) return pos + t('prossimo.bucoDa', { n: g.spazio });
  return (
    pos +
    (g.spazio
      ? t('prossimo.mancano', { n: g.spazio })
      : t('prossimo.frasePiena'))
  );
}

const misura = (el: HTMLElement | null) =>
  document.documentElement.style.setProperty(
    '--foglio',
    `${el?.offsetHeight ?? 0}px`,
  );

export function Foglio({ c }: { c: Contesto }) {
  const { t } = useTesti();
  const chiuso = useApp((s) => s.ui.chiuso);
  const prima = useApp((s) => s.ui.prima);
  const punto = useApp((s) => s.ui.punto);
  const { sel, dove, blocco } = c;
  const it = c.L.items.find((i) => i.id === sel);

  // La pagina lascia sotto lo spazio del foglio.
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => misura(ref.current));
  useEffect(() => {
    const aggiorna = () => misura(ref.current);
    addEventListener('resize', aggiorna);
    return () => {
      removeEventListener('resize', aggiorna);
      misura(null);
    };
  }, []);

  let testa: ReactNode;
  let corpo: ReactNode;
  if (dove) {
    const g = suggerimenti(c.db, c.seq, dove as Punto, c.L);
    const titolo = !sel
      ? t('prossimo.titolo')
      : prima
        ? t('prossimo.inserisciPrima')
        : t('prossimo.inserisciDopo');
    testa = (
      <>
        <b>{titolo}</b> <span className="soft">{dettaglio(t, g, blocco)}</span>
      </>
    );
    corpo = <Suggeriti g={g} c={c} />;
  } else {
    const finale = puntoFinale(c.L);
    testa = (
      <>
        <b>{t('prossimo.tuttoPieno')}</b>{' '}
        <span className="soft">{t('prossimo.allunga')}</span>
      </>
    );
    corpo = (
      <div className="chips">
        {TIPI_PARTE.map((x) => (
          <Tasto
            key={x}
            className="chip block"
            onClick={() => struttura.aggiungiParte(x)}
          >
            <Segno n="piu" />
            {t(`parti.${x}`)}
          </Tasto>
        ))}
        {/* Non occupano spazio: entrano in fondo anche se è pieno. */}
        {finale && <TastoNota />}
        {finale &&
          suggerimenti(c.db, c.seq, finale, c.L)
            .lista.filter((x) => !x.dur)
            .map((x) => <Chip key={x.id} x={x} c={c} />)}
      </div>
    );
  }
  return (
    <aside className="foglio" ref={ref} aria-label={t('prossimo.etichetta')}>
      {it && <Scelto it={it} c={c} />}
      <div className="capo testa">
        <p>{testa}</p>
        {it ? (
          <Tasto
            className="mini"
            onClick={() => cambiaUi({ prima: !prima, chiuso: false })}
          >
            {prima ? t('prossimo.mettiDopo') : t('prossimo.mettiPrima')}
          </Tasto>
        ) : (
          !blocco &&
          dove &&
          punto && (
            <Tasto className="mini" onClick={trenino.fondo}>
              {t('prossimo.vaiInFondo')}
            </Tasto>
          )
        )}
        <Tasto
          className="icona"
          aria-label={t('prossimo.annulla')}
          disabled={!c.annullabile}
          onClick={trenino.annulla}
        >
          <Segno n="annulla" />
        </Tasto>
        <Tasto
          className="icona"
          aria-label={t('prossimo.ripeti')}
          disabled={!c.ripetibile}
          onClick={trenino.ripeti}
        >
          <Segno n="ripeti" />
        </Tasto>
        <Tasto
          className="icona"
          aria-label={chiuso ? t('prossimo.mostra') : t('prossimo.nascondi')}
          aria-expanded={!chiuso}
          onClick={() => cambiaUi({ chiuso: !chiuso })}
        >
          <Segno n={chiuso ? 'mostra' : 'nascondi'} />
        </Tasto>
      </div>
      {!chiuso && corpo}
    </aside>
  );
}
