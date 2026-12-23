# Egg Tower — Work Board

Master board. Orchestrator owns this file. Every lane owns one shard under
`docs/work-logs/`. Read this file + the lane shard before starting or resuming
a lane, and update the shard before returning.

## Decisions locked (L00)

### Coordinate mapping

Target SVG map tiles → runtime tiles: `mapX = tx + 20.2`, `mapY = tz + 10`
(runtime `tx ∈ [-14, 14]`, `tz ∈ [-10, 23]`). Yard: map x 6.2–34.2, y 0–33.

### Cells / ids (runtime station/pad ids unless noted)

- **Buildings bought at their plot** (station on the building rect): `barn`
  (`barn-plot`, $25 plot), `chicken-area` ($20 plot, `chicken-coop` overlay
  3×3 auto-built), `cattle-area` (requires BARN; old `dairy` rename), `bakery`
  ($180 plot), `cold-cellar` ($70 plot, rot slow level 1), `datacenter`
  (block 1 bought at plot center; locked until loans paid).
- **Plot-like single purchase pads:** `well-irrigation` (tile (-6, 4), $60,
  one level; becomes a non-walkable 1×1 building once built, kind `well`).
- **Upgrade tracks (`UPGRADE_ORDER`):** `kitchen` (pad tile (-8, 14), display
  "Barn upgrade", levels 2–3; base 55, growth 1.9), `coldCellar` (pad
  (-1, 14), "Cellar capacity", 2–3; base 70, growth 1.65), `coop` (pad
  (4, 11), "Upgrade coop", 2–3; base 40, growth 1.8; drives max hens
  4 → 8 → 12 and coop visual tier), `silo` (pad (-2, 8), "Silo capacity",
  2–3; costs 27, 65), `harvester` (pad (-3, 7), "Silo-wheat harvester",
  2–3; base 320? keep old upgrade cost base 120? use cost 320 base, growth 1.7
  — see below), `trash` (pad (3, 21), "Trash upgrade", 2–3; base 65, growth
  1.8; trash capacity 5 → 10 → 15).
  `datacenter-story` (pad (-8, 9), "Datacenter story add", 2–4) stays under
  the data-center station kind (`data-center`), not UPGRADE_ORDER.
- **Removed tracks/pads:** `worker`, `market`, `irrigation`, `guardDog`,
  `bakery`, `dairy` (old upgrade tracks). Old `coop-0-quota` removed; old
  `coop-0-storage` → `egg-storage-1` (4, 9); `egg-storage-2` new at (4, 10);
  `upgrade-coop` at (4, 11); `add-hen` (`coop-0-hen`) moved to (4, 14).
- **Storage one-time pads:** `egg-storage-1` (4, 9), `egg-storage-2` (4, 10)
  require built chicken area (coop); each raises egg capacity tiers
  (6 → 12 → 18). `bread-storage-1` (2, 12), `bread-storage-2` (2, 13) require
  built bakery. `milk-storage-1` (-8, 17), `milk-storage-2` (-8, 18) require
  built cattle area. Each is a single purchase (base 35, growth 1.8 applied per
  tier index? each pad fixed price: #1 = 35, #2 = 63).
- **Automation hires:** `automation-autoCollector` (-11, 21) "Collector";
  `automation-autoCook` (-1, 17) "Baker"; `automation-marketRunner` (-7, 21)
  "Seller"; `automation-autoTrash` (4, 21) "Trashman" (moved from (3,21) to
  tile (4, 21) map 24.2,31); `automation-feeder` (0, 7) "Caretaker" (new;
  cell id `feeder`); `automation-cat` (-9, 21) "Cat" (new pad (11.2,31) → tx
  -9, tz 21). `harvester` is no longer an automation hire.
- **Lamps:** same 8 runtime positions; target map ids are 1-based permuted —
  keep runtime `lamp-0..lamp-7`, map doc renders target numbering `lamp-1..8`
  with matching rects.
- **Actions:** `sleep` (tile (-8, 12), map 12.2,22), `marketing` (-10, 21),
  `request-truck` (-1, 21) (map 19.2,31), `scythe` (`tool-scythe`, (-3, 8)),
  `dog-house` (-3, 12) one-time (spawns dog/doghouse prop; was guardDog pad),
  `cow` (13, 22) (map 33.2, 32, south-east corner; renamed from `dairy-cow`
  which was map 12.2, 28), requires cattle area. `pier` overlay at map
  24.2, 28 4×1 → tx 4, tz 18. `bushes` building at map 7.2, 20 5×1 → tx -13,
  tz 10 (non-walkable decor).
- **Trash:** `trash-can` building at (3, 22); `trash-upgrade` pad at (3, 21)
  sharing tile with new `path-trash-link` dirt 1×4 at (3, 18)–(3, 21) (joins
  `path-east-link` at tz 18, ends above the bin). No fence cut.

### Prices / wages

- Request truck: `$50`, cooldown 30 s (`HALF_DAY_SECONDS = DAY_SECONDS / 2`),
  repurchasable. Calls a truck immediately if none active.
- Pier: `$90` one-time.
- Cat: `$50` one-time, wage `$0` (decor, no payroll entry wage? keep
  AutomationState with wage 0 so firing/full-crew code stays uniform).
- Caretaker/feeder: `$160`, wage `$4/day`, requirement `wheatHarvested >= 12`.
- Trash upgrade: base 65, growth 1.8 (lvl 2 = 65, lvl 3 = 117).
- Upgrade coop: base 40, growth 1.8 (lvl 2 = 40, lvl 3 = 72).
- Storage pads: tier 1 = `$35`, tier 2 = `$63`.
- Well: `$60`. Dog house: `$80`. Cow: `$60`. Scythe: `$10`. Lamps `$40`.
  Marketing `$45`. Data center blocks `$3,000 × 2^(level-1)`.
- Bakery `$180`; cold cellar `$70`; barn `$25`; chicken area `$20`; cattle
  area `$240` (includes 1 cow); silo pre-built lvl 1; harvester base `$320`
  (one shared station: purchase lvl 1? target says purchasable lvl 2–3 —
  treat harvester pad as upgrade/progression starting at lvl 1, first purchase
  is lvl 2 at base 320, growth 1.7 → lvl 2 = 320, lvl 3 = 544).

### Economy freeze

- Base-only sale prices (no market/kitchen/worker multipliers): raw egg `$3`,
  cooked egg `$7`, bread `$14`, milk `$6`, cheese `$18`, butter `$11`.
- Purchase bank rate: flat `$12/s` (`PURCHASE_BANK_BASE_RATE`), no worker
  level term; ramp `+0.25/s` up to `2.5×`; dwell `0.666 s`; max complete 3 s.
- Employee carry capacity fixed `4`; employee speed fixed `3.4`.
- Truck prices raw `$1.10`, cooked `$1.70`; no market/kitchen/worker bonuses.
- Kitchen cooking/batch scales by `kitchen` track level only. Coop capacity
  scales by coop level + storage tiers; hen max by coop level; milk capacity
  by cattle area + milk storage tiers; bread storage by bread storage tiers.
- Weasels: no upgrade-track mitigation; base rule only (never eat last 2
  hens). Dog house is decor prop, no gameplay effect.

### Feeding

- Hens still lay while silo has wheat (automatic consumption, existing
  behavior); empty silo pauses laying and HUD warns. Cattle milk production is
  also automatic from silo feed? Docs say cows need wheat feed; make cattle
  milk production require silo wheat too (same consumption pattern, pause when
  empty). `feeder` employee is an optional hired hand that physically carries
  wheat from the silo to the animal gates (chicken gate (4, 13), cattle gate
  (-8, 16)); does not gate production — only adds visible delivery automation
  and stats/animations. (If implementation cost is high, feeder route is a
  simple silo→gate loop carrying wheat; production logic independent.)

### Sleep

- Pad visible/interactable from evening (`phase >= NIGHT_START_PHASE` 0.6,
  until morning `phase <= NIGHT_END_PHASE`? docs: appears in evening; allow
  action whenever current phase is in night window `[0.6, 0.95]` + wrap to
  0.25). Using is free: sets `elapsed` forward to next day morning (phase
  0.25) and dismisses all waiting customers (leaves angry? docs: dismisses the
  queue — remove/clear waiting queue without sale).

### Data center

- Block 1 bought at plot station `datacenter` (plot center, kind
  `data-center`) and stories 2–4 from `datacenter-story` pad (-8, 9) (kind
  `data-center-story`); both locked until loan payoff rule. (Keep existing
  `DATA_CENTER_NEXT_PAD_TILE` position = (-8,9).)

### Trash

- Bin holds 5 / 10 / 15 units; one unit = one rotten egg or one spoiled
  specialty good. A full bin rejects disposal (no negative storage). Any
  pickup-truck visit (arrival/leave) empties the bin. Stats track eggs/goods
  trashed.

### Full crew achievement

- Required employees: `autoCollector`, `autoCook`, `marketRunner`, `autoTrash`,
  `feeder`. Harvester machine and cat excluded.

### Save

- Drop legacy key/version/migrations. New key `egg-tower-save-v6`, version 6,
  fresh shape only; invalid saves fall back to initial state.
- Persist new state fields: `trash.level`, `trash.units` (or separate
  `trashUpgradeLevel`/`trashStored`), `requestTruckCooldown`, cat/feeder
  automation entries, `pierBuilt`, `wellBuilt`/`well` flag, storage pad
  purchase flags, `upgrade-coop`/`silo`/`harvester`/`trash` levels, `barn`
  kitchen level, existing fields.

### Map directions

- Runtime tile `tx` maps to map x `tx + 20.2`; `tz` → map y `tz + 10`. See
  cells above; L01 reconciles all remaining rects against
  `assets/map-correct.svg` (terrain/pavement split/grid/legend incl. full
  BOUNDARIES + CELL RULES + 28×33 legend fix).

## Lanes

| Lane           | Status              | Wave | Shard                              | Owns                                                    |
| -------------- | ------------------- | ---- | ---------------------------------- | ------------------------------------------------------- |
| L01 map        | done                | 1    | `docs/work-logs/L01-map.md`        | tile-map/spatial/fences/map doc+svg/export              |
| L02 config     | done                | 1    | `docs/work-logs/L02-config.md`     | types/config/station-registry/stations/create-state     |
| L02b stations  | done (orchestrator) | 2    | `docs/work-logs/L02b-stations.md`  | game/stations.ts completion handlers                    |
| L03 state      | done                | 2    | `docs/work-logs/L03-state.md`      | persistence/store/tests                                 |
| L04 world      | done                | 2    | `docs/work-logs/L04-world.md`      | worker/collision/day-cycle/customers/tick               |
| L05 farm       | done                | 2    | `docs/work-logs/L05-farm.md`       | farm/kitchen/rot/truck sims                             |
| L06 automation | done                | 2    | `docs/work-logs/L06-automation.md` | sim-employees + employees routes                        |
| L07 economy    | done                | 2    | `docs/work-logs/L07-economy.md`    | economy/goods/sales/bank math                           |
| L08 models     | done                | 3    | `docs/work-logs/L08-models.md`     | static render models/props/ground/fences/lamps/stations |
| L09 actors     | done                | 4    | `docs/work-logs/L09-actors.md`     | sync/scene/actors/GLB bindings/overlays                 |
| L10 GLB        | done                | 3    | `docs/work-logs/L10-glb.md`        | GLB export/verifier/showcase                            |
| L11 audio      | done                | 3    | `docs/work-logs/L11-audio.md`      | sfx definitions/render/runtime/director                 |
| L12 UI         | done                | 3    | `docs/work-logs/L12-ui.md`         | i18n/overlays/HUD/titles                                |
| L13 verify     | done                | 5    | `docs/work-logs/L13-verify.md`     | contracts/cleanup/full verification                     |
| L00 decisions  | done                | 0    | `docs/work-logs/L00-decisions.md`  | docs decisions + asset manifest                         |

## Asset / logic manifest (L00)

### Models

- Keep existing GLBs: coop-l1..l3, barn-l1..l3, tower-l1..l5, silo-l1..l3, cow, wheat, worker, employee-l1..l5, harvester, customer-l1..l4, weasel, stand, trash, bakery.
- Reuse `dairy-l1..l3` as **cattle area** models (do not rename files this pass; alias display name).
- New/reused procedural or GLB props: `bushes` (procedural or simple box mesh), `pier` (procedural plank deck over pond), `well` (procedural or station prop), `dog-house` (procedural doghouse + dog), `cat` (procedural/GLB simple cat actor), `feeder`/Caretaker (reuse `employee-l1` figure with distinct color), `sleep` (station pad only), `request-truck` (station pad only). Door/gate overlays unchanged.
- Remove/stop using: no removed GLB files; `dairy` display naming changes to cattle; no guard-dog/irrigation procedural props except well.

### Sounds (audio)

- Keep existing SFX bank.
- Add event ids: `sleep`, `request-truck`, `cat-meow` (optional), `feeder-transfer` (optional), `well-built` (optional), `trash-upgrade` (optional). Reuse `purchase-complete`/`pad` loops for new pads; add `cat` ambience if time.
- Remove: no SFX ids tied to removed market/worker upgrades unless referenced (grep `worker`/`market` events).

### Logic

- Add: cattle-area rename, bushes/pier/dog-house/well/feeder/sleep/cat/request-truck/trash-upgrade/upgrade-coop/egg-storage/bread-storage/milk-storage/capacity tracks, wheat speed/eject, lamp centre collision, sleep action, request-truck purchase+cooldown, caretaker route, cat decorative AI, trash capacity/truck empty, data-center story pad + block-1 plot pad, full-crew includes feeder.
- Remove: worker/market/irrigation/guardDog/queue tracks and pads; dairy naming; old pad ids `coop-0-quota`, `coop-0-storage`(as old names), `dairy`, `dairy-cow`, `upgrade-bakery`, `upgrade-dairy`, `upgrade-worker`, `upgrade-market`, `upgrade-irrigation`, `upgrade-guardDog`, `automation-harvester` (harvester becomes machine track/pad `silo-harvester`), legacy save migrations/key `egg-tower-save-v4`.

## Log

- 2026-12-23: L00 decisions locked; board + shards created; Wave 1 (L01, L02) launched.
- 2026-12-23: L06 done — feeder + cat routes wired into `updateEmployees`;
  harvester gated on its upgrade track; firing no longer mints stock for
  decor roles; feeder/cat render views left to L09 (partial-view guard in
  place), labels to L12.

- 2026-12-23: Waves 2–5 complete. L09 + L13 landed; full egg-tower suite 76 suites / 619 tests green, tsc clean, biome clean (5 pre-existing complexity warnings), map parity + GLB verifier green.
