"""Bakes per-vertex ambient occlusion into each scene's `Color` attribute.

Run from `export_models.py` inside the same Blender process so the bake stays
ephemeral (the committed `.blend` master is never rewritten).

For every mesh object in a scene:
- cycle-bake ambient occlusion with Cycles into a `POINT`-domain color
  attribute (an attribute without corners keeps the exported vertex count
  identical to the source mesh),
- objects that share one mesh datablock (repeated planks, wheat sheaves, ...)
  are baked individually at their own transform and the results averaged into
  the shared datablock, so mesh sharing (and the GLB size) stays intact while
  every instance still contributes its own surroundings,
- reuse the authored `Color` attribute when the mesh already carries one
  (wheat's gradient vertex colors) by multiplying the baked occlusion into it,
- remap `[0, 1]` into `[floor, 1]` so toon shading keeps readable highlights.

The bake also places a temporary ground occluder at the model's base (z=0 in
the Blender scene, which maps to y=0 in the game) so wall bases, posts and feet
pick up grounded contact occlusion; the plane is removed before export.

Materials listed in `excludedMaterials` keep a flat `1.0` occlusion so glow /
emissive-like authored parts are not darkened when they light up.
"""

import bpy

DEFAULTS = {
    "distance": 1.5,
    "samples": 24,
    "floor": 0.55,
    "exponent": 0.8,
    "groundPlane": True,
    "groundSize": 40.0,
    "excludedMaterials": [],
}


def _ensure_world(scene, distance):
    world = bpy.data.worlds.get("EGG_TOWER_AO_WORLD")
    if world is None:
        world = bpy.data.worlds.new("EGG_TOWER_AO_WORLD")
        world.use_nodes = False
    world.light_settings.distance = distance
    world.light_settings.ao_factor = 1.0
    scene.world = world


def _select_only(obj):
    for other in bpy.context.scene.objects:
        try:
            other.select_set(False)
        except RuntimeError:
            pass
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def _bake_object(obj):
    _select_only(obj)
    mesh = obj.data
    for attr in list(mesh.color_attributes):
        if attr.name.startswith("AO_BAKE"):
            mesh.color_attributes.remove(attr)
    tmp = mesh.color_attributes.new(
        name="AO_BAKE", type="FLOAT_COLOR", domain="POINT"
    )
    mesh.color_attributes.active_color = tmp
    mesh.color_attributes.render_color_index = [
        a.name for a in mesh.color_attributes
    ].index(tmp.name)
    result = bpy.ops.object.bake(type="AO")
    if "FINISHED" not in result:
        raise RuntimeError(f"AO bake failed on {obj.name}: {result}")
    # Blender can rename the active attribute when a name collides; read back
    # whichever attribute the renderer wrote to.
    return mesh.color_attributes[mesh.color_attributes.render_color_index]


def _remap(value, floor, exponent):
    clamped = max(0.0, min(1.0, value))
    shaped = clamped**exponent if exponent != 1.0 else clamped
    return floor + (1.0 - floor) * shaped


def _combine_into_color(mesh, ao_values, settings):
    """Writes remapped AO into `mesh`'s active `Color` attribute.

    `ao_values` is the raw baked occlusion per vertex (0..1), averaged across
    the instances that share this mesh datablock. Meshes that already carry an
    authored `Color` attribute (wheat gradients) keep their domain and have AO
    multiplied in, so authored vertex tints survive the bake.
    """
    existing = mesh.color_attributes.get("Color")
    if existing is not None and existing.domain == "POINT" and len(existing.data) == len(ao_values):
        for i, raw in enumerate(ao_values):
            ao = _remap(raw, settings["floor"], settings["exponent"])
            color = existing.data[i].color
            existing.data[i].color = (
                color[0] * ao,
                color[1] * ao,
                color[2] * ao,
                1.0,
            )
        final = existing
    elif existing is not None and existing.domain == "CORNER":
        vertices = [0] * len(mesh.loops)
        mesh.loops.foreach_get("vertex_index", vertices)
        for i, vertex_index in enumerate(vertices):
            raw = ao_values[vertex_index]
            ao = _remap(raw, settings["floor"], settings["exponent"])
            color = existing.data[i].color
            existing.data[i].color = (
                color[0] * ao,
                color[1] * ao,
                color[2] * ao,
                1.0,
            )
        final = existing
    else:
        if existing is not None:
            # A stale attribute with an incompatible domain/length; replace it.
            mesh.color_attributes.remove(existing)
        final = mesh.color_attributes.new(
            name="Color", type="FLOAT_COLOR", domain="POINT"
        )
        for i, raw in enumerate(ao_values):
            ao = _remap(raw, settings["floor"], settings["exponent"])
            final.data[i].color = (ao, ao, ao, 1.0)
    for attr in list(mesh.color_attributes):
        if attr.name.startswith("AO_BAKE") or attr.name.startswith("AO_COMBINED"):
            mesh.color_attributes.remove(attr)
    mesh.color_attributes.active_color = final
    mesh.color_attributes.render_color_index = [
        a.name for a in mesh.color_attributes
    ].index("Color")


def _cleanup_temp(mesh):
    for attr in list(mesh.color_attributes):
        if attr.name.startswith("AO_BAKE"):
            mesh.color_attributes.remove(attr)


def _excluded_by_material(obj, excluded):
    if not excluded:
        return False
    materials = [slot.material for slot in obj.material_slots if slot.material]
    if not materials:
        return False
    return all(material.name in excluded for material in materials)


def _write_flat_ao(obj):
    mesh = obj.data
    for attr in list(mesh.color_attributes):
        if attr.name.startswith("AO_BAKE"):
            mesh.color_attributes.remove(attr)
    existing = mesh.color_attributes.get("Color")
    if existing is None:
        color = mesh.color_attributes.new(
            name="Color", type="FLOAT_COLOR", domain="POINT"
        )
        for i in range(len(color.data)):
            color.data[i].color = (1.0, 1.0, 1.0, 1.0)
        existing = color
    mesh.color_attributes.active_color = existing
    mesh.color_attributes.render_color_index = [
        a.name for a in mesh.color_attributes
    ].index(existing.name)


def _bake_mesh_objects(mesh_objects, settings):
    """Bakes every object sharing one mesh and averages the AO per vertex."""
    totals = None
    count = 0
    for obj in mesh_objects:
        baked = _bake_object(obj)
        values = [baked.data[i].color[0] for i in range(len(baked.data))]
        if totals is None:
            totals = [0.0] * len(values)
        if len(totals) != len(values):
            raise RuntimeError(f"inconsistent vertex count for {obj.name}")
        for i, value in enumerate(values):
            totals[i] += value
        count += 1
        _cleanup_temp(obj.data)
    return [total / count for total in totals]


def _add_ground_plane(scene, size):
    """Adds a temporary horizontal occluder at the scene floor (world z=0)."""
    mesh = bpy.data.meshes.new("AO_GROUND_MESH")
    half = size / 2.0
    mesh.from_pydata(
        [(-half, -half, 0.0), (half, -half, 0.0), (half, half, 0.0), (-half, half, 0.0)],
        [],
        [(0, 1, 2, 3)],
    )
    mesh.update()
    obj = bpy.data.objects.new("AO_GROUND", mesh)
    scene.collection.objects.link(obj)
    obj.location = (0.0, 0.0, -0.01)
    return obj


def _remove_ground_plane(scene, obj):
    mesh = obj.data
    bpy.data.objects.remove(obj, do_unlink=True)
    if mesh.users == 0:
        bpy.data.meshes.remove(mesh)


def bake_scene(scene, overrides=None):
    """Bakes AO into every mesh object of one scene; returns a value summary."""
    settings = dict(DEFAULTS)
    if overrides:
        settings.update(overrides)
    _ensure_world(scene, settings["distance"])
    window = bpy.context.window
    previous_scene = window.scene
    window.scene = scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = settings["samples"]
    scene.cycles.use_denoising = False
    scene.render.bake.target = "VERTEX_COLORS"

    ground = (
        _add_ground_plane(scene, settings["groundSize"])
        if settings["groundPlane"]
        else None
    )
    try:
        meshes = [obj for obj in scene.objects if obj.type == "MESH" and obj is not ground]
        # Group objects by shared mesh datablock: bake each instance at its own
        # transform, then average the AO onto the shared mesh so the GLB keeps
        # its mesh reuse instead of duplicating every instance.
        by_mesh = {}
        for obj in meshes:
            by_mesh.setdefault(obj.data.name, []).append(obj)

        excluded = set(settings["excludedMaterials"])
        lowest = 1.0
        highest = 0.0
        for objects in by_mesh.values():
            mesh = objects[0].data
            if all(_excluded_by_material(obj, excluded) for obj in objects):
                _write_flat_ao(objects[0])
                continue
            if len(objects) > 1:
                # Temporary per-object copies let each instance bake at its own
                # transform; the copies are dropped once the AO is folded back into
                # the shared mesh so the exported GLB keeps mesh reuse.
                for obj in objects[1:]:
                    obj.data = obj.data.copy()
                ao_values = _bake_mesh_objects(objects, settings)
                for obj in objects[1:]:
                    obj.data = mesh
            else:
                ao_values = _bake_mesh_objects(objects, settings)
            for value in ao_values:
                lowest = min(lowest, value)
                highest = max(highest, value)
            _combine_into_color(mesh, ao_values, settings)
    finally:
        if ground is not None:
            _remove_ground_plane(scene, ground)
    window.scene = previous_scene
    return {
        "meshes": len(meshes),
        "min": lowest,
        "max": highest,
    }
