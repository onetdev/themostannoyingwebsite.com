# L02b stations (orchestrator fix)

status: done

## Done

L02's handoff claimed `game/stations.ts` compiled clean, but it still held the
pre-L02 coop/bank handlers. Fixed by the orchestrator:

- Bank slots: `dairy` → `cattle-area`; removed the `-quota`/`-storage` coop
  slot lookups (those pads no longer exist). New pads fall through to
  `purchaseBanks`.
- `completeCoopStation`: only `coop-hen` remains; max hens now from
  `getHenCapacity(state.upgrades.coop)` (was `coop.quotaLevel`); increments
  `stats.upgradesBought`. `bumpCoopLevel`/`quotaLevel`/`storageLevel` removed.
- `completeBuildingStation`: `dairy` → `cattle-area` (first purchase seeds 1
  cow, no level bump since the dairy level tiers are gone). Cold cellar, well,
  dog house and pier now complete through a single
  `completeOneTimeBuilding` helper keyed off
  `ONE_TIME_BUILDING_BY_KIND` (keeps Biome cognitive complexity ≤ 15).
- New `completeStorageStation`: egg/bread/milk storage tiers flip
  `eggStorage1/2`, `breadStorage1/2`, `milkStorage1/2`.
- `completeCampusStation`: `cow` increments `stats.upgradesBought`; new
  `request-truck` handler sets `requestTruckCooldown = HALF_DAY_SECONDS` and
  zeroes `truck.nextArrivalTimer` when the truck is away so the call is
  immediate.
- `completeStation`: `data-center-story` shares the data-center block handler.
- Removed now-unused imports (`COOP_UPGRADE_MAX_LEVEL`, `DAIRY_MAX_LEVEL`,
  `SILO_MAX_LEVEL` retained? no — see diff), no behavioural change elsewhere.

## Next

- L13: audit `station-registry.ts` legacy aliases (`DAIRY_COW_STATION_ID`,
  `getDairyCowPadPosition`, `coopStationId`) once callers migrate.
- L04/L12: expose the `sleep` station kind so the sleep action is purchasable
  (registry currently registers a position but no station of that kind).

## Blockers / decisions needed

- None.

## Commands run + result

- `pnpm exec tsc --noEmit -p tsconfig.json` → no `game/stations.ts` or
  `station-registry.ts` errors (remaining egg-tower errors are other lanes).
- `pnpm exec jest src/features/egg-tower/game/stations.test.ts --runInBand
  --coverage=false` → `1 suite passed, 18 tests passed`.
- `pnpm exec biome check src/features/egg-tower/game/stations.ts` → clean.

## Handoff

`game/stations.ts` matches the L02 registry/state contract: cattle area, one-
time buildings, storage tiers, request truck and data-center stories all
complete correctly.
