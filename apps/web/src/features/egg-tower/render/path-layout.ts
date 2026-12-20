// Shared dirt path network lives in the pure game layer so employee routing
// and rendering use identical data.
export {
  arePathsConnected,
  FARM_PATH_PATCHES,
  isPointOnPath,
  type PathPatch,
} from '../game/path-network';
