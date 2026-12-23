# L06-automation

status: done

## Done

- `game/sim/sim-employees.ts`:
  - `createEmployees()` now creates `feeder` and `cat` employee records
    (L02's `AUTOMATION_ORDER`/`EmployeeId` already included them).
  - `EMPLOYEE_STEPS` wired to `stepFeeder` (`employees/feeder.ts`) and
    `stepCat` (`employees/cat.ts`); `updateEmployees` steps
    `SIMULATED_EMPLOYEE_ORDER` (hires + harvester machine).
  - New `isEmployeeActive()`: hires follow their `automation` flag; the
    harvester machine additionally requires `upgrades.harvester >= 2`
    (`HARVESTER_MIN_LEVEL`), so an old save with a stray
    `automation.harvester` flag but no bought level no longer runs the
    machine for free.
  - Route planning split into `planRoute()` by id: dirt-only for the crew,
    dirt-then-worker-grid for the harvester, worker-grid (whole walkable
    farm, like the player) for the cat.
  - `fireEmployee`: `returnEggsToCoop` now uses
    `getCoopEggCapacityForBuildings` (coop `storageLevel` was removed by
    L02); firing the feeder/cat no longer "returns" their symbolic/decor
    loads into stock (`STOCK_CARRYING_ROLES` guard), which had minted silo
    wheat and kitchen eggs out of nothing.
- `game/sim/employees/feeder.ts` (new): Caretaker route. Loop is
  `load-silo` → `feeder-deliver` (chicken gate via `getCoopFrontPoint`,
  cattle gate via `getDairyGatePoint`) → `feeder-chicken`/`feeder-cattle`
  pause → back to the silo, alternating yards. The load is symbolic: the
  silo is never debited (hens/cows already consume wheat straight from it
  in `sim-farm`) and no transfer events are emitted, so SFX/flight layers
  never read it as real production. Idles when no yard is built or the
  silo is empty.
- `game/sim/employees/cat.ts` (new): decorative roam over the walkable
  farm grid — random reachable goal, sit pause 1.5–4 s, 30% sprint legs;
  randomness comes from `nextRandomValue(state.rngState)` so routes replay
  deterministically. Never touches goods, stats or wages (wage $0 per L02).
- `game/sim/employees/harvester.ts`: `stepHarvester` parks (goal idle) when
  `upgrades.harvester < HARVESTER_MIN_LEVEL`; exported that constant.
- `render/actors/employees.ts`: `EmployeeViews.views` is now a partial
  record and `syncEmployees` skips missing views, so the render loop will
  not crash on `feeder`/`cat` until L09 authors their actor models
  (handoff below).
- Tests:
  - `sim/automation.test.ts`: harvester tests updated for the
    upgrade-track ownership (`upgrades.harvester: 2`); new tests for the
    parked-machine gate, the feeder gate loop (loads at silo, reaches both
    gates, silo stock untouched), parking with no yard/empty silo, cat
    payroll $0 / full-crew exclusion, deterministic cat roam bounds, cat
    sit→wander transition, no-mint firing of feeder/cat, and the expanded
    `automation`/`employees` key lists.
  - `sim/sim-employees.test.ts`: trash snap-distance expectation relaxed
    to `> 0.05` (the L01 `path-trash-link` spur now reaches within 0.1 of
    the bin; `hasReached` semantics unchanged); new suites for feeder/cat
    routing (cat lands on grass the crew cannot reach), employee
    activation gating, fixed crew capacity/speed, and cat dismissal reset.
  - `sim/simulation.test.ts` (L04-owned file, minimal fixture touch): the
    three harvester tests now set `upgrades.harvester: 2` alongside
    `automation.harvester: true`, since the machine is gated on its
    upgrade track. The remaining 9 failures in that file are pre-existing
    L04/L05 migration breakage (`upgrade-worker` pad, `quotaLevel`/
    `storageLevel`) and are left to their lanes.

## Next

- L09 (actors): author views for `feeder` (reuse `employee-l1` figure with
  a distinct colour per L00) and `cat` in
  `render/actors/employees.ts: createEmployeeViews()`; the guard added here
  keeps them invisible until then.
- L04 owns `sim-tick.ts`: `employeesForState` still clones the five legacy
  ids and drops `feeder`/`cat` positions between ticks — their state still
  works because `updateEmployees` mutates the same objects, but stepping
  must clone them once L04 lands (tsc error listed in the lane blockers).
- i18n (L12): `automation.feeder.*` / `automation.cat.*` message keys are
  still missing (EggTowerGame/automation-list tsc errors).

## Blockers / decisions needed

- Feeder load is symbolic by design (docs: "production logic independent");
  recorded here since it is an economy-visible decision.
- Unrelated pre-existing failures outside this lane (tsc shows ~40 errors
  in other lanes' files: `quotaLevel`/`storageLevel` in render + tests,
  `sim-kitchen.ts` using removed `DAY_SECONDS`/`FLOUR_CAPACITY` imports
  mid-edit by L05, `sim-tick.ts` employee clone, i18n keys) — left for
  their owning lanes (L04/L05/L08/L09/L12).

## Commands run + result

- `pnpm --filter @maw/web exec jest src/features/egg-tower/game/sim/automation.test.ts src/features/egg-tower/game/sim/sim-employees.test.ts --runInBand --coverage=false`
  → `Test Suites: 2 passed, 2 total; Tests: 29 passed, 29 total`
- `pnpm --filter @maw/web exec jest src/features/egg-tower/game/sim/simulation.test.ts --runInBand --coverage=false`
  → 3 harvester tests fixed by the fixture `upgrades.harvester: 2`; 9
  pre-existing failures remain for other lanes (`upgrade-worker` pad,
  `quotaLevel`/`storageLevel`).
- `pnpm exec tsc --noEmit -p tsconfig.json` → no errors in
  `sim/sim-employees.ts`, `sim/employees/*`, `render/actors/employees.ts`
  (remaining errors belong to other lanes, see blockers).
- `pnpm exec biome check` on the touched files → clean.

## Incident note

Lanes share this worktree. An accidental `git stash` at ~12:44 briefly
stashed all concurrent lane changes; the stash was re-applied immediately,
the newer concurrent `day-cycle.ts` restored on top, and the stash dropped
(`git diff stash@{0}` was empty before dropping except the intended
`day-cycle.ts` hand-merge). No work was lost; other lanes' editors did not
report errors in the window.

## Handoff

The two new roles run end-to-end in the sim. L09/L12 own their visible
actors and labels; L04 must extend the employee deep-clone in
`sim-tick.ts` once it starts editing that file.

Note: lanes share this worktree — avoid `git stash`/checkout here while
other lanes are editing.
