'use client';

import { useTranslations } from 'next-intl';
import { useCallback } from 'react';
import type { PurchaseStation } from '../game';
import type { StationTitleResolver } from '../render/scene';

/**
 * Localizes the floor label of every purchase station. Shared by the HUD and
 * the 3D scene so the station title mapping exists in one place.
 */
export function useStationTitleResolver(): StationTitleResolver {
  const t = useTranslations('eggTower');

  return useCallback<StationTitleResolver>(
    (station: PurchaseStation) => {
      const lockedLabel = t('station.locked');
      if (station.kind === 'upgrade') {
        return {
          title: t(
            `station.upgrades.${station.id.replace('upgrade-', '')}` as never,
          ),
          lockedLabel,
        };
      }
      if (station.kind === 'automation') {
        return {
          title: t(
            `station.automation.${station.id.replace('automation-', '')}` as never,
          ),
          lockedLabel,
        };
      }
      switch (station.kind) {
        case 'coop-hen':
          return { title: t('station.hen'), lockedLabel };
        case 'coop-quota':
          return { title: t('station.quota'), lockedLabel };
        case 'coop-storage':
          return { title: t('station.storage'), lockedLabel };
        case 'data-center':
          return { title: t('station.tower'), lockedLabel };
        case 'barn-plot':
          return { title: t('station.barn'), lockedLabel };
        case 'chicken-area':
          return { title: t('station.chickenArea'), lockedLabel };
        case 'silo':
          return { title: t('station.silo'), lockedLabel };
        case 'scythe':
          return { title: t('station.scythe'), lockedLabel };
        case 'bakery':
          return { title: t('station.bakery'), lockedLabel };
        case 'dairy':
          return { title: t('station.dairy'), lockedLabel };
        case 'marketing':
          return { title: t('station.marketing'), lockedLabel };
        case 'lamp':
          return { title: t('station.lamp'), lockedLabel };
        case 'cow':
          return { title: t('station.cow'), lockedLabel };
        default:
          // Newer pad kinds fall back to their station id until localized.
          return { title: station.id, lockedLabel };
      }
    },
    [t],
  );
}
