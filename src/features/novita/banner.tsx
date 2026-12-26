import { vai } from '../../app/stato';
import { Tasto } from '../../app/ui/tasto';
import { useTesti } from '../../i18n';
import { selectUpdatePrompt, useUpdate } from '../../lib/pwa/update';
import { Installa } from './installa';

/** Resta dopo "Più tardi", finché la versione nuova non è installata. */
export function BannerAggiornamento() {
  const { t } = useTesti();
  const mostra = useUpdate((s) => s.needRefresh && !selectUpdatePrompt(s));
  const next = useUpdate((s) => s.next?.version);
  if (!mostra) return null;
  return (
    <div
      role="status"
      className="mx-auto mt-2 flex max-w-[948px] flex-wrap items-center gap-2 rounded-2xl bg-okbg px-3 py-2 text-sm max-[979px]:mx-4"
    >
      <p className="flex-1 font-semibold text-ok">
        {next
          ? t('aggiornamento.bannerVersione', { versione: next })
          : t('aggiornamento.banner')}
      </p>
      <Tasto className="mini" onClick={() => vai('novita')}>
        {t('aggiornamento.vedi')}
      </Tasto>
      <Installa className="mini main" />
    </div>
  );
}
