# L13-verify

status: done

## Done

Closed out the whole migration and ran the full gate set.

- `game/station-registry.ts`: re-exported `upgradeStationId` (contract tests
  import it from the registry barrel).
- `game/sim/sim-employees.ts`: harvester ownership is now purely its upgrade
  track (`upgrades.harvester >= HARVESTER_MIN_LEVEL`); the legacy
  `automation.harvester` flag is ignored so a stray save can't run the machine
  free. Employee path planning also passes `state.lamps` to
  `getActiveObstacles` (built lamp centres, bushes, well are avoided).
- `game/map-layout.test.ts`: extracted the obstacle-pair sweep into
  `findOverlappingPairs`/`isAllowedOverlap`/`boxesOverlap` helpers (fixes the
  one new Biome complexity warning) and allowed the documented data-center ↔
  bushes edge overlap.
- `game/contracts.test.ts`: coop pad-row contract now checks the authored
  egg-storage-1/2, upgrade-coop and add-hen cells; station-title checks use
  `addHen`/`coop`/`storage['egg-storage']`; scythe station id is `scythe`.
- `game/features.test.ts`: base-only derivations, new upgrade gating (kitchen/
  coop/harvester behind their buildings, cold cellar behind its plot), order
  pool via `orderProductsForState`, harvester bought from `upgrade-harvester`
  (not a hire pad), bakery baking without a bakery-upgrade track.
- `game/layout/tile-map.test.ts`: dirt list includes `path-trash-link`, scythe
  sits beside `upgrade-silo`, `PAD_TILES.cow`.
- `game/layout/path-network.test.ts` + `game/path-network-connectivity.test.ts`:
  automation list without harvester/cat, pad distances and the cow pad
  exception (far south-east corner, served from the nearest reachable dirt).
- `game/sim/sim-employees.test.ts`: activation test matches the track-only
  harvester rule.
- Biome auto-fixed formatting across 10 feature files.

## Next

- Nothing for L13. Optional polish (pre-existing, not from this pass):
  `EggTowerGame.tsx` (3×), `loan-panel.tsx` (1×) and `path-network.ts` (1×)
  exceed the cognitive-complexity rule on `HEAD` as well.

## Blockers / decisions needed

- None.

## Commands run + result

- `pnpm exec tsc --noEmit -p tsconfig.json` (apps/web) → clean, no output.
- `pnpm exec jest src/features/egg-tower --runInBand --coverage=false` →
  `Test Suites: 76 passed, 76 total; Tests: 619 passed, 619 total`.
- `pnpm exec biome check src/features/egg-tower` → exit 0, 5 pre-existing
  complexity warnings only (verified against `HEAD` via `git show`).
- `pnpm run map:egg-tower:check` → `up to date (88 cells · 10 dirt paths ·
  4040×4000 px)`.
- `pnpm run verify:egg-tower-models` → `Verified 34/34 GLBs`.

## Handoff

Wave 5 complete: typecheck, lint, unit suites, map parity and GLB verification
are all green on the migrated farm.
