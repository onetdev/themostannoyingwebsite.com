# Egg Tower — Gameplay

Rules source of truth for day/night, the worker loop, customers, animals, wheat,
trash and cheats. Map layout is in [`map.md`](map.md); building prices/effects
in [`buildings.md`](buildings.md) and [`economy.md`](economy.md); employee
roles in [`automation.md`](automation.md); HUD/feedback in [`ui.md`](ui.md).

## Day / night cycle

- The clock is a normalized `timeOfDay` running `0..1` around one **240-second**
  day (`clockConfig.dayLengthSeconds = 240`): `0.0` midnight, `0.25` dawn, `0.5` noon,
  `0.75` dusk (`game/clock/clock.ts`). A day starts at dawn; crossing `0.25`
  increments the integer `day` counter and resets the daily ledger.
- The same clock drives the sky gradient/sun arc, shadows, ambient fill, the
  bottom-centre day-night wheel, the daily expense tick and marketing decay.
  A monotonic `elapsed` (simulated seconds) stays alongside it for animations
  and stat-history sampling.
- **Playback:** the game can be paused and run at 1× / 2× / 3× (transient
  runtime controls, not saved). Only the blocking Reset dialog auto-pauses;
  closing it restores the previous pause phase without undoing speed changes.
  Side drawers keep the simulation running.
- **Night window:** dusk `0.75` through midnight to dawn `0.25`. The clock can
  be pinned to midnight or noon with the `whatwedointheshadows` / `itshighnoon`
  cheats (or the development-only F3 dev menu).
- **Night effects:**
  - Weasels only raid at night: no new weasels spawn during the day, and any
    weasel still digging its way out retreats at dawn.
  - A **UFO** may visit once per night at a random time when the cattle area
    holds more than one cow: it glides in, switches on its blue beam, lifts the
    last cow away and flies off. A saucer still flying in aborts at dawn; a beam
    already lifting a cow finishes the abduction first.
  - No new customers arrive at night; customers already in the queue stay in
    line and keep their normal patience.
  - The sun fades out and shadows fade off (`shadow.intensity` → 0, with
    `castShadow` staying enabled) as a readable cool-blue moonlight fill takes
    over; lamp posts remain warm accents and point-light pools.
  - The **Sleep** pad appears in the evening (`timeOfDay >= DUSK`); using it is
    free, skips to the next dawn (day rollover + wages) and dismisses the
    customer queue.
- The bottom-centre HUD shows the radial day-night wheel; the top-left shows
  the day's income/expense ledger (red while net-burning).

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
   `farmConfig.wheat.handPickSeconds = 2.5` s per sheaf; with the scythe, walking through
   a mature clump cuts it for two sheaves. Carried sheaves stack on the
   worker's head up to carry capacity. While inside the field the worker moves
   at a flat 50% speed; there is no depth-based slowdown and no ejection.
2. **Feeding animals:** hens lay only while fed wheat; a full coop does not
   eat. With no silo or an empty silo, laying pauses and the HUD warns
   `No wheat — hens are not laying`. Dairy cows likewise need wheat feed. The
   **Caretaker** employee (`$160`, `$4/day`, requires `wheatHarvested >= 12`)
   optionally carries wheat food between the silo and the animal gates — see
   [`automation.md`](automation.md). Laying and milking remain automatic from
   the silo; the Caretaker adds a visible delivery route.
3. **Chicken coop:** walking near the coop collects laid eggs into the basket
   up to carry capacity. Each hen lays one egg per fixed `buildingsConfig.coop.layIntervalSeconds = 90` s while fed wheat, capped at coop egg capacity; there is no laying-speed
   upgrade. Coop capacity, level and hen limit come from the coop pads —
   [`buildings.md`](buildings.md) §Coop pads.
4. **Barn kitchen / bakery:** walk near the kitchen to deposit carried raw
   eggs (up to raw capacity) and pick up cooked eggs (carried, cooked first).
   Once the **bakery** is built, the barn mills silo wheat into `flour` and
   bakes `flour + rawEgg` into `bread`. See [`buildings.md`](buildings.md).
5. **Cattle area & cold cellar:** walking near the yard collects milk cans
   manually. Once the **cold cellar** is built, carried milk is delivered at
   its hatch and churns into `cheese` and `butter` while the worker stands
   there or the Baker works the hatch. Before the cellar exists milk falls
   back to the barn, but the barn no longer churns it. Cows produce milk on
   measured timers. See [`buildings.md`](buildings.md) §Plots and buildings.
6. **Sales stand:** walking near the stand sells carried goods straight to the
   front waiting customer's order. The stand also holds stock delivered by the
   Seller and serves only **fresh** stock while staffed (worker within
   interaction radius or `marketRunner` physically at the stand). Rotten goods
   occupy stand capacity until cleared. Full stand rules are in §Customer queue.
7. **Purchase pads:** all purchases happen on the map (see `buildings.md` for
   the full pad list). Dwell/banking/refund mechanics live in
   [`economy.md`](economy.md) §Purchase banking.
8. **Rotten goods & trash:** eggs rot after `economyConfig.rot.eggSeconds = 120` s. One
   fresh egg per stock turns rotten every 120 s in the coop (`eggs` +
   `rotten`), the kitchen (`raw`/`cooked` + `rawRotten`/`cookedRotten`, separate
   timers per stock) and the stand; carried eggs (worker and employees) rot
   into `carriedRotten`. Rotten goods cannot be sold, cooked, picked up for
   cooking or delivered to the stand; they still occupy storage and render in a
   dark green-grey (`rottenEgg`) tint. Walking close to the **trash can**
   discards the worker's carried rotten goods and the rotten stock of any coop,
   kitchen or stand within `simulationConfig.interaction.trash = 2.2` (free). The bin
   holds **5 / 10 / 15** trash units by level and is emptied by pickup-truck
   visits; see [`buildings.md`](buildings.md) §Trash can details.
   `stats.eggsRotten`/`eggsTrashed` track eggs;
   `stats.goodsRotten`/`goodsTrashed` track spoiled specialty goods.
9. **Sleep:** using the Sleep pad in the evening skips the night and dismisses
   the customer queue.

## Wheat field

- The wheat field is **28×5 tiles** at the north edge (`x` tiles -14..13, `z`
  tiles -10..-6) of the 28×24 farm. Every tile carries one harvestable **wheat clump** (140
  clumps, one per tile centre) — every wheat tile can be cut or hand-picked.
  The field renders as an `InstancedMesh` so cutting/regrowing is cheap.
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
- New customers walk in from the **west (left)** along the pavement (starting
  just inside the pavement edge, scaling in) to the next free queue
  slot, then wait first-come-first-served. Customers only walk the pavement
  strictly left → right; the player cannot walk on it. One shared corridor
  queue keeps `customersConfig.bodyGap` spacing so customers never walk
  through each other; a leaving customer held at the crosswalk backs up the
  walkers behind them.
- Each customer has a demand and a patience meter (countdown bar inside or
  beneath the order bubble). Only waiting customers lose patience; anger rises
  by `dt / patience`; at anger `1` they leave angry.
- Served and angry customers walk right toward the exit (scaling out over the
  last stretch before it) and are removed once they reach it. Ambient cars are
  simulated alongside the truck: they enter/exit inside the road ends by
  scaling in/out, drive at one fixed speed, follow slower lane-mates (braking
  to a stop rather than overlapping) with the same shared corridor spacing so
  a reversing car backs the whole queue up, yield to the pickup truck's lane
  while it is on the road, and back out of the truck's reverse/exit sweep
  instead of being driven through; the truck also waits or yields rather than
  entering a car's box. At night at most `trafficConfig.nightMaxCars` (2) cars
  are active. Every car and the pickup truck show glowing headlights and
  taillights through the dark and dawn/dusk transitional hours (about 66% of
  the day, off during the bright midday core), a smooth trapezoid headlight
  beam cast on the road ahead and a small much dimmer red tail pool behind.
  The pickup truck's lights switch off while it is parked or loading. Cars get
  a subtle idle chassis bop. Customers wait at the crosswalk while the truck
  maneuvers (anyone already on the strip keeps walking out).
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
  active) a weasel burrows up (`weaselsConfig.digSeconds = 1.1`), grabs a hen
  (`weaselsConfig.grabSeconds = 0.9`) and retreats (`weaselsConfig.retreatSeconds = 0.8`),
  incrementing `chickensLost`. Weasels never eat the last hen. No upgrade
  track mitigates raids; the dog house is a decorative prop purchase.

## Cattle & milk

- The fenced 5×4 cattle area requires the barn and has one player-only gate
  (12.2, 26); its barn-side door is visual only. Cows produce milk over time up
  to pasture capacity; the worker collects milk cans and carries them to the
  cold cellar for churning. Cow limit and milk-storage tiers are in
  [`buildings.md`](buildings.md). Stats: `milkProduced`, `milkCollected`,
  `milkChurned`, `milkSold`, `cowsLost`.
- **UFO abductions:** once per night, at a random time in
  `ufoConfig.delayMinSeconds`–`ufoConfig.delayMaxSeconds` after dusk, a
  procedural saucer visits the cattle area when it holds more than one cow
  (`ufoConfig.protectedCows = 1`). It flies in (`arriveSeconds = 2.2`), hovers
  over the last cow slot, turns on a translucent blue beam (`beamSeconds =
  2.6`) that lifts the cow, then climbs away (`leaveSeconds = 2.2`) — the cow
  is removed at the end of the beam, increments `cowsLost`, and announces a feed
  entry. God mode still shows the flyover and beam but never takes the cow. The
  last cow is never abducted.

## Pickup truck

- An off-schedule wholesale buyer arrives every **55–80 s** (first visit after
  10 s) following a 4-step gate maneuver: **(1)** approaches westbound from the
  east along the main road's north lane, slowing down; **(2)** stops briefly
  past the 1-lane gate on the west side; **(3)** reverses back through the south
  gate (leaves swing outward) along a curve into its parking spot with the cab
  facing the road south; **(4)** on departure drives out forward, turns left
  (east) onto the road and drives east clear of the island. It scales in/out at
  the road ends, yields to employees directly ahead/behind its travel heading,
  and is **solid** while arriving, parked, loading or leaving
  (`getActiveObstacles`).
- The **Request truck** pad (19.2, 31) can call a truck at any time during
  gameplay for `$50`, on a half-day
  (`120 s`) cooldown, repurchasable.
- **Role:** fast bulk-clearing valve when the coop or kitchen is backed up, the
  stand is full, or eggs are about to rot. It trades per-egg margin
  (`getPickupTruckPrices`: raw `$1.10`, cooked `$1.70`, flat) for instant
  40-egg liquidation.
- **Interaction:** after `truckConfig.parkSeconds`, walking within
  `truckConfig.loadRadius` loads carried eggs (cooked first) at
  `truckConfig.loadPerSecond` until the 40-egg bed is full. A full bed or
  expired `truckConfig.maxWaitSeconds` timer sends it out through the gate,
  paying through the normal loan-garnish `applySaleProceeds` path.
  `stats.eggsShipped` and `stats.truckTrips` track hauls.
- **Truck visits empty the trash can** (and the bin stops accepting trash when
  full until then).

## Controls

Gameplay keys only apply while focus is inside the game frame (the canvas is
focused automatically on first load). Tab out of the frame to release the
keyboard back to the page and its global shortcuts; click the canvas to return.

- `WASD` / arrow keys: move the worker (screen-relative, rotated by the
  current camera yaw).
- Tap / click the ground: walk to that cell (grid A* pathfinds around live
  colliders; clicking a blocked cell bumps to the nearest walkable cell within
  4 cells). Clicking a purchase pad pathfinds there so arrival starts its
  dwell.
- Right-click drag (or `Q` / `E`): rotate the camera by 90° (eased snap).
- Scroll wheel / `R` / `PageUp` (zoom in) and `F` / `PageDown` (zoom out).
- `G`: toggle fullscreen on the game frame. `Esc` closes drawers.
- In development only, `F3` opens the hidden dev menu (WIRED/REDPILL, time
  override, speed).
- Opening any drawer or modal blocks canvas input. The blocking Reset dialog and
  the full-frame Purchase tree overlay auto-pause the simulation; closing either
  restores the previous pause phase without undoing speed changes. Side drawers
  let the simulation and panel countdowns keep running.
- Walking close to a station performs its interaction automatically.

## Cheat codes

While the game is focused (and not typing in a form field), type a code
case-insensitively:

- `motherload` — adds `$50,000` to the wallet without touching the loan or
  `coinsEarned`; a positive wallet clears the negative-day streak and unpaid
  flags.
- `hesoyam` — adds `$250,000` with the same accounting rules.
- `iddqd` — toggles god mode: weasels still burrow up and retreat (and a UFO
  can still beam) but cannot eat hens or abduct cows, and the negative-day
  streak still tracks (dots turn red) but the run never enters game over.
- `toobigtofail` — erases every taken loan (marks it fully paid and all
  milestones reached) without changing wallet, earnings or stats; the data
  center unlocks as if the loans had been repaid.
- `redpill` — toggles the debug overlay: nav permission quads from the unified
  grid (green walkable / amber driveable / blue swimmable / red blocked), the
  1×1 tile grid with `(x, z)` labels, building collision boxes with red
  diagonal hatching, purchase pad boxes, worker footprint, the player's active
  click-path, AI target points, employee/weasel pathways, the active UFO beam
  target and a live FPS readout.
- `kaboomerang` — instantly explodes every mad customer who already gave up
  waiting and is walking home angry (`phase === 'leaving' &&
  leaveReason === 'angry'`, plus any waiting customer whose anger has reached 1
  before the next tick). Waiting and happily served customers are untouched; no
  reward and no penalty. Spawns a short orange burst and increments
  `stats.customersExploded`.
- `whatwedointheshadows` — toggles a clock lock at midnight (`timeOfDay 0`):
  lighting, HUD phase, weasel raids and the night customer pause behave as
  night while the clock keeps advancing underneath. Typing it again releases
  the lock; typing `itshighnoon` switches the lock.
- `itshighnoon` — toggles a clock lock at noon (`timeOfDay 0.5`): daylight
  lighting and normal daytime spawning apply. The lock persists in
  `cheats.timeOverride`.

Gameplay cheats permanently mark the save as `cheated`, which disqualifies it
from all five Egg Tower achievements (already-earned achievements stay earned).

## Achievements

Five Egg Tower achievements hook into the site achievement system via the
global event bus (`egg-tower:achievement`):

- `egg-tower-loan-paid` — repay every taken loan (at least one loan must have
  been taken).
- `egg-tower-datacenter-complete` — build all 5 data-center strips.
- `egg-tower-full-crew` — hire `autoCollector`, `autoCook`, `marketRunner`,
  `autoTrash` and `feeder`.
- `egg-tower-egg-magnate` — sell 500 eggs (progressive).
- `egg-tower-people-pleaser` — serve 100 customers (progressive).

Using any cheat sets `cheats.cheated`, which permanently disqualifies that save
from emitting achievement progress or unlocks. Already-earned achievements are
kept.

## Progression goals

`game/goals.ts` defines a sequential ladder (`GOALS`) of lifetime-stat
goals such as "Collect 10 eggs" and "Harvest 10 wheat". Only the first
unclaimed goal (`GOALS[goalsCompleted]`) is active; progress reads the same
lifetime `stats` counters the rest of the simulation increments, clamped to the
goal target.

- **Manual claim:** completing the target unlocks a Claim button in the Goals
  drawer (`claimGoal` in `game/goals.ts`); nothing is paid automatically.
- **Reward:** flat cash added to the wallet and to the day's income ledger
  (`accounting.incomeToday`). Rewards are not sales, so loans never garnish
  them and `stats.coinsEarned` is not incremented.
- **Cheats:** once `cheats.cheated` is set, goal rewards freeze permanently for
  that save — the active goal still shows progress but can no longer be
  claimed. `gameOver` also blocks claiming.
- **Order:** claiming pays the active goal and advances `goalsCompleted` by
  one; the next goal starts counting immediately from its own lifetime stat.
  Reset creates a fresh ladder (`goalsCompleted = 0`).
