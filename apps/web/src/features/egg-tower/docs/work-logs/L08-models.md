# L08-models

status: done

## Done

- `render/models/upgrade-props.ts` rewritten for the new state flags and props
  (old upgrade-track props `irrigation` / `guardDog` / `bakery` / `dairy`
  removed, `coldCellar` now driven by `buildings.coldCellar`):
  - `coldCellar` hatch at the `cold-cellar` plot (`buildings.coldCellar`)
  - `well` prop at `PAD_TILES['well-irrigation']` (`buildings.wellBuilt`)
  - `dogHouse` prop + dog at `PAD_TILES['dog-house']` (`buildings.dogHouseBuilt`)
  - `pier` 4×1 plank deck at `TILE_PLACEMENTS.pier` (`buildings.pierBuilt`)
  - `bushes` 5×1 hedge decor at `TILE_PLACEMENTS.bushes` (always visible)
  - storage crate / milk-can props at each storage pad tile from
    `buildings.eggStorage1/2`, `breadStorage1/2`, `milkStorage1/2`
  - `createUpgradeProps(world)` is cached per world (`WeakMap`); `syncUpgradeProps`
    takes `GameState` (building flags) and ignores the legacy `upgrades`-only
    call, so `scene.ts`'s existing `syncUpgradeProps(upgradeProps, next.upgrades)`
    remains a non-clobbering no-op while `stations.ts` drives visibility from
    full state each frame. No `scene.ts` / `sync.ts` edits.
- `render/models/stations.ts`: `isOutlineKind` now keys the cattle-area plot
  outline on `station.kind === 'cattle-area'` (was removed `'dairy'` kind);
  `createStationViews` also creates/shares the per-world upgrade/custom props
  (`stations.upgradeProps`) and `syncStations` syncs them from `GameState`.
  `PAD_TILES`-driven pads (well/dog-house/pier/storages/cow/sleep/etc.) render
  through the existing lazy `PURCHASE_PAD_POSITIONS` path unchanged.
- `render/models/buildings-farm.ts`: comment-only cattle-area rename (dairy
  l1–l3 GLB mounts and legacy `dairy` state field kept; `FARM_LAYOUT.dairy`
  alias now points at `cattleArea`).
- `render/models/status-bars.ts` + test: milk/cattle capacity now from
  `getMilkStorageCapacity(buildings)` (replaces retired `dairy.level` /
  `getDairyCapacity(level)`); milking bar mirrors `updateDairy` (idle with no
  cows or empty silo, full at capacity, tiered by milk storage); bake bar uses
  `getBreadCapacity(buildings)`.
- `render/models/ground-textures.ts`: verified — the dirt union iterates
  `FARM_PATH_PATCHES` = `TILE_PATH_RECTS` derived from `TILE_PATH_SEGMENTS`,
  so the new `path-trash-link` (3,18 1×4) is baked with no code change;
  added an assertion in `ground-textures.test.ts`.
- `render/models/lamps.ts`: unchanged — posts still come from `LAMP_POSTS`
  (runtime `lamp-0..7`); centre-50% collision and pad positions are sim/L02
  side. `lamps.test.ts` still green.
- Tests updated: `render/models/upgrade-props.test.ts` (new props/flags/shared
  view), `render/models/status-bars.test.ts` (storage tiers + feeding pause),
  `render/models/ground-textures.test.ts` (trash link).
- `render/farm-buildings.test.ts`: no changes needed; still passes.

## Next

- L09 (`sync.ts`/`scene.ts`/`actors`): `syncDairy`/`syncDairyBars` still use
  `state.buildings.dairy` (cattle area) and `sync.ts:312` reads removed
  `data.storageLevel`; `scene.ts` can pass full `next` to `syncUpgradeProps`
  or drop the call since `syncStations` now owns prop visibility.
- L09/L10: optional trash-bin fill indicator from `buildings.trash.units` /
  `getTrashCapacity(upgrades.trash)` was skipped (no cheap hook in `TrashBin`
  without touching `sync.ts`/GLB bindings).
- L13: `render/debug-overlay.test.ts` and `render/glb/glb-bindings*` still
  reference removed station kinds/`quotaLevel` (not L08-owned).

## Blockers / decisions needed

- `syncUpgradeProps(view, upgrades)` signature kept as a union to preserve the
  `scene.ts` call without editing `scene.ts` (L09-owned). Building props only
  update via `syncStations` from full state.

## Commands run + result

- `pnpm exec tsc --noEmit -p tsconfig.json 2>&1 | grep -E "src/features/egg-tower/render/(models|farm-buildings)"`
  → no output (no errors in L08-owned files).
- `pnpm exec jest src/features/egg-tower/render/farm-buildings.test.ts src/features/egg-tower/render/models --runInBand --coverage=false`
  → `Test Suites: 11 passed, 11 total; Tests: 37 passed, 37 total`.
- `pnpm exec biome check src/features/egg-tower/render/models/ src/features/egg-tower/render/farm-buildings.test.ts`
  → `Checked 31 files in 41ms. No fixes applied.`

## Handoff

L08-owned model/prop/station/ground/status-bar code compiles clean, Biome clean,
and 37/37 render model + farm-building tests pass. New procedural props cover
well, dog house, pier, bushes, cold-cellar hatch and the six storage pads, all
driven from `buildings` flags. Remaining egg-tower TS errors are in other lanes
(L09 sync/glb, L12/L13 tests).
