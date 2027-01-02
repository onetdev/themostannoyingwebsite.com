"""Exports every scene of the master Egg Tower Blender project to its own GLB.

Run through `export-blender.ts`; the job config is passed as JSON in the
EGG_TOWER_JOB environment variable:

    {"models": [{"name", "root", "output"}], "expected": ["coop-l1", ...],
     "ao": {"distance": 1.5, "samples": 24, "floor": 0.55,
            "excludedMaterials": ["datacenterGlassLit", "kitchenFire"]}}

Each scene is named after its output file (`coop-l1` -> `coop-l1.glb`). The
glTF scene gets a `<name>-scene` label so three's GLTFLoader does not rename
the root node when the scene and root share a name.

Before exporting, every mesh gets a baked vertex ambient-occlusion pass
(`vertex_ao.py`) written into its `Color` attribute and exported as glTF
`COLOR_0`, which the runtime multiplies into the toon diffuse color. Pass
`"ao": false` in the job to skip the bake (plain export).
"""

import json
import os
import sys

import bpy

# Blender does not add the script directory to sys.path for `--python`.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vertex_ao import bake_scene  # noqa: E402

JOB = json.loads(os.environ["EGG_TOWER_JOB"])
MODELS = JOB["models"]
EXPECTED = JOB["expected"]
AO_SETTINGS = JOB.get("ao", False)

window = bpy.context.window
scene_names = {scene.name for scene in bpy.data.scenes}
unknown = sorted(scene_names - set(EXPECTED))
missing = [model["name"] for model in MODELS if model["name"] not in scene_names]
if unknown:
    print(
        f"EXPORT_ERROR unknown scenes in .blend: {', '.join(unknown)}",
        file=sys.stderr,
    )
    sys.exit(1)
if missing:
    print(f"EXPORT_ERROR missing scenes: {', '.join(missing)}", file=sys.stderr)
    sys.exit(1)

for model in MODELS:
    scene = bpy.data.scenes[model["name"]]
    window.scene = scene
    objects = list(scene.objects)
    root = None
    for obj in objects:
        node_name = obj.get("egg_tower_node")
        if not node_name:
            print(
                f"EXPORT_ERROR {model['name']}: object {obj.name} has no egg_tower_node property",
                file=sys.stderr,
            )
            sys.exit(1)
        if node_name == model["root"]:
            root = obj
    if root is None:
        print(
            f"EXPORT_ERROR {model['name']}: root node {model['root']} not found",
            file=sys.stderr,
        )
        sys.exit(1)

    if AO_SETTINGS is not False:
        stats = bake_scene(scene, AO_SETTINGS or {})
        print(
            f"BAKED {model['name']} meshes={stats['meshes']} "
            f"min={stats['min']:.3f} max={stats['max']:.3f}"
        )

    # Restore real node names for export.
    stored = []
    for obj in objects:
        node_name = obj["egg_tower_node"]
        stored.append((obj, obj.name))
        obj.name = node_name
    previous_scene_name = scene.name
    scene.name = f"{model['name']}-scene"
    try:
        # Selection state is global to the object, not per scene: clear every
        # object in the file or objects from earlier scenes leak into this GLB.
        for other in bpy.data.objects:
            try:
                other.select_set(False)
            except RuntimeError:
                pass
        for obj in objects:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = root
        os.makedirs(os.path.dirname(model["output"]), exist_ok=True)
        bpy.ops.export_scene.gltf(
            filepath=model["output"],
            export_format="GLB",
            use_selection=True,
            use_active_scene=True,
            export_yup=True,
            export_apply=False,
            export_cameras=False,
            export_lights=False,
            export_extras=False,
            export_animations=False,
            # The baked AO lives in the active `Color` attribute; export it for
            # every material (the runtime's toon conversion enables
            # `vertexColors` automatically when COLOR_0 is present).
            export_vertex_color="ACTIVE",
            export_all_vertex_colors=False,
        )
        size = os.path.getsize(model["output"])
        print(f"EXPORTED {model['name']} {size}")
    finally:
        scene.name = previous_scene_name
        for obj, old_name in stored:
            obj.name = old_name
