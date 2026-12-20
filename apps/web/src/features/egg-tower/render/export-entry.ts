/**
 * Stable entry point for the headless GLB export script. Keeps the tooling
 * decoupled from the internal layout of the render folder.
 */

export { createFarmWorld } from './core/world';
export {
  buildShowcaseRawCells,
  SHOWCASE_ROWS,
} from './showcase/showcase-models';
