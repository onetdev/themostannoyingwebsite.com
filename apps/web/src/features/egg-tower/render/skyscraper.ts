import { Transform } from 'ogl';
import { FARM_LAYOUT, SKYSCRAPER_MAX_LEVEL } from '../game';
import { addMesh } from './mesh';
import { createProgressBar, type ProgressBar } from './progress';
import type { FarmWorld } from './world';

export interface SkyscraperView {
  root: Transform;
  stories: Transform[];
  roof: Transform;
  progress: ProgressBar;
}

const FLOOR_HEIGHT = 2;
const STORY_WIDTH = 5.4;
const STORY_DEPTH = 5.4;
const PANE_COUNT = 7;
const PANE_SPACING = 0.72;
const PANE_WIDTH = 0.48;
const PANE_HEIGHT = 0.85;

export function createSkyscraper(world: FarmWorld): SkyscraperView {
  const { gl, geometries, materials } = world;
  const root = new Transform();
  root.position.set(FARM_LAYOUT.skyscraper.x, 0, FARM_LAYOUT.skyscraper.z);
  root.setParent(world.scene);

  for (const side of [-1, 1]) {
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.fenceDark,
      position: [0, 0.03, side * 2.85],
      scale: [5.88, 0.06, 0.08],
    });
    addMesh(gl, {
      parent: root,
      geometry: geometries.box,
      program: materials.fenceDark,
      position: [side * 2.85, 0.03, 0],
      scale: [0.08, 0.06, 5.74],
    });
  }

  const stories: Transform[] = [];
  for (let level = 0; level < SKYSCRAPER_MAX_LEVEL; level += 1) {
    const story = new Transform();
    story.position.set(0, level * FLOOR_HEIGHT, 0);
    story.setParent(root);
    story.visible = false;
    addMesh(gl, {
      parent: story,
      geometry: geometries.box,
      program: materials.skyscraperConcrete,
      position: [0, FLOOR_HEIGHT / 2, 0],
      scale: [STORY_WIDTH, FLOOR_HEIGHT - 0.04, STORY_DEPTH],
    });
    const windowY = FLOOR_HEIGHT * 0.55;
    for (let pane = 0; pane < PANE_COUNT; pane += 1) {
      const offset = (pane - (PANE_COUNT - 1) / 2) * PANE_SPACING;
      const lit = (level + pane) % 3 !== 0;
      const paneProgram = lit
        ? materials.skyscraperGlassLit
        : materials.skyscraperGlass;
      addMesh(gl, {
        parent: story,
        geometry: geometries.box,
        program: paneProgram,
        position: [offset, windowY, STORY_DEPTH / 2 + 0.005],
        scale: [PANE_WIDTH, PANE_HEIGHT, 0.03],
      });
      addMesh(gl, {
        parent: story,
        geometry: geometries.box,
        program: paneProgram,
        position: [offset, windowY, -STORY_DEPTH / 2 - 0.005],
        scale: [PANE_WIDTH, PANE_HEIGHT, 0.03],
      });
      addMesh(gl, {
        parent: story,
        geometry: geometries.box,
        program: paneProgram,
        position: [STORY_WIDTH / 2 + 0.005, windowY, offset],
        scale: [0.03, PANE_HEIGHT, PANE_WIDTH],
      });
      addMesh(gl, {
        parent: story,
        geometry: geometries.box,
        program: paneProgram,
        position: [-STORY_WIDTH / 2 - 0.005, windowY, offset],
        scale: [0.03, PANE_HEIGHT, PANE_WIDTH],
      });
    }
    if ((level + 1) % 3 === 0) {
      addMesh(gl, {
        parent: story,
        geometry: geometries.box,
        program: materials.skyscraperFrame,
        position: [0, FLOOR_HEIGHT - 0.05, 0],
        scale: [STORY_WIDTH + 0.14, 0.08, STORY_DEPTH + 0.14],
      });
    }
    stories.push(story);
  }

  const roof = new Transform();
  roof.position.set(0, SKYSCRAPER_MAX_LEVEL * FLOOR_HEIGHT, 0);
  roof.setParent(root);
  roof.visible = false;
  addMesh(gl, {
    parent: roof,
    geometry: geometries.box,
    program: materials.skyscraperRoof,
    position: [0, 0.25, 0],
    scale: [STORY_WIDTH + 0.5, 0.5, STORY_DEPTH + 0.5],
  });
  addMesh(gl, {
    parent: roof,
    geometry: geometries.box,
    program: materials.skyscraperConcrete,
    position: [0, 0.75, 0],
    scale: [2.0, 0.5, 2.0],
  });
  addMesh(gl, {
    parent: roof,
    geometry: geometries.cylinder,
    program: materials.skyscraperAntenna,
    position: [0, 2.2, 0],
    scale: [0.09, 2.5, 0.09],
  });

  const progress = createProgressBar(world, {
    parent: root,
    position: [0, 0.18, STORY_DEPTH / 2 + 0.5],
    width: 3.2,
    fillProgram: materials.star,
  });
  progress.group.rotation.x = -Math.PI / 2;

  return { root, stories, roof, progress };
}

export function syncSkyscraper(view: SkyscraperView, level: number): void {
  const clamped = Math.max(0, Math.min(SKYSCRAPER_MAX_LEVEL, level));
  view.stories.forEach((story, index) => {
    story.visible = index < clamped;
  });
  view.roof.visible = clamped >= SKYSCRAPER_MAX_LEVEL;
}
