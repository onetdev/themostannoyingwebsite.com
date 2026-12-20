import * as THREE from 'three';
import {
  COOP_UPGRADE_MAX_LEVEL,
  DAIRY_MAX_LEVEL,
  type GameState,
  KITCHEN_MAX_LEVEL,
  SILO_MAX_LEVEL,
  SKYSCRAPER_MAX_LEVEL,
} from '../game';
import type { Coop, Kitchen, QueueStand, TrashBin, Worker } from './buildings';
import type { BakeryView, DairyView, SiloView } from './buildings-farm';
import type { CustomerPool, CustomerView } from './customers';
import type { EmployeeView, EmployeeViews } from './employees';
import type { FigureRig } from './figures';
import type { GlbMount } from './glb-mount';
import { createGlbMount } from './glb-mount';
import type { SkyscraperView } from './skyscraper';
import type { WeaselPool, WeaselView } from './weasels';

export interface RuntimeGlbTargets {
  coops: Coop[];
  kitchen: Kitchen;
  stand: QueueStand;
  trashBin: TrashBin;
  worker: Worker;
  customers: CustomerPool;
  employees: EmployeeViews;
  weasels: WeaselPool;
  skyscraper: SkyscraperView;
  silo: SiloView;
  dairy: DairyView;
  bakery: BakeryView;
}

export interface RuntimeGlbBindings {
  /** Updates mounted model variants from the latest simulation snapshot. */
  sync(state: GameState): void;
  /** Releases every mounted GLB instance and restores procedural visuals. */
  dispose(): void;
}

const CUSTOMER_VARIANTS = 4;
const EMPLOYEE_MODEL_ORDER = [
  'autoCollector',
  'autoCook',
  'marketRunner',
  'autoTrash',
  'farmhand',
] as const;

function clampLevel(level: number, max: number): number {
  return Math.max(1, Math.min(max, Math.floor(level || 1)));
}

function modelName(prefix: string, level: number, max: number): string {
  return `${prefix}-l${clampLevel(level, max)}.glb`;
}

function findGroup(model: THREE.Object3D, name: string): THREE.Group | null {
  const found = model.getObjectByName(name);
  return found instanceof THREE.Group ? found : null;
}

/**
 * Rebinds a GLB figure's cloned nodes into the shared figure rig so the
 * existing walk animations still swing the authored model's limbs. Keeps the
 * outer fallback root so root-level sway (worker lean) still moves attached
 * runtime children such as the carried egg stack.
 */
export function bindFigureRig(
  model: THREE.Object3D,
  fallback: FigureRig,
): FigureRig {
  const figure = findGroup(model, 'figure');
  const leftArm = findGroup(model, 'leftArm');
  const rightArm = findGroup(model, 'rightArm');
  const leftLeg = findGroup(model, 'leftLeg');
  const rightLeg = findGroup(model, 'rightLeg');
  const head = findGroup(model, 'head');
  const torso = figure?.children.find(
    (child): child is THREE.Mesh => child instanceof THREE.Mesh,
  );
  if (
    !figure ||
    !torso ||
    !leftArm ||
    !rightArm ||
    !leftLeg ||
    !rightLeg ||
    !head
  ) {
    return fallback;
  }
  return {
    root: fallback.root,
    torso,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    head,
  };
}

export function createRuntimeGlbBindings(
  targets: RuntimeGlbTargets,
): RuntimeGlbBindings {
  const mounts: GlbMount[] = [];
  const track = (mount: GlbMount): GlbMount => {
    mounts.push(mount);
    return mount;
  };

  // Coops: tiered GLBs, procedural chickens/sign/egg stack stay live.
  const coopMounts = targets.coops.map((coop) =>
    track(
      createGlbMount({
        root: coop.body,
        hideNodePrefixes: ['chicken'],
      }),
    ),
  );

  // Barn: tiered GLBs; procedural fire, smoke, crates and egg stacks remain.
  const kitchenMount = track(
    createGlbMount({
      root: targets.kitchen.group,
      hideMaterialNames: ['kitchenFire'],
    }),
  );

  const standMount = track(createGlbMount({ root: targets.stand.group }));

  // Trash bin: rebuild the bin from the GLB and drive its authored lid.
  const fallbackLid = targets.trashBin.lid;
  const trashMount = track(
    createGlbMount({
      root: targets.trashBin.group,
      onMount: (model) => {
        const lid = findGroup(model, 'lid');
        if (lid) {
          fallbackLid.visible = false;
          targets.trashBin.lid = lid;
        }
      },
      onUnmount: () => {
        fallbackLid.visible = true;
        targets.trashBin.lid = fallbackLid;
      },
    }),
  );

  // Worker: GLB figure, procedural carried eggs / scythe / corn stay live.
  const fallbackWorkerRig = targets.worker.rig;
  const workerMount = track(
    createGlbMount({
      root: targets.worker.group,
      onMount: (model) => {
        targets.worker.rig = bindFigureRig(model, fallbackWorkerRig);
      },
      onUnmount: () => {
        targets.worker.rig = fallbackWorkerRig;
      },
    }),
  );

  // Employees: one authored variant per role, carried stack stays live.
  const employeeMounts = new Map<EmployeeView, GlbMount>();
  for (const id of EMPLOYEE_MODEL_ORDER) {
    const view = targets.employees.views[id];
    const fallback = view.rig;
    const mount = track(
      createGlbMount({
        root: view.group,
        onMount: (model) => {
          view.rig = bindFigureRig(model, fallback);
        },
        onUnmount: () => {
          view.rig = fallback;
        },
      }),
    );
    employeeMounts.set(view, mount);
  }

  // Customers: GLB variant follows `colorIndex`, rig rebinds for walking.
  const customerMounts = new Map<CustomerView, GlbMount>();
  for (const view of targets.customers.views) {
    const fallback = view.rig;
    const mount = track(
      createGlbMount({
        root: view.group,
        onMount: (model) => {
          view.rig = bindFigureRig(model, fallback);
        },
        onUnmount: () => {
          view.rig = fallback;
        },
      }),
    );
    customerMounts.set(view, mount);
  }

  // Weasels: GLB body/tail, procedural burrow stays live.
  const weaselMounts = new Map<WeaselView, GlbMount>();
  for (const view of targets.weasels.views) {
    const fallback = { body: view.body, tail: view.tail };
    const mount = track(
      createGlbMount({
        root: view.group,
        onMount: (model) => {
          const body = findGroup(model, 'body');
          const tail = findGroup(model, 'tail');
          if (body) {
            view.body = body;
          }
          if (tail) {
            view.tail = tail;
          }
        },
        onUnmount: () => {
          view.body = fallback.body;
          view.tail = fallback.tail;
        },
      }),
    );
    weaselMounts.set(view, mount);
  }

  // Buildings & skyscraper.
  const skyscraperMount = track(
    createGlbMount({ root: targets.skyscraper.root }),
  );
  const siloMount = track(
    createGlbMount({
      root: targets.silo.root,
      hideMaterialNames: ['cornModel'],
    }),
  );
  const dairyMount = track(
    createGlbMount({
      root: targets.dairy.root,
      hideNodePrefixes: ['milkCan', 'cow'],
    }),
  );
  const bakeryMount = track(
    createGlbMount({
      root: targets.bakery.root,
      hideMaterialNames: ['kitchenFire'],
    }),
  );

  return {
    sync(state: GameState) {
      targets.coops.forEach((_coop, index) => {
        const data = state.coops[index];
        coopMounts[index]?.setModel(
          data
            ? modelName('coop', data.quotaLevel, COOP_UPGRADE_MAX_LEVEL)
            : null,
        );
      });
      kitchenMount.setModel(
        modelName('barn', state.upgrades.kitchen, KITCHEN_MAX_LEVEL),
      );
      standMount.setModel('stand.glb');
      trashMount.setModel('trash.glb');
      workerMount.setModel('worker.glb');

      for (const id of EMPLOYEE_MODEL_ORDER) {
        const view = targets.employees.views[id];
        const index = EMPLOYEE_MODEL_ORDER.indexOf(id) + 1;
        employeeMounts.get(view)?.setModel(`employee-l${index}.glb`);
      }

      targets.customers.views.forEach((view, index) => {
        const customer = state.market.customers[index];
        if (!customer) {
          return;
        }
        const variant =
          (Math.max(0, Math.floor(customer.colorIndex)) % CUSTOMER_VARIANTS) +
          1;
        customerMounts.get(view)?.setModel(`customer-l${variant}.glb`);
      });

      for (const view of targets.weasels.views) {
        weaselMounts.get(view)?.setModel('weasel.glb');
      }

      skyscraperMount.setModel(
        state.skyscraperLevel > 0
          ? modelName('tower', state.skyscraperLevel, SKYSCRAPER_MAX_LEVEL)
          : null,
      );
      siloMount.setModel(
        modelName('silo', state.buildings.silo.level, SILO_MAX_LEVEL),
      );
      dairyMount.setModel(
        modelName('dairy', state.buildings.dairy.level, DAIRY_MAX_LEVEL),
      );
      bakeryMount.setModel('bakery.glb');
    },
    dispose() {
      for (const mount of mounts) {
        mount.dispose();
      }
      mounts.length = 0;
    },
  };
}
