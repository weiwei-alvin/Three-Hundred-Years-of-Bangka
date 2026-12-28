"""Shared parametric Blender generator for Act 1 shelters (BK-11).

Supported Blender range: 4.0–4.5 LTS (RNA-compatible with 4.2+ export_vertex_color and 5.x;
canonical published build verified on Blender 4.0.2).

Builds both `thatched-hut` (enclosed dwelling) and `straw-shed` (open work shelter)
from one shared vernacular timber/bamboo/thatch architectural module.
Coordinates are authored in game space (Y-up, front +Z, right +X, metres)
and mapped to Blender (x, -z, y) so glTF `export_yup=True` outputs exact game space.
"""
try:
    import bpy
    from mathutils import Vector
except ImportError:
    bpy = None
    Vector = None
import sys
import math
import random
from math import sin, cos, tau, atan2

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


# Material slots: exact 3 materials matching build.mjs procedural textures
MAT_THATCH = 0
MAT_TIMBER = 1
MAT_PLASTER_ROPE = 2

rng = None
verts = []
faces = []
slots = []


def add_vert(x, y, z):
    """Append a game-space (x, y, z) vertex mapped to Blender (x, -z, y)."""
    idx = len(verts)
    verts.append((float(x), float(-z), float(y)))
    return idx


def add_quad(p0, p1, p2, p3, slot):
    """Add a quad face if non-degenerate."""
    i0 = add_vert(*p0)
    i1 = add_vert(*p1)
    i2 = add_vert(*p2)
    i3 = add_vert(*p3)
    faces.append((i0, i1, i2, i3))
    slots.append(slot)


def sweep_rings(rings, slot, cap_start=True, cap_end=True):
    """Loft a sequence of equal-length 3D rings (in game space) into quads + optional caps."""
    n = len(rings[0])
    base = len(verts)
    for ring in rings:
        for x, y, z in ring:
            verts.append((float(x), float(-z), float(y)))
    for j in range(len(rings) - 1):
        for i in range(n):
            a = base + j * n + i
            b = base + j * n + (i + 1) % n
            faces.append((a, b, b + n, a + n))
            slots.append(slot)
    if cap_start:
        # Reverse winding for outward bottom cap
        faces.append(tuple(reversed(range(base, base + n))))
        slots.append(slot)
    if cap_end:
        last = base + (len(rings) - 1) * n
        faces.append(tuple(range(last, last + n)))
        slots.append(slot)


def add_box(x0, x1, y0, y1, z0, z1, slot, bevel=0.0):
    """Axis-aligned box in game space [x0,x1] x [y0,y1] x [z0,z1] with optional top/bottom chamfer."""
    if x1 <= x0 or y1 <= y0 or z1 <= z0:
        return
    b = min(bevel, (x1 - x0) * 0.25, (y1 - y0) * 0.25, (z1 - z0) * 0.25)
    if b > 1e-4:
        levels = [(y0, 0.0), (y1 - b, 0.0), (y1, b)]
    else:
        levels = [(y0, 0.0), (y1, 0.0)]
    rings = [
        [
            (x0 + c, y, z1 - c),
            (x1 - c, y, z1 - c),
            (x1 - c, y, z0 + c),
            (x0 + c, y, z0 + c),
        ]
        for y, c in levels
    ]
    sweep_rings(rings, slot, True, True)


def add_oriented_box(center, axis_x, axis_y, axis_z, hx, hy, hz, slot):
    """Oriented box defined by center, orthonormal axes, and half-extents."""
    c = Vector(center)
    ux = Vector(axis_x).normalized() * hx
    uy = Vector(axis_y).normalized() * hy
    uz = Vector(axis_z).normalized() * hz
    r0 = [
        c - ux - uy + uz,
        c + ux - uy + uz,
        c + ux - uy - uz,
        c - ux - uy - uz,
    ]
    r1 = [
        c - ux + uy + uz,
        c + ux + uy + uz,
        c + ux + uy - uz,
        c - ux + uy - uz,
    ]
    sweep_rings([[(p.x, p.y, p.z) for p in r0], [(p.x, p.y, p.z) for p in r1]], slot, True, True)


def add_cylinder_y(x, z, y0, y1, r0, r1=None, segs=8, slot=MAT_TIMBER, rings_mid=0):
    """Vertical pole/pillar along Y from y0 to y1."""
    if r1 is None:
        r1 = r0
    angles = [tau * i / segs for i in range(segs)]
    steps = rings_mid + 2
    rings = []
    for k in range(steps):
        t = k / (steps - 1)
        y = y0 + (y1 - y0) * t
        r = r0 + (r1 - r0) * t
        rings.append([(x + r * cos(a), y, z - r * sin(a)) for a in angles])
    sweep_rings(rings, slot, True, True)


def add_tube(p0, p1, r0, r1=None, segs=8, slot=MAT_TIMBER, nodes=0):
    """Straight timber/bamboo rod from p0 to p1 with optional bamboo node bulges."""
    if r1 is None:
        r1 = r0
    a = Vector(p0)
    b = Vector(p1)
    d = b - a
    if d.length < 1e-4:
        return
    t_dir = d.normalized()
    ref = Vector((1, 0, 0)) if abs(t_dir.y) > 0.94 else Vector((0, 1, 0))
    u = t_dir.cross(ref).normalized()
    v = t_dir.cross(u).normalized()
    angles = [tau * i / segs for i in range(segs)]

    # Build rings along the segment (adding subtle node rings if bamboo)
    samples = [(0.0, r0)]
    if nodes > 0:
        for k in range(1, nodes + 1):
            frac = k / (nodes + 1)
            rm = r0 + (r1 - r0) * frac
            samples.append((max(0.02, frac - 0.025), rm))
            samples.append((frac, rm * 1.09))
            samples.append((min(0.98, frac + 0.025), rm))
    samples.append((1.0, r1))

    rings = []
    for frac, rad in samples:
        pt = a.lerp(b, frac)
        rings.append([
            (
                pt.x + rad * (cos(ang) * u.x + sin(ang) * v.x),
                pt.y + rad * (cos(ang) * u.y + sin(ang) * v.y),
                pt.z + rad * (cos(ang) * u.z + sin(ang) * v.z),
            )
            for ang in angles
        ])
    sweep_rings(rings, slot, True, True)


def add_lashing(center, radius=0.115, thick=0.022, tilt=0.55, slot=MAT_PLASTER_ROPE):
    """Crossed hemp rope binding band around a timber/bamboo joint."""
    cx, cy, cz = center
    segs = 6
    tube_segs = 4
    for sign in (-1.0, 1.0):
        # Construct tilted closed ring of points
        path = []
        for i in range(segs):
            ang = tau * i / segs
            lx = radius * cos(ang)
            lz = radius * sin(ang)
            ly = sign * radius * sin(ang) * sin(tilt)
            lz_t = lz * cos(tilt)
            path.append(Vector((cx + lx, cy + ly, cz + lz_t)))

        rings = []
        for i in range(segs):
            p_prev = path[(i - 1) % segs]
            p_curr = path[i]
            p_next = path[(i + 1) % segs]
            tang = (p_next - p_prev).normalized()
            out_dir = (p_curr - Vector(center)).normalized()
            side = tang.cross(out_dir).normalized()
            out_dir = side.cross(tang).normalized()
            ring = []
            for j in range(tube_segs):
                b = tau * j / tube_segs
                pt = p_curr + thick * (cos(b) * out_dir + sin(b) * side)
                ring.append((pt.x, pt.y, pt.z))
            rings.append(ring)

        # Stitch closed torus loop
        n = tube_segs
        base = len(verts)
        for ring in rings:
            for vx, vy, vz in ring:
                verts.append((float(vx), float(-vz), float(vy)))
        for j in range(segs):
            jn = (j + 1) % segs
            for i in range(n):
                inext = (i + 1) % n
                faces.append((
                    base + j * n + i,
                    base + j * n + inext,
                    base + jn * n + inext,
                    base + jn * n + i,
                ))
                slots.append(slot)


def add_plinth(x, z, r_bot=0.185, r_top=0.145, h=0.18):
    """Grounded stone/rammed-earth pillar footing starting at exact y = 0.0."""
    add_cylinder_y(x, z, 0.0, h * 0.65, r_bot, r_bot * 0.94, segs=8, slot=MAT_PLASTER_ROPE)
    add_cylinder_y(x, z, h * 0.65, h, r_bot * 0.94, r_top, segs=8, slot=MAT_PLASTER_ROPE)


def add_thatch_bundle(x0, x1, y_top, z_top, y_bot, z_bot, thick_top, thick_bot, sign_z, slot=MAT_THATCH):
    """Single overlapping stepped thatch bundle wedge along a roof slope."""
    # Slope outward normal roughly (0, +ny, sign_z * nz)
    dy = y_top - y_bot
    dz = abs(z_bot - z_top)
    L = math.hypot(dy, dz)
    ny = dz / L
    nz = (dy / L) * sign_z

    # Top inner & outer corners at upper edge (z_top, y_top) and drip edge (z_bot, y_bot)
    # Build two cross-section rings at x0 and x1 so sweep produces a closed 4-sided sloped slab
    def section(x, jitter_eave):
        zb = z_bot + sign_z * jitter_eave
        yb = y_bot - jitter_eave * (dy / dz) * 0.45
        p_top_in = (x, y_top, z_top)
        p_top_out = (x, y_top + ny * thick_top, z_top + nz * thick_top)
        p_bot_out = (x, yb + ny * thick_bot, zb + nz * thick_bot)
        p_bot_in = (x, yb, zb)
        return [p_top_in, p_top_out, p_bot_out, p_bot_in] if sign_z > 0 else [p_top_in, p_bot_in, p_bot_out, p_top_out]

    j0 = rng.uniform(-0.02, 0.03)
    j1 = rng.uniform(-0.02, 0.03)
    sweep_rings([section(x0, j0), section(x1, j1)], slot, True, True)


def build_shared_frame_and_roof(is_hut):
    """Shared vernacular timber/bamboo frame + grounded plinths + layered thatch roof."""
    eave_y = 2.62
    ridge_y = 4.52
    wall_x = 2.45
    wall_z = 1.85

    # 1. Grounded stone pillar footings + main timber posts
    post_coords = [
        (-wall_x, -wall_z),
        (0.0, -wall_z),
        (wall_x, -wall_z),
        (-wall_x, 0.0),
        (wall_x, 0.0),
        (-wall_x, wall_z),
        (wall_x, wall_z),
    ]
    if is_hut:
        # Doorway jamb posts at front wall x = +-0.72
        post_coords.extend([(-0.72, wall_z), (0.72, wall_z)])

    for px, pz in post_coords:
        is_jamb = is_hut and abs(abs(px) - 0.72) < 0.05 and pz > 0
        r_post = 0.072 if is_jamb else 0.095
        add_plinth(px, pz, r_bot=r_post + 0.07, r_top=r_post + 0.035, h=0.16)
        add_cylinder_y(px, pz, 0.14, eave_y, r_post * 1.04, r_post * 0.94, segs=8, slot=MAT_TIMBER)
        # Hemp lashing at post-to-eave-plate joint
        add_lashing((px, eave_y - 0.04, pz), radius=r_post + 0.032, thick=0.02, tilt=0.55)

    # 2. Horizontal eave plates & side tie beams
    for sz in (-1.0, 1.0):
        add_tube((-2.78, eave_y, sz * wall_z), (2.78, eave_y, sz * wall_z), 0.088, 0.084, segs=8, slot=MAT_TIMBER, nodes=4)
    for sx in (-1.0, 1.0):
        add_tube((sx * wall_x, eave_y + 0.05, -2.06), (sx * wall_x, eave_y + 0.05, 2.06), 0.085, 0.085, segs=8, slot=MAT_TIMBER, nodes=3)

    # 3. Transverse tie beams, king-posts, rafters & diagonal knee braces (5 truss bays)
    truss_xs = [-wall_x, -1.22, 0.0, 1.22, wall_x]
    for tx in truss_xs:
        is_gable = abs(abs(tx) - wall_x) < 0.05
        # Tie beam across Z at eave height (keeps y >= 2.58, well above 1.95m headroom!)
        add_tube((tx, eave_y + 0.04, -wall_z - 0.06), (tx, eave_y + 0.04, wall_z + 0.06), 0.076, 0.076, segs=8, slot=MAT_TIMBER)
        # King-post from tie beam up to ridge
        if is_gable or not is_hut:
            add_tube((tx, eave_y + 0.06, 0.0), (tx, ridge_y, 0.0), 0.068, 0.062, segs=8, slot=MAT_TIMBER)
        # Paired rafters down both slopes to eave overhang
        for sz in (-1.0, 1.0):
            add_tube((tx, ridge_y, 0.0), (tx, 2.16, sz * 2.40), 0.058, 0.052, segs=6, slot=MAT_TIMBER)
        if is_gable or not is_hut:
            # Diagonal gable / truss struts (stay above y = 2.62)
            for sz in (-1.0, 1.0):
                add_tube((tx, eave_y + 0.08, sz * 0.14), (tx, 3.55, sz * 1.08), 0.046, 0.044, segs=6, slot=MAT_TIMBER)
            # Ridge joint rope lashing
            add_lashing((tx, ridge_y - 0.04, 0.0), radius=0.095, thick=0.02, tilt=0.5)

    # Exposed diagonal corner knee braces for open shed (and under eaves for hut)
    brace_top_y = eave_y - 0.02
    brace_bot_y = 2.12  # Strictly >= 2.12m so headroom is never blocked!
    for sx in (-1.0, 1.0):
        for sz in (-1.0, 1.0):
            # Longitudinal brace along X
            add_tube(
                (sx * wall_x, brace_bot_y, sz * wall_z),
                (sx * (wall_x - 0.52), brace_top_y, sz * wall_z),
                0.046, 0.044, segs=6, slot=MAT_TIMBER,
            )
            # Transverse brace along Z
            add_tube(
                (sx * wall_x, brace_bot_y, sz * wall_z),
                (sx * wall_x, brace_top_y, sz * (wall_z - 0.48)),
                0.046, 0.044, segs=6, slot=MAT_TIMBER,
            )

    # 4. Main ridge beam & horizontal bamboo purlins (3 rows per slope)
    add_tube((-3.10, ridge_y, 0.0), (3.10, ridge_y, 0.0), 0.088, 0.086, segs=8, slot=MAT_TIMBER, nodes=2)
    for sz in (-1.0, 1.0):
        for frac in (0.28, 0.58, 0.86):
            py = ridge_y + (2.16 - ridge_y) * frac + 0.055
            pz = sz * (2.40 * frac)
            add_tube((-3.08, py, pz), (3.08, py, pz), 0.042, 0.042, segs=6, slot=MAT_TIMBER)

    # 5. Organic layered overlapping thatch roof bundles (5 courses per slope)
    courses = 5
    segs_x = 11
    x_min, x_max = -3.14, 3.14
    dx = (x_max - x_min) / segs_x

    for sz in (-1.0, 1.0):
        for c in range(courses):
            f0 = c / courses
            f1 = min(1.0, (c + 1.18) / courses)  # 18% shingle overlap between courses
            # Slight downward droop and outward thickness stepping per course
            y_top = ridge_y + 0.06 + (2.12 - (ridge_y + 0.06)) * f0 + 0.03 * (1.0 - f0)
            z_top = sz * (2.46 * f0)
            y_bot = ridge_y + 0.06 + (2.12 - (ridge_y + 0.06)) * f1 - 0.02
            z_bot = sz * (2.46 * f1 + 0.035)
            thick_top = 0.095 + 0.012 * c
            thick_bot = 0.145 + 0.015 * c

            for i in range(segs_x):
                bx0 = x_min + i * dx - (0.012 if i > 0 else 0.0)
                bx1 = x_min + (i + 1) * dx + (0.012 if i < segs_x - 1 else 0.0)
                # Deterministic subtle hand-bundled irregularity
                y_jit = rng.uniform(-0.014, 0.014)
                add_thatch_bundle(
                    bx0, bx1,
                    y_top + y_jit, z_top,
                    y_bot + y_jit, z_bot,
                    thick_top + rng.uniform(-0.008, 0.012),
                    thick_bot + rng.uniform(-0.010, 0.016),
                    sz,
                    slot=MAT_THATCH,
                )

    # 6. Ridge-cap grass saddle + paired bamboo ridge-binding poles + hemp ties
    cap_segs = 11
    cdx = (x_max - x_min) / cap_segs
    for i in range(cap_segs):
        cx0 = x_min + i * cdx
        cx1 = x_min + (i + 1) * cdx
        cy_top = ridge_y + 0.25 + rng.uniform(-0.012, 0.012)
        cy_side = ridge_y + 0.02
        ring0 = [
            (cx0, cy_side, 0.26),
            (cx0, cy_top, 0.07),
            (cx0, cy_top, -0.07),
            (cx0, cy_side, -0.26),
            (cx0, ridge_y + 0.06, 0.0),
        ]
        ring1 = [
            (cx1, cy_side, 0.26),
            (cx1, cy_top, 0.07),
            (cx1, cy_top, -0.07),
            (cx1, cy_side, -0.26),
            (cx1, ridge_y + 0.06, 0.0),
        ]
        sweep_rings([ring0, ring1], MAT_THATCH, True, True)

    # Paired ridge-pressing bamboo poles & cross-pins on top of ridge cap
    for sz in (-1.0, 1.0):
        add_tube(
            (-3.16, ridge_y + 0.16, sz * 0.21),
            (3.16, ridge_y + 0.16, sz * 0.21),
            0.036, 0.036, segs=6, slot=MAT_TIMBER, nodes=4,
        )
    for rx in (-2.5, -1.25, 0.0, 1.25, 2.5):
        # Crossed bamboo saddle pin over the ridge
        add_tube((rx, ridge_y + 0.05, -0.34), (rx, ridge_y + 0.30, 0.14), 0.024, 0.024, segs=5, slot=MAT_TIMBER)
        add_tube((rx, ridge_y + 0.05, 0.34), (rx, ridge_y + 0.30, -0.14), 0.024, 0.024, segs=5, slot=MAT_TIMBER)
        add_lashing((rx, ridge_y + 0.22, 0.0), radius=0.068, thick=0.016, tilt=0.45)


def build_thatched_hut_details():
    """Enclosed wattle-and-daub dwelling walls, doorway, side window & living traces."""
    wall_x = 2.45
    wall_z = 1.85
    wall_h = 2.58
    t = 0.075  # half wall thickness -> 15cm mud-wattle walls

    # 1. Back wall (z = -1.85) with mud-plaster panel & vertical bamboo studs
    add_box(-wall_x + 0.06, wall_x - 0.06, 0.0, wall_h, -wall_z - t, -wall_z + t, MAT_PLASTER_ROPE)
    for bx in (-1.85, -1.22, -0.60, 0.60, 1.22, 1.85):
        add_box(bx - 0.035, bx + 0.035, 0.0, wall_h, -wall_z - t - 0.018, -wall_z + t + 0.018, MAT_TIMBER)

    # 2. Left side wall (x = -2.45) full enclosed mud-wattle + bamboo ribs
    add_box(-wall_x - t, -wall_x + t, 0.0, wall_h, -wall_z + 0.06, wall_z - 0.06, MAT_PLASTER_ROPE)
    for bz in (-1.22, -0.60, 0.60, 1.22):
        add_box(-wall_x - t - 0.018, -wall_x + t + 0.018, 0.0, wall_h, bz - 0.035, bz + 0.035, MAT_TIMBER)

    # 3. Right side wall (x = +2.45) with bamboo-slat window opening z in [-0.45, 0.45], y in [1.05, 1.78]
    add_box(wall_x - t, wall_x + t, 0.0, wall_h, -wall_z + 0.06, -0.45, MAT_PLASTER_ROPE)
    add_box(wall_x - t, wall_x + t, 0.0, wall_h, 0.45, wall_z - 0.06, MAT_PLASTER_ROPE)
    add_box(wall_x - t, wall_x + t, 0.0, 1.05, -0.45, 0.45, MAT_PLASTER_ROPE)
    add_box(wall_x - t, wall_x + t, 1.78, wall_h, -0.45, 0.45, MAT_PLASTER_ROPE)
    for bz in (-1.22, 1.22):
        add_box(wall_x - t - 0.018, wall_x + t + 0.018, 0.0, wall_h, bz - 0.035, bz + 0.035, MAT_TIMBER)

    # Window frame, 5 vertical bamboo slats & propped rain-shade flap
    add_box(wall_x - 0.11, wall_x + 0.13, 1.00, 1.06, -0.52, 0.52, MAT_TIMBER, bevel=0.01)
    add_box(wall_x - 0.11, wall_x + 0.13, 1.78, 1.85, -0.52, 0.52, MAT_TIMBER, bevel=0.01)
    for sz in (-0.48, 0.48):
        add_box(wall_x - 0.09, wall_x + 0.09, 1.05, 1.79, sz - 0.035, sz + 0.035, MAT_TIMBER)
    for k in range(5):
        wz = -0.32 + k * 0.16
        add_cylinder_y(wall_x, wz, 1.05, 1.79, 0.018, 0.018, segs=6, slot=MAT_TIMBER)
    # Propped woven overhang flap outside window (angled outward up to x = 2.92, well within roof eave 3.14)
    add_oriented_box(
        (wall_x + 0.28, 1.66, 0.0),
        (0.84, -0.54, 0.0),
        (0.54, 0.84, 0.0),
        (0.0, 0.0, 1.0),
        0.34, 0.024, 0.48,
        MAT_THATCH,
    )
    for sz in (-0.36, 0.36):
        add_tube((wall_x + 0.09, 1.06, sz), (wall_x + 0.48, 1.50, sz), 0.016, 0.016, segs=5, slot=MAT_TIMBER)

    # 4. Front wall (z = +1.85) with chamfered doorway opening x in [-0.66, +0.66], y in [0, 2.08]
    # Left & right front wall panels + transom above lintel
    add_box(-wall_x + 0.06, -0.72, 0.0, wall_h, wall_z - t, wall_z + t, MAT_PLASTER_ROPE)
    add_box(0.72, wall_x - 0.06, 0.0, wall_h, wall_z - t, wall_z + t, MAT_PLASTER_ROPE)
    add_box(-0.72, 0.72, 2.18, wall_h, wall_z - t, wall_z + t, MAT_PLASTER_ROPE)
    for bx in (-1.85, -1.28, 1.28, 1.85):
        add_box(bx - 0.035, bx + 0.035, 0.0, wall_h, wall_z - t - 0.018, wall_z + t + 0.018, MAT_TIMBER)

    # Timber doorway frame (inner face at x = +-0.66, lintel bottom at y = 2.08 -> 1.32m x 2.08m clear!)
    add_box(-0.78, -0.66, 0.0, 2.18, wall_z - 0.10, wall_z + 0.10, MAT_TIMBER, bevel=0.01)
    add_box(0.66, 0.78, 0.0, 2.18, wall_z - 0.10, wall_z + 0.10, MAT_TIMBER, bevel=0.01)
    add_box(-0.86, 0.86, 2.08, 2.20, wall_z - 0.11, wall_z + 0.12, MAT_TIMBER, bevel=0.012)
    # Chamfered upper doorway corner brackets (strictly y >= 1.96 so central clearance stays >= 1.95m!)
    for sx in (-1.0, 1.0):
        add_tube(
            (sx * 0.66, 1.97, wall_z),
            (sx * 0.56, 2.08, wall_z),
            0.032, 0.032, segs=6, slot=MAT_TIMBER,
        )

    # Hinged wooden plank door leaf swung open inward on left side (x <= -0.66, never blocking passage!)
    # Hinge at (-0.68, 0.06, 1.76), swung inward along angle -110 deg (toward x = -1.04, z = 0.78)
    hinge = Vector((-0.68, 0.06, 1.76))
    leaf_dir = Vector((-0.36, 0.0, -0.933)).normalized()  # width 1.04m inward-left
    leaf_norm = Vector((0.933, 0.0, -0.36)).normalized()
    leaf_up = Vector((0.0, 1.0, 0.0))
    for k in range(5):
        u0 = 0.02 + k * 0.205
        center = hinge + leaf_dir * (u0 + 0.098) + leaf_up * 0.99
        add_oriented_box(center, leaf_dir, leaf_up, leaf_norm, 0.095, 0.99, 0.024, MAT_TIMBER)
    for by in (0.42, 1.56):
        b_center = hinge + leaf_dir * 0.53 + leaf_up * by + leaf_norm * 0.032
        add_oriented_box(b_center, leaf_dir, leaf_up, leaf_norm, 0.48, 0.055, 0.018, MAT_TIMBER)

    # 5. Gable wall infill triangles (closed dwelling gables with small smoke vent below ridge)
    for sx in (-1.0, 1.0):
        gx = sx * wall_x
        g_in = gx - sx * 0.06
        g_out = gx + sx * 0.06
        # Trapezoid infill from y = 2.58 to y = 4.18 (leaving smoke vent near ridge 4.18..4.45)
        y0, y1 = 2.56, 4.16
        z0 = wall_z
        z1 = wall_z * (4.48 - y1) / (4.48 - y0)
        r_in = [(g_in, y0, z0), (g_in, y0, -z0), (g_in, y1, -z1), (g_in, y1, z1)]
        r_out = [(g_out, y0, z0), (g_out, y0, -z0), (g_out, y1, -z1), (g_out, y1, z1)]
        sweep_rings([r_in, r_out] if sx > 0 else [r_out, r_in], MAT_PLASTER_ROPE, True, True)

    # 6. Grounded dwelling life traces (all grounded at y = 0.0!)
    # Low wooden threshold stoop plank at front step (y = 0.0..0.055)
    add_box(-0.74, 0.74, 0.0, 0.055, wall_z + 0.02, wall_z + 0.24, MAT_TIMBER, bevel=0.01)

    # Stacked firewood bundle under left front eave (x in [-2.22, -1.18], z in [1.98, 2.34], y = 0..0.58)
    for rx in (-2.24, -1.16):
        add_cylinder_y(rx, 2.16, 0.0, 0.64, 0.036, 0.032, segs=6, slot=MAT_TIMBER)
    log_rows = [(0.055, 5), (0.155, 5), (0.255, 4), (0.355, 3), (0.45, 2)]
    for row_y, count in log_rows:
        for k in range(count):
            lz = 2.02 + (k + (5 - count) * 0.5) * 0.072
            r_log = 0.044 + rng.uniform(-0.005, 0.005)
            add_tube(
                (-2.20 + rng.uniform(-0.02, 0.02), row_y, lz),
                (-1.20 + rng.uniform(-0.02, 0.02), row_y, lz),
                r_log, r_log * 0.94, segs=6, slot=MAT_TIMBER,
            )
    add_lashing((-1.70, 0.22, 2.16), radius=0.22, thick=0.018, tilt=0.25)

    # Interior low bamboo sleeping bench + rolled sleeping mat (rear-right x in [0.65, 2.22], z in [-1.66, -0.82])
    for lx in (0.74, 2.14):
        for lz in (-1.58, -0.90):
            add_cylinder_y(lx, lz, 0.0, 0.36, 0.042, 0.038, segs=6, slot=MAT_TIMBER)
    for k in range(6):
        sz = -1.62 + k * 0.14
        add_tube((0.68, 0.38, sz), (2.20, 0.38, sz), 0.032, 0.032, segs=6, slot=MAT_TIMBER)
    # Rolled reed sleeping mat resting at head of bench
    add_tube((1.88, 0.49, -1.56), (1.88, 0.49, -0.90), 0.105, 0.105, segs=10, slot=MAT_PLASTER_ROPE)

    # Grounded earthen water jar on flat stone pad by front-right eave (x = 1.66, z = 2.18, y = 0..0.72)
    jx, jz = 1.66, 2.18
    add_cylinder_y(jx, jz, 0.0, 0.05, 0.27, 0.25, segs=10, slot=MAT_PLASTER_ROPE)
    jar_profile = [
        (0.05, 0.15),
        (0.18, 0.24),
        (0.36, 0.27),
        (0.52, 0.22),
        (0.61, 0.145),
        (0.69, 0.175),
        (0.72, 0.155),
    ]
    angles10 = [tau * i / 10 for i in range(10)]
    jar_rings = [
        [(jx + r * cos(a), y, jz - r * sin(a)) for a in angles10]
        for y, r in jar_profile
    ]
    sweep_rings(jar_rings, MAT_PLASTER_ROPE, True, True)
    # Wooden lid resting on jar
    add_cylinder_y(jx, jz, 0.715, 0.745, 0.165, 0.155, segs=10, slot=MAT_TIMBER)


def build_straw_shed_details():
    """Open work shelter: rear bamboo windbreak screen, side workbench, sieve trays, rope & spare poles.

    Core open interior x in [-1.6, 1.6], z in [-1.0, 1.8], y in [0.05, 1.95] stays 100% EMPTY!
    """
    wall_x = 2.45
    wall_z = 1.85

    # 1. Rear woven bamboo windbreak screen ONLY at z = -1.85 (x in [-2.40, +2.40], y in [0.06, 2.46])
    # Horizontal bamboo cross-rails
    for ry in (0.14, 0.88, 1.66, 2.40):
        add_tube((-2.42, ry, -wall_z), (2.42, ry, -wall_z), 0.032, 0.032, segs=6, slot=MAT_TIMBER)
    # Woven reed/bamboo backing panel (thin panel z in [-1.89, -1.83], strictly < -1.0)
    add_box(-2.38, 2.38, 0.10, 2.42, -wall_z - 0.03, -wall_z + 0.025, MAT_PLASTER_ROPE)
    # Vertical split-bamboo slats across rear windbreak
    for k in range(19):
        sx = -2.25 + k * 0.25
        add_cylinder_y(sx, -wall_z + 0.038, 0.08, 2.44, 0.022, 0.020, segs=6, slot=MAT_TIMBER)

    # 2. Side wooden workbench on right side (x in [1.78, 2.36], z in [-1.22, 0.92], y = 0..0.82)
    # Strictly x >= 1.78 (> 1.6) so open core stays 100% clear!
    wb_x0, wb_x1 = 1.78, 2.36
    wb_z0, wb_z1 = -1.22, 0.92
    wb_h = 0.80
    for lx in (wb_x0 + 0.05, wb_x1 - 0.05):
        for lz in (wb_z0 + 0.08, wb_z1 - 0.08):
            add_cylinder_y(lx, lz, 0.0, wb_h - 0.04, 0.042, 0.038, segs=6, slot=MAT_TIMBER)
    # Lower horizontal stretchers + side crossbars
    for lx in (wb_x0 + 0.05, wb_x1 - 0.05):
        add_tube((lx, 0.26, wb_z0 + 0.08), (lx, 0.26, wb_z1 - 0.08), 0.028, 0.028, segs=6, slot=MAT_TIMBER)
    for lz in (wb_z0 + 0.08, wb_z1 - 0.08):
        add_tube((wb_x0 + 0.05, 0.26, lz), (wb_x1 - 0.05, 0.26, lz), 0.028, 0.028, segs=6, slot=MAT_TIMBER)
        add_tube((wb_x0 + 0.05, wb_h - 0.06, lz), (wb_x1 - 0.05, wb_h - 0.06, lz), 0.032, 0.032, segs=6, slot=MAT_TIMBER)
    # 5 hand-hewn tabletop planks
    plank_w = (wb_x1 - wb_x0) / 5.0
    for k in range(5):
        px0 = wb_x0 + k * plank_w + 0.004
        px1 = px0 + plank_w - 0.008
        add_box(px0, px1, wb_h - 0.045, wb_h, wb_z0, wb_z1, MAT_TIMBER, bevel=0.008)

    # 3. Two circular bamboo drying sieve trays resting on workbench (x = 2.07, z = -0.62 & +0.18)
    for tz, r_tray in ((-0.62, 0.26), (0.18, 0.24)):
        tx = 2.07
        # Flat woven bamboo sieve disc
        add_cylinder_y(tx, tz, wb_h, wb_h + 0.018, r_tray - 0.012, r_tray - 0.012, segs=12, slot=MAT_PLASTER_ROPE)
        # Raised woven bamboo rim hoop
        rim_segs = 12
        angles = [tau * i / rim_segs for i in range(rim_segs)]
        r_in, r_out = r_tray - 0.025, r_tray
        rim_rings = [
            [(tx + r_out * cos(a), wb_h, tz - r_out * sin(a)) for a in angles],
            [(tx + r_out * cos(a), wb_h + 0.068, tz - r_out * sin(a)) for a in angles],
            [(tx + r_in * cos(a), wb_h + 0.068, tz - r_in * sin(a)) for a in angles],
            [(tx + r_in * cos(a), wb_h + 0.018, tz - r_in * sin(a)) for a in angles],
        ]
        sweep_rings(rim_rings, MAT_TIMBER, False, False)

    # 4. Coiled hemp ropes (one on workbench front corner, one grounded beside rear-left post)
    def add_rope_coil(cx, base_y, cz, r_outer, turns=3, tube_r=0.022):
        segs = 8
        tube_segs = 4
        for t_idx in range(turns):
            cy = base_y + tube_r + t_idx * (tube_r * 1.65)
            rad = r_outer - t_idx * 0.012
            path = [Vector((cx + rad * cos(tau * i / segs), cy, cz - rad * sin(tau * i / segs))) for i in range(segs)]
            rings = []
            for i in range(segs):
                p_prev = path[(i - 1) % segs]
                p_curr = path[i]
                p_next = path[(i + 1) % segs]
                tang = (p_next - p_prev).normalized()
                out_dir = (p_curr - Vector((cx, cy, cz))).normalized()
                up_dir = Vector((0, 1, 0))
                ring = []
                for j in range(tube_segs):
                    b = tau * j / tube_segs
                    pt = p_curr + tube_r * (cos(b) * out_dir + sin(b) * up_dir)
                    ring.append((pt.x, pt.y, pt.z))
                rings.append(ring)
            n = tube_segs
            base = len(verts)
            for ring in rings:
                for vx, vy, vz in ring:
                    verts.append((float(vx), float(-vz), float(vy)))
            for j in range(segs):
                jn = (j + 1) % segs
                for i in range(n):
                    inext = (i + 1) % n
                    faces.append((
                        base + j * n + i,
                        base + j * n + inext,
                        base + jn * n + inext,
                        base + jn * n + i,
                    ))
                    slots.append(MAT_PLASTER_ROPE)

    add_rope_coil(2.04, wb_h, 0.72, r_outer=0.14, turns=3, tube_r=0.020)
    add_rope_coil(-2.12, 0.0, -1.36, r_outer=0.20, turns=3, tube_r=0.026)

    # 5. Leaning spare bamboo poles on left side (x in [-2.38, -1.94], z in [-1.45, 0.55], grounded at y >= 0.0)
    pole_specs = [
        ((-2.02, 0.012, -1.35), (-2.38, 2.54, -0.78), 0.036),
        ((-1.98, 0.012, -1.18), (-2.38, 2.52, -0.58), 0.034),
        ((-2.04, 0.012, -0.96), (-2.38, 2.56, -0.34), 0.038),
        ((-2.00, 0.012, 0.42), (-2.38, 2.48, -0.10), 0.034),
    ]
    for p0, p1, rad in pole_specs:
        add_tube(p0, p1, rad, rad * 0.85, segs=6, slot=MAT_TIMBER, nodes=2)

    # 6. Grounded timber chopping block / work stool beside left post (x = -2.06, z = -0.35, strictly x < -1.6)
    add_cylinder_y(-2.06, -0.35, 0.0, 0.38, 0.165, 0.155, segs=8, slot=MAT_TIMBER)


def main():
    global rng, verts, faces, slots
    if bpy is None or Vector is None:
        raise SystemExit('Blender Python runtime (bpy/mathutils) is required to generate shelter GLBs')

    args = sys.argv[sys.argv.index('--') + 1:]
    if len(args) < 2:
        raise SystemExit('Usage: blender -b -P shelters.py -- <thatched-hut|straw-shed> <output.glb>')
    variant, out_path = args[0], args[1]
    if variant not in ('thatched-hut', 'straw-shed'):
        raise SystemExit(f'Unknown shelter variant: {variant}')

    seed = 1709 if variant == 'thatched-hut' else 1711
    rng = random.Random(seed)
    verts = []
    faces = []
    slots = []

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'

    # Build selected variant from the shared architectural module
    is_hut = variant == 'thatched-hut'
    build_shared_frame_and_roof(is_hut)
    if is_hut:
        build_thatched_hut_details()
    else:
        build_straw_shed_details()

    # Construct Blender mesh & object named to match card ID
    card_name = f'act1-{variant}'
    mesh = bpy.data.meshes.new(variant)
    mesh.from_pydata(verts, [], faces)
    mesh.validate(clean_customdata=True)

    obj = bpy.data.objects.new(card_name, mesh)
    bpy.context.collection.objects.link(obj)

    # Exact 3 PBR materials (roughness linear, base color paired with procedural sRGB PNGs in build.mjs)
    mat_specs = [
        ('thatch', (0.76, 0.56, 0.28, 1.0), 0.92),
        ('timber', (0.44, 0.28, 0.14, 1.0), 0.78),
        ('plaster_rope', (0.72, 0.60, 0.42, 1.0), 0.88),
    ]
    for m_name, base_rgba, rough in mat_specs:
        mat = bpy.data.materials.new(m_name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Base Color'].default_value = base_rgba
        bsdf.inputs['Roughness'].default_value = rough
        bsdf.inputs['Metallic'].default_value = 0.0
        mesh.materials.append(mat)

    # Assign material slots & deterministic tri-planar/box UVs so grain/fibers align naturally
    uv_layer = mesh.uv_layers.new(name='UVMap')
    for poly, slot in zip(mesh.polygons, slots):
        poly.material_index = slot
        nx, ny, nz = poly.normal
        ax, ay, az = abs(nx), abs(ny), abs(nz)
        for loop_idx in poly.loop_indices:
            vx, vy, vz = mesh.vertices[mesh.loops[loop_idx].vertex_index].co
            # Blender coords: vx = game X, vy = -game Z, vz = game Y
            if slot == MAT_THATCH:
                # Align thatch strands along roof slope (run downslope along V, across ridge along U)
                u = vx * 0.45
                v = (vz + abs(vy) * 0.85) * 0.65
            elif az >= ax and az >= ay:
                u, v = vx * 0.55, vy * 0.55
            elif ax >= ay:
                u, v = vy * 0.55, vz * 0.55
            else:
                u, v = vx * 0.55, vz * 0.55
            uv_layer.data[loop_idx].uv = (u, v)

    bpy.ops.export_scene.gltf(**build_gltf_export_kwargs(out_path))
    print(
        f'shelters variant={variant} seed={seed} blender={bpy.app.version_string} '
        f'verts={len(verts)} faces={len(faces)}'
    )


if __name__ == '__main__':
    main()
