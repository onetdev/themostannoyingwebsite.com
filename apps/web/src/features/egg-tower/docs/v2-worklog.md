# Egg Tower v2 — Worklog

Running journal for the v2 rework. Plan: [`v2-plan.md`](v2-plan.md).
Read this + plan before resuming; append a dated entry after every work session
or interruption. Keep entries short: Status / Done / Next / Decisions /
Commands & results / Blockers.

## Decisions log

- D1 (2026-12-25): Questionnaire locked (A1–K58). See `v2-plan.md` §1.
- D2 (2026-12-25): WIP staged isometric/island edits stashed as
  `egg-tower isometric island WIP (pre-v2 rework)`; branch `feat/egg-tower-v2`
  created from `c44b4bc9`.

## Progress board

| Phase                         | Status | Notes                                                                                                     |
| ----------------------------- | ------ | --------------------------------------------------------------------------------------------------------- |
| 0 prep                        | done   | plan + worklog written; WIP stashed; branch `feat/egg-tower-v2`                                           |
| 1 vertical slice — clock      | done   | clock module, day ledger, save v7, lighting palette                                                       |
| 1 vertical slice — world mesh | done   | surface map, atlas, merged island mesh, water plane; old slab + 8K ground bake deleted                    |
| 1 vertical slice — sky/sun    | done   | sky dome shader + stars, palette sun arc 30°, shadow fade                                                 |
| 1 vertical slice — camera     | done   | ortho follow centered, 4 yaw 90° eased snaps, zoom cells clamp, static shadow frustum                     |
| 1 vertical slice — input      | done   | grid picker, Q/E R/F wheel right-drag, overlay blocking, yaw-relative WASD                                |
| 2 nav rollout                 | done   | unified `game/nav` cell grid + subgrid; worker/employees/cat + truck yield wired; old worker-path deleted |
| 3 HUD rework                  | todo   | new regions                                                                                               |
| 4 debug                       | todo   | dev menu, redpill from nav                                                                                |
| 5 cleanup/docs                | todo   | delete dead code, rewrite docs                                                                            |

## 2026-12-25 — session start

**Status:** Phase 0 complete, Phase 1 clock slice complete.

**Done:**

- Wrote `docs/v2-plan.md` and this worklog.
- Stashed pre-v2 staged WIP (`egg-tower isometric island WIP (pre-v2 rework)`), created branch `feat/egg-tower-v2`.
- New `game/clock/clock.ts` (+test): normalized `timeOfDay`, `day`, 120 s day, phase helpers (`getPhase`, `isNight`, `isEvening`, `secondsUntilNight/Dawn`, `advanceClock`, `sleepToDawn`, `getEffectiveTimeOfDay`).
- `GameState`: `timeOfDay`, `day`, version 7; `AccountingState`: dropped `timer`, added `incomeToday`/`expenseToday`; new `DayRolledEvent`.
- `game/sim/day-rollover.ts`: dawn rollover increments `day`, clears ledger, charges wages; `game/economy/ledger.ts`: `clearDayLedger`, `addIncome`, `addExpense`, `isNetBurn`. `applySaleProceeds` records income.
- Re-anchored phases (dawn .25, noon .5, dusk .75, midnight 0); `day-cycle.ts` deleted; `sim-customers`, `weasels`, `sim-tick`, `sleepThroughNight` use `timeOfDay`.
- `DAY_SECONDS` (60) replaced by `DAY_LENGTH_SECONDS` (120); `HALF_DAY_SECONDS` = 60 s.
- Save bumped to v7 / `egg-tower-save-v7`; persistence reads `timeOfDay`, `day`, new accounting ledger.
- `render/core/day-night.ts` rewritten as spec palette: sky top/horizon, sun arc with 30° tilt, `sunIntensity`, `shadowIntensity`, `starStrength`, fill. `materials.applyLighting` fades sun + `shadow.intensity`; `scene.ts` reads `next.timeOfDay`.
- `GameHud` day badge uses new clock API; audio director day-roll detection uses `next.day > prev.day`.

**Addendum (same session):**

- `game/world/surface-map.ts` (+test, 4 tests): sparse surface matrix (`grass`, `dirt`, `path_with_rocks`, `sidewalk`, `road`, `water`) built from the shared layout descriptors; `getBasePermissions`, `surfaceAt`, `isVoidCell`, cell/world helpers. `game/index.ts` exports `./world`.
- `render/world/atlas.ts`: procedural seeded atlas (8 slots: 6 surfaces + side strata + turf lip).
- `render/world/island.ts` (+test, 8 tests): merged indexed BufferGeometry from the surface matrix — per-cell top quads with atlas UVs, perimeter side walls (lip + strata) down to y=-2.
- `render/world/water.ts`: surrounding water plane at y=-0.4.
- `render/core/world.ts`: dropped old rounded island slab + extruded geometry; `geometries.island` now comes from `createIslandGeometry()`; added `surfaceMap`, `water`, `extraDisposers` to `FarmWorld`; `Materials.terrain`.
- `render/models/environment.ts`: builds terrain material (atlas + toon gradient), adds merged island mesh + water, replaces flat baked ground/pavement/road planes with a road-markings-only overlay (curbs, centre line, arrows, gate strip). Pond water now comes from terrain `water` cells; pond adds rim + reeds + lily pads only. Deleted `ground-textures.ts`, its test, and old `island.test.ts`.
- `environment.test.ts` rewritten for the merged terrain model (5 tests).

**Next:**

- Phase 1 wrap: manual production build + 60/144 Hz FPS sanity check, mark Phase 1 complete.
- Phase 2: unified `game/nav` (A*, permissions, vehicle conflict), wire worker/employees/chickens/ducks/fish, delete old pathfinders/nav adapters.
- Phase 3: HUD rework (top-left cash+expense ledger, vertical top-right rail, 3-event feed, canvas day-night wheel + pause/speed, bottom-right six status icons, auto-pause on overlay open).
- Phase 4: debug (F3 dev menu, REDPILL from nav grid).
- Phase 5: cleanup + docs rewrite.

**Commands & results:**

- `pnpm --filter @maw/web run check-types` → clean.
- `pnpm exec jest src/features/egg-tower` → 88 suites, 712 tests passed.

**Blockers:** none.

**Open questions / decisions taken:**

- Phase re-anchored per answer B10; existing phase tests updated to new boundaries (dawn .25, noon .5, dusk .75, midnight 0).
- Payroll now charges at the dawn rollover (same once-per-120 s cadence, driven by the clock instead of a parallel timer).
- Day 1 starts at dawn (`timeOfDay = 0.25`).

## 2026-12-25 — session 2 (sky, camera, input)

**Status:** Phase 1 vertical slice complete (pending manual browser FPS check).

**Done:**

- `render/sky/sky-dome.ts`: gradient shader dome + procedural hash stars, driven by `DayNightLighting.skyTop/skyHorizon/starStrength`; wired into `scene.ts` (follows camera, disposed).
- `render/camera/camera-state.ts`: shared camera yaw + billboard registry (`registerBillboard`, `registerYawFollower`, `setCameraYaw`) with `BASE_CAMERA_YAW = -π/4`.
- `render/camera/follow-camera.ts` (+test): orthographic follow camera, frame-rate independent decay, 4 discrete yaws with ~0.3 s eased snap, zoom as visible-cell span clamped 6 → island+20%, `groundPoint`/`groundRect`.
- `render/camera/shadow-frustum.ts` (+test): static frustum sized for whole island + caster height, applied from sun direction each frame.
- `render/input/picker.ts` (+test): ray→ground→cell, `resolvePick` priority pad → entity → ground → nearest walkable (BFS radius 4), `isCellWalkable`/`isCellBlocked` from live colliders.
- `render/input/controls.ts`: Q/E + right-drag 90° rotation, R/PageUp & F/PageDown + wheel zoom, gated by `isEnabled` (overlay blocking).
- `render/scene.ts`: uses v2 camera/shadow/picker/controls/sky; pointer pick runs `resolvePick`; `isInputBlocked` option forwarded from shell.
- Billboards: coop sign, customer order bubbles, sale popups, and progress bars register with the camera-yaw registry (bars via `registerYawFollower`).
- `hooks/useKeyboardMovement.ts`: screen-relative keys rotated by live `getCameraYaw()` on each read.
- Overlay blocking: `GameSidePanel` reports drawer open/close; `EggTowerGame` passes `isInputBlocked` (drawer or modal open) to the scene.
- Deleted old `render/core/camera.ts`, `camera-fit.ts`, `shadow-camera.ts` and their tests; updated `billboard-facing.test.ts` + `useKeyboardMovement.test.ts`.

**Commands & results:**

- `pnpm --filter @maw/web run check-types` → clean.
- `pnpm exec jest src/features/egg-tower` → 88 suites, 695 tests passed.
- Biome on touched files → clean.

**Blockers:** none.

**Open notes:**

- Manual browser FPS check (60/144 Hz, zoom extremes, 8 lamp point lights) not yet run; needs a dev/prod build on `local.themostannoyingwebsite.com`.
- `EggTowerGame.tsx` Biome complexity warnings are pre-existing and untouched.

## 2026-12-25 — session 3 (Phase 2 nav rollout)

**Status:** Phase 2 complete.

**Done:**

- `game/nav/nav.ts` (+test): unified cell permission grid (`buildNavGrid` → `NAV_WALK/DRIVE/SWIM` bits from surface + live colliders), 8-way A* with corner-cut prevention and cleanup-aware clearance (`planPath`), nearest matching cell BFS, `segmentClear`, `resolveVehicleConflict` (truck yields / entity pushed to free cell).
- `game/nav/subgrid.ts`: moved the old `render/actors/nav-grid.ts` fine-grained sub-cell navigator here (coop yard, pond ellipse) so there is one nav home; updated actor imports.
- `game/sim/targeting.ts` and `game/sim/sim-employees.ts` now plan via `planPath` on the unified grid (`WORKER_RADIUS` clearance); deleted `game/sim/worker-path.ts` and rewrote its test against the nav API.
- Pickup truck yields while an employee stands ahead of it in the arrival/departure lane (`truckPathOccupied` in `sim-truck.ts`); worker collider resolution still pushes the player out of the truck box. Added a yield/resume test.
- `render/input/picker.ts` now uses the unified nav grid (`resolvePickOnGrid`, `isCellWalkable`, `nearestWalkable`) instead of duplicating permission logic; picker test rewritten.
- Note: employees still prefer the authored dirt network (`planDirtPath` in `path-network.ts`) and fall back to nav walkable for cat/harvester — the dirt constraint is a surface rule, not a duplicate pathfinder.

**Commands & results:**

- `pnpm --filter @maw/web run check-types` → clean.
- `pnpm exec jest src/features/egg-tower` → 89 suites, 702 tests passed.
- Biome on touched files → clean.

**Next:**

- Phase 3: HUD rework (top-left cash+expense ledger, vertical top-right rail, bottom-left 3-event feed, bottom-centre canvas day-night wheel + pause/speed controls, bottom-right six status icons, auto-pause on overlay open).
- Phase 4: debug (F3 dev menu, REDPILL from nav grid).
- Phase 5: cleanup + docs rewrite; manual browser FPS check.
