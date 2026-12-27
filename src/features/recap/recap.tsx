// Recap grafico: curva aperta/chiusa sull'intera struttura musicale.
import { Segno } from '../../app/ui/segno';
import type { ReactNode } from 'react';
import { cambiaUi, useApp } from '../../app/stato';
import { vaiAllaFrase } from '../../app/vai-alla-frase';
import { useTesti } from '../../i18n';
import type { Posizione } from '../../lib/model';
import type { Disposizione, Vagone } from '../../lib/timeline';
import { cx } from '../../lib/util';

const PX = 12; // larghezza di un tempo
const X0 = 14;
const x = (b: number) => X0 + b * PX;
const nota = (q?: Posizione) => q === 'aperta' || q === 'chiusa';
const y = (q?: Posizione) => (q === 'aperta' ? 74 : q === 'chiusa' ? 138 : 106);

interface Tratto {
  a: number;
  b: number;
  f: Vagone;
}
/** Frasi vicine con la stessa sezione o la stessa parte. */
function gruppi(L: Disposizione, k: (f: Vagone) => object): Tratto[] {
  const m = new Map<object, Tratto>();
  for (const f of L.frasi)
    m.set(k(f), {
      ...(m.get(k(f)) ?? { a: f.abs, f }),
      b: f.abs + f.len,
    });
  return [...m.values()];
}

function Fascia({
  tratto: { a, b },
  top,
  cls,
  children,
}: {
  tratto: Tratto;
  top: number;
  cls: string;
  children: string;
}) {
  return (
    <>
      <rect
        className={cls}
        x={x(a)}
        y={top}
        width={(b - a) * PX - 2}
        height={18}
        rx={5}
      />
      <text className="su" x={x(a) + 7} y={top + 13}>
        {children}
      </text>
    </>
  );
}

const taglia = (r: string, max: number) =>
  r.length > max ? r.slice(0, max - 1) + '…' : r;

/** Il nome diviso in righe che stanno sotto il passo; se ne mostrano due. */
function righe(nome: string, max: number): string[] {
  const l = [''];
  for (const parola of nome.split(' ')) {
    const n = l.length - 1;
    if (l[n] && (l[n] + ' ' + parola).length > max) l.push(parola);
    else l[n] = (l[n] + ' ' + parola).trim();
  }
  return l.slice(0, 2).map((r) => taglia(r, max));
}

function Percorso({ L }: { L: Disposizione }) {
  return L.items.map((it, i) => {
    const prima = L.items[i - 1];
    const inizi = it.segs.map((_, n) =>
      it.segs.slice(0, n).reduce((t, s) => t + s.dur, it.start),
    );
    return (
      <g key={it.id}>
        {it.st === 'bad' && prima && (
          <path
            className="salto"
            d={`M${x(it.start)} ${y(prima.to)}V${y(it.segs[0]?.from)}`}
          />
        )}
        {it.conflitto && (
          <rect
            className="troppo"
            x={x(it.start)}
            y={64}
            width={it.durata * PX}
            height={84}
          />
        )}
        {it.segs.map((s, n) => {
          const a = x(inizi[n]);
          const b = x(inizi[n] + s.dur);
          const m = (a + b) / 2;
          const ya = y(s.from);
          const yb = y(s.to);
          if (!s.dur)
            return (
              <g key={n}>
                <path className="segnalinea" d={`M${a} 64V148`}>
                  <title>{s.s.nome}</title>
                </path>
                {ya !== yb && (
                  <path className="curva" d={`M${a} ${ya}V${yb}`} />
                )}
              </g>
            );
          const isBreak = s.s.cat === 'break';
          const max = Math.max(2, Math.floor((s.dur * PX) / 6.2));
          return (
            <g key={n}>
              {isBreak && (
                <rect className="brk" x={a} y={64} width={b - a} height={84} />
              )}
              <path
                className={cx(
                  'curva',
                  isBreak && 'c-brk',
                  !(nota(s.from) && nota(s.to)) && 'ignota',
                )}
                d={`M${a} ${ya}C${m} ${ya} ${m} ${yb} ${b} ${yb}`}
              />
              <circle className={s.st} cx={a} cy={ya} r={4.5} />
              {righe(s.s.nome, max).map((r, j) => (
                <text key={j} className="nome" x={a} y={166 + j * 12}>
                  {r}
                </text>
              ))}
            </g>
          );
        })}
      </g>
    );
  });
}

export function Recap({ L }: { L: Disposizione }) {
  const { t } = useTesti();
  const aperto = useApp((s) => s.ui.recap);
  const W = x(Math.max(L.tot, L.fine)) + 20;
  const parti = gruppi(L, (f) => f.parte);
  const chorus = parti.filter((o) => o.f.parte.tipo !== 'frase');
  const sfondo = (f: Vagone): ReactNode => (
    <g key={f.id}>
      <path className="conf-f" d={`M${x(f.abs)} 48V196`} />
      <text className="fr" x={x(f.abs) + 5} y={58}>
        {f.sigla && `${f.sigla} · `}
        {f.nome
          ? taglia(f.nome, Math.floor((f.len * PX) / 6.2) - 5)
          : t('recap.frase', { n: f.fi + 1 })}
      </text>
      {f.buchi
        .filter((b) => b.mezzo || f.stato !== 'vuota')
        .map((b) => (
          <g key={b.t}>
            <rect
              className="vuoto"
              x={x(f.abs + b.t)}
              y={64}
              width={b.len * PX}
              height={84}
            />
            <text className="n" x={x(f.abs + b.t) + 4} y={110}>
              {b.mezzo ? t('recap.buco', { n: b.len }) : b.len}
            </text>
          </g>
        ))}
    </g>
  );
  return (
    <details
      className="recap"
      id="recap"
      open={aperto}
      onToggle={(e) => cambiaUi({ recap: e.currentTarget.open })}
    >
      <summary>
        <Segno n="apri" />
        {t('recap.titolo')}
      </summary>
      <div className="lanes">
        <span style={{ top: 74 }}>{t('posizioni.aperta')}</span>
        <span style={{ top: 138 }}>{t('posizioni.chiusa')}</span>
        <div
          className="scroll"
          tabIndex={0}
          role="img"
          aria-label={t('recap.descrizione')}
        >
          <svg width={W} height={204}>
            <path className="binari" d={`M0 74H${W}M0 138H${W}`} />
            {gruppi(L, (f) => f.sez).map((o) => (
              <Fascia key={o.a} tratto={o} top={4} cls="f-sez">
                {o.f.sez.nome || t('comuni.sezione')}
              </Fascia>
            ))}
            {parti.map((o) => (
              <Fascia key={o.a} tratto={o} top={25} cls="f-cho">
                {o.f.parte.tipo === 'frase'
                  ? t('parti.frase')
                  : t('sequenze.chorus', { n: chorus.indexOf(o) + 1 })}
              </Fascia>
            ))}
            {L.frasi.map(sfondo)}
            <Percorso L={L} />
            {L.frasi.map((f) => (
              <g key={f.id}>
                {f.oltre > 0 && (
                  <text className="extra" x={x(f.abs + f.len) + 3} y={196}>
                    {t('recap.oltre', { n: f.oltre })}
                  </text>
                )}
                <rect
                  className="tocco"
                  x={x(f.abs)}
                  y={44}
                  width={f.len * PX}
                  height={156}
                  onClick={() => vaiAllaFrase(f.id)}
                />
              </g>
            ))}
          </svg>
        </div>
      </div>
      <p className="legenda">
        <span className="l-brk">{t('recap.break')}</span>
        <span className="l-vuoto">{t('recap.libero')}</span>
        <span className="l-troppo">{t('recap.sovrapposizione')}</span>
      </p>
    </details>
  );
}
