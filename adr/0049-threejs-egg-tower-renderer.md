# ADR 49: Three.js Renderer and GLB Pipeline for Egg Tower

## Status

Accepted.

## Context

Egg Tower was rendered with `ogl`, a lightweight WebGL wrapper. Its low-poly
farm relied on a single custom diffuse shader and manual instancing-free draw
calls, which limited visual quality (no shadows, no fog, no tone mapping, no
banded shading) and made authored model assets cumbersome. The rest of the app
(specifically the Maze screensaver in the disruptions feature) still uses `ogl`
and must not change. Egg Tower already mounts its scene behind a lazy
`next/dynamic` boundary (`EggTowerScene`, `ssr: false`), so a larger renderer
can be isolated to `/games/egg-tower` without affecting the site payload.

## Decision

1. **Egg Tower renders with `three.js`.** Every module under
   `apps/web/src/features/egg-tower/render/` uses three.js; `ogl` remains a
   dependency only for the Maze screensaver and its modules are untouched.
2. **Visual baseline**: three-step toon/banded shading (`MeshToonMaterial` with
   an explicit gradient map), `PCFSoftShadowMap` sun shadows with a 2048 map,
   scene fog and `ACESFilmicToneMapping` with sRGB output. Day/night lighting
   drives real `DirectionalLight`, `HemisphereLight` and `AmbientLight` plus
   scene background and fog color instead of per-material uniforms. No
   postprocessing is enabled.
3. **Lazy loading**: the scene stays behind the existing
   `next/dynamic(() => import('./EggTowerScene'), { ssr: false })` boundary. All
   three.js imports stay under `render/` (and the scene component), so the
   renderer chunk is fetched only when `/games/egg-tower` mounts its canvas.
4. **GLB pipeline**: authored models live under
   `public/assets/egg-tower/models/` with the convention `1 unit = 1 world
   unit`, `+Z` forward, origin at the feet/base. `render/gltf.ts` wraps
   `GLTFLoader` with a page-lifetime cache and disposal; callers keep their
   procedural builder as immediate/fallback rendering and swap in a loaded GLB
   when ready. `scripts/build-egg-tower-models.ts` generates the committed
   `worker.glb` proof asset, which is swapped over the procedural worker at
   runtime while the carried-egg stack stays attached.
5. **Behavior preservation**: the existing pure simulation (`game/`), the
   `SceneHandle` contract (`tick/resize/destroy`), the raycasted ground pick and
   the WebGL fallback card remain unchanged. `destroy()` releases renderer,
   animations and shared textures.

## Consequences

- **Pros**: richer visuals are achievable with standard three.js features
  (shadows, fog, tone mapping, toon banding, `InstancedMesh`, `GLTFLoader`,
  `AnimationMixer`) without writing a custom renderer.
- **Pros**: the three.js bundle is route-scoped to the game; screensaver code
  and initial payloads are unaffected.
- **Pros**: authored GLB assets can replace procedural models incrementally
  with graceful fallback and no simulation changes.
- **Cons**: `three` adds a few hundred KB to the lazily loaded game chunk and
  GPU cost for shadow maps, capped by a 2048 map and DPR clamp of 2.
- **Cons**: two WebGL libraries (`three` for Egg Tower, `ogl` for the
  screensaver) coexist in the app until the screensaver is migrated or removed.
- **Cons**: shadow-map cost and the procedural/GLB dual path require visual
  checks on desktop and mobile.
