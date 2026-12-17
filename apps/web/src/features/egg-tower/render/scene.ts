import {
  Box,
  Camera,
  Color,
  Cylinder,
  Mesh,
  type OGLRenderingContext,
  Plane,
  Program,
  Raycast,
  Renderer,
  Sphere,
  Transform,
} from 'ogl';
import {
  FARM_LAYOUT,
  type GameInput,
  type GameState,
  MAX_STEP_SECONDS,
  stepSimulation,
  type Vec2,
} from '../game';

export interface SceneTick {
  state: GameState;
  input: GameInput;
  deltaSeconds: number;
  onPick: (point: Vec2) => void;
}

export interface SceneHandle {
  tick(params: SceneTick): GameState;
  resize(width: number, height: number): void;
  destroy(): void;
}

const VERTEX = `
  attribute vec3 position;
  attribute vec3 normal;
  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform mat3 normalMatrix;
  varying vec3 vNormal;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = `
  precision highp float;
  uniform vec3 uColor;
  uniform vec3 uLightDirection;
  varying vec3 vNormal;
  void main() {
    float diffuse = max(dot(normalize(vNormal), normalize(uLightDirection)), 0.0);
    float ambient = 0.55;
    float rim = smoothstep(0.0, 1.0, 1.0 - abs(vNormal.y)) * 0.12;
    vec3 color = uColor * (ambient + diffuse * 0.7) + vec3(rim);
    gl_FragColor = vec4(color, 1.0);
  }
`;

const SKY: [number, number, number, number] = [0.66, 0.82, 0.9, 1];

const COLORS = {
  grass: '#79a64b',
  grassDark: '#558236',
  path: '#d8b776',
  water: '#58a7c8',
  coopWall: '#e6bf83',
  coopRoof: '#b4543b',
  fence: '#efd09a',
  treeTrunk: '#7b5337',
  treeCrown: '#376d3b',
  treeCrownLight: '#4e8d43',
  chicken: '#f5efe2',
  chickenBeak: '#e9a13b',
  chickenComb: '#cf3f36',
  egg: '#f7e8cf',
  cookedEgg: '#d9873b',
  worker: '#3f74c7',
  workerHead: '#f0c9a0',
  basket: '#a46a35',
  kitchen: '#d8d4c8',
  kitchenRoof: '#475569',
  kitchenFire: '#f58b2f',
  marketCounter: '#8b5a3c',
  marketAwningA: '#d64b4b',
  marketAwningB: '#f3ead2',
  customerSkin: '#f0c9a0',
  customerHair: '#49362b',
  customerShirt0: '#5f7ecb',
  customerShirt1: '#c96d8d',
  customerShirt2: '#3f74c7',
  customerShirt3: '#cf3f36',
  rock: '#8b8f94',
} as const;

type ColorKey = keyof typeof COLORS;
type Geometry = Box | Sphere | Cylinder | Plane;

type Materials = Record<ColorKey, Program> & {
  customerShirts: Program[];
};

function makeProgram(gl: OGLRenderingContext, color: string): Program {
  return new Program(gl, {
    vertex: VERTEX,
    fragment: FRAGMENT,
    uniforms: {
      uColor: { value: new Color(color) },
      uLightDirection: { value: [0.45, 1, 0.55] },
    },
  });
}

function createMaterials(gl: OGLRenderingContext): Materials {
  const materials = {} as Record<ColorKey, Program>;
  for (const key of Object.keys(COLORS) as ColorKey[]) {
    materials[key] = makeProgram(gl, COLORS[key]);
  }
  return {
    ...materials,
    customerShirts: [
      materials.customerShirt0,
      materials.customerShirt1,
      materials.customerShirt2,
      materials.customerShirt3,
    ],
  };
}

interface MeshOptions {
  parent: Transform;
  geometry: Geometry;
  program: Program;
  position: [number, number, number];
  scale: [number, number, number];
  rotationY?: number;
}

function addMesh(
  gl: OGLRenderingContext,
  { parent, geometry, program, position, scale, rotationY = 0 }: MeshOptions,
): Mesh {
  const mesh = new Mesh(gl, { geometry, program });
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.rotation.y = rotationY;
  mesh.setParent(parent);
  return mesh;
}

interface EggStack {
  parent: Transform;
  items: Mesh[];
  rawProgram: Program;
  cookedProgram: Program;
}

interface EggStackOptions {
  parent: Transform;
  sphere: Sphere;
  rawProgram: Program;
  cookedProgram: Program;
  offset: [number, number, number];
  maxVisible: number;
}

function createEggStack(
  gl: OGLRenderingContext,
  {
    parent,
    sphere,
    rawProgram,
    cookedProgram,
    offset,
    maxVisible,
  }: EggStackOptions,
): EggStack {
  const container = new Transform();
  container.position.set(...offset);
  container.setParent(parent);
  const items: Mesh[] = [];
  for (let i = 0; i < maxVisible; i += 1) {
    const mesh = new Mesh(gl, { geometry: sphere, program: rawProgram });
    mesh.scale.set(0.3, 0.4, 0.3);
    mesh.visible = false;
    mesh.setParent(container);
    items.push(mesh);
  }
  return { parent: container, items, rawProgram, cookedProgram };
}

function updateEggStack(stack: EggStack, count: number, useCooked = false) {
  const visible = Math.min(Math.max(0, Math.floor(count)), stack.items.length);
  stack.items.forEach((mesh, index) => {
    mesh.visible = index < visible;
    if (index < visible) {
      mesh.program = useCooked ? stack.cookedProgram : stack.rawProgram;
      mesh.position.set(
        (index % 2 === 0 ? -1 : 1) * 0.13,
        0.18 + Math.floor(index / 2) * 0.32,
        (index % 3 === 0 ? 0.05 : 0) - 0.02,
      );
    }
  });
}

interface FarmWorld {
  gl: OGLRenderingContext;
  scene: Transform;
  geometries: {
    box: Box;
    sphere: Sphere;
    cylinder: Cylinder;
    ground: Plane;
  };
  materials: Materials;
}

function createStaticEnvironment(world: FarmWorld) {
  const { gl, scene, geometries, materials } = world;
  const { box, sphere, cylinder, ground } = geometries;

  const groundMesh = addMesh(gl, {
    parent: scene,
    geometry: ground,
    program: materials.grass,
    position: [0, -0.01, 0],
    scale: [1, 1, 1],
  });
  groundMesh.rotation.x = -Math.PI / 2;

  const pond = addMesh(gl, {
    parent: scene,
    geometry: sphere,
    program: materials.water,
    position: [-3.5, 0, 5],
    scale: [4.2, 0.12, 2.4],
    rotationY: 0.4,
  });
  pond.rotation.x = Math.PI / 2;

  const pathBands: Array<[number, number, number, number, number]> = [
    [0, 4.2, 24, 1.1, 0],
    [-3.4, 0, 10, 1, -0.09],
    [2.7, 0, 0.8, 11, 0],
  ];
  for (const [x, z, width, depth, rotation] of pathBands) {
    const pathMesh = addMesh(gl, {
      parent: scene,
      geometry: ground,
      program: materials.path,
      position: [x, 0.002, z],
      scale: [width / 24, depth / 17, 1],
      rotationY: rotation,
    });
    pathMesh.rotation.x = -Math.PI / 2;
  }

  const patches: Array<[number, number, number, number]> = [
    [-5.2, 2.8, 4.2, 2.2],
    [5.6, -2.2, 3.4, 2.6],
    [-1.4, -3.4, 3, 1.8],
  ];
  for (const [x, z, width, depth] of patches) {
    const patch = addMesh(gl, {
      parent: scene,
      geometry: ground,
      program: materials.grassDark,
      position: [x, 0.003, z],
      scale: [width / 24, depth / 17, 1],
    });
    patch.rotation.x = -Math.PI / 2;
  }

  const fencePosts: Array<[number, number]> = [
    [-10, -7.6],
    [-6.6, -7.6],
    [-3.2, -7.6],
    [0.2, -7.6],
    [3.6, -7.6],
    [7, -7.6],
    [10.2, -7.6],
    [-10, -4.2],
    [-10, -0.8],
    [-10, 2.6],
    [-10, 6],
    [10.2, -4.2],
    [10.2, -0.8],
    [10.2, 2.6],
    [10.2, 6],
  ];
  for (const [x, z] of fencePosts) {
    addMesh(gl, {
      parent: scene,
      geometry: box,
      program: materials.fence,
      position: [x, 0.35, z],
      scale: [0.18, 0.7, 0.18],
    });
  }

  const trees: Array<[number, number, number]> = [
    [-10.2, -6.4, 1.2],
    [-8.7, 7.7, 1.5],
    [8.7, 7.8, 1.3],
    [10.4, 0.5, 1.4],
    [9.4, -6.7, 1.6],
    [-5.4, -6.9, 1.1],
    [4.6, -7, 1.2],
    [-10.3, 2.4, 1.05],
  ];
  for (const [x, z, scale] of trees) {
    addMesh(gl, {
      parent: scene,
      geometry: cylinder,
      program: materials.treeTrunk,
      position: [x, 0.55 * scale, z],
      scale: [0.3 * scale, 1.1 * scale, 0.3 * scale],
    });
    addMesh(gl, {
      parent: scene,
      geometry: sphere,
      program: materials.treeCrown,
      position: [x, 1.55 * scale, z],
      scale: [1.5 * scale, 1.6 * scale, 1.5 * scale],
    });
    addMesh(gl, {
      parent: scene,
      geometry: sphere,
      program: materials.treeCrownLight,
      position: [x + 0.3 * scale, 1.95 * scale, z - 0.2 * scale],
      scale: [scale, 1.1 * scale, scale],
    });
  }

  const rocks: Array<[number, number, number]> = [
    [-6.4, 5.7, 0.8],
    [6.4, 2.2, 0.7],
    [1.4, -6.2, 0.9],
    [-1.4, 6.5, 0.65],
  ];
  for (const [x, z, scale] of rocks) {
    addMesh(gl, {
      parent: scene,
      geometry: sphere,
      program: materials.rock,
      position: [x, 0.22 * scale, z],
      scale: [1.2 * scale, 0.7 * scale, scale],
    });
  }
}

interface Coop {
  group: Transform;
  chickens: Transform[];
  eggStack: EggStack;
}

function createCoop(world: FarmWorld, coop: { x: number; z: number }): Coop {
  const { gl, scene, geometries, materials } = world;
  const { box, sphere } = geometries;
  const group = new Transform();
  group.position.set(coop.x, 0, coop.z);
  group.setParent(scene);

  addMesh(gl, {
    parent: group,
    geometry: box,
    program: materials.coopWall,
    position: [0, 0.55, 0],
    scale: [1.9, 1.1, 1.7],
  });
  addMesh(gl, {
    parent: group,
    geometry: box,
    program: materials.coopRoof,
    position: [0, 1.25, 0],
    scale: [2.2, 0.32, 2],
  });
  addMesh(gl, {
    parent: group,
    geometry: box,
    program: materials.path,
    position: [0, 0.35, 0.88],
    scale: [0.7, 0.7, 0.05],
  });
  addMesh(gl, {
    parent: group,
    geometry: box,
    program: materials.fence,
    position: [0, 0.02, 1.15],
    scale: [1.7, 0.08, 0.5],
  });

  const chickens: Transform[] = [];
  for (const offsetX of [-0.4, 0.4, 0]) {
    const bird = new Transform();
    bird.position.set(offsetX, 1.66, 0.05);
    bird.setParent(group);
    addMesh(gl, {
      parent: bird,
      geometry: sphere,
      program: materials.chicken,
      position: [0, 0.12, 0],
      scale: [0.45, 0.5, 0.4],
    });
    addMesh(gl, {
      parent: bird,
      geometry: sphere,
      program: materials.chicken,
      position: [0, 0.35, 0.16],
      scale: [0.28, 0.28, 0.28],
    });
    addMesh(gl, {
      parent: bird,
      geometry: box,
      program: materials.chickenBeak,
      position: [0, 0.32, 0.32],
      scale: [0.12, 0.1, 0.16],
    });
    addMesh(gl, {
      parent: bird,
      geometry: box,
      program: materials.chickenComb,
      position: [0, 0.52, 0.16],
      scale: [0.1, 0.12, 0.13],
    });
    chickens.push(bird);
  }

  const eggStack = createEggStack(gl, {
    parent: group,
    sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    offset: [0, 0.12, 1.25],
    maxVisible: 6,
  });
  return { group, chickens, eggStack };
}

interface Kitchen {
  group: Transform;
  fire: Mesh;
  rawStack: EggStack;
  cookedStack: EggStack;
}

function createKitchen(world: FarmWorld): Kitchen {
  const { gl, scene, geometries, materials } = world;
  const { box, sphere } = geometries;
  const group = new Transform();
  group.position.set(FARM_LAYOUT.kitchen.x, 0, FARM_LAYOUT.kitchen.z);
  group.setParent(scene);

  addMesh(gl, {
    parent: group,
    geometry: box,
    program: materials.kitchen,
    position: [0, 0.8, 0],
    scale: [2.6, 1.6, 2],
  });
  addMesh(gl, {
    parent: group,
    geometry: box,
    program: materials.kitchenRoof,
    position: [0, 1.75, -0.15],
    scale: [2.9, 0.3, 2.2],
  });
  addMesh(gl, {
    parent: group,
    geometry: box,
    program: materials.fence,
    position: [0, 1.6, 1],
    scale: [0.35, 1.3, 0.35],
  });
  const fire = addMesh(gl, {
    parent: group,
    geometry: box,
    program: materials.kitchenFire,
    position: [0, 1.95, 0.5],
    scale: [0.5, 0.4, 0.5],
  });
  const rawStack = createEggStack(gl, {
    parent: group,
    sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    offset: [-0.4, 0.2, 1.2],
    maxVisible: 6,
  });
  const cookedStack = createEggStack(gl, {
    parent: group,
    sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    offset: [0.5, 0.2, 1.2],
    maxVisible: 6,
  });
  return { group, fire, rawStack, cookedStack };
}

interface Market {
  group: Transform;
  eggStack: EggStack;
  customer: Transform;
  body: Mesh;
}

function createMarket(world: FarmWorld): Market {
  const { gl, scene, geometries, materials } = world;
  const { box, sphere, cylinder } = geometries;
  const group = new Transform();
  group.position.set(FARM_LAYOUT.market.x, 0, FARM_LAYOUT.market.z);
  group.setParent(scene);

  addMesh(gl, {
    parent: group,
    geometry: box,
    program: materials.marketCounter,
    position: [0, 0.55, 0],
    scale: [3.2, 1.1, 0.9],
  });
  addMesh(gl, {
    parent: group,
    geometry: box,
    program: materials.fence,
    position: [-1.55, 1.3, 0.3],
    scale: [0.16, 1.4, 0.16],
  });
  addMesh(gl, {
    parent: group,
    geometry: box,
    program: materials.fence,
    position: [1.55, 1.3, 0.3],
    scale: [0.16, 1.4, 0.16],
  });
  for (let i = 0; i < 6; i += 1) {
    addMesh(gl, {
      parent: group,
      geometry: box,
      program: i % 2 === 0 ? materials.marketAwningA : materials.marketAwningB,
      position: [-1.25 + i * 0.5, 2.05, 0.3],
      scale: [0.5, 0.08, 1.1],
    });
  }
  const eggStack = createEggStack(gl, {
    parent: group,
    sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    offset: [0, 1.12, 0],
    maxVisible: 8,
  });

  const customer = new Transform();
  customer.position.set(0, 0, 2);
  customer.setParent(group);
  const body = addMesh(gl, {
    parent: customer,
    geometry: cylinder,
    program: materials.customerShirt0,
    position: [0, 0.65, 0],
    scale: [0.55, 1, 0.55],
  });
  addMesh(gl, {
    parent: customer,
    geometry: sphere,
    program: materials.customerSkin,
    position: [0, 1.2, 0],
    scale: [0.42, 0.42, 0.42],
  });
  addMesh(gl, {
    parent: customer,
    geometry: sphere,
    program: materials.customerHair,
    position: [0, 1.35, -0.07],
    scale: [0.43, 0.25, 0.43],
  });

  return { group, eggStack, customer, body };
}

interface Worker {
  group: Transform;
  carried: EggStack;
}

function createWorker(world: FarmWorld): Worker {
  const { gl, scene, geometries, materials } = world;
  const { box, sphere, cylinder } = geometries;
  const group = new Transform();
  group.position.set(FARM_LAYOUT.workerStart.x, 0, FARM_LAYOUT.workerStart.z);
  group.setParent(scene);

  addMesh(gl, {
    parent: group,
    geometry: cylinder,
    program: materials.worker,
    position: [0, 0.55, 0],
    scale: [0.62, 1.1, 0.62],
  });
  addMesh(gl, {
    parent: group,
    geometry: sphere,
    program: materials.workerHead,
    position: [0, 1.3, 0],
    scale: [0.5, 0.5, 0.5],
  });
  addMesh(gl, {
    parent: group,
    geometry: box,
    program: materials.basket,
    position: [0, 0.78, 0.4],
    scale: [0.8, 0.4, 0.6],
  });
  const carried = createEggStack(gl, {
    parent: group,
    sphere,
    rawProgram: materials.egg,
    cookedProgram: materials.cookedEgg,
    offset: [0, 0.85, 0.4],
    maxVisible: 8,
  });
  return { group, carried };
}

export function createFarmScene(canvas: HTMLCanvasElement): SceneHandle {
  const renderer = new Renderer({
    canvas,
    alpha: false,
    antialias: true,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
  });
  const gl = renderer.gl as OGLRenderingContext | undefined;
  if (!gl) {
    throw new Error('WebGL is unavailable');
  }

  gl.clearColor(...SKY);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.depthFunc(gl.LEQUAL);

  const camera = new Camera(gl, { fov: 42, near: 0.1, far: 120 });
  const world: FarmWorld = {
    gl,
    scene: new Transform(),
    geometries: {
      box: new Box(gl),
      sphere: new Sphere(gl, {
        radius: 0.5,
        widthSegments: 10,
        heightSegments: 7,
      }),
      cylinder: new Cylinder(gl, {
        radiusTop: 0.5,
        radiusBottom: 0.5,
        height: 1,
        radialSegments: 10,
      }),
      ground: new Plane(gl, { width: 24, height: 17 }),
    },
    materials: createMaterials(gl),
  };
  const { scene, geometries, materials } = world;

  createStaticEnvironment(world);
  const coops = FARM_LAYOUT.coops.map((coop) => createCoop(world, coop));
  const kitchen = createKitchen(world);
  const market = createMarket(world);
  const worker = createWorker(world);
  const marker = addMesh(gl, {
    parent: scene,
    geometry: geometries.cylinder,
    program: materials.water,
    position: [0, 0.03, 0],
    scale: [0.55, 0.05, 0.55],
  });

  const raycast = new Raycast();
  let width = 1;
  let height = 1;
  let pickHandler: ((point: Vec2) => void) | null = null;

  function applyCamera() {
    const scale = Math.max(0.82, Math.min(1.32, 860 / Math.max(width, height)));
    camera.position.set(0, 13.5 * scale, 15 * scale);
    camera.lookAt([0, 0, 0.5]);
    camera.updateMatrixWorld();
  }

  function resize(nextWidth: number, nextHeight: number) {
    width = Math.max(1, Math.round(nextWidth));
    height = Math.max(1, Math.round(nextHeight));
    renderer.setSize(width, height);
    camera.perspective({ aspect: width / height });
    applyCamera();
  }

  function screenToGround(clientX: number, clientY: number): Vec2 | null {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
    camera.updateMatrixWorld();
    raycast.castMouse(camera, [nx, ny]);
    const { origin, direction } = raycast;
    if (Math.abs(direction.y) < 1e-5) {
      return null;
    }
    const distance = -origin.y / direction.y;
    if (distance <= 0) {
      return null;
    }
    return {
      x: origin.x + direction.x * distance,
      z: origin.z + direction.z * distance,
    };
  }

  const handlePointerUp = (event: PointerEvent) => {
    if (event.button !== 0) {
      return;
    }
    const point = screenToGround(event.clientX, event.clientY);
    if (point) {
      pickHandler?.(point);
    }
  };
  canvas.addEventListener('pointerup', handlePointerUp);

  function sync(state: GameState) {
    worker.group.position.set(state.worker.x, 0, state.worker.z);
    worker.group.rotation.y = state.worker.facing;

    coops.forEach((coop, index) => {
      const data = state.coops[index];
      if (!data) {
        coop.group.visible = false;
        return;
      }
      coop.group.visible = data.unlocked;
      const visibleChickens = Math.min(3, 1 + Math.floor(data.eggs / 2));
      coop.chickens.forEach((bird, birdIndex) => {
        bird.visible = birdIndex < visibleChickens;
        bird.position.y =
          1.66 + Math.sin(state.elapsed * 3 + index + birdIndex) * 0.03;
      });
      updateEggStack(coop.eggStack, data.eggs);
    });

    updateEggStack(kitchen.rawStack, state.kitchen.raw);
    updateEggStack(kitchen.cookedStack, state.kitchen.cooked, true);
    updateEggStack(
      market.eggStack,
      state.market.customer.waiting ? state.market.customer.remaining : 0,
    );
    updateEggStack(
      worker.carried,
      state.worker.carriedRaw + state.worker.carriedCooked,
    );

    const customer = state.market.customer;
    market.customer.visible = customer.waiting;
    market.eggStack.parent.visible = customer.waiting;
    market.customer.position.set(
      0,
      customer.waiting ? Math.sin(state.elapsed * 2) * 0.02 : 0,
      customer.waiting ? 2 : 3,
    );
    const shirtKey = `customerShirt${
      customer.colorIndex % materials.customerShirts.length
    }` as ColorKey;
    market.body.program = materials[shirtKey];

    kitchen.fire.visible = state.kitchen.raw > 0;
    kitchen.fire.scale.y = 0.4 + Math.abs(Math.sin(state.elapsed * 5)) * 0.25;

    if (state.worker.target) {
      marker.visible = true;
      marker.position.set(state.worker.target.x, 0.03, state.worker.target.z);
    } else {
      marker.visible = false;
    }
  }

  resize(width, height);

  return {
    tick({ state, input, deltaSeconds, onPick }) {
      pickHandler = onPick;
      let next = state;
      let remaining = deltaSeconds;
      while (remaining > 0) {
        const step = Math.min(remaining, MAX_STEP_SECONDS);
        remaining -= step;
        next = stepSimulation(next, input, step);
      }
      sync(next);
      renderer.render({ scene, camera, update: true });
      return next;
    },
    resize,
    destroy() {
      canvas.removeEventListener('pointerup', handlePointerUp);
    },
  };
}
