import type * as THREE from 'three';
import type { AutomationId, GameState } from '../game';
import { createEggStack, type EggStack } from './egg-stack';
import { getEggSlotPosition } from './egg-stack-layout';
import { animateFigure, createFigure, type FigureRig } from './figures';
import type { FarmWorld } from './world';

export interface EmployeeView {
  id: AutomationId;
  group: THREE.Group;
  rig: FigureRig;
  carried: EggStack;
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
    },
  };
}

export function syncEmployees(views: EmployeeViews, state: GameState): void {
  const ids: AutomationId[] = [
    'autoCollector',
    'autoCook',
    'marketRunner',
    'autoTrash',
    'farmhand',
  ];
  for (const id of ids) {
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
    animateFigure(view.rig, state.elapsed * 9, moving, 0.5);
    view.group.position.y = moving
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
