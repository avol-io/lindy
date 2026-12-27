// Un vagone: la frase divisa in righe, ogni pezzo largo quanto i suoi tempi.
import { Fragment } from 'react';
import { trenino, type Contesto } from '../../app/stato';
import { useLargo } from '../../app/use-largo';
import { Segno } from '../../app/ui/segno';
import { Tasto } from '../../app/ui/tasto';
import { useTesti } from '../../i18n';
import { tempi } from '../../i18n/testi';
import { NOTA, type Db } from '../../lib/model';
import {
  segnali,
  type Blocchetto,
  type Vagone as Frase,
} from '../../lib/timeline';
import { cx, tinta } from '../../lib/util';

export const segnoDi = (posizione: boolean) =>
  posizione ? ('posizione' as const) : ('foglietto' as const);

// Un solo elemento anche col segno: il testo è tagliato con line-clamp, che
// metterebbe il segno e il nome su righe diverse.
const Nome = ({ segue, children }: { segue: boolean; children: string }) =>
  segue ? (
    <span>
      <Segno n="segue" />
      {children}
    </span>
  ) : (
    children
  );

// I passi dentro un blocco, limitati al tratto [s, e) visibile in quella riga.
function Dentro({
  db,
  i,
  s,
  e,
}: {
  db: Db;
  i: Blocchetto;
  s: number;
  e: number;
}) {
  const inizi = i.segs.map((_, n) =>
    i.segs.slice(0, n).reduce((t, g) => t + g.dur, i.start),
  );
  return (
    <span className="dentro">
      {i.segs.map((g, n) => {
        const a = inizi[n];
        const b = a + g.dur;
        if (!g.dur || b <= s || a >= e) return null; // i segnaposto stanno sopra la riga
        const l = Math.max(a, s);
        const r = Math.min(b, e);
        return (
          <span
            key={n}
            className={`${tinta(db, g.s.cat)} ${g.st}`}
            style={{
              left: `${((l - s) / (e - s)) * 100}%`,
              width: `${((r - l) / (e - s)) * 100}%`,
            }}
          >
            <span>
              <Nome segue={a < s}>{g.s.nome}</Nome>
            </span>
            <i>
              {g.st === 'bad' && <Segno n="attenzione" />}
              {g.dur}
              {g.stima && '?'}
            </i>
          </span>
        );
      })}
    </span>
  );
}

export function Vagone({ f, c }: { f: Frase; c: Contesto }) {
  const { t } = useTesti();
  const largo = useLargo();
  const { db, sel, dove, blocco } = c;
  const larga = largo ? 32 : 16;
  const riga = blocco ? larga : Math.min(f.len, larga);
  const inizi = Array.from(
    { length: Math.ceil(f.len / riga) },
    (_, n) => n * riga,
  );
  return inizi.map((r) => {
    const a = f.abs + r;
    const w = Math.min(riga, f.len - r);
    const z = a + w;
    const box = (s: number, e: number) => ({
      left: `${((Math.max(s, a) - a) / w) * 100}%`,
      width: `${((Math.min(e, z) - Math.max(s, a)) / w) * 100}%`,
    });
    const pezzi = f.items.filter((i) => !i.zero && i.start < z && i.end > a);
    const segni = segnali(f, r, w);
    const livelli = Math.max(0, ...segni.map((m) => m.livello + 1));
    const x = (n: number) => `${(n / w) * 100}%`;
    const doppia = pezzi.some((i, n) =>
      pezzi.slice(0, n).some((p) => p.end > Math.max(i.start, a)),
    );
    // Se due pezzi si sovrappongono, il secondo va sulla riga di sotto.
    const sotto = new Set<Blocchetto>();
    if (doppia) {
      let fineA = -1;
      for (const i of pezzi)
        if (Math.max(i.start, a) < fineA) sotto.add(i);
        else fineA = i.end;
    }
    return (
      <Fragment key={r}>
        {livelli > 0 && (
          <div
            className="etichette"
            style={
              {
                width: `${(w / riga) * 100}%`,
                '--livelli': livelli,
              } as React.CSSProperties
            }
          >
            {segni.map((m) => (
              <Tasto
                key={m.chiave}
                className={cx(
                  'segnaposto',
                  tinta(db, m.cat),
                  m.st,
                  m.id === sel && 'sel',
                )}
                style={
                  {
                    left: x(m.da),
                    maxWidth: x(m.a - m.da),
                    '--l': m.livello,
                  } as React.CSSProperties
                }
                data-id={m.id}
                aria-pressed={m.id === sel}
                aria-label={
                  t(
                    m.cat === NOTA ? 'segnaposto.nota' : 'segnaposto.etichetta',
                    { nome: m.nome },
                  ) +
                  (m.st === 'bad'
                    ? t('frase.nonSiCollega')
                    : m.st === 'unk'
                      ? t('frase.daVerificare')
                      : '')
                }
                onClick={() => trenino.scegli(m.id)}
              >
                <Segno n={segnoDi(m.posizione)} />
                <span>{m.nome}</span>
                {m.st === 'bad' && <Segno n="attenzione" />}
              </Tasto>
            ))}
          </div>
        )}
        <div
          className={cx('riga', doppia && 'doppia')}
          style={
            {
              width: `${(w / riga) * 100}%`,
              '--n': w / 8,
            } as React.CSSProperties
          }
        >
          {segni.map((m) => (
            <i
              key={m.chiave}
              className={cx('segnale', tinta(db, m.cat), m.id === sel && 'sel')}
              style={{ left: x(m.t), '--l': m.livello } as React.CSSProperties}
            />
          ))}
          {f.buchi.map((b) => {
            const s = f.abs + b.t;
            const e = s + b.len;
            if (s >= z || e <= a) return null;
            const qui = dove?.fid === f.id && dove.t === b.t;
            const continua = s < a; // già annunciato nella riga prima
            return (
              <Tasto
                key={`b${b.t}`}
                className={cx('buco', b.mezzo && 'mezzo', qui && 'qui')}
                style={box(s, e)}
                data-fid={f.id}
                data-t={b.t}
                tabIndex={continua ? -1 : undefined}
                aria-hidden={continua || undefined}
                aria-label={
                  continua
                    ? undefined
                    : t(b.mezzo ? 'frase.bucoDi' : 'frase.spazioDi', {
                        tempi: tempi(t, b.len),
                      })
                }
                onClick={() => trenino.buco({ fid: f.id, t: b.t })}
              >
                {!continua && (
                  <span>
                    {(b.mezzo || qui) && <Segno n="piu" />}
                    {b.len}
                  </span>
                )}
              </Tasto>
            );
          })}
          {pezzi.map((i) => {
            const segue = i.start < a;
            return (
              <Tasto
                key={i.id}
                className={cx(
                  'pezzo',
                  i.isBlock && 'blocco',
                  tinta(db, i.isBlock ? 'blocchi' : i.segs[0].s.cat),
                  i.id === sel && 'sel',
                  i.conflitto && 'conf',
                  i.st,
                  segue && 'segue',
                  i.end > z && 'continua',
                  sotto.has(i) && 'sotto',
                )}
                style={box(i.start, i.end)}
                data-id={i.id}
                tabIndex={segue ? -1 : undefined}
                aria-hidden={segue || undefined}
                aria-pressed={segue ? undefined : i.id === sel}
                aria-label={
                  segue
                    ? undefined
                    : `${i.name}, ${tempi(t, i.durata)}` +
                      (i.isBlock
                        ? `: ${i.segs.map((g) => g.s.nome).join(', ')}`
                        : '') +
                      (i.st === 'bad'
                        ? t('frase.nonSiCollega')
                        : i.st === 'unk'
                          ? t('frase.daVerificare')
                          : '')
                }
                onClick={() => trenino.scegli(i.id)}
              >
                <b>
                  <Nome segue={segue}>{i.name}</Nome>
                </b>
                <small>
                  {i.st === 'bad' && <Segno n="attenzione" />}
                  {i.durata}
                  {i.stima && '?'}
                </small>
                {i.isBlock && (
                  <Dentro
                    db={db}
                    i={i}
                    s={Math.max(i.start, a)}
                    e={Math.min(i.end, z)}
                  />
                )}
              </Tasto>
            );
          })}
          {dove?.fid === f.id && dove.t >= r && dove.t < r + w && (
            <i
              className="cursore"
              style={{ left: `${((dove.t - r) / w) * 100}%` }}
            />
          )}
        </div>
      </Fragment>
    );
  });
}
