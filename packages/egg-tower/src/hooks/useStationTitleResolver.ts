'use client';

import { useCallback } from 'react';
import {
  lampNameKey,
  type PurchaseStation,
  parseLampStationIndex,
} from '#/game';
import { useTranslations } from '#/i18n/use-translations';
import type { StationTitleResolver } from '#/render/scene';

/**
 * Localizes the floor label of every purchase station. Shared by the HUD and
 * the 3D scene so the station title mapping exists in one place.
 */
export function useStationTitleResolver(): StationTitleResolver {
  const t = useTranslations();

  return useCallback<StationTitleResolver>(
    (station: PurchaseStation) => {
      const lockedLabel = t('station.locked');
      if (station.id === 'sleep') {
        return { title: t('station.sleep'), lockedLabel };
      }
      if (station.purchaseId) {
        return {
          title: t(`purchases.${station.purchaseId}.title` as never),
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
          return { title: t('station.addHen'), lockedLabel };
        case 'marketing':
          return { title: t('station.marketing'), lockedLabel };
        case 'lamp': {
          const index = parseLampStationIndex(station.id);
          const nameKey = index === null ? null : lampNameKey(index);
          return {
            title: nameKey
              ? t(`station.lamps.${nameKey}` as never)
              : t('station.lamp'),
            lockedLabel,
          };
        }
        case 'cow':
          return { title: t('station.cow'), lockedLabel };
        case 'request-truck':
          return { title: t('station.requestTruck'), lockedLabel };
        default:
          // Custom station ids (`sleep`, …) fall back to their station id.
          return { title: station.id, lockedLabel };
      }
    },
    [t],
  );
}
