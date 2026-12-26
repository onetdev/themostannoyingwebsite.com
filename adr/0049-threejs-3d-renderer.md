# ADR 49: Three.js as the Project 3D Renderer

## Status

Accepted (amended by [ADR 50](0050-glb-first-model-pipeline.md)).

## Context

The web app has multiple WebGL surfaces — the 3D Egg Tower game and the Maze
screensaver in the disruptions feature. Egg Tower was rendered with `ogl`, a
lightweight WebGL wrapper using a single custom diffuse shader and manual
uninstanced draw calls, which limited visual quality (no shadows, no fog, no
tone mapping, no banded shading) and made authored model assets cumbersome. The
screensaver also uses `ogl` and its own shader setup. Keeping per-feature WebGL
stacks means each new 3D feature has to solve rendering, lighting, asset
loading and disposal on its own, and visual conventions drift between surfaces.

## Decision

1. **Three.js is the standard 3D renderer for the web app.** Egg Tower is the
   first surface migrated to it, replacing its custom `ogl` renderer. Other
   existing 3D tooling and custom WebGL code are legacy and must not be extended
   with new features.
2. **Shared visual baseline.** 3D scenes use a consistent look: three-step
   toon/banded shading (`MeshToonMaterial` with an explicit gradient map),
   `PCFSoftShadowMap` sun shadows with a capped shadow map (2048), scene fog,
   `ACESFilmicToneMapping` with sRGB output, and `InstancedMesh` for repeated
   geometry. Day/night lighting drives real lights, background and fog rather
   than per-material uniforms. Postprocessing is not enabled.
3. **Route-scoped lazy loading.** Every three.js scene stays behind a
   `next/dynamic` boundary with `ssr: false`, so the three.js chunk is fetched
   only on routes that mount a 3D scene and never enters the initial site
   payload. All three.js imports stay under the scene's render module.
4. **GLB asset pipeline.** Authored models live under the route's public asset
   folder (`public/assets/<feature>/models/`) using the convention
   `1 unit = 1 world unit`, `+Z` forward, origin at the feet/base. A shared
   `GLTFLoader` wrapper caches loaded models for the page lifetime and disposes
   their geometries/materials. Callers keep their procedural builder as the
   immediate/fallback visual and swap in a loaded GLB when ready; a failed load
   leaves the procedural fallback in place.
5. **Behavior preservation.** Migrating a surface to three.js keeps its pure
   simulation/state logic independent of WebGL, preserves interaction contracts
   (raycasted picks, resize/tick/destroy lifecycle) and keeps the WebGL fallback
   card when context creation fails.

## Migration direction

`ogl` is legacy. The Maze screensaver is left untouched in the Egg Tower
migration PR; migrating it to three.js (or removing it) and dropping `ogl` from
`apps/web/package.json` happens in a follow-up PR. After that follow-up no second
3D library remains.

## Consequences

- **Pros**: richer visuals are achievable with standard three.js features
  (shadows, fog, tone mapping, toon banding, `InstancedMesh`, `GLTFLoader`,
  `AnimationMixer`) without maintaining custom renderers or shaders.
- **Pros**: one renderer, one visual baseline and one GLB pipeline for every
  future 3D surface; route scoping keeps the three.js bundle out of unrelated
  payloads.
- **Pros**: authored GLB assets can replace procedural models incrementally with
  graceful fallback and no simulation changes.
- **Cons**: `three` adds a few hundred KB to lazily loaded 3D route chunks and
  GPU cost for shadow maps, capped by a 2048 map and DPR clamp of 2.
- **Cons**: two WebGL libraries (`three` and `ogl`) coexist in the app until the
  follow-up PR removes `ogl` with the screensaver migration or removal.
- **Cons**: shadow-map cost and the procedural/GLB dual path require visual
  checks on desktop and mobile.
