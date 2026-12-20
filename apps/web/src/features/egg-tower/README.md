# Egg Tower — Game Logic

A low-poly 3D egg collector tycoon mounted at `/games/egg-tower`. This README is
the single source of truth for the game's rules, economy, map, state and
automation logic.

## State management

- Game state lives in a **local Zustand store** (`store.ts`, `useEggTowerStore`).
  The 3D scene advances a transient snapshot each frame and commits it to the
  store; React components read from the store.
- Persistence is handled exclusively by Zustand's `persist` middleware using
  `createJSONStorage(() => localStorage)`. No component, scene module or game
  helper writes to `localStorage` directly. `persistence.ts` only provides the
  versioned `parseSavedState` sanitizer/migrator used by the store's
  `merge`/`migrate` hooks.
- The saved payload is `{ state: { game }, version: 2 }` under
  `egg-tower-save-v2`. Invalid, old or hand-edited saves fall back to a fresh
  farm.
- **Tile-map save migration**: progression (wallet, loans, upgrades,
  automation, stats, buildings, coop levels, kitchen/stand stock, data-center
  level, RNG state, elapsed, cheats) is preserved, while transient world
  coordinates are re-seeded for the tile grid on load: the worker returns to
  `workerStart`, the truck resets to `away`, customers re-queue at the front
  slots, weasel raids clear, employees return to their homes idle and
  `purchaseDwell` clears. Legacy saves with `silo.built = false` normalize to a
  built level-1 silo.

## Map & layout

The whole farm is aligned to a **Minecraft-style 1×1 tile grid** (`game/grid.ts`,
`game/tile-map.ts`). One tile is exactly 1 world unit; tile `(tx, tz)` covers
`[tx, tx+1) × [tz, tz+1)` and centers at `(tx+0.5, tz+0.5)`. Every building,
pad, path strip and prop footprint is a whole-tile rectangle authored in
`TILE_PLACEMENTS` / `PAD_TILES` / `TILE_PATH_RECTS`; world-space layout,
collision, pathfinding and rendering all derive from that single table.

Tile map schematic (north at the top, `+X` east, `+Z` south; the farm tiles
are `x ∈ [-14, 14)`, `z ∈ [-10, 10)` — 28×20 tiles):

- **North / cornfield**: harvestable clumps (17 columns × 2 tile rows) sit on
  two tile rows north of a full-width dirt track under the field edge. The
  field itself is a large natural boundary extending past the fence
  (`FARM_LAYOUT.cornfield`).
- **North-west**: the **data center** occupies a 5×5 tile lot; one 5×5 block is
  built per level on the same lot, and after the first block the next pad moves
  to the east/right of the lot.
- **North-east**: **Coop 1** (4×4) and **Coop 2** (4×4) spaced apart with wide
  grass and dirt corridors; their Hen / Quota / Storage pads sit on the 1×3
  tile row directly south of each yard.
- **Mid-west**: **Barn** (4×3), **Silo** (2×2), **Bakery** (2×2) and **Coop 3**
  (4×4, east) with dirt paths along every frontage and kitchen-window wall.
- **South-west**: **Dairy** (4×3) with its upgrade pad on the tile directly
  north, and the 1×1 **trash bin** on the west trash row.
- **South-east**: the **pond** is a **5×3** tile basin with reeds, lily pads
  and a duck that orbits inside the basin.
- **South-center**: the **stand** (3×2) and the 2-tile **gate** gap aligned to
  a straight 2-tile truck lane. The truck parks on the three tile rows directly
  north of the gate, its nose at the fence line, **facing the road** (+Z) so
  it backs in and drives out forward. South of the fence are a 2-tile paved
  customer pavement and a 2-tile two-lane road, both built from whole tiles.
- **Spacing**: the compact 28×20 layout keeps the yards, paths and crop rows
  close enough to read at the follow camera zoom without wasted margins.
- **Purchase pads**: every upgrade, automation, tool and building pad is a 1×1
  tile squircle with radius 0.5, labeled on the floor. The **scythe** and
  **silo upgrade** pads are available from the start; the **silo** is pre-built
  at level 1. The barn plot, bakery and dairy stay gated behind the barn where
  noted below.

- **North**: a large cornfield with a natural boundary (no perimeter fence)
  that extends past the playable tiles so it fills the screen near the top
  edge.
- **East / West**: multi-row forest belts well outside the fence so the screen
  stays covered when the worker stands at either edge.
- **West**: the classic red barn is a **purchasable plot** at the start of the
  game (flat outline + floor label + bank, like locked coop plots); buying it
  builds the barn with its grey gable roof, white X-braced double doors, loft
  door, cupola and weathervane, hay bales, barrel, chimney with animated smoke
  and a striped kitchen window awning. The **silo** is a separate optional
  building on its own plot next to the main spine (banded cylinder with ladder)
  and stores harvested corn cobs. A **bakery** annex (`FARM_LAYOUT.bakery`,
  stone walls, oven and smoking chimney) sits on the east link of the dirt
  network, and a **dairy pasture** (fenced grass, cows and milk cans) stands on
  the south-west frontage; both are optional buildings unlocked through their
  own pads.
- **Cornfield**: the northern cornfield is made of harvestable clumps on two
  tile rows (`z` tiles -10 and -9, x tiles -8..8, one clump per tile center)
  on a dirt track along its front. Without a scythe the worker can still
  **hand-pick** a mature clump by standing beside it for
  `CORN_HAND_PICK_SECONDS = 2.5` s, yielding one cob before it regrows. Buying
  the **scythe** (available from the start, next to the silo upgrade pad)
  keeps the instant cut: walking through mature corn yields two cobs per clump.
  Cobs stack on the worker's head and the clump regrows over time. The
  cornfield renders as an `InstancedMesh` so cutting/regrowing is cheap. The
  farmhand and the buyable **harvester** deliver corn into the silo too once a
  scythe and silo exist.
- **East**: three coop plots (back-left, back-right, front-left), plus an
  enlarged pond (`FARM_LAYOUT.pond = 5 × 3` tiles) with reeds, lily pads and a
  duck swimming in circles. Each unlocked coop keeps the compact raised plank
  hen house on stilts, pitched wooden roof, open hatch, ramp, nest boxes and
  water trough, inside a **larger fenced free-walk yard**
  (`COOP_PLOT_HALF_WIDTH = 2`, `COOP_PLOT_HALF_DEPTH = 2`, a 4×4 tile yard) so
  chickens have more room. Each coop has a `Coop N` sign and an egg crate. The coop has **three visual tiers** driven by its
  Quota level: tier 1 is the base coop, tier 2 adds a second nest box, dormer
  window and feed barrel, and tier 3 adds a side extension, weathervane and
  flower boxes. The barn kitchen also has three visual tiers driven by its
  kitchen level (base barn, side wing with loft window and extra hay, then a
  grander portico/trim/pennant finish).
- **South**: perimeter fence, a single sales stand, closed gate, a broad paved
  customer pavement between the fence and the road wide enough for the whole
  queue to stand on, and a two-lane customer road with curbs, dashed centre
  line and lane arrows below it. Incoming customers walk in from the left along
  the pavement; departing customers walk out to the right. Roadside trees are
  skipped inside the pavement/road corridor so none grow on or overhang the
  paving. The old separate market stall was removed; the timber stand with a
  cream-and-tan striped awning, stacked egg crates, bowls and chalkboard price
  sign sits behind the queue and serves customers from its own stock. Random
  cars drive both ways along the road.
- **Purchase pads**: compact floor pads for the 4 base global upgrades
  (worker, market, kitchen, queue), 6 new upgrade tracks (cold cellar,
  irrigation, guard dog, marketing, bakery oven, dairy churn), the automation
  hires (including **farmhand** and **harvester**), the **barn plot**, **silo
  plot** (beside the spine), **scythe** tool (directly next to the silo upgrade
  pad), **bakery** (beside the barn), **dairy pasture** (south-west frontage),
  three pads in front of every unlocked coop (Hen, Quota and Storage), and a
  post-loan data-center pad; locked plots (coops, barn, silo, bakery, dairy)
  are flat ground outlines instead of 3D buildings so nothing blocks the view.
  Buying a new upgrade track adds a small physical prop at its tile (cold
  cellar hatch, irrigation pump/trough, doghouse + dog, billboard, bakery oven,
  dairy churn); the props are render-only.
  The cook hire pad sits beside the kitchen upgrade near the barn and the trash
  collector pad sits on the central walkway near the trash bin
  (`FARM_LAYOUT.trash = (-5.0, -0.9)`), a metal bin with a tilted lid and ribs
  that blocks movement.
- **Fence opening**: the south perimeter fence has an opening at the sales
  stand as well as at the gate, so customers are not served through rails.
- **Data center** (replaces the old skyscraper; same `FARM_LAYOUT.skyscraper`
  lot and `skyscraperLevel` state field for save compatibility): once at least
  one taken loan is paid off and no loan remains active, its pad builds one
  5×5 server block per level (5 levels), stacked vertically. The shell is
  matte dark charcoal with a darker glass band, rows of blinking rack LEDs and
  roof trim; a roof, antenna and blinking red beacon finish the 5th block.
  After the first block the next pad moves to the east (right) side of the
  lot so it stays reachable. Once one block exists the data center emits a global, level-scaled
  server hum + fan-noise bed (`audio/engine.ts` `syncDataCenterHum`): silent at
  level 0, then louder and slightly higher-pitched at each level up to 5.
- **Pickup truck**: an off-schedule bulk buyer. Every 55–80 s (first visit
  after 10 s) a little pickup truck backs in from the customer road through the
  south 2-tile gate (the gate leaves swing outward on approach) and follows the
  2-tile lane to its 2×3 tile parking spot at `PICKUP_TRUCK_ARRIVAL_POINT`,
  which sits one tile from the south fence so the cab faces the road. **The
  truck is solid**: while parked, loading,
  arriving or leaving, its quantized 2×3 tile footprint is in
  `getActiveObstacles`, so the worker cannot walk or click-path through it.
  It waits `PICKUP_TRUCK_PARK_SECONDS`
  then opens for loading. Walking within `PICKUP_TRUCK_LOAD_RADIUS` with carried
  eggs loads them at `PICKUP_TRUCK_LOAD_PER_SECOND` (cooked eggs first) into
  the 40-egg bed until full; the load is shown in the bed and on a progress
  bar. A full bed (or `PICKUP_TRUCK_MAX_WAIT_SECONDS` of waiting) makes it
  drive back out through the gate, paying a much lower per-egg price than
  walk-up customers (`getPickupTruckPrices`: raw `$1.10`, cooked `$1.70`, both
  up to `+$0.50` with market/kitchen levels) through the normal loan-garnish
  `applySaleProceeds` path. `truck-sold`, `truck-arrived` and `truck-departed`
  events drive popups and SFX; `stats.eggsShipped` and `stats.truckTrips`
  track the hauls.
- **Lamp posts & night lighting**: eight lamp posts (`LAMP_POSTS`) line the
  widened gate, walkways and yard edges. At night the sky, ambient and hemisphere
  fill shift to a cooler blue tint, the lamp lantern heads glow warm with an
  additive halo and a warm point light pool that fades with `getNightness`.
- **Ground textures**: the grass and dirt path patches use seeded procedural
  canvas textures (`render/ground-textures.ts`) with mottled patches, blade
  strokes and pebbles, tiled in world units so dirt density stays constant on
  every path width. They are live-only (not embedded in exported GLBs).
- **Paths**: dirt walkways are whole-tile strips (`TILE_PATH_RECTS`, rendered
  by `render/path-layout.ts`) forming one connected network linking the stand,
  gate, barn window, every coop front/pads, pond, data-center lot + next-block
  pad, silo and its pad, dairy and its pad, the cornfield-front track under
  every clump, trash point and every employee home. Every 1×1 pad has a dirt
  tile under it. Employees **only
  walk on dirt**: routes are planned with A* over a dirt-only grid that avoids
  active building footprints, simplified with line-of-sight checks that keep
  each segment on the dirt network (crossing shared tile seams is allowed,
  never cutting across grass). Idle employees stay where they are (no walking home). The `redpill`
  overlay draws employee paths with joined corner segments; a unit test checks
  patch connectivity and dirt-only routes.

The camera is a slightly zoomed, top-down follow camera locked to the worker.
A **day-night cycle** runs every 120 seconds (`DAY_NIGHT_CYCLE_SECONDS`):
sky color, sun direction, ambient light and a warm dusk tint shift from daytime
through sunset to night and back, derived from `elapsed` with no saved state.
The night window is the **midnight core**, phase `0.6–0.95`
(`NIGHT_START_PHASE`/`NIGHT_END_PHASE` in `game/day-cycle.ts`). The HUD shows a
day/night widget (sun/moon icon, phase label, day number and cycle progress).
Gameplay rules tied to the cycle:

- **Weasels only raid at night**: no new weasels spawn during the day, and any
  weasel still digging its way out retreats at dawn.
- **No new customers at night**: customer spawning pauses after dark, while
  customers already in the queue stay in line and keep their normal patience.
- **GUI**: all farm info lives inside the game frame. A compact HUD shows cash,
  loan, queue, carrying and day/night with hover tooltips for details; an icon
  rail toggles slide-over drawers (loans, farm buildings — coops, upgrades
  and data center in one tab —, staff, progress and help), a fullscreen toggle
  (`F` also toggles fullscreen on the game frame) and the reset button.
  The progress drawer shows an egg funnel bar chart (laid → collected → cooked
  → sold, scaled to eggs laid), an egg-fate stacked bar (sold / cooked /
  spoiled) and stat tiles for customers served, rotten, trashed and exploded
  customers. There is no external side panel. The
  frame is 4:3 on desktop and switches to a taller aspect on small screens.
  The worker collides with the sales stand, the 5×3 pond and any building only
  **once it actually exists** (the built barn, unlocked coops, the pre-built
  level-1 silo, dairy, bakery and at least one data-center block); unpurchased
  plots stay walkable flat ground. The pickup truck is a solid 2×3 tile
  obstacle whenever it is on the farm. The worker is clamped inside the fenced
  tile bounds inset by `WORKER_FENCE_CLEARANCE` (`0.35`, matching the worker
  radius), so its body never overlaps the perimeter fence rails — for WASD
  movement, click targets, pathfinding and collision push-out. The stand's
  counter is a solid obstacle, so the worker cannot walk through it.

## Controls

- `WASD` / arrow keys: move the worker.
- Tap / click the ground: walk to that point (grid A* pathfinds around
  buildings and obstacles inside the farm bounds).
- `F`: toggle fullscreen on the game frame (ignored while typing or in dialogs;
  `Esc` exits fullscreen natively).
- Walking close to a station performs its interaction automatically.

### Cheat code

While the game is focused (and not typing in a form field), type a code
case-insensitively:

- `motherload` — adds `$50,000` to the wallet without touching the loan or
  `coinsEarned`; a positive wallet clears the negative-day streak and unpaid
  flags.
- `hesoyam` — adds `$250,000` with the same accounting rules.
- `iddqd` — toggles god mode: weasels still spawn and flee but cannot eat hens,
  and the negative-day streak still tracks (dots turn red) but the run never
  enters game over.
- `toobigtofail` — erases every taken loan (marks it fully paid and all
  milestones reached) without changing the wallet, earnings, or stats; the
  data-center pad unlocks as if the loans had been repaid.
- `redpill` — toggles the debug overlay: walkable farm bounds, collision
  footprints filled with red diagonal hatching, purchase pad boxes, worker
  footprint, AI target points, employee/weasel pathway lines and a live FPS
  readout in the canvas corner.
- `kaboomerang` — instantly explodes every mad customer who already gave up
  waiting and is walking home angry (`phase === 'leaving' &&
  leaveReason === 'angry'`, plus any waiting customer whose anger has reached 1
  before the next tick). Waiting and happily served customers are untouched; no
  reward and no penalty. Each explosion spawns a short orange burst in the
  scene and increments `stats.customersExploded`.
- `youspinmeround` — viewer-only command that opens the **Model showcase**
  dialog: every building, level variant, worker, helper, customer, weasel and
  corn model spinning in place on a grid (`Object | Lv 1..5`). Only three rows
  are visible at a time; `W`/`S`, the mouse wheel or a swipe scrolls smoothly
  through all rows. `Esc` or the close button returns to the game. It never
  modifies game state and never marks the save as cheated.

Gameplay cheats permanently mark the save as `cheated`, which disqualifies it
from all five Egg Tower achievements (already-earned achievements stay earned).
The viewer-only showcase command is exempt.

## Worker loop

1. **Coops**: walking near an unlocked coop collects its laid eggs into the
   basket up to carrying capacity. Each coop lays eggs based on its number of
   hens (`layTimer += dt * hens`), capped at the coop egg capacity.
2. **Barn kitchen**: walking near the kitchen deposits carried raw eggs into the
   kitchen (up to raw capacity) and picks up cooked eggs into the basket (up to
   carrying capacity, cooked first).
3. **Sales stand**: the single stand behind the queue is where goods are sold.
   Walking near it sells carried goods straight to the front waiting customer's
   order. The stand also holds stock delivered by the hired carrier (up to
   stand capacity) and serves the front customer from it whenever the stand is
   staffed (worker nearby or hired help active). Star customers pay double. A
   served customer walks away with a spinning coin indicator; an impatient
   customer leaves angry with a red `!`.
4. **Purchase pads (in-world buying)**: upgrades, coop plots, hens and hired
   help are bought on the map, not from the side panel. Each purchase is a flat
   **ground squircle** with its upgrade type and **remaining amount** printed
   directly on the floor (no floating billboards or pill tags) and a slim
   progress strip along its bottom edge. Pad titles and the `Locked` note are
   localized through the scene's `resolveStationTitle` hook. The worker must **stop on a pad for
   666 ms** (`PURCHASE_DWELL_SECONDS = 0.666`) before its bank activates; walking
   off or moving resets the dwell timer and pauses banking. Once active, standing
   on the pad moves wallet money into that purchase's bank at the derived
   `purchaseBankRate` (`$12/s + $3/s per worker level`), with the rate
   multiplier ramping by `PURCHASE_BANK_RAMP_PER_SECOND = 0.25` per second of
   active standing and capping at `PURCHASE_BANK_RAMP_MAX_MULTIPLIER = 2.5×`
   (for example, ~1.5× after 2 seconds and the `2.5×` cap after 6 seconds).
   **Any purchase fully covered by wallet cash completes within 3 seconds**
   (`PURCHASE_MAX_COMPLETE_SECONDS = 3`): when the wallet can pay the remaining
   cost the top-up rate scales up so expensive pads finish inside that window. The bank completes the purchase
   automatically when it reaches the cost:
   - **Coop plots 2–3** are ground outlines (no standing shack model) with their
     remaining amount printed on the floor; stopping inside for 666 ms activates
     the accelerated bank and buys the coop (one hen moves in) on completion.
   - **Upgrades** (worker, market, kitchen, queue) level up on completion;
     their floor label shows the amount still owed. Worker/market/queue have 5
     levels; the barn kitchen has 3 levels.
   - **Hen pad** buys one hen into that unlocked coop up to its quota.
   - **Quota pad** (3 levels) raises that coop's maximum hens and its visual
     model tier.
   - **Storage pad** (3 levels) raises that coop's egg capacity (4 → 8 → 12)
     and its visual model tier.
   - **Automation pads** unlock only once the progress requirement is met; until
     then the pad is marked locked.
     Pads are spread around their related buildings with clear gaps, and the
     farm keeps wide paths and outer fields so it stays sparse. The side panel
     only shows progress/status; it has no purchase buttons.
5. **Rotten eggs & trash**: eggs have a freshness timer of `EGG_ROT_SECONDS =
   120` seconds (~2 game days). One fresh egg per stock turns rotten every 120s
   in each unlocked coop (`eggs` + `rotten`), in the kitchen (`raw`/`cooked` +
   `rawRotten`/`cookedRotten` with separate rot timers per stock) and in the
   sales stand; carried eggs (worker and employees) also rot into
   `carriedRotten`. Rotten eggs cannot be sold, cooked, picked up for cooking
   or delivered to the stand, but they still occupy storage capacity and render
   in a dark green-grey (`rottenEgg`) tint. `stats.eggsRotten` and
   `stats.eggsTrashed` track them. Walking close to the trash bin discards the
   worker's carried rotten eggs and the rotten stock of any coop, kitchen or
   stand within `TRASH_INTERACTION_RADIUS = 2.2` (free, no disposal fee).
6. **Hens & weasels**: each unlocked coop has its own Hen pad (`$15`) buying
   directly into that coop up to its quota capacity, a Quota pad (`$40` base,
   `×1.8`/level, 3 levels) raising only that coop's max hens, and a Storage
   pad (`$35` base, `×1.8`/level, 3 levels) raising only that coop's egg
   capacity. Laying interval is fixed at 3.2 s per hen. Weasels
   never eat the last two hens of a coop. Every 25–50 seconds (first raid after
   30 seconds, max two active) a weasel **burrows up from underground** under a
   random coop that still has hens: a dirt hole opens in the coop yard and the
   weasel surfaces (`WEASEL_DIG_SECONDS = 1.1`), clamps onto the targeted hen
   and drags it down into the hole (`WEASEL_GRAB_SECONDS = 0.9`), then ducks
   back under while the hole closes (`WEASEL_RETREAT_SECONDS = 0.8`). The hen
   is removed at the end of the grab (`chickensLost += 1`, must be rebought for
   `$15`). Hens keep laying on their normal timers until taken.
7. **Upgrades**: worker, market and queue have 5 levels; kitchen and the six
   later tracks have 3 levels. They improve capacity, speed, prices, customer
   demand/patience/spawn rates, queue size, stand capacity and cook speed.
   **Cold cellar** slows rot everywhere by 15% per level (down to 40% of the
   base rate), **irrigation** shortens corn regrowth and hand-pick hold time
   while adding +1 corn yield per level, **guard dog** lengthens weasel raid
   intervals and protects one extra hen per level, **marketing** raises star
   customer chance and order size, and **bakery/dairy** upgrades bake/churn
   faster and in larger batches.
8. **Automation employees**: see below.

## Customer queue

- Customers arrive on a deterministic PRNG schedule (`customerSpawnMin` /
  `customerSpawnMax` derived from the queue upgrade) while below queue capacity.
- New customers walk from the west lane to the next free queue slot, then wait
  at the counter in first-come-first-served order.
- Each customer has a demand and a hidden anger meter. Only waiting customers
  lose patience; anger rises by `dt / patience`. At anger `1` they leave angry.
- Served customers and angry customers walk east toward the exit and are
  removed once they reach it.
- Star customers (`starChance`) pay `2×` the sale value.
- The stand itself is the drop-off stock; it serves the front customer whenever
  it is staffed and has eggs.

## Economy & pricing

One real-world minute is compressed into one in-game day (`DAY_SECONDS = 60`).

| Item                     | Value                                                                  |
| ------------------------ | ---------------------------------------------------------------------- |
| Raw egg                  | `$3.00` + `$1.50` per market level                                     |
| Cooked egg               | `$7.00` + `$2.00` per market level + `$2.00` per kitchen level         |
| Hen                      | `$15.00` (per-coop Hen pad, up to that coop's capacity)                |
| Egg picker               | `$80` hire + `$3.00`/day wage                                          |
| Cook                     | `$150` hire + `$4.00`/day wage                                         |
| Stand carrier            | `$250` hire + `$3.00`/day wage                                         |
| Trash collector          | `$180` hire + `$3.00`/day wage                                         |
| Coop plots 2–3           | `$200`, `$600`                                                         |
| Coop Quota upgrade       | `$40` base, `×1.8` per level (per coop, 3 levels; max hens 3→5→7)      |
| Coop Storage upgrade     | `$35` base, `×1.8` per level (per coop, 3 levels; eggs 4→8→12)         |
| Loan offers              | Small `$1,000`/`15%`, Medium `$3,000`/`25%`, Large `$7,000`/`30%`      |
| Egg rot time             | `120 s` (`EGG_ROT_SECONDS`)                                            |
| Data center              | 5 blocks after loan payoff, `$3,000` base, `×2` per level ($93k total) |
| Pickup truck prices      | Raw `$1.10`, cooked `$1.70` (+ upgrades); 40-egg bed, 55–80 s visits   |
| Purchase bank fill rate  | `$12/s` + `$3/s` per worker level, ramping `+0.25/s` to `2.5×`         |
| Pad activation delay     | `0.666 s` (`PURCHASE_DWELL_SECONDS`)                                   |
| Max funded purchase time | `3 s` (`PURCHASE_MAX_COMPLETE_SECONDS`)                                |

### Daily costs & negative balance

At the end of every in-game day (60 seconds) the game charges:

- **Wages**: sum of wage rates for all hired automation employees.

This charge is **unconditional**: the wallet may go negative to cover it
(`coins` is not clamped at 0). A daily charge that leaves the wallet negative
(`coins < 0`) counts as a **negative day** and increments the consecutive
negative streak. The shortfall is the overdue amount (`-coins`). While payroll
is unpaid all hired employees stop working; hens keep eating corn from the silo
(or pause when it is empty). As soon as a sale brings the wallet back to zero
or positive, the overdue amount is settled instantly, the streak resets to
zero, the unpaid flag clears and staff resumes.

### Loans, repayment, negative cash & game over

- The farm starts **debt-free** with `$50` cash; there is no forced starting
  loan and the starter barn/scythe/silo loop is affordable without one. The **Loan** drawer offers three one-time loans that can be taken in
  any order and **stacked** (up to 3 per run): Small (`$1,000`, 15% garnish),
  Medium (`$3,000`, 25%) and Large (`$7,000`, 30%). Taking one adds its
  principal to the wallet immediately. `loans` in state is an array of
  `{ id, remaining, paid, milestonesReached }`.
- Every sale is split across **all unpaid loans in the order they were taken**:
  each takes its garnish rate from what is left, and the rest reaches the
  wallet. Once a loan reaches `$0` its garnish stops and the next unpaid loan
  takes its share; once every loan is repaid the player keeps `100%`.
- Floating popups above the customer show the total split (`+$` wallet in
  green, `-$` garnish in red).
- Each offer has four milestones reached as it is repaid (e.g. Medium: `$600`
  coop yard, `$1,200` pond, `$2,100` barn, `$3,000` land; Small and Large
  scale proportionally to their principal).
- **Instant repayment**: the Loan drawer has a **Repay** action per active
  loan. Pay **any amount up to the wallet cash and the remaining balance**
  immediately (`repayLoan`), or use the full payoff shortcut when affordable;
  partial payments still garnish future sales until the loan reaches `$0`.
- The data-center pad stays locked until at least one taken loan is fully
  repaid and no other taken loan still has a balance. If no loan was ever
  taken, sales still pay `100%` into the wallet, but the data center needs a
  repaid loan to unlock.
- Legacy saves containing the old single `loan` object are migrated into a
  taken Medium loan; the current save format still uses version 2 under
  `egg-tower-save-v2`.
- **Negative-day rule**: the daily wages charge can push the wallet
  negative. The HUD shows **three dots under the cash badge**: they start white
  and turn red one by one as the consecutive negative streak reaches 1, 2 and 3.
  Any sale that brings the wallet back to zero or positive immediately settles
  the overdue amount, resets the streak (all dots white) and clears the unpaid
  flags. If the wallet is still negative after the **third consecutive** daily
  charge, the run ends (`gameOver: true`): the simulation freezes, a game-over
  overlay explains the outcome and the player can restart. The reset flow
  creates a fresh farm; the saved game-over state is persisted so reload shows
  the same outcome.

## Corn, silo, feeding & new products

- **Starter farm**: a new farm starts with **$50** cash, the first coop
  unlocked (2 hens), a **pre-built level-1 silo**, the **scythe** pad (`$10`)
  available from the very start, and **no barn** — the barn plot (`$25`) is a
  starter purchase, and the starter cash covers the barn plot, scythe and
  silo upgrade so the corn→silo→feed loop is affordable debt-free. The silo
  pad only upgrades the pre-built silo to levels 2–3. The bakery and dairy
  remain optional later purchases on their pads. Existing saves whose silo was
  unbuilt normalize to a built level-1 silo on load.
- **Scythe**: purchasable one-time tool pad next to the silo upgrade pad.
  Without it the worker can hand-pick one cob per
  `CORN_HAND_PICK_SECONDS = 2.5` s hold. With it the worker carries a scythe
  and walking through mature corn instantly cuts the clump for two cobs that
  stack on the worker's head and count toward carry capacity.
- **Silo**: pre-built at level 1 on a fresh farm (2×2 tiles) with capacity
  tiers 2–3 bought from its 1×1 pad. Walking near it deposits carried corn
  cobs; clumps regrow over time.
- **Feeding coops**: hens only lay while fed corn from the silo. Laying
  consumes corn per hen over time; with no silo or an empty silo, laying pauses
  and the HUD warns `No corn — hens are not laying`. There is no cash feed
  cost: wages are the only daily charge (the three-day negative balance rule
  remains).
- **Goods**: `rawEgg`, `cookedEgg`, `corn`, `cornmeal`, `cornbread`, `milk`,
  `cheese` and `butter` share a generic stock model across barn, silo, stand,
  worker and employee carry.
- **Bakery**: purchasable barn add-on. Once built, the barn can mill silo corn
  into `cornmeal` and bake `cornmeal + rawEgg` into `cornbread`; customers can
  order cornbread and its price scales with market level.
- **Dairy pasture**: purchasable plot with cows and milk cans. Milk
  accumulates over time up to pasture capacity; the worker (or farmhand)
  collects milk cans and carries them to the barn. The barn churns `milk` into
  `cheese` and `butter`, and customers can order them once dairy is built.

## Automation employees

Buying automation hires a physical employee who walks around the farm with eggs
instead of teleporting stock. Each employee is persisted with position, route,
carried stock and current intent. Hired employees freeze when wages are unpaid.

The hired help is split into six dedicated roles, one per route:

- **Egg picker** (`autoCollector`, `$80`, `$3/day`, capacity `4+2×(worker−1)`):
  walks to an unlocked coop with eggs, picks up raw eggs, and carries them to
  the barn kitchen. Covers the coop→barn route only.
- **Cook** (`autoCook`, `$150`, `$4/day`): stays at the barn window and keeps
  the kitchen cooking whenever raw eggs wait and cooked storage has room.
- **Stand carrier** (`marketRunner`, `$250`, `$3/day`, capacity
  `4+2×(worker−1)`): takes cooked eggs first (and raw eggs if space remains)
  from the barn kitchen and carries them to the sales stand, then returns to
  the barn. The stand only sells when the worker is nearby or this paid
  carrier is physically at the stand.
- **Trash collector** (`autoTrash`, `$180`, `$3/day`, requirement `eggsLaid >=
  20`, capacity as other pickers): roams to coops, kitchen or stand with rotten
  goods, picks up the rotten ones (`collect-rotten`) and dumps them at the
  trash bin (`deliver-trash`), then idles beside the bin.
- **Farmhand** (`farmhand`, `$200`, `$3/day`, requirement
  `eggsCollected >= 6`): walks a small goal loop (`collect-milk` →
  `deliver-barn`, or `cut-corn` → `deliver-silo`) on dirt paths. It cuts mature
  corn into the silo when a scythe and silo exist, collects milk cans to the
  barn when dairy is built and milk is waiting, and otherwise idles in place.
- **Harvester** (`harvester`, `$320`, `$4/day`, requirement `cornHarvested >=
  12`, capacity `base + 8`, 15% faster): a tracked machine that drives out to
  every ripe corn clump, reaps it, carries the load to the silo and repeats
  until no mature clumps remain, then idles. It does not collect milk.

Employees **only walk on dirt paths** (A* over the shared path grid restricted
to dirt patches and clear of active building footprints; line-of-sight
simplification stays on dirt; legacy off-path positions walk to the nearest
dirt). When idle they **stand still** — they do not walk home and their walk
animation stops. Their carried goods balance in a stack on top of their heads.
A hired employee can be **fired** from the Staff drawer: firing is free (no
refund), removes their wage, returns carried fresh goods to stock, sends
carried rotten goods to the trash, and resets the employee beside their home
without walking away; the map pad becomes purchasable again while the
requirement is still met.

## Visual feedback

- Egg transfer events animate flying eggs for pickups/drops.
- Above-head progress bars show coop laying and kitchen cooking; full bars
  flash red. Barn smoke puffs rise from the chimney while the kitchen is
  cooking.
- The barn kitchen shelf and each coop hold wooden crates: eggs fill a 2x2 base
  layer and additional eggs stack upward. The kitchen shows floating `Zzz` when
  cooking is stopped.
- Order bubbles draw a count plus product pictogram per pending line (raw egg,
  cooked egg, cornbread, cheese, butter) from `render/order-bubble.ts` instead
  of product names, so they stay readable in any locale.
- Customers show a rotating star while waiting, an **order bubble** above their
  head with the products they want, a spinning coin when served and a red `!`
  when angry.
- Carried corn cobs (and milk cans) stack on the worker's head like eggs. The
  worker visibly holds a scythe once purchased.
- Player, employees and customers are simple low-poly humanoids with distinct
  heads, hair/caps, torsos, swinging arms and legs, and shoes. The worker wears
  a wide-brim straw hat and blue overalls; employees each have a different
  uniform stripe and hat. Carried eggs now balance in a tall stack directly on
  top of the worker's or employee's head instead of sitting in a basket box on
  their body.
- The HUD shows carried corn/milk, silo stock and a `No corn — hens are not
  laying` warning; the front-customer badge shows the current order.
- The HUD and side panel use FontAwesome icons from `@maw/ui-lib` for cash,
  loan, queue, carrying, farm sections, upgrades and employees. The icon map
  includes `egg`, `basket`, `sackDollar`, `warehouse`, `store`, `kitchen`,
  `truck`, `users`, `gears`, `house`, `peopleLine` and `chartLine` aliases for
  the farm UI.
- Purchase pads are **flat ground squircles** painted directly on the grass
  (no 3D base mesh) with the type and remaining amount printed on the floor and
  a slim progress strip along its bottom edge (no floating billboards or pill
  labels). The strip only
  progresses after the worker has stopped on the pad for 666 ms, then fills
  faster the longer the worker stays. Locked
  automation pads are dimmed and marked locked. Locked coop plots are ground
  outlines with floor text and a progress strip.
- Sale popups show the wallet/garnish split in compact pills near the customer
  (`LABEL_SCALE = 0.006`, `360×96` canvases) so they no longer cover the stall.

## Achievements

Five Egg Tower achievements hook into the site achievement system via the
global event bus (`egg-tower:achievement`):

- `egg-tower-loan-paid` — repay every taken loan (at least one loan must have
  been taken).
- `egg-tower-tower-topped` — build all 5 data-center blocks.
- `egg-tower-full-crew` — hire all five classic farm helpers (the harvester is
  an optional extra machine).
- `egg-tower-egg-magnate` — sell 500 eggs (progressive).
- `egg-tower-people-pleaser` — serve 100 customers (progressive).

Using any cheat sets `cheats.cheated`, which permanently disqualifies that save
from emitting achievement progress or unlocks. Already-earned achievements are
kept.

## Module map

- `store.ts` — local Zustand store + `persist` middleware (the only writer).
- `game/` — pure simulation with no React/WebGL imports: `config`, `economy`,
  `grid` (1×1 tile helpers), `tile-map` (authored tile placements/pads/paths),
  `create-state`, `sim-tick`, `sim-customers`, `sim-sales`, `sim-employees`,
  `sim-farm` (corn, silo, dairy and coop tick helpers), `sim-truck` (pickup
  truck lifecycle and bulk loading), `stations`, `targeting`,
  `worker-path` (click-to-move grid A* around obstacles), `cheats`, `collision`,
  `weasels`, `rot`, `rng`, `persistence` (parser only),
  `path-network` (shared dirt path data + routing grid), `goods` (product
  ids/stock helpers), `pacing.test` (15-minute economy proof),
  `map-layout.test` (station reachability, obstacle overlap, dirt routing).
- `render/` — three.js renderer (`scene`, `world`, `materials` with toon
  banded shading, shadows, fog and ACES tone mapping; `gltf` GLB loader),
  `buildings` (3 barn tiers + trash bin), `buildings-farm` (cornfield, silo,
  dairy, bakery), `corn-model` (shared merged low-poly corn plant + husked cob
  geometries for the field, background boundary, worker/silo stacks and
  showcase), `explosions` (kaboomerang bursts), `datacenter` (5 stacked 5×5
  server blocks with blinking rack LEDs and beacon), `lamps` (lamp posts with
  night glow + point lights), `truck` (pickup truck view, bed egg stack and
  gate-open sync), `ground-textures` (procedural grass/dirt canvases),
  `coop-model` (3 coop tiers), `day-night`, `debug-overlay`, `path-layout`,
  `chicken-wander`, `egg-crate`,
  `employees`, `upgrade-props` (unlockable upgrade props), `stations` (ground pads), `customers` (with order bubbles),
  `environment` (instanced corn boundary), `glb-mount` + `glb-bindings`
  (runtime GLB swapping), `fence`,
  `camera`, `egg-flights`, `egg-stack`, `egg-stack-layout`, `figures`,
  `floating-coins`, `geometry`, `road-layout`, `traffic`, `traffic-layout`,
  `weasels`, `progress`, `zzz`, `showcase` + `showcase-layout` (model showcase
  grid, labels, camera, 3-row scroll animation), materials/world helpers.
- `audio/` — pre-rendered Web Audio SFX engine (`engine.ts`), Tone.js offline
  background music renderer + buffer player (`music.ts`), preload orchestrator
  (`preload.ts`), simulation-event director and persisted Music/SFX level store
  (`volume-settings.ts`).
- `components/` — `EggTowerPage`, `EggTowerGame`, `GameHud`, `GameSidePanel`
  (in-frame overlay rail/drawers, including the Sound panel volume sliders),
  `GameInfoOverlays`, `GameLoadingScreen`
  (audio pre-render progress overlay), `ModelShowcase` (showcase dialog),
  `DebugFps`, `ResetFarmDialog`, keyboard movement, cheat-code and fullscreen
  hooks.

## Rendering (three.js)

Egg Tower renders with `three.js` behind the existing lazy `EggTowerScene`
boundary (`next/dynamic`, `ssr: false`), so the three bundle is only downloaded
on `/games/egg-tower`; the screensaver stays on `ogl` untouched. Visuals use
three-step toon materials, `PCFSoftShadowMap` sun shadows, scene fog and
`ACESFilmicToneMapping`, with day/night driving real lights, background and fog.
The camera uses the same follow math and raycasts ground picks with
`THREE.Raycaster`; WebGL construction failures still route to the fallback card.

## Audio (pre-rendered Web Audio + Tone.js)

No audio assets are shipped. All sound effects and music are **rendered once
during a loading screen** (`GameLoadingScreen`) when the game mounts, then
played from in-memory `AudioBuffer`s at runtime so gameplay does no synthesis.
The cache is memory-only: a fresh page load re-renders (about 3–6 s total,
music tracks in parallel).

- **SFX** (`audio/engine.ts`): `renderSfxBank` renders a pool of eight
  `OfflineAudioContext`s × three variants per event plus the pad dwell/bank
  loops and the data-center hum loop. `EggTowerSfx.preload()` / `setPreloaded()` install the buffers and
  `play()` replays them through native `AudioBufferSourceNode`s. If a buffer is
  missing the engine still falls back to live synthesis. `audio/director.ts`
  maps simulation events (`sale`, `egg-transfer`, `purchase-complete`,
  `weasel-ate`) and state deltas (laying, cooking, bakery/dairy production,
  rot, day charge, angry customers, empty silo, game over) to sounds with a
  short throttle for ambient cues (plus truck arrive/load/sale/leave). Playback
  respects the global sound preference (`enableSound`), stays locked until the
  first user gesture arms the audio context, and the icon rail exposes a mute
  toggle. Pad dwell/bank loops follow `purchaseDwell`; the data-center
  ambience follows `skyscraperLevel` via `syncDataCenterHum` (level-scaled gain
  and pitch up to 5) and survives pad loop stops (`stopPadLoops`).
- **Music** (`audio/music.ts`): built on **Tone.js** (`tone@^15.1.22`,
  lazy-loaded). Three tracks are rendered offline via `Tone.Offline` at 24 kHz
  with a wrapped equal-power tail for seamless loops: `morning` (warm
  jazz-farm groove), `bustle` (upbeat daytime groove) and `night` (slow detuned
  pads and floating arp). Runtime playback loops the fixed OST playlist
  `morning → bustle → night → morning…` with a short crossfade near each
  track's end; it does **not** switch with the day/night phase. Playback runs
  through native `AudioBufferSourceNode`s at a quieter `0.5` bed gain under
  the `0.7` SFX master, sharing the same gesture arming and unmount teardown as
  the SFX engine. Both levels are user-adjustable from the **Sound** overlay
  panel (Music volume slider and SFX volume slider, shown as percentages) and
  persisted in `egg-tower-volume-settings-v1` via `audio/volume-settings.ts`,
  separate from the farm save so resetting the farm keeps the player's audio
  levels.
- **Preload** (`audio/preload.ts`): `preloadAudio` orchestrates SFX + music in
  parallel, dedupes concurrent calls, broadcasts every
  `{ stage, done, total }` progress update (plus the latest snapshot to late
  subscribers) to the loading screen, and installs the buffers as singletons.
  `EggTowerGame` gates the scene, keyboard movement, cheats and `F` fullscreen
  behind the loading overlay (with an 8 s safety timeout and a fallback flag if
  pre-rendering fails).

### Model showcase (`YOUSPINMEROUND`)

Typing `youspinmeround` opens `ModelShowcase` (`render/showcase.ts`). It builds
one row per model family (`SHOWCASE_ROWS`, 14 rows) from the existing
builders, normalizes each variant into its cell, draws fixed `Object`/`Lv 1..5`
headers and per-row pills, and shows exactly three rows at a time. Pure grid and
scroll math live in `render/showcase-layout.ts`. `W`/`S`, wheel and touch wheel
scroll rows with eased slide-in/out animation while every visible model rotates
individually. The command is a viewer helper (`isViewerCommand`) and does not
touch the save or declare the player cheated.

### GLB model pipeline

Authored models live under `public/assets/egg-tower/models/` (`1 unit = 1 world
unit`, `+Z` forward, origin at the feet/base). `render/gltf.ts` wraps
`GLTFLoader` with a cache that converts glTF `MeshStandardMaterial`s to the
farm's banded `MeshToonMaterial` on load and hands out cloned instances
(`acquireGltfModel`) with reference-counted disposal. `render/glb-mount.ts`
swaps each procedural model subtree for its GLB when ready (recentring the
exported base offset and keeping runtime-only children such as chickens, smoke,
egg stacks, progress bars, the worker's scythe/corn and the weasel burrow), and
`render/glb-bindings.ts` drives the variant choice from game state: tiered
coops (`coop-l1..l3`), barn (`barn-l1..l3`), tower (`tower-l1..l5`), silo
(`silo-l1..l3`), dairy (`dairy-l1..l3`), single `bakery`/`stand`/`trash`/
`weasel`/`worker`, `employee-l1..l5` per role, `harvester` and
`customer-l1..l4` by `colorIndex`. Failed loads silently keep the procedural fallback, and the
cornfield/silo/carried corn stays instanced procedural geometry.

**Exporting every procedural model:** the showcase models double as the source
of truth for editable assets. `scripts/egg-tower-model-export/` builds each
showcase row/variant headlessly (canvas sprites and UI helpers stripped,
materials converted to glTF-friendly `MeshStandardMaterial`, meshes named after
their palette material) and writes 33 standalone GLBs at native game scale
centered on their base:

- `coop-l1..l3`, `barn-l1..l3`, `tower-l1..l5`, `silo-l1..l3`, `dairy-l1..l3`
- `bakery`, `stand`, `trash`, `weasel`, `corn`, `worker`
- `employee-l1..l5`, `harvester`, `customer-l1..l4`

Run `pnpm --filter @maw/web run build:egg-tower-models` to regenerate them and
`pnpm --filter @maw/web run verify:egg-tower-models` to check every file parses
with non-empty bounds. `scripts/build-egg-tower-models.ts` remains as a
compatibility wrapper. The showcase itself keeps building procedurally from the
same `render/showcase-models.ts` builders so the GLBs can be edited externally
(including with agentic CAD tools such as Sculta) and re-imported later.
