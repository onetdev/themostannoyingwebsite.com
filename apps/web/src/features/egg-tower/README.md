# Egg Tower — Game Logic

A low-poly 3D egg collector tycoon mounted at `/games/egg-tower`. This README is
the single source of truth for the game's rules, economy, map, state and
automation logic.

## State management

- Game state lives in a **local Zustand store** (`stores/egg-tower.ts`, `useEggTowerStore`).
  The 3D scene advances a transient snapshot each frame and commits it to the
  store; React components read from the store.
- Persistence is handled exclusively by Zustand's `persist` middleware using
  `createJSONStorage(() => localStorage)`. No component, scene module or game
  helper writes to `localStorage` directly. `game/persistence.ts` only provides the
  versioned `parseSavedState` sanitizer/migrator used by the store's
  `merge`/`migrate` hooks.
- The saved payload is `{ state: { game }, version: 2 }` under
  `egg-tower-save-v2`. Invalid, old or hand-edited saves fall back to a fresh
  farm. The rolling stat history is packed as one baseline total plus
  per-minute increments, and older or malformed histories restart from a
  baseline at the saved counters.
- **Tile-map save migration**: progression (wallet, loans, upgrades,
  automation, stats, buildings, coop levels, kitchen/stand stock, data-center
  level, RNG state, elapsed, cheats) is preserved, while transient world
  coordinates are re-seeded for the tile grid on load: the worker returns to
  `workerStart`, the truck resets to `away`, customers re-queue at the front
  slots, weasel raids clear, employees return to their homes idle and
  `purchaseDwell` clears. Legacy saves with `silo.built = false` normalize to a
  built level-1 silo, and any legacy `farmhand` employee entry is dropped on load.

## Map & layout

The whole farm is aligned to a **Minecraft-style 1×1 tile grid** (`game/layout/grid.ts`,
`game/layout/tile-map.ts`). One tile is exactly 1 world unit; tile `(tx, tz)` covers
`[tx, tx+1) × [tz, tz+1)` and centers at `(tx+0.5, tz+0.5)`. Every building,
pad, path strip and prop footprint is a whole-tile rectangle authored in
`TILE_PLACEMENTS` / `PAD_TILES` / `TILE_PATH_RECTS`; world-space layout,
collision, pathfinding and rendering all derive from that single table.

The tile map is 28×20 tiles: `x ∈ [-14, 14)`, `z ∈ [-10, 10)`, north at the
top (`-Z`), `+X` east, `+Z` south. The list below describes each zone; the authoritative tile
placements live in `game/layout/tile-map.ts`.

- **North**: a large cornfield with a natural boundary (no perimeter fence)
  that extends past the playable tiles so it fills the screen near the top
  edge.
- **East / West**: multi-row forest belts well outside the fence so the screen
  stays covered when the worker stands at either edge.
- **West**: the classic red barn is a **purchasable plot** at the start of the
  game (flat outline + floor label + bank, like locked coop plots); buying it
  builds the barn with its grey gable roof, white X-braced double doors, loft
  door, cupola and weathervane, hay bales, barrel, chimney with animated smoke
  and a striped kitchen window awning. The **silo** starts pre-built at level 1
  on its own 2×2 plot next to the main spine (banded cylinder with ladder) and
  stores harvested corn cobs; its 1×1 pad upgrades it to levels 2–3. A
  **bakery** annex (`FARM_LAYOUT.bakery`,
  stone walls, oven and smoking chimney) sits on the east link of the dirt
  network, and a **dairy pasture** (fenced grass, cows and milk cans) stands on
  the south-west frontage; both are optional buildings unlocked through their
  own pads.
- **Cornfield**: the northern cornfield is made of harvestable clumps on two
  tile rows (`z` tiles -10 and -9, x tiles -8..8, one clump per tile center)
  on a dirt track along its front. Without a scythe the worker can still
  **hand-pick** a mature clump by standing beside it for
  `CORN_HAND_PICK_SECONDS = 2.5` s (shown with a **fill-up progress bar**
  above the clump/worker that resets if the worker walks away), yielding one
  cob before it regrows. Buying the **scythe** (available from the start, next
  to the silo upgrade pad) keeps the instant cut: walking through mature corn
  yields two cobs per clump. Cobs stack on the worker's head and the clump
  regrows over time. The cornfield renders as an `InstancedMesh` so
  cutting/regrowing is cheap. The buyable **harvester** delivers corn into the
  silo too once a scythe and silo exist.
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
  paving. The timber stand with a
  cream-and-tan striped awning, stacked egg crates, bowls and chalkboard price
  sign sits behind the queue and serves customers from its own stock. Random
  cars drive both ways along the road.
- **Purchase pads**: compact floor pads for the 4 base global upgrades
  (worker, market, kitchen, queue), 6 new upgrade tracks (cold cellar,
  irrigation, guard dog, marketing, bakery oven, dairy churn), the automation
  hires (4 classic humanoid helpers + the **harvester** machine), the
  **barn plot**, the **silo upgrade pad** (beside the spine, upgrading the
  pre-built silo to levels 2–3), the **scythe** tool (directly next to the silo
  upgrade pad), the **bakery** (beside the barn), the **dairy pasture**
  (south-west frontage), three pads in front of every unlocked coop (Hen, Quota
  and Storage — no laying-speed upgrade), and a post-loan data-center pad.
  Locked plots (coops 2–3, barn, bakery, and dairy) are flat ground outlines
  instead of 3D buildings so nothing blocks the view; the silo is never locked
  on a new or migrated farm (legacy saves with `silo.built = false` normalize
  to a built level-1 silo on load).
  Buying a new upgrade track adds a small physical prop at its tile (cold
  cellar hatch, irrigation pump/trough, doghouse + dog, billboard, bakery oven,
  dairy churn); the props are render-only.
  The cook hire pad sits beside the kitchen upgrade near the barn and the trash
  collector pad sits on the central walkway near the trash bin
  (`FARM_LAYOUT.trash = (-7.5, 3.5)`), a metal bin with a tilted lid and ribs
  that blocks movement.
- **Fence opening**: the south perimeter fence has an opening at the sales
  stand as well as at the gate, so customers are not served through rails.
- **Data center** (`FARM_LAYOUT.dataCenter` 5×5 lot; state field
  `dataCenterLevel`, legacy `skyscraperLevel` migrated on load; GLB assets
  `tower-l1..l5` with legacy node/material names `skyscraperAntenna-1` and
  `skyscraperGlassLit` preserved for verifier compatibility):
  - **Unlock rule**: stays locked until at least one taken loan is fully repaid
    and no active loan remains. (`toobigtofail` only satisfies this if at least
    one loan was already taken.)
  - **Purpose**: serves as the **endgame prestige sink and win-condition
    monument**—it currently provides no passive income or production
    multipliers. Each of the 5 stacked 5×5 server blocks (`$3,000` base, `×2`
    per level, `$93,000` total) marks permanent progression toward the
    `egg-tower-tower-topped` achievement and scales the global server hum +
    fan-noise bed (`syncDataCenterHum`, silent at level 0, louder and slightly
    higher-pitched through level 5).
  - **Visuals & pad placement**: matte dark charcoal shell with a darker glass
    band, blinking rack LEDs, and roof trim; block 5 adds a roof, antenna, and
    blinking red beacon. After block 1 is built, the next-block pad moves to
    the east side of the lot so it remains reachable.
- **Pickup truck (bulk overflow buyer)**: an off-schedule wholesale buyer
  arriving every 55–80 s (first visit after 10 s). It backs in through the
  south 2-tile gate (gate leaves swing outward) to its 2×3 tile parking spot at
  `PICKUP_TRUCK_ARRIVAL_POINT` (cab facing the road). **The truck is solid**:
  its quantized 2×3 tile footprint is in `getActiveObstacles` while arriving,
  parked, loading, or leaving.
  - **Role**: acts as a **fast bulk-clearing valve** when your coops or kitchen
    are backed up, stand capacity is full, or eggs are about to rot before
    walk-up customers can buy them. It trades per-egg margin
    (`getPickupTruckPrices`: raw `$1.10`, cooked `$1.70`, both up to `+$0.50`
    with market/kitchen levels) for instant 40-egg liquidation.
  - **Interaction & progress bars**: after waiting `PICKUP_TRUCK_PARK_SECONDS`,
    walking within `PICKUP_TRUCK_LOAD_RADIUS` loads carried eggs (cooked first)
    at `PICKUP_TRUCK_LOAD_PER_SECOND` until the 40-egg bed is full. Two bars
    sit above the truck: a **load fill bar** (0% → 100%, `loaded / 40`) and a
    **departure countdown bar** (100% → 0% over `PICKUP_TRUCK_MAX_WAIT_SECONDS`,
    shifting green → amber → red in the final 25%). A full bed or expired timer
    sends it back out through the gate, paying through the normal loan-garnish
    `applySaleProceeds` path. `stats.eggsShipped` and `stats.truckTrips` track
    hauls.
- **Lamp posts & night lighting**: eight lamp posts (`LAMP_POSTS`) line the
  widened gate, walkways and yard edges. At night the sky, ambient and hemisphere
  fill shift to a cooler blue tint, the lamp lantern heads glow warm with an
  additive halo and a warm point light pool that fades with `getNightness`.
- **Ground textures**: the grass and dirt path network are baked into one
  seeded procedural canvas texture (`render/models/ground-textures.ts`) with
  mottled patches, blade strokes and pebbles, painted as a single clipped union
  of world-anchored patches so paths never z-fight or restart their tiling at
  seams. The bake is 4K where the GPU allows and 2K on smaller hardware.
  Live-only (not embedded in exported GLBs).
- **Paths**: dirt walkways are whole-tile strips (`TILE_PATH_RECTS`, painted
  into the baked ground by `render/models/ground-textures.ts`) forming one
  connected network linking the stand,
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
(`NIGHT_START_PHASE`/`NIGHT_END_PHASE` in `game/sim/day-cycle.ts`), though the
clock can be pinned to midnight or noon with the `whatwedointheshadows` /
`itshighnoon` cheats. The HUD shows a day/night widget (sun/moon icon, phase label, day number and cycle progress).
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
  The progress drawer shows a rolling one-hour egg production chart (cumulative
  laid / collected / cooked / sold sampled once per simulated minute), an egg
  funnel bar chart (laid → collected → cooked → sold, scaled to eggs laid), an
  egg-fate stacked bar (sold / cooked / spoiled) and stat tiles for customers
  served, rotten, trashed and exploded customers. There is no external side
  panel. The frame is 4:3 on desktop and switches to a taller aspect on small
  screens.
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
- `iddqd` — toggles god mode: weasels still burrow up and retreat but cannot
  eat hens, and the negative-day streak still tracks (dots turn red) but the
  run never enters game over.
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
- `whatwedointheshadows` — toggles a clock lock at midnight (phase `0.75`):
  lighting, HUD phase, weasel raids and the night customer pause behave as
  night regardless of `elapsed`, while day numbers and timers keep advancing.
  Typing it again releases the lock; typing `itshighnoon` switches the lock.
- `itshighnoon` — toggles a clock lock at noon (phase `0.25`): daylight
  lighting and normal daytime spawning apply regardless of `elapsed`. The lock
  persists in `cheats.timeOverride`.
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
   stand capacity) and serves only **fresh** stock to the front customer
   whenever the stand is staffed (worker within interaction radius or
   `marketRunner` physically at the stand). Rotten eggs occupy stand capacity
   until cleared; if the stand is completely full of rotten stock, deposits and
   sales pause until cleared at the trash bin. Star customers pay double. A
   served customer walks away with a spinning coin indicator; an impatient
   customer leaves angry with a red `!`.
4. **Purchase pads (in-world buying)**: upgrades, coop plots, hens and hired
   help are bought on the map, not from the overlay drawers. Each purchase is a flat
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
   - **Storage pad** (3 levels) raises that coop's egg capacity (4 → 8 → 12).
   - **Automation pads** unlock only once the progress requirement is met; until
     then the pad is marked locked.
     Pads are spread around their related buildings with clear gaps, and the
     farm keeps wide paths and outer fields so it stays sparse. The overlay drawers
     only show progress/status; they have no purchase buttons.
5. **Rotten eggs & trash**: eggs have a freshness timer of `EGG_ROT_SECONDS =
   120` seconds (~2 game days). One fresh egg per stock turns rotten every 120s
   in each unlocked coop (`eggs` + `rotten`), in the kitchen (`raw`/`cooked` +
   `rawRotten`/`cookedRotten` with separate rot timers per stock) and in the
   sales stand; carried eggs (worker and employees) also rot into
   `carriedRotten`. Rotten eggs cannot be sold, cooked, picked up for cooking
   or delivered to the stand, but they still occupy storage capacity and render
   in a dark green-grey (`rottenEgg`) tint. `stats.eggsRotten` /
   `stats.eggsTrashed` track eggs, while `stats.goodsRotten` /
   `stats.goodsTrashed` track spoiled specialty goods. Walking close to the
   trash bin discards the worker's carried rotten eggs and the rotten stock of
   any coop, kitchen or stand within `TRASH_INTERACTION_RADIUS = 2.2` (free, no
   disposal fee).
6. **Hens & weasels**: each unlocked coop has its own **Hen** pad (`$15`) buying
   directly into that coop up to its quota capacity, a **Quota** pad (`$40` base,
   `×1.8`/level, 3 levels; max hens `3 → 5 → 7`), and a **Storage** pad (`$35`
   base, `×1.8`/level, 3 levels; eggs `4 → 8 → 12`). There is **no coop
   laying-speed upgrade**—the laying interval is fixed at **1 egg per 1.5
   in-game days (`LAY_INTERVAL_SECONDS = 90` s per hen)** while fed corn from
   the silo. Weasels never eat the last two hens of a coop. Every 25–50 seconds
   (first raid after 30 seconds, max two active) a weasel **burrows up from
   underground** under a random coop that has more hens than its protected
   count: a dirt hole opens in the coop yard and the weasel surfaces
   (`WEASEL_DIG_SECONDS = 1.1`), clamps onto the targeted hen and drags it down
   into the hole (`WEASEL_GRAB_SECONDS = 0.9`), then ducks back under while the
   hole closes (`WEASEL_RETREAT_SECONDS = 0.8`). The hen is removed at the end
   of the grab (`chickensLost += 1`, must be rebought for `$15`). Hens keep
   laying on their normal timers until taken.
7. **Upgrades**: worker, market and queue have 5 levels; kitchen and the six
   later tracks have 3 levels. They improve capacity, speed, prices, customer
   demand/patience/spawn rates, queue size, stand capacity and cook speed.
   **Cold cellar** slows rot everywhere by 15% per level (down to 40% of the
   base rate), **irrigation** shortens corn regrowth and hand-pick hold time
   while multiplying scythe and hand-pick corn yield by +1 per level,
   **guard dog** lengthens weasel raid intervals and protects one extra hen per
   level, **marketing** raises star customer chance and order size, and
   **bakery/dairy** upgrades bake/churn faster and in larger batches.
8. **Automation employees**: see below.

## Customer queue

- Customers arrive on a deterministic PRNG schedule (`customerSpawnMin` /
  `customerSpawnMax` derived from the queue upgrade) while below queue capacity.
- New customers walk from the west lane to the next free queue slot, then wait
  at the counter in first-come-first-served order.
- Each customer has a demand and a patience meter (rendered as a small
  **countdown bar** draining 100% → 0% inside or beneath the order bubble).
  Only waiting customers lose patience; anger rises by `dt / patience`. At
  anger `1` they leave angry.
- Served customers and angry customers walk east toward the exit and are
  removed once they reach it.
- Star customers (`starChance`) pay `2×` the sale value.
- **Stand staffing & fresh stock**: the sales stand sells **only fresh stock**
  (`eggs`, `cookedEggs`, and any unlocked specialty goods). It serves the front
  waiting customer automatically whenever it is staffed (**worker within
  interaction radius OR `marketRunner` physically at the stand**) and holds at
  least one fresh item matching the order.
- **Rotten stock at the stand**: rotten eggs still occupy the stand's storage
  capacity and cannot be sold. If the stand fills completely with rotten eggs,
  no new stock can be deposited and sales pause until the worker or `autoTrash`
  clears the spoiled items at the trash bin. Carrying fresh eggs personally
  bypasses stand storage only when the stand has room or the customer is served
  directly from the worker's carry stack.

## Economy & pricing

One real-world minute is compressed into one in-game day (`DAY_SECONDS = 60`).

| Item                     | Value                                                                  |
| ------------------------ | ---------------------------------------------------------------------- |
| Raw egg                  | `$3.00` + `$1.50` per market level                                     |
| Cooked egg               | `$7.00` + `$2.00` per market level + `$4.00` per kitchen level         |
| Hen                      | `$15.00` (per-coop Hen pad, up to that coop's capacity)                |
| Hen lay interval         | `90 s` per hen (1 egg / 1.5 in-game days; no speed upgrade)            |
| Egg picker               | `$80` hire + `$3.00`/day wage (requires `barn.built`)                  |
| Cook                     | `$150` hire + `$4.00`/day wage (requires `barn.built`)                 |
| Stand carrier            | `$250` hire + `$3.00`/day wage                                         |
| Trash collector          | `$180` hire + `$3.00`/day wage                                         |
| Harvester                | `$320` hire + `$4.00`/day wage (corn-only tracked machine)             |
| Coop plots 2–3           | `$200`, `$600`                                                         |
| Coop Quota upgrade       | `$40` base, `×1.8` per level (per coop, 3 levels; max hens 3→5→7)      |
| Coop Storage upgrade     | `$35` base, `×1.8` per level (per coop, 3 levels; eggs 4→8→12)         |
| Loan offers              | Small `$1,000`/`15%`, Medium `$3,000`/`25%`, Large `$7,000`/`30%`      |
| Egg rot time             | `120 s` (`EGG_ROT_SECONDS`)                                            |
| Data center              | 5 blocks after loan payoff, `$3,000` base, `×2` per level ($93k total) |
| Pickup truck prices      | Raw `$1.10`, cooked `$1.70` (+ upgrades); 40-egg bed, 55–80 s visits   |
| Corn hand-pick bar       | `2.5 s` fill-up bar (scaled by irrigation)                             |
| Truck departure bar      | `100% → 0%` drain bar over `PICKUP_TRUCK_MAX_WAIT_SECONDS`             |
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
  loan, and the starter barn plot plus scythe are affordable without one (the
  silo starts pre-built and its first upgrade comes from early profits). The
  **Loan** drawer offers three one-time loans that can be taken in any order
  and **stacked** (up to 3 per run): Small (`$1,000`, 15% garnish),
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
  starter purchase. The starter cash covers the barn plot and scythe (`$35`)
  with a little left over; the silo upgrade (`$27` for level 2) comes from the
  first profits, so the corn→silo→feed loop is affordable debt-free. The silo
  pad only upgrades the pre-built silo to levels 2–3. The bakery and dairy
  remain optional later purchases on their pads. Existing saves whose silo was
  unbuilt normalize to a built level-1 silo on load.
- **Scythe**: purchasable one-time tool pad next to the silo upgrade pad.
  Without it the worker can hand-pick one cob per
  `CORN_HAND_PICK_SECONDS = 2.5` s hold (with a fill-up progress bar). With it
  the worker carries a scythe and walking through mature corn instantly cuts
  the clump for two cobs that stack on the worker's head and count toward carry
  capacity.
- **Silo**: pre-built at level 1 on a fresh farm (2×2 tiles) with capacity
  tiers 2–3 bought from its 1×1 pad. Walking near it deposits carried corn
  cobs; clumps regrow over time.
- **Feeding coops**: hens only lay while fed corn from the silo. Laying
  consumes corn per laying hen over time (a coop that is already full does not
  eat); with no silo or an empty silo, laying pauses and the HUD warns
  `No corn — hens are not laying`. There is no cash feed cost: wages are the
  only daily charge (the three-day negative balance rule remains).
- **Goods**: `rawEgg`, `cookedEgg`, `corn`, `cornmeal`, `cornbread`, `milk`,
  `cheese` and `butter` share a generic stock model across barn, silo, stand,
  worker and employee carry.
- **Bakery**: purchasable barn add-on. Once built, the barn can mill silo corn
  into `cornmeal` and bake `cornmeal + rawEgg` into `cornbread`; customers can
  order cornbread and its price scales with market level.
- **Dairy pasture**: purchasable plot with cows and milk cans. Milk
  accumulates over time up to pasture capacity; the **worker** collects milk
  cans manually and carries them to the barn. The barn churns `milk` into
  `cheese` and `butter`, and customers can order them once dairy is built.

## Automation employees

Buying automation hires a physical employee who walks around the farm with eggs
instead of teleporting stock. Carried stock is persisted; on load employees are
re-seeded at their home idle and re-plan their routes each tick. Hired
employees freeze when wages are unpaid.

Hired help consists of **four classic humanoid helpers** plus **one tracked
machine** (`harvester`), for five total automation pads (`farmhand` has been
removed; legacy saves drop any `farmhand` entry on load):

- **Egg picker** (`autoCollector`, `$80`, `$3/day`, requires `barn.built`,
  capacity `4+2×(worker−1)`): walks to an unlocked coop with eggs, picks up raw
  eggs, and carries them to the barn kitchen. Covers the coop→barn route only.
- **Cook** (`autoCook`, `$150`, `$4/day`, requires `barn.built`): stays at the
  barn window and keeps the kitchen cooking whenever raw eggs wait and cooked
  storage has room.
- **Stand carrier** (`marketRunner`, `$250`, `$3/day`, capacity
  `4+2×(worker−1)`): takes cooked eggs first (and raw eggs if space remains)
  from the barn kitchen and carries them to the sales stand, then returns to
  the barn. The stand only sells when the worker is nearby or this paid
  carrier is physically at the stand. If the stand is full, the carrier waits
  there with an empty path and retries the deposit until space opens.
- **Trash collector** (`autoTrash`, `$180`, `$3/day`, requirement `eggsLaid >=
  20`, capacity as other pickers): roams to coops, kitchen or stand with rotten
  eggs, picks up the rotten ones (`collect-rotten`) and dumps them at the
  trash bin (`deliver-trash`), then idles beside the bin. Spoiled specialty
  goods stay for the worker to clear on foot at the bin.
- **Harvester** (`harvester`, `$320`, `$4/day`, requirement `cornHarvested >=
  12`, capacity `base + 8`, 15% faster): a tracked machine that drives out to
  every ripe corn clump, reaps it, carries the load to the silo and repeats
  until no mature clumps remain, then idles. It does not collect milk (milk
  collection from the dairy pasture is manual for the player). A full silo
  keeps it standing still in place until room opens.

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
- **Standardized world progress bars** share one visual convention (`mode: 'fill' | 'drain'`):
  - **Fill-up bars (0% → 100%):** action and production timers/counts.
    - **Corn hand-picking:** slim bar above the clump/worker filling over
      `CORN_HAND_PICK_SECONDS` (`2.5 s`, scaled by irrigation); resets
      immediately if the worker walks away.
    - **Coop laying & kitchen cooking:** above-head fill bars; full bars
      flash red.
    - **Pickup truck load capacity:** `loaded / 40` fill bar above the truck bed.
    - **Purchase pads:** bottom-edge strip filling after the `666 ms` dwell.
  - **Countdown bars (100% → 0%):** expiration and departure timers.
    - **Pickup truck departure timer:** slim bar stacked directly beneath the
      load bar draining from 100% to 0% over `PICKUP_TRUCK_MAX_WAIT_SECONDS`,
      shifting green → amber → red in the final 25% so players can judge
      whether to sprint over.
    - **Customer patience:** small drain bar inside or beneath the order bubble
      so impending anger is readable before a customer leaves.
- Barn smoke puffs rise from the chimney while the kitchen is cooking.
- The barn kitchen shelf and each coop hold wooden crates: eggs fill a 2x2 base
  layer and additional eggs stack upward. The kitchen shows floating `Zzz` when
  cooking is stopped.
- Order bubbles draw a count plus product pictogram per pending line (raw egg,
  cooked egg, cornbread, cheese, butter) from `render/actors/order-bubble.ts` instead
  of product names, so they stay readable in any locale.
- Customers show a rotating star while waiting, an **order bubble** above their
  head with the products they want, a spinning coin when served and a red `!`
  when angry.
- Carried corn cobs (and milk cans) stack on the worker's head like eggs. The
  worker visibly holds a scythe once purchased.
- When the follow camera loses sight of the player character behind a building
  (barn, silo, coop, data center, truck, ...), a warm-white outline ring is
  drawn around the hidden worker's silhouette (and carried stack); it
  disappears as soon as the worker is visible. See `render/worker-outline.ts`.
- Player, employees and customers are simple low-poly humanoids with distinct
  heads, hair/caps, torsos, swinging arms and legs, and shoes. The worker wears
  a wide-brim straw hat and blue overalls; employees each have a different
  uniform stripe and hat. Carried eggs now balance in a tall stack directly on
  top of the worker's or employee's head instead of sitting in a basket box on
  their body.
- The HUD shows carried corn/milk, silo stock and a `No corn — hens are not
  laying` warning; the front-customer badge shows the current order.
- The HUD and overlay drawers use FontAwesome icons from `@maw/ui-lib` for cash,
  loan, queue, carrying, farm sections, upgrades and employees. The icon map
  includes `egg`, `basket`, `sackDollar`, `warehouse`, `store`, `kitchen`,
  `truck`, `users`, `peopleLine` and `chartLine` aliases for the farm UI.
  Sound and reset controls use the same icon set.
- Purchase pads are **flat ground squircles** painted directly on the grass
  (no 3D base mesh) with the type and remaining amount printed on the floor and
  a slim progress strip along its bottom edge (no floating billboards or pill
  labels). The strip only progresses after the worker has stopped on the pad
  for 666 ms, then fills faster the longer the worker stays. Locked automation
  pads are dimmed and marked locked. Locked coop plots are ground outlines with
  floor text and a progress strip.
- Sale popups show the wallet/garnish split in compact pills near the customer
  (`LABEL_SCALE = 0.006`, `360×96` canvases) so they no longer cover the stall.

## Achievements

Five Egg Tower achievements hook into the site achievement system via the
global event bus (`egg-tower:achievement`):

- `egg-tower-loan-paid` — repay every taken loan (at least one loan must have
  been taken).
- `egg-tower-tower-topped` — build all 5 data-center blocks.
- `egg-tower-full-crew` — hire all four classic humanoid helpers
  (`autoCollector`, `autoCook`, `marketRunner`, `autoTrash`). The `harvester`
  is an optional tracked machine and is **not** required for the achievement.
- `egg-tower-egg-magnate` — sell 500 eggs (progressive).
- `egg-tower-people-pleaser` — serve 100 customers (progressive).

Using any cheat sets `cheats.cheated`, which permanently disqualifies that save
from emitting achievement progress or unlocks. Already-earned achievements are
kept.

## Module map

The code is organised into `components/`, `hooks/`, `stores/`, `game/`,
`render/`, `audio/` and `i18n/`. See
[`docs/architecture.md`](docs/architecture.md) for the full folder tree, state
flow and rendering/audio/GLB pipeline.

- `stores/egg-tower.ts` — local Zustand store + `persist` middleware (the only
  farm-save writer). `stores/volume-settings.ts` persists music/SFX levels.
- `game/` — pure simulation with no React/WebGL imports. `config/` holds
  balance, layout, progression and derived stats; `layout/` holds the 1×1 tile
  grid, authored tile map and dirt path network; `economy/` holds money/loans
  and goods stock helpers; `sim/` holds the simulation tick and its subsystems
  (worker, kitchen, farm, rot, customers, sales, employees, truck, weasels,
  targeting, collision, pathfinding, day cycle); `persistence.ts` is the save
  parser; `station-registry.ts`/`stations.ts` define purchase pads and banking.
  Tests cover simulation, pacing (`pacing.test.ts`), map layout
  (`map-layout.test.ts`) and content contracts (`contracts.test.ts`).
- `render/` — three.js scene and views: `scene.ts` and `sync.ts`; `core/`
  (world, materials, geometry, textures, camera, day/night, layouts, sprites);
  `glb/` (GLB loader, mount swapping, state-driven bindings); `models/`
  (buildings, corn, datacenter, lamps, truck, ground textures, coop tiers,
  upgrade props, stations, figures, fence, environment, showcase pieces);
  `actors/` (customers, employees, chickens, egg flights, floating coins,
  order bubbles, zzz); `showcase/` (model showcase grid); `debug-overlay.ts`.
- `audio/` — `sfx-definitions.ts` (event union + recipes), `sfx-render.ts`
  (offline bank renderer), `sfx-runtime.ts` (`EggTowerSfx` player + `sfx`
  singleton), `engine.ts` (barrel), `music.ts` (Tone.js offline loops),
  `preload.ts` (loading-screen orchestrator), `director.ts` (event → SFX map).
- `components/` — `EggTowerPage`, `EggTowerGame`, `GameHud`, `GameSidePanel`
  (in-frame overlay rail/drawers), `GameInfoOverlays` + `overlays/` (one file
  per drawer panel), `GameLoadingScreen`, `ModelShowcase`, `DebugFps`,
  `ResetFarmDialog`.
- `hooks/` — keyboard movement, cheat code, fullscreen, audio preload,
  achievement tracker and the shared station title resolver.
- `i18n/en.ts` — English UI strings.

## Rendering (three.js)

Egg Tower renders with `three.js` behind the lazy `EggTowerScene` boundary
(`next/dynamic`, `ssr: false`), so the three bundle is only downloaded on
`/games/egg-tower`; the screensaver stays on `ogl` untouched. Visuals use
three-step toon materials, `PCFSoftShadowMap` sun shadows, scene fog and
`ACESFilmicToneMapping`, with day/night driving real lights, background and fog.
The camera uses the same follow math and raycasts ground picks with
`THREE.Raycaster`; WebGL construction failures still route to the fallback card.

## Audio (pre-rendered Web Audio + Tone.js)

No audio assets are shipped. All sound effects and music are **rendered once
during the loading screen** (`GameLoadingScreen`) when the game mounts, then
played from in-memory `AudioBuffer`s at runtime so gameplay does no synthesis.
The cache is memory-only: a fresh page load re-renders (about 3–6 s total,
music tracks in parallel). See
[`docs/architecture.md`](docs/architecture.md#audio) for the module split.

- **SFX** (`audio/sfx-definitions.ts`, `sfx-render.ts`, `sfx-runtime.ts`,
  re-exported by `audio/engine.ts`): `renderSfxBank` renders a pool of eight
  `OfflineAudioContext`s × three variants per event plus the pad dwell/bank
  loops and the data-center hum loop. `EggTowerSfx.preload()` / `setPreloaded()`
  install the buffers and `play()` replays them through native
  `AudioBufferSourceNode`s; a missing buffer falls back to live synthesis.
  `audio/director.ts` maps simulation events and state deltas to sounds with a
  short throttle for ambient cues (plus truck arrive/load/sale/leave). Playback
  respects the global sound preference (`enableSound`), stays locked until the
  first user gesture arms the audio context, and the icon rail exposes a mute
  toggle. Pad dwell/bank loops follow `purchaseDwell`; the data-center ambience
  follows `dataCenterLevel` via `syncDataCenterHum` (level-scaled gain and
  pitch up to 5) and survives pad loop stops (`stopPadLoops`).
- **Music** (`audio/music.ts`): built on **Tone.js** (`tone@^15.1.22`,
  lazy-loaded). Three tracks are rendered offline via `Tone.Offline` at 24 kHz
  with a wrapped equal-power tail for seamless loops: `morning`, `bustle` and
  `night`. Runtime playback loops the fixed OST playlist
  `morning → bustle → night → morning…` with a short crossfade near each
  track's end; it does **not** switch with the day/night phase. Playback runs
  through native `AudioBufferSourceNode`s at a quieter `0.5` bed gain under
  the `0.7` SFX master, sharing the same gesture arming and unmount teardown as
  the SFX engine. Both levels are adjustable from the **Sound** overlay panel
  and persisted in `egg-tower-volume-settings-v1` via
  `stores/volume-settings.ts`, separate from the farm save.
- **Preload** (`audio/preload.ts`): `preloadAudio` orchestrates SFX + music in
  parallel, dedupes concurrent calls, broadcasts every `{ stage, done, total }`
  progress update (plus the latest snapshot to late subscribers) to the loading
  screen, and installs the buffers as singletons. `EggTowerGame` gates the
  scene, keyboard movement, cheats and `F` fullscreen behind the loading overlay
  (with an 8 s safety timeout and a fallback flag if pre-rendering fails).

### Model showcase (`YOUSPINMEROUND`)

Typing `youspinmeround` opens `ModelShowcase`
(`render/showcase/showcase.ts`). It builds one row per model family
(`SHOWCASE_ROWS`, 14 rows), loads every variant's authored GLB directly,
normalizes it into its cell, draws fixed `Object`/`Lv 1..5` headers and
per-row pills, and shows exactly three rows at a time. Pure grid and scroll
math live in `render/showcase/showcase-layout.ts`. `W`/`S`, wheel and touch wheel scroll
rows with eased slide-in/out animation while every visible model rotates
individually. The command is a viewer helper (`isViewerCommand`) and does not
touch the save or declare the player cheated.

### GLB model pipeline

Authored models live under `public/assets/egg-tower/models/` (`1 unit = 1 world
unit`, `+Z` forward, origin at the feet/base). `render/glb/gltf.ts` wraps
`GLTFLoader` with a cache that converts glTF `MeshStandardMaterial`s to the
farm's banded `MeshToonMaterial` on load and hands out cloned instances
(`acquireGltfModel`) with reference-counted disposal. `render/glb/glb-mount.ts`
mounts an authored GLB directly under its runtime root, and
`render/glb/glb-bindings.ts` drives the variant choice from game state,
attaches runtime children to named anchors inside each GLB (chickens, sign,
egg stacks, progress bars, smoke, zzz, lid) and binds animated authored nodes
(lit tower windows, the tower beacon, cows, milk cans, silo cobs, oven glow).
Every model family is GLB-backed, and TS keeps only runtime scaffolding:

- **GLB-backed:** coops (`coop-l1..l3`), barn (`barn-l1..l3`),
  `tower-l1..l5`, silo (`silo-l1..l3`), dairy (`dairy-l1..l3`), `bakery`,
  `stand`, `trash`, `worker`, `employee-l1..l5` per role, `harvester`,
  `customer-l1..l4` by `colorIndex`, `weasel`, `corn`.
- **Runtime scaffolding in TS:** chickens, egg stacks, progress bars, smoke
  puffs, zzz, the coop sign sprite, customer marks, the weasel burrow, the
  worker's carried corn/scythe, and the cornfield.
- A failed GLB load leaves the slot empty (runtime scaffolding still renders)
  instead of drawing a duplicate procedural model. Bump `GLB_MODEL_VERSION` in
  `render/glb/gltf.ts` whenever models are re-exported.

**Authoring the GLBs (Blender is the source of truth):** the editable master
project lives at `apps/web/assets-src/egg-tower/models.blend` — one Blender
scene per GLB, named after the output file (`coop-l1`, `worker`, ...), with
objects stored as `<scene>__<node name>` plus an `egg_tower_node` custom
property holding the real node name. Edit the scene in Blender and export all
33 GLBs with `pnpm --filter @maw/web run models:export`, then bump
`GLB_MODEL_VERSION` and run `pnpm --filter @maw/web run verify:egg-tower-models`.
The scripts drive Blender from Node (`scripts/egg-tower-model-export/`); the
Blender-side Python lives in `scripts/egg-tower-model-export/blender/`.

- `coop-l1..l3`, `barn-l1..l3`, `tower-l1..l5`, `silo-l1..l3`, `dairy-l1..l3`
- `bakery`, `stand`, `trash`, `weasel`, `corn`, `worker`
- `employee-l1..l5`, `harvester`, `customer-l1..l4`

`pnpm --filter @maw/web run models:seed` rebuilds `models.blend` from the GLBs
currently on disk (one-time bootstrap / recovery when the `.blend` is lost).
The verifier checks bounds, ground/base centering, root node, runtime node
names (`figure`, `leftArm`, `lid`, `body`, `tail`, `carry`, `milkCan`, `cow`,
`ovenGlow`, `skyscraperAntenna-1`, anchor nodes such as
`eggStack`/`coopSign`/`coopProgress`, `rawEggStack`/`cookedEggStack`/
`chimneySmoke`/`kitchenFire`/`kitchenProgress`/`kitchenZzz`/`standProgress`
and the silo `cornModel-*` cobs) and materials (`kitchenFire`, `cornModel`,
`skyscraperGlassLit`).
Anchor nodes are empty objects the runtime re-parents its dynamic children
onto; placing them in the GLB keeps those children aligned across variants
whose recentered offsets differ. The showcase loads every row's GLB variant
directly; there is no procedural model fallback.
