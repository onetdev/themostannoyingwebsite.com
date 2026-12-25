# Egg Tower

A low-poly 3D egg collector tycoon mounted at `/games/egg-tower`. Run a debt-free
starter farm: buy the barn and chicken area, harvest wheat, feed hens and cattle,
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
| [`docs/changelog.md`](docs/changelog.md)       | Working add/remove list for the current map/content pass         |
| [`docs/v2-plan.md`](docs/v2-plan.md)           | World/lighting/core-systems v2 rework plan + locked decisions    |
| [`docs/v2-worklog.md`](docs/v2-worklog.md)     | Running v2 implementation worklog (read before resuming)         |

## Commands

```bash
pnpm --filter @maw/web run map:egg-tower          # regenerate assets/map.svg
pnpm --filter @maw/web run map:egg-tower:check    # verify the map export is in sync
pnpm --filter @maw/web run models:export          # export GLBs from models.blend
pnpm --filter @maw/web run verify:egg-tower-models
pnpm --filter @maw/web exec jest src/features/egg-tower
```

## Controls

- `WASD` / arrow keys: move the worker (screen-relative to the camera yaw).
- Click the ground: pathfind to that cell (pad clicks pathfind to the pad).
- Right-drag or `Q` / `E`: rotate the camera 90°. Scroll or `R`/`F` (and
  `PageUp`/`PageDown`): zoom.
- `G`: toggle fullscreen. `F3`: dev menu (WIRED/REDPILL, time override, speed).
- Walking close to a station performs its interaction automatically.
