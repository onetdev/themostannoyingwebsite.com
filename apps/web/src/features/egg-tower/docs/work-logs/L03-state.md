# L03-state

status: done

## Done

- `game/persistence.ts` rewritten to the v6 fresh shape (L00 "Save" decision):
  - Only `version === EGG_TOWER_SAVE_VERSION` (6) is accepted; anything else
    (missing data, older versions, hand-edited saves) falls back to
    `createInitialState()`. Legacy v2/v3/v4 acceptance, the single-loan
    migration, corn/cornmeal/cornbread product aliases, `carriedCorn`,
    farmhand, `skyscraperLevel` and the quota/speed/storage coop-level
    migrations are all removed.
  - New persisted fields restored: `requestTruckCooldown` (clamped to
    `HALF_DAY_SECONDS`), `buildings.coldCellar`, `wellBuilt`,
    `dogHouseBuilt`, `pierBuilt`, `eggStorage1/2`, `breadStorage1/2`,
    `milkStorage1/2`, `buildings.trash { level, units }`, `automation.feeder`
    and `automation.cat` (plus the harvester machine flag).
  - `readBuildings` restores the full v6 `BuildingsState` with fresh defaults
    for missing fields; silo stays pre-built level 1; dairy milk clamps to
    `getMilkStorageCapacity`; trash units clamp to `getTrashCapacity` of the
    `trash` upgrade track level (capacity source of truth per L00).
  - `readCoops` clamps hens via `getHenCapacity(upgrades.coop)` and eggs/
    rotten via `getCoopEggCapacityForBuildings` (storage pad tiers), since the
    per-coop quota/storage level fields no longer exist; a coop stays locked
    unless `buildings.chickenArea` is set (single source of truth).
  - `readEmployees`/`seedEmployeesForGrid` cover `AUTOMATION_ORDER` plus the
    harvester machine record (`EMPLOYEE_IDS`); employee carry still clamps to
    `getEmployeeCarryCapacity`.
  - `readSpecialtyCarry` only accepts the v6 product names (bread/milk/
    cheese/butter) — no cornbread alias.
  - Worker re-seeds at `FARM_LAYOUT.playerSpawn` (was `workerStart`; both are
    the same tile today, spawn is the semantics L00 documents).
- `stores/egg-tower.ts`: no functional change needed — `partialize` already
  persists the whole packed game, `merge` routes through `parseSavedState`,
  and the `migrate` passthrough keeps foreign-version rehydrate silent while
  `parseSavedState` does the fresh-fallback. Save key/version come from
  config (`egg-tower-save-v6`, 6).
- `game/persistence.test.ts` rewritten: fresh-shape round-trips (loans,
  accounting, coop/banks/employees, customers/stand, stat history,
  truck-load preservation, explosions), new v6 buildings/trash/cooldown/
  feeder+cat restoration, defaults for missing v6 fields, legacy v2 rejection
  (falls back to fresh instead of migrating), `skyscraperLevel` no longer
  read.
- `stores/egg-tower.test.ts`: removed the v2-migration rehydrate test; added a
  foreign-version rehydrate test asserting `parseSavedState` is consulted and
  the store falls back to a fresh farm.
- `game/stats-history.ts` / `stats-history.test.ts`: unchanged — the packed
  baseline+increments format already matches the L00 save decision; v6-only
  parsing simply means malformed histories restart at a baseline.

## Next

- Nothing for L03. Downstream notes:
  - L04-07 sims still reference `coop.storageLevel` (sim-rot, sim-farm,
    sim-employees) and old upgrade tracks in their tests — they must migrate
    to `getCoopEggCapacityForBuildings(buildings)` / `upgrades.trash`.
  - `game/sim/employees/{cat,feeder}.ts` do not exist yet; L06 was mid-edit on
    `sim-employees.ts` (imports those modules) while I verified — transient
    broken barrel for other lanes' tests until L06 lands them.
  - Trash bin fill/drain (`buildings.trash.units` increment on disposal, truck
    arrival emptying) is L05 sim work; persistence only restores the units.

## Blockers / decisions needed

- None. One judgment call: `readBuildings` clamps trash `units` by the
  `upgrades.trash` capacity (5/10/15) — `buildings.trash.level` is persisted
  for display/save fidelity but capacity follows the upgrade track, matching
  `getDerivedStatsForState` and the L00 "Trash" section.

## Commands run + result

- `pnpm exec jest src/features/egg-tower/game/persistence.test.ts src/features/egg-tower/stores/egg-tower.test.ts src/features/egg-tower/game/stats-history.test.ts --runInBand --coverage=false`
  → `Test Suites: 3 passed, 3 total; Tests: 37 passed, 37 total` (re-run after
  Biome formatting: same, 37/37).
- `pnpm exec tsc --noEmit -p tsconfig.json` → no errors in L03-owned files
  (`game/persistence.ts`, `game/persistence.test.ts`, `stores/egg-tower.ts`,
  `stores/egg-tower.test.ts`, `game/stats-history.ts`); remaining egg-tower
  errors are in other lanes' files (components, sims, render).
- `pnpm exec biome check --write <L03 files>` → `Checked 5 files. Fixed 2
  files.`; re-check → `No fixes applied.` (clean).
- Baseline note: `sim-truck.test.ts` has a pre-existing L05/L07 failure
  ("prices truck loads" expects market/kitchen upgrade scaling that the
  base-only economy removed); not touched by L03.

## Handoff

L03 done: persistence/store are v6 fresh-shape only, legacy keys/versions/
migrations are dropped, all L00-mandated new fields round-trip, and the
L03-owned suites pass (37/37) with clean tsc (owned files) and Biome.
