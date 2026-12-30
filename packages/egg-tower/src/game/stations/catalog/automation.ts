import { getAutomationRequirementProgress } from '#/game/derived-stats';
import { AUTOMATION_DEFINITIONS, AUTOMATION_ORDER } from '#/game/progression';
import {
  automationStationId,
  PURCHASE_PAD_POSITIONS,
  PURCHASE_PAD_RADIUS,
  type PurchaseStation,
} from '#/game/stations/positions';
import type { GameState } from '#/game/types';

export function getAutomationStations(state: GameState): PurchaseStation[] {
  const stations: PurchaseStation[] = [];
  for (const id of AUTOMATION_ORDER) {
    if (state.automation[id]) {
      continue;
    }
    if (
      !state.buildings.barnBuilt &&
      (id === 'autoCollector' || id === 'autoCook' || id === 'shopkeeper')
    ) {
      continue;
    }
    if (id === 'milkHand' && !state.buildings.dairy.built) {
      continue;
    }
    const stationId = automationStationId(id);
    const position = PURCHASE_PAD_POSITIONS[stationId];
    if (!position) {
      continue;
    }
    const definition = AUTOMATION_DEFINITIONS[id];
    stations.push({
      id: stationId,
      kind: 'automation',
      x: position.x,
      z: position.z,
      radius: PURCHASE_PAD_RADIUS,
      cost: definition.cost,
      bank: state.purchaseBanks[stationId] ?? 0,
      locked: !getAutomationRequirementProgress(state.stats, id).met,
    });
  }
  return stations;
}
