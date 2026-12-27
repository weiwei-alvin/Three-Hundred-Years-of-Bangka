// Pure Node.js deterministic glTF 2.0 binary (.glb) builder derived directly from
// index.html lines 611-614 (pot) and line 656 (mark('clay-pot', model, -2.16, 0.06, 4.62, 0.66, ...)).

import { sha256Buffer } from './fs-utils.mjs';

// Standard 1x1 opaque terracotta PNG (used for embedded-texture positive match & neg-05b/neg-05c tests).
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

export const TINY_PNG_SHA256 = sha256Buffer(Buffer.from(TINY_PNG_BASE64, 'base64'));

function srgbChannelToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function hexToLinearRgb(hex) {
  const r = ((hex >> 16) & 0xff) / 255;
  const g = ((hex >> 8) & 0xff) / 255;
  const b = (hex & 0xff) / 255;
  return [srgbChannelToLinear(r), srgbChannelToLinear(g), srgbChannelToLinear(b)];
}

function round6(v) {
  return Math.round(v * 1e6) / 1e6;
}

function createPrimitiveAccumulator(name, materialIndex) {
  return {
    name,
    materialIndex,
    positions: [],
    normals: [],
    uvs: [],
    colors: [],
    indices: [],
  };
}

function pushVertex(acc, x, y, z, nx, ny, nz, u, v, rgb) {
  const idx = acc.positions.length / 3;
  acc.positions.push(x, y, z);
  const len = Math.hypot(nx, ny, nz) || 1;
  acc.normals.push(nx / len, ny / len, nz / len);
  acc.uvs.push(u, v);
  acc.colors.push(rgb[0], rgb[1], rgb[2]);
  return idx;
}

/**
 * Append a closed tapered cylinder with outward CCW winding, unit normals, UVs, and vertex colors.
 * Mirrors index.html cyl(v, color, x, y, z, rTop, height, rBottom, radialSegments).
 */
function appendTaperedCylinder(acc, cx, cy, cz, rTop, height, rBottom, radialSegments, hexColor, scale) {
  const rgb = hexToLinearRgb(hexColor);
  const halfH = height * 0.5;
  const yTop = (cy + halfH) * scale;
  const yBot = (cy - halfH) * scale;
  const rt = rTop * scale;
  const rb = rBottom * scale;
  const ox = cx * scale;
  const oz = cz * scale;
  const slope = (rb - rt) / (yTop - yBot || 1);

  // Side surface (two rings with outward radial + slope normals, duplicated seam for clean UV wrap).
  const ringTop = [];
  const ringBot = [];
  for (let i = 0; i <= radialSegments; i++) {
    const u = i / radialSegments;
    const theta = u * Math.PI * 2;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    // Normal pointing outward from cylinder axis (cosT, slope, sinT).
    const nx = cosT;
    const ny = slope;
    const nz = sinT;
    ringTop.push(pushVertex(acc, ox + rt * cosT, yTop, oz + rt * sinT, nx, ny, nz, u, 1, rgb));
    ringBot.push(pushVertex(acc, ox + rb * cosT, yBot, oz + rb * sinT, nx, ny, nz, u, 0, rgb));
  }
  for (let i = 0; i < radialSegments; i++) {
    const t0 = ringTop[i];
    const t1 = ringTop[i + 1];
    const b0 = ringBot[i];
    const b1 = ringBot[i + 1];
    // Right-handed outward CCW when viewing from outside (normal points along +cosT, 0, +sinT).
    acc.indices.push(t0, t1, b0);
    acc.indices.push(t1, b1, b0);
  }

  // Top cap (normal +Y, CCW viewed from +Y).
  const topCenter = pushVertex(acc, ox, yTop, oz, 0, 1, 0, 0.5, 0.5, rgb);
  const topRing = [];
  for (let i = 0; i <= radialSegments; i++) {
    const theta = (i / radialSegments) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    topRing.push(pushVertex(acc, ox + rt * cosT, yTop, oz + rt * sinT, 0, 1, 0, 0.5 + 0.5 * cosT, 0.5 + 0.5 * sinT, rgb));
  }
  for (let i = 0; i < radialSegments; i++) {
    acc.indices.push(topCenter, topRing[i + 1], topRing[i]);
  }

  // Bottom cap (normal -Y, CCW viewed from -Y).
  const botCenter = pushVertex(acc, ox, yBot, oz, 0, -1, 0, 0.5, 0.5, rgb);
  const botRing = [];
  for (let i = 0; i <= radialSegments; i++) {
    const theta = (i / radialSegments) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    botRing.push(pushVertex(acc, ox + rb * cosT, yBot, oz + rb * sinT, 0, -1, 0, 0.5 + 0.5 * cosT, 0.5 + 0.5 * sinT, rgb));
  }
  for (let i = 0; i < radialSegments; i++) {
    acc.indices.push(botCenter, botRing[i], botRing[i + 1]);
  }
}

function alignTo4(buf, padByte) {
  const rem = buf.length % 4;
  if (rem === 0) return buf;
  return Buffer.concat([buf, Buffer.alloc(4 - rem, padByte)]);
}

function computeMinMaxVec3(arr) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < arr.length; i += 3) {
    if (arr[i] < min[0]) min[0] = arr[i];
    if (arr[i + 1] < min[1]) min[1] = arr[i + 1];
    if (arr[i + 2] < min[2]) min[2] = arr[i + 2];
    if (arr[i] > max[0]) max[0] = arr[i];
    if (arr[i + 1] > max[1]) max[1] = arr[i + 1];
    if (arr[i + 2] > max[2]) max[2] = arr[i + 2];
  }
  return { min: min.map(round6), max: max.map(round6) };
}

function translateAccumulator(acc, dx, dy, dz) {
  for (let i = 0; i < acc.positions.length; i += 3) {
    acc.positions[i] += dx;
    acc.positions[i + 1] += dy;
    acc.positions[i + 2] += dz;
  }
}

export function buildClayPotGlb(options = {}) {
  const {
    variant = 'selfmade-v1',
    assetId = 'act1-prop-clay_pot-v1-lod0',
    vocabId = 'act1-clay-pot',
    injectUndeclaredImage = false,
    embedTestImage = false,
    corruptMode = false,
  } = options;

  if (corruptMode) {
    const corrupt = Buffer.from('glTF\x02\x00\x00\x00\xff\x00\x00\x00TRUNCATED_CORRUPT_PAYLOAD', 'binary');
    return {
      buffer: corrupt,
      stats: {
        variant,
        corrupt: true,
        bytes: corrupt.length,
        triangles: 0,
        vertices: 0,
        materials: 0,
        embedded_images: 0,
      },
    };
  }

  let radialSegments = 16;
  let potColors = [0x994323, 0xae5432, 0x80432c];
  let bandColor = 0xd1955e;
  let neckColor = 0x74301d;
  let interiorColor = 0x311e17;

  if (variant === 'ccby-test-v1') {
    radialSegments = 20;
    potColors = [0xa84c2a, 0xb85e38, 0x8c4a30];
    bandColor = 0xdca56c;
    neckColor = 0x7d3622;
  } else if (variant === 'over-budget-test') {
    // High subdivision to intentionally exceed E1 low-end 12,000-triangle single-object ceiling.
    radialSegments = 192;
  }

  // Exact anchor and 3-pot cluster offsets from index.html line 656:
  // mark('clay-pot', model, -2.16, 0.06, 4.62, 0.66, () => { pot(-2.15,4.42,1.14); pot(-2.93,4.84,0.69); pot(-2.95,3.96,0.93) })
  const anchorWorld = [-2.16, 0.06, 4.62];
  const potSpecs = [
    { dx: 0.01, dz: -0.20, scale: 1.14, color: potColors[0] },
    { dx: -0.77, dz: 0.22, scale: 0.69, color: potColors[1] },
    { dx: -0.79, dz: -0.66, scale: 0.93, color: potColors[2] },
  ];

  // Three PBR materials (<= 3 per E1 low-end single-object limit).
  const bodyAcc = createPrimitiveAccumulator('terracotta_body', 0);
  const bandAcc = createPrimitiveAccumulator('clay_band', 1);
  const interiorAcc = createPrimitiveAccumulator('pot_interior', 2);

  for (const pot of potSpecs) {
    const tmpBody = createPrimitiveAccumulator('b', 0);
    const tmpBand = createPrimitiveAccumulator('d', 1);
    const tmpInt = createPrimitiveAccumulator('i', 2);

    // Exact stacked cylinder dimensions from index.html line 613 pot()
    appendTaperedCylinder(tmpBody, 0, 0.31, 0, 0.48, 0.62, 0.27, radialSegments, pot.color, pot.scale);
    appendTaperedCylinder(tmpBody, 0, 0.737, 0, 0.26, 0.24, 0.48, radialSegments, pot.color, pot.scale);
    appendTaperedCylinder(tmpBody, 0, 0.91, 0, 0.24, 0.12, 0.225, radialSegments, neckColor, pot.scale);
    appendTaperedCylinder(tmpBody, 0, 0.986, 0, 0.29, 0.08, 0.29, radialSegments, pot.color, pot.scale);

    appendTaperedCylinder(tmpInt, 0, 1.03, 0, 0.21, 0.01, 0.21, radialSegments, interiorColor, pot.scale);

    for (const bandY of [0.53, 0.61]) {
      appendTaperedCylinder(tmpBand, 0, bandY, 0, 0.488, 0.028, 0.485, radialSegments, bandColor, pot.scale);
    }

    for (const [src, dst] of [
      [tmpBody, bodyAcc],
      [tmpBand, bandAcc],
      [tmpInt, interiorAcc],
    ]) {
      translateAccumulator(src, pot.dx, 0, pot.dz);
      const base = dst.positions.length / 3;
      dst.positions.push(...src.positions);
      dst.normals.push(...src.normals);
      dst.uvs.push(...src.uvs);
      dst.colors.push(...src.colors);
      for (const idx of src.indices) dst.indices.push(base + idx);
    }
  }

  const parts = [bodyAcc, bandAcc, interiorAcc];
  const binChunks = [];
  let byteOffset = 0;
  const bufferViews = [];
  const accessors = [];
  const primitives = [];

  let totalVertices = 0;
  let totalTriangles = 0;
  const overallMin = [Infinity, Infinity, Infinity];
  const overallMax = [-Infinity, -Infinity, -Infinity];

  function addBufferView(rawBuf, target) {
    const aligned = alignTo4(rawBuf, 0x00);
    const viewIndex = bufferViews.length;
    bufferViews.push({
      buffer: 0,
      byteOffset,
      byteLength: rawBuf.length,
      ...(target !== undefined ? { target } : {}),
    });
    binChunks.push(aligned);
    byteOffset += aligned.length;
    return viewIndex;
  }

  for (const part of parts) {
    const vertCount = part.positions.length / 3;
    const useUint32 = vertCount > 65535;
    totalVertices += vertCount;
    totalTriangles += part.indices.length / 3;

    const posArr = new Float32Array(part.positions);
    const normArr = new Float32Array(part.normals);
    const uvArr = new Float32Array(part.uvs);
    const colArr = new Float32Array(part.colors);
    const idxArr = useUint32 ? new Uint32Array(part.indices) : new Uint16Array(part.indices);

    const posBounds = computeMinMaxVec3(part.positions);
    for (let k = 0; k < 3; k++) {
      if (posBounds.min[k] < overallMin[k]) overallMin[k] = posBounds.min[k];
      if (posBounds.max[k] > overallMax[k]) overallMax[k] = posBounds.max[k];
    }

    const posView = addBufferView(Buffer.from(posArr.buffer), 34962);
    const posAcc = accessors.length;
    accessors.push({
      bufferView: posView,
      componentType: 5126, // FLOAT
      count: vertCount,
      type: 'VEC3',
      min: posBounds.min,
      max: posBounds.max,
    });

    const normView = addBufferView(Buffer.from(normArr.buffer), 34962);
    const normAcc = accessors.length;
    accessors.push({
      bufferView: normView,
      componentType: 5126,
      count: vertCount,
      type: 'VEC3',
    });

    const uvView = addBufferView(Buffer.from(uvArr.buffer), 34962);
    const uvAcc = accessors.length;
    accessors.push({
      bufferView: uvView,
      componentType: 5126,
      count: vertCount,
      type: 'VEC2',
    });

    const colView = addBufferView(Buffer.from(colArr.buffer), 34962);
    const colAcc = accessors.length;
    accessors.push({
      bufferView: colView,
      componentType: 5126,
      count: vertCount,
      type: 'VEC3',
    });

    const idxView = addBufferView(Buffer.from(idxArr.buffer), 34963);
    const idxAcc = accessors.length;
    accessors.push({
      bufferView: idxView,
      componentType: useUint32 ? 5125 : 5123, // UNSIGNED_INT or UNSIGNED_SHORT
      count: part.indices.length,
      type: 'SCALAR',
    });

    primitives.push({
      attributes: {
        POSITION: posAcc,
        NORMAL: normAcc,
        TEXCOORD_0: uvAcc,
        COLOR_0: colAcc,
      },
      indices: idxAcc,
      material: part.materialIndex,
      mode: 4, // TRIANGLES
    });
  }

  let images;
  if (injectUndeclaredImage || embedTestImage) {
    const pngBuf = Buffer.from(TINY_PNG_BASE64, 'base64');
    const imgView = addBufferView(pngBuf);
    images = [
      {
        name: embedTestImage && !injectUndeclaredImage ? 'embedded_test_texture' : 'undeclared_embedded_texture',
        bufferView: imgView,
        mimeType: 'image/png',
      },
    ];
  }

  const binBuffer = alignTo4(Buffer.concat(binChunks), 0x00);

  const gltfJson = {
    asset: {
      version: '2.0',
      generator: 'bangka-bk03-glb-builder/1.0.0',
      copyright: 'Three-Hundred-Years-of-Bangka Project (BK-03)',
    },
    scene: 0,
    scenes: [{ name: 'clay_pot_scene', nodes: [0] }],
    nodes: [
      {
        name: 'act1_clay_pot_cluster',
        mesh: 0,
        extras: {
          asset_id: assetId,
          vocab_id: vocabId,
          variant,
          anchor_world: anchorWorld,
          ring_radius: 0.66,
          badge_bump: 1.23,
          pivot: 'ground_y0_local',
          units: 'meters_y_up',
        },
      },
    ],
    materials: [
      {
        name: 'mat_terracotta_body',
        doubleSided: false,
        pbrMetallicRoughness: {
          baseColorFactor: [1, 1, 1, 1],
          metallicFactor: 0.0,
          roughnessFactor: 0.88,
        },
      },
      {
        name: 'mat_clay_band',
        doubleSided: false,
        pbrMetallicRoughness: {
          baseColorFactor: [1, 1, 1, 1],
          metallicFactor: 0.0,
          roughnessFactor: 0.78,
        },
      },
      {
        name: 'mat_pot_interior',
        doubleSided: false,
        pbrMetallicRoughness: {
          baseColorFactor: [1, 1, 1, 1],
          metallicFactor: 0.0,
          roughnessFactor: 0.96,
        },
      },
    ],
    meshes: [
      {
        name: 'clay_pot_cluster_mesh',
        primitives,
      },
    ],
    accessors,
    bufferViews,
    buffers: [{ byteLength: binBuffer.length }],
    ...(images ? { images } : {}),
  };

  const jsonBuffer = alignTo4(Buffer.from(JSON.stringify(gltfJson), 'utf8'), 0x20);
  const totalLength = 12 + 8 + jsonBuffer.length + 8 + binBuffer.length;

  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // 'glTF'
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLength, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonBuffer.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // 'JSON'

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binBuffer.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // 'BIN\0'

  const glbBuffer = Buffer.concat([header, jsonHeader, jsonBuffer, binHeader, binBuffer]);
  const size = [
    round6(overallMax[0] - overallMin[0]),
    round6(overallMax[1] - overallMin[1]),
    round6(overallMax[2] - overallMin[2]),
  ];

  return {
    buffer: glbBuffer,
    stats: {
      variant,
      radial_segments: radialSegments,
      bytes: glbBuffer.length,
      triangles: totalTriangles,
      vertices: totalVertices,
      materials: 3,
      embedded_images: images ? images.length : 0,
      bbox: {
        min: overallMin.map(round6),
        max: overallMax.map(round6),
        size,
      },
      anchor_world: anchorWorld,
      ring_radius: 0.66,
      badge_bump: 1.23,
    },
  };
}
