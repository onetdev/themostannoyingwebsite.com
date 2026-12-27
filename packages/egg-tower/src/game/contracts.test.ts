import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import en from '../i18n/en';
import {
  getShowcaseVariantName,
  SHOWCASE_ROWS,
} from '../render/showcase/showcase-models';
import { AUTOMATION_ORDER, FARM_LAYOUT, GOALS, UPGRADE_ORDER } from './config';
import { PAD_TILES } from './layout/tile-map';
import { createInitialState } from './sim/create-state';
import {
  automationStationId,
  coopStationId,
  getCoopPadPosition,
  PURCHASE_PAD_POSITIONS,
  upgradeStationId,
} from './station-registry';
import { getPurchaseStations } from './stations';
import type { GameState } from './types';

function stationIds(state: GameState): Set<string> {
  return new Set(getPurchaseStations(state).map((station) => station.id));
}

describe('egg-tower content contracts', () => {
  it('registers a pad tile and localized title for every upgrade track', () => {
    const upgrades = en.station.upgrades as Record<string, string | undefined>;
    for (const id of UPGRADE_ORDER) {
      const stationId = upgradeStationId(id);
      expect(PAD_TILES[stationId]).toBeDefined();
      expect(PURCHASE_PAD_POSITIONS[stationId]).toBeDefined();
      expect(upgrades[id]).toBeTruthy();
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
    expect(ids.has('silo')).toBe(true);
    for (const id of ids) {
      if (id.startsWith('upgrade-')) {
        expect(
          (titles.upgrades as Record<string, string>)[id.slice(8)],
        ).toBeTruthy();
      } else if (id.startsWith('automation-')) {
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

  it('lists the expected showcase rows including cow and wheat', () => {
    expect(SHOWCASE_ROWS).toHaveLength(15);
    const ids = SHOWCASE_ROWS.map((row) => row.id);
    expect(ids).toContain('cow');
    expect(ids).toContain('wheat');
    expect(ids).not.toContain('corn');
  });

  it('has a GLB on disk for every showcase row variant', () => {
    const modelsDir = resolve(
      __dirname,
      '../../../../apps/web/public/assets/egg-tower/models',
    );
    const missing: string[] = [];
    for (const row of SHOWCASE_ROWS) {
      for (let level = 1; level <= row.levels; level += 1) {
        const file = getShowcaseVariantName(row, level);
        if (!existsSync(join(modelsDir, file))) {
          missing.push(file);
        }
      }
    }
    expect(missing).toEqual([]);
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
