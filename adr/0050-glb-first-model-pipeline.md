# ADR 50: GLB-First Model Pipeline Without Procedural Fallback

## Status

Accepted (amends [ADR 49](0049-threejs-3d-renderer.md)).

## Context

ADR 49 introduced the GLB asset pipeline with a dual path: callers kept a
procedural builder as the immediate/fallback visual and swapped in a loaded
GLB when ready. Egg Tower's model families were migrated one by one, and each
family left its duplicate procedural geometry in the render modules as a
fallback even though the authored GLBs are the source of truth in
`packages/egg-tower/assets/source/models.blend`. The duplicate builders drifted from the
Blender models, forced `glb-mount.ts` to track and hide procedural meshes with
`userData` flags and `hideNodeNames`/`hideMaterialNames` rules, and let the
showcase keep a separate procedural path for families still migrating.

## Decision

1. **The GLB is the only model geometry.** `glb-mount.ts` mounts the authored
   GLB directly under its runtime root and detaches it on variant changes or
   dispose. There is no procedural visual swap, no `userData.eggTowerKeep` /
   `eggTowerGlbExclude` opt-out and no `hideNodeNames`/`hideMaterialNames`
   filtering; the only remaining hide rule is the authored coop chicken
   stand-ins that the wandering runtime chickens replace.
2. **TS keeps only runtime scaffolding.** Runtime code owns state-driven
   children and effects (chickens, egg stacks, progress bars, smoke puffs, zzz,
   the coop sign sprite, customer marks, the weasel burrow, the worker's carried
   corn/scythe, the cornfield) plus placeholder slots that bindings rebind to
   authored nodes or anchors (`coopSign`, `eggStack`, `lid`, `carry`,
   `wheatModel-*`, `ovenGlow`, ...). Authored geometry is never duplicated in TS.
3. **Failed loads leave the slot empty.** If a GLB request fails, the runtime
   root still shows its scaffolding and the next variant request retries; no
   procedural duplicate is drawn. The showcase loads every row's GLB variant
   directly through `getShowcaseVariantName`.
4. **Animated authored nodes are bound, not rebuilt.** Runtime animations bind
   the authored nodes they drive: the tower's lit window meshes
   (`datacenterGlassLit`) blink and the `datacenter-l5` beacon toggles through the
   data-center binding, figure rigs rebind to authored limbs, and silo/dairy/
   bakery bind their authored cobs, cows, milk cans and oven.
5. **Blender is the source of truth.** Shapes, anchors and runtime-bound node
   names are edited in `models.blend`, re-exported via `models:export`, checked
   by `verify:egg-tower-models`, and the GLB cache version in `gltf.ts` is
   bumped whenever models change.

## Consequences

- **Pros**: one source of truth per model; no duplicated geometry or hide rules
  to keep in sync with Blender exports; smaller render modules and simpler
  `glb-mount.ts`.
- **Pros**: runtime bindings fail visibly (empty model slot) instead of silently
  showing a stale procedural stand-in, and the verifier catches missing nodes
  before shipping.
- **Cons**: a failed GLB fetch now shows an empty slot rather than a degraded
  model; the loading screen and asset caching must keep models available.
- **Cons**: the first frame shows scaffolding only until the GLB resolves, and
  contributors need Blender for model changes.
- **Cons**: runtime animations depend on verifier-enforced material/node names
  (`datacenterGlassLit`, `datacenterAntenna-1`, `wheatModel-*`, ...); changing
  them in Blender requires updating the contracts.

## Implementation note (2026-12-31)

- References to the showcase, corn/cornfield and `gltf.ts` as the version home
  are historical. The showcase was removed, the crop and runtime vocabulary are
  wheat, and GLB cache busting now uses `renderConfig.glb.version` in
  `packages/egg-tower/src/config/render.ts`.
- `src/render/glb/model-names.ts` is the shared runtime/export manifest. The
  full contract verifier runs both through its existing CLI and as a Jest test.
- Seeding a new Blender master is protected against overwriting an existing one
  unless `models:seed` receives an explicit `--force` flag.
