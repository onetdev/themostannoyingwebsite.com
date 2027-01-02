# Egg Tower — UI & feedback

HUD/drawers, progress bars, visual feedback and audio summary. Gameplay rules
live in [`gameplay.md`](gameplay.md); technical render/audio internals in
[`architecture.md`](architecture.md).

## HUD regions

The HUD is an HTML overlay with two edge-locked bars and the bottom-centre
controls:

- **Top bar:** cash (icon + compact value, exact amount in the tooltip) and the
  day's **daily expense** next to it on the left; the cash pill opens the Loans
  drawer. On the right: Purchase tree, Employees, Companions, Goals and Stats
  icons, Fullscreen and always-visible Settings cog (Audio, How to play, Start
  over). Actions fold into an `…` overflow menu when the bar runs out of width.
  Goals, the tree, Employees, Companions and the Loans cash pill show a red dot
  while something behind them is actionable/claimable; the overflow button also
  carries a dot when a hidden action needs attention. Contents/details use
  whole numbers for stock counts.
- **Bottom bar:** newest event pill on the left (click to expand the session
  history, newest first in a scrollable list; ring buffer capped at
  `uiConfig.maxFeedEntries`) and the six conditional status icons on the right
  (no-wheat, queue-full, egg-storage-full, truck-parking, dairy-full,
  marketing-active) with hover tooltips.
- **Bottom-centre:** inline SVG radial day-night wheel flush with the frame
  bottom, plus pause/play and 1×/2×/3× speed controls. The Reset dialog and the
  full-frame Purchase tree overlay auto-pause; side drawers (staff, goals,
  progress, companions, sound, help) block canvas input but let the simulation
  and countdowns keep running.
- **Pause effect:** paused frames snapshot the WebGL canvas into a 2D overlay and
  pixelate up to 15px blocks over 300ms on an ease-in-out curve, ramping back on
  resume. With `prefers-reduced-motion` the ramp is skipped and the frame holds
  at the max block size. Manual pause also shows a centred `PAUSED` pill. Game
  over stops the tick loop, closes drawers and shows the days survived with a
  Start over button.
- **Purchase tree overlay:** a full-frame column-based fork graph between the
  HUD bars. Cards are compact (icon, title, `Lv n / max`, and an inline buy
  button showing the next cost, or the gate reason when locked). Dragging the
  background pans; wheel, pinch and the side slider zoom. Hover shows the
  description, the unmet gate and highlights the ancestor connectors. Opening
  the tree pauses the clock and closing restores the previous pause intent. It
  replaces the old Buildings drawer; lamp posts stay map-pad only.
- The frame follows the window aspect ratio clamped between 4:5 (portrait
  phones) and 16:9 (ultrawide), fitted to content width and visible viewport
  height below the frame's offset. Browser fullscreen fills the viewport
  (`h-dvh w-screen`). On this page the public header scrolls with the page (not
  sticky); while the WebGL scene is mounted the decorative public backdrop and
  header scroll scrim fade out and unmount (via `runtime:resource-active` /
  `runtime:resource-inactive` with `{ name: 'egg-tower', allocationPriority:
  'high' }`).
- HUD and overlay drawers use FontAwesome icons from `@maw/ui-lib` for cash,
  loan, queue, carrying, farm sections, upgrades and employees. Sound and reset
  controls use the same icon set.

## Goals drawer

The Goals drawer (top-bar icon `trophy`, `components/overlays/goals-panel.tsx`)
shows the sequential goal ladder:

- active goal card with title, description, reward badge, `Progress` bar
  (`current / target`) and a **Claim** button, enabled only when the target is
  reached and the save is not frozen;
- claimed count and a red dot on the top-bar button while a goal is claimable;
- the next two goals under "Up next";
- a frozen notice when `cheats.cheated` blocks rewards;
- an all-done card once every goal is claimed.

## Progress drawer

- Rolling one-hour **egg & milk production chart**: cumulative laid / collected
  / cooked / sold and milk produced / collected / churned / sold, sampled once
  per simulated minute.
- Egg funnel bar chart: laid → collected → cooked → sold, scaled to eggs laid.
- Egg-fate stacked bar: sold / cooked / spoiled.
- Milk production stat tiles.
- Stat tiles for customers served, rotten, trashed and exploded customers.

## Standardized world progress bars

One visual convention (`mode: 'fill' | 'drain'`):

- **Fill-up bars (0% → 100%):** wheat hand-pick (`2.5 s`, scaled by
  irrigation; resets if the worker walks away); coop laying, cow milking and
  kitchen cooking above-head bars (full bars flash red); pickup truck load
  capacity (`loaded / 40`); purchase pads (bottom-edge strip after the `666 ms`
  dwell).
- **Countdown bars (100% → 0%):** pickup truck departure timer (over
  `truckConfig.maxWaitSeconds`, green → amber → red in the final 25%);
  customer patience (inside or beneath the order bubble); marketing campaign
  (remaining `60 s` window); request-truck cooldown (half-day / `120 s` pad
  countdown).

## Visual feedback

- Egg and milk transfer events animate flying items for pickups/drops.
- Barn smoke puffs rise from the chimney while the kitchen is cooking.
- The barn kitchen shelf and coop hold wooden crates: eggs fill a 2×2 base
  layer and additional eggs stack upward. The kitchen shows floating `Zzz`
  when cooking is stopped.
- Order bubbles draw a count plus product pictogram per pending line (raw egg,
  cooked egg, bread, milk, cheese, butter) instead of product names, so they
  stay readable in any locale.
- Customers show a rotating star while waiting, an order bubble above their
  head with the products they want, a spinning coin when served and a red `!`
  when angry.
- Carried wheat sheaves and milk cans stack on the worker's head like eggs. The
  worker visibly holds a scythe once purchased.
- When the follow camera loses sight of the worker behind a building, a
  warm-white outline ring is drawn around the hidden worker's silhouette (and
  carried stack), disappearing once the worker is visible.
- Player, employees and customers are simple low-poly humanoids with distinct
  heads, hair/caps, torsos, swinging arms and legs, and shoes. The worker wears
  a wide-brim straw hat and blue overalls; employees each have a different
  uniform stripe and hat. Carried eggs balance in a tall stack on top of the
  worker's or employee's head.
- Purchase pads are flat ground squircles with a family colour and icon, the
  type and remaining amount printed on the floor, and a slim progress strip
  along the bottom edge. Families: blue = upgrades, terracotta = one-time
  builds/purchases, teal = storage tiers, purple = crew hires, rose = actions
  (marketing, request truck). The icon is a FontAwesome Solid glyph in a round
  medallion above the title. Locked pads override the family colour with slate
  grey and a locked mark; partially funded (banking) pads override it with
  amber; locked wins over banking.
- Building plots (barn, chicken area, cattle area, bakery, cold cellar, data
  center, well, dog house, pier) merge the pad into a full-footprint layer with
  a very translucent family-coloured fill, a rounded-rectangle footprint with a
  small radius and a thin dashed border, drawn at 128 px per tile so the dashes
  stay uniform. Within the footprint the layer is faint; once the worker dwells
  on an unlocked plot and starts funding it, the fill and border brighten to
  the stronger opacity. Locked plots (the grey data-center lot) never brighten.
  Lock/banking precedence matches pads. Plot labels use the same lettering and
  icon medallion at ground-pad size plus the purchase progress strip in the
  same canvas, auto-centred on the plot's mathematical centre, and face the
  camera as billboards so the text stays readable at every yaw. The data-center
  plot is shown grey/locked from the start; the cattle-area plot is centred on
  the fenced yard.
- Sale popups show the wallet/garnish split in compact pills near the customer
  (`LABEL_SCALE = 0.006`, `360×96` canvases).
- The cat visibly walks, sits and runs around the map, and sprints away from a nearby dog. The bought dog walks, sits and runs around the walkable farm; idle crew slowly roam the farm when they have no work.
- The pickup truck gate leaves swing outward; the truck has a cab facing the
  road and two progress bars above it.
- Sleep pad appears in the evening; there is no dedicated sleep animation yet.
- Feeding the pond scatters crumbs from the pier end: each crumb lands with an
  expanding splash ring, the fish school darts over, and the duck leaves wake
  ripples while paddling. The feed spot shows a ground label (`Feed fish ·
  1 wheat`) that turns locked when no wheat is carried or the cooldown runs.

## Audio (summary)

- No audio or model assets are bundled into the route chunk. The loading screen
  pre-renders every SFX and music loop into in-memory `AudioBuffer`s and
  preloads every authored GLB; a fresh page load repeats the work (about 3–6 s
  total). Details are in [`architecture.md`](architecture.md) §Audio.
- Sound/music levels and the mute toggle live in the Sound overlay panel and are
  persisted separately from the farm save; playback stays locked until the first
  user gesture arms the audio context.
