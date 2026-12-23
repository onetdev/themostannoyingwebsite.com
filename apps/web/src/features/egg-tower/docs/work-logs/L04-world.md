# L04-world

status: done

## Done

- `game/sim/sim-worker.ts`: wheat-field speed/eject rule in `moveWorker`
  (signature unchanged).
  - Counts tiles walked inside the 28×14 `wheatField` rect from its only open
    south edge (each tile inside halves speed: 50% → 25% → 12.5%).
  - When the step would move the worker into a position at ≤20% base speed
    (`depth >= 3`), the worker is ejected back onto the field's south edge
    (`z = wheatField.maxZ`), target/path cleared, `isMoving = false`.
  - Speed is clamped to the depth at the start of the step; `setWorkerTarget`
    path-planning still targets the resolved point (no signature change).
- `game/sim/collision.ts`:
  - `getActiveObstacles` gains an optional 5th `lamps` argument (default `[]`)
    and `resolveWorkerPositionForState` passes `state.lamps` through.
  - Built lamp posts (`lamps[i] === true`) add a 0.5×0.5 tile obstacle
    (`lamp-<i>`) centred on the post; unbuilt posts do not block.
  - Pier: pond footprint is carved around the 4×1 `TILE_PLACEMENTS.pier` rect
    only while `buildings.pierBuilt`; otherwise the pond blocks whole.
  - Bushes: static non-walkable 5×1 `bushes` obstacle.
  - Cattle area (`buildings.dairy.built`, the retained legacy field name) now
    requires `buildings.barnBuilt` before its fence runs block.
  - Well: 1×1 non-walkable obstacle once `buildings.wellBuilt`.
  - `targeting.ts` passes `state.lamps` to `getActiveObstacles` (same file, L04-owned call site).
  - Fixed `subtractRect` helper to carve the pier out of the pond footprint.
- `game/sim/day-cycle.ts`: added pure `MORNING_PHASE = 0.25`, `isEvening`
  (`phase >= NIGHT_START_PHASE`), `secondsUntilMorning`, and
  `sleepUntilMorning(elapsed, override?)` (advances `elapsed` to the next
  phase-0.25 morning, snaps to the cycle boundary; returns `elapsed` unchanged
  when a cheat-locked clock is active).
- `game/sim/sim-customers.ts`: added `dismissCustomerQueue(state)` which clears
  queued (`walking`/`waiting`) customers without a sale and keeps leaving
  customers; returns the dismissed count. No new customers at night still holds
  via the existing `isNight` gate.
- `game/sim/sim-tick.ts`:
  - `advanceRequestTruckCooldown(state, dt)` decrements
    `requestTruckCooldown` clamped at 0 every tick.
  - `sleepThroughNight(state)` helper (evening-only via `isEvening`, calls
    `sleepUntilMorning` + `dismissCustomerQueue`); exposed for the UI/sleep pad,
    which remains deferred (no pad purchase wired here).
  - Replaced the hard-coded employee clone map with a loop over
    `Object.entries(employees)` so the new `feeder`/`cat` employee records
    compile cleanly without changing step ordering.
- Tests updated/added:
  - `simulation.test.ts`: migrated stale fixtures (`upgrade-worker` pads → real
    new pads `upgrade-trash`, `upgrade-kitchen`; `upgrade-silo` collides with
    the `silo` station at the same tile so those purchase-bank tests use
    `upgrade-trash`; coop `quotaLevel`/`storageLevel` → `upgrades.coop` +
    `getCoopEggCapacityForBuildings`; `coop-0-hen` → `add-hen`;
    `egg-storage-1`; datacenter story pad is now `datacenter-story`; specialty
    trash fixture upgraded to level-3 bin so the 12 spoiled goods fit; employee
    clone key list includes `cat`/`feeder`). Added tests for wheat-field speed
    halving, eject at ≤20%, request-truck cooldown clamp, and evening-only
    sleep wiring.
  - `collision.test.ts`: added tests for lamp centre-50% (built only), pier
    walkable only while built, static bushes obstacle, well built-only, and
    cattle fence requiring barn.
  - `day-cycle.test.ts`: added tests for `isEvening`, `sleepUntilMorning`,
    `secondsUntilMorning`.
  - `sim-customers.test.ts`: added `dismissCustomerQueue` coverage.

## Next

- No follow-up needed in L04-owned files.
- Cross-lane note (not blocking L04): `sim-employees.ts` still calls
  `getActiveObstacles` with 4 args, so employees' pathfinding does not route
  around built lamp centres/bushes/well (hard collision still applies to the
  worker via `resolveWorkerPositionForState`). L06 should pass `state.lamps`
  when it next touches `sim-employees.ts` (I reverted that one-line change to
  stay in my lane).
- Persistence/UI lanes: the sleep pad station/action (`sleepThroughNight`),
  request-truck cooldown display and wheat-field speed HUD feedback are
  available from `sim-tick.ts` / `day-cycle.ts` for wiring.

## Blockers / decisions needed

- None.

## Commands run + result

- `pnpm --filter @maw/web exec jest src/features/egg-tower/game/sim/collision.test.ts src/features/egg-tower/game/sim/day-cycle.test.ts src/features/egg-tower/game/sim/sim-customers.test.ts src/features/egg-tower/game/sim/simulation.test.ts --runInBand --coverage=false`
  → `Test Suites: 4 passed, 4 total; Tests: 116 passed, 116 total`.
- `cd apps/web && pnpm exec biome check` on the 5 source files + 4 test files +
  `targeting.ts` → `Checked 10 files in 54ms. No fixes applied.`
- `cd apps/web && pnpm exec tsc --noEmit -p tsconfig.json`
  → no errors in L04-owned files (remaining egg-tower errors are in other
  lanes' files: components, i18n, persistence, render, sim-employees/sim-kitchen
  tests).
- Baseline note: other lanes' suites currently fail on their own stale
  fixtures/unbuilt new pads (`map-layout.test.ts` bushes∩data-center overlap,
  `path-network.test.ts` feeder home off-dirt, `tile-map.test.ts` old pad ids,
  `debug-overlay.test.ts` old coop station kinds); none stem from L04 changes.

## Handoff

L04 world rules are implemented and verified: wheat-field speed halve + ≤20%
eject, lamp centre-50% / pier / bushes / well / barn-gated cattle collision,
pure evening + sleep-to-morning day-cycle helpers, queue dismissal helper,
per-tick request-truck cooldown clamp, and sleep helper wiring; owned suites
116/116 green, Biome clean, owned files typecheck.
