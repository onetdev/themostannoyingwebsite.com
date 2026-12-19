export interface PathPatch {
  x: number;
  z: number;
  width: number;
  depth: number;
}

/**
 * Dirt walkway patches painted on the grass. They overlap into one connected
 * loop linking the stand, gate, kitchen, all three coop fronts/pads, pond and
 * the skyscraper lot.
 */
export const FARM_PATH_PATCHES: readonly PathPatch[] = [
  // Front approach along the fence linking the stand, gate and yard.
  { x: 0, z: 5.85, width: 32, depth: 0.95 },
  // Main north-south walkway from the gate up to the back coops.
  { x: 0.6, z: -2.4, width: 0.9, depth: 17 },
  // Link the stand straight up to the barn kitchen.
  { x: -3.4, z: 1.4, width: 0.9, depth: 8.2 },
  // Branch from the stand link across to the main spine (no grass gap).
  { x: -1.4, z: -2.6, width: 4.2, depth: 0.85 },
  // Branch to the barn kitchen window.
  { x: -5.0, z: -2.6, width: 5.4, depth: 0.85 },
  // East link between the two coop columns and their front corridors.
  { x: 6.5, z: -4.3, width: 0.9, depth: 12.5 },
  // Horizontal connector from the main spine to the east link (midway).
  { x: 3.3, z: -4.3, width: 5.6, depth: 0.85 },
  // Connector from the kitchen area across to the skyscraper lot side.
  { x: -2.9, z: -2.6, width: 4.0, depth: 0.85 },
  // North-south link from the kitchen branch up to the skyscraper corridor.
  { x: -4.9, z: -5.15, width: 0.9, depth: 6.0 },
  // Spine up to the skyscraper corridor.
  { x: 0.6, z: -4.6, width: 0.9, depth: 5.6 },
  { x: 0.6, z: -7.7, width: 0.9, depth: 5.4 },
  // Front corridors for the three coops (back-left, back-right, front-left).
  { x: 3.4, z: -6.15, width: 3.2, depth: 0.85 },
  { x: 3.4, z: -1.15, width: 3.2, depth: 0.85 },
  { x: 8.9, z: -6.15, width: 3.2, depth: 0.85 },
  // Connectors from the spine/east link to each coop corridor.
  { x: 2.0, z: -6.15, width: 2.6, depth: 0.85 },
  { x: 2.0, z: -1.15, width: 2.6, depth: 0.85 },
  { x: 7.7, z: -6.15, width: 2.4, depth: 0.85 },
  // Pond approach from the front walkway.
  { x: 8.2, z: 4.6, width: 0.9, depth: 2.8 },
  // Skyscraper lot and next-story pad approach from the spine/kitchen.
  { x: -4.9, z: -7.7, width: 4.2, depth: 0.85 },
  { x: -2.35, z: -7.7, width: 3.2, depth: 0.85 },
  { x: -3.3, z: -9.0, width: 0.9, depth: 2.6 },
  // Short spur through the gate opening to the customer lane.
  { x: 3.6, z: 6.45, width: 1.4, depth: 1.4 },
];

function rectsOverlap(a: PathPatch, b: PathPatch): boolean {
  return (
    Math.abs(a.x - b.x) <= (a.width + b.width) / 2 &&
    Math.abs(a.z - b.z) <= (a.depth + b.depth) / 2
  );
}

/** True when every path patch overlaps at least one other, forming one net. */
export function arePathsConnected(patches: readonly PathPatch[]): boolean {
  if (patches.length <= 1) return true;
  const visited = new Set<number>([0]);
  const queue = [0];
  while (queue.length > 0) {
    const current = queue.pop();
    if (current === undefined) break;
    patches.forEach((patch, index) => {
      if (visited.has(index)) return;
      const other = patches[current];
      if (other && rectsOverlap(other, patch)) {
        visited.add(index);
        queue.push(index);
      }
    });
  }
  return visited.size === patches.length;
}
