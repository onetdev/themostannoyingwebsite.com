import {
  getCustomerAreaRects,
  type IslandLayout,
  TRUCK_GATE_TILE_RECT,
  tileRectToWorld,
} from '#/game';
import { addMesh } from '#/render/core/mesh';
import { CUSTOMER_ROAD } from '#/render/core/road-layout';
import type { FarmWorld } from '#/render/core/world';

const TRUCK_GATE_BOUNDS = tileRectToWorld(TRUCK_GATE_TILE_RECT);

export function addRoadMarkings(world: FarmWorld, layout: IslandLayout) {
  const { gl, scene, geometries, materials } = world;
  const { z: roadZ, depth: roadDepth } = CUSTOMER_ROAD;
  const roadBounds = tileRectToWorld(getCustomerAreaRects(layout).road);
  const roadWidth = roadBounds.maxX - roadBounds.minX;
  const roadCenterX = (roadBounds.minX + roadBounds.maxX) / 2;
  const roadNorthEdge = roadZ - roadDepth / 2;
  const roadSouthEdge = roadZ + roadDepth / 2;

  // Curbs frame the lane and separate the road from the pavement.
  addMesh(gl, {
    parent: scene,
    geometry: geometries.box,
    program: materials.curb,
    position: [roadCenterX, 0.05, roadNorthEdge - 0.02],
    scale: [roadWidth, 0.1, 0.1],
  });
  addMesh(gl, {
    parent: scene,
    geometry: geometries.box,
    program: materials.curb,
    position: [roadCenterX, 0.05, roadSouthEdge + 0.04],
    scale: [roadWidth, 0.1, 0.12],
  });
  // Dashed centre line dividing the two traffic directions. Every dash stays
  // fully inside the road's X extent with symmetric margins from the edges.
  const dashLength = 1.05;
  const dashSpacing = 2;
  const endMargin = 0.6;
  const innerWidth = roadWidth - dashLength - endMargin * 2;
  const dashCount = Math.max(1, Math.floor(innerWidth / dashSpacing) + 1);
  const firstDashX = roadCenterX - ((dashCount - 1) * dashSpacing) / 2;
  for (let index = 0; index < dashCount; index += 1) {
    addMesh(gl, {
      parent: scene,
      geometry: geometries.box,
      program: materials.roadLine,
      position: [firstDashX + index * dashSpacing, 0.02, roadZ],
      scale: [dashLength, 0.02, 0.12],
    });
  }
  // Passing arrows painted in each lane.
  for (const direction of [-1, 1] as const) {
    const laneZ = roadZ + direction * CUSTOMER_ROAD.laneOffset;
    for (let x = -12; x <= 12; x += 6) {
      const arrow = addMesh(gl, {
        parent: scene,
        geometry: geometries.box,
        program: materials.roadArrow,
        position: [x, 0.022, laneZ],
        scale: [0.5, 0.02, 0.08],
      });
      arrow.rotation.y = direction > 0 ? 0 : Math.PI;
      for (const side of [-1, 1]) {
        const head = addMesh(gl, {
          parent: scene,
          geometry: geometries.box,
          program: materials.roadArrow,
          position: [x + direction * 0.34, 0.022, laneZ + side * 0.1],
          scale: [0.34, 0.02, 0.08],
        });
        head.rotation.y = direction * side * 0.75;
      }
    }
  }

  // The truck gate strip sits on the top edge of the crosswalk cell.
  addMesh(gl, {
    parent: scene,
    geometry: geometries.box,
    program: materials.gate,
    position: [
      (TRUCK_GATE_BOUNDS.minX + TRUCK_GATE_BOUNDS.maxX) / 2,
      0.06,
      (TRUCK_GATE_BOUNDS.minZ + TRUCK_GATE_BOUNDS.maxZ) / 2,
    ],
    scale: [
      TRUCK_GATE_BOUNDS.maxX - TRUCK_GATE_BOUNDS.minX,
      0.12,
      TRUCK_GATE_BOUNDS.maxZ - TRUCK_GATE_BOUNDS.minZ,
    ],
  });
}
