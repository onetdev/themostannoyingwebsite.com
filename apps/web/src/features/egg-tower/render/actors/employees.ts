import * as THREE from 'three';
import {
  AUTOMATION_ORDER,
  type AutomationId,
  type GameState,
} from '../../game';
import { addMesh } from '../core/mesh';
import type { FarmWorld } from '../core/world';
import { createEggStack, type EggStack } from '../models/egg-stack';
import { getEggSlotPosition } from '../models/egg-stack-layout';
import { animateFigure, createFigure, type FigureRig } from '../models/figures';

export interface EmployeeView {
  id: AutomationId;
  group: THREE.Group;
  rig: FigureRig;
  carried: EggStack;
  /** True for machine roles (harvester) that do not animate a humanoid rig. */
  isMachine?: boolean;
}

export interface EmployeeViews {
  views: Record<AutomationId, EmployeeView>;
}

interface EmployeeStyle {
  shirt: THREE.Material;
  hat: 'cap' | 'bandana' | 'straw';
  apron?: THREE.Material;
}

function createEmployeeView(
  world: FarmWorld,
  id: AutomationId,
  style: EmployeeStyle,
): EmployeeView {
  const { gl, geometries, materials } = world;
  const rig = createFigure(world, {
    shirt: style.shirt,
    pants: materials.workerShoe,
    skin: materials.workerHead,
    hair: materials.workerHair,
    hat: style.hat,
    hatColor: style.shirt,
    apron: style.apron,
  });
  rig.root.parent?.remove(rig.root);
  world.scene.add(rig.root);
  rig.root.visible = false;
  const carried = createEggStack(gl, {
    parent: rig.root,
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
  return { id, group: rig.root, rig, carried };
}

/**
 * Small tracked harvester machine with a front cutter header and a corn bin.
 * Uses the shared figure rig as an inert placeholder so the animation code
 * stays uniform; `isMachine` skips limb swings during sync.
 */
function createHarvesterView(world: FarmWorld): EmployeeView {
  const { gl, geometries, materials } = world;
  const group = new THREE.Group();
  world.scene.add(group);
  group.visible = false;
  const body = new THREE.Group();
  group.add(body);
  // Tracked chassis (serves as the inert torso for the shared rig type).
  const chassis = addMesh(gl, {
    parent: body,
    geometry: geometries.box,
    program: materials.tire,
    position: [0, 0.22, 0],
    scale: [0.92, 0.34, 1.24],
  });
  addMesh(gl, {
    parent: body,
    geometry: geometries.box,
    program: materials.star,
    position: [0, 0.56, -0.08],
    scale: [0.78, 0.42, 0.86],
  });
  addMesh(gl, {
    parent: body,
    geometry: geometries.box,
    program: materials.dataCenterDark,
    position: [0, 0.66, 0.4],
    scale: [0.56, 0.28, 0.08],
  });
  // Front cutter header with spinning reel.
  addMesh(gl, {
    parent: body,
    geometry: geometries.box,
    program: materials.barnRoofDark,
    position: [0, 0.3, 0.78],
    scale: [1.02, 0.2, 0.24],
  });
  addMesh(gl, {
    parent: body,
    geometry: geometries.cylinder,
    program: materials.siloBand,
    position: [0, 0.42, 0.78],
    scale: [0.2, 0.92, 0.2],
  }).rotation.z = Math.PI / 2;
  // Corn bin at the back.
  addMesh(gl, {
    parent: body,
    geometry: geometries.box,
    program: materials.woodDark,
    position: [0, 0.86, -0.42],
    scale: [0.66, 0.34, 0.42],
  });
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
    // Harvester carries whole corn cobs, so colour every slot with the corn
    // tint while keeping the same stack layout as humanoid roles.
    item.material = materials.corn;
  });
  const rig = {
    root: group,
    torso: chassis,
    leftArm: body,
    rightArm: body,
    leftLeg: body,
    rightLeg: body,
    head: body,
  } satisfies FigureRig;
  return { id: 'harvester', group, rig, carried, isMachine: true };
}

export function createEmployeeViews(world: FarmWorld): EmployeeViews {
  const { materials } = world;
  return {
    views: {
      autoCollector: createEmployeeView(world, 'autoCollector', {
        shirt: materials.employeeA,
        hat: 'cap',
      }),
      autoCook: createEmployeeView(world, 'autoCook', {
        shirt: materials.employeeB,
        hat: 'bandana',
        apron: materials.apron,
      }),
      marketRunner: createEmployeeView(world, 'marketRunner', {
        shirt: materials.employeeC,
        hat: 'straw',
      }),
      autoTrash: createEmployeeView(world, 'autoTrash', {
        shirt: materials.employeeD,
        hat: 'cap',
        apron: materials.trashBinDark,
      }),
      farmhand: createEmployeeView(world, 'farmhand', {
        shirt: materials.employeeA,
        hat: 'straw',
      }),
      harvester: createHarvesterView(world),
    },
  };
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
      employee.carriedCorn +
      employee.carriedMilk;
    view.carried.items.forEach((item, index) => {
      item.visible = index < carriedCount;
      if (index < carriedCount) {
        const freshCount = employee.carriedRaw + employee.carriedCooked;
        if (index >= freshCount) {
          item.material = view.carried.rottenProgram;
        } else {
          item.material =
            index < employee.carriedCooked
              ? view.carried.cookedProgram
              : employee.carriedCorn > 0 && index >= employee.carriedCooked
                ? view.carried.cookedProgram
                : view.carried.rawProgram;
        }
        item.position.set(...getEggSlotPosition('tower', index));
      }
    });
  }
}
