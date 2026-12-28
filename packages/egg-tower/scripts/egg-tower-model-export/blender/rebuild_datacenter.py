"""Rebuilds the data-center GLB scenes as a 5x5 lot of five 1x5 strips.

The strips are laid from the bushes edge (south, world +Z / Blender -Y)
towards the wheat field (north, world -Z / Blender +Y):
  levels 1-4: one continuous building strip per level
  level 5:    the north-most strip is a 1x5 rooftop AC unit strip

Run with Blender:
  blender -b assets-src/egg-tower/models.blend --python scripts/egg-tower-model-export/blender/rebuild_datacenter.py
"""
import bpy

OLD_SCENES = ['tower-l1', 'tower-l2', 'tower-l3', 'tower-l4', 'tower-l5']
NEW_NAMES = [f'datacenter-l{level}' for level in range(1, 6)]
STRIP_WIDTH = 5.0
STRIP_DEPTH = 1.0
STRIP_HEIGHT = 2.04
BASE_HEIGHT = 1.05


def remove_old_scenes():
    for name in OLD_SCENES:
        scene = bpy.data.scenes.get(name)
        if scene is None:
            continue
        for obj in list(scene.objects):
            bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.scenes.remove(scene)


def prefixed_material(name):
    existing = bpy.data.materials.get(name)
    if existing is not None:
        return existing
    if name == 'fenceDark':
        return None
    old = bpy.data.materials.get(name.replace('datacenter', 'skyscraper'))
    if old is not None:
        mat = old.copy()
        mat.name = name
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    return mat


def register(scene, root, obj, node_name, material):
    obj.name = f'{scene.name}__{node_name}'
    obj.data.name = f'{scene.name}__{node_name}'
    obj.data.materials.clear()
    obj.data.materials.append(material)
    obj['egg_tower_node'] = node_name
    obj.parent = root
    return obj


def add_box(scene, root, node_name, material, location, scale, rotation=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=location)
    obj = bpy.context.active_object
    obj.scale = scale
    obj.rotation_euler = rotation
    return register(scene, root, obj, node_name, material)


def add_cylinder(scene, root, node_name, material, location, scale, rotation=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=12, radius=0.5, depth=1.0, location=location
    )
    obj = bpy.context.active_object
    obj.scale = scale
    obj.rotation_euler = rotation
    return register(scene, root, obj, node_name, material)


def add_fence(scene, root, fence_material):
    for i, (loc, scale) in enumerate(
        [
            ((0.0, 2.46, 0.03), (4.94, 0.08, 0.06)),
            ((-2.46, 0.0, 0.03), (0.08, 4.94, 0.06)),
            ((0.0, -2.46, 0.03), (4.94, 0.08, 0.06)),
            ((2.46, 0.0, 0.03), (0.08, 4.94, 0.06)),
        ]
    ):
        add_box(scene, root, f'fenceDark-{i}', fence_material, loc, scale)


def add_window(scene, root, material, node_name, x, y, z):
    add_box(
        scene,
        root,
        node_name,
        material,
        (x, y, z),
        (0.12, 0.04, 0.12),
    )


def build_building_strip(scene, root, materials, strip_index, strip_y, seed):
    add_box(
        scene,
        root,
        f'datacenterConcrete-{strip_index}',
        materials['datacenterConcrete'],
        (0.0, strip_y, BASE_HEIGHT),
        (STRIP_WIDTH, STRIP_DEPTH, STRIP_HEIGHT),
    )
    # Thin dark band on the strip's long faces and both end caps.
    for face, sign in (('south', -1.0), ('north', 1.0)):
        add_box(
            scene,
            root,
            f'datacenterDark-{strip_index}-{face}',
            materials['datacenterDark'],
            (0.0, strip_y + sign * (STRIP_DEPTH / 2 + 0.006), 1.01),
            (4.64, 0.02, 0.92),
        )
    for end, sign in (('west', -1.0), ('east', 1.0)):
        add_box(
            scene,
            root,
            f'datacenterDark-{strip_index}-{end}',
            materials['datacenterDark'],
            (sign * (STRIP_WIDTH / 2 + 0.006), strip_y, 1.01),
            (0.02, 0.84, 0.92),
        )
    add_box(
        scene,
        root,
        f'datacenterFrame-{strip_index}',
        materials['datacenterFrame'],
        (0.0, strip_y, STRIP_HEIGHT + 0.02),
        (STRIP_WIDTH + 0.04, STRIP_DEPTH + 0.04, 0.08),
    )

    columns = [-1.86, -1.24, -0.62, 0.0, 0.62, 1.24, 1.86]
    for row, z in enumerate((0.756, 1.256)):
        for column, x in enumerate(columns):
            lit = (column * 3 + row * 5 + strip_index * 7 + seed) % 5 != 0
            material = (
                materials['datacenterGlassLit'] if lit else materials['datacenterGlass']
            )
            base = (
                f'datacenterGlassLit-{strip_index}-{row}-{column}'
                if lit
                else f'datacenterGlass-{strip_index}-{row}-{column}'
            )
            for face, sign in (('south', -1.0), ('north', 1.0)):
                add_window(
                    scene,
                    root,
                    material,
                    f'{base}-{face}',
                    x,
                    strip_y + sign * (STRIP_DEPTH / 2 + 0.03),
                    z,
                )


def build_ac_strip(scene, root, materials, strip_index, strip_y):
    add_box(
        scene,
        root,
        f'datacenterConcrete-{strip_index}',
        materials['datacenterConcrete'],
        (0.0, strip_y, 0.3),
        (STRIP_WIDTH, STRIP_DEPTH, 0.6),
    )
    add_box(
        scene,
        root,
        f'datacenterFrame-{strip_index}',
        materials['datacenterFrame'],
        (0.0, strip_y, 0.64),
        (STRIP_WIDTH + 0.04, STRIP_DEPTH + 0.04, 0.08),
    )
    add_box(
        scene,
        root,
        f'datacenterRoof-{strip_index}',
        materials['datacenterRoof'],
        (0.0, strip_y, 0.72),
        (STRIP_WIDTH - 0.3, STRIP_DEPTH - 0.25, 0.12),
    )

    for index, x in enumerate((-1.8, -0.6, 0.6, 1.8)):
        add_box(
            scene,
            root,
            f'datacenterUnit-{index}',
            materials['datacenterDark'],
            (x, strip_y, 1.15),
            (0.95, 0.68, 0.78),
        )
        add_box(
            scene,
            root,
            f'datacenterUnitTrim-{index}',
            materials['datacenterFrame'],
            (x, strip_y, 1.55),
            (1.02, 0.75, 0.08),
        )
        add_cylinder(
            scene,
            root,
            f'datacenterFan-{index}',
            materials['datacenterFrame'],
            (x, strip_y, 1.61),
            (0.56, 0.56, 0.06),
        )
        add_box(
            scene,
            root,
            f'datacenterVent-{index}',
            materials['datacenterConcrete'],
            (x, strip_y - 0.36, 1.16),
            (0.55, 0.04, 0.32),
        )

    mast_x = 2.2
    add_cylinder(
        scene,
        root,
        'datacenterAntenna-0',
        materials['datacenterFrame'],
        (mast_x, strip_y, 2.05),
        (0.08, 0.08, 1.9),
    )
    add_cylinder(
        scene,
        root,
        'datacenterAntenna-1',
        materials['datacenterAntenna'],
        (mast_x, strip_y, 3.08),
        (0.16, 0.16, 0.16),
    )


def build_scene(scene_name, level, materials):
    scene = bpy.data.scenes.new(scene_name)
    bpy.context.window.scene = scene
    root = bpy.data.objects.new(f'{scene_name}__datacenter', None)
    root.empty_display_size = 0.5
    root['egg_tower_node'] = 'datacenter'
    scene.collection.objects.link(root)

    add_fence(scene, root, materials['fenceDark'])
    for strip in range(1, 5):
        if strip > level:
            break
        # Blender -Y maps to three.js +Z (south, towards the bushes strip).
        strip_y = -2.0 + (strip - 1) * 1.0
        build_building_strip(scene, root, materials, strip, strip_y, level * 11)
    if level >= 5:
        build_ac_strip(scene, root, materials, 5, 2.0)
    return scene


def main():
    remove_old_scenes()
    materials = {
        'datacenterConcrete': prefixed_material('datacenterConcrete'),
        'datacenterDark': prefixed_material('datacenterDark'),
        'datacenterFrame': prefixed_material('datacenterFrame'),
        'datacenterGlass': prefixed_material('datacenterGlass'),
        'datacenterGlassLit': prefixed_material('datacenterGlassLit'),
        'datacenterRoof': prefixed_material('datacenterRoof'),
        'datacenterAntenna': prefixed_material('datacenterAntenna'),
    }
    materials['fenceDark'] = bpy.data.materials.get('fenceDark')
    for level, scene_name in enumerate(NEW_NAMES, start=1):
        build_scene(scene_name, level, materials)

    for material in list(bpy.data.materials):
        if material.name.startswith('skyscraper'):
            bpy.data.materials.remove(material)

    # Drop orphaned meshes from the removed tower scenes so the .blend stays tidy.
    for mesh in list(bpy.data.meshes):
        if mesh.users == 0:
            bpy.data.meshes.remove(mesh)

    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
    print('REBUILT', ', '.join(NEW_NAMES))


main()
