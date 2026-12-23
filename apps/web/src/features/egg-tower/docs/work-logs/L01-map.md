# L01-map

status: done (map descriptors + exporter; downstream `config/*` call sites still need the L02 lane's follow-up)

## Done

- `game/layout/tile-map.ts`:
  - `TILE_PLACEMENTS`: added `bushes` (-13,10 5×1), `pier` (4,18 4×1),
    `cattleArea` (-13,15 5×4); renamed old `dairy` rect to `cattleArea`;
    kept all other rects (wheatField, datacenter, silo, chickenArea,
    chickenCoop, barn, coldCellar, bakery, pond, stand, trash, truckParked,
    truckLane) unchanged.
  - `PAD_TILES`: rebuilt to target map cells: `well-irrigation` (-6,4),
    `upgrade-harvester` (-3,7), `automation-feeder` (0,7), `tool-scythe`
    (-3,8), `upgrade-silo` (-2,8), `datacenter-story` (-8,9),
    `egg-storage-1` (4,9), `egg-storage-2` (4,10), `upgrade-coop` (4,11),
    `bread-storage-1` (2,12), `bread-storage-2` (2,13), `sleep` (-8,12),
    `dog-house` (-3,12), `upgrade-kitchen` (-8,14), `upgrade-coldCellar`
    (-1,14), `add-hen` (4,14), `milk-storage-1` (-8,17), `milk-storage-2`
    (-8,18), `upgrade-trash` (3,21), `automation-autoTrash` (4,21) (moved
    from 3,21), `request-truck` (-1,21), `cow` (13,22), automation hires
    `autoCollector` (-11,21), `autoCook` (-1,17), `marketRunner` (-7,21),
    `automation-cat` (-9,21), `marketing` (-10,21), 8 lamps unchanged.
  - Added `path-trash-link` 1×4 at (3,18)..(3,21); `AUTO_TRASH_HOME_TILE`
    moved to (4,21).
  - Removed old pads (`silo`, `bakery`, `dairy`, `dairy-cow`, upgrade worker/
    market/irrigation/guardDog/bakery/dairy, coop-0-* pads, automation-harvester).
- `game/layout/spatial.ts`: split pavement into
  `CUSTOMER_PAVEMENT_WEST_TILE_RECT` (0..20.2 map x) and
  `CUSTOMER_PAVEMENT_EAST_TILE_RECT` (22.2..40.4 map x) around the crosswalk
  gap; kept `CUSTOMER_PAVEMENT_TILE_RECT` (full span) for the runtime
  renderer/collision call sites.
- `game/layout/fences.ts`: cattle yard now derives from
  `TILE_PLACEMENTS.cattleArea`.
- `map/map-document.ts`: target-cell ids (kebab-case), uppercase labels and
  target notes/rules, building sizes in labels, 1-based target numbering for
  lamps (`lamp-0..7` runtime → `lamp-8`), `pier`/`bushes`/`cattle-area`
  placements, `gate` id for the truck gate, pavement split, and copy for
  every new pad. Removed old pads/copy.
- `map/map-svg.ts`: renderer now matches the target SVG: no XML declaration,
  compact number formatting, explicit font sizes, `class="k-*"` only, note
  text wrapping/font rules, grid verticals x=20..4020 ending at y=3300 with
  bold at x=120+500n and horizontals y=100..3200 bold at 500n, legend
  restored to `COLOUR LEGEND` + `BOUNDARIES` + `CELL RULES` with the yard
  corrected to `28 × 33 tiles`.
- `map/map-document.test.ts`: updated parity expectations (target ids, lamp
  1..8, pavement split, legend/grid checks, asset parity).
- `assets/map.svg`: regenerated via `map:egg-tower`.

### Deltas vs `assets/map-correct.svg` (intentional per L00/docs/map.md)

Generated `map.svg` matches `map-correct.svg` except for the target-map
corrections requested in the brief:

- legend says `yard = 28 × 33 tiles` (target says 28 × 28).
- added `path-trash-link`, `upgrade-coop`, `trash-upgrade`, `cow`;
  `trashman` moved to (24.2, 31); `add-hen` moved to (24.2, 24);
  those cells are absent/at old positions in `map-correct.svg`.

## Next

- L02 config/station-registry must adopt the new `PAD_TILES` keys
  (`upgrade-harvester`, `upgrade-silo`, `upgrade-kitchen`, `upgrade-coldCellar`,
  `upgrade-trash`, `tool-scythe`, `cow` instead of `dairy-cow`, automation
  keys, `TILE_PLACEMENTS.cattleArea` instead of `.dairy`) and update callers
  that still reference removed keys (`game/config/layout.ts`,
  `game/config/stats.ts`, `game/station-registry.ts`, tests).

## Blockers / decisions needed

- `tsc` currently fails in `game/config/layout.ts` (uses
  `TILE_PLACEMENTS.dairy`) and `game/config/stats.ts`/`station-registry.ts`
  use old pad keys; these files are outside L01 ownership, so left for L02
  (see Next). No other L01-owned errors.

## Commands run + result

- `pnpm --filter @maw/web run map:egg-tower` → `wrote …/assets/map.svg (88 cells · 10 dirt paths · 4040×4000 px)`
- `pnpm --filter @maw/web run map:egg-tower:check` → `map --check: up to date (88 cells · 10 dirt paths · 4040×4000 px)`
- `pnpm --filter @maw/web exec jest src/features/egg-tower/map/map-document.test.ts` → `Test Suites: 1 passed, 1 total; Tests: 10 passed, 10 total`
- `npx biome check --write` on all 7 L01-owned files → clean.

## Handoff

Map layout descriptors + SVG exporter are aligned with the target map and
regenerate deterministically. Remaining breakage is in the L02-owned config
files that still import removed pad ids/rects.
