# Egg Tower — Buildings, pads and upgrades

Purchases can be made on the map from ground pads, or from the Purchase tree
overlay's card buy button (which pays the remaining cost including any banked
amount and completes the same purchase). The map coordinates and cell names
live in [`map.md`](map.md); prices and loan rules live in
[`economy.md`](economy.md).

## Purchase mechanics (all pads)

Every purchasable track is defined once in `game/purchases/registry.ts`
(levels, per-level cost, unlock requirements). Map pads are derived offers
from that registry: a building keeps its plot pad for level 1 and later
levels relocate to the authored upgrade tiles; pads whose gate is unmet stay
on the map with a lock label. Repeatable actions outside the registry (cows,
hens, lamps, marketing, request-truck) and hires keep their existing pads.
The Purchase tree overlay is the one purchase UI: a column-based fork graph
whose edges are the registry requirements (roots on the left, every child one
column to the right, a parent centred on its children). Standalone tracks with
no requirements group into the leftmost column. Cards are compact — icon,
title, cost/level and an inline buy button with the next price — and stay put
while dragging the background to pan; wheel, pinch and the side slider zoom.
Hover shows the description and the unmet gate and lights the ancestor
connectors. The overlay fills the area between
the HUD bars and pauses the clock while open (closing restores the player's
previous pause intent). Lamps stay map-only: they have pads in the world but no
tree node and no panel list.

Map pads use the banking/dwell/ramp mechanics; tree card purchases pay the
remaining cost directly. Banking, dwell, ramp and refund rules live in
[`economy.md`](economy.md) §Purchase banking. Pad floor text is localized
through the scene's `resolveStationTitle` hook. **“Requires X”** = purchasable
once X exists. **“lvl N–M”** = an upgrade track across those levels.
**“Employee”** = a one-time hire (employees and companions live outside the
purchase tree).

## Plots and buildings

| Building              | Size / map cell        | Cost / unlock                           | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------- | ---------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Silo**              | 2×2, pre-built level 1 | Starts built                            | Stores wheat sheaves. Capacity tiers 2–3 from its 1×1 pad (`silo-capacity`). Never locked.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **Barn**              | 5×3 plot               | `$25` starter plot                      | Red barn with grey gable roof, X-braced doors, loft door, cupola and weathervane, hay bales, barrel, chimney with smoke and a striped kitchen window awning. Hosts the kitchen (`barn-upgrade` raises the kitchen level).                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **Bakery**            | 2×2 at (20.2, 22)      | `$180`                                  | Annex beside the cold cellar: stone walls, oven and smoking chimney. Mills wheat into flour and bakes bread.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **Chicken area**      | 8×6 at (25.2, 19)      | `$20`                                   | Builds the 3×3 coop house in the yard's NW corner, starts **2 hens + 1 egg**, unlocks the coop pads on the west edge (Egg storage #1, Egg storage #2, Upgrade coop, Add hen), and teleports the player outside. Coop sign, egg crate, 3 visual tiers by coop level.                                                                                                                                                                                                                                                                                                                                                                         |
| **Cattle area**       | 5×4 at (7.2, 25)       | Requires BARN · `$240` (includes 1 cow) | Fenced 5×4 grass yard with a barn-side door, walkable yard and a player-only 1×1 gate at (12.2, 26). Cows produce milk from silo wheat feed; milk cans collected by the worker.                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Cold cellar**       | 1×2 at (19.2, 22)      | `$70` purchasable building              | Churns milk into cheese and butter while the worker or Baker works its hatch; milk is delivered here once built. Also slows rot everywhere by 15% per level (down to 40% of base rate). Upgraded by Cellar capacity.                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **Pond**              | 8×6 at (25.2, 26)      | Static                                  | Non-walkable; swimming mallard, reeds on the side. Can carry the 4×1 pier.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **Bushes**            | 5×1 at (7.2, 20)       | Static                                  | Non-walkable decor between the datacenter and barn.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Stand**             | 3×2 at (14.2, 31)      | Static                                  | Non-walkable sales counter behind the queue.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **Trash can**         | 1×1 at (23.2, 32)      | Starts at level 1                       | 3 levels, capacity only: **5 → 10 → 15** trash units (one unit = one rotten egg or one spoiled specialty good). Truck visits empty it. Blocks movement.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Well (irrigation)** | 1×1 at (14.2, 14)      | Purchasable building                    | One level only; non-walkable once built. Shortens wheat regrowth and hand-pick hold, and adds `+1` yield to scythe and hand-pick wheat.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Data center**       | 5×5 at (7.2, 15)       | After loan payoff                       | Five 1×5 strips across the lot, laid from the bushes edge toward the wheat field: levels 1–4 each add one continuous building strip, level 5 adds the north-most AC-unit strip with roof units and a blinking red beacon. `$3,000` base, `×2` per level (`$93,000` total); each strip adds a `10%` sale multiplier (max `1.5×`). Unlocks when at least one loan was taken and all taken loans are fully repaid. Each strip also scales the server hum + fan bed (`syncDataCenterHum`, silent at 0). Strip 1 is bought from the plot pad at the datacenter plot center; strips 2–5 are bought from the `datacenter-block` pad at (12.2, 19). |

### Data center details

- State field `dataCenterLevel`. Unlock rule: at least one taken loan fully
  repaid and no active loan remains (`toobigtofail` satisfies this only if a
  loan was taken).
- **No passive income or production multipliers** beyond the per-strip sale
  multiplier in the economy table.
- Marks permanent progression toward `egg-tower-datacenter-complete` (all 5 strips).
- Matte dark charcoal shell, darker glass band, blinking rack LEDs, roof trim.
- Visuals: GLBs `datacenter-l1..l5`.

### Trash can details

- The bin is a metal trash can with a tilted lid and ribs; it blocks movement.
- Trash capacity is the number of trash units (one unit = one rotten egg or one
  spoiled specialty good) the bin can hold before rot disposal stops. Upgraded
  by the `trash-upgrade` pad at (23.2, 31), which shares its tile with the
  `path-trash-link` dirt spur and is reached from the dirt. The worker is
  within `simulationConfig.interaction.trash = 2.2` when standing on the dirt beside it.
- Checked at the trash: depositing rotten goods fills the bin; a full bin stops
  accepting trash until a pickup-truck visit empties it.
- Stats: `stats.eggsTrashed`, `stats.goodsTrashed`.

## Upgrade tracks and pads

| Pad                | Map tile   | Effect                                            | Tracks   |
| ------------------ | ---------- | ------------------------------------------------- | -------- |
| `silo-capacity`    | (18.2, 18) | Raises silo wheat capacity; lvl 2–3               | 2 levels |
| `cellar-capacity`  | (19.2, 24) | Raises cold-cellar rot-slow level; lvl 2–3        | 2 levels |
| `barn-upgrade`     | (12.2, 24) | Raises barn/kitchen level; lvl 2–3                | 2 levels |
| `upgrade-coop`     | (24.2, 21) | Raises coop level; lvl 2–3                        | 2 levels |
| `silo-harvester`   | (17.2, 17) | Silo-wheat harvester machine; purchasable lvl 2–3 | 2 levels |
| `trash-upgrade`    | (23.2, 31) | Trash can capacity 5 → 10 → 15; lvl 2–3           | 2 levels |
| `datacenter-block` | (12.2, 19) | Data center strips 2–5; lvl 2–5                   | 4 levels |

### Building-specific storage pads

| Pad               | Map tile   | Requires     | Effect                   |
| ----------------- | ---------- | ------------ | ------------------------ |
| `egg-storage-1`   | (24.2, 19) | CHICKEN COOP | Coop egg capacity tier 1 |
| `egg-storage-2`   | (24.2, 20) | CHICKEN COOP | Coop egg capacity tier 2 |
| `bread-storage-1` | (22.2, 22) | BAKERY       | Bread storage tier 1     |
| `bread-storage-2` | (22.2, 23) | BAKERY       | Bread storage tier 2     |
| `milk-storage-1`  | (12.2, 27) | CATTLE AREA  | Milk storage tier 1      |
| `milk-storage-2`  | (12.2, 28) | CATTLE AREA  | Milk storage tier 2      |

Coop west column, top to bottom (x = 24.2): egg storage #1 (y 19), egg storage
#2 (y 20), upgrade coop (y 21), empty (y 22), gate (y 23), add hen (y 24).

### Coop pads

| Pad                   | Map tile      | Cost                         | Effect                                                                    |
| --------------------- | ------------- | ---------------------------- | ------------------------------------------------------------------------- |
| **Add hen**           | (24.2, 24)    | `$15`                        | Buys one hen into the coop up to its quota. Requires CHICKEN COOP.        |
| **Upgrade coop**      | (24.2, 21)    | `$40` base, `×1.8` per level | Raises the coop track to lvl 2–3; drives the coop's three visual tiers.   |
| **Egg storage #1/#2** | (24.2, 19/20) | `$35` base, `×1.8` per level | Two separate storage tiers — raises coop egg capacity toward 6 → 12 → 18. |
| **Gate**              | (24.2, 23)    | —                            | Not a pad; the 1×1 chicken-area gate overlay.                             |

## One-time and individual purchases

| Pad                                       | Map tile                                         | Cost           | Effect                                                                                                                                                                                                                                                                                                                        |
| ----------------------------------------- | ------------------------------------------------ | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Scythe**                                | (17.2, 18)                                       | `$10`          | One-time tool. Walking through mature wheat instantly cuts the clump for two sheaves; worker visibly holds a scythe. Without it, hand-pick takes 2.5 s. Available from the start.                                                                                                                                             |
| **Lamp posts (×8)**                       | `lamp-1..lamp-8`                                 | `$40` per post | Each lamp post starts unbuilt as a compact purchase pad and is named after its nearby landmark (market stand, cattle gate, north path, silo corner, chicken corner, bakery, truck gate, trash corner). Buying one erects the post and lights that zone at night. Once built, the centre 50% of its tile becomes non-walkable. |
| **Dog house**                             | (17.2, 22)                                       | `$80`          | Purchasable; unlocks the one-time **Dog** purchase on its own pad.                                                                                                                                                                                                                                                            |
| **Dog**                                   | (14.2, 33)                                       | `$60`          | One-time; requires the dog house. Spawns a roaming dog that chases the cat off and deters weasels within 5 tiles of the chicken area at night. Not an employee.                                                                                                                                                               |
| **Caretaker** (feeder)                    | (20.2, 17)                                       | One-time hire  | Employee who carries wheat food between the silo and the animal gates. $160 hire, `$4/day`; requires `wheatHarvested >= 12`. See [`automation.md`](automation.md).                                                                                                                                                            |
| **Cat**                                   | (11.2, 31)                                       | One-time hire  | Decorative cat that roams the whole map with pathfinding. $50; wage $0.                                                                                                                                                                                                                                                       |
| **Baker / Collector / Seller / Trashman** | (19.2, 27) / (9.2, 31) / (13.2, 31) / (24.2, 31) | One-time hires | Automation employees; see [`automation.md`](automation.md).                                                                                                                                                                                                                                                                   |
| **Player spawn**                          | (21.2, 27)                                       | —              | Start position marker; not purchasable.                                                                                                                                                                                                                                                                                       |

## Actions and repeatable pads

| Pad               | Map tile   | Cooldown             | Effect                                                                                                                                        |
| ----------------- | ---------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **Sleep**         | (12.2, 22) | —                    | Free action. Usable from dusk (`timeOfDay >= 0.75`). Skips the night (advances to dawn, `timeOfDay = 0.25`) and dismisses the customer queue. |
| **Marketing**     | (10.2, 31) | `60 s` campaign      | Repeatable campaign: raises star-customer chance and order size for 60 s, then expires and the pad becomes purchasable again.                 |
| **Request truck** | (19.2, 31) | Half a day (`120 s`) | $50; calls a pickup truck at any time during gameplay. Repurchasable.                                                                         |

## Pond & pier

- **Pier** — 4×1 overlay at (24.2, 28) off the pond's south-west bank: 1 tile
  on the bank + 3 tiles over the water. $90; walkable only while built. The
  far (east) end carries the pond feed spot.
- **Pond duck** — one-time $60 purchase at the pad next to the cat pad
  (12.2, 31). Stocks the pond with the mallard, which now swims a real
  water-only route: it accelerates, cruises, pauses, picks a new direction and
  routes around the pier deck. Decor only.
- **Pond fish** — one-time $70 purchase at (12.2, 32). Stocks the pond with a
  small fish school that idles under the surface and converges on crumbs.
- **Feed spot** — 1×1 interaction at the far pier end (27.2, 28). Requires the
  pier built and the fish stocked. Stand there with at least one carried wheat:
  after a 0.9 s dwell one wheat is spent, crumbs are scattered into the pond,
  and splashes/ripples plus the fish reaction play (2.5 s cooldown).
