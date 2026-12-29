/**
 * @fileoverview Deterministic pure-Node.js low-poly Qing-era Taiwanese character
 * geometry & idle animation generator for BK-38.
 *
 * Units: 1 unit = 1 m, right-handed, +Y up, front facing +Z, grounded minY = 0.
 * Zero external paid tools or runtime dependencies (builds @gltf-transform/core Documents).
 */

import { Document } from '@gltf-transform/core';

export const CHARACTER_KEYS = ['porter', 'fisherman', 'pilgrim', 'merchant'];

const MATERIAL_NAMES = ['skin_hair', 'garment', 'prop_trim'];

// UV band helper: maps normalized [0, 1] x [0, 1] inside a safe horizontal band
// [v0, v1] (with top-left origin per glTF 2.0) so mipmaps never bleed across bands.
const uvBand = (vMin, vMax, pad = 0.03) => [vMin + pad, vMax - pad];

const SKIN_BAND = uvBand(0.0, 0.45);
const HAIR_BAND = uvBand(0.45, 0.78);
const SHOE_BAND = uvBand(0.78, 1.0, 0.02);

const CLOTH_MAIN = uvBand(0.0, 0.52);
const CLOTH_SEC = uvBand(0.52, 0.84);
const CLOTH_TRIM = uvBand(0.84, 1.0, 0.02);

const PROP_A = uvBand(0.0, 0.42);
const PROP_B = uvBand(0.42, 0.74);
const PROP_C = uvBand(0.74, 1.0, 0.02);

function createPartAcc(name) {
  return {
    name,
    positions: [],
    normals: [],
    uvs: [],
    indices: [],
  };
}

function pushV(acc, x, y, z, nx, ny, nz, u, v) {
  const idx = acc.positions.length / 3;
  acc.positions.push(x, y, z);
  const len = Math.hypot(nx, ny, nz) || 1;
  acc.normals.push(nx / len, ny / len, nz / len);
  acc.uvs.push(u, v);
  return idx;
}

function mapBand(rawV, band) {
  return band[0] + Math.max(0, Math.min(1, rawV)) * (band[1] - band[0]);
}

function transformPoint(p, m) {
  const [x, y, z] = p;
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
  ];
}

function transformDir(n, m) {
  const [x, y, z] = n;
  const rx = m[0] * x + m[4] * y + m[8] * z;
  const ry = m[1] * x + m[5] * y + m[9] * z;
  const rz = m[2] * x + m[6] * y + m[10] * z;
  const len = Math.hypot(rx, ry, rz) || 1;
  return [rx / len, ry / len, rz / len];
}

function mat4Identity() {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

function mat4Mul(a, b) {
  const out = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      out[c * 4 + r] = s;
    }
  }
  return out;
}

function mat4Translate(x, y, z) {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
}

function mat4Scale(x, y, z) {
  return [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
}

function mat4RotX(rad) {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
}

function mat4RotY(rad) {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
}

function mat4RotZ(rad) {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

function mat4FromTRS({ t = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}) {
  let m = mat4Translate(t[0], t[1], t[2]);
  if (r[1]) m = mat4Mul(m, mat4RotY(r[1]));
  if (r[0]) m = mat4Mul(m, mat4RotX(r[0]));
  if (r[2]) m = mat4Mul(m, mat4RotZ(r[2]));
  if (s[0] !== 1 || s[1] !== 1 || s[2] !== 1) m = mat4Mul(m, mat4Scale(s[0], s[1], s[2]));
  return m;
}

function mat4AlignY(from, to) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const dz = to[2] - from[2];
  const len = Math.hypot(dx, dy, dz) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const uz = dz / len;
  const mid = [(from[0] + to[0]) * 0.5, (from[1] + to[1]) * 0.5, (from[2] + to[2]) * 0.5];

  // Build orthonormal basis with +Y = (ux, uy, uz)
  const ref = Math.abs(uy) < 0.92 ? [0, 1, 0] : [1, 0, 0];
  // X = normalize(ref x Y)
  let xx = ref[1] * uz - ref[2] * uy;
  let xy = ref[2] * ux - ref[0] * uz;
  let xz = ref[0] * uy - ref[1] * ux;
  const xl = Math.hypot(xx, xy, xz) || 1;
  xx /= xl;
  xy /= xl;
  xz /= xl;
  // Z = X x Y
  const zx = xy * uz - xz * uy;
  const zy = xz * ux - xx * uz;
  const zz = xx * uy - xy * ux;

  return {
    len,
    matrix: [
      xx, xy, xz, 0,
      ux, uy, uz, 0,
      zx, zy, zz, 0,
      mid[0], mid[1], mid[2], 1,
    ],
  };
}

/**
 * Append a closed tapered cylinder (oriented along local +Y, centered at 0).
 */
function addCylinder(acc, rTop, rBot, height, segs, band, xform = mat4Identity()) {
  const half = height * 0.5;
  const slope = (rBot - rTop) / (height || 1);

  const ringTop = [];
  const ringBot = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const th = u * Math.PI * 2;
    const ct = Math.cos(th);
    const st = Math.sin(th);
    const pT = transformPoint([rTop * ct, half, rTop * st], xform);
    const pB = transformPoint([rBot * ct, -half, rBot * st], xform);
    const n = transformDir([ct, slope, st], xform);
    ringTop.push(pushV(acc, pT[0], pT[1], pT[2], n[0], n[1], n[2], u, mapBand(0.08, band)));
    ringBot.push(pushV(acc, pB[0], pB[1], pB[2], n[0], n[1], n[2], u, mapBand(0.92, band)));
  }
  for (let i = 0; i < segs; i++) {
    const t0 = ringTop[i];
    const t1 = ringTop[i + 1];
    const b0 = ringBot[i];
    const b1 = ringBot[i + 1];
    acc.indices.push(t0, t1, b0, t1, b1, b0);
  }

  if (rTop > 1e-4) {
    const pC = transformPoint([0, half, 0], xform);
    const nU = transformDir([0, 1, 0], xform);
    const cIdx = pushV(acc, pC[0], pC[1], pC[2], nU[0], nU[1], nU[2], 0.5, mapBand(0.5, band));
    const ring = [];
    for (let i = 0; i <= segs; i++) {
      const th = (i / segs) * Math.PI * 2;
      const ct = Math.cos(th);
      const st = Math.sin(th);
      const p = transformPoint([rTop * ct, half, rTop * st], xform);
      ring.push(pushV(acc, p[0], p[1], p[2], nU[0], nU[1], nU[2], 0.5 + 0.4 * ct, mapBand(0.5 + 0.4 * st, band)));
    }
    for (let i = 0; i < segs; i++) acc.indices.push(cIdx, ring[i + 1], ring[i]);
  }

  if (rBot > 1e-4) {
    const pC = transformPoint([0, -half, 0], xform);
    const nD = transformDir([0, -1, 0], xform);
    const cIdx = pushV(acc, pC[0], pC[1], pC[2], nD[0], nD[1], nD[2], 0.5, mapBand(0.5, band));
    const ring = [];
    for (let i = 0; i <= segs; i++) {
      const th = (i / segs) * Math.PI * 2;
      const ct = Math.cos(th);
      const st = Math.sin(th);
      const p = transformPoint([rBot * ct, -half, rBot * st], xform);
      ring.push(pushV(acc, p[0], p[1], p[2], nD[0], nD[1], nD[2], 0.5 + 0.4 * ct, mapBand(0.5 + 0.4 * st, band)));
    }
    for (let i = 0; i < segs; i++) acc.indices.push(cIdx, ring[i], ring[i + 1]);
  }
}

function addRod(acc, from, to, rFrom, rTo, segs, band) {
  const { len, matrix } = mat4AlignY(from, to);
  if (len < 1e-5) return;
  addCylinder(acc, rTo, rFrom, len, segs, band, matrix);
}

/**
 * Append a closed axis-aligned box transformed by xform.
 */
function addBox(acc, w, h, d, band, xform = mat4Identity()) {
  const hx = w * 0.5;
  const hy = h * 0.5;
  const hz = d * 0.5;
  const faces = [
    // +Z front
    { n: [0, 0, 1], verts: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
    // -Z back
    { n: [0, 0, -1], verts: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]] },
    // +X right
    { n: [1, 0, 0], verts: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]] },
    // -X left
    { n: [-1, 0, 0], verts: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]] },
    // +Y top
    { n: [0, 1, 0], verts: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]] },
    // -Y bottom
    { n: [0, -1, 0], verts: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] },
  ];
  const uvs = [[0.1, 0.9], [0.9, 0.9], [0.9, 0.1], [0.1, 0.1]];
  for (const f of faces) {
    const n = transformDir(f.n, xform);
    const idxs = f.verts.map((v, k) => {
      const p = transformPoint(v, xform);
      return pushV(acc, p[0], p[1], p[2], n[0], n[1], n[2], uvs[k][0], mapBand(uvs[k][1], band));
    });
    acc.indices.push(idxs[0], idxs[1], idxs[2], idxs[0], idxs[2], idxs[3]);
  }
}

/**
 * Append a smooth UV ellipsoid.
 */
function addEllipsoid(acc, rx, ry, rz, segU, segV, band, xform = mat4Identity()) {
  const rows = [];
  for (let j = 0; j <= segV; j++) {
    const v = j / segV;
    const phi = v * Math.PI;
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);
    const row = [];
    for (let i = 0; i <= segU; i++) {
      const u = i / segU;
      const th = u * Math.PI * 2;
      const ct = Math.cos(th);
      const st = Math.sin(th);
      const lx = rx * sp * ct;
      const ly = ry * cp;
      const lz = rz * sp * st;
      // Exact ellipsoid outward normal gradient
      const nx = (sp * ct) / (rx || 1);
      const ny = cp / (ry || 1);
      const nz = (sp * st) / (rz || 1);
      const p = transformPoint([lx, ly, lz], xform);
      const n = transformDir([nx, ny, nz], xform);
      row.push(pushV(acc, p[0], p[1], p[2], n[0], n[1], n[2], u, mapBand(0.1 + 0.8 * v, band)));
    }
    rows.push(row);
  }
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = rows[j][i];
      const b = rows[j][i + 1];
      const c = rows[j + 1][i + 1];
      const d = rows[j + 1][i];
      // Outward CCW winding matching (x=sin(phi)cos(theta), y=cos(phi), z=sin(phi)sin(theta))
      if (j > 0) acc.indices.push(a, b, c);
      if (j < segV - 1) acc.indices.push(a, c, d);
    }
  }
}

/**
 * Append a thick solid conical douli (竹編斗笠) with outward top AND underside.
 */
function addDouliHat(acc, radius, height, segs, thickness, band, xform = mat4Identity()) {
  const rings = 3;
  const makeShell = (yOff, flip) => {
    const grid = [];
    for (let r = 0; r <= rings; r++) {
      const f = r / rings;
      const rad = Math.max(0.012, radius * f);
      // Slight curved flare typical of Taiwanese bamboo douli
      const y = height * Math.pow(1 - f, 0.88) + yOff;
      const row = [];
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const th = u * Math.PI * 2;
        const ct = Math.cos(th);
        const st = Math.sin(th);
        const slope = height / radius;
        const nLocal = flip ? [-ct * slope, -1, -st * slope] : [ct * slope, 1, st * slope];
        const p = transformPoint([rad * ct, y, rad * st], xform);
        const n = transformDir(nLocal, xform);
        row.push(pushV(acc, p[0], p[1], p[2], n[0], n[1], n[2], u, mapBand(0.08 + 0.84 * f, band)));
      }
      grid.push(row);
    }
    for (let r = 0; r < rings; r++) {
      for (let i = 0; i < segs; i++) {
        const a = grid[r][i];
        const b = grid[r][i + 1];
        const c = grid[r + 1][i + 1];
        const d = grid[r + 1][i];
        if (!flip) acc.indices.push(a, b, c, a, c, d);
        else acc.indices.push(a, c, b, a, d, c);
      }
    }
    return grid[rings];
  };

  makeShell(thickness * 0.5, false);
  makeShell(-thickness * 0.5, true);

  // Close outer rim lip
  const rimT = [];
  const rimB = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const th = u * Math.PI * 2;
    const ct = Math.cos(th);
    const st = Math.sin(th);
    const pT = transformPoint([radius * ct, thickness * 0.5, radius * st], xform);
    const pB = transformPoint([radius * ct, -thickness * 0.5, radius * st], xform);
    const n = transformDir([ct, 0, st], xform);
    rimT.push(pushV(acc, pT[0], pT[1], pT[2], n[0], n[1], n[2], u, mapBand(0.85, band)));
    rimB.push(pushV(acc, pB[0], pB[1], pB[2], n[0], n[1], n[2], u, mapBand(0.95, band)));
  }
  for (let i = 0; i < segs; i++) {
    acc.indices.push(rimT[i], rimT[i + 1], rimB[i], rimT[i + 1], rimB[i + 1], rimB[i]);
  }
}

/**
 * Append a closed tube swept along a 3D polyline.
 */
function addTube(acc, points, radii, segs, band) {
  const rings = [];
  for (let pIdx = 0; pIdx < points.length; pIdx++) {
    const p = points[pIdx];
    const prev = points[Math.max(0, pIdx - 1)];
    const next = points[Math.min(points.length - 1, pIdx + 1)];
    let tx = next[0] - prev[0];
    let ty = next[1] - prev[1];
    let tz = next[2] - prev[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl;
    ty /= tl;
    tz /= tl;
    const ref = Math.abs(ty) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let ux = ref[1] * tz - ref[2] * ty;
    let uy = ref[2] * tx - ref[0] * tz;
    let uz = ref[0] * ty - ref[1] * tx;
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul;
    uy /= ul;
    uz /= ul;
    const vx = ty * uz - tz * uy;
    const vy = tz * ux - tx * uz;
    const vz = tx * uy - ty * ux;
    const r = Array.isArray(radii) ? radii[pIdx] : radii;
    const vCoord = pIdx / Math.max(1, points.length - 1);
    const ring = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const th = u * Math.PI * 2;
      const ct = Math.cos(th);
      const st = Math.sin(th);
      const nx = ux * ct + vx * st;
      const ny = uy * ct + vy * st;
      const nz = uz * ct + vz * st;
      ring.push(
        pushV(
          acc,
          p[0] + r * nx,
          p[1] + r * ny,
          p[2] + r * nz,
          nx,
          ny,
          nz,
          u,
          mapBand(0.08 + 0.84 * vCoord, band),
        ),
      );
    }
    rings.push(ring);
  }
  for (let pIdx = 0; pIdx < rings.length - 1; pIdx++) {
    const a = rings[pIdx];
    const b = rings[pIdx + 1];
    for (let i = 0; i < segs; i++) {
      acc.indices.push(a[i], a[i + 1], b[i], a[i + 1], b[i + 1], b[i]);
    }
  }
  // End caps
  for (const isEnd of [false, true]) {
    const idx = isEnd ? points.length - 1 : 0;
    const p = points[idx];
    const adj = points[isEnd ? idx - 1 : idx + 1];
    const sign = isEnd ? 1 : -1;
    const nx = (p[0] - adj[0]) * sign;
    const ny = (p[1] - adj[1]) * sign;
    const nz = (p[2] - adj[2]) * sign;
    const nl = Math.hypot(nx, ny, nz) || 1;
    const nn = [nx / nl, ny / nl, nz / nl];
    const c = pushV(acc, p[0], p[1], p[2], nn[0], nn[1], nn[2], 0.5, mapBand(0.5, band));
    const r = Array.isArray(radii) ? radii[idx] : radii;
    const ring = rings[idx];
    for (let i = 0; i < segs; i++) {
      if (isEnd) acc.indices.push(c, ring[i + 1], ring[i]);
      else acc.indices.push(c, ring[i], ring[i + 1]);
    }
    void r;
  }
}

/**
 * Append a black Qing-era skullcap (瓜皮帽) with small crown button.
 */
function addSkullcap(acc, rx, ry, rz, segU, segV, band, xform = mat4Identity()) {
  const rows = [];
  for (let j = 0; j <= segV; j++) {
    const f = j / segV;
    const phi = f * (Math.PI * 0.56);
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);
    const row = [];
    for (let i = 0; i <= segU; i++) {
      const u = i / segU;
      const th = u * Math.PI * 2;
      const ct = Math.cos(th);
      const st = Math.sin(th);
      const lx = rx * sp * ct;
      const ly = ry * cp;
      const lz = rz * sp * st;
      const p = transformPoint([lx, ly, lz], xform);
      const n = transformDir([(sp * ct) / rx, cp / ry, (sp * st) / rz], xform);
      row.push(pushV(acc, p[0], p[1], p[2], n[0], n[1], n[2], u, mapBand(0.1 + 0.8 * f, band)));
    }
    rows.push(row);
  }
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = rows[j][i];
      const b = rows[j][i + 1];
      const c = rows[j + 1][i + 1];
      const d = rows[j + 1][i];
      if (j > 0) acc.indices.push(a, b, c);
      acc.indices.push(a, c, d);
    }
  }
  // Underside brim closure
  const bot = rows[segV];
  const center = transformPoint([0, Math.cos(Math.PI * 0.56) * ry, 0], xform);
  const nD = transformDir([0, -1, 0], xform);
  const cIdx = pushV(acc, center[0], center[1], center[2], nD[0], nD[1], nD[2], 0.5, mapBand(0.5, band));
  for (let i = 0; i < segU; i++) {
    acc.indices.push(cIdx, bot[i], bot[i + 1]);
  }
  // Small top knot button
  const btnX = mat4Mul(xform, mat4Translate(0, ry + 0.014, 0));
  addEllipsoid(acc, 0.02, 0.018, 0.02, 8, 5, band, btnX);
}

/**
 * Append a classic Qing-era queue braid hanging behind head (-Z).
 */
function addQueueBraid(acc, startY, headZ, band) {
  const pts = [
    [0, startY, headZ - 0.088],
    [0, startY - 0.08, headZ - 0.132],
    [0, startY - 0.22, headZ - 0.150],
    [0.01, startY - 0.36, headZ - 0.145],
    [0.015, startY - 0.47, headZ - 0.136],
  ];
  const rads = [0.032, 0.026, 0.021, 0.016, 0.010];
  addTube(acc, pts, rads, 8, band);
}

/**
 * Helper to create a 3-material accumulator bucket for a single scene node.
 */
function createBuckets() {
  return [
    createPartAcc('skin_hair'),
    createPartAcc('garment'),
    createPartAcc('prop_trim'),
  ];
}

function attachBucketsToNode(doc, node, buckets, materials, nodeName) {
  const buf = doc.getRoot().listBuffers()[0];
  const mesh = doc.createMesh(nodeName);
  let hasGeom = false;
  for (let mIdx = 0; mIdx < buckets.length; mIdx++) {
    const acc = buckets[mIdx];
    if (acc.indices.length === 0) continue;
    hasGeom = true;
    const posAcc = doc
      .createAccessor(`${nodeName}_${acc.name}_pos`)
      .setType('VEC3')
      .setArray(new Float32Array(acc.positions))
      .setBuffer(buf);
    const normAcc = doc
      .createAccessor(`${nodeName}_${acc.name}_norm`)
      .setType('VEC3')
      .setArray(new Float32Array(acc.normals))
      .setBuffer(buf);
    const uvAcc = doc
      .createAccessor(`${nodeName}_${acc.name}_uv`)
      .setType('VEC2')
      .setArray(new Float32Array(acc.uvs))
      .setBuffer(buf);
    const idxAcc = doc
      .createAccessor(`${nodeName}_${acc.name}_idx`)
      .setType('SCALAR')
      .setArray(new Uint16Array(acc.indices))
      .setBuffer(buf);
    const prim = doc
      .createPrimitive()
      .setAttribute('POSITION', posAcc)
      .setAttribute('NORMAL', normAcc)
      .setAttribute('TEXCOORD_0', uvAcc)
      .setIndices(idxAcc)
      .setMaterial(materials[mIdx]);
    mesh.addPrimitive(prim);
  }
  if (hasGeom) node.setMesh(mesh);
}

function eulerXYZToQuat(rx, ry, rz) {
  const cx = Math.cos(rx * 0.5);
  const sx = Math.sin(rx * 0.5);
  const cy = Math.cos(ry * 0.5);
  const sy = Math.sin(ry * 0.5);
  const cz = Math.cos(rz * 0.5);
  const sz = Math.sin(rz * 0.5);
  const x = sx * cy * cz + cx * sy * sz;
  const y = cx * sy * cz - sx * cy * sz;
  const z = cx * cy * sz + sx * sy * cz;
  const w = cx * cy * cz - sx * sy * sz;
  const len = Math.hypot(x, y, z, w) || 1;
  return [x / len, y / len, z / len, w / len];
}

function addQuatTrack(doc, anim, buffer, node, times, eulers) {
  const tAcc = doc
    .createAccessor(`${node.getName()}_t`)
    .setType('SCALAR')
    .setArray(new Float32Array(times))
    .setBuffer(buffer);
  const quats = new Float32Array(eulers.length * 4);
  for (let i = 0; i < eulers.length; i++) {
    const q = eulerXYZToQuat(eulers[i][0], eulers[i][1], eulers[i][2]);
    quats[i * 4] = q[0];
    quats[i * 4 + 1] = q[1];
    quats[i * 4 + 2] = q[2];
    quats[i * 4 + 3] = q[3];
  }
  const vAcc = doc
    .createAccessor(`${node.getName()}_rot`)
    .setType('VEC4')
    .setArray(quats)
    .setBuffer(buffer);
  const sampler = doc
    .createAnimationSampler()
    .setInput(tAcc)
    .setOutput(vAcc)
    .setInterpolation('LINEAR');
  const channel = doc
    .createAnimationChannel()
    .setTargetNode(node)
    .setTargetPath('rotation')
    .setSampler(sampler);
  anim.addSampler(sampler).addChannel(channel);
}

function addVec3Track(doc, anim, buffer, node, path, times, vecs) {
  const tAcc = doc
    .createAccessor(`${node.getName()}_${path}_t`)
    .setType('SCALAR')
    .setArray(new Float32Array(times))
    .setBuffer(buffer);
  const vals = new Float32Array(vecs.length * 3);
  for (let i = 0; i < vecs.length; i++) {
    vals[i * 3] = vecs[i][0];
    vals[i * 3 + 1] = vecs[i][1];
    vals[i * 3 + 2] = vecs[i][2];
  }
  const vAcc = doc
    .createAccessor(`${node.getName()}_${path}`)
    .setType('VEC3')
    .setArray(vals)
    .setBuffer(buffer);
  const sampler = doc
    .createAnimationSampler()
    .setInput(tAcc)
    .setOutput(vAcc)
    .setInterpolation('LINEAR');
  const channel = doc
    .createAnimationChannel()
    .setTargetNode(node)
    .setTargetPath(path)
    .setSampler(sampler);
  anim.addSampler(sampler).addChannel(channel);
}

function addShoes(legsB, xOffset, isSandal = false) {
  for (const s of [-1, 1]) {
    const x = s * xOffset;
    // Foot base strictly at y = 0.0 -> center y = 0.035, height = 0.07
    if (isSandal) {
      addBox(legsB[2], 0.11, 0.04, 0.23, PROP_C, mat4Translate(x, 0.02, 0.035));
      addBox(legsB[0], 0.095, 0.045, 0.15, SKIN_BAND, mat4Translate(x, 0.055, 0.02));
      addBox(legsB[2], 0.108, 0.018, 0.04, PROP_C, mat4Translate(x, 0.06, 0.055));
    } else {
      addBox(legsB[0], 0.11, 0.07, 0.23, SHOE_BAND, mat4Translate(x, 0.035, 0.04));
      addEllipsoid(legsB[0], 0.056, 0.04, 0.06, 8, 5, SHOE_BAND, mat4Translate(x, 0.04, 0.14));
    }
  }
}

function buildHead(headB, { hat = 'douli', hatRadius = 0.28, hatHeight = 0.15 }) {
  // Neck + rounded head
  addCylinder(headB[0], 0.052, 0.058, 0.08, 10, SKIN_BAND, mat4Translate(0, 0.04, 0));
  addEllipsoid(headB[0], 0.098, 0.118, 0.106, 14, 9, SKIN_BAND, mat4Translate(0, 0.175, 0.006));
  // Subtle ears
  for (const s of [-1, 1]) {
    addEllipsoid(headB[0], 0.018, 0.032, 0.024, 6, 4, SKIN_BAND, mat4Translate(s * 0.096, 0.172, -0.004));
  }
  // Nose ridge for clear front reading
  addEllipsoid(headB[0], 0.018, 0.026, 0.025, 6, 4, SKIN_BAND, mat4Translate(0, 0.168, 0.106));
  // Dark hair cap on back/sides + subtle brow dots
  addEllipsoid(headB[0], 0.098, 0.072, 0.104, 12, 6, HAIR_BAND, mat4Translate(0, 0.215, -0.006));
  for (const s of [-1, 1]) {
    addBox(headB[0], 0.028, 0.01, 0.012, HAIR_BAND, mat4Translate(s * 0.036, 0.20, 0.101));
    addEllipsoid(headB[0], 0.011, 0.009, 0.008, 6, 4, HAIR_BAND, mat4Translate(s * 0.036, 0.182, 0.103));
  }
  // Queue braid hanging behind head (-Z)
  addQueueBraid(headB[0], 0.18, -0.01, HAIR_BAND);

  if (hat === 'douli') {
    // Classic Taiwanese bamboo conical hat (douli)
    addDouliHat(headB[2], hatRadius, hatHeight, 14, 0.018, PROP_A, mat4Translate(0, 0.255, 0));
    // Inner dark cloth headband
    addCylinder(headB[0], 0.104, 0.104, 0.026, 12, HAIR_BAND, mat4Translate(0, 0.246, 0));
  } else {
    // Black Qing-era melon skullcap (瓜皮帽)
    addSkullcap(headB[0], 0.104, 0.082, 0.111, 14, 6, HAIR_BAND, mat4Translate(0, 0.232, 0));
  }
}

function buildPorter(doc, materials) {
  const root = doc.createNode('character-porter');
  const legs = doc.createNode('legs');
  const torso = doc.createNode('torso').setTranslation([0, 0.78, 0]);
  const head = doc.createNode('head').setTranslation([0, 0.50, 0]);
  const armL = doc.createNode('arm_l').setTranslation([-0.23, 0.43, 0]);
  const armR = doc.createNode('arm_r').setTranslation([0.23, 0.43, 0]);
  const prop = doc.createNode('prop').setTranslation([0.19, 0.52, 0.02]);

  root.addChild(legs).addChild(torso);
  torso.addChild(head).addChild(armL).addChild(armR).addChild(prop);

  // Legs (static, strictly grounded at minY = 0)
  const legsB = createBuckets();
  addShoes(legsB, 0.11, true);
  for (const s of [-1, 1]) {
    // Exposed calves
    addCylinder(legsB[0], 0.056, 0.044, 0.34, 10, SKIN_BAND, mat4Translate(s * 0.11, 0.22, 0));
    // Dark slate rolled work shorts
    addCylinder(legsB[1], 0.095, 0.072, 0.38, 12, CLOTH_SEC, mat4Translate(s * 0.11, 0.56, 0));
    // Rolled hem cuff
    addCylinder(legsB[1], 0.078, 0.078, 0.04, 12, CLOTH_TRIM, mat4Translate(s * 0.11, 0.38, 0));
  }
  // Pelvis block
  addCylinder(legsB[1], 0.17, 0.185, 0.16, 12, CLOTH_SEC, mat4Translate(0, 0.73, 0));

  // Torso: coarse indigo short work jacket + raw linen waist sash
  const torsoB = createBuckets();
  addCylinder(torsoB[1], 0.19, 0.18, 0.48, 12, CLOTH_MAIN, mat4Translate(0, 0.24, 0));
  // Rounded shoulders (flush at top of torso cylinder so there is no flat step)
  addEllipsoid(torsoB[1], 0.235, 0.088, 0.155, 12, 6, CLOTH_MAIN, mat4Translate(0, 0.455, 0));
  // Stand collar & front center trim strip (對襟短衫)
  addCylinder(torsoB[1], 0.078, 0.09, 0.06, 10, CLOTH_TRIM, mat4Translate(0, 0.505, 0));
  addBox(torsoB[1], 0.032, 0.38, 0.024, CLOTH_TRIM, mat4Translate(0, 0.24, 0.182));
  // Linen waist sash
  addCylinder(torsoB[1], 0.196, 0.196, 0.085, 12, CLOTH_TRIM, mat4Translate(0, 0.06, 0));
  // Trailing sash knot on front-left
  addBox(torsoB[1], 0.056, 0.14, 0.026, CLOTH_TRIM, mat4FromTRS({ t: [-0.08, -0.02, 0.19], r: [0.08, 0, -0.18] }));

  // Head with bamboo douli hat
  const headB = createBuckets();
  buildHead(headB, { hat: 'douli', hatRadius: 0.29, hatHeight: 0.145 });

  // Left arm swinging gently down (with rounded shoulder cap)
  const armLB = createBuckets();
  addEllipsoid(armLB[1], 0.072, 0.072, 0.072, 10, 6, CLOTH_MAIN, mat4Translate(0, 0.01, 0));
  addCylinder(armLB[1], 0.068, 0.056, 0.21, 10, CLOTH_MAIN, mat4FromTRS({ t: [-0.02, -0.10, 0], r: [0.05, 0, -0.14] }));
  addCylinder(armLB[1], 0.060, 0.060, 0.035, 10, CLOTH_TRIM, mat4FromTRS({ t: [-0.04, -0.20, 0.01], r: [0.05, 0, -0.14] }));
  addRod(armLB[0], [-0.04, -0.20, 0.01], [-0.07, -0.44, 0.06], 0.045, 0.036, 10, SKIN_BAND);
  addEllipsoid(armLB[0], 0.04, 0.05, 0.032, 8, 5, SKIN_BAND, mat4Translate(-0.075, -0.47, 0.068));

  // Right arm raised up steadying the bamboo carrying pole on the right shoulder
  const armRB = createBuckets();
  addEllipsoid(armRB[1], 0.072, 0.072, 0.072, 10, 6, CLOTH_MAIN, mat4Translate(0, 0.01, 0));
  addCylinder(armRB[1], 0.068, 0.058, 0.20, 10, CLOTH_MAIN, mat4FromTRS({ t: [0.05, -0.07, 0.06], r: [-0.52, 0, 0.45] }));
  addCylinder(armRB[1], 0.062, 0.062, 0.035, 10, CLOTH_TRIM, mat4FromTRS({ t: [0.09, -0.14, 0.12], r: [-0.52, 0, 0.45] }));
  addRod(armRB[0], [0.09, -0.14, 0.12], [0.01, 0.06, 0.28], 0.045, 0.037, 10, SKIN_BAND);
  addEllipsoid(armRB[0], 0.042, 0.044, 0.042, 8, 5, SKIN_BAND, mat4Translate(0.0, 0.08, 0.30));

  // Prop: Curved bamboo carrying pole (front-to-back over right shoulder!) + 2 hemp slings + 2 woven baskets
  const propB = createBuckets();
  const polePts = [
    [0, -0.06, -0.82],
    [0, -0.005, -0.44],
    [0, 0.025, 0.0],
    [0, -0.005, 0.44],
    [0, -0.06, 0.82],
  ];
  addTube(propB[2], polePts, [0.022, 0.028, 0.032, 0.028, 0.022], 10, PROP_B);
  // Subtle bamboo node bands along pole
  for (const nz of [-0.52, -0.22, 0.22, 0.52]) {
    addCylinder(propB[2], 0.034, 0.034, 0.018, 10, PROP_C, mat4FromTRS({ t: [0, nz === 0 ? 0.025 : 0.002, nz], r: [Math.PI / 2, 0, 0] }));
  }
  // Two suspended woven cargo baskets (front and back ends)
  for (const endZ of [-0.74, 0.74]) {
    const basketY = -0.56;
    // Double hemp rope slings
    for (const sideX of [-0.14, 0.14]) {
      addRod(propB[2], [0, -0.05, endZ], [sideX, basketY + 0.14, endZ], 0.011, 0.010, 6, PROP_C);
    }
    for (const sideZ of [-0.12, 0.12]) {
      addRod(propB[2], [0, -0.05, endZ], [0, basketY + 0.14, endZ + sideZ], 0.011, 0.010, 6, PROP_C);
    }
    // Basket body
    addCylinder(propB[2], 0.185, 0.14, 0.26, 12, PROP_A, mat4Translate(0, basketY, endZ));
    // Basket rim hoop
    addCylinder(propB[2], 0.195, 0.195, 0.032, 12, PROP_B, mat4Translate(0, basketY + 0.125, endZ));
    // Wrapped cloth cargo mound inside basket
    addEllipsoid(propB[2], 0.16, 0.09, 0.155, 10, 6, PROP_C, mat4Translate(0, basketY + 0.135, endZ));
  }

  attachBucketsToNode(doc, legs, legsB, materials, 'porter_legs');
  attachBucketsToNode(doc, torso, torsoB, materials, 'porter_torso');
  attachBucketsToNode(doc, head, headB, materials, 'porter_head');
  attachBucketsToNode(doc, armL, armLB, materials, 'porter_arm_l');
  attachBucketsToNode(doc, armR, armRB, materials, 'porter_arm_r');
  attachBucketsToNode(doc, prop, propB, materials, 'porter_prop');

  // Slow idle animation (4.0s loop, root zero displacement)
  const buf = doc.getRoot().listBuffers()[0];
  const anim = doc.createAnimation('idle');
  const times = [0.0, 1.0, 2.0, 3.0, 4.0];
  addVec3Track(doc, anim, buf, torso, 'translation', times, [
    [0, 0.78, 0],
    [0, 0.790, 0],
    [0, 0.778, 0],
    [0, 0.790, 0],
    [0, 0.78, 0],
  ]);
  addQuatTrack(doc, anim, buf, torso, times, [
    [0.01, 0, 0],
    [0.035, 0.025, 0.015],
    [0.01, 0, 0],
    [0.03, -0.02, -0.012],
    [0.01, 0, 0],
  ]);
  addQuatTrack(doc, anim, buf, prop, times, [
    [0, 0, 0],
    [0.045, 0, 0.015],
    [0, 0, 0],
    [-0.042, 0, -0.012],
    [0, 0, 0],
  ]);
  addQuatTrack(doc, anim, buf, head, times, [
    [0, 0, 0],
    [0.02, 0.06, 0],
    [0, 0, 0],
    [-0.02, -0.05, 0],
    [0, 0, 0],
  ]);
  addQuatTrack(doc, anim, buf, armL, times, [
    [0, 0, 0],
    [-0.08, 0, 0],
    [0.02, 0, 0],
    [0.09, 0, 0],
    [0, 0, 0],
  ]);

  return root;
}

function buildFisherman(doc, materials) {
  const root = doc.createNode('character-fisherman');
  const legs = doc.createNode('legs');
  const torso = doc.createNode('torso').setTranslation([0, 0.77, 0]);
  const head = doc.createNode('head').setTranslation([0, 0.49, 0]);
  const armL = doc.createNode('arm_l').setTranslation([-0.22, 0.42, 0]);
  const armR = doc.createNode('arm_r').setTranslation([0.22, 0.42, 0]);
  const prop = doc.createNode('prop').setTranslation([0, 0.16, 0.24]);

  root.addChild(legs).addChild(torso);
  torso.addChild(head).addChild(armL).addChild(armR).addChild(prop);

  // Legs (static, grounded)
  const legsB = createBuckets();
  addShoes(legsB, 0.115, true);
  for (const s of [-1, 1]) {
    // Bare calves from rolled trousers
    addCylinder(legsB[0], 0.055, 0.043, 0.30, 10, SKIN_BAND, mat4Translate(s * 0.115, 0.20, 0));
    // Rolled tea-brown trousers
    addCylinder(legsB[1], 0.102, 0.082, 0.44, 12, CLOTH_SEC, mat4Translate(s * 0.115, 0.54, 0));
    addCylinder(legsB[1], 0.088, 0.088, 0.045, 12, CLOTH_TRIM, mat4Translate(s * 0.115, 0.33, 0));
  }
  addCylinder(legsB[1], 0.175, 0.19, 0.15, 12, CLOTH_SEC, mat4Translate(0, 0.72, 0));

  // Torso: deep indigo tunic + rope belt + hip fish creel basket
  const torsoB = createBuckets();
  addCylinder(torsoB[1], 0.188, 0.184, 0.47, 12, CLOTH_MAIN, mat4Translate(0, 0.23, 0));
  addEllipsoid(torsoB[1], 0.232, 0.088, 0.152, 12, 6, CLOTH_MAIN, mat4Translate(0, 0.445, 0));
  // Subtle overlapping right-lapel collar (右衽大襟, seamless joined bevels)
  addRod(torsoB[1], [0.02, 0.485, 0.158], [-0.115, 0.355, 0.168], 0.017, 0.016, 6, CLOTH_TRIM);
  addRod(torsoB[1], [-0.115, 0.355, 0.168], [-0.118, 0.095, 0.166], 0.016, 0.016, 6, CLOTH_TRIM);
  addCylinder(torsoB[1], 0.078, 0.09, 0.058, 10, CLOTH_TRIM, mat4Translate(0, 0.495, 0));
  // Coarse hemp rope waist belt
  addCylinder(torsoB[2], 0.198, 0.198, 0.055, 12, PROP_C, mat4Translate(0, 0.07, 0));
  // Side bamboo fish creel hanging at right hip
  addCylinder(torsoB[2], 0.075, 0.095, 0.19, 10, PROP_A, mat4FromTRS({ t: [0.22, -0.02, -0.04], r: [0.08, 0, -0.22] }));
  addCylinder(torsoB[2], 0.082, 0.082, 0.026, 10, PROP_B, mat4FromTRS({ t: [0.20, 0.075, -0.045], r: [0.08, 0, -0.22] }));

  // Head with wider-brim bamboo douli hat
  const headB = createBuckets();
  buildHead(headB, { hat: 'douli', hatRadius: 0.34, hatHeight: 0.14 });

  // Both arms reaching forward holding the coiled hemp fishing net (with shoulder caps)
  const armLB = createBuckets();
  const armRB = createBuckets();
  for (const [b, s] of [[armLB, -1], [armRB, 1]]) {
    addEllipsoid(b[1], 0.062, 0.062, 0.062, 10, 6, CLOTH_MAIN, mat4Translate(s * -0.015, 0.002, 0.01));
    addCylinder(b[1], 0.064, 0.056, 0.21, 10, CLOTH_MAIN, mat4FromTRS({ t: [s * 0.02, -0.09, 0.06], r: [-0.55, 0, s * -0.18] }));
    addCylinder(b[1], 0.062, 0.062, 0.032, 10, CLOTH_TRIM, mat4FromTRS({ t: [s * 0.04, -0.17, 0.12], r: [-0.55, 0, s * -0.18] }));
    addRod(b[0], [s * 0.04, -0.17, 0.12], [s * -0.05, -0.24, 0.26], 0.042, 0.035, 10, SKIN_BAND);
    addEllipsoid(b[0], 0.038, 0.038, 0.04, 8, 5, SKIN_BAND, mat4Translate(s * -0.06, -0.245, 0.28));
  }

  // Prop: Coiled hemp fishing net bundle + wooden float toggles
  const propB = createBuckets();
  // Main draped net bundle
  addEllipsoid(propB[2], 0.20, 0.10, 0.11, 12, 8, PROP_C, mat4FromTRS({ t: [0, 0, 0.04], r: [0.15, 0, 0] }));
  // Draped hanging folds
  for (const sx of [-0.11, 0, 0.11]) {
    addCylinder(propB[2], 0.052, 0.032, 0.28, 8, PROP_C, mat4FromTRS({ t: [sx, -0.14, 0.05], r: [0.08, 0, sx * 0.8] }));
  }
  // Wooden net floats along top rope
  for (let i = -2; i <= 2; i++) {
    addEllipsoid(propB[2], 0.025, 0.032, 0.025, 8, 5, PROP_B, mat4Translate(i * 0.075, 0.095, 0.04 + Math.abs(i) * -0.008));
  }
  // Short bamboo net handle / crossbar
  addRod(propB[2], [-0.24, 0.02, 0.02], [0.24, 0.02, 0.02], 0.022, 0.020, 8, PROP_B);

  attachBucketsToNode(doc, legs, legsB, materials, 'fisherman_legs');
  attachBucketsToNode(doc, torso, torsoB, materials, 'fisherman_torso');
  attachBucketsToNode(doc, head, headB, materials, 'fisherman_head');
  attachBucketsToNode(doc, armL, armLB, materials, 'fisherman_arm_l');
  attachBucketsToNode(doc, armR, armRB, materials, 'fisherman_arm_r');
  attachBucketsToNode(doc, prop, propB, materials, 'fisherman_prop');

  // Slow idle animation (4.4s loop)
  const buf = doc.getRoot().listBuffers()[0];
  const anim = doc.createAnimation('idle');
  const times = [0.0, 1.1, 2.2, 3.3, 4.4];
  addVec3Track(doc, anim, buf, torso, 'translation', times, [
    [0, 0.77, 0],
    [0, 0.781, 0],
    [0, 0.77, 0],
    [0, 0.779, 0],
    [0, 0.77, 0],
  ]);
  addQuatTrack(doc, anim, buf, torso, times, [
    [0.02, 0, 0],
    [0.04, -0.045, 0],
    [0.02, 0, 0],
    [0.035, 0.04, 0],
    [0.02, 0, 0],
  ]);
  addQuatTrack(doc, anim, buf, head, times, [
    [0.06, 0, 0],
    [0.12, -0.10, 0],
    [0.05, 0.02, 0],
    [0.11, 0.11, 0],
    [0.06, 0, 0],
  ]);
  addQuatTrack(doc, anim, buf, prop, times, [
    [0, 0, 0],
    [0.06, 0, 0.025],
    [0, 0, 0],
    [0.05, 0, -0.025],
    [0, 0, 0],
  ]);

  return root;
}

function buildPilgrim(doc, materials) {
  const root = doc.createNode('character-pilgrim');
  const legs = doc.createNode('legs');
  const torso = doc.createNode('torso').setTranslation([0, 0.78, 0]);
  const head = doc.createNode('head').setTranslation([0, 0.50, 0]);
  const armL = doc.createNode('arm_l').setTranslation([-0.21, 0.42, 0]);
  const armR = doc.createNode('arm_r').setTranslation([0.21, 0.42, 0]);
  const prop = doc.createNode('prop').setTranslation([0, 0.30, 0.25]);

  root.addChild(legs).addChild(torso);
  torso.addChild(head).addChild(armL).addChild(armR).addChild(prop);

  // Legs: sober long robe skirt (changshan) reaching ankles + cloth shoes (static grounded)
  const legsB = createBuckets();
  addShoes(legsB, 0.10, false);
  // Subtle lower robe flare from y=0.07 to y=0.80
  addCylinder(legsB[1], 0.185, 0.255, 0.72, 16, CLOTH_MAIN, mat4Translate(0, 0.44, 0));
  // Dark slate hem trim ring
  addCylinder(legsB[1], 0.258, 0.262, 0.05, 16, CLOTH_SEC, mat4Translate(0, 0.105, 0));

  // Torso: upper grey-blue long robe + overlapping collar trim (右衽大襟) + modest belt
  const torsoB = createBuckets();
  addCylinder(torsoB[1], 0.184, 0.186, 0.48, 14, CLOTH_MAIN, mat4Translate(0, 0.24, 0));
  addEllipsoid(torsoB[1], 0.228, 0.088, 0.15, 12, 6, CLOTH_MAIN, mat4Translate(0, 0.455, 0));
  addCylinder(torsoB[1], 0.078, 0.086, 0.06, 12, CLOTH_SEC, mat4Translate(0, 0.505, 0));
  addRod(torsoB[1], [0.02, 0.488, 0.156], [-0.112, 0.358, 0.166], 0.016, 0.015, 6, CLOTH_SEC);
  addRod(torsoB[1], [-0.112, 0.358, 0.166], [-0.116, 0.055, 0.165], 0.015, 0.015, 6, CLOTH_SEC);
  addCylinder(torsoB[1], 0.194, 0.194, 0.055, 14, CLOTH_TRIM, mat4Translate(0, 0.04, 0));

  // Head with black Qing skullcap + queue braid
  const headB = createBuckets();
  buildHead(headB, { hat: 'skullcap' });

  // Both wide-sleeved arms brought together respectfully in front of chest (with tucked shoulder caps)
  const armLB = createBuckets();
  const armRB = createBuckets();
  for (const [b, s] of [[armLB, -1], [armRB, 1]]) {
    addEllipsoid(b[1], 0.064, 0.064, 0.064, 10, 6, CLOTH_MAIN, mat4Translate(s * -0.015, 0.002, 0.015));
    addCylinder(b[1], 0.070, 0.066, 0.28, 12, CLOTH_MAIN, mat4FromTRS({ t: [s * -0.04, -0.10, 0.10], r: [-0.85, s * 0.35, s * -0.28] }));
    addCylinder(b[1], 0.070, 0.070, 0.035, 12, CLOTH_SEC, mat4FromTRS({ t: [s * -0.14, -0.14, 0.22], r: [-0.85, s * 0.35, s * -0.28] }));
    addEllipsoid(b[0], 0.036, 0.042, 0.036, 8, 5, SKIN_BAND, mat4Translate(s * -0.18, -0.125, 0.25));
  }

  // Prop: Three vertical incense sticks clasped respectfully before chest
  const propB = createBuckets();
  for (const ox of [-0.018, 0, 0.018]) {
    // Bamboo incense base stem
    addCylinder(propB[2], 0.0055, 0.0055, 0.16, 6, PROP_A, mat4FromTRS({ t: [ox, 0.06, 0.01], r: [0.16, 0, ox * -1.4] }));
    // Incense stick shaft (reddish brown)
    addCylinder(propB[2], 0.007, 0.007, 0.26, 6, PROP_B, mat4FromTRS({ t: [ox * 1.15, 0.24, 0.04], r: [0.16, 0, ox * -1.4] }));
    // Pale ash tip
    addEllipsoid(propB[2], 0.009, 0.012, 0.009, 6, 4, PROP_C, mat4Translate(ox * 1.35, 0.375, 0.06));
  }

  attachBucketsToNode(doc, legs, legsB, materials, 'pilgrim_legs');
  attachBucketsToNode(doc, torso, torsoB, materials, 'pilgrim_torso');
  attachBucketsToNode(doc, head, headB, materials, 'pilgrim_head');
  attachBucketsToNode(doc, armL, armLB, materials, 'pilgrim_arm_l');
  attachBucketsToNode(doc, armR, armRB, materials, 'pilgrim_arm_r');
  attachBucketsToNode(doc, prop, propB, materials, 'pilgrim_prop');

  // Slow reverent bow idle animation (4.8s loop)
  const buf = doc.getRoot().listBuffers()[0];
  const anim = doc.createAnimation('idle');
  const times = [0.0, 1.4, 2.6, 3.8, 4.8];
  addQuatTrack(doc, anim, buf, torso, times, [
    [0.02, 0, 0],
    [0.11, 0, 0],
    [0.11, 0, 0],
    [0.02, 0, 0],
    [0.02, 0, 0],
  ]);
  addQuatTrack(doc, anim, buf, head, times, [
    [0.02, 0, 0],
    [0.09, 0, 0],
    [0.09, 0, 0],
    [0.01, 0, 0],
    [0.02, 0, 0],
  ]);
  addQuatTrack(doc, anim, buf, prop, times, [
    [0, 0, 0],
    [0.05, 0, 0],
    [0.05, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ]);

  return root;
}

function buildMerchant(doc, materials) {
  const root = doc.createNode('character-merchant');
  const legs = doc.createNode('legs');
  const torso = doc.createNode('torso').setTranslation([0, 0.80, 0]);
  const head = doc.createNode('head').setTranslation([0, 0.52, 0]);
  const armL = doc.createNode('arm_l').setTranslation([-0.225, 0.44, 0]);
  const armR = doc.createNode('arm_r').setTranslation([0.225, 0.44, 0]);
  const prop = doc.createNode('prop').setTranslation([0.12, 0.19, 0.25]);

  root.addChild(legs).addChild(torso);
  torso.addChild(head).addChild(armL).addChild(armR).addChild(prop);

  // Legs: warm beige changshan robe lower skirt + dark satin shoes (static grounded)
  const legsB = createBuckets();
  addShoes(legsB, 0.105, false);
  addCylinder(legsB[1], 0.195, 0.262, 0.74, 16, CLOTH_MAIN, mat4Translate(0, 0.45, 0));
  addCylinder(legsB[1], 0.264, 0.268, 0.045, 16, CLOTH_TRIM, mat4Translate(0, 0.10, 0));

  // Torso: beige long robe underneath deep maroon-brown magua vest jacket (對襟馬褂)
  const torsoB = createBuckets();
  // Inner long robe visible at waist & below magua
  addCylinder(torsoB[1], 0.196, 0.196, 0.52, 14, CLOTH_MAIN, mat4Translate(0, 0.25, 0));
  // Outer magua vest (upper torso)
  addCylinder(torsoB[1], 0.21, 0.216, 0.34, 14, CLOTH_SEC, mat4Translate(0, 0.31, 0));
  addEllipsoid(torsoB[1], 0.245, 0.092, 0.165, 12, 6, CLOTH_SEC, mat4Translate(0, 0.465, 0));
  // Center front dark trim + knot frogs (盤扣)
  addBox(torsoB[1], 0.034, 0.34, 0.028, CLOTH_TRIM, mat4Translate(0, 0.31, 0.206));
  for (const fy of [0.22, 0.32, 0.42]) {
    addBox(torsoB[1], 0.075, 0.018, 0.036, CLOTH_TRIM, mat4Translate(0, fy, 0.212));
  }
  // Stand collar
  addCylinder(torsoB[1], 0.084, 0.094, 0.062, 12, CLOTH_TRIM, mat4Translate(0, 0.515, 0));
  // Waist sash below magua
  addCylinder(torsoB[1], 0.202, 0.202, 0.055, 14, CLOTH_TRIM, mat4Translate(0, 0.08, 0));

  // Head with black satin skullcap + queue braid
  const headB = createBuckets();
  buildHead(headB, { hat: 'skullcap' });

  // Left arm resting casually at side in wide robe sleeve (with shoulder cap)
  const armLB = createBuckets();
  addEllipsoid(armLB[1], 0.08, 0.08, 0.08, 10, 6, CLOTH_SEC, mat4Translate(0, 0.01, 0));
  addCylinder(armLB[1], 0.078, 0.072, 0.24, 12, CLOTH_SEC, mat4FromTRS({ t: [-0.03, -0.10, 0.0], r: [0.04, 0, -0.15] }));
  addCylinder(armLB[1], 0.072, 0.078, 0.20, 12, CLOTH_MAIN, mat4FromTRS({ t: [-0.06, -0.29, 0.02], r: [0.08, 0, -0.10] }));
  addCylinder(armLB[1], 0.078, 0.078, 0.035, 12, CLOTH_TRIM, mat4FromTRS({ t: [-0.07, -0.38, 0.03], r: [0.08, 0, -0.10] }));
  addEllipsoid(armLB[0], 0.036, 0.044, 0.032, 8, 5, SKIN_BAND, mat4Translate(-0.075, -0.43, 0.036));

  // Right arm bent forward cradling wooden abacus & ledger book (with shoulder cap)
  const armRB = createBuckets();
  addEllipsoid(armRB[1], 0.08, 0.08, 0.08, 10, 6, CLOTH_SEC, mat4Translate(0, 0.01, 0));
  addCylinder(armRB[1], 0.078, 0.072, 0.23, 12, CLOTH_SEC, mat4FromTRS({ t: [0.03, -0.09, 0.05], r: [-0.45, 0, 0.22] }));
  addCylinder(armRB[1], 0.070, 0.072, 0.19, 12, CLOTH_MAIN, mat4FromTRS({ t: [0.01, -0.21, 0.15], r: [-1.10, -0.22, 0.16] }));
  addCylinder(armRB[1], 0.072, 0.072, 0.032, 12, CLOTH_TRIM, mat4FromTRS({ t: [-0.05, -0.24, 0.23], r: [-1.10, -0.22, 0.16] }));
  addEllipsoid(armRB[0], 0.038, 0.04, 0.038, 8, 5, SKIN_BAND, mat4Translate(-0.08, -0.25, 0.25));

  // Prop: Wooden abacus tilted forward toward viewer so frame & beads read cleanly
  const propB = createBuckets();
  const abX = mat4FromTRS({ t: [0, 0.06, 0.05], r: [0.85, -0.22, 0.08] });
  // Ledger backing book
  addBox(propB[2], 0.24, 0.022, 0.17, PROP_C, mat4Mul(abX, mat4Translate(0, -0.028, 0)));
  // Abacus outer frame (4 thick wooden rails)
  addBox(propB[2], 0.25, 0.032, 0.024, PROP_A, mat4Mul(abX, mat4Translate(0, 0, 0.078)));
  addBox(propB[2], 0.25, 0.032, 0.024, PROP_A, mat4Mul(abX, mat4Translate(0, 0, -0.078)));
  addBox(propB[2], 0.024, 0.032, 0.156, PROP_A, mat4Mul(abX, mat4Translate(-0.114, 0, 0)));
  addBox(propB[2], 0.024, 0.032, 0.156, PROP_A, mat4Mul(abX, mat4Translate(0.114, 0, 0)));
  // Middle divider beam
  addBox(propB[2], 0.22, 0.028, 0.018, PROP_A, mat4Mul(abX, mat4Translate(0, 0.002, -0.018)));
  // Simplified bead rows (raised so they pop visibly)
  for (let c = -2; c <= 2; c++) {
    const bx = c * 0.04;
    addBox(propB[2], 0.022, 0.028, 0.058, PROP_B, mat4Mul(abX, mat4Translate(bx, 0.008, 0.032)));
    addBox(propB[2], 0.022, 0.028, 0.026, PROP_B, mat4Mul(abX, mat4Translate(bx, 0.008, -0.046)));
  }

  attachBucketsToNode(doc, legs, legsB, materials, 'merchant_legs');
  attachBucketsToNode(doc, torso, torsoB, materials, 'merchant_torso');
  attachBucketsToNode(doc, head, headB, materials, 'merchant_head');
  attachBucketsToNode(doc, armL, armLB, materials, 'merchant_arm_l');
  attachBucketsToNode(doc, armR, armRB, materials, 'merchant_arm_r');
  attachBucketsToNode(doc, prop, propB, materials, 'merchant_prop');

  // Slow calm merchant look-around idle animation (5.0s loop)
  const buf = doc.getRoot().listBuffers()[0];
  const anim = doc.createAnimation('idle');
  const times = [0.0, 1.25, 2.5, 3.75, 5.0];
  addVec3Track(doc, anim, buf, torso, 'translation', times, [
    [0, 0.80, 0],
    [0, 0.809, 0],
    [0, 0.80, 0],
    [0, 0.808, 0],
    [0, 0.80, 0],
  ]);
  addQuatTrack(doc, anim, buf, torso, times, [
    [0, 0, 0],
    [0.01, 0.04, 0],
    [0, 0, 0],
    [0.01, -0.035, 0],
    [0, 0, 0],
  ]);
  addQuatTrack(doc, anim, buf, head, times, [
    [0, 0, 0],
    [0.02, 0.14, 0],
    [0.01, 0, 0],
    [0.02, -0.12, 0],
    [0, 0, 0],
  ]);
  addQuatTrack(doc, anim, buf, armL, times, [
    [0, 0, 0],
    [0.04, 0, -0.02],
    [0, 0, 0],
    [-0.03, 0, 0.02],
    [0, 0, 0],
  ]);

  return root;
}

const BUILDERS = {
  porter: buildPorter,
  fisherman: buildFisherman,
  pilgrim: buildPilgrim,
  merchant: buildMerchant,
};

/**
 * Create a clean untextured parent @gltf-transform/core Document for the given
 * Qing-era character key, including exact 3 PBR materials and `idle` animation.
 *
 * @param {'porter'|'fisherman'|'pilgrim'|'merchant'} key
 * @returns {Document}
 */
export function buildCharacterDocument(key) {
  const builder = BUILDERS[key];
  if (!builder) throw new Error(`Unknown character key: ${key}`);

  const doc = new Document();
  doc.getRoot().getAsset().generator = 'bangka-bk38-character-builder/1.0.0';
  doc.getRoot().getAsset().copyright = 'Three-Hundred-Years-of-Bangka Project (BK-38)';
  doc.createBuffer('main');

  const materials = [
    doc.createMaterial(MATERIAL_NAMES[0]).setRoughnessFactor(0.84).setMetallicFactor(0),
    doc.createMaterial(MATERIAL_NAMES[1]).setRoughnessFactor(0.90).setMetallicFactor(0),
    doc.createMaterial(MATERIAL_NAMES[2]).setRoughnessFactor(0.80).setMetallicFactor(0),
  ];

  const scene = doc.createScene(`character-${key}-scene`);
  const rootNode = builder(doc, materials);
  scene.addChild(rootNode);
  return doc;
}
