# Egg Tower

A low-poly 3D egg farm tycoon mounted at `/games/egg-tower`.

## Gameplay loop

1. Walk to a coop to pick up laid eggs automatically.
2. Walk to the market stall to sell raw or cooked eggs to the waiting customer.
3. Drop raw eggs at the kitchen; cooked eggs are worth more.
4. Spend coins on coop, worker, market and kitchen upgrades.
5. Unlock automation once the progress requirements are met:
   - **Auto collector** moves eggs from coops to the kitchen.
   - **Auto cook** keeps the kitchen running without the worker.
   - **Market runner** sells stored raw and cooked eggs automatically.

## Controls

- Desktop: `WASD` or arrow keys to move.
- Mouse/touch: tap or click the ground to walk there.
- Walking close to a station triggers its interaction automatically.

## Architecture

- `game/` — pure simulation, economy config, upgrade/automation rules and
  versioned `localStorage` persistence. No React or WebGL imports.
- `render/scene.ts` — `ogl` scene, low-poly farm meshes, raycast picking and
  frame rendering. Dynamically loaded from the client shell so `ogl` stays out
  of the initial page payload.
- `components/EggTowerGame.tsx` — HUD, upgrade and automation panels, keyboard
  input, progress announcements and reset dialog.
- `components/EggTowerPage.tsx` — server page shell with the shared header.

The teaser clip in `public/assets/egg-tower/` remains owned by the marketing
promotion (`features/marketing/egg-tower.ts`).

## Persistence

State is saved to `localStorage` under `egg-tower-save-v1`. Invalid, old or
hand-edited saves fall back to a fresh farm.
