import { type Mesh, Transform } from 'ogl';
import type { AutomationId, GameState } from '../game';
import { createEggStack, type EggStack } from './egg-stack';
import { addMesh } from './mesh';
import type { FarmWorld } from './world';

export interface EmployeeView {
  id: AutomationId;
  group: Transform;
  body: Mesh;
  carried: EggStack;
  legs: Mesh[];
}

export interface EmployeeViews {
  views: Record<AutomationId, EmployeeView>;
}

function createEmployeeView(
  world: FarmWorld,
  id: AutomationId,
  shirtProgram: Mesh['program'],
): EmployeeView {
  const { gl, scene, geometries, materials } = world;
  const group = new Transform();
  group.setParent(scene);
  group.visible = false;

  const body = addMesh(gl, {
    parent: group,
    geometry: geometries.cylinder,
    program: shirtProgram,
    position: [0, 0.62, 0],
    scale: [0.56, 1.05, 0.56],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.sphere,
    program: materials.workerHead,
    position: [0, 1.32, 0],
    scale: [0.44, 0.44, 0.44],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.workerCap,
    position: [0, 1.52, -0.04],
    scale: [0.5, 0.14, 0.5],
  });
  addMesh(gl, {
    parent: group,
    geometry: geometries.box,
    program: materials.basket,
    position: [0, 0.8, 0.38],
    scale: [0.76, 0.36, 0.56],
  });
  const legs: Mesh[] = [];
  for (const offsetX of [-0.15, 0.15]) {
    legs.push(
      addMesh(gl, {
        parent: group,
        geometry: geometries.box,
        program: materials.customerHair,
        position: [offsetX, 0.14, 0],
        scale: [0.16, 0.3, 0.18],
      }),
    );
  }
  const carried = createEggStack(gl, {
    parent: group,
    sphere: geometries.sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    offset: [0, 0.86, 0.38],
    maxVisible: 4,
  });
  return { id, group, body, carried, legs };
}

export function createEmployeeViews(world: FarmWorld): EmployeeViews {
  const { materials } = world;
  return {
    views: {
      autoCollector: createEmployeeView(
        world,
        'autoCollector',
        materials.employeeA,
      ),
      autoCook: createEmployeeView(world, 'autoCook', materials.employeeB),
      marketRunner: createEmployeeView(
        world,
        'marketRunner',
        materials.employeeC,
      ),
    },
  };
}

function animateLegs(view: EmployeeView, elapsed: number, moving: boolean) {
  const swing = moving ? Math.sin(elapsed * 9) * 0.1 : 0;
  const [left, right] = view.legs;
  if (left) {
    left.position.y = 0.14 + swing;
  }
  if (right) {
    right.position.y = 0.14 - swing;
  }
}

export function syncEmployees(views: EmployeeViews, state: GameState): void {
  const ids: AutomationId[] = ['autoCollector', 'autoCook', 'marketRunner'];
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
    animateLegs(view, state.elapsed, moving);
    view.group.position.y = moving
      ? Math.abs(Math.sin(state.elapsed * 9)) * 0.05
      : 0;
    const carriedCount = employee.carriedRaw + employee.carriedCooked;
    view.carried.items.forEach((item, index) => {
      item.visible = index < carriedCount;
      if (index < carriedCount) {
        item.program =
          index < employee.carriedCooked
            ? view.carried.cookedProgram
            : view.carried.rawProgram;
      }
    });
  }
}
