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

| Phase                         | Status | Notes                                                                                  |
| ----------------------------- | ------ | -------------------------------------------------------------------------------------- |
| 0 prep                        | done   | plan + worklog written; WIP stashed; branch `feat/egg-tower-v2`                        |
| 1 vertical slice — clock      | done   | clock module, day ledger, save v7, lighting palette                                    |
| 1 vertical slice — world mesh | done   | surface map, atlas, merged island mesh, water plane; old slab + 8K ground bake deleted |
| 1 vertical slice — sky/sun    | todo   | sky dome shader, stars, sun arc wired                                                  |
| 1 vertical slice — camera     | todo   | yaw snap, zoom, center follow                                                          |
| 1 vertical slice — input      | todo   | picker, keys/wheel, overlay blocking                                                   |
| 2 nav rollout                 | todo   | unified nav                                                                            |
| 3 HUD rework                  | todo   | new regions                                                                            |
| 4 debug                       | todo   | dev menu, redpill from nav                                                             |
| 5 cleanup/docs                | todo   | delete dead code, rewrite docs                                                         |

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

- Phase 1: sky dome shader + stars (E23), then camera yaw/zoom/center (D19–D21 + D22), then input layer (C14–C17, C12, C15).

**Commands & results:**

- `pnpm --filter @maw/web run check-types` → clean.
- `pnpm exec jest src/features/egg-tower` → 88 suites, 712 tests passed.

**Blockers:** none.

**Open questions / decisions taken:**

- Phase re-anchored per answer B10; existing phase tests updated to new boundaries (dawn .25, noon .5, dusk .75, midnight 0).
- Payroll now charges at the dawn rollover (same once-per-120 s cadence, driven by the clock instead of a parallel timer).
- Day 1 starts at dawn (`timeOfDay = 0.25`).
