import * as THREE from 'three';
import { buildingsConfig, economyConfig } from '#/config';
import type { GameState } from '#/game';
import { COOP_HOUSE_MODEL_OFFSET } from '#/game/layout/positions';
import { type AutomationId, FULL_CREW_ORDER } from '#/game/progression';
import type { CustomerPool, CustomerView } from '#/render/actors/customers';
import type { EmployeeView, EmployeeViews } from '#/render/actors/employees';
import type {
  Coop,
  Kitchen,
  QueueStand,
  TrashBin,
  Worker,
} from '#/render/models/buildings';
import type {
  BakeryView,
  DairyView,
  SiloView,
} from '#/render/models/buildings-farm';
import type { DataCenterView } from '#/render/models/datacenter';
import type { FigureRig } from '#/render/models/figures';
import type { WeaselPool, WeaselView } from '#/render/models/weasels';
import type { GlbMount } from './glb-mount';
import { createGlbMount } from './glb-mount';

export interface RuntimeGlbTargets {
  coops: Coop[];
  kitchen: Kitchen;
  stand: QueueStand;
  trashBin: TrashBin;
  worker: Worker;
  customers: CustomerPool;
  employees: EmployeeViews;
  weasels: WeaselPool;
  silo: SiloView;
  dairy: DairyView;
  bakery: BakeryView;
  dataCenter: DataCenterView;
}

export interface RuntimeGlbBindings {
  /** Updates mounted model variants from the latest simulation snapshot. */
  sync(state: GameState): void;
  /** Releases every mounted GLB instance and restores runtime placeholders. */
  dispose(): void;
}

const CUSTOMER_VARIANTS = 4;

function clampLevel(level: number, max: number): number {
  return Math.max(1, Math.min(max, Math.floor(level || 1)));
}

function modelName(prefix: string, level: number, max: number): string {
  return `${prefix}-l${clampLevel(level, max)}.glb`;
}

function findNode(model: THREE.Object3D, name: string): THREE.Object3D | null {
  return model.getObjectByName(name) ?? null;
}

interface AnchorAttachment {
  target: THREE.Object3D;
  anchorName: string;
  fallbackParent: THREE.Object3D;
  fallbackPosition: THREE.Vector3;
}

/**
 * Runtime-only children (egg stacks, progress bars, signs, smoke, zzz) are
 * authored as named anchor nodes in the GLB. Re-parenting them onto the
 * mounted node keeps them aligned across variants whose recentered offsets
 * differ (for example a tiered barn or coop).
 */
function createAnchorAttachment(
  target: THREE.Object3D,
  anchorName: string,
): AnchorAttachment {
  const fallbackParent = target.parent ?? target;
  return {
    target,
    anchorName,
    fallbackParent,
    fallbackPosition: target.position.clone(),
  };
}

function attachAnchors(
  attachments: readonly AnchorAttachment[],
  model: THREE.Object3D,
): void {
  for (const attachment of attachments) {
    const anchor = model.getObjectByName(attachment.anchorName);
    if (!anchor) {
      continue;
    }
    attachment.target.removeFromParent();
    attachment.target.position.set(0, 0, 0);
    anchor.add(attachment.target);
  }
}

function restoreAnchors(attachments: readonly AnchorAttachment[]): void {
  for (const attachment of attachments) {
    attachment.target.removeFromParent();
    attachment.target.position.copy(attachment.fallbackPosition);
    attachment.fallbackParent.add(attachment.target);
  }
}

/**
 * Rebinds a GLB figure's cloned nodes into the shared figure rig so the
 * existing walk animations still swing the authored model's limbs. Keeps the
 * placeholder root so root-level sway (worker lean) still moves attached
 * runtime children such as the carried egg stack.
 */
export function bindFigureRig(
  model: THREE.Object3D,
  fallback: FigureRig,
): FigureRig {
  const figure = findNode(model, 'figure');
  const leftArm = findNode(model, 'leftArm');
  const rightArm = findNode(model, 'rightArm');
  const leftLeg = findNode(model, 'leftLeg');
  const rightLeg = findNode(model, 'rightLeg');
  const head = findNode(model, 'head');
  if (!figure || !leftArm || !rightArm || !leftLeg || !rightLeg || !head) {
    return fallback;
  }
  return {
    root: fallback.root,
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

  // Coops: tiered GLBs carry the authored house and its anchors; the runtime
  // builds the 8x6 yard procedurally. The house is authored around its own
  // origin, so shift the mounted model onto the 3x3 chickenCoop tile.
  const coopMounts = targets.coops.map((coop) => {
    const attachments = [
      createAnchorAttachment(coop.sign, 'coopSign'),
      createAnchorAttachment(coop.eggStack.parent, 'eggStack'),
      createAnchorAttachment(coop.progress.group, 'coopProgress'),
    ];
    return track(
      createGlbMount({
        root: coop.body,
        hideNodePrefixes: ['chicken'],
        onMount: (model) => {
          model.position.set(
            COOP_HOUSE_MODEL_OFFSET.x,
            0,
            COOP_HOUSE_MODEL_OFFSET.z,
          );
          attachAnchors(attachments, model);
        },
        onUnmount: () => restoreAnchors(attachments),
      }),
    );
  });

  // Barn: tiered GLBs; the fire mesh is authored in the GLB and driven by
  // sync, while smoke/egg stacks/progress/zzz ride the variant's anchors.
  const fallbackFire = targets.kitchen.fire;
  const kitchenAttachments = [
    createAnchorAttachment(targets.kitchen.smoke.anchor, 'chimneySmoke'),
    createAnchorAttachment(targets.kitchen.rawStack.parent, 'rawEggStack'),
    createAnchorAttachment(
      targets.kitchen.cookedStack.parent,
      'cookedEggStack',
    ),
    createAnchorAttachment(targets.kitchen.progress.group, 'kitchenProgress'),
    createAnchorAttachment(targets.kitchen.zzz.group, 'kitchenZzz'),
  ];
  const kitchenMount = track(
    createGlbMount({
      root: targets.kitchen.group,
      onMount: (model) => {
        attachAnchors(kitchenAttachments, model);
        const fire = model.getObjectByName('kitchenFire');
        if (fire) {
          fallbackFire.visible = false;
          targets.kitchen.fire = fire;
        }
      },
      onUnmount: () => {
        restoreAnchors(kitchenAttachments);
        targets.kitchen.fire = fallbackFire;
      },
    }),
  );

  const standAttachments = [
    createAnchorAttachment(targets.stand.rawStack.parent, 'rawEggStack'),
    createAnchorAttachment(targets.stand.cookedStack.parent, 'cookedEggStack'),
    createAnchorAttachment(targets.stand.progress.group, 'standProgress'),
  ];
  const standMount = track(
    createGlbMount({
      root: targets.stand.group,
      onMount: (model) => attachAnchors(standAttachments, model),
      onUnmount: () => restoreAnchors(standAttachments),
    }),
  );

  // Trash bin: the GLB carries the whole bin; drive its authored lid node.
  // Keeps the authored rest tilt so syncTrashBin() can jiggle around it.
  const fallbackLid = targets.trashBin.lid;
  const fallbackLidTilt = fallbackLid.rotation.z;
  const trashMount = track(
    createGlbMount({
      root: targets.trashBin.group,
      onMount: (model) => {
        const lid = model.getObjectByName('lid');
        if (lid) {
          fallbackLid.visible = false;
          lid.userData.eggTowerBaseTilt = lid.rotation.z;
          targets.trashBin.lid = lid;
        }
      },
      onUnmount: () => {
        targets.trashBin.lid = fallbackLid;
        fallbackLid.rotation.z = fallbackLidTilt;
        fallbackLid.visible = true;
      },
    }),
  );

  // Worker: GLB figure, procedural carried eggs / scythe / corn stay live.
  const fallbackWorkerRig = targets.worker.rig;
  const workerCarry = createAnchorAttachment(
    targets.worker.carried.parent,
    'carry',
  );
  const workerMount = track(
    createGlbMount({
      root: targets.worker.group,
      onMount: (model) => {
        attachAnchors([workerCarry], model);
        targets.worker.rig = bindFigureRig(model, fallbackWorkerRig);
      },
      onUnmount: () => {
        restoreAnchors([workerCarry]);
        targets.worker.rig = fallbackWorkerRig;
      },
    }),
  );

  // Employees: one authored variant per crew role (`employee-l1..l5` by
  // FULL_CREW_ORDER index). The assist hires (Milk Hand, Shopkeeper) reuse the
  // classic crew variants since they have no authored model yet. The cat is
  // procedural and never mounts a GLB, so it is skipped here.
  const glbEmployeeIds: readonly AutomationId[] = [
    ...FULL_CREW_ORDER,
    'milkHand',
    'shopkeeper',
  ];
  const employeeMounts = new Map<AutomationId, GlbMount>();
  for (const id of glbEmployeeIds) {
    const view: EmployeeView = targets.employees.views[id];
    const fallback = view.rig;
    const carried = createAnchorAttachment(view.carried.parent, 'carry');
    const mount = track(
      createGlbMount({
        root: view.group,
        onMount: (model) => {
          attachAnchors([carried], model);
          view.rig = bindFigureRig(model, fallback);
        },
        onUnmount: () => {
          restoreAnchors([carried]);
          view.rig = fallback;
        },
      }),
    );
    employeeMounts.set(id, mount);
  }

  // Harvester machine: a single authored GLB with its carry anchor.
  const harvesterView: EmployeeView = targets.employees.views.harvester;
  const harvesterCarried = createAnchorAttachment(
    harvesterView.carried.parent,
    'carry',
  );
  const harvesterMount = track(
    createGlbMount({
      root: harvesterView.group,
      onMount: (model) => attachAnchors([harvesterCarried], model),
      onUnmount: () => restoreAnchors([harvesterCarried]),
    }),
  );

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

  // Weasels: authored `weasel.glb` body and tail drive the burrow animation.
  const weaselMounts = new Map<WeaselView, GlbMount>();
  for (const view of targets.weasels.views) {
    const fallback = { body: view.body, tail: view.tail };
    const mount = track(
      createGlbMount({
        root: view.group,
        onMount: (model) => {
          const body = findNode(model, 'body');
          const tail = findNode(model, 'tail');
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

  // Silo: tiered GLBs; bind the authored wheat pile so `syncSilo` reveals
  // sheaves by stock level instead of hiding the baked material.
  const fallbackSiloSheaves = targets.silo.wheatStack;
  const siloMount = track(
    createGlbMount({
      root: targets.silo.root,
      onMount: (model) => {
        const sheaves: THREE.Object3D[] = [];
        for (let index = 0; index < fallbackSiloSheaves.length; index += 1) {
          const sheaf = model.getObjectByName(`wheatModel-${index}`);
          if (sheaf) {
            sheaves.push(sheaf);
          }
        }
        if (sheaves.length > 0) {
          targets.silo.wheatStack = sheaves;
        }
      },
      onUnmount: () => {
        targets.silo.wheatStack = fallbackSiloSheaves;
      },
    }),
  );

  // Dairy: tiered GLBs; bind the authored cow and milk-can nodes to the
  // runtime visibility/rotation slots.
  const fallbackDairyCows = targets.dairy.cows;
  const fallbackDairyCans = targets.dairy.milkCans;
  const dairyMount = track(
    createGlbMount({
      root: targets.dairy.root,
      onMount: (model) => {
        const cows: THREE.Object3D[] = [];
        const cans: THREE.Object3D[] = [];
        model.traverse((object) => {
          if (object.name.startsWith('cow')) {
            cows.push(object);
          } else if (object.name.startsWith('milkCan')) {
            cans.push(object);
          }
        });
        if (cows.length > 0) {
          targets.dairy.cows = cows;
        }
        if (cans.length > 0) {
          targets.dairy.milkCans = cans;
        }
      },
      onUnmount: () => {
        targets.dairy.cows = fallbackDairyCows;
        targets.dairy.milkCans = fallbackDairyCans;
      },
    }),
  );

  // Bakery: authored oven mesh drives the active glow; smoke puffs ride the
  // `chimneySmoke` anchor.
  const fallbackOven = targets.bakery.ovenGlow;
  const bakerySmoke = createAnchorAttachment(
    targets.bakery.smoke.anchor,
    'chimneySmoke',
  );
  const bakeryMount = track(
    createGlbMount({
      root: targets.bakery.root,
      onMount: (model) => {
        attachAnchors([bakerySmoke], model);
        const oven = model.getObjectByName('ovenGlow');
        if (oven) {
          fallbackOven.visible = false;
          targets.bakery.ovenGlow = oven;
        }
      },
      onUnmount: () => {
        restoreAnchors([bakerySmoke]);
        targets.bakery.ovenGlow = fallbackOven;
      },
    }),
  );

  // Data center: tiered GLBs; bind the authored lit windows and top beacon so
  // syncDataCenter() blinks them without a procedural model.
  const dataCenterMount = track(
    createGlbMount({
      root: targets.dataCenter.root,
      onMount: (model) => {
        const windows: THREE.Mesh[] = [];
        let beacon: THREE.Object3D | null = null;
        model.traverse((object) => {
          if (
            object instanceof THREE.Mesh &&
            object.material instanceof THREE.Material &&
            object.material.name === 'datacenterGlassLit'
          ) {
            windows.push(object);
          } else if (object.name === 'datacenterAntenna-1') {
            beacon = object;
          }
        });
        targets.dataCenter.windows = windows;
        targets.dataCenter.beacon = beacon;
      },
      onUnmount: () => {
        targets.dataCenter.windows = [];
        targets.dataCenter.beacon = null;
      },
    }),
  );

  return {
    sync(state: GameState) {
      targets.coops.forEach((_coop, index) => {
        const data = state.coops[index];
        coopMounts[index]?.setModel(
          data
            ? modelName(
                'coop',
                state.upgrades.coop,
                buildingsConfig.upgrades.coopUpgradeMaxLevel,
              )
            : null,
        );
      });
      kitchenMount.setModel(
        modelName(
          'barn',
          state.upgrades.kitchen,
          buildingsConfig.kitchen.maxLevel,
        ),
      );
      standMount.setModel('stand.glb');
      trashMount.setModel('trash.glb');
      workerMount.setModel('worker.glb');

      for (const [index, id] of glbEmployeeIds.entries()) {
        // Assist hires have no authored variant: they reuse the crew GLBs.
        const variant =
          index < FULL_CREW_ORDER.length
            ? index + 1
            : index - FULL_CREW_ORDER.length + 1;
        employeeMounts.get(id)?.setModel(`employee-l${variant}.glb`);
      }
      harvesterMount.setModel('harvester.glb');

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

      siloMount.setModel(
        modelName(
          'silo',
          state.buildings.silo.level,
          buildingsConfig.silo.maxLevel,
        ),
      );
      dairyMount.setModel(
        modelName(
          'dairy',
          state.buildings.dairy.level,
          buildingsConfig.dairy.maxLevel,
        ),
      );
      bakeryMount.setModel('bakery.glb');
      dataCenterMount.setModel(
        state.dataCenterLevel > 0
          ? modelName(
              'datacenter',
              state.dataCenterLevel,
              economyConfig.dataCenter.maxLevel,
            )
          : null,
      );
    },
    dispose() {
      for (const mount of mounts) {
        mount.dispose();
      }
      mounts.length = 0;
    },
  };
}
