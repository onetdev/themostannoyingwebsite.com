# Egg Tower

A low-poly 3D egg farm tycoon mounted at `/games/egg-tower`.

## Gameplay loop

1. Walk to a coop to pick up laid eggs automatically.
2. Walk to the market stall to sell raw or cooked eggs to customers waiting in
   line, or drop spare eggs on the queue stand to keep orders moving.
3. Drop raw eggs at the kitchen; cooked eggs are worth more.
4. Watch for star customers who pay double, and keep the line moving before
   waiting customers lose patience and leave angry.
5. Spend coins on coop, worker, market, kitchen and queue upgrades.
6. Unlock automation once the progress requirements are met:
   - **Auto collector** moves eggs from coops to the kitchen.
   - **Auto cook** keeps the kitchen running without the worker.
   - **Market runner** sells stored raw and cooked eggs automatically.

## Controls

- Desktop: `WASD` or arrow keys to move.
- Mouse/touch: tap or click the ground to walk there.
- Walking close to a station triggers its interaction automatically.
- The camera follows the worker across the fenced farm.

## Architecture

- `game/` — pure simulation, economy config, queue/customer behavior,
  collision footprints, upgrade/automation rules and versioned `localStorage`
  persistence. No React or WebGL imports.
- `render/scene.ts` — wires the `ogl` scene, follow camera, raycast picking and
  frame loop. Supporting modules cover buildings, queue customers, egg flight
  animations, progress bars, kitchen Zzz, barriers and static environment, so
  `ogl` stays out of the initial page payload.
- `components/EggTowerGame.tsx` — client shell composing the HUD, side panel,
  reset dialog and keyboard movement hook.
- `components/EggTowerPage.tsx` — server page shell with the shared header.

The teaser clip in `public/assets/egg-tower/` remains owned by the marketing
promotion (`features/marketing/egg-tower.ts`).

## Persistence

State is saved to `localStorage` under `egg-tower-save-v1`. Invalid, old or
hand-edited saves fall back to a fresh farm.
