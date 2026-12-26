import { useTesti } from '../i18n';
import { useApp, vai } from './stato';
import { Tasto } from './ui/tasto';

const VOCI = [
  ['sequenze', '▤'],
  ['blocchi', '◫'],
  ['passi', '♪'],
] as const;

export function Navigazione() {
  const { t } = useTesti();
  const view = useApp((s) => s.view);
  return (
    <nav aria-label={t('nav.sezioni')}>
      {VOCI.map(([v, icona]) => (
        <Tasto
          key={v}
          aria-current={v === view ? 'page' : undefined}
          onClick={() => vai(v)}
        >
          <i aria-hidden="true">{icona}</i>
          {t(`nav.${v}`)}
        </Tasto>
      ))}
    </nav>
  );
}
