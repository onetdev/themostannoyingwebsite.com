"""Seeds the master Blender project from the shipped Egg Tower GLBs.

Run through `seed-blender.ts`; the job config is passed as JSON in the
EGG_TOWER_JOB environment variable:

    {"models": [{"name", "root", "source"}], "output": "path/to/models.blend"}

One scene is created per model and named after the output file (`coop-l1`,
`worker`, ...). Blender keeps object names unique per file, so imported
objects are stored as `<scene>__<node name>` and remember their real node name
in the `egg_tower_node` custom property (restored by `export_models.py`).
"""

import json
import os
import re
import sys

import bpy

JOB = json.loads(os.environ["EGG_TOWER_JOB"])
MODELS = JOB["models"]
OUTPUT = JOB["output"]

bpy.ops.wm.read_factory_settings(use_empty=True)
# Never leave a .blend1 backup next to the committed project file.
bpy.context.preferences.filepaths.save_version = 0
window = bpy.context.window


def dedupe_materials(imported):
    """Point duplicate material slots back at the first palette material.

    Blender appends .001/.002 to material names that already exist in the
    file. All scenes share the game palette, so reuse the first material with
    that base name and remove the copies.
    """
    for obj in imported:
        for slot in obj.material_slots:
            mat = slot.material
            if mat is None:
                continue
            base = re.sub(r"\.\d{3}$", "", mat.name)
            if base == mat.name:
                continue
            existing = bpy.data.materials.get(base)
            if existing is None:
                mat.name = base
            else:
                slot.material = existing
    for mat in list(bpy.data.materials):
        if mat.users == 0:
            bpy.data.materials.remove(mat)


for index, model in enumerate(MODELS):
    scene = window.scene if index == 0 else bpy.data.scenes.new(model["name"])
    if index == 0:
        scene.name = model["name"]
    window.scene = scene
    bpy.ops.import_scene.gltf(filepath=model["source"])
    imported = list(scene.objects)
    dedupe_materials(imported)
    names = set()
    for obj in imported:
        original = obj.name
        obj["egg_tower_node"] = original
        obj.name = f"{model['name']}__{original}"
        names.add(original)
    if model["root"] not in names:
        print(
            f"SEED_ERROR missing root {model['root']} in {model['name']}",
            file=sys.stderr,
        )
        sys.exit(1)
    print(f"SEEDED {model['name']} objects={len(imported)}")

# Remove scenes created by the factory startup that were never populated.
for scene in list(bpy.data.scenes):
    if scene.name not in {model["name"] for model in MODELS}:
        bpy.data.scenes.remove(scene)

os.makedirs(os.path.dirname(OUTPUT), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=OUTPUT)
print(f"SAVED {OUTPUT}")
