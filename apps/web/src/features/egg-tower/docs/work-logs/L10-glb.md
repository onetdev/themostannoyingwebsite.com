# L10-glb

status: done

## Done

- Verified the manifest matches the 34 GLBs on disk (`public/assets/egg-tower/models/*.glb`):
  `MODEL_NAMES` in `scripts/egg-tower-model-export/model-manifest.ts` lists the same 34
  stems (no renames; `dairy-l1..l3` kept as cattle-area models). Added a comment noting the
  cattle-area alias; the manifest holds no display-name field, so no label change was needed
  there.
- Verifier (`verify-models.ts`) passes 34/34 with no drift — L01/L02 did not touch any GLB,
  so node/material/root/bounds contracts are unchanged. No edits to `verify-models.ts`,
  `export-blender.ts`, `seed-blender.ts`, `blender-runner.ts`, or `blender/*.py`.
- Showcase (`render/showcase/showcase-models.ts`): audited all 15 `SHOWCASE_ROWS`. None
  references removed upgrade tracks (`market`, `irrigation`, `guardDog`; `worker` row is the
  player `worker.glb` model family, kept per L00 manifest). Every variant still loads an
  existing GLB (dairy row → `dairy-l1..l3`). Added a comment marking the row id as the
  file stem with "Cattle area" as the display-only name.
- Display label: changed `i18n/en.ts` `showcase.labels.dairy` from `'Dairy'` to
  `'Cattle area'` (the only showcase label text; keyed by row id, so the row id stays
  `dairy`).
- Tests: new `render/showcase/showcase-models.test.ts` covers 15 rows / no removed tracks,
  dairy row maps to `dairy-l1..l3.glb`, single-variant mapping, and every row has a
  localized label with `dairy → 'Cattle area'`. Existing tests needed no label changes.
- `render/glb/gltf.ts`: left unchanged — no GLB was re-exported/modified, so
  `GLB_MODEL_VERSION` stays `'12'`.

## Next

- None for this lane.

## Blockers / decisions needed

- Pre-existing failure in `game/contracts.test.ts` (not in L10 ownership): 3 tests fail
  from L02's in-flight `station-registry.ts` rewrite (`upgradeStationId` no longer exported;
  coop pad positions collapse to one; `tool-scythe` station id absent). The two
  showcase-related contract tests pass (`-t showcase`: 2 passed).

## Commands run + result

- `pnpm --filter @maw/web run verify:egg-tower-models` → `Verified 34/34 GLBs (bounds, pivots, nodes, materials)`.
- `pnpm --filter @maw/web exec jest src/features/egg-tower/render/showcase --runInBand --coverage=false`
  → 2 suites passed, 9 tests passed.
- `pnpm --filter @maw/web exec biome check ...` on `model-manifest.ts`,
  `showcase-models.ts`, `showcase-models.test.ts`, `i18n/en.ts` → clean.
- `git status` on `public/assets/egg-tower/models/` and `assets-src/` → no changes (GLBs untouched).

## Handoff

- Files changed: `apps/web/scripts/egg-tower-model-export/model-manifest.ts` (comment only),
  `apps/web/src/features/egg-tower/render/showcase/showcase-models.ts` (comment only),
  `apps/web/src/features/egg-tower/i18n/en.ts` (`showcase.labels.dairy` → `Cattle area`),
  new `apps/web/src/features/egg-tower/render/showcase/showcase-models.test.ts`.
- No GLBs modified, no cache bump, no file renames.
- Open risk: `game/contracts.test.ts` is red until L02 finishes its station-registry API;
  unrelated to L10.
