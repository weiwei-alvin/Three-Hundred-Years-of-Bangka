"""Inspect the committed delivery GLBs in Blender without re-exporting them."""
import bpy
import sys
from pathlib import Path
from mathutils import Vector

folder = sys.argv[-1]
assert folder in ('gear', 'shelters')
paths = sorted(p for p in Path('assets', folder).glob('*.glb') if p.stem.endswith(('.low', '.high')))
assert len(paths) == 4
if folder == 'gear':
    paths.append(Path('pipeline/release/current/assets/act1-prop-clay_pot-v1-lod0.glb'))
for path in paths:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path.resolve()))
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    points = [obj.matrix_world @ Vector(v) for obj in meshes for v in obj.bound_box]
    height = max(p.z for p in points)
    assert abs(min(p.z for p in points)) < .001
    assert 1 < height < 5
    print(path, len(meshes), height)
