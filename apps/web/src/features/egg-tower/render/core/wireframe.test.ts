import * as THREE from 'three';
import { WireframeToggler } from './wireframe';

function createSceneWith(...objects: THREE.Object3D[]): THREE.Scene {
  const scene = new THREE.Scene();
  for (const object of objects) {
    scene.add(object);
  }
  return scene;
}

describe('WireframeToggler', () => {
  it('toggles wireframe on every mesh material in the scene', () => {
    const material = new THREE.MeshStandardMaterial();
    const scene = createSceneWith(
      new THREE.Mesh(new THREE.BoxGeometry(), material),
    );
    const toggler = new WireframeToggler(scene);

    toggler.sync(true);
    expect(material.wireframe).toBe(true);

    toggler.sync(false);
    expect(material.wireframe).toBe(false);
  });

  it('restores a by-design wire material instead of forcing it off', () => {
    const fenceWire = new THREE.MeshBasicMaterial({ wireframe: true });
    const solid = new THREE.MeshBasicMaterial();
    const scene = createSceneWith(
      new THREE.Mesh(new THREE.BoxGeometry(), fenceWire),
      new THREE.Mesh(new THREE.BoxGeometry(), solid),
    );
    const toggler = new WireframeToggler(scene);

    toggler.sync(true);
    toggler.sync(false);
    expect(fenceWire.wireframe).toBe(true);
    expect(solid.wireframe).toBe(false);
  });
});
