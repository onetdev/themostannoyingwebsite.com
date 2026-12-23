# Egg Tower — Gameplay

Rules source of truth for day/night, the worker loop, customers, animals, wheat,
trash and cheats. Map layout is in [`map.md`](map.md); building prices/effects
in [`buildings.md`](buildings.md) and [`economy.md`](economy.md); employee
roles in [`automation.md`](automation.md); HUD/feedback in [`ui.md`](ui.md).

## Day / night cycle

- A day-night cycle runs every **120 seconds** (`DAY_NIGHT_CYCLE_SECONDS`):
  sky color, sun direction, ambient light and a warm dusk tint shift from
  daytime through sunset to a **deep, dark night** and back, derived from
  `elapsed` with no saved state (`game/sim/day-cycle.ts`; renderer
  `day-cycle.ts`). One real-world minute is one in-game day (`DAY_SECONDS =
  60`).
- The night window is the **midnight core**, phase `0.6–0.95`
  (`NIGHT_START_PHASE` / `NIGHT_END_PHASE`). The clock can be pinned to
  midnight or noon with the `whatwedointheshadows` / `itshighnoon` cheats.
- **Night effects:**
  - Weasels only raid at night: no new weasels spawn during the day, and any
    weasel still digging its way out retreats at dawn.
  - No new customers arrive at night; customers already in the queue stay in
    line and keep their normal patience.
  - The sky, ambient and hemisphere light drop significantly darker so unlit
    areas are dim and **lit lamp posts matter for visibility** (warm additive
    lantern halo and point-light pool fading with `getNightness`).
  - The **Sleep** pad (12.2, 22) appears in the evening; using it is free,
    skips the night and dismisses the customer queue. The exact evening phase
    threshold is an open item in [`changelog.md`](changelog.md).
- The HUD shows a sun/moon widget with phase label, day number and cycle
  progress.

## Starter farm

- Fresh farm, **debt-free**: `$50` cash, a **pre-built level-1 wheat silo**, the
  **scythe** pad (`$10`) available from the start, **no barn** and **no chicken
  area**.
- Starter cash covers the chicken area (`$20`) and barn plot (`$25`) (or the
  barn and the scythe). The silo upgrade (`$27` for level 2) comes from early
  profits.
- All **8 lamp posts** start unbuilt on their own pads. The **bakery** and
  **cattle area** are optional later purchases. The **data center** stays
  locked until loans are repaid.

## Worker loop

1. **Wheat field:** harvest wheat clumps (see §Wheat field below) and deposit
   sheaves at the silo by walking near it. Without the scythe, hand-pick takes
   `WHEAT_HAND_PICK_SECONDS = 2.5` s per sheaf; with the scythe, walking through
   a mature clump cuts it for two sheaves. Carried sheaves stack on the
   worker's head up to carry capacity. The field slows the worker: speed halves
   for every tile walked inside; at 20% of base speed or less the player runs
   out of the field.
2. **Feeding animals:** hens lay only while fed wheat; a full coop does not
   eat. With no silo or an empty silo, laying pauses and the HUD warns
   `No wheat — hens are not laying`. Dairy cows likewise need wheat feed. The
   **Caretaker** employee carries wheat food between the silo and the animal
   gates — see [`automation.md`](automation.md) and open items in
   [`changelog.md`](changelog.md).
3. **Chicken coop:** walking near the coop collects laid eggs into the basket
   up to carry capacity. Each hen lays one egg per fixed `LAY_INTERVAL_SECONDS =
   90` s while fed wheat, capped at coop egg capacity; there is no laying-speed
   upgrade. Coop capacity, level and hen limit come from the coop pads —
   [`buildings.md`](buildings.md) §Coop pads.
4. **Barn kitchen / bakery:** walk near the kitchen to deposit carried raw
   eggs (up to raw capacity) and pick up cooked eggs (carried, cooked first).
   Once the **bakery** is built, the barn mills silo wheat into `flour` and
   bakes `flour + rawEgg` into `bread`. See [`buildings.md`](buildings.md).
5. **Cattle area:** walking near the yard collects milk cans manually; milk is
   churned into `cheese` and `butter` in the barn. Cows produce milk on measured
   timers. See [`buildings.md`](buildings.md) §Plots and buildings.
6. **Sales stand:** walking near the stand sells carried goods straight to the
   front waiting customer's order. The stand also holds stock delivered by the
   Seller and serves only **fresh** stock while staffed (worker within
   interaction radius or `marketRunner` physically at the stand). Rotten goods
   occupy stand capacity until cleared. Full stand rules are in §Customer queue.
7. **Purchase pads:** all purchases happen on the map (see `buildings.md` for
   the full pad list). Dwell/banking/refund mechanics live in
   [`economy.md`](economy.md) §Purchase banking.
8. **Rotten goods & trash:** eggs rot after `EGG_ROT_SECONDS = 120` s. One
   fresh egg per stock turns rotten every 120 s in the coop (`eggs` +
   `rotten`), the kitchen (`raw`/`cooked` + `rawRotten`/`cookedRotten`, separate
   timers per stock) and the stand; carried eggs (worker and employees) rot
   into `carriedRotten`. Rotten goods cannot be sold, cooked, picked up for
   cooking or delivered to the stand; they still occupy storage and render in a
   dark green-grey (`rottenEgg`) tint. Walking close to the **trash can**
   discards the worker's carried rotten goods and the rotten stock of any coop,
   kitchen or stand within `TRASH_INTERACTION_RADIUS = 2.2` (free). The bin
   holds **5 / 10 / 15** trash units by level and is emptied by pickup-truck
   visits; see [`buildings.md`](buildings.md) §Trash can details.
   `stats.eggsRotten`/`eggsTrashed` track eggs;
   `stats.goodsRotten`/`goodsTrashed` track spoiled specialty goods.
9. **Sleep:** using the Sleep pad in the evening skips the night and dismisses
   the customer queue.

## Wheat field

- Harvestable **wheat clumps** sit on two tile rows (`z` tiles -10 and -9, `x`
  tiles -8..8, one clump per tile center) beside the wheat-field action point
  on the authored dirt. The field renders as an `InstancedMesh` so
  cutting/regrowing is cheap.
- Clumps regrow over time. Irrigation (the Well building) speeds regrowth and
  hand-pick hold, adds `+1` yield to the scythe and hand-pick. Sheaves stack on
  the worker's head up to carry capacity.
- **Silo-wheat harvester:** a purchasable machine (lvl 2–3) that drives to
  every ripe clump, reaps it, carries the load to the silo and repeats until no
  mature clumps remain, then idles. A full silo keeps it waiting. It does not
  collect milk.
- **Goods:** `rawEgg`, `cookedEgg`, `wheat`, `flour`, `bread`, `milk`, `cheese`
  and `butter` share one generic stock model across barn, silo, stand, worker
  and employee carry.

## Customer queue

- Customers arrive on a deterministic PRNG schedule (`customerSpawnMin` /
  `customerSpawnMax`, fixed base values) while below the fixed queue capacity,
  and only during the day.
- New customers walk in from the **west (left)** along the pavement to the next
  free queue slot, then wait first-come-first-served. Customers only walk the
  pavement strictly left → right; the player cannot walk on it.
- Each customer has a demand and a patience meter (countdown bar inside or
  beneath the order bubble). Only waiting customers lose patience; anger rises
  by `dt / patience`; at anger `1` they leave angry.
- Served and angry customers walk right toward the exit and are removed once
  they reach it. Customers wait at the crosswalk while the truck moves.
- Star customers (`starChance`, boosted during an active marketing campaign)
  pay `2×` the sale value.
- **Orders:** customers only request goods whose producing building exists
  (eggs always; bakery goods once the bakery is built; milk/cheese/butter once
  the cattle area is built). Orders may be partially fulfilled: matching fresh
  items sell and the remainder stays open until filled or patience runs out.
- **Stand staffing & fresh stock:** the stand sells only fresh stock (`eggs`,
  `cookedEggs`, and any unlocked specialty goods) to the front waiting
  customer automatically when staffed and holding a matching fresh item.
- **Rotten stock at the stand:** rotten goods occupy stand capacity and cannot
  be sold. A stand completely full of rotten goods accepts no deposits and
  pauses sales until the worker or `autoTrash` clears them at the trash can.
  Carrying fresh eggs personally bypasses stand storage only when the stand
  has room or the customer is served directly from the worker's carry stack.

## Hens, free-roam pathfinding & weasels

- The 8×6 chicken area (`$20` plot) builds the 3×3 coop house in the yard's
  north-west corner, starts the flock with **2 hens and 1 egg**, unlocks the
  coop pads on the yard's west edge, and teleports the player outside the yard.
- The coop is a raised plank hen house on stilts with pitched wooden roof, open
  hatch, ramp, nest boxes and water trough. Chickens roam the fenced yard using
  **grid/nav pathfinding** around the hen house, trough, nest boxes and fence.
  The 1×1 west gate (24.2, 23) is player-only.
- The coop has a `Coop` sign, an egg crate and **three visual tiers** driven by
  its level (base coop; second nest box, dormer window and feed barrel; side
  extension, weathervane and flower boxes).
- **Weasels:** every 25–50 seconds at night (first raid after 30 s, max two
  active) a weasel burrows up (`WEASEL_DIG_SECONDS = 1.1`), grabs a hen
  (`WEASEL_GRAB_SECONDS = 0.9`) and retreats (`WEASEL_RETREAT_SECONDS = 0.8`),
  incrementing `chickensLost`. Weasels never eat the last two hens. Guard-dog
  and upgrade effects on raids are listed in [`buildings.md`](buildings.md) and
  [`changelog.md`](changelog.md) (open item).

## Cattle & milk

- The fenced 5×4 cattle area requires the barn and has one player-only gate
  (12.2, 26); its barn-side door is visual only. Cows produce milk over time up
  to pasture capacity; the worker collects milk cans and carries them to the
  barn for churning. Cow limit and milk-storage tiers are in
  [`buildings.md`](buildings.md). Stats: `milkProduced`, `milkCollected`,
  `milkChurned`, `milkSold`.

## Pickup truck

- An off-schedule wholesale buyer arrives every **55–80 s** (first visit after
  10 s), backing in through the south 2-tile gate (leaves swing outward) to its
  parking spot with the cab facing the road. **The truck is solid** while
  arriving, parked, loading or leaving (`getActiveObstacles`).
- The **Request truck** pad (19.2, 31) can call a truck at any time during
  gameplay for a fee (TBD — see [`changelog.md`](changelog.md)), on a half-day
  (`30 s`) cooldown, repurchasable.
- **Role:** fast bulk-clearing valve when the coop or kitchen is backed up, the
  stand is full, or eggs are about to rot. It trades per-egg margin
  (`getPickupTruckPrices`: raw `$1.10`, cooked `$1.70`; market/kitchen-level
  bonuses are an open item) for instant 40-egg liquidation.
- **Interaction:** after `PICKUP_TRUCK_PARK_SECONDS`, walking within
  `PICKUP_TRUCK_LOAD_RADIUS` loads carried eggs (cooked first) at
  `PICKUP_TRUCK_LOAD_PER_SECOND` until the 40-egg bed is full. A full bed or
  expired `PICKUP_TRUCK_MAX_WAIT_SECONDS` timer sends it out through the gate,
  paying through the normal loan-garnish `applySaleProceeds` path.
  `stats.eggsShipped` and `stats.truckTrips` track hauls.
- **Truck visits empty the trash can** (and the bin stops accepting trash when
  full until then).

## Controls

- `WASD` / arrow keys: move the worker.
- Tap / click the ground: walk to that point (A* pathfinds around building
  collision boxes inside the farm bounds).
- `F`: toggle fullscreen on the game frame (ignored while typing or in
  dialogs; `Esc` exits fullscreen natively).
- Walking close to a station performs its interaction automatically.

## Cheat codes

While the game is focused (and not typing in a form field), type a code
case-insensitively:

- `motherload` — adds `$50,000` to the wallet without touching the loan or
  `coinsEarned`; a positive wallet clears the negative-day streak and unpaid
  flags.
- `hesoyam` — adds `$250,000` with the same accounting rules.
- `iddqd` — toggles god mode: weasels still burrow up and retreat but cannot
  eat hens, and the negative-day streak still tracks (dots turn red) but the
  run never enters game over.
- `toobigtofail` — erases every taken loan (marks it fully paid and all
  milestones reached) without changing wallet, earnings or stats; the data
  center unlocks as if the loans had been repaid.
- `redpill` — toggles the debug overlay: walkable farm bounds, the 1×1 tile
  grid, exact building collision boxes filled with red diagonal hatching,
  purchase pad boxes, worker footprint, AI/chicken pathfinding target points,
  employee/weasel pathway lines and a live FPS readout in the canvas corner.
- `kaboomerang` — instantly explodes every mad customer who already gave up
  waiting and is walking home angry (`phase === 'leaving' &&
  leaveReason === 'angry'`, plus any waiting customer whose anger has reached 1
  before the next tick). Waiting and happily served customers are untouched; no
  reward and no penalty. Spawns a short orange burst and increments
  `stats.customersExploded`.
- `whatwedointheshadows` — toggles a clock lock at midnight (phase `0.75`):
  lighting, HUD phase, weasel raids and the night customer pause behave as
  night regardless of `elapsed`, while day numbers and timers keep advancing.
  Typing it again releases the lock; typing `itshighnoon` switches the lock.
- `itshighnoon` — toggles a clock lock at noon (phase `0.25`): daylight
  lighting and normal daytime spawning apply regardless of `elapsed`. The lock
  persists in `cheats.timeOverride`.
- `youspinmeround` — viewer-only command that opens the **Model showcase**
  dialog (`render/showcase/showcase.ts`): every model family spinning in place
  on a grid (`Object | Lv 1..5`). Only three rows are visible at a time;
  `W`/`S`, mouse wheel or swipe scrolls smoothly. `Esc` or the close button
  returns to the game. It never modifies game state and never marks the save as
  cheated. See [`ui.md`](ui.md) §Model showcase.

Gameplay cheats permanently mark the save as `cheated`, which disqualifies it
from all five Egg Tower achievements (already-earned achievements stay earned).
The viewer-only showcase command is exempt.

## Achievements

Five Egg Tower achievements hook into the site achievement system via the
global event bus (`egg-tower:achievement`):

- `egg-tower-loan-paid` — repay every taken loan (at least one loan must have
  been taken).
- `egg-tower-tower-topped` — build all 5 data-center blocks.
- `egg-tower-full-crew` — hire all required hired-role employees (final list
  pending role-id decisions in [`automation.md`](automation.md)).
- `egg-tower-egg-magnate` — sell 500 eggs (progressive).
- `egg-tower-people-pleaser` — serve 100 customers (progressive).

Using any cheat sets `cheats.cheated`, which permanently disqualifies that save
from emitting achievement progress or unlocks. Already-earned achievements are
kept.
