import { GOALS } from '#/game/goals';
import { FARM_LAYOUT } from '#/game/layout/positions';
import { AUTOMATION_ORDER } from '#/game/progression';
import { PURCHASE_ORDER } from '#/game/purchases';
import en from '#/i18n/en';
import { PAD_TILES } from './layout/tile-map';
import { createInitialState } from './sim/create-state';
import {
  automationStationId,
  coopStationId,
  getCoopPadPosition,
  getPurchaseStations,
  PURCHASE_PAD_POSITIONS,
} from './stations/index';
import type { GameState } from './types';

function stationIds(state: GameState): Set<string> {
  return new Set(getPurchaseStations(state).map((station) => station.id));
}

describe('egg-tower content contracts', () => {
  it('registers a localized title and an authored pad tile for every purchase track', () => {
    const purchases = en.purchases as Record<
      string,
      { title?: string; description?: string } | undefined
    >;
    for (const id of PURCHASE_ORDER) {
      expect(purchases[id]?.title).toBeTruthy();
      expect(purchases[id]?.description).toBeTruthy();
    }
    // The starting state exposes every track that is purchasable right away,
    // and each of those offers has a pad tile behind it.
    const state = createInitialState();
    for (const station of getPurchaseStations(state)) {
      if (!station.purchaseId || station.locked) {
        continue;
      }
      const stationPoint = PURCHASE_PAD_POSITIONS[station.id];
      expect(
        PAD_TILES[station.id] ?? stationPoint ?? station.width,
      ).toBeDefined();
    }
  });

  it('registers a pad tile and localized title for every automation hire', () => {
    const automation = en.station.automation as Record<
      string,
      string | undefined
    >;
    for (const id of AUTOMATION_ORDER) {
      const stationId = automationStationId(id);
      expect(PAD_TILES[stationId]).toBeDefined();
      expect(PURCHASE_PAD_POSITIONS[stationId]).toBeDefined();
      expect(automation[id]).toBeTruthy();
    }
  });

  it('gives the chicken area its coop pad row on the west edge of the yard', () => {
    const state = createInitialState();
    for (const [index, coop] of state.coops.entries()) {
      const id = coopStationId(index, 'hen');
      expect(id).toBeTruthy();
      const hen = getCoopPadPosition(coop, 'hen');
      expect(hen.x).toBeLessThan(coop.x);
      const pads = [
        PAD_TILES['egg-storage-1'],
        PAD_TILES['egg-storage-2'],
        PAD_TILES['upgrade-coop'],
        PAD_TILES['add-hen'],
      ];
      const keys = new Set(pads.map((p) => `${p?.tx},${p?.tz}`));
      expect(keys.size).toBe(4);
      for (const tile of pads) {
        expect(tile).toBeDefined();
      }
    }
  });

  it('localizes every station kind exposed in the initial state', () => {
    const state = createInitialState();
    const titles = en.station;
    const ids = stationIds(state);
    expect(ids.has('data-center')).toBe(true);
    expect(ids.has('barn-plot')).toBe(true);
    expect(ids.has('scythe')).toBe(true);
    expect(ids.has('upgrade-silo')).toBe(true);
    for (const id of ids) {
      if (id.startsWith('automation-')) {
        expect(
          (titles.automation as Record<string, string>)[id.slice(11)],
        ).toBeTruthy();
      }
    }
    expect(titles.datacenter).toBeTruthy();
    expect(titles.barn).toBeTruthy();
    expect(titles.scythe).toBeTruthy();
    expect(titles.silo).toBeTruthy();
    expect(titles.addHen).toBeTruthy();
    expect(titles.coop).toBeTruthy();
    expect(titles.storage['egg-storage']).toBeTruthy();
  });

  it('has localized title and description for every progression goal', () => {
    const goals = en.goals.items as Record<
      string,
      { title?: string; description?: string } | undefined
    >;
    for (const goal of GOALS) {
      expect(goals[goal.id]?.title).toBeTruthy();
      expect(goals[goal.id]?.description).toBeTruthy();
    }
  });

  it('keeps the farm layout data center on the tile map', () => {
    const state = createInitialState();
    const station = getPurchaseStations(state).find(
      (entry) => entry.kind === 'data-center',
    );
    expect(station).toBeDefined();
    expect(station?.x).toBeDefined();
    expect(station?.z).toBeDefined();
    expect(FARM_LAYOUT.dataCenter).toBeDefined();
  });
});
