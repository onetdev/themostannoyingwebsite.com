# Egg Tower — Architecture

Technical reference for the `egg-tower` feature. Gameplay rules live in
[`gameplay.md`](gameplay.md), map content in [`map.md`](map.md), buildings in
[`buildings.md`](buildings.md), economy in [`economy.md`](economy.md),
automation in [`automation.md`](automation.md), save format in
[`state.md`](state.md), and UI/feedback in [`ui.md`](ui.md).

## Folder layout

```
egg-tower/
  index.ts                 public entry (EggTowerGame, shared types, i18n hook)
  types.ts                 public feature types (achievement event, i18n shape)
  i18n/en.ts               English UI strings (package-owned `eggTower` namespace)
  i18n/use-translations.ts typed `useTranslations()` accessor over use-intl
  README.md                brief overview + doc index
  docs/                    gameplay, map, buildings, economy, automation, state,
                           ui, architecture
  components/              React UI (game shell, HUD, drawers, dialogs)
    hud/                   top/bottom bars: cash/expense, top-bar actions/settings,
                           day wheel, play controls, event feed, status icons
    overlays/              drawer shell + shared pieces
      buildings/           Buildings drawer sections (farm cards, structures, lamps,
                           one-time purchases, tower)
      progress/            progress drawer parts (charts, funnels, fate bar, stat tiles)
  hooks/                   React hooks (input, fullscreen, cheats, preload, titles, achievements)
  stores/                  Zustand stores (farm save + volume settings)
  config/                  focused config modules (clock, economy, buildings, production, farm,
                           customers, truck, ufo, weasels, simulation, world, persistence, ui, render)
                           exported through the `#/config` barrel
  utils/                   small framework-free helpers
  game/                    pure simulation, no React or WebGL imports
    index.ts               barrel: the only import path other layers need
    types.ts               GameState, events, stock and entity shapes
    cheats.ts              cheat code effects
    goals.ts               progression goal ladder: status + manual claim
    rng.ts                 deterministic PRNG
    persistence.ts         barrel -> persistence/parse.ts (`parseSavedState`)
      persistence/         parse.ts + readers/{values,state,market,farm}.ts
    station-registry.ts    barrel -> stations/positions + stations/catalog/* + stations/lookup
      stations/            positions.ts, catalog/{shared,upgrades,storage,coop,
                           datacenter,buildings,campus,automation,index}.ts, lookup.ts
    stations.ts            station banking and purchase completion
    test-helpers.ts        shared simulation test fixtures
    clock/                 normalized timeOfDay clock, day counter, phases, sleep
    world/                 authored surface matrix (grass/dirt/path_with_rocks/sidewalk/road/water) + base permissions
    nav/                   unified cell nav grid (permissions, A*, nearest walkable, vehicle conflict) + subgrid actor navigator
    derived-stats.ts       formulas and derived stat helpers over config values
    loans.ts               loan offer table
    progression.ts         upgrade/automation tables and helpers
    layout/                1×1 tile grid helpers, authored tile map, off-grid ColliderBoxes, dirt path network
    economy/               money/loans/payroll helpers, day ledger, generic goods stock helpers
    sim/                   simulation tick and subsystems
      simulation.ts        public stepSimulation entry
      sim-tick.ts          per-tick orchestrator (clones state, delegates)
      create-state.ts      fresh-farm state
      sim-worker.ts        worker movement and interactions
      sim-kitchen.ts       kitchen processing and operating costs
      sim-cold-cellar.ts   cold-cellar dairy churn (cheese/butter)
      sim-farm.ts          coop, wheat field, silo, cows/milk, cattle area
      sim-rot.ts           egg spoilage
      sim-customers.ts     customer spawn, queue and patience
      sim-sales.ts         selling to customers (worker or stand)
      sim-employees.ts     employee dispatch
      sim-truck.ts         pickup truck lifecycle
      ufo.ts               nightly UFO cow abduction (state machine: ufo-phase)
      weasels.ts           nocturnal weasel raids
      targeting.ts         click-to-move target and path planning (nav grid)
      collision.ts         obstacles and movement resolution
      day-rollover.ts      dawn rollover: day++, ledger reset, wages
      employees/           one route per hired role
  render/                  three.js scene and model builders
    scene.ts               scene composition and tick entry
    pause-effect.ts        frozen-frame pause pixelation overlay
    sync.ts                syncs scene views from simulation state
    debug-overlay.ts       barrel -> debug/overlay-{types,grid,primitives,create,sync}.ts
    debug/                 redpill overlay modules + redpill-nav permission layer
    camera/                ortho follow camera (yaw snaps, zoom), shared yaw/billboard state, static shadow frustum
    input/                 grid picker (pad/entity/ground/nearest) and camera controls
    sky/                   gradient sky dome + procedural stars
    world/                 merged atlas island BufferGeometry, procedural atlas, starry backdrop plane
    core/                  shared materials/geometry, layouts, sprites, day-night palette
    glb/                   GLB loader, direct mount, state-driven bindings, model list + preload
    models/                runtime scaffolding and procedural builders (ufo.ts saucer + beam,
                           ufo-pose.ts pure flight/beam/lift math)
      buildings.ts         coop/kitchen/stand/worker/trash scaffolding
      buildings-farm.ts    barrel -> farm/{wheat-field,silo,dairy,bakery}.ts
      corn-model.ts        barrel -> wheat/{geometry,assets}.ts
      environment.ts       barrel -> environment/{terrain,road,vegetation,pond,gate}.ts
      pond-life.ts         barrel -> pond/{types,views,fx,sync}.ts
      upgrade-props.ts     prop registry + specs -> props/builders.ts
      datacenter.ts        data-center root + window/beacon sync
      coop-model.ts        coop yard fence/nest/trough/sign/chicken builders
      stations.ts          pad meshes and labels
      ...                  lamps, truck, weasels, status bars, etc.
    actors/                animated actors (customers, employees, chickens, flights, coins, bubbles)
  audio/                   pre-rendered Web Audio SFX and Tone.js music
    sfx/*                  types, constants, helpers, voice, recipes/{core,farm,buildings,state,cheats}
    sfx-definitions.ts     barrel re-exporting audio/sfx
    sfx-render.ts          OfflineAudioContext bank renderer
    sfx-runtime.ts         EggTowerSfx runtime player + singleton `sfx`
    engine.ts              compatibility barrel re-exporting the SFX modules
    music.ts               barrel -> music-{tracks,render,player}.ts
    preload.ts             SFX + music preload orchestrator
    director.ts            simulation-event → SFX mapping
  scripts/                 development-only CLI tooling
    egg-tower-map-export.ts writes docs/map.svg or checks its freshness
    map/                   pure farm map document + SVG renderer
      map-document.ts      coordinate-derived map cells from game/layout
      map-svg.ts           100 px/tile SVG renderer used by the exporter
      map-document.test.ts layout/source parity tests
  docs/map.svg             generated farm map reference
```

## State flow

- `stores/egg-tower.ts` is the single source of truth for the farm save
  (`useEggTowerStore`). Components read from it; the 3D scene advances a
  transient snapshot per frame and commits throttled snapshots back.
- Persistence is Zustand `persist` + `localStorage`; `parseSavedState` in
  `game/persistence/parse.ts` reads raw saves, and the store calls it from
  `merge` and `migrate` on load. Invalid saves fall back to
  `createInitialState()`. See [`state.md`](state.md) for the payload format.
- The rolling one-hour stat history is sampled from the simulation clock
  (`game/stats-history.ts`) and packed by the store's `partialize` as a
  baseline plus per-minute increments.
- `stores/volume-settings.ts` persists music/SFX levels separately under
  `egg-tower-volume-settings-v1`.
- The simulation is pure and deterministic: `stepSimulation(state, input, dt,
  events)` clones and advances the state, returning the next snapshot. Rules
  must stay free of React/WebGL imports.
- `game/index.ts` is the barrel every layer imports from as `#/game`;
  cross-folder imports use the package's `#/*` subpath imports map in
  `package.json` (defined via `"imports"`), while same-folder imports stay
  relative. Folder moves inside `game/` need the `#/game/*` entries updated in
  that map.

## Rendering

- `components/EggTowerScene.tsx` is the three.js scene component; the host owns
  the lazy-loading boundary (`apps/web` wraps it in `next/dynamic` with
  `ssr: false`); `render/scene.ts` builds the renderer, lights, sky dome,
  backdrop, follow camera and world, and exposes the tick loop. The scene pump
  skips the tick while paused/auto-paused, scales `deltaSeconds` by the speed
  multiplier (`stores/clock-controls.ts`), snapshots the frozen WebGL frame into
  `render/pause-effect.ts` for the pixel ramp, and returns early on game over so
  the last frame stays on screen.
- Each scene instance creates its own `<canvas>` and `scene.destroy()` calls
  `renderer.dispose()` + `renderer.forceContextLoss()` (and drops the disposed
  subtree from the billboard/yaw-follower registries), so dev remounts never
  leave a stale WebGL context behind.
- **Dev-only scene recovery** (gated by the host-provided `isDevelopment` prop
  on `EggTowerGame`/`EggTowerScene`; defaults to off. `apps/web` passes
  `env.isDevelopment`, the Vite harness passes `import.meta.env.DEV`; the
  package reads no environment itself): the scene rebuilds itself automatically
  on a fresh canvas when the `webglcontextlost` event fires,
  `scene.isContextLost()` reports a lost context, or a tick throws (logged,
  never swallowed). Rebuilds are capped at 3 per 30 s; past that the WebGL
  fallback screen appears with a **Reload canvas** button that resets the
  budget and remounts the scene via `sceneEpoch` in the frame key. Farm state
  lives in `stateRef`, so recovery never resets progress. Production hosts leave
  `isDevelopment` off and skip all of this.
- `render/sync.ts` maps simulation state to scene views each frame (models,
  actors, progress bars, labels). Every model family mounts authored GLBs under
  `assets/dist/models/`; TS only supplies runtime scaffolding
  (actors, egg stacks, progress bars, smoke, sprites, wheat field) and
  placeholder slots for authored nodes.
- Building collision uses exact mesh-aligned `ColliderBox`es (`{ minX, maxX,
  minZ, maxZ }`) that do not need to align to the 1×1 tile grid.
- Lighting: the farm uses `MeshToonMaterial` banded shading, sun shadows
  (`PCFSoftShadowMap`), fog and `ACESFilmicToneMapping`; `core/day-night.ts`
  drives sky, backdrop, sun and ambient colours from `timeOfDay`/clock and
  darkens unlit night areas while purchased lamps light their zones.
- Camera: `render/camera/follow-camera.ts` owns an orthographic rig that always
  centres on the player with frame-rate-independent exponential glide. It has
  four discrete yaw orientations (base diagonal −π/4 + 90° steps) switched with
  an eased ~0.3 s snap, and zoom expressed as the visible horizontal cell span
  clamped between 6 cells and the island footprint + 20% (`viewHeight` = frustum
  size; no physical camera distance change). `camera-state.ts` publishes the
  current yaw to billboards and keyboard movement.
- Shadow camera (`render/camera/shadow-frustum.ts`): a static orthographic
  frustum sized once for the whole island plus the tallest caster, placed along
  the current sun direction and only resized when the map changes — no per-frame
  refit. Sun intensity and `shadow.intensity` fade to zero at night while
  `castShadow` stays enabled.
- HUD day-night wheel: `components/hud/HudDayWheel.tsx` is an inline SVG dial
  (four 90° time arcs + sun/moon glyphs) shown through a fixed upper-half
  window and rotated with a CSS `transform: rotate(...)` (no canvas, no
  per-frame redraw); the top pointer marks the current time, and the flat edge
  of the half circle sits flush on the frame bottom.
- Sky & backdrop: `render/sky/sky-dome.ts` draws a one-draw-call gradient dome;
  `render/world/water.ts` is the surrounding backdrop plane just below the
  island (`-(renderConfig.world.islandHeight + 0.35)`), driven each frame by the same lighting
  curve (`updateEnvironmentBackdrop`): bright sea blue by day, near-black navy
  with a procedural starfield at night. `core/day-night.ts` is the pure
  palette/sun-arc curve (30° tilt off zenith, east→west) that drives the dome,
  backdrop, sun, fill and fog; `core/materials.ts` applies it to the real
  directional/hemisphere/ambient lights.
- Terrain: `game/world/surface-map.ts` is a sparse 1×1 cell surface matrix;
  `render/world/island.ts` builds one merged atlas-textured `BufferGeometry` —
  top quads plus outward-wound perimeter side walls 2 units tall, with the wall
  tiles picked from the cell's own surface type (grass lip over rooty soil, road
  asphalt over gravel, etc.), so the island reads as a floating diorama block.
  `render/world/atlas.ts` is a small seeded procedural atlas (18 tiles: 6
  surface tops + 6 lips + 6 cross-sections).
- Island outline: the farm row is fixed (28×24) while the west and east sides
  get a **seed-driven jagged grass apron** (`game/layout/island-layout.ts`),
  1–3 cells deep per farm row and always 4-connected to the farm across the
  fence line. The customer pavement and road span the farm width plus the
  shared road-row apron and 1 extra tile on each end; the road's outer edge is
  the island edge. The farm is enclosed by a perimeter fence on all four sides
  (north fence sits on the top strip of the wheat row). The seed
  (`GameState.islandSeed`) persists with the save and regenerates the same
  island.
- Foliage: apron vegetation is instanced (`render/models/environment/vegetation.ts`)
  — shrub clumps on about half the apron cells, occasional trees plus one
  guaranteed east-side tree — positioned only on apron cells so every instance
  stands on the island. Crown materials get a shared vertex-shader wind sway
  (`render/world/wind.ts`, uniforms updated from `elapsed` each frame).
- Worker occlusion outline (`render/worker-outline.ts`): after the main scene
  render, two depth/stencil passes mark the worker's footprint in the stencil
  buffer and draw inflated back faces with a `GreaterDepth` test where the
  stencil is still 0. That paints a thin warm ring only where a building
  occludes the worker, with no post-processing chain. The renderer is created
  with `stencil: true`; the passes disable shadow updates and buffer clears,
  isolate the worker subtree, and restore all scene state afterwards.

## GLB model pipeline

- Authored models live under `packages/egg-tower/assets/dist/models/`
  (1 unit = 1 world unit, +Z forward, origin at feet/base); `assets/source/`
  holds the Blender master and `assets/dist/` also holds the teaser assets.
  Hosts serve `assets/dist/` at `/assets/egg-tower/**` by copying it into their
  `public/` before dev and build: the web app via
  `build:egg-tower-assets`, the Vite harness via `assets:copy`. Nothing is
  served from the package at runtime.
- `render/glb/gltf.ts` wraps `GLTFLoader`: caches prototypes, converts glTF
  `MeshStandardMaterial` to banded `MeshToonMaterial`, and hands out cloned
  instances with reference-counted disposal.
- `render/glb/model-names.ts` lists every GLB the runtime ships and is verified
  against the model manifest by `verify:egg-tower-models`.
- `render/glb/preload.ts` preloads every authored GLB in parallel with the
  audio pre-render during the loading screen (failures leave the runtime slot
  empty, same as a failed lazy load).
- `render/glb/glb-mount.ts` mounts a GLB directly under its runtime root and
  detaches it on variant changes/dispose; there is no procedural swap or
  fallback. `render/glb/glb-bindings.ts` picks variants from game state,
  applies the coop house offset onto the 3×3 `chickenCoop` tile, and re-parents
  runtime children onto named GLB anchor nodes (`coopSign`, `eggStack`,
  `coopProgress`, `rawEggStack`, `cookedEggStack`, `chimneySmoke`,
  `kitchenFire`, `kitchenProgress`, `kitchenZzz`, `standProgress`, `lid`,
  `carry`, `ovenGlow`) and rebinds authored animated nodes (figure rigs
  `figure`/`head`/`leftArm`/`rightArm`/`leftLeg`/`rightLeg`, the lit data-center
  windows and `datacenterAntenna-1` beacon, cows, milk cans, silo wheat
  sheaves, oven glow) so the runtime animations drive the authored geometry.
  The TS side only builds runtime scaffolding (chickens, egg stacks, progress
  bars, smoke puffs, zzz, the sign sprite, customer marks, the weasel burrow,
  the wheat field) and placeholder slots for authored nodes. A failed load
  leaves the slot empty.
- Cache busting: `renderConfig.glb.version` is appended to
  every GLB URL; bump it whenever models are re-exported.
- Source of truth: `packages/egg-tower/assets/source/models.blend` holds one
  Blender scene per GLB (`coop-l1`, `worker`, ...). Objects are stored as
  `<scene>__<node name>` with an `egg_tower_node` property; the export script
  restores the node names, gives the glTF scene a `<name>-scene` label (so
  three's `GLTFLoader` does not rename the root) and writes the 34 GLBs
  (`coop-l1..l3`, `barn-l1..l3`, `datacenter-l1..l5`, `silo-l1..l3`,
  `dairy-l1..l3` (cattle-area models, current file name), `bakery`, `stand`,
  `trash`, `weasel`, `cow`, `wheat`, `worker`, `employee-l1..l5`, `harvester`,
  `customer-l1..l4`).
- Commands (from `packages/egg-tower`, or via
  `pnpm --filter @maw/egg-tower run <script>`): `models:seed` bootstraps
  `models.blend` from the GLBs on disk; `models:export` exports every scene;
  `verify:egg-tower-models` checks bounds, base/centering, root node, runtime
  node names, retired node prefixes and material names. The scripts embed their
  Blender Python scripts under `scripts/egg-tower-model-export/blender/`.
- New content (pier, bushes, cat, feeder, etc.) needs its render/model entries
  added or mapped to existing GLBs.

## Audio

- All audio is rendered once during `GameLoadingScreen` and replayed from
  `AudioBuffer`s; nothing is synthesized during gameplay unless a buffer is
  missing.
- SFX: `audio/sfx/` holds the event union, constants, helpers, voice builder
  and per-category recipes (`core`, `farm`, `buildings`, `state`, `cheats`);
  `sfx-definitions.ts` re-exports it. `sfx-render.ts` (`renderSfxBank`) renders
  three variants per event plus pad dwell/bank loops and the data-center hum;
  `sfx-runtime.ts` holds `EggTowerSfx` (`arm`, `setPreloaded`, `play`, pad
  loops, `syncDataCenterHum`). `engine.ts` re-exports the SFX modules.
- Music: `music-tracks.ts` holds track data, `music-render.ts` renders three
  Tone.js offline loops (`morning`, `bustle`, `night`), and `music-player.ts`
  loops them with a short crossfade; playback is independent of the day/night
  phase. `music.ts` re-exports all three.
- `preload.ts` runs SFX then music sequentially, dedupes concurrent calls and
  broadcasts `{ stage, done, total }` progress; `render/glb/preload.ts`
  preloads every authored GLB in parallel with audio via `useGamePreload`.
- `director.ts` maps simulation events/deltas to SFX with throttling for
  ambient cues. Pond events add `duck-bought`, `fish-bought` and `fish-feed`
  (a single recipe with staggered crumb plops matching the visual cadence).

## Pond life

- `game/nav/subgrid.ts` holds the fine-grained sub-cell grid A*, reachable-cell
  collection, line-of-sight simplification and seeded helpers used by the
  coop-yard and pond domains (the cell-level `game/nav/nav.ts` handles the main
  farm: worker, employees, cat, picker, vehicle conflict); `chicken-nav.ts` is a
  coop-yard adapter and `pond-nav.ts` is the pond adapter (elliptical water
  domain, pier deck as an obstacle while built).
- `render/actors/duck-swim.ts` runs the duck's cruise → decelerate → rest →
  replan state machine with accel/decel; `fish-school.ts` idles and converges
  on crumb points; `render/models/pond-life.ts` (barrel over `render/models/pond/*`)
  owns the meshes, crumb arcs, splash-ring pool and the pier-end feed label.
- Feeding is a simulation proximity action (`game/sim/pond.ts`): standing on
  the pier-end spot spends one carried wheat after a dwell, sets a cooldown
  and emits `pond-fed`.

## Farm map export

- The tile layout in `game/layout/tile-map.ts`, shared spatial descriptors in
  `game/layout/spatial.ts` / `game/layout/fences.ts` and the seed-driven island
  layout in `game/layout/island-layout.ts` are the single source of truth for
  buildings, pads, paths, fences, gates, apron and decor. The exported map
  uses `worldConfig.defaultIslandSeed`.
- `scripts/map/map-document.ts` turns those descriptors into a pure cell list
  (no coordinates of its own); `scripts/map/map-svg.ts` renders it at 100 px
  per tile.
- `scripts/egg-tower-map-export.ts` writes `docs/map.svg` with
  `pnpm --filter @maw/egg-tower run map:export`. The `map:check` CLI is a local
  convenience for the same freshness check enforced by the Jest parity test.
- `scripts/map/map-document.test.ts` asserts the generated SVG equals the
  checked-in documentation asset.

## Testing

- `pnpm --filter @maw/egg-tower test` runs the unit
  suites. Simulation tests share fixtures from `game/test-helpers.ts`
  (`stepMany`, `place`, `withBarn`, `buyStation`).
- `game/contracts.test.ts` guards content wiring: every upgrade/automation
  track has a pad tile, pad position and localized title, and coop pads sit on
  the west edge of their yard.
- `scripts/egg-tower-model-export/verify-model-contracts.test.ts` validates
  disk parity, bounds, pivots, nodes and materials for every GLB under Jest.
  `pnpm --filter @maw/egg-tower run verify:egg-tower-models` exposes the same
  verifier as a CLI.

## Checklist: adding a new upgrade track

1. Add the id to `UPGRADE_ORDER` and an entry to `UPGRADE_DEFINITIONS`
   (`game/progression.ts`).
2. Add a pad tile to `PAD_TILES` in `game/layout/tile-map.ts`; pads do not own
   dirt tiles (employees snap to the nearest authored dirt strip at runtime).
3. Add the localized title to `en.ts` under `station.upgrades`.
4. Use the track's derived stat in `getDerivedStats` (`game/derived-stats.ts`)
   and in the relevant simulation subsystem.
5. If the track unlocks a physical prop, add a tile in `UPGRADE_PROP_TILES`
   (`game/layout/tile-map.ts`) and a builder/visibility entry in
   `render/models/upgrade-props.ts` (builders under
   `render/models/props/builders.ts`).
6. Add gameplay coverage in `game/features.test.ts` or a sim test; the
   contracts test will flag a missing tile, position or title.
7. Run `check-types`, the egg-tower Jest suite and `biome check`.

## Checklist: adding a new automation role

1. Add the id to `AUTOMATION_ORDER` and `AUTOMATION_DEFINITIONS`
   (`game/progression.ts`).
2. Add the pad tile and `PURCHASE_PAD_POSITIONS` entry; add the localized
   title under `station.automation`.
3. Add the employee to `AutomationState`/`EmployeeState` (`game/types.ts`),
   `createEmployees`, the save readers in
   `game/persistence/readers/farm.ts`, and `employeesForState` in
   `game/sim/sim-tick.ts`.
4. Implement the route in `game/sim/employees/` and register it in
   `sim-employees.ts`.
5. Extend `render/actors/employees.ts` (or the GLB binding in
   `render/glb/glb-bindings.ts`) so the role is rendered.
6. Add or update the scene in `assets/source/models.blend` if the role
   has an authored model, run `pnpm run models:export`, bump
   `renderConfig.glb.version`, and add any required nodes to the verifier contracts.
