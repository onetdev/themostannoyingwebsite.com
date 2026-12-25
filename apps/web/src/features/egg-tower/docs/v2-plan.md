# Egg Tower v2 — Implementation Plan

Status: historical plan, complete (all phases landed). Day length and later
follow-up decisions (e.g. 240 s day) live in the current docs, not here.
Worklog: [`v2-worklog.md`](v2-worklog.md).
Decisions locked 2026-12-25 (questionnaire answer key recorded in worklog D1).

Goal: rework the World, Lighting & Core Systems of Egg Tower for **high FPS**,
**lean/readable code**, and **aggressive deletion** of superseded systems.
Existing gameplay content (buildings, employees, goods, loans, truck, animals,
pond, weasels, audio, GLB models) stays; sim/economy/audio/GLB are the good
core to keep.

---

## 1. Locked decisions (answer key)

| #   | Topic           | Decision                                                                                                                                                                                  |
| --- | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | Renderer        | Imperative `three` only. No R3F/drei/csg/a11y. ADR 49 baseline: toon shading, PCF soft shadows ≤2048, fog, ACES, DPR ≤ 2, no post-processing.                                             |
| A2  | Codebase        | Greenfield `v2` layers alongside old code; delete replaced modules when parity lands. Keep sim/economy/employees/audio/GLB.                                                               |
| A3  | Content         | Keep all gameplay systems.                                                                                                                                                                |
| A4  | Static geometry | Merge only the terrain/island mesh; buildings/NPCs/vehicles stay dynamic scene objects; repeated props instanced; trees sway in wind.                                                     |
| A5  | WIP tree        | Stash pre-existing staged isometric/island WIP; keep `game/layout/spatial.ts` changes if still needed (they are currently in the stash; re-apply selectively later if required).          |
| B6  | Coordinates     | Hybrid: map/nav authored in integer grid cells; actors use continuous world coords; `gridToWorld` / `worldToGrid` helpers. 1 cell = 1 world unit.                                         |
| B7  | Clock           | Normalized `timeOfDay` 0..1 (0 midnight, .25 dawn, .5 noon, .75 dusk); keep integer `day` counter; keep monotonic `elapsed` for animations/stat history.                                  |
| B8  | Day length      | 120 s per in-game day at plan time; superseded by 240 s (`DAY_LENGTH_SECONDS = 240`).                                                                                                     |
| B9  | Playback        | Pause + 1x/2x/3x speed, transient runtime only (not saved). Fixed substeps (`MAX_STEP_SECONDS`).                                                                                          |
| B10 | Phase map       | Re-anchor to spec: dawn .25, noon .5, dusk .75, midnight 0.                                                                                                                               |
| C11 | Yaw             | 4 orientations, initial diagonal isometric look (yaw −π/4), Q/E and right-drag step ±90°.                                                                                                 |
| C12 | Keys            | Q/E rotate, R/F + PgUp/PgDn zoom, WASD/arrows move, G fullscreen (button too).                                                                                                            |
| C13 | Controller      | Deferred; Webpad adapter later behind `GameInput`.                                                                                                                                        |
| C14 | Pads            | Keep proximity dwell. Clicking a pad pathfinds the worker to it so arrival starts dwell. Pathfinding works regardless.                                                                    |
| C15 | Input block     | Any open drawer/modal blocks canvas pointer/wheel/movement keys; Esc closes.                                                                                                              |
| C16 | Picking         | Grid math: ray→ground plane→cell lookup. No mesh raycasting.                                                                                                                              |
| C17 | Bad click       | BFS nearest walkable cell within radius 4; ignore if none.                                                                                                                                |
| C18 | Movement        | Continuous steering + collision for WASD; A* waypoints for click-to-move.                                                                                                                 |
| D19 | Camera framing  | Always center on player; drop farm-bounds clamp (`camera-fit.ts`).                                                                                                                        |
| D20 | Zoom            | World-space frustum height in "cells visible". Start ~14 cells across on 16:9; clamp 6 cells (in) to island footprint + 20% (out). Responsive to aspect.                                  |
| D21 | Yaw anim        | Eased 90° snap ~0.3 s; orbit radius fixed; zoom changes frustum only.                                                                                                                     |
| D22 | Shadow frustum  | Static frustum sized for max zoom-out covering the whole island; refit only on zoom/map change.                                                                                           |
| E23 | Sky             | Inverted dome with gradient shader (elevation stops) + procedural star hash fading in at night. No textures.                                                                              |
| E24 | Sun             | East→west arc, 30° tilt off zenith, below horizon at night; sun direction pure function of `timeOfDay`.                                                                                   |
| E25 | Shadow fade     | `castShadow` always true; fade `shadow.intensity` and sun intensity 1→0 across day↔night.                                                                                                 |
| E26 | Night fill      | Readable cool-blue moonlight floor (hemisphere/ambient), lamps warm accents.                                                                                                              |
| E27 | Lamps           | Keep real `PointLight`s (max 8, no shadows) so walking through light pools reads right. Fallback to additive halos if measured expensive.                                                 |
| F28 | Map data        | One authored surface cell map (sparse keyed cells) + overlay rects; world mesh, nav and debug all read it.                                                                                |
| F29 | Permissions     | Per-cell flags derived from surface + overlays (walkable / driveable / swimmable / blocked). Customer pavement stays customers-only, road driveable-only.                                 |
| F30 | Island mesh     | Single merged `BufferGeometry`: top faces with atlas UVs, side walls on perimeter cells, height 2, built once.                                                                            |
| F31 | Edges           | Flat sides + lip band v1 (no rounded-corner geometry).                                                                                                                                    |
| F32 | Atlas           | Procedural seeded canvas atlas at startup (small tile per surface + side). No baked 8K ground texture.                                                                                    |
| F33 | Void            | One large water plane below island top (y≈−0.4). Pond becomes `water` cells in the surface map.                                                                                           |
| F34 | Props           | Merge statics by material / `InstancedMesh` for repeated trees & fences; keep existing GLB pipeline.                                                                                      |
| G35 | Collision       | Keep exact `ColliderBox`es for movement; derive blocked cells from colliders; one grid + one collider list from the same data.                                                            |
| G36 | Pathfinding     | Unified `game/nav/` cell A* (8-way, no corner cut) for worker/NPCs/swimmers; delete duplicate worker-path and render nav-grid adapters. Customers stay on fixed lane; road cars cosmetic. |
| G37 | Vehicles        | Pickup truck is the only dynamic vehicle conflict: yields on occupied next cell, and pushes trapped entity to nearest adjacent free cell.                                                 |
| H39 | HUD tech        | HTML/Tailwind overlay.                                                                                                                                                                    |
| H40 | HUD refresh     | ~10–12 Hz snapshot polling; CSS transitions for animated widgets.                                                                                                                         |
| H41 | Ledger          | `incomeToday` / `expenseToday` in sim, reset on day rollover; red only when expense > income; loans excluded.                                                                             |
| H42 | Top-right rail  | Vertical icon rail: Loans, Buildings, Employees, Stats, Audio, Fullscreen, Help, Restart.                                                                                                 |
| H43 | Event feed      | UI ring buffer of 3 most recent notable `SimulationEvent`s, not persisted.                                                                                                                |
| H44 | Day-night wheel | Canvas-drawn radial wheel, icons rotate with `timeOfDay`.                                                                                                                                 |
| H45 | Status icons    | Six conditional icons, bottom-right; definitions in §7.                                                                                                                                   |
| H46 | Pause/speed UI  | Controls near day-night wheel + keyboard shortcuts.                                                                                                                                       |
| H47 | Overlay pause   | Auto-pause while any drawer/modal is open; restore prior speed on close.                                                                                                                  |
| I48 | Billboards      | Keep mesh billboards (`depthTest:false`, high `renderOrder`) facing current camera yaw; update on yaw change.                                                                             |
| I49 | Pads            | 1×1 ground decals as today.                                                                                                                                                               |
| J50 | Debug trigger   | Existing cheat codes + hidden dev menu toggle (F3).                                                                                                                                       |
| J51 | WIRED           | Existing `material.wireframe` toggler.                                                                                                                                                    |
| J52 | REDPILL         | From unified nav grid: instanced permission quads, coordinate labels, path polylines.                                                                                                     |
| K53 | Budget          | DPR cap 2, one 2048 shadow map, no post-processing, merged/instanced statics, sky shader dome. Target < ~100 draw calls.                                                                  |
| K54 | GLB             | Keep authored GLB pipeline and Blender scripts.                                                                                                                                           |
| K55 | Audio           | Keep pre-rendered WebAudio SFX + Tone music untouched.                                                                                                                                    |
| K56 | Saves           | Break saves: bump version (7), discard v6 saves → fresh state.                                                                                                                            |
| K57 | Tests/docs      | Keep sim/economy tests; delete tests of removed modules; add tests for new pure modules; rewrite docs at freeze.                                                                          |
| K58 | Order           | Vertical slice first (clock + world + camera + input + sky/sun on existing sim), then nav, HUD, debug, cleanup.                                                                           |

Defaults adopted (from earlier message, no objections):

- Day rollover at dawn (0.25): crossing dawn increments `day` and resets the ledger; start state = day 1 at dawn. Sleep advances to dawn, increments day and resets ledger. Cloud/clock wrap at 0 midnight does NOT increment `day`.
- Status icon conditions: no wheat = laying hens & empty silo; queue full = waiting ≥ capacity; egg storage full = any coop at egg cap; truck parking = phase `parked` or `loading`; dairy full = milk storage at capacity; marketing = active, flash in last 20 %.
- Auto-pause is a separate runtime pause from manual pause; closing overlay restores prior speed.
- Tree wind = one vertex-shader sway uniform on instanced trees, no per-tree CPU work.
- `path_with_rocks` is exercised by a subset of authored dirt strips (field entrance / north link) plus rock detail in the atlas; remaining strips are `dirt`.

---

## 2. Target module shape

```
game/
  clock/          timeOfDay, day, elapsed, phase helpers, sun-direction-adjacent helpers
                  (pure; no render imports)
  world/          authored surface cell map + permissions derivation
  nav/            unified A* (8-way, no corner cut), nearest-walkable BFS, vehicle conflict
  economy/        day ledger helpers (income/expense accumulation)
  sim/            existing subsystems adapted to the new clock; unified path calls
render/
  scene.ts        composition + tick only
  world/          island mesh builder, procedural atlas, water plane, instanced props, wind sway
  sky/            gradient dome + stars shader, pure palette/sun-arc functions
  camera/         ortho follow rig with yaw snaps + zoom (§4)
  input/          ray→cell picker, pointer/wheel/key/canvas handlers
  debug/          wired + redpill
  glb/, models/, actors/, progress.ts, sync.ts, worker-outline.ts (kept, adapted)
components/       new HUD regions, overlays, canvas wheel, pause/speed controls
```

Removed once replaced: `render/core/camera-fit.ts`, `core/shadow-camera.ts`,
`core/camera.ts` (replaced), `core/world.ts` island slab + `ground-textures.ts`
logic, `render/actors/nav-grid.ts`, `render/debug-overlay.ts` (replaced),
`game/sim/worker-path.ts` (moved to unified nav), old HUD badges/drawer ids.

---

## 3. Clock & state contract

- `GameState` additions/changes:
  - `timeOfDay: number` [0, 1). Derived from elapsed progression; wraps at 1.
  - `day: number` starts at 1; increments when `timeOfDay` crosses 0.25.
  - `elapsed: number` stays (monotonic simulated seconds) for animations, explosion lifetime, stat history sample timestamps.
  - `accounting.incomeToday`, `accounting.expenseToday` (reset at dawn rollover).
  - `clock` playback (paused / speed 1|2|3, autoPause) lives in a transient runtime store/handle, NOT in saved `GameState`.
- `DAWN=0.25`, `NOON=0.5`, `DUSK=0.75`, `MIDNIGHT=0`; night window = `[DUSK, 1) ∪ [0, DAWN)`; evening/sleep available if `timeOfDay >= DUSK` (or already night).
- `isNight(timeOfDay, override)`, `isEvening(...)`, `getPhase(timeOfDay, override)`, `getDayPhase(...)`, `secondsUntilDawn(...)`, `sleepToDawn(...)` all pure over `timeOfDay`.
- Cheat overrides pin `timeOfDay` to `midnight` (0) or `noon` (0.5).
- Sim step: `advanceClock(state, dt)` advances `elapsed`, `timeOfDay`; wraps/crosses handled in one helper that detects dawn crossing -> `day += 1`, ledger reset, emits `day-rolled`.
- Speed/pause: scene pump skips stepping when paused; speed multiplies real `dt` before fixed substep split; sim itself stays speed-agnostic.
- Day length constant `DAY_LENGTH_SECONDS = 120`; old `DAY_SECONDS = 60` replaced by the same single constant for payroll/marketing/cooldown windows where appropriate (timers in seconds stay seconds).
- Save: `EGG_TOWER_SAVE_VERSION = 7`, key `egg-tower-save-v7`, old saves discarded in `parseSavedState`; new fields read with validation.

---

## 4. Camera contract

- Orthographic follow rig, always centered on player (position = worker xz; no bounds clamp); frame-rate independent decay `1 - exp(-k dt)`.
- `yawIndex: 0..3`, base diagonal `-π/4`, snap target + eased transition (~0.3 s ease-out). Camera positioned on fixed orbit from focus, pitch fixed `atan(1/√2)`.
- Zoom = world frustum height (`viewHeight`), responsive scale for viewport:
  - derive from target horizontal cells on 16:9 (default ≈ 14 cells across);
  - clamps: min ≈ 6 cells visible; max = island footprint + 20 % margin;
  - `setZoom`, `zoomBy(delta)`, wheel/keyboard clamp.
- `groundRect()` equivalent and `groundPoint(ndc)` used by picking.
- Shadow frustum: static ortho box sized at max zoom centered at map midpoint (covers full island); refit helper only on zoom/resize.
- Billboards: current `BILLBOARD_YAW`/`BILLBOARD_PITCH` constants replaced with getters reading the camera yaw (or rebuilt on yaw snap).

---

## 5. World & nav contract

- `game/world/surface-map.ts`:
  - `SurfaceType = 'grass' | 'dirt' | 'path_with_rocks' | 'sidewalk' | 'road' | 'water'`.
  - Integer cell bounds derived from `FARM_MAP_TILE_EXTENTS` (floor/ceil).
  - Authored surface fills from existing tile descriptors: yard grass, south strips, pavement split, road, pond water (ellipse/rect currently rect 8×6), dirt path rects.
  - `surfaceAt(tx, tz)` sparse `Map<string, SurfaceType>`, default grass inside yard, void outside.
  - Permissions: `getCellPermissions(tx, tz, state)` → `{ walk, drive, swim, blocked }` from surface defaults + customer-only rules + building/fence/lamps/truck colliders + dynamic overlays. Exposed to sim nav + debug overlay + picker.
- `game/nav/`:
  - `findPath(start, goal, opts)` 8-way A* with corner-cut prevention; costs by permission/terrain (wheat field slow handled in worker sim as today).
  - `nearestWalkable(cell, radius, opts)` BFS ≤ radius 4.
  - `resolveVehicleConflict(vehicle, entities)` yield + push-to-free-cell.
  - Worker, employees, cat, chickens, ducks/fish, truck all call this module; delete old duplicate A* files/adapters.
- `render/world/`:
  - `atlas.ts`: seeded procedural canvas atlas (surface tiles + side dirt/rock + lip + variants).
  - `island.ts`: merged BufferGeometry from surface map: top quads with atlas UVs, perimeter vertical walls 2u (top at y=0, bottom at −2), lip band, one draw call. No rounding geometry v1.
  - `water-plane` large quad at y≈−0.4 outside/under island.
  - Instanced trees/fences; tree crown wind via one time uniform; other static props merged by material where cheap.
- Delete island slab/bevel code and the 2K–8K ground bake.

---

## 6. Sky & lighting contract

- `render/sky/palette.ts` (pure): `getSkyPalette(timeOfDay)` → top/horizon colours, fog colour, star strength, sun colour/intensity, shadow intensity, hemisphere/ambient (incl. moonlight floor).
- `render/sky/sky-dome.ts`: inverted sphere shader using palette + hash stars.
- `getSunDirection(timeOfDay)`: east→west, 30° tilt; below horizon at night.
- Apply to scene lights: directional (`castShadow=true` always, intensity + `shadow.intensity` faded), hemisphere, ambient; fog/clear color from palette.
- Lamps: keep up to 8 point lights (no shadow), intensity scaled by night strength; keep halo mesh.
- Verify frame-time with lamps on during Phase 1 measurement; if heavy, swap to additive halos (one-line decision, no API change).

---

## 7. HUD contract

- Top-left: cash (icon + `$N`), daily expense (icon + `$N`; neutral/amber normally, red when expense > income).
- Top-right vertical rail: Loans, Buildings, Employees, Stats, Audio, Fullscreen, Help, Restart (immediate for Fullscreen/Restart, drawers for others). Open drawer/modal blocks canvas input and auto-pauses; close restores prior speed.
- Bottom-left: last 3 notable events (feed from UI ring buffer; not saved).
- Bottom-center: canvas radial day-night wheel rotating with `timeOfDay`, with pause/play + 1x/2x/3x controls.
- Bottom-right conditional icons:
  - `no-wheat` (red): laying hens & silo empty;
  - `queue-full` (red): waiting ≥ capacity;
  - `egg-storage-full` (red): any coop egg count ≥ coop capacity;
  - `truck-parking` (green): truck phase `parked` or `loading`;
  - `dairy-full` (red): milk storage at capacity;
  - `marketing-active` (green; flashes last 20 %).
- Remove old top-center warning badges and old cash/loan/queue pills as superseded.
- HUD data: 10–12 Hz snapshot; new i18n keys under `eggTower.*` added to `i18n/en.ts`.

---

## 8. Debug contract

- Toggles: existing `WIRED`/`REDPILL` cheats + hidden dev menu (`F3`) with WIRED, REDPILL, clock override, speed.
- WIRED: `material.wireframe` (existing).
- REDPILL: permission quads (instanced, colour per walk/drive/swim/blocked), grid lines + per-cell `(x, z)` coordinate labels canvas plane, path polylines for worker + employees + NPC routes, optional shadow footprint.
- Built from `game/world` + `game/nav` so it reflects real permissions.

---

## 9. Phases & gates

Cheap gates first: `pnpm --filter @maw/web run check-types` → `pnpm --filter @maw/web exec biome check <changed files>` → targeted Jest → build/manual FPS.

- **Phase 0 — prep** (done in first turn): stash WIP, branch `feat/egg-tower-v2`, write plan + worklog.
- **Phase 1 — vertical slice**: clock module + sim adaptation (timeOfDay/day/elapsed, ledger stubs, save v7) → surface map + merged island mesh + atlas + water plane → sky dome/sun/moonlight/shadow fade → camera yaw/zoom/center → input layer (picking priority, keys, wheel, overlay blocking) → billboards follow dynamic yaw. Gate: types, clock/sun/picker tests, build, manual 60/144 Hz + zoom extremes.
- **Phase 2 — nav rollout**: unified nav A*, permissions, worker/employees/chickens/ducks/fish rewritten, truck conflict, delete old pathfinders/nav adapters. Gate: nav tests, path connectivity tests, types.
- **Phase 3 — HUD rework**: new regions, ledger UI, event feed, canvas wheel, pause/speed, status icons, auto-pause. Gate: component tests, i18n keys, build.
- **Phase 4 — debug modes**: dev menu, REDPILL from nav, WIRED verify. Gate: debug tests.
- **Phase 5 — cleanup & docs**: delete superseded files/tests, rewrite `docs/architecture.md`, `map.md`, `gameplay.md`, `ui.md`, update README; final full suite + lint + types.

Each phase ends with the worklog updated: Done / Next / Decisions / Commands & results / Blockers.

---

## 10. File-level change inventory

Phase 1 (approx):

- add: `game/clock/clock.ts` (+ test), `game/clock/index.ts`; `game/world/surface-map.ts` (+ test); `game/world/index.ts`; `render/world/atlas.ts`, `render/world/island.ts`, `render/world/water.ts` (+ mesh test); `render/sky/palette.ts` (+ test), `render/sky/sky-dome.ts`, `render/sky/sun.ts`; `render/camera/follow-camera.ts` (+ tests); `render/input/picker.ts` (+ test), `render/input/controls.ts`.
- rewrite: `render/scene.ts` composition; `render/core/day-night.ts` → thin or deleted; `render/core/materials.ts` lighting apply; `hooks/useKeyboardMovement.ts` (yaw getter); `components/EggTowerScene.tsx` pump (speed/pause, input handlers).
- adapt: `game/types.ts` (timeOfDay, day, accounting), `game/sim/sim-tick.ts` clock advance, `day-cycle.ts` thin re-export/deleted, call sites in `sim-customers.ts`, `weasels.ts`, `sim-kitchen.ts`, `stations.ts`, `cheats.ts`, `persistence.ts` (v7), `create-state.ts`, `render/**` `.elapsed` call sites stay (monotonic) except day-cycle consumers.
- delete: `render/core/camera-fit.ts` (+test), `render/core/shadow-camera.ts` (+test), `render/core/camera.ts` (+ camera-stability/camera-fit tests), `render/core/world.ts` old slab, `render/models/ground-textures.ts` (+test), `render/models/island.test.ts` rewritten for new island.

Phase 2:

- add: `game/nav/path.ts`, `game/nav/nearest.ts`, `game/nav/vehicle.ts` (+ tests); `render/actors/*` adapters simplified.
- delete/rewrite: `game/sim/worker-path.ts`, `render/actors/nav-grid.ts`, `chicken-nav.ts`, `pond-nav.ts` thin adapters; truck conflict hook in `game/sim/sim-truck.ts`.

Phase 3:

- rewrite: `components/GameHud.tsx`, `GameSidePanel.tsx` (rail), `GameInfoOverlays.tsx` (`OVERLAY_PANELS` order/ids); add `components/hud/` subcomponents (cash, status icons, event feed, day-wheel canvas, play controls), `stores` or ref for runtime clock controls; `i18n/en.ts` keys.

Phase 4:

- rewrite: `render/debug-overlay.ts` → `render/debug/` (permissions/grid/labels/paths) + `components/DebugMenu` (F3).

Phase 5:

- delete dead modules/tests, docs rewrite, contracts updates.

---

## 11. Open defaults (no blocking questions; confirm verbally if wanted)

- `path_with_rocks`: used for field-entrance/north path strips; others `dirt`.
- Initial state starts at dawn day 1 (`timeOfDay = 0.25`, `day = 1`).
- `DAY_LENGTH_SECONDS = 120`; existing payroll tick, marketing duration, cooldowns converted to the new single day constant where they are "per day" and kept in seconds otherwise. (Payroll = once per 120 s day; request-truck cooldown = half day = 60 s; marketing = 60 s.)
- Event feed notable set: purchases, truck arrived/sold/departed, weasel raid, loan events, marketing, day rollover, customer exploded.
- Paused state freezes sim AND world animations driven by `elapsed`; camera glide/snap may finish or freeze together (simplest: skip the whole tick except render on pause; UI/CSS stays live).
