import * as THREE from 'three';
import {
  AUTOMATION_ORDER,
  createInitialState,
  type GameState,
} from '../../game';
import { createFarmWorld } from '../core/world';
import {
  applyCatPose,
  createEmployeeViews,
  getCatGait,
  syncEmployees,
} from './employees';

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

  it('maps cat goals to gaits and folds the cat when sitting', () => {
    expect(getCatGait('cat-sit')).toBe('sit');
    expect(getCatGait('cat-run')).toBe('run');
    expect(getCatGait('cat-walk')).toBe('walk');
    expect(getCatGait('idle')).toBe('idle');

    const cat = {
      body: new THREE.Group(),
      head: new THREE.Group(),
      tail: new THREE.Group(),
      legs: [
        new THREE.Group(),
        new THREE.Group(),
        new THREE.Group(),
        new THREE.Group(),
      ],
    };
    const standBob = applyCatPose(cat, 'idle', 0);
    expect(standBob).toBe(0);
    expect(cat.body.rotation.x).toBe(0);

    applyCatPose(cat, 'sit', 0);
    const sittingPosture = cat.body.rotation.x;
    expect(sittingPosture).toBeLessThan(0);
    // Back legs fold under the body while sitting.
    expect(cat.legs[2]?.scale.y).toBeLessThan(1);
    expect(cat.legs[3]?.scale.y).toBeLessThan(1);

    const runBob = applyCatPose(cat, 'run', 0.35);
    expect(cat.body.rotation.x).toBeGreaterThan(sittingPosture);
    expect(runBob).toBeGreaterThanOrEqual(0);
    // Legs swing in a trot while running.
    expect(cat.legs[0]?.rotation.x).not.toBe(0);
    expect(cat.legs[1]?.rotation.x).toBe(-(cat.legs[0]?.rotation.x ?? 0));
  });
});
