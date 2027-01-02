# ADR 52: Egg Tower Purchase Tree and Canonical Purchase Levels

## Status

Accepted

## Context

Egg Tower modelled every purchasable as a "purchase station": one flat
catalog (`game/stations/catalog/*`) with 30+ kinds, plus hand-maintained
id sets and gates in the drawer (`components/overlays/buildings/item-status.ts`),
plus upgrade tracks in `game/progression.ts`. Progression state lived in three
places (`state.buildings` booleans, `state.upgrades`, `state.dataCenterLevel`,
per-building bank fields). Build and upgrade pairs that are one concept
(cold cellar, coop, silo, storage tiers, data center strips) were split across
separate stations, their pads shared or collided (`silo` and `upgrade-silo`
shared a tile so the world pad only sold one track), and the drawer showed
them as unrelated chips. There is no backwards-compatibility requirement:
saves accept only the exact `saveVersion` and otherwise reset.

## Decision

- **One declarative registry** (`game/purchases/registry.ts`) describes every
  purchasable track: ordered `costs` per level, `requires` gates (parent build,
  stat threshold, loans repaid), `maxLevel` and an optional starting level.
  Build and its upgrade levels are a single track (`cold-cellar`,
  `chicken-area`, `silo`, `bakery`, `trash`, `data-center`); storage tiers are
  levels of `egg-storage` / `bread-storage` / `milk-storage`.
- **Canonical state**: `state.purchases[id]` holds the level (0 = unowned),
  `state.purchaseBanks[id]` the pad bank, both keyed by track id. The legacy
  purchase flags, `state.upgrades`, `state.dataCenterLevel` and the
  per-building bank fields are removed; `state.buildings` keeps only runtime
  stock (silo wheat, dairy cows/milk, trash units, wheat clumps). Haskell-style
  "level grants effect" is read via selectors (`game/purchases/selectors.ts`).
- **Pads stay physical and are derived, not authored per kind**: an offer
  carries the next level's cost and bank, keeps the building's plot pad for
  level 1, and relocates to the authored upgrade tiles for later levels
  (`pad(level)`). Repeatables outside the registry (cows, hens, lamps,
  marketing, request-truck) and hires keep their existing pads. Locked pads are
  shown on the map with `locked: true` instead of being hidden.
- **Radial purchase tree overlay replaces the Buildings drawer**: edges are
  the registry `requires` edges only (no hand-maintained display parent), so
  the graph shows what actually gates a purchase (data center ← barn, cold
  cellar ← cattle area, duck/fish ← pier, harvester ← silo). Roots land on the
  inner ring, children one ring further out. Cards stay compact: icon, title,
  next cost and `Lv n / max` on three lines; hover shows the description and
  the unmet gate; a click opens the action card with buy/refund. The canvas is
  panned by dragging the background. The overlay fills the frame between the
  HUD bars and pauses the clock while open (closing restores the previous pause
  intent). The Buildings drawer and its hand-written cards are removed; lamps
  stay map-pad only.
- **Employees and companions stay separate** from the purchase tree: hires
  keep `state.automation` and the staff panel; the cat keeps its employee
  record. The dog purchase becomes a companion entry gated on the `dog-house`
  building track.
- Save version bumped (9); the reader clamps each track to
  `[initialLevel, maxLevel]`.

## Consequences

- **Pros**: one definition per purchasable, so pads, tree, status and gates
  cannot drift; the graph is derived from the same `requires` that gate
  purchases; build + upgrade show as one node with a level; state is one map;
  silo pad collision and stale-level bugs disappear.
- **Pros**: tests express purchases as levels rather than flag soup.
- **Cons**: legacy saves reset (accepted, pre-release); the Buildings drawer
  and its tabs are gone, so map-pad-only items (lamps, cows, hens) no longer
  have a list view.
- **Cons**: pad relocation for tiered visuals and the locked-pad-on-map policy
  are behaviour changes that affect pacing and must be re-checked in `pacing.test.ts`.
