# L12-ui

status: done

## Done

- Fixed all owned tsc errors (upgrade-list 9, automation-list 4, useStationTitleResolver 3, EggTowerGame.test 1).
- `upgrade-list.tsx`: renders the six `UPGRADE_ORDER` tracks (`kitchen`, `coldCellar`, `coop`, `silo`, `harvester`, `trash`) with new icons/labels/costs; `PlotList` now uses `state.upgrades.coop`, `getHenCapacity`, `getCoopEggCapacityForBuildings`, `add-hen`/`egg-storage-*` refund ids (removed `coop-0-quota`/`coop-0-storage`/quotaBank/storageBank).
- `automation-list.tsx`: icons for all 7 `AutomationId`s (`feeder`, `cat` added), renders the five hires + cat, omits harvester (machine, under upgrades); cat row marked decorative (no wage, cost-only progress, no requirement); handles optional requirement (`cat` has none).
- `useStationTitleResolver.ts`: maps all new station kinds/ids — well, dog-house, pier, request-truck, sleep, cow, cold-cellar, cattle-area, data-center-story, coop-hen→Add hen, egg/bread/milk-storage families, new upgrade/automation ids; removed coop-quota/coop-storage/dairy cases.
- `buildings-panel.tsx`: sections for coops (+egg storage tiers), cattle area (+milk storage tiers, `cattle-area` refund), bakery (+bread storage tiers when bakery built), extra buildings (cold cellar gated on barn/cold-cellar, well, dog house, pier), marketing, lamps, upgrades, data center; trash panel with level and units/capacity; all new refund ids wired.
- `GameHud.tsx`: added request-truck cooldown badge (`egg-tower-request-truck`) alongside existing marketing countdown; extracted `HudCountdownBadges` to stay under complexity limit. No removed ids referenced.
- `i18n/en.ts`: added/renamed all station, upgrade, automation, building, HUD, help strings; removed worker/market/irrigation/guardDog/bakery/dairy upgrade strings, queue ids, and dairy pad strings; kept stable reused keys (e.g. `buildings.marketing*`, `plots.storage`).
- `useAchievementTracker`: already used `FULL_CREW_ORDER` (5 roles incl. feeder); updated its test to require feeder and exclude cat/harvester.
- Tests updated: `automation-list.test.tsx`, `buildings-panel.test.tsx`, `GameHud.test.tsx` (request-truck cooldown), `EggTowerGame.test.tsx` (worker→kitchen), new `hooks/useStationTitleResolver.test.ts`.

## Next

- None in this lane.

## Blockers / decisions needed

- `useStationTitleResolver.ts`: `sleep` is not a `PurchaseStationKind`; resolver handles it by `station.id === 'sleep'` (fallback otherwise). If L02 adds a `sleep` kind, the branch can become a `case`.

## Commands run + result

- `pnpm --filter @maw/web exec tsc --noEmit -p tsconfig.json` → 0 errors in `components/`, `hooks/`, `i18n/` (remaining tsc errors are in other lanes' files: render/glb, game tests, etc.).
- `pnpm --filter @maw/web exec jest src/features/egg-tower/components src/features/egg-tower/hooks --runInBand --coverage=false` → 10 suites, 68 tests passed.
- `pnpm exec biome check <changed files>` → clean (0 errors/warnings).

## Handoff

- All owned files updated for L02 new ids and tested. Contributors should note other lanes' tsc errors remain outside this lane's ownership.
