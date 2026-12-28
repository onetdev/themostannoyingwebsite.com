"""Cleans up the coop GLBs: removes the legacy 4x4 fence, re-centers the house
footprint on the model origin, and bakes the sign anchor onto the runtime
yard's front fence.

The tiered coop GLBs historically carried a 4x4 fence (meshWire bars plus
low coopPlankDark rails/posts at extent ±2) and a sign anchor placed for that
old footprint. The runtime builds the 8x6 yard procedurally and offsets the
authored house onto the 3x3 chickenCoop tile, so the embedded fence is dead
geometry and the sign anchor must sit on the runtime yard's front fence.

Run with Blender:
  blender -b assets-src/egg-tower/models.blend --python scripts/egg-tower-model-export/blender/cleanup_coop.py
"""
import bpy
from mathutils import Vector

COOP_SCENES = ['coop-l1', 'coop-l2', 'coop-l3']
# Desired coopSign position in model space, in Blender coords (glTF Y-up
# (-0.71, 0.78, 4.54) converted to Blender (x, -z, y)).
SIGN_MODEL_SPACE = Vector((-0.75, -4.54, 0.78))


def is_legacy_fence(node_name, obj):
    if node_name.startswith('meshWire'):
        return True
    if not node_name.startswith('coopPlankDark'):
        return False
    x, y, z = obj.location
    return z < 0.5 and (abs(x) >= 1.95 or abs(y) >= 1.95)


def mesh_world_bounds(scene):
    bpy.context.view_layer.update()
    min_corner = Vector((1e9, 1e9, 1e9))
    max_corner = Vector((-1e9, -1e9, -1e9))
    for obj in scene.objects:
        if obj.type != 'MESH':
            continue
        for vertex in obj.data.vertices:
            world = obj.matrix_world @ vertex.co
            min_corner.x = min(min_corner.x, world.x)
            min_corner.y = min(min_corner.y, world.y)
            min_corner.z = min(min_corner.z, world.z)
            max_corner.x = max(max_corner.x, world.x)
            max_corner.y = max(max_corner.y, world.y)
            max_corner.z = max(max_corner.z, world.z)
    return min_corner, max_corner


def recenter_footprint(scene):
    """Shifts the authored content so the mesh footprint centers on the origin."""
    root = next(o for o in scene.objects if o.get('egg_tower_node') == 'coop')
    min_corner, max_corner = mesh_world_bounds(scene)
    shift_x = (min_corner.x + max_corner.x) / 2
    shift_y = (min_corner.y + max_corner.y) / 2
    for child in root.children:
        child.location.x -= shift_x
        child.location.y -= shift_y
    min_corner, _ = mesh_world_bounds(scene)
    if abs(min_corner.z) > 1e-4:
        for child in root.children:
            child.location.z -= min_corner.z
    bpy.context.view_layer.update()


def cleanup_scene(scene):
    bpy.context.window.scene = scene
    bpy.context.view_layer.update()
    removed = 0
    for obj in list(scene.objects):
        node_name = obj.get('egg_tower_node', '')
        if not node_name:
            continue
        if is_legacy_fence(node_name, obj):
            bpy.data.objects.remove(obj, do_unlink=True)
            removed += 1

    recenter_footprint(scene)

    sign = next(
        (o for o in scene.objects if o.get('egg_tower_node') == 'coopSign'),
        None,
    )
    if sign is not None:
        # coopSign sits under Node_2; the runtime offsets the mounted model by
        # COOP_HOUSE_MODEL_OFFSET, so bake the un-offset local position here.
        parent_world = (
            sign.parent.matrix_world.translation
            if sign.parent is not None
            else Vector((0.0, 0.0, 0.0))
        )
        sign.location = SIGN_MODEL_SPACE - parent_world
    return removed


def main():
    for name in COOP_SCENES:
        scene = bpy.data.scenes.get(name)
        if scene is None:
            raise RuntimeError(f'missing coop scene {name}')
        removed = cleanup_scene(scene)
        print(f'CLEANED {name} removed={removed}')

    for material in list(bpy.data.materials):
        if material.name == 'meshWire' and material.users == 0:
            bpy.data.materials.remove(material)

    for mesh in list(bpy.data.meshes):
        if mesh.users == 0:
            bpy.data.meshes.remove(mesh)

    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    print('SAVED', bpy.data.filepath)


main()
