# Egg Tower — Working changelog

Checklist for the current map + content pass. Docs describe the desired state;
implementation hasn't started yet. Tick items off as work lands.

## Docs (done)

- [x] Split the old monolith README into a brief `README.md` plus `docs/`
      (`gameplay`, `map`, `buildings`, `economy`, `automation`, `state`, `ui`,
      `architecture`, `changelog`).
- [x] Remove legacy/migration wording — this branch is new.
- [x] Deduplicate: purchase mechanics live in `economy.md`; upfront-building
      effects live in `buildings.md`; role duties live in `automation.md`;
      prices in `economy.md`; UI/feedback in `ui.md`.
- [x] Filter the old removed list out of prose; removed content is tracked
      only in this changelog.

## Map cells to add

- [ ] `bushes` 5×1 at (7.2, 20) — building, non-walkable decor.
- [ ] `pier` 4×1 overlay at (24.2, 28) — purchasable, walkable only while
      built (1 bank tile + 3 pond tiles).
- [ ] `feeder` (`caretaker` pad) at (20.2, 17) — purchase pad, employee,
      one-time.
- [ ] `sleep` pad at (12.2, 22) — action, skips the night, evening-only.
- [ ] `cat` pad at (11.2, 31) — purchase pad, employee, one-time (decorative
      roaming cat).
- [ ] `request-truck` pad at (19.2, 31) — purchase pad, cooldown, repurchasable.
- [ ] `datacenter-story` pad at (12.2, 19) — purchasable, lvl 2–4.
- [ ] `well-irrigation` as a purchasable **building**, non-walkable, one level
      only, at (14.2, 14).
- [ ] `silo-harvester` at (17.2, 17) — purchasable, lvl 2–3 (machine, not an
      employee hire).
- [ ] `dog-house` at (17.2, 22) — purchasable, spawns dog, one-time.
- [ ] `silo-capacity` at (18.2, 18) — lvl 2–3.
- [ ] `barn-upgrade` at (12.2, 24) — lvl 2–3.
- [ ] `cellar-capacity` at (19.2, 24) — lvl 2–3.
- [ ] `bread-storage-1` / `bread-storage-2` at (22.2, 22) / (22.2, 23) —
      require BAKERY.
- [ ] `milk-storage-1` / `milk-storage-2` at (12.2, 27) / (12.2, 28) — require
      CATTLE AREA.
- [ ] `egg-storage-1` / `egg-storage-2` at (24.2, 19) / (24.2, 20) — require
      CHICKEN COOP.
- [ ] `upgrade-coop` at (24.2, 21) — lvl 2–3.
- [ ] `add-hen` at (24.2, 24) — requires CHICKEN COOP (moved down from 21).
- [ ] `cow` pad at (33.2, 32) — south-east corner, south-fence side, requires
      CATTLE AREA.
- [ ] `trash-upgrade` at (23.2, 31) — lvl 2–3, capacity 5 → 10 → 15; shares
      its tile with `path-trash-link` (pads and dirt are independent layers).
- [ ] `trashman` pad moved one tile right to (24.2, 31).
- [ ] `path-trash-link` — new 1×4 dirt spur at (23.2, 28)–(23.2, 31), joining
      `path-east-link` at row 28 and ending directly north of the trash can at
      (23.2, 32). **No fence opening is cut at the trashcan.**

## Map cells / labels to change

- [ ] Rename `dairy` / “Dairy pasture” to `cattle-area` (5×4 at 7.2, 25;
      requires BARN, walkable yard, player-only gate).
- [ ] `trash-can`: building, starts lvl 1; capacity 5 → 10 → 15, capacity only
      per level; truck visits empty it.
- [ ] `silo`: pre-built, starts lvl 1.
- [ ] `player-spawn`: start position label.
- [ ] All building labels uppercase with sizes (`DATACENTER 5×5`, `SILO 2×2`,
      etc.) matching the target map typography.
- [ ] Split pavement into `pavement-west` (x 0–20.2) and `pavement-east`
      (x 22.2–40.4) with the crosswalk gap open; restore “customers only ·
      strictly left → right · player non-walkable”.
- [ ] Restore missing label rules: wheat speed/eject, pond mallard/reeds,
      chicken-area walkable yard + teleport, cattle-area requires BARN, lamp
      centre-50%, silo/harvester/dog/well/caretaker/etc. per `map.md`.
- [ ] Restore overlay/gate labels for `chicken-coop`, `gate-chicken`,
      `gate-cattle`, truck gate, `crosswalk`, `truck-parking`.
- [ ] Legend: restore full `BOUNDARIES` and `CELL RULES` sections and the
      28 × 33 tiles line (target SVG currently says 28 × 28; use 28 × 33).
- [ ] Grid: verticals end at y = 3300; horizontals y = 100–3200; bold
      verticals at x = 120 + 500n; bold horizontals at y = 500n up to 3000.

## Gameplay / systems to add or change

- [ ] Wheat field: speed halves per tile walked inside; at ≤20% base speed the
      player runs out of the field.
- [ ] Lamp post: centre 50% (0.5 × 0.5 tile) becomes non-walkable once built.
- [ ] Pier: walkable only while built; no other effect.
- [ ] Sleep: free action, evening-only, skips the night and dismisses the
      customer queue.
- [ ] Request truck: price TBD, half-day (30 s) cooldown, calls a truck at any
      time during gameplay, repurchasable.
- [ ] Caretaker employee: carries wheat food between the silo and the animal
      gates (chicken gate 24.2, 23; cattle gate 12.2, 26).
- [ ] Cat: decorative pathfinding roam (walk / sit / run) across the map.
- [ ] Trash can levels 5 → 10 → 15 (trash unit = one rotten egg or one spoiled
      specialty good); truck visits empty it.
- [ ] Cattle area: requires BARN, walkable yard, player-only gate; cow pad
      requires CATTLE AREA.
- [ ] Well (irrigation): one-level purchasable non-walkable building.
- [ ] Freeze removed-track references: prices are base values, purchase bank
      rate `$12/s` flat, no market/kitchen/worker level multipliers on bread,
      truck prices, kitchen capacity or employee capacity. (See open items.)

## To remove

- [ ] `pad-dairy`, `pad-dairy-cow`, `pad-upgrade-dairy`.
- [ ] `pad-upgrade-worker`, `pad-upgrade-market`, `pad-upgrade-kitchen` — the
      global worker/market/kitchen upgrade tracks (and the `queue` track).
- [ ] Old single `pad-coop-0-storage`, `pad-coop-0-quota`, `pad-coop-0-hen`.
- [ ] `pad-upgrade-bakery` and separate `pad-bakery` at (22.2, 23).
- [ ] Harvester as an employee hire (becomes the silo-wheat harvester
      machine/track).
- [ ] 3-level irrigation track and 3-level guard-dog track (→ one-level well,
      one-time dog house).
- [ ] Quota track.
- [ ] “Next-block pad moves to the east side of the lot after block 1” (fixed
      `datacenter-story` pad at 12.2, 19).
- [ ] Save migration paths, legacy localStorage key, old schema versions and
      the legacy fields they normalized (single `loan`, `corn*`, `farmhand`,
      coops 2–3, `queue`, pre-built coop).
- [ ] Old README changelog sections and all doc duplication of rendering/audio/
      GLB prose (single copy in `docs/architecture.md`).

## Open items (decide during implementation)

### Economy multipliers

The global market/kitchen/worker upgrade tracks are gone, but rules still
mention them:

- [ ] Bread price (currently `$14` + market level), truck price bonuses
      (`+$0.50` with market/kitchen levels), kitchen cooking capacity
      (kitchen level), coop/employee carry capacity (`4+2×(worker−1)`), and the
      purchase bank rate (`$12/s + $3/s per worker level`). Docs now use base
      values / flag as open; lock these down before coding prices.

### Costs and wages still TBD

- [ ] Request truck price; Pier price.
- [ ] Caretaker wage (and requirement, if any); Cat wage (if the cat draws a
      wage at all).
- [ ] Upgrade coop cost (doc says `$40 base, ×1.8` — inherited guess) and what
      its level actually gates: max hens, egg capacity, or only visual tier?
      Quota is gone, so state where max hens comes from (fixed, or coop level).
- [ ] Egg storage #1/#2 vs coop level overlap: confirm which pad changes egg
      capacity (`6 → 12 → 18`) and which changes the visual tier.

### Behaviour definitions

- [ ] **Caretaker vs automatic feeding:** hens currently lay automatically
      while the silo has wheat. Does the Caretaker carry wheat to the yards
      only (delivery gate), or is animal feeding blocked until hired? Define
      the exact route/state.
- [ ] **Sleep:** which phase counts as “evening” (`NIGHT_START_PHASE`?
      sunset?), and is the pad hidden/disabled during the day or just
      unpurchasable?
- [ ] **Data center block 1 path:** the `datacenter` plot at (7.2, 15) is the
      building; is block 1 bought by standing on the plot, and are stories
      2–4 only via `datacenter-story`? Document the exact interaction and
      whether the pad is locked until loans are repaid.
- [ ] **Request truck:** price and what happens if a truck is already parked.
- [ ] **Cell id:** map uses `caretaker` while the target cell id is `feeder`.
      Pick one id and align `tile-map.ts`, docs and contracts.
- [ ] **GLB naming:** cattle area uses `dairy-l1..l3` files. Confirm whether
      to rename files or keep the ids and document why.
- [ ] **Weasel mitigation:** guard dog / barn upgrade effects on raid
      intervals — the old 3-level guard-dog and kitchen multiplier tracks are
      gone; define what (if anything) the one-time dog house and
      `barn-upgrade` do.
- [ ] **Achievement list:** finalize `egg-tower-full-crew` roles (proposal:
      Collector, Baker, Seller, Trashman, Caretaker — harvester machine and cat
      excluded).
- [ ] **Map render/model entries** for the new cells (pier, bushes, cat,
      feeder, well, etc.).

### Map export

- [ ] Update `map-document.ts` / `spatial.ts` / `fences.ts` / `tile-map.ts`
      descriptors so generated `assets/map.svg` matches `map-correct.svg`
      (only the 28 × 33 legend correction may differ), then regenerate.
