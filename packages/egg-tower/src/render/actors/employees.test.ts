import { createInitialState, type GameState } from '#/game';
import { AUTOMATION_ORDER } from '#/game/progression';
import { createFarmWorld } from '#/render/core/world';
import { createEmployeeViews, syncEmployees } from './employees';

function hiredState(ids: readonly string[]): GameState {
  const state = createInitialState();
  for (const id of ids) {
    state.automation[id as keyof GameState['automation']] = true;
  }
  return state;
}

describe('employee actor views', () => {
  it('creates one view for every simulated id, including feeder, cat and harvester', () => {
    const world = createFarmWorld(null);
    const views = createEmployeeViews(world);
    expect(Object.keys(views.views).sort()).toEqual(
      [...AUTOMATION_ORDER, 'harvester'].sort(),
    );
    for (const id of [...AUTOMATION_ORDER, 'harvester'] as const) {
      expect(views.views[id].id).toBe(id);
    }
    expect(views.views.feeder.kind).toBe('humanoid');
    expect(views.views.harvester.kind).toBe('machine');
    expect(views.views.cat.kind).toBe('cat');
    world.dispose();
  });

  it('gives the caretaker a wheat-tinted load and the cat no carried stack', () => {
    const world = createFarmWorld(null);
    const views = createEmployeeViews(world);
    expect(views.views.feeder.carryMaterial).toBe(world.materials.corn);
    expect(views.views.cat.carried.items).toHaveLength(0);
    expect(views.views.cat.cat?.legs).toHaveLength(4);
    world.dispose();
  });

  it('shows only active roles and moves them to their sim position', () => {
    const world = createFarmWorld(null);
    const views = createEmployeeViews(world);
    const state = hiredState(['autoCollector', 'feeder', 'cat']);
    state.employees.feeder.x = 4;
    state.employees.feeder.z = 13;
    state.employees.cat.x = -9;
    state.employees.cat.z = 21;

    syncEmployees(views, state);

    expect(views.views.autoCollector.group.visible).toBe(true);
    expect(views.views.feeder.group.visible).toBe(true);
    expect(views.views.feeder.group.position.x).toBe(4);
    expect(views.views.feeder.group.position.z).toBe(13);
    expect(views.views.cat.group.visible).toBe(true);
    expect(views.views.cat.group.position.x).toBe(-9);
    expect(views.views.autoCook.group.visible).toBe(false);
    expect(views.views.harvester.group.visible).toBe(false);
    world.dispose();
  });

  it('parks the harvester until its upgrade track owns the machine', () => {
    const world = createFarmWorld(null);
    const views = createEmployeeViews(world);
    const state = hiredState(['harvester']);
    syncEmployees(views, state);
    expect(views.views.harvester.group.visible).toBe(false);

    state.upgrades.harvester = 2;
    syncEmployees(views, state);
    expect(views.views.harvester.group.visible).toBe(true);
    world.dispose();
  });
});
