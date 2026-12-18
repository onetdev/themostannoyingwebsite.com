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

## Map & layout

The farm follows the blueprint and is deliberately **sparse**:

- **North**: a large cornfield (natural boundary, no fence) that extends past
  the fence so it fills the screen when the worker stands at the top edge.
- **East / West**: multi-row forest belts well outside the fence so the screen
  stays covered when the worker stands at either edge.
- **West**: barn with kitchen window and silo.
- **East**: five coop plots arranged in two columns, plus a pond with reeds and
  lily pads.
- **South**: perimeter fence, sales stall, queue stand and closed gate. Incoming
  customers walk in along the lane from the left; departing customers walk out to
  the right.
- **Purchase pads**: 9 floor pads (5 upgrades, 1 hen, 3 automation) separated
  around the yard; the 4 locked coop plots are flat ground outlines instead of
  3D shacks so nothing blocks the view.
- **Paths**: dirt walkways link the gate, market, barn window and coop plots.

The camera is a slightly zoomed, top-down follow camera locked to the worker.
The worker collides with the barn, unlocked coops, the sales stall, the queue
stand and the pond, and is clamped inside the fenced farm bounds.

## Controls

- `WASD` / arrow keys: move the worker.
- Tap / click the ground: walk to that point.
- Walking close to a station performs its interaction automatically.

## Worker loop

1. **Coops**: walking near an unlocked coop collects its laid eggs into the
   basket up to carrying capacity. Each coop lays eggs based on its number of
   hens (`layTimer += dt * hens`), capped at the coop egg capacity.
2. **Barn kitchen**: walking near the kitchen deposits carried raw eggs into the
   kitchen (up to raw capacity) and picks up cooked eggs into the basket (up to
   carrying capacity, cooked first).
3. **Queue stand**: walking near the stand deposits spare carried eggs into the
   stand (up to stand capacity). The stand sells raw/cooked eggs alongside the
   worker's basket.
4. **Sales stall**: walking near the stall or the queue stand sells to the front
   waiting customer. Cooked eggs are always sold before raw eggs. Star customers
   pay double. A served customer walks away with a spinning coin indicator; an
   impatient customer leaves angry with a red `!`.
5. **Purchase pads (in-world buying)**: upgrades, coop plots, hens and hired
   help are bought on the map, not from the side panel. Each purchase is a flat
   **ground squircle** with its upgrade type and cost printed directly on the
   floor (no floating billboards or pill tags) and a slim progress strip along
   its bottom edge. Standing on a pad moves wallet money into that purchase's
   bank at the derived `purchaseBankRate` (`$12/s + $3/s per worker level`)
   until the bank reaches the cost, then the purchase completes automatically:
   - **Coop plots 2–5** are ground outlines (no standing shack model) with their
     price printed on the floor; standing inside fills the plot bank and buys
     the coop (one hen moves in) on completion.
   - **Upgrades** (coop, worker, market, kitchen, queue) level up on completion.
   - **Hen pad** buys one hen for the next unlocked coop with space.
   - **Automation pads** unlock only once the progress requirement is met; until
     then the pad is marked locked.
     Pads are spread around their related buildings with clear gaps, and the
     farm keeps wide paths and outer fields so it stays sparse. The side panel
     only shows progress/status; it has no purchase buttons.
6. **Hens**: each unlocked coop can buy hens for `$25` up to the hen capacity.
7. **Upgrades**: 5 levels each, improving capacity, speed, laying, prices,
   customer demand/patience/spawn rates, queue size, stand capacity and cook
   speed.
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
- The queue stand is a drop-off stock that can serve customers when the worker
  is not carrying enough eggs.

## Economy & pricing

One real-world minute is compressed into one in-game day (`DAY_SECONDS = 60`).

| Item                    | Value                                                          |
| ----------------------- | -------------------------------------------------------------- |
| Raw egg                 | `$1.00` + `$0.25` per market level                             |
| Cooked egg              | `$3.00` + `$0.50` per market level + `$0.75` per kitchen level |
| Hen                     | `$25.00`                                                       |
| Feed                    | `$0.15` per hen per day                                        |
| Egg collector           | `$120` hire + `$3.00`/day wage                                 |
| Short-order cook        | `$300` hire + `$4.00`/day wage                                 |
| Market runner           | `$600` hire + `$3.00`/day wage                                 |
| Coop plots 2–5          | `$250`, `$750`, `$2,000`, `$5,000`                             |
| Starting loan           | `$25,000` with a `25%` revenue garnish                         |
| Purchase bank fill rate | `$12/s` + `$3/s` per worker level                              |

### Daily costs & negative balance

At the end of every in-game day (60 seconds) the game charges:

- **Feed**: `$0.15 × total housed hens`.
- **Wages**: sum of wage rates for all hired automation employees.

These charges are **unconditional**: the wallet may go negative to cover them
(`coins` is no longer clamped at 0). A daily charge is recorded as a **missed
payment** when the wallet cannot cover the full feed + wages due at charge time:
`feedUnpaid` is set when the wallet cannot cover feed alone, and `payrollUnpaid`
is set whenever the full daily charge is missed. Hens stop laying while feed is
unpaid, and all hired employees stop working while payroll is unpaid. The next day's charge runs again; if the wallet can cover it (e.g.
after a sale), the unpaid flags clear, the missed-payment streak resets to zero
and hens/employees resume.

### Loan repayment, negative cash & game over

- Every sale is split: `25%` of gross goes to the bank against the `$25,000`
  loan, the rest goes to the wallet.
- Floating popups above the customer show the split (`+$` wallet in green,
  `-$` garnish in red).
- Milestones are reached at `$5,000` (coop yard), `$10,000` (pond), `$17,500`
  (barn) and `$25,000` (land) paid.
- Once the loan reaches `$0`, the garnish stops and the player keeps `100%` of
  every sale.
- **Missed-payment rule**: the daily feed + wages charge can push the wallet
  negative. The **first** missed payment shows a HUD warning
  (`accounting.missedPayments = 1`) and pauses unpaid production. If the next
  daily payment is covered, the streak resets. A **second consecutive** missed
  payment ends the run (`gameOver: true`), stopping the simulation and showing a
  game-over overlay with a restart. The reset flow creates a fresh farm; the
  saved game-over state is persisted so reload shows the same outcome.

## Automation employees

Buying automation hires a physical employee who walks around the farm with eggs
instead of teleporting stock. Each employee is persisted with position, route,
carried stock and current intent. Hired employees freeze when wages are unpaid.

- **Egg collector** (`autoCollector`, `$120`, `$3/day`, capacity 2, speed 2.6):
  walks to an unlocked coop with eggs, picks up up to 2 raw eggs, then walks to
  the barn kitchen to deposit them. If the kitchen is full, it carries the
  remaining raw eggs to the queue stand instead. Covers coop→kitchen and
  coop→stand routes.
- **Short-order cook** (`autoCook`, `$300`, `$4/day`, speed 2.6): walks to the
  barn window and keeps the kitchen cooking only while physically standing at
  the window. Between batches it walks cooked eggs (up to 2 per trip) from the
  kitchen to the queue stand, then returns to the barn. Covers the kitchen→stand
  route.
- **Market runner** (`marketRunner`, `$600`, `$3/day`, capacity 2, speed 2.8):
  picks up eggs from the queue stand first, or from the kitchen when the stand
  is empty (cooked eggs first), then walks to the sales stall and sells them to
  the front waiting customer, returning for the next load.

All employees route around blocking footprints (direct when clear, otherwise via
the central walkway spine at `x = 0.6`), and their carried eggs are drawn on
their basket.

## Visual feedback

- Egg transfer events animate flying eggs for pickups/drops.
- Above-head progress bars show coop laying and kitchen cooking; full bars
  flash red.
- The kitchen shows floating `Zzz` when cooking is stopped.
- Customers show a rotating star while waiting, a spinning coin when served and
  a red `!` when angry.
- Purchase pads are **flat ground squircles** with the type and cost printed
  directly on the squircle floor and a slim progress strip along its bottom
  edge (no floating billboards or pill labels). Locked automation pads are dimmed
  and marked locked. Locked coop plots are ground outlines with floor text and a
  progress strip.
- Sale popups show the wallet/garnish split.

## Module map

- `store.ts` — local Zustand store + `persist` middleware (the only writer).
- `game/` — pure simulation with no React/WebGL imports: `config`, `economy`,
  `create-state`, `sim-tick`, `sim-customers`, `sim-sales`, `sim-employees`,
  `stations`, `actions`, `collision`, `rng`, `persistence` (parser only).
- `render/` — `scene`, `buildings`, `employees`, `stations` (ground pads),
  `customers`, `environment`, `fence`, `camera`, `egg-flights`, `egg-stack`,
  `floating-coins`, `progress`, `zzz`, materials/world helpers.
- `components/` — `EggTowerPage`, `EggTowerGame`, `GameHud`, `GameSidePanel`,
  `ResetFarmDialog`, keyboard movement hook.
