# Egg Tower App

A tiny Vite + React harness that mounts `@maw/egg-tower` in isolation: no
Next.js, no app stores, no Content API, no telemetry. It exists to develop and
verify the game package on its own (standalone boundary canary).

The GLB models and teaser assets are served through a symlink to
`apps/web/public/assets/egg-tower`; nothing is duplicated.

## Running

```bash
pnpm --filter @maw/egg-tower-app dev
# then open: http://localhost:3002
```

The game fills the whole viewport via harness-scoped styles in `src/app.css`.

The harness uses the English message bundle shipped by the package
(`@maw/egg-tower/i18n`) and keeps the sound preference in local React state.
