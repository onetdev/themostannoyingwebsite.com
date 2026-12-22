#!/usr/bin/env python3
"""Generate a clean, grid-aligned SVG for the Egg Tower farm map.

Coordinates follow the author's original map (px, 100 px = 1 tile). Only the
inconsistencies found in review are fixed; see FIXES below.
"""
import html
import sys
from collections import deque

OUT = sys.argv[1]
W, H = 4040, 4000
CELL = 100
X0, Y0 = 620, 0            # yard grid origin (top-left of the 28x33 tile yard)

# ------------------------------------------------------------------ fixes
# 1. Stand cluster snapped up 20 px onto the tile grid:
#    stand 3120->3100, seller 3120->3100, lamp 3220->3200, path 69 height 300->200.
# 2. Milk/Bread storage duplicates numbered like Egg Storage.
# 3. Typos fixed: costumers -> customers, swilling -> swimming,
#    "Grass & with trees" -> "GRASS WITH TREES", "from left right only" -> "left -> right only",
#    "only cars" -> "only vehicles", "Purchasable ," -> "purchasable,".
# 4. Rotated rects normalised to axis-aligned coordinates; no-op rotations dropped.
# 5. foreignObject/switch duplicates dropped: one <text> element per cell.
# 6. Lamp rule, fence/gate off-grid strips, pier overlap and permission matrix
#    documented once in a legend instead of repeated on every cell.
# 7. Cattle and chicken areas are fenced; each has a 1x1 gate tile that only
#    the player can walk through (animals cannot pass).
# 8. A low-opacity 1-tile grid (bold every 5 tiles) overlays the map to make
#    sizes and placement readable. Vertical lines follow the yard's 20 px
#    offset (x = 620 + 100n); horizontal lines start at y = 0.

KIND_STYLE = {
    # kind: (fill, stroke, stroke-width, dash)
    "terrain":  ("#eaf2ff", "#9fbbe6", 1.0, None),
    "field":    ("#f2f8e9", "#a9cf7f", 1.0, None),
    "path":     ("#fbf1dc", "#d3b278", 1.0, None),
    "building": ("#dbe7fb", "#7091d0", 1.5, None),
    "pad":      ("#eee8ff", "#9b86dd", 1.0, None),
    "dynamic":  ("#fff0dd", "#d8985a", 1.0, "6 4"),
    "overlay":  ("#e2fbee", "#4fab7a", 1.0, "4 3"),
    "fence":    ("#5c6675", "#3f4753", 1.0, None),
    "gate":     ("#fff4d6", "#c89a3a", 1.4, "4 3"),
}

cells = []


def add(cid, x, y, w, h, kind, title, note="", label=None, note2="", fs=None, label_y=None):
    cells.append(dict(id=cid, x=x, y=y, w=w, h=h, kind=kind, title=title,
                      note=note, label=label, note2=note2, fs=fs, label_y=label_y))


# ---------------------------------------------------------------- ground
add("grass-west", 0, 0, 600, 3300, "terrain", "Grass with trees",
    "non-walkable out-of-map decor", "GRASS WITH TREES", "non-walkable decor",
    fs=13, label_y=3180)
add("grass-east", 3440, 0, 600, 3300, "terrain", "Grass with trees",
    "non-walkable out-of-map decor", "GRASS WITH TREES", "non-walkable decor", fs=13)
add("grass-south", 0, 3600, 4040, 400, "terrain", "Grass with trees",
    "non-walkable out-of-map decor", "GRASS WITH TREES", "non-walkable decor", fs=13)
add("wheat-field", 620, 0, 2800, 1400, "field", "Wheat field 28x14",
    "walkable; speed halves per tile walked inside; the player runs out of the field at 20% or less of base speed",
    "WHEAT FIELD 28x14",
    "walkable · speed halves for every tile walked inside · at 20% of base speed or less the player runs out of the field",
    fs=14)
add("pavement-west", 0, 3300, 2020, 100, "terrain", "Pavement (west)",
    "customers only, strictly left to right; non-walkable for the player",
    "PAVEMENT", "customers only · strictly left → right · player non-walkable", fs=10)
add("pavement-east", 2220, 3300, 1820, 100, "terrain", "Pavement (east)",
    "customers only, strictly left to right; non-walkable for the player",
    "PAVEMENT", "customers only · strictly left → right · player non-walkable", fs=10)
add("road", 0, 3400, 4040, 200, "terrain", "Road (2-way)",
    "vehicles only; non-walkable", "ROAD - 2-WAY", "vehicles only · non-walkable", fs=13)

# ---------------------------------------------------------------- dirt paths (all connected)
for cid, x, y, w, h in [
    ("path-north-link",   1320, 1400, 100, 500),
    ("path-north-stub",   1920, 1800, 100, 100),
    ("path-north-walk",   1320, 1900, 1100, 100),
    ("path-west-link",    1320, 2000, 100, 800),
    ("path-west-spur",    1220, 2300, 100, 100),
    ("path-east-link",    2320, 2000, 100, 800),
    ("path-central-spine", 2020, 2400, 100, 400),
    ("path-south-walk",   1320, 2800, 1100, 100),
    ("path-stand-approach", 1520, 2900, 100, 200),
]:
    add(cid, x, y, w, h, "path", "Dirt path",
        "walkable dirt path", "DIRT PATH", fs=11)

# ---------------------------------------------------------------- fences (20 px strips)
for cid, x, y, w, h in [
    ("fence-west",      600, 0, 20, 3300),
    ("fence-east",      3420, 0, 20, 3300),
    ("fence-south-w",   600, 3300, 820, 20),
    ("fence-south-mid", 1720, 3300, 300, 20),
    ("fence-south-e",   2220, 3300, 1220, 20),
    # Cattle area perimeter (720..1220 x 2500..2900); gate gap on the east
    # edge at y 2600..2700.
    ("fence-cattle-n",  720, 2500, 500, 20),
    ("fence-cattle-w",  720, 2520, 20, 380),
    ("fence-cattle-s",  740, 2880, 480, 20),
    ("fence-cattle-e1", 1200, 2520, 20, 80),
    ("fence-cattle-e2", 1200, 2700, 20, 180),
    # Chicken area perimeter (2520..3320 x 1900..2500); full rectangle
    # including the top edge behind the coop. Gate gap on the west edge at
    # y 2300..2400.
    ("fence-chicken-n",  2520, 1900, 800, 20),
    ("fence-chicken-e",  3300, 1920, 20, 580),
    ("fence-chicken-s",  2520, 2480, 800, 20),
    ("fence-chicken-w0", 2520, 1920, 20, 280),   # along the coop's left side
    ("fence-chicken-w1", 2520, 2200, 20, 100),
    ("fence-chicken-w2", 2520, 2400, 20, 80),
]:
    add(cid, x, y, w, h, "fence", "Fence (non-walkable, 20 px off-grid strip)")

# Barn-side door through the fence into the cattle area, drawn as a narrow
# dashed strip on the shared edge (barn y 2200..2500, cattle y 2500..2900;
# barn's east end sits at x 1180..1220 above the cattle fence top y2500).
add("barn-door", 1080, 2484, 80, 32, "gate", "Barn door opening",
    "visual opening in the cattle fence; the barn opens onto the cattle area here",
    fs=6.5)

# ---------------------------------------------------------------- buildings
add("bushes", 720, 2000, 500, 100, "building", "Bushes 5x1", "non-walkable",
    "BUSHES 5×1", "non-walkable")
add("datacenter", 720, 1500, 500, 500, "building", "Datacenter 5x5",
    "purchasable building; 5 blocks, one per level", "DATACENTER 5×5",
    "purchasable building · one block per level")
add("barn", 720, 2200, 500, 300, "building", "Barn 5x3",
    "purchasable building; houses the kitchen", "BARN 5×3",
    "purchasable building · kitchen")
add("cattle-area", 720, 2500, 500, 400, "building", "Cattle area 5x4",
    "purchasable building; requires BARN; walkable yard; fence blocks every actor; gate is player-only",
    "CATTLE AREA 5×4",
    "purchasable · requires BARN · walkable yard · player-only gate")
add("chicken-area", 2520, 1900, 800, 600, "building", "Chicken area 8x6",
    "purchasable; walkable yard; fence blocks every actor; gate is player-only; player teleports outside when built",
    "CHICKEN AREA 8×6",
    "purchasable · walkable yard · player-only gate · player teleports outside when built")
add("chicken-coop", 2520, 1900, 300, 300, "overlay", "Chicken coop 3x3",
    "appears automatically when the chicken area is built; non-walkable",
    "CHICKEN COOP 3×3", "auto-built with chicken area · non-walkable")
add("pond", 2520, 2600, 800, 600, "building", "Pond 8x6",
    "non-walkable; swimming mallard, reeds on the side", "POND 8×6",
    "non-walkable · swimming mallard, reeds on the side")
add("pier", 2420, 2800, 400, 100, "overlay", "Pier 4x1",
    "purchasable; 1 tile on the bank + 3 tiles over the pond; walkable only while built",
    "PIER 4×1", "purchasable · walkable only while built")
add("cold-cellar", 1920, 2200, 100, 200, "building", "Cold cellar 1x2",
    "purchasable building", "COLD CELLAR 1×2", "purchasable building")
add("silo", 1820, 1600, 200, 200, "building", "Silo 2x2",
    "pre-built; starts at level 1", "SILO 2×2", "pre-built · starts lvl 1")
add("bakery", 2020, 2200, 200, 200, "building", "Bakery 2x2",
    "purchasable building", "BAKERY 2×2", "purchasable building")
add("stand", 1420, 3100, 300, 200, "building", "Stand 3x2",
    "non-walkable; sales counter", "STAND 3×2", "non-walkable · sales counter")
add("trash-can", 2320, 3200, 100, 100, "building", "Trash can 1x1",
    "building; starts at level 1; walk into it to dispose of rotten goods",
    "TRASH CAN", "building · starts lvl 1")

# ---------------------------------------------------------------- dynamic cells
add("truck-parking", 2020, 3000, 200, 300, "dynamic", "Truck parking spot 2x3",
    "non-walkable while occupied; only occupied when the truck is parked; accessed from the road",
    "TRUCK PARKING SPOT 2×3", "non-walkable while occupied · accessed from the road")
add("crosswalk", 2020, 3300, 200, 100, "dynamic", "Crosswalk 2x1",
    "non-walkable for the player; customers and the truck may cross; customers are halted while the truck moves",
    "CROSSWALK 2×1", "customers + truck only · customers wait while truck moves")
add("gate", 2020, 3300, 200, 20, "overlay", "Truck gate (off-grid strip)",
    "open only while the truck is coming, parking or leaving",
    "GATE · opens while truck arrives, parks or leaves", fs=6.5)
add("gate-cattle", 1220, 2600, 100, 100, "overlay", "Cattle area gate 1x1",
    "walkable for the player only; cows cannot pass",
    "GATE 1×1", "player only · animals blocked")
add("gate-chicken", 2420, 2300, 100, 100, "overlay", "Chicken area gate 1x1",
    "walkable for the player only; chickens cannot pass",
    "GATE 1×1", "player only · animals blocked")

# ---------------------------------------------------------------- 1x1 pads
pads = [
    ("well-irrigation", 1420, 1400, "WELL (IRRIGATION)", "purchasable building · non-walkable",
     "Well (irrigation)", "purchasable building; non-walkable"),
    ("dog-house", 1720, 2200, "DOG HOUSE", "purchasable · spawns dog · one-time",
     "Dog house", "purchasable building; spawns the guard dog; one-time"),
    ("silo-harvester", 1720, 1700, "SILO-WHEAT HARVESTER", "purchasable · lvl 2–3",
     "Silo-wheat harvester", "purchasable; levels 2-3"),
    ("silo-capacity", 1820, 1800, "SILO CAPACITY UPGRADE", "purchasable · lvl 2–3",
     "Silo capacity upgrade", "purchasable; levels 2-3"),
    ("feeder", 2020, 1700, "FEEDER", "purchasable · employee · one-time",
     "Feeder", "purchasable employee; one-time"),
    ("scythe", 1720, 1800, "SCYTHE", "purchasable tool", "Scythe", "purchasable tool"),
    ("cellar-capacity", 1920, 2400, "CELLAR CAPACITY", "purchasable · lvl 2–3",
     "Cellar capacity", "purchasable; levels 2-3"),
    ("datacenter-story", 1220, 1900, "DATACENTER STORY ADD", "purchasable · lvl 2–4",
     "Datacenter story add", "purchasable; levels 2-4"),
    ("barn-upgrade", 1220, 2400, "BARN UPGRADE", "purchasable · lvl 2–3",
     "Barn upgrade", "purchasable; levels 2-3"),
    ("sleep", 1220, 2200, "SLEEP", "action · skips the night", "Sleep", "action; skips the night"),
    ("marketing", 1020, 3100, "MARKETING", "purchase pad · cooldown · repeatable",
     "Marketing", "purchase pad; cooldown; repeatable"),
    ("request-truck", 1920, 3100, "REQUEST TRUCK", "purchase pad · cooldown · repurchasable",
     "Request truck", "purchase pad; cooldown; repurchasable"),
    ("seller", 1320, 3100, "SELLER", "purchase pad · employee · one-time",
     "Seller", "purchase pad; employee; one-time"),
    ("collector", 920, 3100, "COLLECTOR", "purchase pad · employee · one-time",
     "Collector", "purchase pad; employee; one-time"),
    ("cat", 1120, 3100, "CAT", "purchase pad · employee · one-time",
     "Cat", "purchase pad; employee; one-time"),
    ("trashman", 2320, 3100, "TRASHMAN", "purchase pad · employee · one-time",
     "Trashman", "purchase pad; employee; one-time"),
    ("baker", 1920, 2700, "BAKER", "purchase pad · employee · one-time",
     "Baker", "purchase pad; employee; one-time"),
    ("egg-storage-1", 2420, 1900, "EGG STORAGE #1", "purchasable · requires CHICKEN COOP",
     "Egg storage #1", "purchasable building; requires chicken coop"),
    ("egg-storage-2", 2420, 2000, "EGG STORAGE #2", "purchasable · requires CHICKEN COOP",
     "Egg storage #2", "purchasable building; requires chicken coop"),
    ("add-hen", 2420, 2100, "ADD HEN", "purchasable · requires CHICKEN COOP",
     "Add hen", "purchasable; requires chicken coop"),
    ("bread-storage-1", 2220, 2200, "BREAD STORAGE #1", "purchasable · requires BAKERY",
     "Bread storage #1", "purchasable building; requires bakery"),
    ("bread-storage-2", 2220, 2300, "BREAD STORAGE #2", "purchasable · requires BAKERY",
     "Bread storage #2", "purchasable building; requires bakery"),
    ("milk-storage-1", 1220, 2700, "MILK STORAGE #1", "purchasable · requires CATTLE AREA",
     "Milk storage #1", "purchasable building; requires cattle area"),
    ("milk-storage-2", 1220, 2800, "MILK STORAGE #2", "purchasable · requires CATTLE AREA",
     "Milk storage #2", "purchasable building; requires cattle area"),
    ("player-spawn", 2120, 2700, "PLAYER SPAWN", "start position",
     "Player spawn point", "start position"),
]
for cid, x, y, label, note, title, big_note in pads:
    add(cid, x, y, 100, 100, "pad", title, big_note, label, note)

lamps = [
    ("lamp-1", 1320, 3200), ("lamp-2", 1420, 2700), ("lamp-3", 1420, 2000),
    ("lamp-4", 1420, 1800), ("lamp-5", 2220, 2000), ("lamp-6", 2120, 2400),
    ("lamp-7", 1920, 3000), ("lamp-8", 2220, 3000),
]
for cid, x, y in lamps:
    add(cid, x, y, 100, 100, "pad", "Lamp post 1x1",
        "purchasable; center 50% of the tile becomes non-walkable when built",
        "LAMP POST", "purchasable · center 50% blocked when built")

# ---------------------------------------------------------------- invariant checks
def overlaps(a, b):
    return not (a["x"] + a["w"] <= b["x"] or b["x"] + b["w"] <= a["x"]
                or a["y"] + a["h"] <= b["y"] or b["y"] + b["h"] <= a["y"])


def check():
    errs = []
    for c in cells:
        if c["x"] < 0 or c["y"] < 0 or c["x"] + c["w"] > W or c["y"] + c["h"] > H:
            errs.append(f"out of bounds: {c['id']}")
        if c["kind"] in ("fence", "overlay", "terrain", "gate"):
            continue
        if (c["x"] - X0) % CELL or (c["y"] - Y0) % CELL:
            errs.append(f"off grid: {c['id']} ({c['x']},{c['y']})")
        if c["w"] % CELL or c["h"] % CELL:
            errs.append(f"non-tile size: {c['id']} {c['w']}x{c['h']}")
    solid = [c for c in cells if c["kind"] in ("building", "pad", "dynamic")]
    for i, c in enumerate(solid):
        for d in solid[i + 1:]:
            if overlaps(c, d):
                errs.append(f"solid overlap: {c['id']} <-> {d['id']}")
    for c in solid:
        for d in cells:
            if d["kind"] == "path" and overlaps(c, d):
                errs.append(f"solid on path: {c['id']} on {d['id']}")
            if d["kind"] in ("terrain", "field") and overlaps(c, d):
                errs.append(f"solid on ground: {c['id']} on {d['id']}")
    for i, c in enumerate(cells):
        for d in cells[i + 1:]:
            if not overlaps(c, d):
                continue
            pair = frozenset((c["kind"], d["kind"]))
            allowed = {
                frozenset(("overlay", "building")),   # coop inside chicken area, pier over pond
                frozenset(("overlay", "dynamic")),    # truck gate on crosswalk
                frozenset(("overlay", "fence")),      # fence behind the coop along the area edge
                frozenset(("fence", "terrain")),      # bottom fences over pavement top edge
                frozenset(("fence", "building")),     # yard fences on the area footprint / coop
                frozenset(("gate", "fence")),         # barn door through the cattle fence
                frozenset(("gate", "building")),      # barn door straddles barn/cattle boundary
                frozenset(("dynamic", "terrain")),    # crosswalk/parking adjoin terrain rows
                frozenset(("dynamic", "path")),       # truck access
            }
            if pair not in allowed and len(pair) > 1:
                errs.append(f"unexpected overlap: {c['id']} ({c['kind']}) <-> {d['id']} ({d['kind']})")
            if pair == frozenset(("terrain",)):
                errs.append(f"terrain overlap: {c['id']} <-> {d['id']}")
    # path connectivity on the tile grid
    pcells = set()
    for c in cells:
        if c["kind"] == "path":
            for gx in range(c["w"] // CELL):
                for gy in range(c["h"] // CELL):
                    pcells.add(((c["x"] + gx * CELL - X0) // CELL, (c["y"] + gy * CELL - Y0) // CELL))
    start = next(iter(pcells))
    seen, dq = {start}, deque([start])
    while dq:
        x, y = dq.popleft()
        for nb in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if nb in pcells and nb not in seen:
                seen.add(nb)
                dq.append(nb)
    if seen != pcells:
        errs.append(f"path network split: {sorted(pcells - seen)}")
    for e in errs:
        print("ERR:", e)
    return not errs


# ---------------------------------------------------------------- emit
def esc(s):
    return html.escape(s, quote=True)


def wrap(text, cpl):
    out, cur = [], ""
    for word in text.split():
        cand = f"{cur} {word}".strip()
        if len(cand) <= cpl:
            cur = cand
        else:
            if cur:
                out.append(cur)
            cur = word
    if cur:
        out.append(cur)
    return out or [""]


rank_o = {}


def render_label(c):
    x, y, w, h = c["x"], c["y"], c["w"], c["h"]
    label_parts = [c["label"]] if not c["note2"] else [c["label"], c["note2"]]
    if c["fs"]:
        base = c["fs"]
    elif w <= 100 and h <= 100:
        base = 8.5
    elif w <= 200 or h <= 100:
        base = 10
    else:
        base = 12
    lines = []
    for i, txt in enumerate(label_parts):
        is_head = i == 0
        fs = base if is_head else max(7.0, base - 1.5)
        cpl = max(8, int((w - 10) / (fs * 0.57)))
        for ln in wrap(txt, cpl):
            lines.append((ln, fs, is_head))
    heights = [fs * 1.28 for _, fs, _ in lines]
    cy = (c["label_y"] if c.get("label_y") is not None else y + h / 2) - sum(heights) / 2
    out = []
    for (ln, fs, is_head), lh in zip(lines, heights):
        cls2 = ' class="h"' if is_head else ' class="n"'
        lx = c.get("label_x", x + w / 2)
        out.append(
            f'      <text x="{lx:g}" y="{cy + lh / 2:g}"{cls2} '
            f'font-size="{fs:g}">{esc(ln)}</text>\n')
        cy += lh
    return "".join(out)


def render_cell(c):
    x, y, w, h = c["x"], c["y"], c["w"], c["h"]
    cls = f' class="k-{c["kind"]}"'
    extra = ""
    if c["kind"] == "fence":
        extra = ' fill-opacity="0.78"'
    fill = KIND_STYLE[c["kind"]][0]
    parts = [f'    <g data-cell-id="{esc(c["id"])}"{cls}>\n',
             f'      <title>{esc(c["title"])}</title>\n',
             f'      <rect x="{x}" y="{y}" width="{w}" height="{h}"{extra}/>\n']

    def _label():
        return render_label(c)
    label_svg = _label() if c["label"] else ""
    # If a smaller overlay (or any higher-rank cell) sits on top of this cell,
    # move the label into the largest free strip around it.
    cover = [o for o in cells if o is not c and overlaps(c, o)
             and rank_o.get(o["kind"], 0) > rank_o.get(c["kind"], 0)]
    if cover and c["label_y"] is None:
        ox0 = min(o["x"] for o in cover)
        oy0 = min(o["y"] for o in cover)
        ox1 = max(o["x"] + o["w"] for o in cover)
        oy1 = max(o["y"] + o["h"] for o in cover)
        strips = []
        if ox0 > c["x"]:
            strips.append(("left", (c["x"] + ox0) / 2, c["y"] + c["h"] / 2,
                           (ox0 - c["x"]) * c["h"]))
        if ox1 < c["x"] + c["w"]:
            strips.append(("right", (ox1 + c["x"] + c["w"]) / 2, c["y"] + c["h"] / 2,
                           (c["x"] + c["w"] - ox1) * c["h"]))
        if oy0 > c["y"]:
            strips.append(("top", c["x"] + c["w"] / 2, (c["y"] + oy0) / 2,
                           (oy0 - c["y"]) * c["w"]))
        if oy1 < c["y"] + c["h"]:
            strips.append(("bottom", c["x"] + c["w"] / 2, (oy1 + c["y"] + c["h"]) / 2,
                           (c["y"] + c["h"] - oy1) * c["w"]))
        if strips:
            best = max(strips, key=lambda st: st[3])
            c["label_x"], c["label_y"] = best[1], best[2]
        else:
            c["label_x"], c["label_y"] = c["x"] + c["w"] / 2, c["y"] + c["h"] / 2
    if label_svg:
        parts.append(label_svg)
    parts.append('    </g>\n')
    return "".join(parts)


def render_legend():
    x0, y0, w = 20, 20, 560
    pad = 14
    head_fs, body_fs, lh = 13, 10.5, 14.5
    sections = [
        ("EGG TOWER · MAP KEY", "head"),
        ("1 tile = 100 px · yard = 28 × 28 tiles (x 620–3420, y 0–3300).", "body"),
        ("Unlabelled yard = walkable grass. Each cell states who can enter; “non-walkable” = the player cannot.", "body"),
        ("", "gap"),
        ("COLOUR LEGEND", "sub"),
        ("blue = terrain / buildings · green outline = wheat field · sand = dirt path · purple = purchase pad", "body"),
        ("orange dashed = dynamic (parking, crosswalk) · green dashed = overlay on another cell (coop, pier, gates) · dark grey = fence", "body"),
        ("faint grid = 1 tile (100 px); darker grid lines every 5 tiles. Vertical lines follow the yard offset x = 620 + 100n.", "body"),
        ("", "gap"),
        ("BOUNDARIES", "sub"),
        ("Fences and the truck gate are 20 px (0.2 tile) strips drawn off-grid: side strips sit between decor and yard; bottom strips cover the top 20 px of the pavement / crosswalk row. They block every actor.", "body"),
        ("Pavement = customers only, strictly left → right. Crosswalk = customers + truck; customers wait while the truck moves. Road = vehicles only.", "body"),
        ("Cattle area and chicken area are fenced with one 1×1 gate each (cattle gate at x 1220–1320, y 2600–2700; chicken gate at x 2420–2520, y 2300–2400). A yard gate is walkable for the player only — animals cannot pass it.", "body"),
        ("", "gap"),
        ("CELL RULES", "sub"),
        ("Lamp post (1×1): the centre 50% (0.5 × 0.5 tile) becomes non-walkable once built.", "body"),
        ("Wheat field (28×14): walkable; speed halves for every tile walked inside; at 20% of base speed or less the player runs out of the field.", "body"),
        ("Chicken area: the 3×3 coop is an overlay inside the full 8×6 fenced perimeter; the yard is walkable, its fence is not; the player is teleported outside when the area is built.", "body"),
        ("Barn door: an 80 px visual opening in the barn-side fence (x 1080–1160, y 2500) where the barn opens onto the cattle area; it does not change walkability — the 1×1 cattle gate is the player's entry.", "body"),
        ("Pier: 4×1 overlay — 1 tile on the bank + 3 tiles over the pond; walkable only while built.", "body"),
        ("“Requires X” = purchasable once X exists.  “lvl N–M” = upgrade track across those levels.  “Purchase pad” = floor pad stood on to buy.  “Employee” = one-time hire.", "body"),
    ]
    rendered = []
    for text, style in sections:
        if style == "gap":
            rendered.append(("", 0, style)); continue
        if style == "head":
            rendered.append((text, head_fs, style)); continue
        if style == "sub":
            rendered.append((text, 11.5, style)); continue
        cpl = int((w - 2 * pad) / (body_fs * 0.56))
        for ln in wrap(text, cpl):
            rendered.append((ln, body_fs, style))
    def line_h(style, fs):
        return {"gap": 8, "head": 20, "sub": 18, "body": lh}[style]
    total = sum(line_h(s, f) for _, f, s in rendered) + 2 * pad
    out = ['  <g id="legend">\n',
           f'    <rect x="{x0}" y="{y0}" width="{w}" height="{total:g}" rx="6" fill="#ffffff" fill-opacity="0.92" stroke="#b9c5d6"/>\n']
    cy = y0 + pad
    for text, fs, style in rendered:
        hgt = line_h(style, fs)
        if text:
            baseline = cy + hgt / 2
            if style == "head":
                out.append(f'    <text x="{x0 + pad}" y="{baseline:g}" class="h l" font-size="{fs}">{esc(text)}</text>\n')
            elif style == "sub":
                out.append(f'    <text x="{x0 + pad}" y="{baseline:g}" class="h l" font-size="{fs}" fill-opacity="0.72">{esc(text)}</text>\n')
            else:
                out.append(f'    <text x="{x0 + pad}" y="{baseline:g}" class="l" font-size="{fs}">{esc(text)}</text>\n')
        cy += hgt
    out.append('  </g>\n')
    return "".join(out), total


def grid_svg():
    """Low-opacity 1-tile grid; every 5th line is drawn darker."""
    out = []
    # vertical lines: x = 620 + 100n inside the yard, continuing across decor
    for n in range(-6, 35):
        x = X0 + n * CELL
        if not 0 < x < W:
            continue
        major = n % 5 == 0
        out.append(f'    <line x1="{x}" y1="0" x2="{x}" y2="3300" stroke-opacity="{0.34 if major else 0.16}" '
                   f'stroke-width="{0.9 if major else 0.6}"/>\n')
    for n in range(0, 35):
        y = Y0 + n * CELL
        if not 0 < y < 3300:
            continue
        major = n % 5 == 0
        out.append(f'    <line x1="0" y1="{y}" x2="{W}" y2="{y}" stroke-opacity="{0.34 if major else 0.16}" '
                   f'stroke-width="{0.9 if major else 0.6}"/>\n')
    return "".join(out)


def main():
    if not check():
        return 1
    order = ["terrain", "field", "path", "building", "pad", "dynamic", "overlay", "fence", "gate"]
    rank = {k: i for i, k in enumerate(order)}
    rank_o.update(rank)
    body = [render_cell(c) for c in sorted(cells, key=lambda c: (rank[c["kind"]], c["y"], c["x"]))]
    legend, legend_h = render_legend()
    css = "\n".join(
        f"    .k-{k} rect {{ fill: {v[0]}; stroke: {v[1]}; stroke-width: {v[2]};"
        + (f' stroke-dasharray: {v[3]};' if v[3] else "") + " }"
        for k, v in KIND_STYLE.items())
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" width="4040" height="4000" '
        'viewBox="0 0 4040 4000" role="img" aria-labelledby="map-title map-desc">\n'
        '  <title id="map-title">Egg Tower farm map</title>\n'
        '  <desc id="map-desc">Tile-based layout of the Egg Tower farm, 100 px per tile. '
        'See the legend in the upper-left corner for colours and shared rules.</desc>\n'
        '  <style>\n'
        '    text { font-family: Helvetica, Arial, sans-serif; fill: #1B1F24; text-anchor: middle; dominant-baseline: central; }\n'
        '    text.h { font-weight: 700; }\n'
        '    text.n { fill-opacity: 0.8; font-weight: 400; }\n'
        '    text.l { text-anchor: start; }\n'
        + css + "\n"
        '  </style>\n'
        '  <rect width="100%" height="100%" fill="#ffffff" />\n'
        '  <g id="map">\n' + "".join(body) + '  </g>\n'
        '  <g id="grid" fill="none" stroke="#1B1F24" stroke-width="0.6" stroke-opacity="0.16">\n'
        + grid_svg() +
        '  </g>\n'
        + legend +
        '</svg>\n'
    )
    with open(OUT, "w") as fh:
        fh.write(svg)
    print(f"wrote {OUT}: {len(cells)} cells, legend {legend_h:.0f}px, {len(svg)} bytes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
