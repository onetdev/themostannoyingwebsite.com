# Egg Tower — Economy

One in-game day is **240 seconds** (`clockConfig.dayLengthSeconds = 240`, dawn → next dawn). Coop, cattle,
lamp and building cost/tier details live in [`buildings.md`](buildings.md).

## Price table

| Item                                       | Value                                                                                                                                                     |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Raw egg                                    | `$3.00`                                                                                                                                                   |
| Cooked egg                                 | `$7.00`                                                                                                                                                   |
| Bread                                      | `$14.00`                                                                                                                                                  |
| Milk                                       | `$6.00`                                                                                                                                                   |
| Cheese                                     | `$18.00`                                                                                                                                                  |
| Butter                                     | `$11.00`                                                                                                                                                  |
| Hen                                        | `$15.00` (Add hen pad, up to coop quota; coop level raises max hens 4 → 8 → 12)                                                                           |
| Hen lay interval                           | `90 s` per hen (1 egg / 1.5 in-game days; no speed upgrade)                                                                                               |
| Coop upgrade                               | `$40` base, `×1.8` per level (lvl 2–3); max hens 4 → 8 → 12, visual tier                                                                                  |
| Egg storage / Bread storage / Milk storage | `$35` tier 1, `$63` tier 2                                                                                                                                |
| Trash upgrade                              | `$65` base, `×1.8` per level (lvl 2–3); capacity 5 → 10 → 15                                                                                              |
| Well / Dog house                           | `$60` / `$80` one-time                                                                                                                                    |
| Pier / Request truck                       | `$90` / `$50` one-time (± half-day cooldown)                                                                                                              |
| Egg picker (Collector)                     | `$80` hire + `$3.00`/day wage (requires `barn.built`)                                                                                                     |
| Baker (Cook)                               | `$150` hire + `$4.00`/day wage (requires `barn.built`)                                                                                                    |
| Seller (stand carrier)                     | `$250` hire + `$3.00`/day wage                                                                                                                            |
| Trashman (trash collector)                 | `$180` hire + `$3.00`/day wage                                                                                                                            |
| Caretaker (feeder)                         | `$160` hire + `$4.00`/day wage (requires `wheatHarvested >= 12`)                                                                                          |
| Cat                                        | `$50` one-time; wage `$0`                                                                                                                                 |
| Dog                                        | `$60` one-time (requires Dog house); wage `$0`                                                                                                            |
| Milk Hand                                  | `$140` hire + `$3.00`/day wage (requires cattle area)                                                                                                     |
| Shopkeeper                                 | `$160` hire + `$3.00`/day wage (requires `eggsSold >= 10` and the barn)                                                                                   |
| Silo-wheat harvester                       | `$320` (machine, lvl 2–3; not an employee)                                                                                                                |
| Cow                                        | `$60` (Cattle area; max 4)                                                                                                                                |
| Cattle area                                | `$240`; requires barn; includes 1 cow                                                                                                                     |
| Bakery                                     | `$180`                                                                                                                                                    |
| Cold cellar                                | `$70` purchasable building                                                                                                                                |
| Trash capacity                             | 5 → 10 → 15 units; lvl 2–3 upgrades                                                                                                                       |
| Marketing campaign                         | Temporary **`60 s`** boost; expires after 60 s                                                                                                            |
| Request truck                              | `$50`; calls a truck any time; **half-day (`120 s`) cooldown**                                                                                            |
| Pond duck / Pond fish                      | `$60` / `$70` one-time (feeding costs 1 carried wheat per feed)                                                                                           |
| Lamp posts (×8)                            | Individually purchasable per post                                                                                                                         |
| Loan offers                                | Small `$1,000`/`15%`, Medium `$3,000`/`25%`, Large `$7,000`/`30%`                                                                                         |
| Egg rot time                               | `120 s` (`economyConfig.rot.eggSeconds`)                                                                                                                  |
| Data center                                | 5 strips after loan payoff, `$3,000` base, `×2` per level (`$93,000` total); `+10%` sale multiplier per strip (`1.5×` max); strips 2–5 from the block pad |
| Pickup truck prices                        | Raw `$1.10`, cooked `$1.70`; 40-egg bed, 55–80 s visits; visits empty the trash can                                                                       |
| Wheat hand-pick bar                        | `2.5 s` fill-up bar (scaled by irrigation)                                                                                                                |
| Purchase bank fill rate                    | `$12/s` flat, ramping `+0.25/s` to `2.5×`                                                                                                                 |
| Pad activation delay                       | `0.666 s` (`economyConfig.purchaseBank.dwellSeconds`)                                                                                                     |
| Max funded purchase time                   | `3 s` (`economyConfig.purchaseBank.maxCompleteSeconds`)                                                                                                   |

> All prices are base-only: no market, kitchen, worker, irrigation or guard-dog
> multipliers. The purchase bank rate is flat `$12/s`.

## Purchase banking

- Each purchase is a flat **ground squircle** with the type and remaining
  amount printed on the floor and a slim progress strip on its bottom edge.
  The worker must **stop on a pad for 666 ms** (`economyConfig.purchaseBank.dwellSeconds`)
  before the bank activates; walking off or moving resets the dwell timer and
  pauses banking.
- Once active, standing on the pad moves wallet money into that purchase's
  bank at `$12/s`, ramping
  `+0.25/s` per second of active standing up to `2.5×`. **Any purchase fully
  covered by wallet cash completes within 3 seconds**
  (`economyConfig.purchaseBank.maxCompleteSeconds`).
- Partially banked pads can be refunded from the Purchase tree action card —
  the banked cash returns to the wallet and the pad resets.
- The bank completes the purchase automatically when it reaches the cost.
- The Purchase tree and Employees drawers also expose buy buttons that pay the
  remaining cost out of the wallet (counting any banked amount) and reuse the
  same purchase completion as the map pad. Lamps have no panel entry.

## Daily costs & negative balance

At every dawn rollover (every 240 seconds of game time) the game charges the previous day's wages: the sum of
wage rates for all hired employees.

That charge is **unconditional** — the wallet may go negative to cover it
(`coins` is not clamped at 0). A daily charge that leaves the wallet negative
(`coins < 0`) counts as a **negative day** and increments the consecutive
negative streak. The shortfall is the overdue amount (`-coins`). While payroll
is unpaid, hired employees stop working; hens keep eating wheat from the silo
(or pause when it is empty). As soon as a sale brings the wallet back to zero
or positive, the overdue amount is settled instantly, the streak resets to
zero, the unpaid flag clears and staff resumes.

## Loans, repayment & game over

- The farm starts **debt-free** with `$50` cash; there is no forced starting
  loan.
- The **Loan** drawer offers three one-time loans that can be taken in any
  order and **stacked** (up to 3 per run): Small (`$1,000`, 15% garnish),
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
- **Instant repayment:** the Loan drawer has a **Repay** action per active
  loan. Pay any amount up to the wallet cash and the remaining balance
  immediately (`repayLoan`), or use the full payoff shortcut when affordable.
  Partial payments still garnish future sales until the loan reaches `$0`.
- The data-center pad stays locked until at least one taken loan is fully
  repaid and no other taken loan still has a balance.
- **Negative-day rule:** the daily wages charge can push the wallet negative
  (three consecutive negative days end the run; `economyConfig.negativeStreakDays`).
  Any sale that brings the wallet back to zero or positive immediately settles
  the overdue amount and clears the unpaid flags. If the wallet is still
  negative after the **third consecutive** daily charge, the run ends
  (`gameOver: true`): the simulation freezes, open drawers close, a game-over
  overlay explains the outcome with the days survived, and the player can start
  over. Reset creates a fresh farm; the saved game-over state is persisted so a
  reload shows the same outcome.
- `motherload`, `hesoyam` and `toobigtofail` affect these rules per
  [`gameplay.md`](gameplay.md) §Cheat codes.

## Progression goal rewards

Progression goals (see [`gameplay.md`](gameplay.md) §Progression goals) pay a
flat cash reward when the player claims the active goal in the Goals drawer.
The payout is added to the wallet and to today's income ledger
(`accounting.incomeToday`), but it is **not a sale**: unpaid loans do not
garnish it and `stats.coinsEarned` is left untouched. Once the save is marked
`cheated`, rewards are frozen permanently. Reward values live in
`game/goals.ts`.
