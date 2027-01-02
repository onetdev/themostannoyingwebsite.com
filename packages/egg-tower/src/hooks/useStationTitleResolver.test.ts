/**
 * @jest-environment jsdom
 */
import { renderHook } from '@testing-library/react';
import type { PurchaseStation, PurchaseStationKind } from '#/game';
import { useStationTitleResolver } from './useStationTitleResolver';

jest.mock('use-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

function station(
  kind: PurchaseStationKind,
  id: string,
  purchaseId?: PurchaseStation['purchaseId'],
): PurchaseStation {
  return {
    id,
    kind,
    x: 0,
    z: 0,
    radius: 0.5,
    cost: 10,
    bank: 0,
    locked: false,
    ...(purchaseId ? { purchaseId } : {}),
  };
}

describe('useStationTitleResolver', () => {
  it('localizes the new station kinds', () => {
    const { result } = renderHook(() => useStationTitleResolver());
    const resolve = result.current;

    expect(resolve(station('well', 'well-irrigation', 'well')).title).toBe(
      'purchases.well.title',
    );
    expect(resolve(station('coop-hen', 'add-hen')).title).toBe(
      'station.addHen',
    );
    expect(resolve(station('cow', 'cow')).title).toBe('station.cow');
    expect(resolve(station('pier', 'pier', 'pier')).title).toBe(
      'purchases.pier.title',
    );
    expect(resolve(station('duck', 'duck', 'duck')).title).toBe(
      'purchases.duck.title',
    );
    expect(resolve(station('fish', 'fish', 'fish')).title).toBe(
      'purchases.fish.title',
    );
    expect(resolve(station('dog-house', 'dog-house', 'dog-house')).title).toBe(
      'purchases.dog-house.title',
    );
    expect(resolve(station('request-truck', 'request-truck')).title).toBe(
      'station.requestTruck',
    );
    expect(
      resolve(station('sleep' as PurchaseStationKind, 'sleep')).title,
    ).toBe('station.sleep');
    expect(
      resolve(station('cattle-area', 'cattle-area', 'cattle-area')).title,
    ).toBe('purchases.cattle-area.title');
    expect(
      resolve(station('cold-cellar', 'cold-cellar', 'cold-cellar')).title,
    ).toBe('purchases.cold-cellar.title');
  });

  it('localizes purchase tracks from the registry titles and automation hires', () => {
    const { result } = renderHook(() => useStationTitleResolver());
    const resolve = result.current;

    for (const id of [
      'kitchen',
      'cold-cellar',
      'chicken-area',
      'silo',
      'harvester',
      'trash',
    ] as const) {
      expect(resolve(station('upgrade', `upgrade-${id}`, id)).title).toBe(
        `purchases.${id}.title`,
      );
    }
    for (const id of [
      'autoCollector',
      'autoCook',
      'marketRunner',
      'autoTrash',
      'feeder',
      'cat',
    ]) {
      expect(resolve(station('automation', `automation-${id}`)).title).toBe(
        `station.automation.${id}`,
      );
    }
  });
});
