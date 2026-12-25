/**
 * @jest-environment jsdom
 */
import { renderHook } from '@testing-library/react';
import type { PurchaseStation, PurchaseStationKind } from '../game';
import { useStationTitleResolver } from './useStationTitleResolver';

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

function station(kind: PurchaseStationKind, id: string): PurchaseStation {
  return {
    id,
    kind,
    x: 0,
    z: 0,
    radius: 0.5,
    cost: 10,
    bank: 0,
    locked: false,
  };
}

describe('useStationTitleResolver', () => {
  it('localizes the new station kinds', () => {
    const { result } = renderHook(() => useStationTitleResolver());
    const resolve = result.current;

    expect(resolve(station('well', 'well-irrigation')).title).toBe(
      'station.well',
    );
    expect(resolve(station('coop-hen', 'add-hen')).title).toBe(
      'station.addHen',
    );
    expect(resolve(station('cow', 'cow')).title).toBe('station.cow');
    expect(resolve(station('pier', 'pier')).title).toBe('station.pier');
    expect(resolve(station('duck', 'duck')).title).toBe('station.duck');
    expect(resolve(station('fish', 'fish')).title).toBe('station.fish');
    expect(resolve(station('dog-house', 'dog-house')).title).toBe(
      'station.dogHouse',
    );
    expect(resolve(station('request-truck', 'request-truck')).title).toBe(
      'station.requestTruck',
    );
    expect(
      resolve(station('sleep' as PurchaseStationKind, 'sleep')).title,
    ).toBe('station.sleep');
    expect(resolve(station('cattle-area', 'cattle-area')).title).toBe(
      'station.cattleArea',
    );
    expect(resolve(station('cold-cellar', 'cold-cellar')).title).toBe(
      'station.coldCellar',
    );
    expect(
      resolve(station('data-center-block', 'datacenter-block')).title,
    ).toBe('station.datacenterBlock');
  });

  it('localizes the storage tiers by family', () => {
    const { result } = renderHook(() => useStationTitleResolver());
    const resolve = result.current;

    expect(resolve(station('egg-storage', 'egg-storage-1')).title).toBe(
      'station.storage.egg-storage',
    );
    expect(resolve(station('bread-storage', 'bread-storage-2')).title).toBe(
      'station.storage.bread-storage',
    );
    expect(resolve(station('milk-storage', 'milk-storage-1')).title).toBe(
      'station.storage.milk-storage',
    );
  });

  it('localizes the new upgrade tracks and automation hires', () => {
    const { result } = renderHook(() => useStationTitleResolver());
    const resolve = result.current;

    for (const id of [
      'kitchen',
      'coldCellar',
      'coop',
      'silo',
      'harvester',
      'trash',
    ]) {
      expect(resolve(station('upgrade', `upgrade-${id}`)).title).toBe(
        `station.upgrades.${id}`,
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
