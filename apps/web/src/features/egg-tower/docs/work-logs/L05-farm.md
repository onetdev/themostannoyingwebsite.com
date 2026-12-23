# L05-farm

status: done

## Done

- `game/sim/sim-farm.ts`
  - `updateCoops` / `coopHasEggRoom`: egg capacity now comes from
    `getCoopEggCapacityForBuildings(state.buildings)` (egg-storage 1/2 flags),
    no `coop.storageLevel` left. Hen laying still pauses on an empty/unbuilt
    silo; laying rate unchanged (`getCoopLayInterval()`).
  - `cutWheatAtWorker`: uses `getDerivedStatsForState(state)` so the one-level
    **well** (`buildings.wellBuilt`) applies its wheat yield (+1), regrow
    (×0.85) and hand-pick hold (×0.8) modifiers to scythe and hand-pick.
  - `updateDairy`: cattle milk now requires silo wheat. Each cow consumes
    `WHEAT_FEED_PER_HEN_PER_SECOND` wheat/s (local constant
    `COW_FEED_PER_SECOND`, mirrors the hen rate — no balance.ts edit); an
    empty/unbuilt silo pauses production without resetting `fillTimer`, and a
    full pasture no longer eats. Milk capacity comes from
    `getMilkStorageCapacity(state.buildings)` (cattle area + milk-storage tiers).
  - `depositMilkAtBarn`: barn milk room uses `getMilkStorageCapacity`.
  - `depositWheatAtSilo`: silo capacity via new `siloWheatCapacity(state)`,
    keyed on `upgrades.silo` (the `silo` upgrade track) with the legacy
    `buildings.silo.level` station bump as a floor until that purchase path is
    reconciled (see decisions).
- `game/sim/sim-rot.ts` / `rot.ts`
  - `updateCoopRot`: coop egg capacity from `getCoopEggCapacityForBuildings`.
  - `updateRottenEggs`: uses `getDerivedStatsForState(state)` so the cold-cellar
    slowdown only applies when `buildings.coldCellar` is built.
  - Trash bin capacity implemented with `buildings.trash.units`:
    - `trashCapacity(state)`, `trashRoom(state)`, `trashBinFull(state)`,
      `emptyTrashBin(state)`, `depositTrashUnits(state, units)` exported
      helpers. Capacity keys on the `trash` upgrade track with
      `buildings.trash.level` as a floor (`max(upgrades.trash, trash.level)`).
    - `discardStockRotten` fills the bin up to room (eggs first, then specialty
      goods), leaves overflow in stock for a later trip, and rejects when the
      bin is full (no negative/overflow storage). A full bin clears nothing.
  - Removed the old per-track price/batch multipliers — capacity comes from
    buildings/upgrade helpers only.
- `game/sim/sim-truck.ts`
  - Any completed truck arrival empties the bin via `emptyTrashBin(state)` (on
    the `arriving → parked` transition, with the `truck-arrived` event).
  - Truck prices remain flat from config (`getPickupTruckPrices` already flat
    1.10 / 1.70); no multiplier code added.
- `game/sim/sim-kitchen.ts`
  - Bread capacity now from `getBreadCapacity(buildings)` (bread-storage tiers);
    removed the `BREAD_CAPACITY` cap usage and the bakery/dairy batch upgrades
    (base-only batches via `derived.bakeryBatch`/`dairyBatch` = 0).
  - Churn/cheese/butter room still `DAIRY_PRODUCT_CAPACITY` (unchanged).
  - No market/kitchen/worker price multipliers in kitchen paths.
- Tests updated for the new state shape and rules:
  - `sim-farm.test.ts`: egg capacity via storage flags (+ storage tier raises
    cap), well yield/regrow modifiers, cattle wheat feeding/pause, milk storage
    capacity, silo upgrade track cap.
  - `sim-kitchen.test.ts`: base-only 1 bread/bake (bakery batch track gone),
    bread storage tiers raise capacity.
  - `sim-truck.test.ts`: flat base-only prices (no market/kitchen bump), truck
    visit empties the trash bin.
  - `rot.test.ts`: trash bin fills to capacity, overflow stays, full bin rejects,
    trash upgrade raises capacity.
- Duplicated helper constant `COW_FEED_PER_SECOND` lives locally in `sim-farm.ts`
  (assignment forbids editing `config/balance.ts`).

## Next

- Other lanes still own consumers of my helpers:
  - L06 `sim-worker.ts` / `sim-employees` / `employees/trash.ts`: route their
    rotten disposal through `depositTrashUnits`/`emptyTrashBin` so worker- and
    employee-carried rot also respects bin capacity (currently only
    `discardStockRotten` and the truck use the bin).
  - L04/L06 `sim-tick.ts` / `sim-employees`: harvester machine activation is
    already keyed off `upgrades.harvester >= 2` + `automation.harvester`
    (`isEmployeeActive`); keep that as the single source.
  - L07/L02: `stations.ts` `completeUpgradeStation` bumps `upgrades.harvester`
    and sets `automation.harvester`; `stations.ts` `silo` building station
    still bumps `buildings.silo.level` separately from the `silo` upgrade track.
    `siloWheatCapacity` takes the max of both levels so capacity is correct in
    the meantime, but ideally the silo track is the only silo-level writer.
  - L06 `sim-employees`/`employees/harvester.ts` still reads
    `getSiloCapacity(buildings.silo.level)`; consider switching to
    `siloWheatCapacity(state)` for consistency.

## Blockers / decisions needed

- **Silo level source duplication**: the `silo` upgrade track
  (`upgrades.silo`) and the legacy `silo` building station (`buildings.silo.level`
  in `stations.ts`/`station-registry.ts`) both advance independently. L02's
  locked decisions said "silo pre-built lvl 1" and the silo pad is the `silo`
  upgrade track (`silo-capacity`), so `upgrades.silo` is canonical. `stations.ts`
  still has the old building-kind `silo` branch; recommend L02/L07 remove it or
  mirror into `upgrades.silo`. My `siloWheatCapacity` uses `max(upgrades.silo,
  buildings.silo.level)` for safety.
- **Trash upgrade vs bin level**: `buildings.trash.level` is persisted and
  clamped against `upgrades.trash`, while the `trash` upgrade pad bumps
  `upgrades.trash` only. L02's `stations.ts` `completeUpgradeStation` does NOT
  mirror `id === 'trash'` into `buildings.trash.level` (not my lane). My
  `trashCapacity` takes `max(upgrades.trash, buildings.trash.level)` so buying
  the pad does raise capacity; recommend L02/L07 mirror the level in
  `stations.ts` so persisted flags stay consistent. In tests I set both.
- **Partial vs reject disposal**: implemented partial fill (up to room; overflow
  stays in stock) since a full bin "rejects disposal" naturally reads as
  taking what fits and accepting nothing once full. Told "rejects when full" —
  if the intent is all-or-nothing rejection for the whole trip, change
  `discardStockRotten` to bail when `trashed > room`.

## Commands run + result

- `cd apps/web && pnpm exec jest src/features/egg-tower/game/sim/sim-farm.test.ts src/features/egg-tower/game/sim/sim-kitchen.test.ts src/features/egg-tower/game/sim/sim-truck.test.ts src/features/egg-tower/game/sim/rot.test.ts --runInBand --coverage=false`
  → `Test Suites: 4 passed, 4 total; Tests: 63 passed, 63 total`
- `cd apps/web && pnpm exec biome check <the 9 owned files>`
  → `Checked 9 files in 48ms. No fixes applied.`
- `cd apps/web && pnpm exec tsc --noEmit -p tsconfig.json 2>&1 | grep -E "game/sim/(sim-farm|sim-kitchen|sim-rot|sim-truck|rot)"`
  → no errors in my files (remaining egg-tower TS errors are other lanes' files:
  `render/models/stations.ts`, persistence/stores tests, etc.).

## Handoff

Owned sim files (`sim-farm`, `sim-kitchen`, `sim-rot`, `sim-truck`, `rot`) and
their four tests are migrated to the L02 state/config: coop egg capacity from
storage flags, hen cap via `upgrades.coop` (consumed by stations), milk capacity
via milk storage flags, well one-level modifiers via `buildings.wellBuilt`,
cattle milk production requires silo wheat, silo capacity keyed on
`upgrades.silo`, trash bin capacity (5/10/15) with units and an `emptyTrashBin`
helper called by truck arrivals, flat truck prices. 63/63 owned tests pass,
Biome clean, no TS errors in owned files. Open items for other lanes: worker
rotten disposal should route through `depositTrashUnits`, `stations.ts` should
mirror the `trash` upgrade into `buildings.trash.level`, and the silo building
branch should stop writing `buildings.silo.level` separately from `upgrades.silo`.
