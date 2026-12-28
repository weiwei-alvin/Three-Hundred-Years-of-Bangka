"""Project-owned folded, two-sided botanical detail. Blender Z up, metres."""
import bpy
import sys
name, path = sys.argv[-2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
length, width, fold = {'reeds': (.34, .059, .033), 'canoe': (.57, .12, .024), 'banyan': (.34, .081, .04)}[name]
verts = [(0, 0, 0), (width, 0, length*.4), (0, fold, length*.5),
         (-width, 0, length*.4), (0, 0, length)]
mesh = bpy.data.meshes.new(name)
mesh.from_pydata(verts, [], [(0, 1, 2), (2, 1, 4), (0, 2, 3), (3, 2, 4)])
mesh.update()
part = bpy.data.objects.new(name, mesh)
bpy.context.scene.collection.objects.link(part)
mat = bpy.data.materials.new(name)
mat.diffuse_color = (.35, .42, .08, 1)
mesh.materials.append(mat)
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True)
