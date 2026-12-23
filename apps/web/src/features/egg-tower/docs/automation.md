# Egg Tower — Automation

Buying automation hires a physical employee (or decor, for the cat) that roams
the farm. Carried stock is persisted. Employee ids, costs and wages live in
[`buildings.md`](buildings.md) §One-time purchases and [`economy.md`](economy.md).

## Shared employee rules

- Employees **only walk on dirt paths** — A* over the shared path grid
  restricted to dirt patches and clear of active building collision boxes, with
  line-of-sight simplification that stays on dirt. Route endpoints snap to the
  nearest reachable dirt cell. A finished route to a snapped service point
  counts as arrival, so strict-radius roles do not stall short of it.
- When idle they **stand still** — they do not walk home and their walk
  animation stops. Carried goods stack on top of their heads.
- Hired employees **freeze while wages are unpaid** and re-plan routes each
  tick.
- **Firing** (Staff drawer) is free (no refund): removes the wage, returns
  carried fresh goods to stock, sends carried rotten goods to the trash, resets
  the employee beside their home without walking away, and makes the map pad
  purchasable again while the requirement is still met.
- On save load, employees are re-seeded at their home idle and re-plan routes.
  On a fresh farm none are hired.

## Hired roles (purchase pads · one-time hires)

| Pad                    | Map tile   | Role id                   | Requirement      | Duty                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------------- | ---------- | ------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Collector**          | (9.2, 31)  | `autoCollector`           | `barn.built`     | Egg picker: walks to the coop when eggs are waiting, picks up raw eggs and carries them to the barn kitchen. Capacity `4+2×(worker−1)`. Covers the coop→barn route only.                                                                                                                                                                                                                      |
| **Baker**              | (19.2, 27) | `autoCook`                | `barn.built`     | Stays at the barn window running the kitchen: cooks raw eggs, mills wheat into flour, bakes flour + rawEgg into bread, churns milk into cheese and butter when those buildings unlock.                                                                                                                                                                                                        |
| **Seller**             | (13.2, 31) | `marketRunner`            | —                | Stand carrier: carries every fresh sellable good (`cookedEgg`, `bread`, `cheese`, `butter`, `milk`, `rawEgg`) from the barn kitchen to the sales stand, then returns to the barn. Capacity `4+2×(worker−1)`. The stand only sells when the worker is nearby or this carrier is physically at the stand. If the stand is full it waits there with an empty path and retries until space opens. |
| **Trashman**           | (24.2, 31) | `autoTrash`               | `eggsLaid >= 20` | Roams to the coop, kitchen or stand with rotten goods, picks up rotten eggs and spoiled specialty goods, dumps them at the trash can (`collect-rotten` → `deliver-trash`), then idles beside the bin. Capacity as other pickers.                                                                                                                                                              |
| **Caretaker** (feeder) | (20.2, 17) | `autoFeeder` (working id) | —                | Carries wheat food from the silo to the animal gates: chicken area gate (24.2, 23) and cattle area gate (12.2, 26). See open items in [`changelog.md`](changelog.md) for how animal feeding interacts with hiring this role.                                                                                                                                                                  |

## Harvester (machine, not an employee)

- **Silo-wheat harvester** — pad at (17.2, 17), `$320`, lvl 2–3, requirement
  `wheatHarvested >= 12`, capacity `base + 8`, 15% faster. Drives out to every
  ripe wheat clump, reaps it, carries the load to the silo and repeats until no
  mature clumps remain, then idles. It does not collect milk. A full silo keeps
  it standing still in place until room opens.
- It is **not** a humanoid employee and not required for the full-crew
  achievement.

## Cat (decorative)

- **Cat** — pad at (11.2, 31), one-time hire. Spawns a cat that **freely roams
  the whole map using pathfinding**: it walks around, sometimes stops and sits,
  sometimes runs. Purely decorative — no job, no goods interaction. Its pad is
  an employee-style one-time purchase and does not count toward the full-crew
  achievement.

## Achievements link

`egg-tower-full-crew` requires hiring the required hired-role employees. The
exact required list is pending role-id finalization (see
[`changelog.md`](changelog.md)); the current proposal is Collector, Baker,
Seller, Trashman and Caretaker (harvester machine and cat excluded).

## Save / load

- Employee state persists (role, carried fresh and rotten goods).
- Invalid or missing employee entries are dropped by the save parser (see
  [`state.md`](state.md)).
