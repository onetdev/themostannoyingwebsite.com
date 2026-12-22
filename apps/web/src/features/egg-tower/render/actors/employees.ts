import * as THREE from 'three';
import {
  AUTOMATION_ORDER,
  type AutomationId,
  type GameState,
} from '../../game';
import type { FarmWorld } from '../core/world';
import { createEggStack, type EggStack } from '../models/egg-stack';
import { getEggSlotPosition } from '../models/egg-stack-layout';
import {
  animateFigure,
  createFigureRig,
  type FigureRig,
} from '../models/figures';

export interface EmployeeView {
  id: AutomationId;
  group: THREE.Group;
  rig: FigureRig;
  carried: EggStack;
  /** True for machine roles (harvester) that do not animate a humanoid rig. */
  isMachine?: boolean;
  /** Material for fresh carried goods when the role carries non-egg stock. */
  carryMaterial?: THREE.Material;
}

export interface EmployeeViews {
  views: Record<AutomationId, EmployeeView>;
}

/**
 * Employees are authored GLB figures (`employee-l1..l5` by role order plus
 * `harvester`); the TS side only supplies the runtime root, a placeholder rig
 * until the GLB mounts, and the carried stack anchored on the GLB `carry`
 * node.
 */
function createEmployeeView(world: FarmWorld, id: AutomationId): EmployeeView {
  const { gl, geometries, materials } = world;
  const group = new THREE.Group();
  world.scene.add(group);
  group.visible = false;
  const rig = createFigureRig(group);
  const carried = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    rottenProgram: materials.rottenEgg,
    offset: [0, 1.96, 0],
    maxVisible: 6,
    layout: 'tower',
  });
  carried.items.forEach((item) => {
    item.scale.set(0.25, 0.33, 0.25);
  });
  return { id, group, rig, carried };
}

/**
 * Small tracked harvester machine authored as `harvester.glb`. Uses the
 * shared figure rig as an inert placeholder so the animation code stays
 * uniform; `isMachine` skips limb swings during sync.
 */
function createHarvesterView(world: FarmWorld): EmployeeView {
  const { gl, geometries, materials } = world;
  const group = new THREE.Group();
  world.scene.add(group);
  group.visible = false;
  const carried = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    rottenProgram: materials.rottenEgg,
    offset: [0, 1.16, 0],
    maxVisible: 6,
    layout: 'tower',
  });
  carried.items.forEach((item) => {
    item.scale.set(0.25, 0.33, 0.25);
    // Harvester carries wheat sheaves, so colour every slot with the wheat
    // tint while keeping the same stack layout as humanoid roles.
    item.material = materials.corn;
  });
  const rig = createFigureRig(group);
  return {
    id: 'harvester',
    group,
    rig,
    carried,
    isMachine: true,
    carryMaterial: materials.corn,
  };
}

export function createEmployeeViews(world: FarmWorld): EmployeeViews {
  return {
    views: {
      autoCollector: createEmployeeView(world, 'autoCollector'),
      autoCook: createEmployeeView(world, 'autoCook'),
      marketRunner: createEmployeeView(world, 'marketRunner'),
      autoTrash: createEmployeeView(world, 'autoTrash'),
      harvester: createHarvesterView(world),
    },
  };
}

function selectCarriedMaterial(
  view: EmployeeView,
  employee: GameState['employees'][AutomationId],
  index: number,
  freshCount: number,
): THREE.Material {
  if (index >= freshCount) {
    return view.carried.rottenProgram;
  }
  if (view.carryMaterial) {
    return view.carryMaterial;
  }
  return index < employee.carriedCooked
    ? view.carried.cookedProgram
    : view.carried.rawProgram;
}

export function syncEmployees(views: EmployeeViews, state: GameState): void {
  for (const id of AUTOMATION_ORDER) {
    const view = views.views[id];
    const employee = state.employees[id];
    const isHired = state.automation[id];
    view.group.visible = isHired && employee !== undefined;
    if (!isHired || !employee) {
      continue;
    }
    view.group.position.set(employee.x, 0, employee.z);
    view.group.rotation.y = employee.facing;
    const moving = employee.path.length > 0;
    if (!view.isMachine) {
      animateFigure(view.rig, state.elapsed * 9, moving, 0.5);
    }
    view.group.position.y =
      moving && !view.isMachine
        ? Math.abs(Math.sin(state.elapsed * 9)) * 0.04
        : 0;
    const carriedCount =
      employee.carriedRaw +
      employee.carriedCooked +
      employee.carriedRotten +
      employee.carriedWheat +
      employee.carriedMilk;
    const freshCount =
      employee.carriedRaw +
      employee.carriedCooked +
      (view.carryMaterial ? employee.carriedWheat : 0);
    view.carried.items.forEach((item, index) => {
      item.visible = index < carriedCount;
      if (index >= carriedCount) {
        return;
      }
      item.material = selectCarriedMaterial(view, employee, index, freshCount);
      item.position.set(...getEggSlotPosition('tower', index));
    });
  }
}
