import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/PageHeader';
import { EggTowerGameClient } from './EggTowerGameClient';

/**
 * Egg Tower farm tycoon page. The server shell renders the copy and header;
 * the interactive farm and WebGL renderer stay in the client adapter.
 */
export async function EggTowerPage() {
  const t = await getTranslations('eggTower');

  return (
    <div data-testid="egg-tower-page">
      <PageHeader
        title={t('title')}
        description={t('description')}
        share="games:egg-tower"
      />
      <EggTowerGameClient />
    </div>
  );
}
