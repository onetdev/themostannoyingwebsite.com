# L11-audio

status: done (done by orchestrator after two empty subagent returns)

## Done

- `audio/sfx-definitions.ts`: added event ids `sleep`, `request-truck`,
  `cat-meow`, `feeder-transfer`, `well-built`, `trash-upgrade` with compact
  recipes in the existing tone/noise style (bank stays 8×3 variants per event).
- `audio/director.ts`:
  - `cattle-area` purchase now plays `dairy-unlock` (was removed kind `dairy`).
  - `well` → `well-built`, `pier` → `barn-build`, `dog-house` →
    `purchase-complete`, `request-truck` → `request-truck`.
  - `egg/bread/milk-storage` → `purchase-complete`.
  - `upgrade` now maps `upgrade-trash` → `trash-upgrade`; the removed
    worker-upgrade id / `speed-upgrade` branch is gone (the `speed-upgrade`
    sound remains in the bank, unused).
- `audio/engine.test.ts`: ALL_EVENTS now covers the six new ids.
- `audio/director.test.ts`: purchase cases updated to `add-hen`,
  `upgrade-trash`, `well-irrigation`, `request-truck` with expected sounds.

## Next

- Nothing for L11. Optional follow-ups: play `sleep` on the sleep action and
  `cat-meow`/`feeder-transfer` on ambient deltas once L04/L06 emit those
  transitions (the director currently has no sleep/cat event to hook).

## Blockers / decisions needed

- No sim event exists yet for the sleep action or cat/feeder activity; the
  sound ids are available for L04/L06/L12 to trigger.

## Commands run + result

- `pnpm exec jest src/features/egg-tower/audio --runInBand --coverage=false`
  → `Test Suites: 6 passed, 6 total; Tests: 29 passed, 29 total`.
- `pnpm exec biome check --write src/features/egg-tower/audio` → checked 15
  files, no fixes applied.
- `pnpm exec tsc --noEmit` → no errors under `src/features/egg-tower/audio`
  (69 egg-tower errors remain in other lanes' files).

## Handoff

Audio bank + director are on the new station ids; audio suites pass 29/29.
