import * as THREE from 'three';
import { createInitialState, type GameState } from '#/game';
import { COOP_HOUSE_MODEL_OFFSET } from '#/game/layout/positions';
import { FULL_CREW_ORDER } from '#/game/progression';
import type {
  Coop,
  Kitchen,
  QueueStand,
  TrashBin,
  Worker,
} from '#/render/models/buildings';
import type { FigureRig } from '#/render/models/figures';
import {
  createRuntimeGlbBindings,
  type RuntimeGlbTargets,
} from './glb-bindings';

const acquireGltfModel = jest.fn();

jest.mock('./gltf', () => ({
  acquireGltfModel: (...args: unknown[]) => acquireGltfModel(...args),
}));

function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function fakeRig(root: THREE.Group): FigureRig {
  return {
    root,
    leftArm: new THREE.Group(),
    rightArm: new THREE.Group(),
    leftLeg: new THREE.Group(),
    rightLeg: new THREE.Group(),
    head: new THREE.Group(),
  };
}

function makeStack(offset: [number, number, number]) {
  const parent = new THREE.Group();
  parent.position.set(...offset);
  return { parent } as unknown as Coop['eggStack'];
}

function makeProgress(offset: [number, number, number]) {
  const group = new THREE.Group();
  group.position.set(...offset);
  return { group } as unknown as Coop['progress'];
}

function makeTargets() {
  const coopGroup = new THREE.Group();
  const coopBody = new THREE.Group();
  coopGroup.add(coopBody);
  const coopSign = new THREE.Mesh();
  coopSign.position.set(-1.12, 0.817, 2.005);
  coopBody.add(coopSign);
  const coopStack = makeStack([0.98, 0.077, 1.425]);
  coopBody.add(coopStack.parent);
  const coopProgress = makeProgress([0, 2.287, -0.035]);
  coopBody.add(coopProgress.group);
  const coop = {
    group: coopGroup,
    body: coopBody,
    chickens: [],
    eggStack: coopStack,
    progress: coopProgress,
    sign: coopSign,
  } as unknown as Coop;

  const kitchenGroup = new THREE.Group();
  const fire = new THREE.Group();
  fire.scale.set(0.18, 0.26, 0.24);
  kitchenGroup.add(fire);
  const smokeAnchor = new THREE.Group();
  smokeAnchor.position.set(0.92, 3.45, -0.95);
  kitchenGroup.add(smokeAnchor);
  const rawStack = makeStack([1.515, 1.04, 0.201]);
  kitchenGroup.add(rawStack.parent);
  const cookedStack = makeStack([1.515, 1.04, -0.679]);
  kitchenGroup.add(cookedStack.parent);
  const kitchenProgress = makeProgress([1.355, 3.76, -0.139]);
  kitchenGroup.add(kitchenProgress.group);
  const zzzGroup = new THREE.Group();
  zzzGroup.position.set(1.605, 2.61, 0.511);
  kitchenGroup.add(zzzGroup);
  const kitchen = {
    group: kitchenGroup,
    fire,
    smoke: { anchor: smokeAnchor, puffs: [] },
    rawStack,
    cookedStack,
    progress: kitchenProgress,
    zzz: { group: zzzGroup, zees: [] },
  } as unknown as Kitchen;

  const standGroup = new THREE.Group();
  const standRaw = makeStack([-0.363, 0.789, -0.31]);
  const standCooked = makeStack([0.177, 0.789, 0.25]);
  const standProgress = makeProgress([0.057, 2.259, -0.03]);
  standGroup.add(standRaw.parent, standCooked.parent, standProgress.group);
  const stand = {
    group: standGroup,
    rawStack: standRaw,
    cookedStack: standCooked,
    progress: standProgress,
  } as unknown as QueueStand;

  const trashGroup = new THREE.Group();
  const lid = new THREE.Group();
  lid.position.set(0.18, 1.08, 0);
  trashGroup.add(lid);
  const trashBin = { group: trashGroup, lid } as unknown as TrashBin;

  const workerGroup = new THREE.Group();
  const workerCarried = makeStack([0, 1.96, 0]);
  workerGroup.add(workerCarried.parent);
  const worker = {
    group: workerGroup,
    rig: fakeRig(workerGroup),
    carried: workerCarried,
  } as unknown as Worker;

  const employeeViews = Object.fromEntries(
    [...FULL_CREW_ORDER, 'cat', 'milkHand', 'shopkeeper', 'harvester'].map(
      (id) => {
        const group = new THREE.Group();
        const carried = makeStack([0, 1.96, 0]);
        group.add(carried.parent);
        return [id, { id, group, rig: fakeRig(group), carried }];
      },
    ),
  );
  const weaselGroup = new THREE.Group();
  const weaselBody = new THREE.Group();
  weaselBody.name = 'body';
  weaselBody.position.y = 0;
  weaselGroup.add(weaselBody);
  const weaselTail = new THREE.Group();
  weaselTail.name = 'tail';
  weaselBody.add(weaselTail);
  const weasel = {
    group: weaselGroup,
    body: weaselBody,
    burrow: new THREE.Group(),
    tail: weaselTail,
  };

  const customerGroup = new THREE.Group();
  const customer = {
    group: customerGroup,
    rig: fakeRig(customerGroup),
    star: new THREE.Group(),
    servedMark: new THREE.Group(),
    angryMark: new THREE.Group(),
    orderBubble: new THREE.Mesh(),
    orderSprite: {},
    orderLabel: {},
  };

  const targets: RuntimeGlbTargets = {
    coops: [coop],
    kitchen,
    stand,
    trashBin,
    worker,
    customers: {
      views: [customer] as unknown as RuntimeGlbTargets['customers']['views'],
    },
    employees: {
      views: employeeViews as RuntimeGlbTargets['employees']['views'],
      dog: {} as RuntimeGlbTargets['employees']['dog'],
    },
    weasels: { views: [weasel] },
    silo: {
      root: new THREE.Group(),
      wheatStack: Array.from({ length: 10 }, (_, index) => {
        const sheaf = new THREE.Object3D();
        sheaf.name = `wheatModel-${index}`;
        return sheaf;
      }),
    } as RuntimeGlbTargets['silo'],
    dairy: {
      root: new THREE.Group(),
      cows: [new THREE.Object3D(), new THREE.Object3D()],
      milkCans: [
        new THREE.Object3D(),
        new THREE.Object3D(),
        new THREE.Object3D(),
      ],
      milkProgress: makeProgress([0, 2.5, 0]),
    } as RuntimeGlbTargets['dairy'],
    bakery: {
      root: new THREE.Group(),
      ovenGlow: new THREE.Group(),
      smoke: { anchor: new THREE.Group(), puffs: [] },
      millProgress: makeProgress([0, 2.36, 0]),
      bakeProgress: makeProgress([0, 2.6, 0]),
    } as RuntimeGlbTargets['bakery'],
    dataCenter: {
      root: new THREE.Group(),
      windows: [],
      beacon: null,
    } as RuntimeGlbTargets['dataCenter'],
  };
  return { targets, coop, kitchen, stand, trashBin, worker, weasel, customer };
}

type AddNode = (
  name: string,
  offset?: [number, number, number],
  parent?: THREE.Object3D,
) => THREE.Group;

interface SceneSpec {
  match: (modelName: string) => boolean;
  build: (root: THREE.Group, addNode: AddNode, modelName: string) => void;
}

const FIGURE_SCENE: SceneSpec = {
  match: (name) =>
    name === 'worker.glb' ||
    name.startsWith('employee-l') ||
    name.startsWith('customer-l'),
  build: (_root, addNode) => {
    const figure = addNode('figure', [0, -0.06, 0]);
    addNode('carry', [0, 1.96, 0], figure);
    addNode('leftArm', [-0.28, 1.14, 0], figure);
    addNode('rightArm', [0.28, 1.14, 0], figure);
    addNode('leftLeg', [-0.13, 0.62, 0], figure);
    addNode('rightLeg', [0.13, 0.62, 0], figure);
    addNode('head', [0, 1.52, 0], figure);
  },
};

const SCENE_SPECS: readonly SceneSpec[] = [
  {
    match: (name) => name.startsWith('coop-l'),
    build: (root, addNode) => {
      const chicken = new THREE.Group();
      chicken.name = 'chicken';
      root.add(chicken);
      addNode('coopSign', [-1.12, 0.817, 2.005]);
      addNode('eggStack', [0.98, 0.077, 1.425]);
      addNode('coopProgress', [0, 2.287, -0.035]);
    },
  },
  {
    match: (name) => name.startsWith('barn-l'),
    build: (_root, addNode) => {
      addNode('kitchenFire', [1.335, 1.31, 0.211]);
      addNode('chimneySmoke', [0.675, 3.53, -1.189]);
      addNode('rawEggStack', [1.515, 1.04, 0.201]);
      addNode('cookedEggStack', [1.515, 1.04, -0.679]);
      addNode('kitchenProgress', [1.355, 3.76, -0.139]);
      addNode('kitchenZzz', [1.605, 2.61, 0.511]);
    },
  },
  {
    match: (name) => name === 'stand.glb',
    build: (_root, addNode) => {
      addNode('rawEggStack', [-0.363, 0.789, -0.31]);
      addNode('cookedEggStack', [0.177, 0.789, 0.25]);
      addNode('standProgress', [0.057, 2.259, -0.03]);
    },
  },
  {
    match: (name) => name === 'trash.glb',
    build: (_root, addNode) => {
      addNode('lid', [0.18, 1.08, 0]);
    },
  },
  {
    match: (name) => name === 'weasel.glb',
    build: (_root, addNode) => {
      const offset = addNode('Node_1');
      const body = addNode('body', [0, 0, 0], offset);
      addNode('tail', [0, 0.17, -0.2], body);
    },
  },
  FIGURE_SCENE,
  {
    match: (name) => name === 'harvester.glb',
    build: (_root, addNode) => {
      addNode('carry', [0, 1.16, 0]);
    },
  },
  {
    match: (name) => name.startsWith('silo-l'),
    build: (_root, addNode, modelName) => {
      const tiers = ['siloTierBase'];
      if (!modelName.includes('silo-l1')) tiers.push('siloTierMid');
      if (modelName.includes('silo-l3')) tiers.push('siloTierTop');
      for (const tier of tiers) addNode(tier);
      for (let index = 0; index < 10; index += 1) {
        addNode(`wheatModel-${index}`);
      }
    },
  },
  {
    match: (name) => name.startsWith('dairy-l'),
    build: (_root, addNode) => {
      for (const name of [
        'cow',
        'cow.001',
        'milkCan',
        'milkCan.001',
        'milkCan.002',
      ]) {
        addNode(name);
      }
    },
  },
  {
    match: (name) => name === 'bakery.glb',
    build: (_root, addNode) => {
      addNode('ovenGlow');
      addNode('chimneySmoke');
    },
  },
  {
    match: (name) => name.startsWith('datacenter-l'),
    build: (_root, addNode, modelName) => {
      const windows = addNode('datacenterGlassLit-0');
      const windowMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.1, 0.1),
        new THREE.MeshToonMaterial({ name: 'datacenterGlassLit' }),
      );
      windows.add(windowMesh);
      if (modelName === 'datacenter-l5.glb') {
        addNode('datacenterAntenna-1');
      }
    },
  },
];

function makeScene(modelName: string): THREE.Group {
  const scene = new THREE.Group();
  const root = new THREE.Group();
  root.name = modelName.split('-')[0]?.replace('.glb', '') ?? modelName;
  scene.add(root);
  const addNode: AddNode = (name, offset = [0, 0, 0], parent = root) => {
    const node = new THREE.Group();
    node.name = name;
    node.position.set(...offset);
    parent.add(node);
    return node;
  };
  const spec = SCENE_SPECS.find((entry) => entry.match(modelName));
  spec?.build(root, addNode, modelName);
  return scene;
}

const state = {
  coops: [{ unlocked: true, hens: 2 }],
  purchases: {
    ...createInitialState().purchases,
    kitchen: 3,
    'chicken-area': 2,
    silo: 1,
    'cattle-area': 1,
    'data-center': 3,
  },
  market: { customers: [{ colorIndex: 1 }] },
  automation: Object.fromEntries(
    [...FULL_CREW_ORDER, 'cat', 'harvester'].map((id) => [id, true]),
  ),
  buildings: { ...createInitialState().buildings, silo: { wheat: 0 } },
} as unknown as GameState;

function rootName(scene: THREE.Object3D): string {
  return scene.children[0]?.name ?? '';
}

describe('runtime GLB bindings', () => {
  beforeEach(() => {
    acquireGltfModel.mockReset();
    acquireGltfModel.mockImplementation(async (name: string) => ({
      scene: makeScene(name),
      release: jest.fn(),
    }));
  });

  it('mounts authored buildings and attaches runtime anchors to them', async () => {
    const { targets, coop, kitchen, stand, trashBin } = makeTargets();
    const bindings = createRuntimeGlbBindings(targets);

    bindings.sync(state);
    await flush();

    const coopScene = coop.body.children.find(
      (child) => rootName(child) === 'coop',
    );
    expect(coopScene).toBeDefined();
    expect(acquireGltfModel).toHaveBeenCalledWith('coop-l2.glb');
    expect(coopScene?.getObjectByName('chicken')?.visible).toBe(false);
    expect(coop.sign.parent?.name).toBe('coopSign');
    expect(coop.eggStack.parent?.parent?.name).toBe('eggStack');
    expect(coop.progress.group.parent?.name).toBe('coopProgress');
    expect(coop.progress.group.position.toArray()).toEqual([0, 0, 0]);
    expect(coopScene?.position.x).toBeCloseTo(COOP_HOUSE_MODEL_OFFSET.x, 5);
    expect(coopScene?.position.z).toBeCloseTo(COOP_HOUSE_MODEL_OFFSET.z, 5);

    expect(kitchen.fire.name).toBe('kitchenFire');
    expect(kitchen.fire.parent?.name).toBe('barn');
    expect(kitchen.smoke.anchor.parent?.name).toBe('chimneySmoke');
    expect(kitchen.rawStack.parent?.parent?.name).toBe('rawEggStack');
    expect(kitchen.cookedStack.parent?.parent?.name).toBe('cookedEggStack');
    expect(kitchen.progress.group.parent?.name).toBe('kitchenProgress');
    expect(kitchen.zzz.group.parent?.name).toBe('kitchenZzz');

    expect(stand.rawStack.parent?.parent?.name).toBe('rawEggStack');
    expect(stand.cookedStack.parent?.parent?.name).toBe('cookedEggStack');
    expect(stand.progress.group.parent?.name).toBe('standProgress');

    expect(trashBin.lid.name).toBe('lid');
    expect(trashBin.lid.parent?.name).toBe('trash');
    bindings.dispose();

    expect(coop.sign.parent).toBe(coop.body);
    expect(coop.progress.group.position.toArray()).toEqual([0, 2.287, -0.035]);
    expect(kitchen.fire.parent).toBe(kitchen.group);
    expect(trashBin.lid.parent).toBe(trashBin.group);
  });

  it('reseats anchors when a building switches variant', async () => {
    const { targets, coop } = makeTargets();
    const bindings = createRuntimeGlbBindings(targets);

    bindings.sync(state);
    await flush();
    expect(acquireGltfModel).toHaveBeenCalledWith('coop-l2.glb');

    bindings.sync({
      ...state,
      purchases: { ...state.purchases, 'chicken-area': 1 },
    } as GameState);
    await flush();

    expect(acquireGltfModel).toHaveBeenCalledWith('coop-l1.glb');
    expect(coop.sign.parent?.name).toBe('coopSign');
    expect(coop.sign.parent?.parent?.name).toBe('coop');
    expect(coop.sign.parent?.parent?.getObjectByName('coopSign')).toBe(
      coop.sign.parent,
    );
    bindings.dispose();
  });

  it('binds figure rigs and carry anchors for worker, employees and customers', async () => {
    const { targets, worker } = makeTargets();
    const bindings = createRuntimeGlbBindings(targets);

    bindings.sync(state as GameState);
    await flush();

    expect(acquireGltfModel).toHaveBeenCalledWith('worker.glb');
    expect(worker.rig.leftArm.name).toBe('leftArm');
    expect(worker.rig.head.name).toBe('head');
    expect(worker.rig.root).toBe(worker.group);
    expect(worker.carried.parent.parent?.name).toBe('carry');
    expect(worker.carried.parent.parent?.parent?.name).toBe('figure');

    const collector = targets.employees.views.autoCollector;
    expect(collector.rig.leftArm.name).toBe('leftArm');
    expect(collector.carried.parent.parent?.name).toBe('carry');
    // The caretaker rides the 5th crew variant; the procedural cat mounts no GLB.
    const feeder = targets.employees.views.feeder;
    expect(feeder.rig.leftArm.name).toBe('leftArm');
    expect(acquireGltfModel).toHaveBeenCalledWith('employee-l5.glb');
    expect(
      targets.employees.views.cat.group.children.some(
        (child) => child.name === 'employee',
      ),
    ).toBe(false);
    const harvester = targets.employees.views.harvester;
    expect(harvester.carried.parent.parent?.name).toBe('carry');

    expect(acquireGltfModel).toHaveBeenCalledWith('customer-l2.glb');
    const customer = targets.customers.views[0];
    expect(customer?.rig.leftArm.name).toBe('leftArm');

    bindings.dispose();
    expect(worker.rig.root).toBe(worker.group);
    expect(worker.carried.parent.parent).toBe(worker.group);
  });

  it('binds the authored weasel body and tail', async () => {
    const { targets, weasel } = makeTargets();
    const bindings = createRuntimeGlbBindings(targets);

    bindings.sync(state as GameState);
    await flush();

    expect(acquireGltfModel).toHaveBeenCalledWith('weasel.glb');
    expect(weasel.body.name).toBe('body');
    expect(weasel.tail.name).toBe('tail');
    expect(weasel.tail.parent).toBe(weasel.body);

    bindings.dispose();
    expect(weasel.body.parent).toBe(weasel.group);
  });

  it('binds the data-center tower windows and beacon from the mounted tower GLB', async () => {
    const { targets } = makeTargets();
    const bindings = createRuntimeGlbBindings(targets);

    bindings.sync(state as GameState);
    await flush();

    expect(acquireGltfModel).toHaveBeenCalledWith('datacenter-l3.glb');
    expect(targets.dataCenter.windows).toHaveLength(1);
    const window = targets.dataCenter.windows[0];
    if (!window) {
      throw new Error('expected a bound lit window');
    }
    expect(window.material).toBeInstanceOf(THREE.Material);
    expect((window.material as THREE.Material).name).toBe('datacenterGlassLit');
    expect(targets.dataCenter.beacon).toBeNull();
    expect(targets.dataCenter.root.children).toHaveLength(1);

    bindings.sync({
      ...state,
      purchases: { ...state.purchases, 'data-center': 5 },
    } as GameState);
    await flush();
    expect(acquireGltfModel).toHaveBeenCalledWith('datacenter-l5.glb');
    expect(targets.dataCenter.beacon?.name).toBe('datacenterAntenna-1');

    bindings.sync({
      ...state,
      purchases: { ...state.purchases, 'data-center': 0 },
    } as GameState);
    expect(targets.dataCenter.root.children).toHaveLength(0);

    bindings.dispose();
    expect(targets.dataCenter.windows).toEqual([]);
    expect(targets.dataCenter.beacon).toBeNull();
    expect(targets.dataCenter.root.children).toHaveLength(0);
  });

  it('binds silo sheaves, dairy cows/cans and bakery oven/smoke to authored nodes', async () => {
    const { targets } = makeTargets();
    const bindings = createRuntimeGlbBindings(targets);
    const fallbackSheaves = targets.silo.wheatStack;
    const fallbackCans = targets.dairy.milkCans;
    const fallbackOven = targets.bakery.ovenGlow;

    bindings.sync(state as GameState);
    await flush();

    expect(acquireGltfModel).toHaveBeenCalledWith('silo-l1.glb');
    expect(targets.silo.wheatStack).not.toBe(fallbackSheaves);
    expect(targets.silo.wheatStack).toHaveLength(10);
    expect(targets.silo.wheatStack[0]?.name).toBe('wheatModel-0');
    expect(targets.silo.wheatStack[0]?.parent?.name).toBe('silo');

    expect(acquireGltfModel).toHaveBeenCalledWith('dairy-l1.glb');
    expect(targets.dairy.cows).toHaveLength(2);
    expect(targets.dairy.milkCans).toHaveLength(3);
    expect(targets.dairy.milkCans).not.toBe(fallbackCans);

    expect(acquireGltfModel).toHaveBeenCalledWith('bakery.glb');
    expect(targets.bakery.ovenGlow).not.toBe(fallbackOven);
    expect(targets.bakery.smoke.anchor.parent?.name).toBe('chimneySmoke');

    bindings.dispose();
    expect(targets.silo.wheatStack).toBe(fallbackSheaves);
    expect(targets.dairy.milkCans).toBe(fallbackCans);
    expect(targets.bakery.ovenGlow).toBe(fallbackOven);
  });
});
