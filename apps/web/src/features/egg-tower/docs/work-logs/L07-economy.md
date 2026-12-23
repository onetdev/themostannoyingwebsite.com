# L07-economy

status: done

## Done

- `game/economy/economy.ts`
  - Added `getProductSalePrice(derived, product)`: the single product → price
    mapping (raw 3, cooked 7, bread 14, milk 6, cheese 18, butter 11) read from
    `getDerivedStats` base values. `wheat`/`flour`/unknown ids are worth 0.
    There is no market/kitchen/worker term anywhere in the helper — it takes a
    `Pick<DerivedStats, …Price>` so a caller physically cannot pass a level.
  - Loan garnish (`applySaleProceeds`), data-center `+10%/block` (1.5× cap),
    `repayLoan`, payroll and loan helpers are unchanged in behaviour: partial
    fulfilment, garnish order and negative-streak clearing still work as before.
  - `roundCurrency` untouched.
- `game/sim/sim-sales.ts`
  - Removed the local `productPrice(state, …)` switch that re-derived stats per
    product; the sale total now resolves prices once per sale via
    `getProductSalePrice(getDerivedStats(state.upgrades), product)`.
  - Star customers still get `STAR_BONUS_MULTIPLIER` (2×) applied to the base
    total before `applySaleProceeds`, so the data-center multiplier and loan
    garnish still stack exactly as before. Partial fulfilment, worker-carry →
    stand fallback and the "only charge for sold units" rule are unchanged.
- Purchase banking (task 2): the bank math lives in `game/stations.ts` (owned by
  L02), which already uses the flat `derived.purchaseBankRate` (12) times
  `getPurchaseBankRampMultiplier` — no worker-level term remains in the config.
  L07 verified this contract from the economy side (flat $12/s at every upgrade
  level, ramp on top) and added coverage that banks + refunds a pad keyed by a
  new station id (`upgrade-trash`). No edit to `stations.ts` was needed or made.
- `game/economy/goods.ts`: no change required. It only takes `QueueStandState` /
  `KitchenState`; there were no stale market/level parameters left to drop.
  (Checked the module and its full git history: the helpers never accepted a
  market level, they just map product ids onto state fields.)
- Tests rewritten:
  - `game/economy/economy.test.ts`: base price table, "prices never move with
    kitchen/coldCellar/coop/silo/harvester/trash", ingredient 0-pricing, flat
    `purchaseBankRate` at every level, documented ramp, data-center multiplier,
    loan garnish (15% small, capped at remaining), negative-streak clearing, and
    a purchase-banking block that banks/refunds `upgrade-trash` (including "the
    same rate with the other tracks maxed" and snapshot purity).
  - `game/economy/goods.test.ts`: every sellable stand product, ingredient
    rejection at the stand, clamped takes, rotten tracking per product, full
    kitchen fresh/rotten matrix, wheat = 0 in the kitchen, order-line totals.
  - `game/sim/sim-sales.test.ts`: base-only prices asserted as literals (no
    longer by re-deriving from `getDerivedStats`, which would mask a
    multiplier regression), per-product specialist pricing, maxed-upgrade
    parity, star 2×, data-center 1.5×, loan garnish on a sale, plus the existing
    partial-fulfilment / patience / egg-interchange cases.

## Next

- L12 UI: nothing to consume from L07 — `getProductSalePrice` is exported from
  the `game/economy` barrel if a price label is ever needed.
- L13 verify: full egg-tower Jest still has 46 failures, all in files owned by
  other lanes (see Blockers). The failing set is byte-identical to the baseline
  taken with L07's files stashed, so L07 introduced no regressions and fixed
  none outside its own files.

## Blockers / decisions needed

- None for L07. Observations for the orchestrator:
  - Remaining egg-tower failures are other lanes' work: old station/pad ids
    (`upgrade-worker`, `tool-scythe`, `dairy-cow`, `coop-0-*`), map pad tiles,
    `UpgradeLevels` shims in UI tests, missing `cat`/`feeder` i18n +
    `requirement` optionality in `automation-list.tsx`, harvester/feeder sim
    routes, `upgradeStationId` re-export, and persistence.
  - `game/config/layout.ts` still carries `PURCHASE_BANK_RATE_PER_WORKER_LEVEL`
    (value 0, marked retired by L02). Nothing reads it any more; L13 may delete
    it when the config lane is revisited.

## Commands run + result

- `pnpm --filter @maw/web exec jest src/features/egg-tower/game/economy src/features/egg-tower/game/sim/sim-sales.test.ts --runInBand --coverage=false`
  → `Test Suites: 3 passed, 3 total` / `Tests: 37 passed, 37 total`
  (watchman prints a recrawl warning before the summary; no test impact).
- `cd apps/web && pnpm exec biome check src/features/egg-tower/game/economy src/features/egg-tower/game/sim/sim-sales.ts src/features/egg-tower/game/sim/sim-sales.test.ts`
  → `Checked 7 files in 49ms. No fixes applied.`
  (`--write` was run once earlier to apply formatter changes in 3 files.)
- `cd apps/web && pnpm exec tsc --noEmit -p tsconfig.json` → exit 1, but
  `grep -E "game/economy|sim/sim-sales"` on the output returns **0** lines: no
  type errors in L07-owned files. The remaining errors are the other lanes'
  files listed above.
- `pnpm --filter @maw/web exec jest src/features/egg-tower --runInBand --coverage=false`
  - with L07 changes: `Test Suites: 13 failed, 60 passed, 73 total` /
    `Tests: 46 failed, 545 passed, 591 total`
  - with L07 changes stashed (baseline): `Test Suites: 13 failed, 60 passed, 73 total` /
    `Tests: 46 failed, 526 passed, 572 total`
  - `diff` of the sorted failing-test-name lists: `IDENTICAL failing sets`.
    L07 added 19 passing tests and changed no failure.
- Ad-hoc sanity runs (unchanged neighbours that consume sale proceeds):
  `jest src/features/egg-tower/game/sim/sim-truck.test.ts src/features/egg-tower/game/sim/automation.test.ts`
  → `Test Suites: 2 passed, 2 total` / `Tests: 31 passed, 31 total`.

## Handoff

Economy, goods and sales are now purely base-only: prices come from
`getDerivedStats` through one `getProductSalePrice` helper, star bonus is the
only sale multiplier before loan garnish, and the purchase bank is flat `$12/s`
plus the documented ramp with refunds keyed by the new station ids. L07's three
suites pass (37 tests) and Biome/tsc are clean for the owned files. The broader
egg-tower suite still fails in other lanes' files — identical failure set before
and after this lane — so the next steps are those lanes, not economy.
