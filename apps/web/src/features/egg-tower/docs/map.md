# Egg Tower — Map

The farm is a **28 × 33 tile** playable yard with 1 tile = 1 world unit = 100 px.
The authored layout lives in `game/layout/tile-map.ts`, `game/layout/spatial.ts`
and `game/layout/fences.ts`; `assets/map.svg` is generated from those
descriptors by `pnpm --filter @maw/web run map:egg-tower` (drift checked by
`map:egg-tower:check`).

## Coordinate system

- The map is **100 px per tile**, `4040 × 4000 px` (40 × 40 tiles), with the
  yard offset at **x = 620 px** (`x = 6.2` tiles).
- The playable yard is **28 × 33 tiles**: tiles `x 6.2–34.2`, `y 0–33.0`
  (`x ∈ [-14, 14)`, `z ∈ [-10, 23)` in world units). North is up (`-Z`),
  `+X` is east, `+Z` is south.
- Decor grass `6.0` tiles wide sits on both sides (`x 0–6.0`, `x 34.4–40.4`).
- South of the yard: a 1-tile pavement (`y 33–34`), a 2-tile road (`y 34–36`)
  and a 4-tile south grass strip (`y 36–40`).
- **Grid:** faint 1-tile lines; bold lines every 5 tiles. Vertical lines run
  `x = 20 → 4020` from `y 0` to `y 3300`, bold ones at `x = 120 + 500n`
  (`120, 620, … 3620`). Horizontal lines run `y = 100 → 3200` full width, bold
  ones at `y = 500n` up to `3000`. The grid does not extend over the road /
  south grass rows below the yard except for the horizontal lines.
- Pads, gates and service points do not own dirt tiles; they sit on or beside
  the authored dirt and are reached from the nearest reachable dirt cell.

## Terrain

The runtime terrain is the authored sparse **surface matrix**
(`game/world/surface-map.ts`): every integer cell carries one of `grass`,
`dirt`, `path_with_rocks`, `sidewalk`, `road` or `water` (`null` = void outside
the island). It is derived from the same shared tile descriptors listed below,
and is the single source for the merged island mesh, the unified nav grid
(`game/nav/nav.ts`) and the REDPILL permission overlay. The pond is painted as
`water` cells; the crosswalk is a `sidewalk` cell that only vehicles may drive
over. Buildings, props, fences and actors are overlays and are never baked into
the island mesh.

| Cell            | Tile rect (x, y, w × h) | Label / rule                                                                                                                             |
| --------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `grass-west`    | 0, 0, 6.0 × 33.0        | GRASS WITH TREES · non-walkable decor                                                                                                    |
| `grass-east`    | 34.4, 0, 6.0 × 33.0     | GRASS WITH TREES · non-walkable decor                                                                                                    |
| `pavement-west` | 0, 33, 20.2 × 1.0       | PAVEMENT · customers only · strictly left → right · player non-walkable                                                                  |
| `pavement-east` | 22.2, 33, 18.2 × 1.0    | PAVEMENT · customers only · strictly left → right · player non-walkable                                                                  |
| `road`          | 0, 34, 40.4 × 2.0       | ROAD - 2-WAY · vehicles only · non-walkable                                                                                              |
| `grass-south`   | 0, 36, 40.4 × 4.0       | GRASS WITH TREES · non-walkable decor                                                                                                    |
| `wheat-field`   | 6.2, 0, 28 × 14         | WHEAT FIELD 28x14 · walkable · speed halves for every tile walked inside · at 20% of base speed or less the player runs out of the field |

The pavement is **split at the crosswalk** (`x 20.2–22.2`); the gap between
`pavement-west` and `pavement-east` is the 2-tile crosswalk.

## Dirt paths

Nine authored strips form one connected dirt network, plus the trash spur:

| Cell                  | Tile rect (x, y, w × h)                                          |
| --------------------- | ---------------------------------------------------------------- |
| `path-north-link`     | 13.2, 14, 1 × 5                                                  |
| `path-north-stub`     | 19.2, 18, 1 × 1                                                  |
| `path-north-walk`     | 13.2, 19, 11 × 1                                                 |
| `path-west-link`      | 13.2, 20, 1 × 8                                                  |
| `path-east-link`      | 23.2, 20, 1 × 8                                                  |
| `path-west-spur`      | 12.2, 23, 1 × 1                                                  |
| `path-central-spine`  | 20.2, 24, 1 × 4                                                  |
| `path-south-walk`     | 13.2, 28, 11 × 1                                                 |
| `path-stand-approach` | 15.2, 29, 1 × 2                                                  |
| `path-trash-link`     | 23.2, 28, 1 × 4 (joins `path-east-link` to the trashcan cluster) |

Pads, gates and service points are reached from the nearest reachable dirt
cell. Dirt path tiles are the only walkable dirt.

## Buildings (solid footprints)

| Cell           | Tile rect (x, y, w × h) | Label / rule                                                                                            |
| -------------- | ----------------------- | ------------------------------------------------------------------------------------------------------- |
| `datacenter`   | 7.2, 15, 5 × 5          | DATACENTER 5×5 · purchasable building · one block per level                                             |
| `silo`         | 18.2, 16, 2 × 2         | SILO 2×2 · pre-built · starts lvl 1                                                                     |
| `chicken-area` | 25.2, 19, 8 × 6         | CHICKEN AREA 8×6 · purchasable · walkable yard · player-only gate · player teleports outside when built |
| `bushes`       | 7.2, 20, 5 × 1          | BUSHES 5×1 · non-walkable                                                                               |
| `barn`         | 7.2, 22, 5 × 3          | BARN 5×3 · purchasable building · kitchen                                                               |
| `cold-cellar`  | 19.2, 22, 1 × 2         | COLD CELLAR 1×2 · purchasable building                                                                  |
| `bakery`       | 20.2, 22, 2 × 2         | BAKERY 2×2 · purchasable building                                                                       |
| `cattle-area`  | 7.2, 25, 5 × 4          | CATTLE AREA 5×4 · purchasable · requires BARN · walkable yard · player-only gate                        |
| `pond`         | 25.2, 26, 8 × 6         | POND 8×6 · non-walkable · purchasable mallard and fish school, reeds on the side                        |
| `stand`        | 14.2, 31, 3 × 2         | STAND 3×2 · non-walkable · sales counter                                                                |
| `trash-can`    | 23.2, 32, 1 × 1         | TRASH CAN 1×1 · building · starts lvl 1 (capacity 5 → 10 → 15)                                          |

Unlabelled yard is walkable grass. Unpurchased plots are flat ground outlines
and stay walkable. Buildings become collidable only once built (the silo starts
built).

## Purchase pads and actions

Every cell below is a 1×1 tile at its listed tile coordinate. “Requires X”
means purchasable once X exists. “lvl N–M” is an upgrade track across those
levels. “Purchase pad” = floor pad stood on to buy; “employee” = one-time hire.

| Cell                   | Tile (x, y) | Label / rule                                                        |
| ---------------------- | ----------- | ------------------------------------------------------------------- |
| `well-irrigation`      | 14.2, 14    | WELL (IRRIGATION) · purchasable building · non-walkable (one level) |
| `silo-harvester`       | 17.2, 17    | SILO-WHEAT HARVESTER · purchasable · lvl 2–3                        |
| `caretaker` (`feeder`) | 20.2, 17    | CARETAKER · purchasable · employee · one-time                       |
| `lamp-4`               | 14.2, 18    | LAMP POST · purchasable · center 50% blocked when built             |
| `scythe`               | 17.2, 18    | SCYTHE · purchasable tool                                           |
| `silo-capacity`        | 18.2, 18    | SILO CAPACITY UPGRADE · purchasable · lvl 2–3                       |
| `datacenter-story`     | 12.2, 19    | DATACENTER STORY ADD · purchasable · lvl 2–4                        |
| `egg-storage-1`        | 24.2, 19    | EGG STORAGE #1 · purchasable · requires CHICKEN COOP                |
| `lamp-3`               | 14.2, 20    | LAMP POST                                                           |
| `lamp-5`               | 22.2, 20    | LAMP POST                                                           |
| `egg-storage-2`        | 24.2, 20    | EGG STORAGE #2 · purchasable · requires CHICKEN COOP                |
| `upgrade-coop`         | 24.2, 21    | UPGRADE COOP · purchasable · lvl 2–3                                |
| `sleep`                | 12.2, 22    | SLEEP · action · skips the night                                    |
| `dog-house`            | 17.2, 22    | DOG HOUSE · purchasable · spawns dog · one-time                     |
| `bread-storage-1`      | 22.2, 22    | BREAD STORAGE #1 · purchasable · requires BAKERY                    |
| `bread-storage-2`      | 22.2, 23    | BREAD STORAGE #2 · purchasable · requires BAKERY                    |
| `add-hen`              | 24.2, 24    | ADD HEN · purchasable · requires CHICKEN COOP                       |
| `barn-upgrade`         | 12.2, 24    | BARN UPGRADE · purchasable · lvl 2–3                                |
| `cellar-capacity`      | 19.2, 24    | CELLAR CAPACITY · purchasable · lvl 2–3                             |
| `lamp-6`               | 21.2, 24    | LAMP POST                                                           |
| `milk-storage-1`       | 12.2, 27    | MILK STORAGE #1 · purchasable · requires CATTLE AREA                |
| `duck`                 | 12.2, 31    | POND DUCK · purchasable · stocks the pond · one-time                |
| `fish`                 | 12.2, 32    | POND FISH · purchasable · stocks the pond · one-time                |
| `pond-feed`            | 27.2, 28    | FEED SPOT · interaction · needs PIER + POND FISH · pays 1 wheat     |
| `lamp-2`               | 14.2, 27    | LAMP POST                                                           |
| `baker`                | 19.2, 27    | BAKER · purchase pad · employee · one-time                          |
| `player-spawn`         | 21.2, 27    | PLAYER SPAWN · start position                                       |
| `milk-storage-2`       | 12.2, 28    | MILK STORAGE #2 · purchasable · requires CATTLE AREA                |
| `lamp-7`               | 19.2, 30    | LAMP POST                                                           |
| `lamp-8`               | 22.2, 30    | LAMP POST                                                           |
| `collector`            | 9.2, 31     | COLLECTOR · purchase pad · employee · one-time                      |
| `marketing`            | 10.2, 31    | MARKETING · purchase pad · cooldown · repeatable                    |
| `cat`                  | 11.2, 31    | CAT · purchase pad · employee · one-time (decorative)               |
| `seller`               | 13.2, 31    | SELLER · purchase pad · employee · one-time                         |
| `request-truck`        | 19.2, 31    | REQUEST TRUCK · purchase pad · cooldown · repurchasable             |
| `trash-upgrade`        | 23.2, 31    | TRASH UPGRADE · purchasable · lvl 2–3 (on `path-trash-link`)        |
| `trashman`             | 24.2, 31    | TRASHMAN · purchase pad · employee · one-time                       |
| `lamp-1`               | 13.2, 32    | LAMP POST                                                           |
| `cow`                  | 33.2, 32    | COW · purchasable · requires CATTLE AREA                            |

**Coop west column (x = 24.2), top to bottom:** egg storage #1 (y 19), egg
storage #2 (y 20), upgrade coop (y 21), empty (y 22), gate (y 23), add hen
(y 24).

Cell-id notes for the map descriptors (target SVG ids in parentheses where
they differ): `caretaker` keeps the target SVG id `feeder`; `upgrade-coop`
(y 21), `cow` (33.2, 32) and `trash-upgrade` (23.2, 31) are new cells not
present in the target SVG. The **datacenter** plot at (7.2, 15) buys block 1;
`datacenter-story` (12.2, 19) buys stories 2–4.

Dirt and pads are independent layers: `path-trash-link` runs under the
`trash-upgrade` pad at (23.2, 31). Its 1×4 span (y 28–31) joins
`path-east-link` at row 28 and ends directly north of the trash can at (23.2,
32); the worker interacts with the bin from the dirt within
`TRASH_INTERACTION_RADIUS = 2.2`. **No fence is cut at the trashcan.**

## Dynamic cells and overlays

| Cell            | Tile rect (x, y, w × h) | Label / rule                                                                    |
| --------------- | ----------------------- | ------------------------------------------------------------------------------- |
| `truck-parking` | 20.2, 30, 2 × 3         | TRUCK PARKING SPOT 2×3 · non-walkable while occupied · accessed from the road   |
| `crosswalk`     | 20.2, 33, 2 × 1         | CROSSWALK 2×1 · customers + truck only · customers wait while truck moves       |
| `chicken-coop`  | 25.2, 19, 3 × 3         | CHICKEN COOP 3×3 · auto-built with chicken area · non-walkable                  |
| `gate-chicken`  | 24.2, 23, 1 × 1         | GATE 1×1 · player only · animals blocked                                        |
| `gate-cattle`   | 12.2, 26, 1 × 1         | GATE 1×1 · player only · animals blocked                                        |
| `pier`          | 24.2, 28, 4 × 1         | PIER 4×1 · purchasable · walkable only while built (1 bank tile + 3 pond tiles) |
| `gate` (truck)  | 20.2, 33, 2 × 0.2       | GATE · opens while truck arrives, parks or leaves                               |

## Fences and the barn door

Fences and the truck gate are **20 px (0.2 tile)** strips drawn off-grid. Side
strips sit between decor and yard; bottom strips cover the top 20 px of the
pavement / crosswalk row. They block every actor. **No fence is cut at the
trashcan** — the trash spur approaches it from the north.

| Cell               | Tile rect (x, y, w × h) |
| ------------------ | ----------------------- |
| `fence-west`       | 6.0, 0, 0.2 × 33        |
| `fence-east`       | 34.2, 0, 0.2 × 33       |
| `fence-chicken-n`  | 25.2, 19, 8 × 0.2       |
| `fence-chicken-w0` | 25.2, 19.2, 0.2 × 2.8   |
| `fence-chicken-e`  | 33.0, 19.2, 0.2 × 5.8   |
| `fence-chicken-w1` | 25.2, 22, 0.2 × 1.0     |
| `fence-chicken-w2` | 25.2, 24, 0.2 × 0.8     |
| `fence-chicken-s`  | 25.2, 24.8, 8 × 0.2     |
| `fence-cattle-n`   | 7.2, 25, 5 × 0.2        |
| `fence-cattle-w`   | 7.2, 25.2, 0.2 × 3.8    |
| `fence-cattle-e1`  | 12.0, 25.2, 0.2 × 0.8   |
| `fence-cattle-e2`  | 12.0, 27, 0.2 × 1.8     |
| `fence-cattle-s`   | 7.4, 28.8, 4.8 × 0.2    |
| `fence-south-w`    | 6.0, 33, 8.2 × 0.2      |
| `fence-south-mid`  | 17.2, 33, 3 × 0.2       |
| `fence-south-e`    | 22.2, 33, 12.2 × 0.2    |

- `barn-door` — (10.8, 24.84, 0.8 × 0.32): an 80 px visual opening in the
  barn-side fence (x 1080–1160, y 2500) where the barn opens onto the cattle
  area. It does not change walkability; the 1×1 cattle gate is the player's
  entry.
- The south fence has two openings: the sales-stand opening (`x 14.2–17.2`) and
  the 2-tile truck gate (`x 20.2–22.2`).

## Shared rules

- **Chicken area:** the 3×3 coop is an overlay inside the full 8×6 fenced
  perimeter; the yard is walkable, its fence is not; the player is teleported
  outside when the area is built.
- **Cattle area:** fenced yard with one 1×1 gate at (12.2, 26); the barn door is
  visual only.
- **Yard gates:** walkable for the player only — animals cannot pass them.
- **Pavement:** customers only, strictly left → right; player non-walkable.
  **Crosswalk:** customers + truck; customers wait while the truck moves.
  **Road:** vehicles only.
- **Lamp post (1×1):** the centre 50% (0.5 × 0.5 tile) becomes non-walkable
  once built.
- **Wheat field (28×14):** walkable; speed halves for every tile walked inside;
  at 20% of base speed or less the player runs out of the field.
- **Pier:** 4×1 overlay — 1 tile on the bank + 3 tiles over the pond; `$90`;
  walkable only while built.
- **Sleep:** free action; appears in the evening (`phase >= 0.6`); skipping the
  night advances to morning (phase 0.25) and dismisses the customer queue.
- **Caretaker:** `feeder`; carries wheat food between the silo and the animal
  gates (chicken area gate at 24.2, 23; cattle area gate at 12.2, 26).
- **Cat:** purely decorative; roams the map with pathfinding — walks, stops to
  sit, sometimes runs.
- **Trash can:** building, 3 levels, capacity only (5 → 10 → 15 trash units,
  one unit = one rotten egg or one spoiled specialty good). Truck visits empty
  it.
- **Upgrade tracks:** `lvl N–M` and “requires X” as defined above.

## Legend (rendered in `assets/map.svg`)

The SVG draws a 560 × 532 legend box in the upper-left corner with:

1. **Colour legend** — blue = terrain / buildings, green outline = wheat field,
   sand = dirt path, purple = purchase pad, orange dashed = dynamic (parking,
   crosswalk), green dashed = overlay on another cell (coop, pier, gates),
   dark grey = fence; faint 1-tile grid, bold every 5 tiles; vertical lines
   follow the yard offset x = 620 + 100n.
2. **Boundaries** — fence/truck-gate 20 px off-grid strips, what they block,
   pavement / crosswalk / road rules, the two yard gates and their coordinates,
   and the barn door note.
3. **Cell rules** — lamp centre-50%, wheat speed/eject, chicken area
   overlay/teleport, barn door visual-only, pier 4×1, and the
   requires / lvl N–M / purchase pad / employee definitions.
