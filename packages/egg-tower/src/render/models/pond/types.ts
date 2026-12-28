import type * as THREE from 'three';
import type { DuckSwimState } from '#/render/actors/duck-swim';
import type { FishSchoolState } from '#/render/actors/fish-school';
import type { LabelCanvas } from '#/render/core/draw-sprite';
import type { CanvasSprite } from '#/render/core/textures';
import type { FarmWorld } from '#/render/core/world';

export interface PondFeedLabel {
  title: string;
  cost: string;
  lockedLabel: string;
}

export interface RippleSlot {
  mesh: THREE.Mesh;
  active: boolean;
  start: number;
  duration: number;
  maxRadius: number;
}

export interface CrumbSlot {
  mesh: THREE.Mesh;
  active: boolean;
  start: number;
  duration: number;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
}

export interface FeedLabelView {
  group: THREE.Group;
  mesh: THREE.Mesh;
  sprite: CanvasSprite;
  canvas: LabelCanvas;
}

export interface PondLife {
  world: FarmWorld;
  duck: THREE.Group;
  fish: THREE.Group[];
  ripples: RippleSlot[];
  crumbs: CrumbSlot[];
  feedLabel: FeedLabelView;
  duckState: DuckSwimState;
  fishSchool: FishSchoolState;
  nextRipple: number;
  nextCrumb: number;
  wakeTimer: number;
  feedSerial: number;
}

export interface RippleSpawn {
  x: number;
  z: number;
  elapsed: number;
  maxRadius: number;
  duration: number;
}

export interface CrumbSpawn {
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  start: number;
  duration: number;
}

export interface FeedSpawn {
  originX: number;
  originZ: number;
  count: number;
  elapsed: number;
  serial: number;
}
