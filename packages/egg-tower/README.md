# Egg Tower

A low-poly 3D egg collector tycoon mounted at `/games/egg-tower`. Run a starter
farm: buy the barn and chicken area, harvest wheat, feed hens and cattle,
bake and sell goods to pavement customers, hire staff, and climb to the data
center.

## Docs

| Document                                       | Covers                                                           |
| ---------------------------------------------- | ---------------------------------------------------------------- |
| [`docs/gameplay.md`](docs/gameplay.md)         | Day/night, worker loop, customers, animals, wheat, trash, cheats |
| [`docs/map.md`](docs/map.md)                   | Tile grid, full cell inventory, fences, gates and map rules      |
| [`docs/buildings.md`](docs/buildings.md)       | Plots, buildings, pads, upgrade tracks, prices and effects       |
| [`docs/economy.md`](docs/economy.md)           | Prices, purchase banking, loans, wages and game over             |
| [`docs/automation.md`](docs/automation.md)     | Employees, routes, firing, harvester machine and cat             |
| [`docs/state.md`](docs/state.md)               | Save format, persistence and transient world fields              |
| [`docs/ui.md`](docs/ui.md)                     | HUD, drawers, progress bars and visual feedback                  |
| [`docs/architecture.md`](docs/architecture.md) | Code layout, state flow, rendering, audio, GLB and map export    |

## Commands

```bash
pnpm --filter @maw/egg-tower run map:export          # regenerate docs/map.svg
pnpm --filter @maw/egg-tower run map:check           # local freshness check
pnpm --filter @maw/egg-tower run models:seed         # create a missing Blender master
pnpm --filter @maw/egg-tower run models:export       # requires Blender on PATH
pnpm --filter @maw/egg-tower run verify:egg-tower-models
pnpm --filter @maw/egg-tower test                    # includes the GLB verifier
```

`models:seed` and `models:export` require the external `blender` binary.
Seeding refuses to overwrite an existing master; to replace it deliberately,
run `pnpm --filter @maw/egg-tower run models:seed -- --force`. The verifier CLI
and Jest suite need only Node and the checked-in GLBs, not Blender.

## Isolation harness

```bash
pnpm --filter @maw/egg-tower-app dev
# then open: http://localhost:3002
```

The harness passes Vite's development flag, enabling the F3 debug menu and
scene-recovery controls. These remain off for production hosts.

## Controls

Gameplay keys are scoped to the focused game frame (the canvas is focused on
load); leaving the frame releases the keyboard back to the page.

- `WASD` / arrow keys: move the worker (screen-relative to the camera yaw).
- Click the ground: pathfind to that cell (pad clicks pathfind to the pad).
- Right-drag or `Q` / `E`: rotate the camera 90°. Scroll or `R`/`F` (and
  `PageUp`/`PageDown`): zoom.
- `G`: toggle fullscreen. `Esc`: close drawers. In development only, `F3`
  opens the dev menu (WIRED/REDPILL, time override, speed).
- Walking close to a station performs its interaction automatically.
