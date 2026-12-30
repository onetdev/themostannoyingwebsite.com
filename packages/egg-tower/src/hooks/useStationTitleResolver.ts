'use client';

import { useCallback } from 'react';
import {
  lampNameKey,
  type PurchaseStation,
  parseLampStationIndex,
} from '#/game';
import { useTranslations } from '#/i18n/use-translations';
import type { StationTitleResolver } from '#/render/scene';

/** Storage pads share one title per family ("Egg storage #1/#2", …). */
function storageTierLabel(stationId: string): string | null {
  const match = /^(egg|bread|milk)-storage-(\d)$/.exec(stationId);
  return match ? `${match[1]}-storage` : null;
}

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
          return { title: t('station.addHen'), lockedLabel };
        case 'egg-storage':
        case 'bread-storage':
        case 'milk-storage': {
          const family = storageTierLabel(station.id);
          return {
            title: family
              ? t(`station.storage.${family}` as never)
              : station.id,
            lockedLabel,
          };
        }
        case 'data-center':
          return { title: t('station.datacenter'), lockedLabel };
        case 'data-center-block':
          return { title: t('station.datacenterBlock'), lockedLabel };
        case 'barn-plot':
          return { title: t('station.barn'), lockedLabel };
        case 'chicken-area':
          return { title: t('station.chickenArea'), lockedLabel };
        case 'cattle-area':
          return { title: t('station.cattleArea'), lockedLabel };
        case 'silo':
          return { title: t('station.silo'), lockedLabel };
        case 'scythe':
          return { title: t('station.scythe'), lockedLabel };
        case 'bakery':
          return { title: t('station.bakery'), lockedLabel };
        case 'cold-cellar':
          return { title: t('station.coldCellar'), lockedLabel };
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
        case 'well':
          return { title: t('station.well'), lockedLabel };
        case 'dog-house':
          return { title: t('station.dogHouse'), lockedLabel };
        case 'pier':
          return { title: t('station.pier'), lockedLabel };
        case 'duck':
          return { title: t('station.duck'), lockedLabel };
        case 'fish':
          return { title: t('station.fish'), lockedLabel };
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
