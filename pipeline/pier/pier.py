"""Blender 4.3, metres. Convert the game's (x,y,z) to Blender (x,-z,y)."""
import bpy, sys, math, random
from mathutils import Vector
from math import sin, cos, tau

out = sys.argv[sys.argv.index('--') + 1]
rng = random.Random(300)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system = 'METRIC'
verts, faces, slots = [], [], []
width, spacing, pitch = 2.62, 2.88, .49

def sweep(rings, slot, cap=True):
    n = len(rings[0])
    base = len(verts)
    for ring in rings:
        verts.extend((x, -z, y) for x, y, z in ring)
    for j in range(len(rings)-1):
        for i in range(n):
            a = base + j*n + i
            b = base + j*n + (i+1)%n
            faces.append((a,b,b+n,a+n))
            slots.append(slot)
    if cap:
        last = base + (len(rings)-1)*n
        faces.extend([tuple(reversed(range(base,base+n))), tuple(range(last,last+n))])
        slots.extend([slot,slot])

def board(x,z,w,d,h,top,slot=0):
    # A small bevel catches the morning light.
    cut = min(.014,h/4)
    sweep([[(x+i*(w/2-c),y,z+j*(d/2-c)) for i,j in [(-1,1),(1,1),(1,-1),(-1,-1)]]
           for y,c in [(top-h,0),(top-cut,0),(top,cut)]],slot)

def post(x,z):
    angles = [tau*i/12 for i in range(12)]
    def ring(y,r):
        return [(x+r*cos(a),y,z-r*sin(a)) for a in angles]
    sweep([ring(-.5,.15),ring(.17,.15)],2)
    sweep([ring(.17,.145),ring(.92,.135),ring(.956,.122)],0)
    # Dark, narrow contact patch at the deck.
    sweep([ring(.14,.19),ring(.149,.151)],2,False)
    # Three helical wraps and a crossed tail.
    path = [(x+.164*cos(a),.585+.008*a,z+.164*sin(a)) for a in [tau*i/16 for i in range(49)]]
    cord(path + [(x+.17,.58,z+.05),(x+.15,.50,z+.09)],.027)

def cord(path,r):
    rings=[]
    for i,point in enumerate(path):
        tangent=(Vector(path[min(i+1,len(path)-1)])-Vector(path[max(i-1,0)])).normalized()
        u=tangent.orthogonal().normalized() if abs(tangent.y)>.96 else tangent.cross(Vector((0,1,0))).normalized()
        v=tangent.cross(u)
        rings.append([Vector(point)+r*(cos(a)*u+sin(a)*v) for a in [tau*j/6 for j in range(6)]])
    sweep(rings,1)

for i in range(26):
    board(0,-2.08-i*pitch,width+rng.uniform(-.014,.014),.48,.135,.142)
for side in (-1,1):
    x=side*1.29
    board(side,-8.20,.21,12.74,.19,.007,2)
    for i in range(5):
        z=-2.49-i*spacing
        post(x,z)
        if i<4:
            cord([(x,.671-.245*sin(t*math.pi/10),z-spacing*t/10) for t in range(11)],.032)

mesh=bpy.data.meshes.new('pier')
mesh.from_pydata(verts,[],faces)
mesh.validate()
obj=bpy.data.objects.new('act1-ferry',mesh)
bpy.context.collection.objects.link(obj)
for name,color,rough in [('wet',(.43,.208,.086,1),.32),('hemp',(.76,.47,.195,1),.86),('waterline',(.091,.041,.019,1),.56)]:
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=color
    p.inputs['Roughness'].default_value=rough
    mesh.materials.append(m)
uv=mesh.uv_layers.new()
for poly,slot in zip(mesh.polygons,slots):
    poly.material_index=slot
    for index in poly.loop_indices:
        x,y,z=mesh.vertices[mesh.loops[index].vertex_index].co
        uv.data[index].uv=(x/2.62+z,y*.67+z*.27)
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_yup=True,export_cameras=False,export_lights=False)
print('pier seed 300',bpy.app.version_string,sys.version,len(verts),len(faces))
