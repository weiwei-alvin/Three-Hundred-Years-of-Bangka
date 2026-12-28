"""Parametric Blender generator for BK-12 riverbank gear.

Supported Blender range: 4.0–4.5 LTS (RNA-compatible with 4.2+ export_vertex_color and 5.x;
canonical published build verified on Blender 4.0.2).

Generates two self-owned glTF 2.0 parent assets (metres, Y-up, grounded at y=0):
  1. fishing-net.parent.glb  (node: act1-fishing-net)
  2. carrying-pole.parent.glb (node: act1-carrying-pole)

Game (x, y, z) converts to Blender (x, -z, y); export_yup=True maps back to (x, y, z).
Fixed seed = 312 for deterministic geometry.
"""

import math
import os
import random
import sys
try:
    import bpy
    from mathutils import Vector
except ImportError:
    bpy = None
    Vector = None
from math import cos, pi, sin, tau

SUPPORTED_BLENDER_RANGE = '4.0–4.5 LTS (RNA-compatible with 4.2+ export_vertex_color and 5.x)'


def build_gltf_export_kwargs(filepath, rna_props=None):
    """Build bpy.ops.export_scene.gltf kwargs compatible across Blender 4.0–4.5+ / 5.x."""
    props = rna_props if rna_props is not None else bpy.ops.export_scene.gltf.get_rna_type().properties
    kwargs = {
        'filepath': filepath,
        'export_format': 'GLB',
        'export_yup': True,
    }
    optional = {
        'export_normals': True,
        'export_texcoords': True,
        'export_materials': 'EXPORT',
        'export_cameras': False,
        'export_lights': False,
    }
    for key, val in optional.items():
        if key in props:
            kwargs[key] = val
    # Blender 4.2+ removed export_colors (bool) and replaced it with export_vertex_color (enum).
    if 'export_vertex_color' in props:
        prop = props['export_vertex_color']
        enum_items = getattr(prop, 'enum_items', None)
        if enum_items is not None:
            enum_ids = {getattr(item, 'identifier', item) for item in enum_items}
        elif isinstance(prop, (set, list, tuple)):
            enum_ids = set(prop)
        else:
            enum_ids = {'NONE'}
        if 'NONE' in enum_ids:
            kwargs['export_vertex_color'] = 'NONE'
    elif 'export_colors' in props:
        kwargs['export_colors'] = False
    return kwargs


class MeshBuilder:
    def __init__(self, name, material_specs):
        self.name = name
        self.material_specs = material_specs
        self.verts = []
        self.faces = []
        self.face_uvs = []
        self.slots = []

    def _to_blender(self, p):
        return (float(p[0]), float(-p[2]), float(p[1]))

    def sweep(self, rings, slot, cap_start=True, cap_end=True, u_scale=1.0, v_scale=1.0):
        """Sweep a list of cross-section rings [(x,y,z), ...] with clean tube UVs."""
        n = len(rings[0])
        m = len(rings)
        base = len(self.verts)
        for ring in rings:
            for p in ring:
                self.verts.append(self._to_blender(p))

        # Compute cumulative arc length along ring centers for smooth V coords
        centers = [
            Vector((
                sum(p[0] for p in r) / n,
                sum(p[1] for p in r) / n,
                sum(p[2] for p in r) / n,
            ))
            for r in rings
        ]
        v_coords = [0.0]
        for j in range(1, m):
            v_coords.append(v_coords[-1] + (centers[j] - centers[j - 1]).length * v_scale)

        for j in range(m - 1):
            v0 = v_coords[j]
            v1 = v_coords[j + 1]
            for i in range(n):
                i_next = (i + 1) % n
                a = base + j * n + i
                b = base + j * n + i_next
                c = base + (j + 1) * n + i_next
                d = base + (j + 1) * n + i
                u0 = (i / n) * u_scale
                u1 = ((i + 1) / n) * u_scale
                self.faces.append((a, b, c, d))
                self.face_uvs.append(((u0, v0), (u1, v0), (u1, v1), (u0, v1)))
                self.slots.append(slot)

        if cap_start:
            idx = tuple(reversed(range(base, base + n)))
            uvs = tuple(
                (0.5 + 0.4 * cos(tau * k / n), 0.5 + 0.4 * sin(tau * k / n))
                for k in range(n)
            )
            self.faces.append(idx)
            self.face_uvs.append(uvs)
            self.slots.append(slot)

        if cap_end:
            last = base + (m - 1) * n
            idx = tuple(range(last, last + n))
            uvs = tuple(
                (0.5 + 0.4 * cos(tau * k / n), 0.5 + 0.4 * sin(tau * k / n))
                for k in range(n)
            )
            self.faces.append(idx)
            self.face_uvs.append(uvs)
            self.slots.append(slot)

    def add_tube(self, path, radii, sides, slot, cap=True, u_scale=1.0, v_scale=2.0):
        """Sweep a circular tube along a 3D path in game coordinates."""
        if isinstance(radii, (int, float)):
            radii = [float(radii)] * len(path)
        rings = []
        prev_u = None
        for i, pt in enumerate(path):
            p_prev = Vector(path[max(i - 1, 0)])
            p_next = Vector(path[min(i + 1, len(path) - 1)])
            t = p_next - p_prev
            if t.length < 1e-8:
                t = Vector((0.0, 1.0, 0.0))
            else:
                t.normalize()
            if prev_u is None:
                ref = Vector((0.0, 0.0, 1.0)) if abs(t.y) > 0.92 else Vector((0.0, 1.0, 0.0))
                u = t.cross(ref)
                if u.length < 1e-8:
                    u = t.cross(Vector((1.0, 0.0, 0.0)))
                u.normalize()
            else:
                # Parallel transport frame to prevent twisting
                u = prev_u - t * prev_u.dot(t)
                if u.length < 1e-8:
                    u = t.orthogonal()
                u.normalize()
            prev_u = u
            v = t.cross(u).normalized()
            r = radii[i]
            center = Vector(pt)
            ring = [
                tuple(center + r * (cos(tau * k / sides) * u + sin(tau * k / sides) * v))
                for k in range(sides)
            ]
            rings.append(ring)
        self.sweep(rings, slot, cap_start=cap, cap_end=cap, u_scale=u_scale, v_scale=v_scale)

    def add_bead(self, center, rx, ry, rz, sides, slot):
        """Add a compact rounded knot bead or river pebble."""
        cx, cy, cz = center
        lat = [-0.82, -0.32, 0.32, 0.82]
        rings = []
        for s in lat:
            ring_r = math.sqrt(max(0.05, 1.0 - s * s))
            ring = [
                (
                    cx + rx * ring_r * cos(tau * k / sides),
                    cy + ry * s,
                    cz + rz * ring_r * sin(tau * k / sides),
                )
                for k in range(sides)
            ]
            rings.append(ring)
        self.sweep(rings, slot, cap_start=True, cap_end=True, u_scale=1.0, v_scale=4.0)

    def export_glb(self, filepath):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.context.scene.unit_settings.system = 'METRIC'

        mesh = bpy.data.meshes.new(self.name + '_mesh')
        mesh.from_pydata(self.verts, [], self.faces)
        mesh.validate(verbose=False)

        uv_layer = mesh.uv_layers.new(name='UVMap')
        for poly, uvs, slot in zip(mesh.polygons, self.face_uvs, self.slots):
            poly.material_index = slot
            poly.use_smooth = True
            for loop_idx, uv in zip(poly.loop_indices, uvs):
                uv_layer.data[loop_idx].uv = uv

        for mat_name, color, rough in self.material_specs:
            mat = bpy.data.materials.new(mat_name)
            mat.use_nodes = True
            bsdf = mat.node_tree.nodes.get('Principled BSDF')
            bsdf.inputs['Base Color'].default_value = color
            bsdf.inputs['Roughness'].default_value = rough
            if 'Metallic' in bsdf.inputs:
                bsdf.inputs['Metallic'].default_value = 0.0
            mesh.materials.append(mat)

        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)

        bpy.ops.export_scene.gltf(**build_gltf_export_kwargs(filepath))
        return len(mesh.vertices), sum(len(p.vertices) - 2 for p in mesh.polygons)


def build_fishing_net(filepath):
    rng = random.Random(312)
    # 3 materials max: timber (poles/braces), twine (open net strands), rope_knot (head/foot rope, lashings, knots, pebbles)
    mb = MeshBuilder(
        'act1-fishing-net',
        [
            ('timber', (0.48, 0.30, 0.16, 1.0), 0.78),
            ('twine', (0.64, 0.50, 0.32, 1.0), 0.90),
            ('rope_knot', (0.38, 0.27, 0.16, 1.0), 0.86),
        ],
    )

    # 1. Two slightly splayed grounded driftwood/bamboo drying stakes with bark collars
    for side in (-1, 1):
        stake_steps = 9
        stake_path = []
        stake_radii = []
        for k in range(stake_steps):
            t = k / (stake_steps - 1)
            x = side * (1.32 + 0.09 * t + 0.015 * sin(t * pi))
            y = 2.49 * t
            z = 0.014 * sin(t * pi * 1.5 + side)
            r = 0.072 - 0.018 * t + 0.004 * sin(t * pi * 4.0)
            stake_path.append((x, y, z))
            stake_radii.append(r)
        # Ensure base ring sits strictly on y=0.0
        mb.add_tube(stake_path, stake_radii, sides=10, slot=0, cap=True, u_scale=1.0, v_scale=0.9)

        # Raised bark / bamboo collars at 3 heights along each stake
        for cy_frac in (0.24, 0.55, 0.84):
            cx = side * (1.32 + 0.09 * cy_frac + 0.015 * sin(cy_frac * pi))
            cy = 2.49 * cy_frac
            cz = 0.014 * sin(cy_frac * pi * 1.5 + side)
            r_base = 0.072 - 0.018 * cy_frac
            collar_rings = []
            for dy, dr in ((-0.028, r_base * 1.02), (0.0, r_base * 1.24), (0.028, r_base * 1.02)):
                collar_rings.append([
                    (
                        cx + dr * cos(tau * k / 10),
                        cy + dy,
                        cz + dr * sin(tau * k / 10),
                    )
                    for k in range(10)
                ])
            mb.sweep(collar_rings, slot=0, cap_start=True, cap_end=True, u_scale=1.0, v_scale=3.0)

        # Angled rear cross-prop brace grounded at y=0.0
        bx0 = side * 1.38
        bz0 = -0.38
        bx1 = side * 1.355
        by1 = 0.96
        bz1 = -0.02
        brace_path = [
            (bx0 + (bx1 - bx0) * (k / 4), by1 * (k / 4), bz0 + (bz1 - bz0) * (k / 4))
            for k in range(5)
        ]
        brace_radii = [0.044 - 0.008 * (k / 4) for k in range(5)]
        mb.add_tube(brace_path, brace_radii, sides=8, slot=0, cap=True, u_scale=1.0, v_scale=1.2)

        # Rope lashing where cross-prop meets the stake
        lash_path = []
        for k in range(16):
            a = tau * (k / 6.0)
            lx = side * 1.352 + 0.088 * cos(a)
            ly = 0.86 + 0.008 * k
            lz = -0.02 + 0.088 * sin(a)
            lash_path.append((lx, ly, lz))
        mb.add_tube(lash_path, 0.015, sides=5, slot=2, cap=True, u_scale=1.0, v_scale=4.0)

        # Top head-rope wrapped lashing around the stake at y ~ 2.13..2.26
        top_lash = []
        for k in range(20):
            a = tau * (k / 6.5)
            lx = side * 1.398 + 0.072 * cos(a)
            ly = 2.12 + 0.007 * k
            lz = 0.012 + 0.072 * sin(a)
            top_lash.append((lx, ly, lz))
        mb.add_tube(top_lash, 0.017, sides=5, slot=2, cap=True, u_scale=1.0, v_scale=4.0)

    # 2. Catenary-draped open twine net grid (12x8 discrete cells, real open holes!)
    def net_pt(i, j):
        x = (i - 6) * 0.226
        y = 2.19 - j * 0.172 - 0.43 * sin(i * pi / 12.0)
        z = 0.14 * sin(j * 0.5) + 0.018 * sin(i * 0.65 + j * 0.4)
        return (x, y, z)

    # Top head-rope (j=0) + horizontal twine rows (j=1..7) + weighted bottom foot-rope (j=8)
    for j in range(9):
        row_path = [net_pt(i, j) for i in range(13)]
        if j == 0:
            # Thick braided top head-rope tying into left/right stake lashings
            full_top = [(-1.39, 2.19, 0.01)] + row_path + [(1.39, 2.19, 0.01)]
            mb.add_tube(full_top, 0.026, sides=6, slot=2, cap=True, u_scale=1.0, v_scale=3.0)
        elif j == 8:
            # Weighted bottom foot-rope
            mb.add_tube(row_path, 0.020, sides=6, slot=2, cap=True, u_scale=1.0, v_scale=3.0)
        else:
            # Discrete twisted hemp twine horizontal strand
            mb.add_tube(row_path, 0.0115, sides=5, slot=1, cap=True, u_scale=1.0, v_scale=4.0)

    # Vertical twine columns (i=0..12)
    for i in range(13):
        col_path = [net_pt(i, j) for j in range(9)]
        r = 0.015 if i in (0, 12) else 0.011
        slot = 2 if i in (0, 12) else 1
        mb.add_tube(col_path, r, sides=5, slot=slot, cap=True, u_scale=1.0, v_scale=4.0)

    # Small knot beads at strand intersections
    for i in range(13):
        for j in range(9):
            if (i + j) % 2 == 0 or j in (0, 8):
                pt = net_pt(i, j)
                kr = 0.022 if j in (0, 8) else 0.018
                mb.add_bead(pt, kr, kr * 0.9, kr, sides=5, slot=2)

    # Weighted river pebbles tied along bottom foot-rope (no modern lead/plastic!)
    for i in (1, 3, 5, 7, 9, 11):
        px, py, pz = net_pt(i, 8)
        jx = rng.uniform(-0.008, 0.008)
        mb.add_bead((px + jx, py - 0.036, pz), 0.034, 0.028, 0.026, sides=7, slot=2)

    # Guarantee minY == 0.0 strictly (clamp any tiny floating tilt on stake bases)
    min_z = min(v[2] for v in mb.verts)
    if abs(min_z) > 1e-6:
        mb.verts = [(v[0], v[1], v[2] - min_z) for v in mb.verts]

    return mb.export_glb(filepath)


def build_carrying_pole(filepath):
    # 3 materials max: bamboo_pole, wood_bucket, rope_knot (hemp slings + dark split-bamboo bucket hoops)
    mb = MeshBuilder(
        'act1-carrying-pole',
        [
            ('bamboo_pole', (0.74, 0.56, 0.28, 1.0), 0.48),
            ('wood_bucket', (0.64, 0.42, 0.21, 1.0), 0.72),
            ('rope_knot', (0.36, 0.25, 0.14, 1.0), 0.88),
        ],
    )

    # 1. Curved flattened bamboo shoulder pole with raised node rings & carved end notches
    # Spans x in [-1.59, +1.59], gentle ergonomic arch around y = 1.15..1.24
    node_xs = [-1.32, -0.88, -0.44, 0.0, 0.44, 0.88, 1.32]
    notch_xs = [-1.15, 1.15]
    sample_xs = []
    # Dense deterministic x sampling including node ring peaks and end notches
    base_n = 40
    for k in range(base_n + 1):
        sample_xs.append(-1.59 + 3.18 * (k / base_n))
    for nx in node_xs:
        sample_xs.extend([nx - 0.024, nx, nx + 0.024])
    for cx in notch_xs:
        sample_xs.extend([cx - 0.035, cx, cx + 0.035])
    # Deduplicate sorted samples within 0.008m
    sample_xs.sort()
    xs = []
    for x in sample_xs:
        if not xs or abs(x - xs[-1]) > 0.008:
            xs.append(x)

    pole_rings = []
    sides = 12
    for x in xs:
        u_norm = x / 1.59  # -1..+1
        # Gentle upward arch at center, slight downward flex toward ends
        y_center = 1.16 + 0.075 * (1.0 - u_norm * u_norm)
        # Flattened bamboo cross-section: wider horizontally in Z, flatter vertically in Y
        taper = 1.0 - 0.22 * (u_norm * u_norm)
        half_z = 0.044 * taper
        half_y = 0.023 * taper

        # Raised bamboo node ring ridges
        node_bump = 0.0
        for nx in node_xs:
            d = abs(x - nx)
            if d < 0.026:
                node_bump = max(node_bump, 0.0075 * cos((d / 0.026) * (pi * 0.5)))

        # Carved end notches at sling seating points x = ±1.15
        notch_dip = 0.0
        for cx in notch_xs:
            d = abs(x - cx)
            if d < 0.036:
                notch_dip = max(notch_dip, 0.006 * cos((d / 0.036) * (pi * 0.5)))

        ring = []
        for k in range(sides):
            ang = tau * k / sides
            # Slightly flatter bottom (shoulder side) and curved upper bamboo skin
            ry = (half_y + node_bump) * sin(ang)
            if sin(ang) > 0:
                ry -= notch_dip * (sin(ang) ** 2)
            rz = (half_z + node_bump) * cos(ang)
            ring.append((x, y_center + ry, rz))
        pole_rings.append(ring)

    mb.sweep(pole_rings, slot=0, cap_start=True, cap_end=True, u_scale=1.0, v_scale=0.8)

    # 2. Two tapered wooden stave buckets with sunken hollow interiors & 3 split-bamboo hoops
    bucket_sides = 20
    for side in (-1, 1):
        bx = side * 1.15
        # Continuous manifold profile: bottom base -> outer wall -> top rim -> inner wall -> recessed hollow floor
        # Grounded flat at y = 0.0! Floor inside at y = 0.08 (hollow depth = 0.54 m!)
        profile = [
            (0.02, 0.000),  # tiny center ring at bottom base (closed by cap_start)
            (0.285, 0.000),
            (0.292, 0.015),
            (0.326, 0.180),
            (0.372, 0.400),
            (0.418, 0.605),
            (0.412, 0.620),
            (0.386, 0.620),
            (0.380, 0.600),
            (0.330, 0.360),
            (0.268, 0.095),
            (0.255, 0.080),
            (0.02, 0.080),  # recessed hollow floor center (closed by cap_end)
        ]
        bucket_rings = []
        for r, y in profile:
            ring = []
            for k in range(bucket_sides):
                ang = tau * k / bucket_sides
                # Subtle stave micro-scallop on outer wall
                stave = 1.0 + (0.006 if (r > 0.28 and y > 0.02 and y < 0.61) else 0.0) * (1 if k % 2 == 0 else -1)
                ring.append((bx + r * stave * cos(ang), y, r * stave * sin(ang)))
            bucket_rings.append(ring)
        mb.sweep(bucket_rings, slot=1, cap_start=True, cap_end=True, u_scale=2.0, v_scale=1.5)

        # Two wooden bucket ear lugs rising above rim at ±X for rope attachment
        for q in (-1, 1):
            lx = bx + q * 0.398
            lug_rings = []
            for ly, lw, ld in (
                (0.56, 0.022, 0.042),
                (0.62, 0.022, 0.044),
                (0.69, 0.018, 0.036),
                (0.71, 0.012, 0.024),
            ):
                lug_rings.append([
                    (lx - lw, ly, -ld),
                    (lx + lw, ly, -ld),
                    (lx + lw, ly, ld),
                    (lx - lw, ly, ld),
                ])
            mb.sweep(lug_rings, slot=1, cap_start=True, cap_end=True, u_scale=1.0, v_scale=3.0)

        # Three dark split-bamboo hoop bands (zero metal!) around each bucket
        for hy in (0.16, 0.38, 0.56):
            r_wall = 0.290 + (0.418 - 0.290) * (hy / 0.62)
            hoop_profile = [
                (r_wall + 0.001, hy - 0.024),
                (r_wall + 0.016, hy - 0.018),
                (r_wall + 0.017, hy + 0.018),
                (r_wall + 0.001, hy + 0.024),
            ]
            hoop_rings = []
            for hr, y in hoop_profile:
                hoop_rings.append([
                    (bx + hr * cos(tau * k / bucket_sides), y, hr * sin(tau * k / bucket_sides))
                    for k in range(bucket_sides)
                ])
            mb.sweep(hoop_rings, slot=2, cap_start=False, cap_end=False, u_scale=3.0, v_scale=6.0)

        # 3. Hemp rope slings knotted tightly at pole end x=±1.15 descending in V-pairs
        pole_y = 1.16 + 0.075 * (1.0 - (bx / 1.59) ** 2)
        # Wrapped knot collar tightly binding the bamboo pole
        knot_path = []
        for k in range(18):
            a = tau * (k / 5.5)
            kx = bx - 0.028 + 0.0033 * k
            ky = pole_y + 0.032 * sin(a)
            kz = 0.048 * cos(a)
            knot_path.append((kx, ky, kz))
        mb.add_tube(knot_path, 0.0125, sides=6, slot=2, cap=True, u_scale=1.0, v_scale=4.0)

        # V-pair hemp rope slings (front & back double strands descending to bucket lugs)
        for q in (-1, 1):
            for z_off in (-0.016, 0.016):
                p0 = Vector((bx + q * 0.015, pole_y - 0.012, z_off * 1.4))
                p1 = Vector((bx + q * 0.402, 0.665, z_off * 0.7))
                sling_path = []
                for step in range(7):
                    t = step / 6.0
                    pt = p0.lerp(p1, t)
                    # Slight natural tension bow outward
                    pt.x += q * 0.016 * sin(t * pi)
                    sling_path.append(tuple(pt))
                mb.add_tube(sling_path, 0.0135, sides=5, slot=2, cap=True, u_scale=1.0, v_scale=4.0)

            # Tie knot wrapped around each bucket ear lug
            lug_knot = []
            for k in range(10):
                a = tau * (k / 4.5)
                lug_knot.append((
                    bx + q * 0.398 + 0.032 * cos(a),
                    0.652 + 0.003 * k,
                    0.048 * sin(a),
                ))
            mb.add_tube(lug_knot, 0.011, sides=5, slot=2, cap=True, u_scale=1.0, v_scale=4.0)

    # Guarantee minY == 0.0 strictly
    min_z = min(v[2] for v in mb.verts)
    if abs(min_z) > 1e-6:
        mb.verts = [(v[0], v[1], v[2] - min_z) for v in mb.verts]

    return mb.export_glb(filepath)


def main():
    if bpy is None or Vector is None:
        raise SystemExit('Blender Python runtime (bpy/mathutils) is required to generate gear GLBs')
    out_dir = sys.argv[sys.argv.index('--') + 1]
    os.makedirs(out_dir, exist_ok=True)
    net_path = os.path.join(out_dir, 'fishing-net.parent.glb')
    pole_path = os.path.join(out_dir, 'carrying-pole.parent.glb')
    nv, nt = build_fishing_net(net_path)
    pv, pt = build_carrying_pole(pole_path)
    print(f'gear seed 312 blender={bpy.app.version_string} fishing-net=({nv}v,{nt}t) carrying-pole=({pv}v,{pt}t)')


if __name__ == '__main__':
    main()
