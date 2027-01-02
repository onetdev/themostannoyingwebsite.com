# Egg Tower — Map

The farm is a **28 × 24 tile** playable yard with 1 tile = 1 world unit = 100 px.
The authored layout lives in `game/layout/tile-map.ts`, `game/layout/spatial.ts`
and `game/layout/fences.ts`; `docs/map.svg` is generated from those
descriptors by `pnpm --filter @maw/egg-tower run map:export` (drift checked by
`map:check`).

## Coordinate system

- The exported map uses the default island seed: **36 × 29 tiles**
  (`3600 × 2900 px`) at 100 px per tile, with the yard offset at
  **x = 400 px** (`x = 4` tiles) and **y = 1000 px** (`y = 10` tiles).
- The playable yard is **28 × 24 tiles**: tiles `x 6.2–34.2`, `y 0–24.0`
  (`x ∈ [-14, 14)`, `z ∈ [-10, 23)` in world units). North is up (`-Z`),
  `+X` is east, `+Z` is south.
- **Jagged side apron:** seeded grass outside the west/east fence, 1–3 cells
  deep per farm row (always 4-connected to the farm across the fence line).
  There is no apron beyond the road: the road's outer edge is the island edge.
- **North fence:** a 0.2-tile strip on the top of the wheat row, full farm
  width — the farm is enclosed on all four sides.
- South of the yard: a 1-tile pavement (`y 24–25`) and a 4-tile road
  (`y 25–29`, two cells per direction) spanning the farm width plus the shared
  road-row apron and 1 extra tile on each end. No grass strip below the road.
- **Grid:** faint 1-tile lines; bold lines every 5 tiles, derived from the yard
  offset rather than fixed pixels. Vertical lines run the yard height; horizontal
  lines run the full map width over the yard rows.
- Pads, gates and service points do not own dirt tiles; they sit on or beside
  the authored dirt and are reached from the nearest reachable dirt cell.

## Terrain

The runtime terrain is the authored sparse **surface matrix**
(`game/world/surface-map.ts`): every integer cell carries one of `grass`,
`dirt`, `path_with_rocks`, `sidewalk`, `road` or `water` (`null` = void outside
the island). The island footprint is seed-driven (`game/layout/island-layout.ts`,
`GameState.islandSeed`): the fixed 28×24 yard plus the jagged west/east apron
and the customer rows. It is derived from the same shared tile descriptors listed below,
and is the single source for the merged island mesh, the unified nav grid
(`game/nav/nav.ts`) and the REDPILL permission overlay. The pond is painted as
`water` cells; the crosswalk is a `sidewalk` cell that only vehicles may drive
over. Buildings, props, fences and actors are overlays and are never baked into
the island mesh.

| Cell            | Tile rect (x, y, w × h)                                       | Label / rule                                                                                                         |
| --------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `apron-*`       | per-seed, west/east of the fence, 1–3 deep                    | JAGGED GRASS APRON · non-walkable decor · shrubs on ~half the cells, occasional trees, one guaranteed east-side tree |
| `pavement-west` | `farm.minTX − apronW − 1`, 24, to crosswalk × 1               | PAVEMENT · customers only · strictly left → right · player non-walkable                                              |
| `pavement-east` | crosswalk end, 24, to `farm.maxTX + apronE + 1` × 1           | PAVEMENT · customers only · strictly left → right · player non-walkable                                              |
| `road`          | `farm.minTX − apronW − 1`, 25, `28 + apronW + apronE + 2` × 4 | ROAD - 2+2 · vehicles only · non-walkable                                                                            |
| `wheat-field`   | 6.2, 0, 28 × 5                                                | WHEAT FIELD 28×5 · walkable · every tile harvestable · flat 50% movement speed inside                                |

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
| `datacenter`   | 7.2, 15, 5 × 5          | DATACENTER 5×5 · purchasable building · one 1×5 strip per level (4 building + 1 AC strip)               |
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

Unlabelled yard is walkable grass. Unpurchased plots are flat,
semi-opaque dashed footprint layers sized to their tile rect above and stay
walkable. Buildings become collidable only once built (the silo starts built).
Each building plot's station centre is its tile-rect centre, so standing
anywhere on the plot footprint funds that purchase.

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
| `datacenter-block`     | 12.2, 19    | DATACENTER BLOCK ADD · purchasable · lvl 2–5                        |
| `egg-storage-1`        | 24.2, 19    | EGG STORAGE #1 · purchasable · requires CHICKEN COOP                |
| `lamp-3`               | 14.2, 20    | LAMP POST                                                           |
| `lamp-5`               | 22.2, 20    | LAMP POST                                                           |
| `egg-storage-2`        | 24.2, 20    | EGG STORAGE #2 · purchasable · requires CHICKEN COOP                |
| `upgrade-coop`         | 24.2, 21    | UPGRADE COOP · purchasable · lvl 2–3                                |
| `sleep`                | 12.2, 22    | SLEEP · action · skips the night                                    |
| `dog-house`            | 17.2, 22    | DOG HOUSE · purchasable · unlock dog · one-time                     |
| `dog`                  | 15.2, 33    | DOG · purchasable · requires DOG HOUSE · one-time                   |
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

The **datacenter** plot at (7.2, 15) buys strip 1; `datacenter-block`
(12.2, 19) buys strips 2–5.

Dirt and pads are independent layers: `path-trash-link` runs under the
`trash-upgrade` pad at (23.2, 31). Its 1×4 span (y 28–31) joins
`path-east-link` at row 28 and ends directly north of the trash can at (23.2,
32); the worker interacts with the bin from the dirt within
`simulationConfig.interaction.trash = 2.2`. **No fence is cut at the trashcan.**

## Dynamic cells and overlays

| Cell            | Tile rect (x, y, w × h) | Label / rule                                                                    |
| --------------- | ----------------------- | ------------------------------------------------------------------------------- |
| `truck-parking` | 20.2, 30, 2 × 3         | TRUCK PARKING SPOT 2×3 · non-walkable while occupied · accessed from the road   |
| `crosswalk`     | 20.2, 33, 2 × 1         | CROSSWALK 2×1 · customers + truck only · customers wait while truck maneuvers   |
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
| `fence-north`      | 6.0, 0, 28.4 × 0.2      |
| `fence-west`       | 6.0, 0, 0.2 × 24        |
| `fence-east`       | 34.2, 0, 0.2 × 24       |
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
| `fence-south-w`    | 6.0, 24, 8.2 × 0.2      |
| `fence-south-mid`  | 17.2, 24, 3 × 0.2       |
| `fence-south-e`    | 22.2, 24, 12.2 × 0.2    |

- `barn-door` — (10.8, 24.84, 0.8 × 0.32): an 80 px visual opening in the
  barn-side fence (x 1080–1160, y 2500) where the barn opens onto the cattle
  area. It does not change walkability; the 1×1 cattle gate is the player's
  entry.
- The south fence has two openings: the sales-stand opening (`x 14.2–17.2`) and
  the 2-tile truck gate (`x 20.2–22.2`).

## Shared rules

- **Fences:** the farm is enclosed on all four sides at the farm edge; the
  north fence sits on the top 0.2 strip of the wheat row; the road-side fence
  keeps its stand opening and 2-tile truck gate.
- **Chicken area:** the 3×3 coop is an overlay inside the full 8×6 fenced
  perimeter; the yard is walkable, its fence is not; the player is teleported
  outside when the area is built.
- **Cattle area:** fenced yard with one 1×1 gate at (12.2, 26); the barn door is
  visual only.
- **Yard gates:** walkable for the player only — animals cannot pass them.
- **Pavement:** customers only, strictly left → right; player non-walkable.
  **Crosswalk:** customers + truck; customers wait while the truck maneuvers.
  **Road:** vehicles only.
- **Lamp post (1×1):** the centre 50% (0.5 × 0.5 tile) becomes non-walkable
  once built. Posts are named after their nearby landmark (`station.lamps.*`)
  on their pads only (lamps have no purchase tree entry or panel list).
- **Wheat field (28×5):** walkable; every tile is harvestable (140 clumps);
  movement speed is a flat 50% while inside the field — no depth penalty, no
  ejection.
- **Jagged side apron:** seed-driven grass 1–3 cells deep per farm row on the
  west/east sides, always 4-connected to the farm across the fence line; the
  canopy is decorative and non-walkable.
- **Pier:** 4×1 overlay — 1 tile on the bank + 3 tiles over the pond; `$90`;
  walkable only while built.
- **Sleep:** free action; usable from dusk (`timeOfDay >= 0.75`); skipping the
  night advances to dawn (`timeOfDay = 0.25`) and dismisses the customer queue.
- **Caretaker:** `feeder`; carries wheat food between the silo and the animal
  gates (chicken area gate at 24.2, 23; cattle area gate at 12.2, 26).
- **Cat:** purely decorative; roams the map with pathfinding — walks, stops to
  sit, sometimes runs; flees from a nearby dog.
- **Dog:** one-time purchase after the dog house; roams the map, chases the cat
  off and deters weasels within 5 tiles of the chicken area at night.
- **Milk Hand:** carries milk from the cattle gate to the barn / cold cellar.
- **Shopkeeper:** staffs the sales stand so customers are served.
- **Trash can:** building, 3 levels, capacity only (5 → 10 → 15 trash units,
  one unit = one rotten egg or one spoiled specialty good). Truck visits empty
  it.
- **Upgrade tracks:** `lvl N–M` and “requires X” as defined above.

## Legend (rendered in `docs/map.svg`)

The SVG draws a 560 × 532 legend box in the upper-left corner with:

1. **Colour legend** — blue = terrain / buildings, green outline = wheat field,
   sand = dirt path, purple = purchase pad, orange dashed = dynamic (parking,
   crosswalk), green dashed = overlay on another cell (coop, pier, gates),
   dark grey = fence; faint 1-tile grid, bold every 5 tiles; vertical lines
   follow the yard offset x = 620 + 100n.
2. **Boundaries** — fence/truck-gate 20 px off-grid strips, what they block,
   pavement / crosswalk / road rules, the two yard gates and their coordinates,
   and the barn door note.
3. **Cell rules** — lamp centre-50%, wheat 50% movement speed, chicken area
   overlay/teleport, barn door visual-only, pier 4×1, and the
   requires / lvl N–M / purchase pad / employee definitions.
