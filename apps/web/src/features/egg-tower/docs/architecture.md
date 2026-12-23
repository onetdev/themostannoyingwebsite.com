# Egg Tower — Architecture

Technical reference for the `egg-tower` feature. Gameplay rules live in
[`gameplay.md`](gameplay.md), map content in [`map.md`](map.md), buildings in
[`buildings.md`](buildings.md), economy in [`economy.md`](economy.md),
automation in [`automation.md`](automation.md), save format in
[`state.md`](state.md), and UI/feedback in [`ui.md`](ui.md).

## Folder layout

```
egg-tower/
  index.ts                 public entry (EggTowerPage, EggTowerGame, shared types)
  types.ts                 public feature types (achievement event, i18n shape)
  i18n/en.ts               English UI strings
  README.md                brief overview + doc index
  docs/                    gameplay, map, buildings, economy, automation, state,
                           ui, architecture, changelog
  components/              React UI (page, game shell, HUD, drawers, dialogs, showcase)
    overlays/              one file per slide-over drawer panel + shared types
  hooks/                   React hooks (input, fullscreen, cheats, preload, titles, achievements)
  stores/                  Zustand stores (farm save + volume settings)
  utils/                   small framework-free helpers
  game/                    pure simulation, no React or WebGL imports
    index.ts               barrel: the only import path other layers need
    types.ts               GameState, events, stock and entity shapes
    cheats.ts              cheat code effects
    rng.ts                 deterministic PRNG
    persistence.ts         save parser (`parseSavedState`)
    station-registry.ts    station descriptors, positions and lookup
    stations.ts            station banking/completion, re-exports registry
    test-helpers.ts        shared simulation test fixtures
    config/                balance constants, layout, progression tables, derived stats
    layout/                1×1 tile grid helpers, authored tile map, off-grid ColliderBoxes, dirt path network
    economy/               money/loans/payroll helpers, generic goods stock helpers
    sim/                   simulation tick and subsystems
      simulation.ts        public stepSimulation entry
      sim-tick.ts          per-tick orchestrator (clones state, delegates)
      create-state.ts      fresh-farm state
      sim-worker.ts        worker movement and interactions
      sim-kitchen.ts       kitchen processing and operating costs
      sim-farm.ts          coop, wheat field, silo, cows/milk, cattle area
      sim-rot.ts           egg spoilage
      sim-customers.ts     customer spawn, queue and patience
      sim-sales.ts         selling to customers (worker or stand)
      sim-employees.ts     employee dispatch
      sim-truck.ts         pickup truck lifecycle
      weasels.ts           nocturnal weasel raids
      targeting.ts         click-to-move target and path planning
      collision.ts         obstacles and movement resolution
      worker-path.ts       grid A* pathfinding
      day-cycle.ts         day/night clock
      employees/           one route per hired role
  render/                  three.js scene and model builders
    scene.ts               scene composition and tick entry
    sync.ts                syncs scene views from simulation state
    debug-overlay.ts       redpill overlay
    core/                  world, materials, geometry, textures, camera, camera-fit,
                           shadow-camera, layouts, sprites, day-night
    glb/                   GLB loader, direct mount, state-driven bindings
    models/                runtime scaffolding and procedural prop builders
    actors/                animated actors (customers, employees, chickens, flights, coins, bubbles)
    showcase/              model showcase grid (layout, rows/fit, scene)
  audio/                   pre-rendered Web Audio SFX and Tone.js music
    sfx-definitions.ts     SFX event ids, constants, recipes, types
    sfx-render.ts          OfflineAudioContext bank renderer
    sfx-runtime.ts         EggTowerSfx runtime player + singleton `sfx`
    engine.ts              compatibility barrel re-exporting the three sfx modules
    music.ts               Tone.js offline music renderer + buffer player
    preload.ts             loading-screen orchestrator (SFX + music in parallel)
    director.ts            simulation-event → SFX mapping
  map/                     pure farm map document + SVG renderer
    map-document.ts        coordinate-derived map cells from game/layout
    map-svg.ts             100 px/tile SVG renderer used by the exporter
    map-document.test.ts   layout/source parity tests
  assets/                  generated map.svg (from scripts/egg-tower-map-export.ts)
```

## State flow

- `stores/egg-tower.ts` is the single source of truth for the farm save
  (`useEggTowerStore`). Components read from it; the 3D scene advances a
  transient snapshot per frame and commits throttled snapshots back.
- Persistence is Zustand `persist` + `localStorage`; only `parseSavedState` in
  `game/persistence.ts` reads raw saves, and the store calls it from `merge`
  and `migrate` on load. Invalid saves fall back to `createInitialState()`. See
  [`state.md`](state.md) for the payload format.
- The rolling one-hour stat history is sampled from the simulation clock
  (`game/stats-history.ts`) and packed by the store's `partialize` as a
  baseline plus per-minute increments.
- `stores/volume-settings.ts` persists music/SFX levels separately under
  `egg-tower-volume-settings-v1`.
- The simulation is pure and deterministic: `stepSimulation(state, input, dt,
  events)` clones and advances the state, returning the next snapshot. Rules
  must stay free of React/WebGL imports.
- `game/index.ts` is the barrel every layer imports from; folder moves inside
  `game/` should only touch that barrel and internal relative imports.

## Rendering

- `components/EggTowerScene.tsx` is the only `next/dynamic` boundary to three.js
  (`ssr: false`); `render/scene.ts` builds the renderer, lights, fog, camera and
  world, and exposes the tick loop.
- `render/sync.ts` maps simulation state to scene views each frame (models,
  actors, progress bars, labels). Every model family mounts authored GLBs under
  `public/assets/egg-tower/models/`; TS only supplies runtime scaffolding
  (actors, egg stacks, progress bars, smoke, sprites, wheat field) and
  placeholder slots for authored nodes.
- Building collision uses exact mesh-aligned `ColliderBox`es (`{ minX, maxX,
  minZ, maxZ }`) that do not need to align to the 1×1 tile grid.
- Fullscreen layout: the farm uses `MeshToonMaterial` banded shading, sun
  shadows (`PCFSoftShadowMap`), fog and `ACESFilmicToneMapping`; `day-night.ts`
  drives sky, sun and ambient colors from `elapsed` with no saved state and
  darkens unlit night areas, while individually purchased lamps light their
  zones.
- Camera: `core/camera.ts` owns a rigid follow rig (fixed pitch and offset, only
  translates). It exposes `groundRect()` — the ground rectangle under the
  viewport — which both the shadow fitter and the clamp consume.
  `core/camera-fit.ts` clamps the focus per axis so the view stays inside
  `FARM_BOUNDS` _where the viewport leaves slack_: a 16:9 view is ~38 units wide
  against a 28-unit farm, so the horizontal axis keeps following while the depth
  axis clamps. `keepWorkerVisible` then blends the focus back towards the worker
  whenever the clamp would push it past 85% of the half-viewport, so the player
  never leaves the screen at any aspect ratio. This intentionally allows a small,
  bounded amount of decor overscan at the fences.
- Shadow camera (`core/shadow-camera.ts`): the sun's orthographic frustum used to
  be a fixed 36×36 box at `target (0, 0, -2)`, smaller than the farm and far
  smaller than a wide viewport, so anything outside it skipped the shadow lookup
  entirely and shadows vanished at the map edges. It is now refitted every frame
  to the visible ground rectangle expanded along the light direction by the
  tallest caster (`SHADOW_CASTER_HEIGHT`), with the centre snapped to whole
  shadow texels to stop shimmer while the camera translates. Coverage of on-screen
  ground is 100% at every worker position, aspect ratio and time of day, at a
  texel size finer than a whole-map frustum would give.
- Ground: `ground-textures.ts` bakes grass and the dirt path union into one
  procedural canvas texture on the single ground mesh, avoiding per-patch
  z-fighting. The bake is 4K where the GPU allows and 2K on smaller hardware.
- Worker occlusion outline (`render/worker-outline.ts`): after the main scene
  render, two depth/stencil passes mark the worker's footprint in the stencil
  buffer and draw inflated back faces with a `GreaterDepth` test where the
  stencil is still 0. That paints a thin warm ring only where a building
  occludes the worker, with no post-processing chain. The renderer is created
  with `stencil: true`; the passes disable shadow updates and buffer clears,
  isolate the worker subtree, and restore all scene state afterwards.

## GLB model pipeline

- Authored models live under `public/assets/egg-tower/models/` (1 unit = 1
  world unit, +Z forward, origin at feet/base).
- `render/glb/gltf.ts` wraps `GLTFLoader`: caches prototypes, converts glTF
  `MeshStandardMaterial` to banded `MeshToonMaterial`, and hands out cloned
  instances with reference-counted disposal.
- `render/glb/glb-mount.ts` mounts a GLB directly under its runtime root and
  detaches it on variant changes/dispose; there is no procedural swap or
  fallback. `render/glb/glb-bindings.ts` picks variants from game state and
  re-parents runtime children onto named GLB anchor nodes (`coopSign`,
  `eggStack`, `coopProgress`, `rawEggStack`, `cookedEggStack`, `chimneySmoke`,
  `kitchenFire`, `kitchenProgress`, `kitchenZzz`, `standProgress`, `lid`,
  `carry`, `ovenGlow`) and rebinds authored animated nodes (figure rigs
  `figure`/`head`/`leftArm`/`rightArm`/`leftLeg`/`rightLeg`, the lit tower
  windows and `skyscraperAntenna-1` beacon, cows, milk cans, silo wheat
  sheaves, oven glow) so the runtime animations drive the authored geometry. The
  TS side only builds runtime scaffolding (chickens, egg stacks, progress bars,
  smoke puffs, zzz, the sign sprite, customer marks, the weasel burrow, the
  wheat field) and placeholder slots for authored nodes. A failed load leaves
  the slot empty.
- Cache busting: `GLB_MODEL_VERSION` in `render/glb/gltf.ts` is appended to
  every GLB URL; bump it whenever models are re-exported.
- Source of truth: `apps/web/assets-src/egg-tower/models.blend` holds one
  Blender scene per GLB (`coop-l1`, `worker`, ...). Objects are stored as
  `<scene>__<node name>` with an `egg_tower_node` property; the export script
  restores the node names, gives the glTF scene a `<name>-scene` label (so
  three's `GLTFLoader` does not rename the root) and writes the 34 GLBs
  (`coop-l1..l3`, `barn-l1..l3`, `tower-l1..l5`, `silo-l1..l3`,
  `dairy-l1..l3` (cattle-area models, current file name), `bakery`, `stand`,
  `trash`, `weasel`, `cow`, `wheat`, `worker`, `employee-l1..l5`, `harvester`,
  `customer-l1..l4`).
- Commands (from `apps/web`): `pnpm run models:seed` bootstraps `models.blend`
  from the GLBs on disk; `pnpm run models:export` exports every scene;
  `pnpm run verify:egg-tower-models` checks bounds, base/centering, root node,
  runtime node names and material names. The scripts embed their Blender
  Python scripts under `scripts/egg-tower-model-export/blender/`.
- New content added by the current map pass (pier, bushes, cat, feeder, etc.)
  needs its render/model entries added or mapped to existing GLBs — track in
  [`changelog.md`](changelog.md).

## Audio

- All audio is rendered once during `GameLoadingScreen` and replayed from
  `AudioBuffer`s; nothing is synthesized during gameplay unless a buffer is
  missing.
- SFX: `sfx-definitions.ts` holds the event union and compact tone/noise
  recipes; `sfx-render.ts` (`renderSfxBank`) renders three variants per event
  plus pad dwell/bank loops and the data-center hum; `sfx-runtime.ts` holds
  `EggTowerSfx` (`arm`, `preload`, `setPreloaded`, `play`, pad loops,
  `syncDataCenterHum`). `engine.ts` re-exports all three.
- Music: `music.ts` renders three Tone.js offline loops (`morning`, `bustle`,
  `night`) and loops them with a short crossfade; playback is independent of
  the day/night phase.
- `preload.ts` runs SFX and music in parallel, dedupes concurrent calls and
  broadcasts `{ stage, done, total }` progress to the loading screen.
- `director.ts` maps simulation events/deltas to SFX with throttling for
  ambient cues. Pond events add `duck-bought`, `fish-bought` and `fish-feed`
  (a single recipe with staggered crumb plops matching the visual cadence).

## Pond life

- `render/actors/nav-grid.ts` holds the shared grid A*, reachable-cell
  collection, line-of-sight simplification and seeded helpers; `chicken-nav.ts`
  is a coop-yard adapter over it and `pond-nav.ts` is the pond adapter
  (elliptical water domain, pier deck as an obstacle while built).
- `render/actors/duck-swim.ts` runs the duck's cruise → decelerate → rest →
  replan state machine with accel/decel; `fish-school.ts` idles and converges
  on crumb points; `render/models/pond-life.ts` owns the meshes, crumb arcs,
  splash-ring pool and the pier-end feed label.
- Feeding is a simulation proximity action (`game/sim/pond.ts`): standing on
  the pier-end spot spends one carried wheat after a dwell, sets a cooldown
  and emits `pond-fed`.

## Model showcase

`ModelShowcase.tsx` (`YOUSPINMEROUND`) mounts `render/showcase/showcase.ts`.
`showcase-models.ts` lists the 15 model families (`SHOWCASE_ROWS`) and holds
`fitModelInSlot`; every cell loads its GLB variant directly via
`getShowcaseVariantName`. `showcase-layout.ts` holds the pure 3-row
grid/scroll math.

## Farm map export

- The tile layout in `game/layout/tile-map.ts` and shared spatial descriptors in
  `game/layout/spatial.ts` / `game/layout/fences.ts` are the single source of
  truth for buildings, pads, paths, fences, gates and decor.
- `src/features/egg-tower/map/map-document.ts` turns those descriptors into a
  pure cell list (no coordinates of its own); `map-svg.ts` renders it at 100 px
  per tile.
- `scripts/egg-tower-map-export.ts` writes `assets/map.svg` with
  `pnpm --filter @maw/web run map:egg-tower` and verifies drift with
  `pnpm --filter @maw/web run map:egg-tower:check`.
- `map-document.test.ts` asserts the generated SVG equals the checked-in asset.

## Testing

- `pnpm --filter @maw/web exec jest src/features/egg-tower` runs the unit
  suites. Simulation tests share fixtures from `game/test-helpers.ts`
  (`stepMany`, `place`, `withBarn`, `buyStation`).
- `game/contracts.test.ts` guards content wiring: every upgrade/automation
  track has a pad tile, pad position and localized title, every showcase row
  variant has a GLB on disk, and coop pads sit on the west edge of their yard.
- `pnpm --filter @maw/web run verify:egg-tower-models` validates the GLB files.

## Checklist: adding a new upgrade track

1. Add the id to `UPGRADE_ORDER` and an entry to `UPGRADE_DEFINITIONS`
   (`game/config/progression.ts`).
2. Add a pad tile to `PAD_TILES` in `game/layout/tile-map.ts`; pads do not own
   dirt tiles (employees snap to the nearest authored dirt strip at runtime).
3. Add the localized title to `en.ts` under `station.upgrades`.
4. Use the track's derived stat in `getDerivedStats` (`game/config/stats.ts`)
   and in the relevant simulation subsystem.
5. If the track unlocks a physical prop, add a tile in `UPGRADE_PROP_TILES`
   (`game/layout/tile-map.ts`) and a builder/visibility entry in
   `render/models/upgrade-props.ts`.
6. Add gameplay coverage in `game/features.test.ts` or a sim test; the
   contracts test will flag a missing tile, position or title.
7. Run `check-types`, the egg-tower Jest suite and `biome check`.

## Checklist: adding a new automation role

1. Add the id to `AUTOMATION_ORDER` and `AUTOMATION_DEFINITIONS`
   (`game/config/progression.ts`).
2. Add the pad tile and `PURCHASE_PAD_POSITIONS` entry; add the localized
   title under `station.automation`.
3. Add the employee to `AutomationState`/`EmployeeState` (`game/types.ts`),
   `createEmployees`, the save readers in `game/persistence.ts`, and
   `employeesForState` in `game/sim/sim-tick.ts`.
4. Implement the route in `game/sim/employees/` and register it in
   `sim-employees.ts`.
5. Extend `render/actors/employees.ts` (or the GLB binding in
   `render/glb/glb-bindings.ts`) so the role is rendered.
6. Add or update the scene in `assets-src/egg-tower/models.blend` if the role
   has an authored model, run `pnpm run models:export`, bump
   `GLB_MODEL_VERSION`, and add any required nodes to the verifier contracts.
