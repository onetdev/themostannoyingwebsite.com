# Egg Tower — State & persistence

## Store

- Game state lives in a local Zustand store (`stores/egg-tower.ts`,
  `useEggTowerStore`). The 3D scene advances a transient snapshot each frame and
  commits throttled snapshots to the store; React components read from the
  store.
- Persistence is handled exclusively by Zustand's `persist` middleware using
  `createJSONStorage(() => localStorage)`. No component, scene module or game
  helper writes to `localStorage` directly. `game/persistence/parse.ts` composes
  the field readers (`readers/{values,state,market,farm}.ts`) behind the
  `parseSavedState` sanitizer used by the store's `merge` / `migrate` hooks.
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

- Format: `{ state: { game }, version }` under `egg-tower-save`, with
  `persistenceConfig.saveVersion = 9`. Only saves written with this exact version are
  read; any foreign or corrupt payload falls back to a fresh
  `createInitialState()` farm.
- Persisted progression: wallet, loans, `purchases` (one level per purchase
  track in `game/purchases/registry.ts`; 0 = unowned, 1 = built, higher levels
  are upgrades), automation (hires and the harvester flag), stats, runtime
  stock on `buildings` (silo wheat, cows/milk, trash units, wheat clumps),
  the single coop level, kitchen/stand stock, individual lamp purchases, active
  marketing timer, request-truck cooldown, RNG state, `elapsed`, `timeOfDay`,
  `day`, the daily ledger (`incomeToday`/`expenseToday`), `goalsCompleted`
  (claimed goal count), cheats.
- Legacy save versions (≤ 8) are rejected and fall back to a fresh farm;
  there is no migration.
- Invalid or missing fields fall back to fresh-state defaults per field; an
  invalid save as a whole falls back to a fresh farm, so a hand-edited save can
  never break the simulation.
- Transient world coordinates are re-seeded on load: the worker returns to
  player spawn (`FARM_LAYOUT.playerSpawn`), the truck resets to `away`
  (keeping any banked bed load), customers re-queue at the front slots,
  weasel raids clear, the dog is parked back at its pad, any active UFO visit is dropped (`ufo: null`) while the
  per-night schedule (`nextUfoTimer`, `ufoNightDay`, `nextUfoId`) and
  `stats.cowsLost` persist, employees return to their homes idle and
  `purchaseDwell` clears. `cheats.timeOverride` is persisted.
- Reset creates a fresh farm with a freshly rolled `islandSeed`; a saved
  `gameOver: true` state persists and still shows the game-over overlay on
  reload.
- Playback state (paused, 1×/2×/3× speed, and the Reset-dialog modal
  auto-pause) is transient (`stores/clock-controls.ts`) and deliberately not
  saved.

## Layout/config descriptors

- `game/layout/tile-map.ts` and `game/layout/spatial.ts` own the tile
  placements; `game/layout/fences.ts` owns the 20 px fence/gate strips.
- `game/layout/tile-map.ts` holds `PAD_TILES`, `UPGRADE_PROP_TILES`,
  `TILE_PATH_SEGMENTS` / `TILE_PATH_RECTS`, building footprints, spawn points
  and dynamic cells.
- `game/progression.ts` holds `UPGRADE_ORDER`, `UPGRADE_DEFINITIONS`,
  `AUTOMATION_ORDER` and `AUTOMATION_DEFINITIONS`.
- `game/derived-stats.ts` derives stats via `getDerivedStats`.
- `game/station-registry.ts` re-exports the station modules: `game/stations/positions.ts`
  (ids, pad positions, radii), `game/stations/catalog/*` (station generators and
  `getPurchaseStations`) and `game/stations/lookup.ts` (`getStationAt`,
  `isPointInStation`). `game/stations.ts` owns purchase banking and completion.
