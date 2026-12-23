# L09-actors

status: done

## Done

- `render/actors/employees.ts`:
  - `EmployeeViews.views` is now a complete `Record<AutomationId, EmployeeView>`
    (every `AUTOMATION_ORDER` hire + `cat` + `harvester`); removed the L06
    partial-view guard in `syncEmployees`.
  - Added `kind: 'humanoid' | 'machine' | 'cat'` to `EmployeeView` (replaces
    `isMachine`). `feeder` is a humanoid view (GLB `employee-l5` by
    `FULL_CREW_ORDER` index) with wheat-tinted `carryMaterial` (`materials.corn`)
    and corn-tinted carried slots.
  - Added a procedural low-poly ginger cat (`createCatView`): shared farm
    box/sphere/cylinder primitives, body/head/tail/4 leg pivots, no carried
    stack (`maxVisible: 0`). `getCatGait(goal)` maps `cat-sit`/`cat-run`/
    `cat-walk`/other → `sit`/`run`/`walk`/`idle`; `applyCatPose` sits (haunches
    down, back legs folded, tail curled), idles (tail sway), or trots/sprints
    (diagonal leg swing + bounce returned for the root group).
  - `syncEmployees` uses `isEmployeeActive` (so the harvester is hidden until
    `upgrades.harvester >= 2`, matching L06), poses the cat by goal, animates
    humanoids, and leaves the machine un-animated.
  - New co-located test `render/actors/employees.test.ts` (complete view map,
    feeder wheat tint, cat has no load/4 legs, active gating, harvester upgrade
    gate, cat gait mapping + sit/trot poses).
- `render/glb/glb-bindings.ts`:
  - Coop tier now reads `state.upgrades.coop` (removed `data.quotaLevel`).
  - Employee mounts keyed by `AutomationId`; crew mounts iterate
    `FULL_CREW_ORDER` with entries indexing `employee-l1..l5` (feeder = l5);
    `cat` mounts no GLB (procedural). Harvester mount unchanged.
  - Types no longer rely on `Partial` employee views; no casts.
- `render/sync.ts`: coop egg capacity now
  `getCoopEggCapacityForBuildings(state.buildings)` (removed old
  `data.storageLevel` call; import swapped). `syncStations` already passes full
  `GameState` to `syncUpgradeProps` in L08 so props (well/dog house/pier/bushes/
  cold-cellar/storage crates) sync every frame; sleep pad has no station entry
  so its lazily created view stays hidden.
- `render/scene.ts`: dropped the redundant `createUpgradeProps` +
  `syncUpgradeProps(upgradeProps, next.upgrades)` legacy call (L08's
  `createStationViews` shares the per-world prop set, and `syncStations` syncs
  it from full state each frame) — removes the upgrade-only call shape L08
  flagged.
- `render/debug-overlay.ts`:
  - employee path overlay now iterates `[...AUTOMATION_ORDER, 'harvester']`
    gated by `isEmployeeActive` (feeder/cat included; harvester only when its
    upgrade track owns it).
  - target markers also draw the Caretaker's coop/cattle gates when those yards
    are built.
  - raised pool caps (obstacles 48, path segments/markers 64, pad boxes 64) to
    fit the full farm (~31 colliders, ~22 unlocked pads).
- `render/glb/glb-bindings.test.ts`: fixture uses `unlocked` coop +
  `upgrades.coop`, added `cat` view, variant-switch test now changes
  `upgrades.coop` (2→1), asserts `employee-l5.glb` for feeder and that the cat
  mounts no GLB.
- `render/debug-overlay.test.ts`: replaced removed `coop-quota`/`coop-storage`
  kind assertions with new coop pads (`egg-storage-1`, `upgrade-coop`,
  `add-hen`, not yet `egg-storage-2`, no legacy `coop-N-quota/storage` ids);
  added a test that the overlay draws one outline per unlocked station and
  centres each on its station (incl. wide pier footprint).

## Next

- L13 verify: remaining repo-wide TS errors are outside L09 (game contracts/
  features/path-network tests using old coop/upgrade shapes).

## Blockers / decisions needed

- None for L09.
- Note: `employee-l5` is repurposed for the Caretaker (`feeder`, 5th member of
  `FULL_CREW_ORDER`) per L00 manifest ("reuse employee-l1 figure with distinct
  colour"); no new GLB files were added. The procedural cat is a render-side
  actor only.

## Commands run + result

- `pnpm exec tsc --noEmit -p tsconfig.json 2>&1 | grep egg-tower/render`
  → no output (no errors in L09-owned render files).
- `pnpm exec jest src/features/egg-tower/render --runInBand --coverage=false`
  → `Test Suites: 27 passed, 27 total; Tests: 109 passed, 109 total`
  (includes new `render/actors/employees.test.ts`: 5 passed).
- `pnpm exec biome check` on the 8 changed files
  (`render/actors/employees.ts`, `render/actors/employees.test.ts`,
  `render/glb/glb-bindings.ts`, `render/glb/glb-bindings.test.ts`,
  `render/sync.ts`, `render/scene.ts`, `render/debug-overlay.ts`,
  `render/debug-overlay.test.ts`)
  → `Checked 8 files in 37ms. No fixes applied.`

## Handoff

L09 lane complete: all `render/` TS errors cleared, actor views complete
(feeder humanoid with wheat load, procedural sit/walk/run cat, harvester gated
by its upgrade track), coop tier + capacity follow new state fields, new
props sync via `syncStations` with the duplicate scene call removed,
debug-overlay updated for new pads/roles and test fixtures refreshed.
27 render suites / 109 tests green, Biome clean. Render suite has no failures
owned by other lanes.
