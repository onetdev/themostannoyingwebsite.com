# Egg Tower — Game Logic

A low-poly 3D egg collector tycoon mounted at `/games/egg-tower`. This README is
the single source of truth for the game's rules, economy, map, state and
automation logic.

> **Implementation status:** the farm layout, starter economy and map export
> rework is complete: the runtime farm matches the 28×33 target map, a fresh
> save starts without a chicken area until its plot is bought, saves migrate to
> schema v5, and `assets/map.svg` is generated from the runtime tile layout by
> `pnpm --filter @maw/web run map:egg-tower`.

## Changelog (v4 → current)

- **Target farm map:** the playable farm is now 28×33 tiles
  (`x ∈ [-14, 14)`, `z ∈ [-10, 23)`), matching the exported map: wheat field
  across the north, datacenter/barn/dairy on the west, chicken area and pond on
  the east, stand/truck/trash/pad row on the south. The dirt network is the
  nine authored map strips only; pads, gates and service points sit beside the
  dirt and are reached from the nearest reachable dirt cell.
- **Starter economy:** a fresh farm starts with `$50` cash and **no chicken
  area**. Buying the chicken area (`$20`) builds and unlocks the fenced 8×6
  coop yard with its 3×3 hen house, starts a flock of **2 hens and 1 egg**, and
  unlocks the coop Hen/Quota/Storage pads. The player is teleported outside the
  newly built yard.
- **Save schema v5:** saves now carry version 5. v2/v3/v4 saves migrate on
  load: an unlocked old coop becomes a built chicken area, preserving hens,
  eggs, quota/storage levels and banks. The localStorage key remains
  `egg-tower-save-v4` so existing saves still migrate into v5.
- **TypeScript map exporter:** `assets/build-map.py` is gone. The map SVG is
  rendered from the runtime tile layout and shared spatial descriptors by
  `tsx scripts/egg-tower-map-export.ts` (`map:egg-tower` write,
  `map:egg-tower:check` drift check).

## Changelog (v3 → v4)

- **Single chicken coop:** Removed coops 2–3; the farm now features **1 large
  chicken coop** with an expanded fenced free-walk yard where chickens roam
  using **pathfinding** instead of random jitter.
- **Wheat replaces corn:** All cornfield, cob, cornmeal, and cornbread mechanics
  are replaced with **wheat**, **flour**, and **bread** (used both to feed
  hens/cows and to bake bread for customers).
- **Cows & milk tracking:** Added dedicated cows in the dairy pasture that
  produce milk on measured timers; **milk production and fate are tracked** in
  `stats` and the Progress drawer alongside eggs.
- **Precise building collision boxes:** Building collision bounds are now
  **exact bounding boxes** (`ColliderBox`) to prevent noclip and do **not** need
  to align strictly to the 1×1 tile grid.
- **Purchasable lamps & darker nights:** The eight lamp posts are now
  **individually purchasable** floor pads. Nighttime ambient lighting is
  significantly darker, making lit lamps genuinely important for visibility.
- **1-day Marketing boost:** The `marketing` upgrade is now a **temporary 1-day
  (`60 s`) campaign** that expires automatically after one in-game day and can
  be re-purchased.
- **Queue upgrade removed:** The global `queue` upgrade track has been removed;
  queue capacity, spawn rate, and patience are now fixed base values.
- **Data center sale bonus:** Each built data-center block adds a `10%` sale
  multiplier, up to `1.5×` at level 5.
- **Purchase-pad refunds:** Partially funded pads can be refunded from the
  Buildings drawer, returning their banked cash to the wallet.
- **Flexible customer orders:** Orders only request goods whose producing
  building exists and can be partially fulfilled.
- **Expanded automation:** The cook mills wheat into flour, bakes bread and
  churns dairy; the stand carrier handles every fresh sellable good; the trash
  collector also clears spoiled specialty goods.

---

## State management

- Game state lives in a **local Zustand store** (`stores/egg-tower.ts`, `useEggTowerStore`).
  The 3D scene advances a transient snapshot each frame and commits it to the
  store; React components read from the store.
- Persistence is handled exclusively by Zustand's `persist` middleware using
  `createJSONStorage(() => localStorage)`. No component, scene module or game
  helper writes to `localStorage` directly. `game/persistence.ts` only provides the
  versioned `parseSavedState` sanitizer/migrator used by the store's
  `merge`/`migrate` hooks.
- The saved payload is `{ state: { game }, version: 5 }` under the legacy
  localStorage key `egg-tower-save-v4`, which is kept so existing saves load and
  migrate into the current schema. Invalid, old or hand-edited saves fall back
  to a fresh farm. The rolling stat history is packed as one baseline total plus
  per-minute increments, and older or malformed histories restart from a
  baseline at the saved counters.
- **Save migration**: progression (wallet, loans, upgrades, automation, stats,
  buildings, single coop level, cows/milk stock, kitchen/stand stock, wheat silo
  level, individual lamp purchases, active marketing timer, data-center level,
  RNG state, elapsed, cheats) is preserved, while transient world coordinates
  are re-seeded on load: the worker returns to `workerStart`, the truck resets
  to `away`, customers re-queue at the front slots, weasel raids clear,
  employees return to their homes idle and `purchaseDwell` clears. v2/v3/v4
  saves had a pre-built coop: an unlocked old coop migrates into a built chicken
  area, keeping its hens, eggs, quota/storage levels and banks, and its coop
  pads unlock with it. Legacy saves with `silo.built = false` normalize to a
  built level-1 silo, legacy `farmhand` employee entries and coops 2–3 are
  dropped on load, the removed `queue` upgrade is stripped, and `corn*` keys map
  to `wheat*` where applicable (`cornmeal`, `cornbread` and `cornHarvested`
  become `flour`, `bread` and `wheatHarvested`). Legacy saves containing the old
  single `loan` object are migrated into a taken Medium loan; lamp purchases
  default to all-unbuilt and the marketing timer to `0`.

## Map & layout

The farm layout uses a **1×1 tile grid** (`game/layout/grid.ts`,
`game/layout/tile-map.ts`) for visual authoring and dirt path placement. One
tile is exactly 1 world unit; tile `(tx, tz)` covers `[tx, tx+1) × [tz, tz+1)`
and centers at `(tx+0.5, tz+0.5)`. **Building collision boxes do not have to
align strictly to the 1×1 tile grid**—every solid structure defines its own
exact axis-aligned bounding box (`ColliderBox`, `{ minX, maxX, minZ, maxZ }`)
matching its visual mesh footprint to prevent noclip.

The playable map is 28×33 tiles: `x ∈ [-14, 14)`, `z ∈ [-10, 23)`, north at the
top (`-Z`), `+X` east, `+Z` south. The visible drawing adds decor grass on both
sides, a 1-tile customer pavement and a 2-tile vehicle road south of the fence,
and a 4-tile south grass strip (4040×4000 px at 100 px/tile). The list below
describes each zone; the authoritative tile placements live in
`game/layout/tile-map.ts`, and `assets/map.svg` is generated from them by
`pnpm --filter @maw/web run map:egg-tower` (checked with
`map:egg-tower:check`).

- **North**: a large **wheat field** (28×14 tiles) with a natural boundary (no
  perimeter fence) that extends past the playable tiles so it fills the screen
  near the top edge.
- **East / West**: multi-row forest belts well outside the fence so the screen
  stays covered when the worker stands at either edge.
- **West**: the classic red barn is a **purchasable plot** at the start of the
  game (flat outline + floor label + bank, like locked barn plots); buying it
  builds the barn with its grey gable roof, white X-braced double doors, loft
  door, cupola and weathervane, hay bales, barrel, chimney with animated smoke
  and a striped kitchen window awning. The **wheat silo** starts pre-built at
  level 1 on its own plot next to the main spine (banded cylinder with ladder)
  and stores harvested wheat sheaves; its 1×1 pad upgrades it to levels 2–3. A
  **bakery** annex (`FARM_LAYOUT.bakery`, stone walls, oven and smoking chimney)
  sits beside the cold cellar, and a **dairy pasture** (fenced 5×4 grass yard
  with a barn-side door, **cows** that produce milk, and milk cans) stands just
  south of the barn; both are optional buildings unlocked through their own pads.
- **Wheat field**: the northern field is made of harvestable wheat clumps on
  two tile rows (`z` tiles -10 and -9, x tiles -8..8, one clump per tile center)
  beside the wheat-field action point on the authored dirt. Without a scythe the
  worker can still **hand-pick** a mature clump by standing beside it for
  `WHEAT_HAND_PICK_SECONDS = 2.5` s (shown with a **fill-up progress bar**
  above the clump/worker that resets if the worker walks away), yielding one
  sheaf before it regrows. Buying the **scythe** (available from the start,
  next to the silo upgrade pad) keeps the instant cut: walking through mature
  wheat yields two sheaves per clump. Sheaves stack on the worker's head and
  the clump regrows over time. The wheat field renders as an `InstancedMesh` so
  cutting/regrowing is cheap. The buyable **harvester** delivers wheat into the
  silo too once a scythe and silo exist.
- **East (chicken area & single large coop)**: the **chicken area** is an 8×6
  fenced yard bought from its plot for `$20`. Buying it builds the 3×3 hen
  house in the yard's north-west corner, starts the flock with **2 hens and 1
  egg**, unlocks the coop Hen/Quota/Storage pads on the yard's west edge, and
  teleports the player outside the yard. A fenced pond (`FARM_LAYOUT.pond = 8 × 6`
  tiles) with reeds, lily pads and a duck sits south of the yard. The coop has a
  raised plank hen house on stilts, pitched wooden roof, open hatch, ramp, nest
  boxes and water trough, and chickens roam the yard freely using **grid/nav
  pathfinding** around the hen house, trough, nest boxes, and yard fence. The
  coop has a `Coop` sign and an egg crate, and **three visual tiers** driven by
  its Quota level: tier 1 is the base coop, tier 2 adds a second nest box,
  dormer window and feed barrel, and tier 3 adds a side extension, weathervane
  and flower boxes. The barn kitchen also has three visual tiers driven by its
  kitchen level (base barn, side wing with loft window and extra hay, then a
  grander portico/trim/pennant finish).
- **South**: perimeter fence with a 2-tile truck gate and a stand opening, a
  single sales stand, a closed gate, a 1-tile customer pavement between the
  fence and the road, and a two-lane customer road with curbs, dashed centre
  line and lane arrows below it. Incoming customers walk in from the left along
  the pavement; departing customers walk out to the right. Roadside trees are
  skipped inside the pavement/road corridor so none grow on or overhang the
  paving. The timber stand with a
  cream-and-tan striped awning, stacked egg crates, bowls and chalkboard price
  sign sits behind the queue and serves customers from its own stock. Random
  cars drive both ways along the road.
- **Purchase pads**: compact floor pads for the 3 base global upgrades
  (worker, market, kitchen — **no queue upgrade**), 5 persistent upgrade tracks
  (cold cellar, irrigation, guard dog, bakery oven, dairy churn), the **1-day
  marketing campaign** pad, **8 individual lamp post pads**, the automation
  hires (4 classic humanoid helpers + the **harvester** machine), the
  **barn plot**, the **silo upgrade pad** (beside the spine, upgrading the
  pre-built silo to levels 2–3), the **scythe** tool (directly next to the silo
  upgrade pad), the **bakery** (beside the cold cellar), the **dairy pasture**
  and **cow** pads (west of the dairy yard), three pads on the west edge of
  the chicken yard (Hen, Quota and Storage — unlocked with the chicken area),
  the **chicken area** plot itself, and a post-loan data-center pad. Locked
  plots (barn, bakery, dairy, chicken area) are flat ground outlines instead of
  3D buildings so nothing blocks the view; the silo is never locked on a new or
  migrated farm (legacy saves with `silo.built = false` normalize to a built
  level-1 silo on load).
  Buying a new upgrade track adds a small physical prop at its tile (cold
  cellar hatch, irrigation pump/trough, doghouse + dog, billboard, bakery oven,
  dairy churn); the props are render-only.
  The cook hire pad sits beside the kitchen upgrade near the barn and the trash
  collector pad sits near the trash bin in the south-east corner
  (`FARM_LAYOUT.trash`), a metal bin with a tilted lid and ribs that blocks
  movement.
- **Fence opening**: the south perimeter fence has an opening at the sales
  stand as well as at the truck gate, so customers are not served through
  rails. The chicken yard and dairy pasture each have one 1×1 player-only gate.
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
  south 2-tile gate (gate leaves swing outward) to its parking spot at
  `PICKUP_TRUCK_ARRIVAL_POINT` (cab facing the road). **The truck is solid**:
  its exact bounding box is in `getActiveObstacles` while arriving, parked,
  loading, or leaving.
  - **Role**: acts as a **fast bulk-clearing valve** when your coop or kitchen
    is backed up, stand capacity is full, or eggs are about to rot before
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
- **Individually purchasable lamp posts & darker nights**: eight lamp posts
  (`LAMP_POSTS`) line the widened gate, walkways and yard edges. Each lamp
  starts **unbuilt** as a compact purchase pad (`lamps[i]`). Buying a lamp
  erects the post and lights that zone after dark. At night the sky, ambient
  and hemisphere fill drop **significantly darker** than v2 so unlit areas are
  dim and **lit lamp posts matter for visibility**. Lit lantern heads glow warm
  with an additive halo and a warm point light pool that fades with
  `getNightness`.
- **Ground textures**: the grass and dirt path network are baked into one
  seeded procedural canvas texture (`render/models/ground-textures.ts`) with
  mottled patches, blade strokes and pebbles, painted as a single clipped union
  of world-anchored patches so paths never z-fight or restart their tiling at
  seams. The bake is 4K where the GPU allows and 2K on smaller hardware.
  Live-only (not embedded in exported GLBs).
- **Paths**: dirt walkways are the nine authored map strips (`TILE_PATH_SEGMENTS` /
  `TILE_PATH_RECTS`, painted into the baked ground by
  `render/models/ground-textures.ts`) forming one connected network. Pads,
  gates and service points sit beside the dirt (including the coop front, trash
  bin, dairy gate and the south-west pad row) and are served from the nearest
  reachable dirt cell instead of growing extra path tiles. Employees **only
  walk on dirt**: routes are planned with A* over a dirt-only grid that avoids
  active building collision boxes, simplified with line-of-sight checks that
  keep each segment on the dirt network (crossing shared tile seams is allowed,
  never cutting across grass), with both route endpoints snapped to the nearest
  reachable dirt cell. A finished route to a snapped service point counts as
  arrival, so strict-radius roles (trash collector, market runner, cook) do not
  stall short of it. Idle employees stay where they are (no walking home). The
  `redpill` overlay draws employee paths with joined corner segments; unit tests
  check patch connectivity and dirt-only routes.

The camera is a slightly zoomed, top-down follow camera locked to the worker.
A **day-night cycle** runs every 120 seconds (`DAY_NIGHT_CYCLE_SECONDS`):
sky color, sun direction, ambient light and a warm dusk tint shift from daytime
through sunset to a **deep, dark night** and back, derived from `elapsed` with
no saved state. The night window is the **midnight core**, phase `0.6–0.95`
(`NIGHT_START_PHASE`/`NIGHT_END_PHASE` in `game/sim/day-cycle.ts`), though the
clock can be pinned to midnight or noon with the `whatwedointheshadows` /
`itshighnoon` cheats. The HUD shows a day/night widget (sun/moon icon, phase
label, day number and cycle progress).
Gameplay rules tied to the cycle:

- **Weasels only raid at night**: no new weasels spawn during the day, and any
  weasel still digging its way out retreats at dawn.
- **No new customers at night**: customer spawning pauses after dark, while
  customers already in the queue stay in line and keep their normal patience.
- **GUI**: all farm info lives inside the game frame. A compact HUD shows cash,
  loan, queue, carrying (eggs, wheat, milk) and day/night with hover tooltips;
  an icon rail toggles slide-over drawers (loans, farm buildings — coop, dairy,
  upgrades, lamps and data center —, staff, progress and help), a fullscreen
  toggle (`F` also toggles fullscreen on the game frame) and the reset button.
  The progress drawer shows a rolling one-hour **egg & milk production chart**
  (cumulative laid / collected / cooked / sold and **milk produced / collected /
  churned / sold**, sampled once per simulated minute), an egg funnel bar chart
  (laid → collected → cooked → sold, scaled to eggs laid), an egg-fate stacked
  bar (sold / cooked / spoiled), **milk production stat tiles**, and stat tiles
  for customers served, rotten, trashed and exploded customers. There is no
  external side panel. The frame follows the window aspect ratio clamped
  between 4:5 (portrait phones) and 16:9 (ultrawide), and is fitted to both the
  content container width and the visible viewport height below the frame's
  offset. Browser fullscreen fills the viewport (`h-dvh w-screen`). On this page
  the public header scrolls with the page (not sticky), and while the WebGL
  scene is mounted the decorative public backdrop and header scroll scrim fade
  out and unmount (fading back in once the scene unmounts) via the runtime
  resource contract (`runtime:resource-active` / `runtime:resource-inactive`
  with `{ name: 'egg-tower', allocationPriority: 'high' }`).
- **Collision & anti-noclip**: the worker collides with the sales stand, the
  5×3 pond, the trash bin, the pickup truck (whenever on the farm), and any
  building **once it actually exists** (the built barn, the coop house, the
  pre-built level-1 silo, dairy, bakery and at least one data-center block).
  **Building collision boxes are exact mesh-aligned `ColliderBox`es and do not
  need to snap to the 1×1 tile grid**, preventing noclip around angled roofs,
  porticos, or offset props. Unpurchased plots stay walkable flat ground. The
  worker is clamped inside the fenced tile bounds inset by
  `WORKER_FENCE_CLEARANCE` (`0.35`, matching the worker radius), so its body
  never overlaps the perimeter fence rails — for WASD movement, click targets,
  pathfinding and collision push-out.

## Controls

- `WASD` / arrow keys: move the worker.
- Tap / click the ground: walk to that point (A* pathfinds around building
  collision boxes inside the farm bounds).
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
- `redpill` — toggles the debug overlay: walkable farm bounds, the 1×1 tile
  grid, exact building collision boxes filled with red diagonal hatching,
  purchase pad boxes, worker footprint, AI/chicken pathfinding target points,
  employee/weasel pathway lines and a live FPS readout in the canvas corner.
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
  dialog: every building, level variant, worker, helper, customer, weasel, cow
  and wheat model spinning in place on a grid (`Object | Lv 1..5`). Only three
  rows are visible at a time; `W`/`S`, the mouse wheel or a swipe scrolls
  smoothly through all rows. `Esc` or the close button returns to the game. It
  never modifies game state and never marks the save as cheated.

Gameplay cheats permanently mark the save as `cheated`, which disqualifies it
from all five Egg Tower achievements (already-earned achievements stay earned).
The viewer-only showcase command is exempt.

## Worker loop

1. **Chicken coop**: walking near the coop collects its laid eggs into the
   basket up to carrying capacity. Each hen lays eggs based on the fixed
   interval (`90 s` per hen while fed wheat from the silo), capped at the coop
   egg capacity.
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
4. **Purchase pads (in-world buying)**: upgrades, lamps, hens, cows, and hired
   help are bought on the map, not from the overlay drawers. Each purchase is a
   flat **ground squircle** with its upgrade type and **remaining amount**
   printed directly on the floor (no floating billboards or pill tags) and a
   slim progress strip along its bottom edge. Pad titles and the `Locked` note
   are localized through the scene's `resolveStationTitle` hook. The worker
   must **stop on a pad for 666 ms** (`PURCHASE_DWELL_SECONDS = 0.666`) before
   its bank activates; walking off or moving resets the dwell timer and pauses
   banking. Once active, standing on the pad moves wallet money into that
   purchase's bank at the derived `purchaseBankRate`
   (`$12/s + $3/s per worker level`), ramping by
   `PURCHASE_BANK_RAMP_PER_SECOND = 0.25` per second of active standing up to
   `PURCHASE_BANK_RAMP_MAX_MULTIPLIER = 2.5×`. **Any purchase fully covered by
   wallet cash completes within 3 seconds** (`PURCHASE_MAX_COMPLETE_SECONDS = 3`).
   Partially banked pads can be refunded from the Buildings drawer; the banked
   cash returns to the wallet and the pad resets. The bank completes the purchase
   automatically when it reaches the cost:
   - **Upgrades** (worker, market, kitchen) level up on completion; worker and
     market have 5 levels, the barn kitchen has 3 levels. (**No queue upgrade.**)
   - **Marketing campaign (1-day boost)**: activates a **1-day (`60 s`)**
     marketing buff that raises star customer chance and order size; when the
     timer expires (`marketingRemaining <= 0`) the boost ends and the pad
     becomes purchasable again.
   - **Lamp pads (8 individual lamps)**: each lamp post has its own ground pad;
     buying it installs that lamp so it lights up at night.
   - **Hen pad**: buys one hen into the single coop up to its quota.
   - **Quota pad** (3 levels): raises the coop's maximum hens and its visual
     model tier.
   - **Storage pad** (3 levels): raises the coop's egg capacity.
   - **Automation pads**: unlock only once the progress requirement is met;
     until then the pad is marked locked.
5. **Rotten eggs & trash**: eggs have a freshness timer of `EGG_ROT_SECONDS =
   120` seconds (~2 game days). One fresh egg per stock turns rotten every 120s
   in the coop (`eggs` + `rotten`), in the kitchen (`raw`/`cooked` +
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
6. **Hens, free-roam pathfinding & weasels**: the 8×6 chicken yard opens three
   pads on its west edge once the chicken area is built: **Hen** (`$15`),
   **Quota** (`$40` base, `×1.8`/level, 3 levels; max hens `4 → 8 → 12`), and
   **Storage** (`$35` base, `×1.8`/level, 3 levels; eggs `6 → 12 → 18`). There
   is **no coop laying-speed upgrade**—the laying interval is fixed at **1 egg
   per 1.5 in-game days (`LAY_INTERVAL_SECONDS = 90` s per hen)** while fed
   wheat from the silo. Chickens roam the 8×6 fenced yard using **pathfinding**
   to navigate cleanly around the hen house stilts, ramp, nest boxes, trough,
   and fence; the 1×1 west gate is player-only. Weasels never eat the last two
   hens. Every 25–50 seconds at night (first raid after 30 seconds, max two
   active) a weasel burrows up (`WEASEL_DIG_SECONDS = 1.1`), grabs a hen
   (`WEASEL_GRAB_SECONDS = 0.9`), and retreats (`WEASEL_RETREAT_SECONDS = 0.8`),
   incrementing `chickensLost`.
7. **Upgrades**: worker and market have 5 levels; kitchen and the persistent
   later tracks (cold cellar, irrigation, guard dog, bakery oven, dairy churn)
   have 3 levels. (**Queue upgrade is removed.**)
   - **Cold cellar** slows rot everywhere by 15% per level (down to 40% of the
     base rate).
   - **Irrigation** shortens wheat regrowth and hand-pick hold time while
     multiplying scythe and hand-pick wheat yield by +1 per level.
   - **Guard dog** lengthens weasel raid intervals and protects one extra hen
     per level.
   - **Marketing (1-day temporary campaign)** raises star customer chance and
     order size for `DAY_SECONDS` (`60 s`), then expires automatically.
   - **Bakery/dairy** upgrades bake/churn faster and in larger batches.
8. **Automation employees**: see below.

## Customer queue

- Customers arrive on a deterministic PRNG schedule (`customerSpawnMin` /
  `customerSpawnMax` — fixed base values; **queue upgrade removed**) while
  below the fixed queue capacity.
- New customers walk from the west lane to the next free queue slot, then wait
  at the counter in first-come-first-served order.
- Each customer has a demand and a patience meter (rendered as a small
  **countdown bar** draining 100% → 0% inside or beneath the order bubble).
  Only waiting customers lose patience; anger rises by `dt / patience`. At
  anger `1` they leave angry.
- Served customers and angry customers walk east toward the exit and are
  removed once they reach it.
- Star customers (`starChance`, boosted during an active 1-day **marketing**
  campaign) pay `2×` the sale value.
- **Orders**: customers only request goods whose producing building exists
  (eggs always; bakery goods once the bakery is built; milk/cheese/butter once
  dairy is built). Orders may be **partially fulfilled**: matching fresh items
  sell and the rest of the order stays open until filled or patience runs out.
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

| Item                     | Value                                                                                                                 |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Raw egg                  | `$3.00` + `$1.50` per market level                                                                                    |
| Cooked egg               | `$7.00` + `$2.00` per market level + `$4.00` per kitchen level                                                        |
| Bread                    | `$14.00` + `$3.00` per market level                                                                                   |
| Milk                     | `$6.00` + `$1.50` per market level                                                                                    |
| Cheese                   | `$18.00` + `$4.00` per market level                                                                                   |
| Butter                   | `$11.00` + `$2.50` per market level                                                                                   |
| Hen                      | `$15.00` (coop Hen pad, up to coop Quota capacity)                                                                    |
| Hen lay interval         | `90 s` per hen (1 egg / 1.5 in-game days; no speed upgrade)                                                           |
| Egg picker               | `$80` hire + `$3.00`/day wage (requires `barn.built`)                                                                 |
| Cook                     | `$150` hire + `$4.00`/day wage (requires `barn.built`)                                                                |
| Stand carrier            | `$250` hire + `$3.00`/day wage                                                                                        |
| Trash collector          | `$180` hire + `$3.00`/day wage                                                                                        |
| Harvester                | `$320` hire + `$4.00`/day wage (wheat-only tracked machine)                                                           |
| Coop Quota upgrade       | `$40` base, `×1.8` per level (3 levels; max hens 4→8→12)                                                              |
| Coop Storage upgrade     | `$35` base, `×1.8` per level (3 levels; eggs 6→12→18)                                                                 |
| Cow                      | `$60` (dairy pasture; max 4 cows)                                                                                     |
| Dairy pasture            | `$240` (includes 1 cow)                                                                                               |
| Bakery                   | `$180`                                                                                                                |
| Marketing campaign       | Temporary **1-day (`60 s`)** boost; expires after 1 day                                                               |
| Lamp posts (×8)          | Individually purchasable per post                                                                                     |
| Loan offers              | Small `$1,000`/`15%`, Medium `$3,000`/`25%`, Large `$7,000`/`30%`                                                     |
| Egg rot time             | `120 s` (`EGG_ROT_SECONDS`)                                                                                           |
| Data center              | 5 blocks after loan payoff, `$3,000` base, `×2` per level ($93k total); `+10%` sale multiplier per block (`1.5×` max) |
| Pickup truck prices      | Raw `$1.10`, cooked `$1.70` (+ upgrades); 40-egg bed, 55–80 s visits                                                  |
| Wheat hand-pick bar      | `2.5 s` fill-up bar (scaled by irrigation)                                                                            |
| Truck departure bar      | `100% → 0%` drain bar over `PICKUP_TRUCK_MAX_WAIT_SECONDS`                                                            |
| Purchase bank fill rate  | `$12/s` + `$3/s` per worker level, ramping `+0.25/s` to `2.5×`                                                        |
| Pad activation delay     | `0.666 s` (`PURCHASE_DWELL_SECONDS`)                                                                                  |
| Max funded purchase time | `3 s` (`PURCHASE_MAX_COMPLETE_SECONDS`)                                                                               |

### Daily costs & negative balance

At the end of every in-game day (60 seconds) the game charges:

- **Wages**: sum of wage rates for all hired automation employees.

This charge is **unconditional**: the wallet may go negative to cover it
(`coins` is not clamped at 0). A daily charge that leaves the wallet negative
(`coins < 0`) counts as a **negative day** and increments the consecutive
negative streak. The shortfall is the overdue amount (`-coins`). While payroll
is unpaid all hired employees stop working; hens keep eating wheat from the
silo (or pause when it is empty). As soon as a sale brings the wallet back to
zero or positive, the overdue amount is settled instantly, the streak resets to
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
  repaid and no other taken loan still has a balance.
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

## Wheat, silo, feeding, cows & bread

- **Starter farm**: a new farm starts with **$50** cash and **no chicken area**
  (the `$20` chicken area plot builds the 8×6 yard, coop house and flock of 2
  hens + 1 egg), a **pre-built level-1 wheat silo**, the **scythe** pad (`$10`)
  available from the very start, and **no barn** — the barn plot (`$25`) is a
  starter purchase. The starter cash covers the chicken area and barn plot (or
  the barn plot and scythe); the silo upgrade (`$27` for level 2) comes from the
  first profits, so the wheat→silo→feed loop is affordable debt-free. The silo
  pad only upgrades the pre-built silo to levels 2–3. All **8 lamp posts** start
  unbuilt on their own pads. The bakery and dairy remain optional later
  purchases on their pads. Existing saves whose silo was unbuilt normalize to
  a built level-1 silo on load.
- **Scythe**: purchasable one-time tool pad next to the silo upgrade pad.
  Without it the worker can hand-pick one wheat sheaf per
  `WHEAT_HAND_PICK_SECONDS = 2.5` s hold (with a fill-up progress bar). With it
  the worker carries a scythe and walking through mature wheat instantly cuts
  the clump for two sheaves that stack on the worker's head and count toward
  carry capacity. Manual hand-picking works even when the wallet is negative.
- **Wheat silo**: pre-built at level 1 on a fresh farm with capacity tiers 2–3
  bought from its 1×1 pad. Walking near it deposits carried wheat sheaves;
  clumps regrow over time.
- **Feeding animals & people**: hens only lay while fed **wheat** from the
  silo. Laying consumes wheat per laying hen over time (a coop that is already
  full does not eat); with no silo or an empty silo, laying pauses and the HUD
  warns `No wheat — hens are not laying`. There is no cash feed cost: wages are
  the only daily charge (the three-day negative balance rule remains). Wheat is
  also milled into **flour** and baked into **bread** for customers.
- **Goods**: `rawEgg`, `cookedEgg`, `wheat`, `flour`, `bread`, `milk`,
  `cheese` and `butter` share a generic stock model across barn, silo, stand,
  worker and employee carry.
- **Bakery**: purchasable barn add-on. Once built, the barn mills silo wheat
  into `flour` and bakes `flour + rawEgg` into `bread`; customers can order
  bread and its price scales with market level.
- **Dairy pasture & cows**: purchasable plot with cows and milk cans. Cows
  produce milk over time up to pasture capacity (each cow contributes to milk
  output, tracked in `stats.milkProduced`, `stats.milkCollected`,
  `stats.milkChurned`, and `stats.milkSold`). The **worker** collects milk cans
  manually and carries them to the barn, where milk is churned into `cheese`
  and `butter`. Customers can order milk, cheese, and butter once dairy is
  built.

## Automation employees

Buying automation hires a physical employee who walks around the farm with eggs
instead of teleporting stock. Carried stock is persisted; on load employees are
re-seeded at their home idle and re-plan their routes each tick. Hired
employees freeze when wages are unpaid.

Hired help consists of **four classic humanoid helpers** plus **one tracked
machine** (`harvester`), for five total automation pads (`farmhand` has been
removed; legacy saves drop any `farmhand` entry on load):

- **Egg picker** (`autoCollector`, `$80`, `$3/day`, requires `barn.built`,
  capacity `4+2×(worker−1)`): walks to the coop when eggs are waiting, picks up
  raw eggs, and carries them to the barn kitchen. Covers the coop→barn route only.
- **Cook** (`autoCook`, `$150`, `$4/day`, requires `barn.built`): stays at the
  barn window and keeps the kitchen of the barn running: cooks raw eggs,
  mills wheat into flour, bakes flour + rawEgg into bread, and churns milk into
  cheese and butter whenever those buildings unlock.
- **Stand carrier** (`marketRunner`, `$250`, `$3/day`, capacity
  `4+2×(worker−1)`): carries every fresh sellable good (`cookedEgg`, `bread`,
  `cheese`, `butter`, `milk`, `rawEgg`) from the barn kitchen to the sales
  stand, then returns to the barn. The stand only sells when the worker is
  nearby or this paid carrier is physically at the stand. If the stand is full,
  the carrier waits there with an empty path and retries the deposit until
  space opens.
- **Trash collector** (`autoTrash`, `$180`, `$3/day`, requirement `eggsLaid >=
  20`, capacity as other pickers): roams to the coop, kitchen or stand with
  rotten goods, picks up the rotten eggs and spoiled specialty goods and dumps
  them at the trash bin (`collect-rotten` → `deliver-trash`), then idles beside
  the bin.
- **Harvester** (`harvester`, `$320`, `$4/day`, requirement `wheatHarvested >=
  12`, capacity `base + 8`, 15% faster): a tracked machine that drives out to
  every ripe wheat clump, reaps it, carries the load to the silo and repeats
  until no mature clumps remain, then idles. It does not collect milk (milk
  collection from the dairy pasture is manual for the player). A full silo
  keeps it standing still in place until room opens.

Employees **only walk on dirt paths** (A* over the shared path grid restricted
to dirt patches and clear of active building collision boxes; line-of-sight
simplification stays on dirt; legacy off-path positions walk to the nearest
dirt). When idle they **stand still** — they do not walk home and their walk
animation stops. Their carried goods balance in a stack on top of their heads.
A hired employee can be **fired** from the Staff drawer: firing is free (no
refund), removes their wage, returns carried fresh goods to stock, sends
carried rotten goods to the trash, and resets the employee beside their home
without walking away; the map pad becomes purchasable again while the
requirement is still met.

## Visual feedback

- Egg and milk transfer events animate flying items for pickups/drops.
- **Standardized world progress bars** share one visual convention (`mode: 'fill' | 'drain'`):
  - **Fill-up bars (0% → 100%):** action and production timers/counts.
    - **Wheat hand-picking:** slim bar above the clump/worker filling over
      `WHEAT_HAND_PICK_SECONDS` (`2.5 s`, scaled by irrigation); resets
      immediately if the worker walks away.
    - **Coop laying, cow milking & kitchen cooking:** above-head fill bars;
      full bars flash red.
    - **Pickup truck load capacity:** `loaded / 40` fill bar above the truck bed.
    - **Purchase pads:** bottom-edge strip filling after the `666 ms` dwell.
  - **Countdown bars (100% → 0%):** expiration and departure timers.
    - **Pickup truck departure timer:** slim bar stacked directly beneath the
      load bar draining from 100% to 0% over `PICKUP_TRUCK_MAX_WAIT_SECONDS`,
      shifting green → amber → red in the final 25% so players can judge
      whether to sprint over.
    - **Customer patience:** small drain bar inside or beneath the order bubble
      so impending anger is readable before a customer leaves.
    - **Marketing campaign:** HUD/pad countdown showing remaining time in the
      1-day (`60 s`) window.
- Barn smoke puffs rise from the chimney while the kitchen is cooking.
- The barn kitchen shelf and the coop hold wooden crates: eggs fill a 2x2 base
  layer and additional eggs stack upward. The kitchen shows floating `Zzz` when
  cooking is stopped.
- Order bubbles draw a count plus product pictogram per pending line (raw egg,
  cooked egg, bread, milk, cheese, butter) from `render/actors/order-bubble.ts`
  instead of product names, so they stay readable in any locale.
- Customers show a rotating star while waiting, an **order bubble** above their
  head with the products they want, a spinning coin when served and a red `!`
  when angry.
- Carried wheat sheaves (and milk cans) stack on the worker's head like eggs. The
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
- The HUD shows carried wheat/milk, silo stock, active marketing countdown, and
  a `No wheat — hens are not laying` warning; the front-customer badge shows the
  current order.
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
  pads are dimmed and marked locked. Locked barn, bakery and dairy plots are
  ground outlines with floor text and a progress strip.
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
  grid, exact off-grid `ColliderBox` definitions, and dirt path network;
  `economy/` holds money/loans and goods stock helpers; `sim/` holds the
  simulation tick and its subsystems (worker, kitchen, farm, cows/milk, rot,
  customers, sales, employees, truck, weasels, chicken pathfinding, collision,
  day cycle); `persistence.ts` is the save parser;
  `station-registry.ts`/`stations.ts` define purchase pads and banking.
  Tests cover simulation, pacing (`pacing.test.ts`), map layout
  (`map-layout.test.ts`) and content contracts (`contracts.test.ts`).
- `render/` — three.js scene and views: `scene.ts` and `sync.ts`; `core/`
  (world, materials, geometry, textures, camera, day/night, layouts, sprites);
  `glb/` (GLB loader, mount swapping, state-driven bindings); `models/`
  (buildings, wheat, datacenter, lamps, truck, ground textures, coop tiers,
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
  loops and the data-center hum loop. `preloadAudio()` installs the buffers via
  `setPreloaded()` and `play()` replays them through native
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
(`SHOWCASE_ROWS`, 15 rows), loads every variant's authored GLB directly,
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

- **GLB-backed:** coop (`coop-l1..l3`), barn (`barn-l1..l3`),
  `tower-l1..l5`, silo (`silo-l1..l3`), dairy (`dairy-l1..l3`), `bakery`,
  `stand`, `trash`, `worker`, `employee-l1..l5` per role, `harvester`,
  `customer-l1..l4` by `colorIndex`, `weasel`, `cow`, and `wheat`.
- **Runtime scaffolding in TS:** chickens, egg stacks, progress bars, smoke
  puffs, zzz, the coop sign sprite, customer marks, the weasel burrow, the
  worker's carried wheat/scythe, and the wheat field.
- A failed GLB load leaves the slot empty (runtime scaffolding still renders)
  instead of drawing a duplicate procedural model. Bump `GLB_MODEL_VERSION` in
  `render/glb/gltf.ts` whenever models are re-exported.

**Authoring the GLBs (Blender is the source of truth):** the editable master
project lives at `apps/web/assets-src/egg-tower/models.blend` — one Blender
scene per GLB, named after the output file (`coop-l1`, `worker`, ...), with
objects stored as `<scene>__<node name>` plus an `egg_tower_node` custom
property holding the real node name. Edit the scene in Blender and export all
34 GLBs with `pnpm --filter @maw/web run models:export`, then bump
`GLB_MODEL_VERSION` and run `pnpm --filter @maw/web run verify:egg-tower-models`.
The scripts drive Blender from Node (`scripts/egg-tower-model-export/`); the
Blender-side Python lives in `scripts/egg-tower-model-export/blender/`.

- `coop-l1..l3`, `barn-l1..l3`, `tower-l1..l5`, `silo-l1..l3`, `dairy-l1..l3`
- `bakery`, `stand`, `trash`, `weasel`, `cow`, `wheat`, `worker`
- `employee-l1..l5`, `harvester`, `customer-l1..l4`

`pnpm --filter @maw/web run models:seed` rebuilds `models.blend` from the GLBs
currently on disk (one-time bootstrap / recovery when the `.blend` is lost).
The verifier checks bounds, ground/base centering, root node, runtime node
names (`figure`, `leftArm`, `lid`, `body`, `tail`, `carry`, `milkCan`, `cow`,
`ovenGlow`, `skyscraperAntenna-1`, anchor nodes such as
`eggStack`/`coopSign`/`coopProgress`, `rawEggStack`/`cookedEggStack`/
`chimneySmoke`/`kitchenFire`/`kitchenProgress`/`kitchenZzz`/`standProgress`
and the silo `wheatModel-*` sheaves) and materials (`kitchenFire`, `wheatModel`,
`skyscraperGlassLit`).
Anchor nodes are empty objects the runtime re-parents its dynamic children
onto; placing them in the GLB keeps those children aligned across variants
whose recentered offsets differ. The showcase loads every row's GLB variant
directly; there is no procedural model fallback.
