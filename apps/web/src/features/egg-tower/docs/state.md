# Egg Tower — State & persistence

## Store

- Game state lives in a local Zustand store (`stores/egg-tower.ts`,
  `useEggTowerStore`). The 3D scene advances a transient snapshot each frame and
  commits throttled snapshots to the store; React components read from the
  store.
- Persistence is handled exclusively by Zustand's `persist` middleware using
  `createJSONStorage(() => localStorage)`. No component, scene module or game
  helper writes to `localStorage` directly. `game/persistence.ts` only provides
  the `parseSavedState` sanitizer used by the store's `merge` / `migrate` hooks.
- `stores/volume-settings.ts` persists music/SFX levels separately under
  `egg-tower-volume-settings-v1`.
- The simulation is pure and deterministic: `stepSimulation(state, input, dt,
  events)` clones and advances the state, returning the next snapshot. Rules
  stay free of React/WebGL imports.
- The rolling stat history is sampled once per simulated minute
  (`game/stats-history.ts`) and packed by the store's `partialize` as a
  baseline total plus per-minute increments. Older or malformed histories
  restart from a baseline at the saved counters.

## Saved payload

- Format: `{ state: { game }, version }` under the current save key (set with
  the current schema version). This branch starts fresh at that schema; older
  save keys/versions are not read.
- Persisted progression: wallet, loans, upgrades, automation, stats, buildings,
  the single coop level, cows/milk stock, kitchen/stand stock, wheat silo
  level, individual lamp purchases, active marketing timer, data-center level,
  RNG state, elapsed, cheats, trash-can level and trash contents.
- Transient world coordinates are re-seeded on load: the worker returns to
  player spawn (`FARM_LAYOUT.playerSpawn`), the truck resets to `away`,
  customers re-queue at the front slots, weasel raids clear, employees return
  to their homes idle and `purchaseDwell` clears. `cheats.timeOverride` is
  persisted.
- Reset creates a fresh farm via `createInitialState()`; a saved
  `gameOver: true` state persists and still shows the game-over overlay on
  reload.

## Layout/config descriptors

- `game/layout/tile-map.ts` and `game/layout/spatial.ts` own the tile
  placements; `game/layout/fences.ts` owns the 20 px fence/gate strips.
- `game/layout/tile-map.ts` holds `PAD_TILES`, `UPGRADE_PROP_TILES`,
  `TILE_PATH_SEGMENTS` / `TILE_PATH_RECTS`, building footprints, spawn points
  and dynamic cells.
- `game/config/progression.ts` holds `UPGRADE_ORDER`, `UPGRADE_DEFINITIONS`,
  `AUTOMATION_ORDER` and `AUTOMATION_DEFINITIONS`.
- `game/config/stats.ts` derives stats via `getDerivedStats`.
- `game/station-registry.ts` / `game/stations.ts` define station descriptors,
  pad positions and lookup; `PURCHASE_PAD_POSITIONS` lives there or in
  `game/layout`.
