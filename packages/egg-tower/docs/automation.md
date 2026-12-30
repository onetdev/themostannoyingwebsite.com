# Egg Tower — Automation

Buying automation hires a physical employee (or decor, for the cat) that roams
the farm. Carried stock is persisted. Employee ids, costs and wages live in
[`buildings.md`](buildings.md) §One-time purchases and [`economy.md`](economy.md).

A one-time dog (bought once the **dog house** is built) also roams the farm;
it is not an employee and has no wage. See §Dog below.

## Shared employee rules

- Employees **walk on dirt paths for work** — A* over the shared path grid
  restricted to dirt patches and clear of active building collision boxes, with
  line-of-sight simplification that stays on dirt. Route endpoints snap to the
  nearest reachable dirt cell. A finished route to a snapped service point
  counts as arrival, so strict-radius roles do not stall short of it.
- When they have **nothing to do they slowly roam the whole walkable farm** —
  a short pause, a slow walk to a random reachable point (whole farm, grass
  included), then another pause. Any real work immediately cancels the roam leg;
  a work route that starts off-dirt first walks back to the dirt network so
  employees never cut through buildings. Carried goods stack on top of their
  heads.
- **Unreachable targets** put the route on a short retry cooldown instead of
  re-planning every tick, and a **stuck watchdog** drops a route that has made
  no movement progress after `stuckSeconds`. The role drops to idle and retries
  once the cooldown ends.
- Hired employees **freeze while wages are unpaid**.
- **Firing** (Staff drawer) is free (no refund): removes the wage, returns
  carried fresh goods to stock, sends carried rotten goods to the trash, resets
  the employee beside their home without walking away, and makes the map pad
  purchasable again while the requirement is still met.
- On save load, employees are re-seeded at their home idle and re-plan routes.
  On a fresh farm none are hired.

## Hired roles (purchase pads · one-time hires)

| Pad                    | Map tile     | Role id         | Requirement            | Duty                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------- | ------------ | --------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Collector**          | (9.2, 31)    | `autoCollector` | `barn.built`           | Egg picker: walks to the coop when eggs are waiting, picks up raw eggs and carries them to the barn kitchen. Capacity `4`. Covers the coop→barn route only.                                                                                                                                                                                                                      |
| **Baker**              | (19.2, 27)   | `autoCook`      | `barn.built`           | Works the barn window for kitchen jobs (cooks raw eggs, mills wheat into flour, bakes flour + rawEgg into bread); when kitchen work is done and the cold cellar has milk it walks to the cold-cellar hatch to churn cheese and butter.                                                                                                                                           |
| **Seller**             | (13.2, 31)   | `marketRunner`  | —                      | Stand carrier: carries every fresh sellable good (`cookedEgg`, `bread`, `cheese`, `butter`, `milk`, `rawEgg`) from the barn kitchen to the sales stand, then returns to the barn. Capacity `4`. The stand only sells when the worker is nearby or this carrier is physically at the stand. If the stand is full it waits there with an empty path and retries until space opens. |
| **Trashman**           | (24.2, 31)   | `autoTrash`     | `eggsLaid >= 20`       | Roams to the coop, kitchen or stand with rotten goods, picks up rotten eggs and spoiled specialty goods, dumps them at the trash can (`collect-rotten` → `deliver-trash`), then idles beside the bin. Capacity as other pickers.                                                                                                                                                 |
| **Caretaker** (feeder) | (20.2, 17)   | `feeder`        | `wheatHarvested >= 12` | `$160`, `$4/day`. Carries wheat food from the silo to the animal gates: chicken area gate (24.2, 23) and cattle area gate (12.2, 26). Optional delivery automation; laying/milking remain automatic from the silo.                                                                                                                                                               |
| **Milk Hand**          | (-2.5, 31.5) | `milkHand`      | `cattle-area.built`    | `$140`, `$3/day`. Carries real milk stock from the cattle gate to the barn kitchen (or the cold cellar hatch when built), clamped by milk storage capacity. When the barn is full it waits with its load until room opens; firing returns carried milk to the dairy.                                                                                                             |
| **Shopkeeper**         | (13.5, 33.5) | `shopkeeper`    | `eggsSold >= 10`       | `$160`, `$3/day`. Walks to the sales stand and staffs it, so customers are served while the worker and Seller are elsewhere. Freezes with unpaid wages like the rest of the crew.                                                                                                                                                                                                |

## Harvester (machine, not an employee)

- **Silo-wheat harvester** — pad at (17.2, 17), lvl 2–3, `$320` base ×1.7,
  requirement `wheatHarvested >= 12`, capacity `base + 8`, 15% faster. Drives out to every
  ripe wheat clump, reaps it, carries the load to the silo and repeats until no
  mature clumps remain, then idles. It does not collect milk. A full silo keeps
  it standing still in place until room opens.
- It is **not** a humanoid employee and not required for the full-crew
  achievement. Upgrade cost `$320` base, `×1.7` per level.

## Cat (decorative)

- **Cat** — pad at (11.2, 31), one-time purchase (`$50`, wage `$0`). Spawns a cat that **freely roams
  the whole map using pathfinding**: it walks around, sometimes stops and sits,
  sometimes runs. Purely decorative — no job, no goods interaction. Its pad is
  an employee-style one-time purchase and does not count toward the full-crew
  achievement.
- Once the **dog** is bought, a dog that comes within the flee radius makes the
  cat sprint to the farthest reachable point away from it, then resume its mood
  loop after a short cooldown and once the dog is beyond the safe radius.

## Dog (one-time, not an employee)

- **Dog** — offered for `$60` on its own pad once the **dog house** is built
  (one-time purchase, no wage, not part of the crew). It roams the whole
  walkable farm like the cat, chases the cat off when it gets close, and at
  night deters weasels from the chicken area while it stands within 5 tiles of
  the coop (an in-progress raid aborts without eating a hen).

## Achievements link

`egg-tower-full-crew` requires hiring `autoCollector`, `autoCook`,
`marketRunner`, `autoTrash` and `feeder`. The harvester machine and cat are
excluded.

## Save / load

- Employee state persists (role, carried fresh and rotten goods). The dog
  purchase flag persists; on load the dog is parked back at its pad and the
  employees are re-seeded at their homes idle.
- Invalid or missing employee entries are dropped by the save parser (see
  [`state.md`](state.md)).
