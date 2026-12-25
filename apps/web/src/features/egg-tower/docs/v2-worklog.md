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

| Phase                         | Status | Notes                                                                                                      |
| ----------------------------- | ------ | ---------------------------------------------------------------------------------------------------------- |
| 0 prep                        | done   | plan + worklog written; WIP stashed; branch `feat/egg-tower-v2`                                            |
| 1 vertical slice — clock      | done   | clock module, day ledger, save v7, lighting palette                                                        |
| 1 vertical slice — world mesh | done   | surface map, atlas, merged island mesh, water plane; old slab + 8K ground bake deleted                     |
| 1 vertical slice — sky/sun    | done   | sky dome shader + stars, palette sun arc 30°, shadow fade                                                  |
| 1 vertical slice — camera     | done   | ortho follow centered, 4 yaw 90° eased snaps, zoom cells clamp, static shadow frustum                      |
| 1 vertical slice — input      | done   | grid picker, Q/E R/F wheel right-drag, overlay blocking, yaw-relative WASD                                 |
| 2 nav rollout                 | done   | unified `game/nav` cell grid + subgrid; worker/employees/cat + truck yield wired; old worker-path deleted  |
| 3 HUD rework                  | done   | top-left cash+expense, vertical rail, 3-event feed, canvas wheel + pause/speed, 6 status icons, auto-pause |
| 4 debug                       | done   | F3 dev menu + REDPILL nav permission quads from the unified grid                                           |
| 5 cleanup/docs                | done   | dead code removed; docs rewritten; final suite + biome + types green                                       |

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

**Next at session 3 end:** Phase 3 HUD.

## 2026-12-25 — session 4 (Phase 3 HUD rework)

**Status:** Phase 3 complete.

**Done:**

- `stores/clock-controls.ts` (+test): transient pause + 1x/2x/3x speed + overlay auto-pause (restores prior speed).
- `EggTowerScene` pump skips sim/animation when paused or auto-paused and multiplies `deltaSeconds` by speed.
- HUD regions (`components/hud/`): `HudTopLeft` (cash + daily expense, red only on net burn), `HudStatusIcons` (six conditional icons + pure `deriveStatusFlags`), `HudEventFeed` (3-entry transient ring buffer + `eventToFeedEntry`), `HudDayWheel` (canvas radial wheel), `HudPlayControls` (pause + speeds). `GameHud.tsx` rewritten to compose the regions.
- Top-right rail reordered per spec (`GameInfoOverlays` order unchanged: Loans, Buildings, Employees, Stats, Audio, Help + Fullscreen / Restart buttons); panel titles renamed in i18n (Buildings, Employees, Stats, Audio).
- Shell wiring: feed pushed from `SimulationEvent`s, overlay auto-pause, modal auto-pause, fullscreen key moved `F` → `G`.
- i18n keys added under `hud.feed.*`, `hud.status.*`, play-control labels, day-wheel/cash/expense tooltips.
- Tests: rewrote `GameHud.test.tsx`; added `HudStatusIcons.test.ts`, `HudEventFeed.test.ts`, `clock-controls.test.ts`; updated two `EggTowerGame` cases for the new regions.

**Commands & results:**

- `pnpm --filter @maw/web run check-types` → clean.
- `pnpm exec jest src/features/egg-tower` → 92 suites, 713 tests passed.
- Biome on touched files → clean (pre-existing complexity warnings in EggTowerGame/loan-panel untouched).

**Next at session 4 end:** Phase 4 debug.

## 2026-12-25 — session 5 (Phase 4 debug modes)

**Status:** Phase 4 complete.

**Done:**

- `render/debug/redpill-nav.ts` (+test): instanced permission quad layer from the unified nav grid — green walkable, amber driveable, blue swimmable, red blocked; rebuilt only when the permission signature changes. Wired into `render/debug-overlay.ts` (`navLayer`, synced with `redpill`).
- `components/DebugMenu.tsx` (+test): hidden `F3` developer menu with WIRED/REDPILL toggles, noon/midnight/auto time override, and 1×/2×/3× speed; wired into `EggTowerGame` via `applyCheatCode` + direct time-override state patch.
- `debug.menuTitle` / `debug.close` / `debug.timeAuto` i18n keys added.

**Commands & results:**

- `pnpm --filter @maw/web run check-types` → clean.
- `pnpm exec jest src/features/egg-tower` → 94 suites, 717 tests passed.
- Biome on touched files → clean (pre-existing EggTowerGame complexity warnings only).

**Next at session 5 end:** Phase 5 cleanup + docs.

## 2026-12-25 — session 6 (Phase 5 cleanup + docs)

**Status:** Phase 5 complete — v2 rework phases 0–5 done.

**Done:**

- Removed unused `groundRect` helper from `render/camera/follow-camera.ts` and
  the retired island palette colours from `render/core/materials.ts`.
- Rewrote docs for v2: `architecture.md` (clock/world/nav modules, v2 camera,
  static shadow frustum, sky/terrain pipeline), `gameplay.md` (120 s clock,
  0.25/0.5/0.75 phases, night window, controls, cheats), `ui.md` (five HUD
  regions), `state.md` (save v7 + clock/ledger fields, transient playback),
  `map.md` (surface matrix), `economy.md` / `buildings.md` (120 s day, 60 s
  half-day), `README.md` (new controls + plan/worklog links).
- Biome/type/test sweep across the feature.

**Commands & results:**

- `pnpm --filter @maw/web run check-types` → clean.
- `pnpm exec jest src/features/egg-tower` → 94 suites, 717 tests passed.
- `pnpm exec biome check src/features/egg-tower` → 0 errors, 6 pre-existing
  complexity warnings (EggTowerGame, loan-panel, path-network, persistence).

**Open (not blocking):**

- Manual browser FPS check at 60/144 Hz + zoom extremes with 8 lamp point lights
  (fallback to additive halos if needed) still to run on
  `local.themostannoyingwebsite.com`.
- Untracked `systemrefactor` notes file left in the feature folder (user's
  original spec notes; can be deleted if not wanted).

## 2026-12-25 — session 7 (zoom feel)

**Status:** scroll zoom smoothed and made less aggressive.

**Done:**

- `render/camera/follow-camera.ts`: zoom now eases toward a clamped target
  (`zoomTarget`) at a frame-rate independent rate (`ZOOM_SMOOTH_SPEED = 9`),
  advanced each frame in `update()`. Added `zoomTargetCells()`; `zoomBy()`
  changes the target (no longer snaps), `setVisibleCells()` still snaps.
- `render/input/controls.ts`: wheel input normalised across `deltaMode`
  (pixel/line/page), clamped to ±240 px per event, and converted with a gentle
  exponential factor (`wheelZoomFactor`, ~6% per 100 px notch vs ~16% before).
  Keyboard zoom step 0.9/1.1 → 1.07 (also smoothed).
- Tests: added `zoomTargetCells` + zoom-easing coverage in
  `follow-camera.test.ts`; new `controls.test.ts` for `wheelZoomFactor`.

**Commands & results:**

- `pnpm --filter @maw/web run check-types` → clean.
- `pnpm exec jest src/features/egg-tower` → 95 suites, 722 tests passed.
- Biome on touched files → clean.

**Commands & results (continued):**

- Production build `ALLOW_LOCALES_FALLBACK=true pnpm run build` → succeeded
  (all routes compiled, including `/[locale]/games/egg-tower`).

**Next:** manual browser FPS check at 60/144 Hz + zoom extremes (still open).

## 2026-12-25 — session 8 (wind sway + REDPILL player path)

**Status:** remaining v2 plan items finished; user confirmed FPS is fine.

**Done:**

- `render/world/wind.ts` (+test): shared wind uniforms + `applyWindSway` vertex
  shader injection (height-weight sway, per-instance phase from
  `instanceMatrix`, `customProgramCacheKey`), driven from `next.elapsed` in
  `render/scene.ts`.
- `render/models/environment.ts`: forest belts now 3 `InstancedMesh`es per side
  (trunk/crown/light crown) instead of ~180 individual meshes, crowns get the
  wind sway.
- `render/debug-overlay.ts`: REDPILL now also draws the player's active
  click-path (segments + waypoints) alongside employees.
- Tests: `wind.test.ts`; forest instancing case in `environment.test.ts`;
  player-path case in `debug-overlay.test.ts`.

**Commands & results:**

- `pnpm --filter @maw/web run check-types` → clean.
- `pnpm exec jest src/features/egg-tower` → 96 suites, 727 tests passed.
- Biome on touched files → clean.
- User confirmed in-game FPS is fine.

## 2026-12-25 — session 9 (e2e verify, island wall fix, housekeeping, docs)

**Status:** e2e verified; island slab wall bug fixed; housekeeping done.

**Done:**

- Fixed the floating island: `render/world/island.ts` side-wall quads were wound
  backwards (geometric normal opposite the declared outward normal), so every
  wall was backface-culled and the 2-unit slab was invisible. Reordered corners
  for all four directions; added a winding regression test in `island.test.ts`
  (triangle face normal must agree with the declared vertex normal).
- `render/world/water.ts`: water level moved from `-0.4` (which hid 1.6 of the
  2-unit wall) to `-(ISLAND_HEIGHT + 0.35)` so the whole slab floats above the
  sea.
- `render/models/environment.ts`: forest belts now derive their grid from
  `surfaceMap.bounds` (trunk rows inset from the rim, stopping before the farm
  fence) instead of hardcoded coordinates that left trees standing on water;
  added a test that every trunk lies inside the island footprint.
- Verified Playwright e2e `e2e/tests/egg-tower.spec.ts` against the dev server at
  `https://localhost:3000` → 1 passed (16.6s). Screenshots confirmed the slab
  wall and surrounding water render.
- Housekeeping: dropped the stale pre-v2 WIP stash (`egg-tower isometric island
  WIP`); the untracked `systemrefactor` notes file was already gone. Pre-existing
  Biome complexity warnings left untouched.
- Docs: `architecture.md` updated for outward-wound island walls, water at the
  island base, instanced forest + wind sway, and REDPILL player path;
  `gameplay.md` redpill line updated.

**Commands & results:**

- `pnpm run check-types` → clean.
- `pnpm exec jest src/features/egg-tower` → 96 suites, 729+ tests passed.
- `pnpm exec playwright test e2e/tests/egg-tower.spec.ts` → 1 passed.
- Biome on touched files → clean (foreground complexity warning resolved by
  splitting the forest grid helpers).

## 2026-12-25 — session 10 (per-surface island walls)

**Status:** island under-faces now match their surface type.

**Done:**

- `render/world/atlas.ts`: atlas expanded to 6×3 = 18 tiles — 6 surface tops,
  6 per-surface lip bands (`lip_*`), and 6 per-surface cross-section base tiles
  (`base_*`). Each surface has its own wall profile (grass → turf lip over
  rooty soil; dirt → packed earth; rocky path → stone-strewn edge; sidewalk →
  concrete edge over gravel; road → asphalt edge over gravel; water → wet edge
  over sand), all finishing with the shared rock seam + deep dirt base.
  Replaced `detailUV` with `sideUV(surface)` returning `{ lip, base }`.
- `render/world/island.ts`: `addSideWall` takes the cell's own surface type and
  picks its lip/base UVs, so perimeter walls reflect what sits above them.
- Tests: `island.test.ts` asserts 18 distinct atlas tiles and that every
  side-wall vertex UV falls inside a per-surface wall tile.

## 2026-12-25 — session 11 (wheel SVG, slower day, FPS position)

**Done:**

- `DAY_LENGTH_SECONDS` 120 → **240** (4 min/day, ~60 s per quarter). Ripple:
  payroll/dawn rollover every 240 s, `HALF_DAY_SECONDS` = 120 s request-truck
  cooldown, night window/day pacing; marketing stays a fixed 60 s timer, egg
  rot 120 s. Updated `dayNightHelp` i18n + economy/buildings/gameplay docs.
- `HudDayWheel` rewritten from canvas to **inline SVG**: a fixed upper-half
  window (`clipPath`) over a 24 h dial (four 90° arcs + sun/moon glyphs kept
  upright via counter-rotation) rotated by CSS `transform: rotate(...)` with a
  140 ms transition; exported pure `getWheelAngleDegrees`. Added
  `HudDayWheel.test.tsx` (noon 0°, dusk -90°, midnight 180°, dawn 90°, dial
  rotation + counter-rotation).
- `DebugFps` moved from bottom-left to **top-right** (`top-3 right-3`, above the
  overlay rail).
- Fixed a clock-dependent test that raced the dawn rollover (`simulation.test.ts`
  now steps `DAY_LENGTH_SECONDS + 0.2`).

**Commands & results:**

- `pnpm run check-types` → clean.
- `pnpm exec jest src/features/egg-tower` → 96 suites, 731 tests passing.
- Live screenshots verified: SVG half-window wheel (day sun + midnight moon at
  pointer), FPS chip top-right with REDPILL on.

## 2026-12-25 — session 12 (wheel bottom, drop clock, halo shadow)

**Done:**

- `HudDayWheel`: dropped the clock text under the wheel (time stays in the
  tooltip); the SVG is now cropped to the upper half (`height = SIZE/2`) with a
  semicircular backing, and the bottom-centre group sits outside the padded HUD
  box at `bottom-0` so the flat edge rests flush on the frame bottom.
- Lamp halo shadow bug: `render/scene.ts` called `enableShadows(world.scene)`
  after building the scene, blanket-forcing `castShadow = true` on every mesh
  and overriding the halo's (and sprites'/water/pond-life/plants') deliberate
  `false`. Removed the blanket pass (and `enableShadows` from `render/core/mesh.ts`);
  builders already default `castShadow = true` where wanted. Lamp halo/head
  explicitly never cast or receive shadows; added a lamps test.
- Docs updated (`architecture.md` wheel note, this worklog).

## 2026-12-25 — session 13 (housekeeping + complexity cleanup)

**Done:**

- Deleted the stale previous-pass docs: `docs/changelog.md` (57-line checklist
  from the old content pass) and `docs/work-log.md` + `docs/work-logs/*`
  (old lane board, superseded by this worklog). Updated `README.md`,
  `architecture.md`, and marked `v2-plan.md` status complete.
- Cleared all 6 pre-existing Biome cognitive-complexity warnings so
  `biome check src/features/egg-tower` is clean (0 errors, 0 warnings):
  - `game/persistence.ts`: extracted `readCheats` / `readClock`.
  - `game/layout/path-network.ts`: extracted `canStepTo`.
  - `components/overlays/loan-panel.tsx`: extracted `LoanStatusBadge`,
    `LoanMilestones`, `LoanRepayActions`.
  - `components/EggTowerGame.tsx`: extracted `cheat-feedback.ts`
    (`getCheatFeedback`), `event-announcements.ts` (`getAnnouncementForEvents`),
    `pad-sfx.ts` (`syncPadLoop`), `hooks/useFullscreenHotkey.ts`,
    `hooks/useHudSync.ts`, and the rendered frame into `components/GameFrame.tsx`.
- Added tests for the new pure helpers (`cheat-feedback`, `event-announcements`,
  `pad-sfx`).

## 2026-12-25 — session 14 (mute toggle into audio drawer)

**Done:**

- Removed the standalone mute button from the top-right overlay rail; the
  mute/unmute toggle now lives inside the Audio drawer (`SoundPanel`, driven by
  the existing `soundEnabled` / `onToggleSound` props). Threaded the props
  through `GameInfoPanel` / `GameSidePanel` and extended `SoundPanelProps`.
- Added `sound-panel.test.tsx` (toggle visibility, muted state, handler call).
