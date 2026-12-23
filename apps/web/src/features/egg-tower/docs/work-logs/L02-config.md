# L02-config

status: done

## Done

- `game/types.ts`: bumped `version` to 6; replaced `UpgradeLevels` with
  `kitchen`, `coldCellar`, `coop`, `silo`, `harvester`, `trash`; extended
  `AutomationState`/`EmployeeId` with `feeder`, `cat` and kept `harvester` as a
  machine record; added `requestTruckCooldown`, `BuildingsState` flags
  (`coldCellar`, `wellBuilt`, `dogHouseBuilt`, `pierBuilt`, egg/bread/milk
  storage 1/2, `trash { level, units }`); removed coop `quotaLevel`/quotaBank/
  `storageLevel`/storageBank`.
- `game/config/balance.ts`: save version 6 / key `egg-tower-save-v6`; L00
  prices (barn 25, chicken area 20, cattle area/dairy 240, bakery 180, cold
  cellar 70, well 60, dog house 80, pier 90, request truck 50, cow 60, scythe
  10, lamp 40, marketing 45, storage 35/63, trash 5/10/15, silo 27/65, data
  center 3000 ×2); base-only egg/bread/milk/cheese/butter prices; removed
  market/irrigation/guard-dog/bakery/dairy speed+batch/per-level price
  constants; added `HALF_DAY_SECONDS`, well modifiers, storage capacity
  constants; employee capacity 4 / speed 3.4; worker stat constants are not
  upgrade-multiplied.
- `game/config/progression.ts`: `UPGRADE_ORDER` = kitchen, coldCellar, coop,
  silo, harvester, trash (removed worker/market/irrigation/guardDog/bakery/
  dairy); definitions carry L00 base costs/growth; explicit silo costs 27/65;
  harvester 320 ×1.7 gated on `wheatHarvested >= 12`; coop 40 ×1.8 gated on
  chicken area; coldCellar gated on cold-cellar plot; kitchen gated on barn;
  `AUTOMATION_ORDER` = autoCollector, autoCook, marketRunner, autoTrash,
  feeder, cat (cat wage 0, feeder $160/wage $4 req wheatHarvested >= 12);
  harvester machine definition kept for employee state, removed from hires;
  `FULL_CREW_ORDER` includes feeder; truck prices flat (1.10 / 1.70).
- `game/config/stats.ts`: base-only derived stats (no market/kitchen/worker
  multipliers: raw 3, cooked 7, bread 14, milk 6, cheese 18, butter 11,
  worker capacity 8 / speed 4.2, employee capacity 4 / speed 3.4, flat
  purchase bank rate $12/s, customer demand 2); added helpers
  `getCoopEggCapacityForBuildings` (6→12→18 from storage flags),
  `getMilkStorageCapacity` (milk tiers), `getBreadCapacity`,
  `getTrashCapacity` (5/10/15), `getStorageTierCost` (35/63),
  `getDerivedStatsForState` (well + storage tiers); `getHenCapacity` from coop
  level 4→8→12; `getSiloCost` maps current level 1/2 to 27/65; removed
  `getCoopQuotaCost`/`getCoopStorageCost` usage and old per-track formulas.
- `game/config/layout.ts`: `PURCHASE_BANK_RATE_PER_WORKER_LEVEL` set to 0;
  `FARM_LAYOUT` adds `cattle`, `well`, `pier` (keeps `dairy` alias), cattle
  collider alias; `CATTLE_COLLIDER`; `PAD_TILE_STATION_ALIASES` maps runtime
  station ids onto L01's authored `PAD_TILES` keys.
- `game/station-registry.ts` + `game/stations.ts`: new station kinds
  (`cattle-area`, `cold-cellar`, `well`, `dog-house`, `pier`, `request-truck`,
  `egg/bread/milk-storage`, `data-center-story`); L00 station ids (`cow`,
  `add-hen`, `upgrade-coop`, `upgrade-kitchen`, `upgrade-coldCellar`,
  `upgrade-silo`, `upgrade-harvester`, `upgrade-trash`, `scythe`,
  `well-irrigation`, `dog-house`, `pier`, `request-truck`,
  `automation-feeder`, `automation-cat`); removed old pads
  (`coop-0-hen/quota/storage`, `dairy`, `dairy-cow`, old upgrade ids,
  `automation-harvester`); completion handlers purchase well/dog/pier, cattle
  area (starts with 1 cow), storage tiers, coop level/harvester unlock, data
  center block 1 + story pad, request-truck cooldown ($50/30 s), sleep pad
  action deferred to L04/L12 (station kind not exposed yet); refund handles
  new building fields.
- `game/sim/create-state.ts`: fresh state includes `requestTruckCooldown: 0`,
  `coldCellar: false`, well/dog/pier/storage flags and `trash { level: 1,
  units: 0 }`; coop state now only `{ id,x,z,unlocked,hens,eggs,rotten,
  layTimer,rotTimer,bank }`.
- `game/config/index.test.ts` + `game/stations.test.ts`: rewritten for L00
  tracks, base-only economy, new stations/pads/prices and removed ids.

## Next

- Downstream lanes must consume the new types/config:
  - L03 persistence/state: version 6 fresh shape, new fields, drop legacy
    migrations/key.
  - L04-07 sims: remove `storageLevel`/`quotaLevel`, `buildings.dairy` rename
    callers, wire well/storage capacity helpers, request-truck cooldown decrement,
    feeder/cat employees, trash capacity/empty, pier/well/lamp collision.
  - L08/L10 render: `upgrade-props` map to new tracks (`UPGRADE_PROP_TILES`
    still old keys), models copy `cattle-area`.
  - L12 UI/i18n: labels for new station kinds and upgrade/automation ids.
- `game/station-registry.ts` keeps a few legacy aliases (`DAIRY_COW_STATION_ID`,
  `getDairyCowPadPosition`, legacy coop pad helpers) for current callers; remove
  once downstream lanes migrate.

## Blockers / decisions needed

- Not blocking L02, but note the L00 map id vs runtime id mismatch: L01's
  `PAD_TILES` keys are map-cell ids (`upgrade-silo`, `upgrade-kitchen`,
  `upgrade-harvester`, `upgrade-trash`, `tool-scythe`, `automation-*`), while
  runtime station ids are `upgrade-<track>`, `scythe`, `automation-<hire>`;
  handled here via `PAD_TILE_STATION_ALIASES`. If L01/L13 prefers a single id
  set, pick one and simplify.
- `upgrade-coop` station id/kind: implemented as track `coop` on station
  `upgrade-coop` (kind `upgrade`), matching "Upgrade coop" pad; no separate
  `coop-upgrade` kind.

## Commands run + result

- `pnpm --filter @maw/web exec jest src/features/egg-tower/game/config src/features/egg-tower/game/stations.test.ts --runInBand --coverage=false`
  → `Test Suites: 2 passed, 2 total; Tests: 26 passed, 26 total`
- `cd apps/web && pnpm exec biome check src/features/egg-tower/game/types.ts src/features/egg-tower/game/config/*.ts src/features/egg-tower/game/station-registry.ts src/features/egg-tower/game/stations.ts src/features/egg-tower/game/sim/create-state.ts src/features/egg-tower/game/stations.test.ts`
  → `Checked 11 files in 10ms. No fixes applied.`
- `cd apps/web && pnpm exec tsc --noEmit -p tsconfig.json` → no errors in
  L02-owned files (`types.ts`, `config/*`, `station-registry.ts`, `stations.ts`,
  `create-state.ts`); remaining egg-tower errors are in other lanes' files
  (persistence, sims, render, components, i18n, tests) listed in Next.
- Note: broader egg-tower Jest run currently has expected downstream failures
  (old upgrade tracks/ids; L03 persistence; L04-07 sims; L08 render; L12 UI).

## Handoff

L02 types/config/progression/stations/registry/create-state are on L00
decisions and compile clean; own config + stations tests pass (26/26) and
Biome check is clean. Downstream lanes can build on the new `UpgradeLevels`,
`BuildingsState`, station kinds/ids and base-only stats.
