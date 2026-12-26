import { useTesti } from '../i18n';
import { useApp, vai } from './stato';
import { Disco, Impronte, Scarpa } from './ui/simboli';
import { Tasto } from './ui/tasto';

const VOCI = [
  ['sequenze', Disco],
  ['blocchi', Impronte],
  ['passi', Scarpa],
] as const;

export function Navigazione() {
  const { t } = useTesti();
  const view = useApp((s) => s.view);
  return (
    <nav aria-label={t('nav.sezioni')}>
      {VOCI.map(([v, Icona]) => (
        <Tasto
          key={v}
          aria-current={v === view ? 'page' : undefined}
          onClick={() => vai(v)}
        >
          <Icona />
          {t(`nav.${v}`)}
        </Tasto>
      ))}
    </nav>
  );
}
