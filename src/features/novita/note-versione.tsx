import { useTesti } from '../../i18n';
import { APP_BUILD } from '../../lib/build-info';
import { changeText, compareVersions, type VersionNotes } from './novita';

const TIPI = [
  ['new', 'text-ok'],
  ['improved', 'text-link'],
  ['fixed', 'text-soft'],
] as const;

/** Le novità di una versione, divise per tipo. */
export function NoteVersione({ note }: { note: VersionNotes }) {
  const { t, lingua } = useTesti();
  const { version, date, changes } = note;
  const inArrivo = (compareVersions(version, APP_BUILD.version) ?? 0) > 0;
  const stato =
    version === APP_BUILD.version
      ? t('novita.installata')
      : inArrivo
        ? t('novita.conAggiornamento')
        : '';
  const titolo = t('novita.versione', { versione: version });
  return (
    <section
      aria-label={titolo}
      className="grid gap-3 rounded-2xl bg-card p-4 shadow-sm"
    >
      <header className="m-0! flex flex-wrap items-baseline gap-x-3 gap-y-1 p-0!">
        <h3>{titolo}</h3>
        {stato && (
          <span className="rounded-full bg-okbg px-2 text-[13px] font-semibold text-ok">
            {stato}
          </span>
        )}
        {date && (
          <small className="text-soft">
            {new Intl.DateTimeFormat(lingua, { dateStyle: 'long' }).format(
              new Date(date),
            )}
          </small>
        )}
      </header>
      {TIPI.map(([tipo, colore]) => {
        const voci = changes.filter((c) => c.type === tipo);
        if (!voci.length) return null;
        return (
          <div key={tipo} className="grid gap-1">
            <h4 className={colore}>{t(`novita.${tipo}`)}</h4>
            <ul className="m-0 grid gap-1.5 pl-5">
              {voci.map((c, i) => (
                <li key={i}>{changeText(c, lingua)}</li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
