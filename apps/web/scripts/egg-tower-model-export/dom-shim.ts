import * as THREE from 'three';

/**
 * Tiny DOM shim for exporting the Egg Tower procedural models from Node.
 *
 * The render builders create canvas-backed label sprites (`coop sign`) using
 * `document.createElement('canvas')`. We only want the 3D meshes in the GLBs,
 * so the shim hands back a stub canvas with a no-op 2D context and the export
 * pass strips every sprite/progress-bar mesh afterwards. It is installed
 * before the render modules are imported.
 */
export function installDomShim(): void {
  const globalScope = globalThis as unknown as {
    document?: unknown;
    HTMLCanvasElement?: unknown;
  };
  if (globalScope.document) {
    return;
  }
  class StubCanvas {
    public width = 1;
    public height = 1;
    private context: unknown;
    public getContext(): unknown {
      if (!this.context) {
        this.context = new Proxy(
          {},
          {
            get: (_target, property) => {
              if (property === 'canvas') {
                return this;
              }
              if (property === 'measureText') {
                return () => ({ width: 1 });
              }
              return () => undefined;
            },
            set: () => true,
          },
        );
      }
      return this.context;
    }
    public toDataURL(): string {
      return 'data:,';
    }
  }
  const document = {
    createElement(tag: string) {
      if (tag === 'canvas') {
        return new StubCanvas();
      }
      return {};
    },
  };
  globalScope.document = document;
  globalScope.HTMLCanvasElement = StubCanvas;
}

/**
 * Converts every `MeshToonMaterial` in a subtree into an equivalent
 * `MeshStandardMaterial` so glTF's PBR materials preserve the palette color.
 * Toon materials are not understood by GLTFExporter (it warns and exports
 * white). The vertex-colored materials keep their colors via the `COLOR_0`
 * attribute; the exporter always writes vertex colors.
 */
export function convertToStandardMaterials(root: THREE.Object3D): void {
  const cache = new Map<THREE.Material, THREE.Material>();
  const convert = (material: THREE.Material): THREE.Material => {
    const existing = cache.get(material);
    if (existing) {
      return existing;
    }
    if (material instanceof THREE.MeshToonMaterial) {
      const standard = new THREE.MeshStandardMaterial({
        name: material.name,
        color: material.color.clone(),
        roughness: 0.85,
        metalness: 0,
        flatShading: true,
        vertexColors: material.vertexColors,
        transparent: material.transparent,
        opacity: material.opacity,
        side: material.side,
        depthWrite: material.depthWrite,
        depthTest: material.depthTest,
      });
      if (material.map) {
        standard.map = material.map;
      }
      cache.set(material, standard);
      return standard;
    }
    cache.set(material, material);
    return material;
  };
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) {
      return;
    }
    if (Array.isArray(object.material)) {
      object.material = object.material.map(convert);
    } else if (object.material) {
      object.material = convert(object.material);
    }
  });
}

/**
 * Removes helper meshes that are DOM/UI-only in the live scene and don't
 * belong in an editable model: canvas label sprites, progress bars, zzz
 * indicators, explosion/smoke puffs and chicken-egg grids.
 */
export function stripHelperObjects(root: THREE.Object3D): void {
  const remove: THREE.Object3D[] = [];
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) {
      return;
    }
    const material = object.material;
    const isSprite =
      object.userData.eggTowerHelper === true ||
      (material instanceof THREE.MeshBasicMaterial &&
        (material.map !== null || material.transparent));
    if (isSprite) {
      remove.push(object);
      return;
    }
    // Strip UI-only helper meshes: progress bars (barBack/barFull), floating
    // zzz indicators and chimney smoke puffs. `kitchenFire` and the bakery
    // oven glow stay because they are part of the model silhouette.
    if (
      material instanceof THREE.MeshToonMaterial &&
      (material.name === 'barBack' ||
        material.name === 'barFull' ||
        material.name === 'zzz' ||
        material.name === 'smoke')
    ) {
      remove.push(object);
    }
  });
  for (const object of remove) {
    object.removeFromParent();
  }
}

/**
 * Names every mesh after its material so an artist editing the GLB sees
 * meaningful layer names instead of the default `Mesh`.
 */
export function nameMeshesByMaterial(root: THREE.Object3D): void {
  const counters = new Map<string, number>();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) {
      return;
    }
    const material = Array.isArray(object.material)
      ? object.material[0]
      : object.material;
    const base = material?.name?.trim() || 'mesh';
    const count = counters.get(base) ?? 0;
    counters.set(base, count + 1);
    object.name = `${base}-${count}`;
  });
}
