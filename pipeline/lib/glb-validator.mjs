// Pure Node.js glTF 2.0 binary (.glb) integrity, geometry, URI, and image validator.

import { sha256Buffer } from './fs-utils.mjs';

const MAGIC_GLTF = 0x46546c67;
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;

const COMPONENT_SIZES = {
  5120: 1, // BYTE
  5121: 1, // UNSIGNED_BYTE
  5122: 2, // SHORT
  5123: 2, // UNSIGNED_SHORT
  5125: 4, // UNSIGNED_INT
  5126: 4, // FLOAT
};

const TYPE_COUNTS = {
  SCALAR: 1,
  VEC2: 2,
  VEC3: 3,
  VEC4: 4,
  MAT2: 4,
  MAT3: 9,
  MAT4: 16,
};

function readAccessorValues(accessor, bufferViews, binBuf, errors, label) {
  const bv = bufferViews[accessor.bufferView];
  if (!bv) {
    errors.push(`${label}: invalid bufferView index ${accessor.bufferView}`);
    return null;
  }
  const compSize = COMPONENT_SIZES[accessor.componentType];
  const typeCount = TYPE_COUNTS[accessor.type];
  if (!compSize || !typeCount) {
    errors.push(`${label}: unsupported componentType/type (${accessor.componentType}/${accessor.type})`);
    return null;
  }
  const bvOffset = bv.byteOffset || 0;
  const bvLength = bv.byteLength;
  const accOffset = accessor.byteOffset || 0;
  const totalBytes = accessor.count * typeCount * compSize;

  if (bvOffset < 0 || bvLength < 0 || bvOffset + bvLength > binBuf.length) {
    errors.push(`${label}: bufferView out of BIN bounds`);
    return null;
  }
  if (accOffset < 0 || accOffset + totalBytes > bvLength) {
    errors.push(`${label}: accessor exceeds bufferView byteLength`);
    return null;
  }
  const start = bvOffset + accOffset;
  if (start % compSize !== 0) {
    errors.push(`${label}: accessor byteOffset not aligned to component size ${compSize}`);
    return null;
  }
  if (bv.byteStride && bv.byteStride !== typeCount * compSize) {
    errors.push(`${label}: interleaved byteStride (${bv.byteStride}) not supported by minimal validator`);
    return null;
  }

  const count = accessor.count * typeCount;
  const out = new Array(count);
  for (let i = 0; i < count; i++) {
    const pos = start + i * compSize;
    switch (accessor.componentType) {
      case 5126:
        out[i] = binBuf.readFloatLE(pos);
        break;
      case 5125:
        out[i] = binBuf.readUInt32LE(pos);
        break;
      case 5123:
        out[i] = binBuf.readUInt16LE(pos);
        break;
      case 5121:
        out[i] = binBuf.readUInt8(pos);
        break;
      case 5122:
        out[i] = binBuf.readInt16LE(pos);
        break;
      case 5120:
        out[i] = binBuf.readInt8(pos);
        break;
      default:
        out[i] = 0;
    }
  }
  return out;
}

function round6(v) {
  return Math.round(v * 1e6) / 1e6;
}

export function validateGlbBuffer(buffer) {
  const errors = [];
  const warnings = [];
  const emptyStats = {
    bytes: buffer ? buffer.length : 0,
    triangles: 0,
    vertices: 0,
    materials: 0,
    images: [],
    externalUris: [],
    bbox: null,
  };

  if (!Buffer.isBuffer(buffer) || buffer.length < 20) {
    return {
      valid: false,
      errors: ['GLB buffer missing or shorter than 20-byte minimum'],
      warnings,
      stats: emptyStats,
      json: null,
    };
  }

  const magic = buffer.readUInt32LE(0);
  const version = buffer.readUInt32LE(4);
  const declaredLength = buffer.readUInt32LE(8);

  if (magic !== MAGIC_GLTF) {
    errors.push(`Invalid GLB magic: 0x${magic.toString(16)} (expected 0x${MAGIC_GLTF.toString(16)})`);
  }
  if (version !== 2) {
    errors.push(`Unsupported GLB version: ${version} (expected 2)`);
  }
  if (declaredLength !== buffer.length) {
    errors.push(`Declared GLB length (${declaredLength}) does not match actual byte length (${buffer.length})`);
  }
  if (buffer.length % 4 !== 0) {
    errors.push(`GLB length (${buffer.length}) is not 4-byte aligned`);
  }

  if (errors.length > 0) {
    return { valid: false, errors, warnings, stats: emptyStats, json: null };
  }

  let offset = 12;
  let jsonChunk = null;
  let binChunk = Buffer.alloc(0);

  if (offset + 8 > buffer.length) {
    return { valid: false, errors: ['Missing Chunk 0 header'], warnings, stats: emptyStats, json: null };
  }
  const chunk0Len = buffer.readUInt32LE(offset);
  const chunk0Type = buffer.readUInt32LE(offset + 4);
  offset += 8;

  if (chunk0Type !== CHUNK_JSON) {
    errors.push(`Chunk 0 type is 0x${chunk0Type.toString(16)}, expected JSON (0x${CHUNK_JSON.toString(16)})`);
  }
  if (chunk0Len % 4 !== 0 || offset + chunk0Len > buffer.length) {
    errors.push(`Chunk 0 length (${chunk0Len}) invalid or out of bounds`);
    return { valid: false, errors, warnings, stats: emptyStats, json: null };
  }
  try {
    jsonChunk = JSON.parse(buffer.subarray(offset, offset + chunk0Len).toString('utf8'));
  } catch (err) {
    errors.push(`Chunk 0 JSON parse failed: ${err.message}`);
    return { valid: false, errors, warnings, stats: emptyStats, json: null };
  }
  offset += chunk0Len;

  while (offset < buffer.length) {
    if (offset + 8 > buffer.length) {
      errors.push('Truncated extra chunk header');
      break;
    }
    const cLen = buffer.readUInt32LE(offset);
    const cType = buffer.readUInt32LE(offset + 4);
    offset += 8;
    if (cLen % 4 !== 0 || offset + cLen > buffer.length) {
      errors.push(`Chunk 0x${cType.toString(16)} length (${cLen}) invalid or out of bounds`);
      break;
    }
    if (cType === CHUNK_BIN) {
      binChunk = buffer.subarray(offset, offset + cLen);
    }
    offset += cLen;
  }

  if (jsonChunk.asset?.version !== '2.0') {
    errors.push(`Invalid glTF asset.version: ${jsonChunk.asset?.version} (expected "2.0")`);
  }

  const externalUris = [];
  for (const [idx, buf] of (jsonChunk.buffers || []).entries()) {
    if (buf.uri) externalUris.push(`buffers[${idx}]:${buf.uri}`);
  }

  const bufferViews = jsonChunk.bufferViews || [];

  const images = [];
  for (const [idx, img] of (jsonChunk.images || []).entries()) {
    if (img.uri) externalUris.push(`images[${idx}]:${img.uri}`);
    let byteLength = null;
    let imgSha256 = null;
    if (img.bufferView !== undefined && img.bufferView !== null) {
      const bv = bufferViews[img.bufferView];
      const bvOffset = bv?.byteOffset || 0;
      const bvLength = bv?.byteLength;
      if (!bv || !Number.isInteger(bvOffset) || !Number.isInteger(bvLength) || bvOffset < 0 || bvLength < 0 || bvOffset + bvLength > binChunk.length) {
        errors.push(`images[${idx}]: bufferView ${img.bufferView} out of BIN bounds`);
      } else {
        const imgBytes = binChunk.subarray(bvOffset, bvOffset + bvLength);
        byteLength = imgBytes.length;
        imgSha256 = sha256Buffer(imgBytes);
      }
    } else if (!img.uri) {
      errors.push(`images[${idx}]: image has neither bufferView nor uri`);
    }
    images.push({
      index: idx,
      name: img.name || null,
      mimeType: img.mimeType || null,
      bufferView: img.bufferView ?? null,
      byteLength,
      sha256: imgSha256,
      uri: img.uri || null,
    });
  }

  const accessors = jsonChunk.accessors || [];
  const materials = jsonChunk.materials || [];
  const meshes = jsonChunk.meshes || [];

  let totalVertices = 0;
  let totalTriangles = 0;
  let degenerateTriangles = 0;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];

  if (meshes.length === 0) {
    errors.push('glTF contains no meshes');
  }

  for (const [mIdx, mesh] of meshes.entries()) {
    for (const [pIdx, prim] of (mesh.primitives || []).entries()) {
      const label = `mesh[${mIdx}].prim[${pIdx}]`;
      const attrs = prim.attributes || {};
      for (const requiredAttr of ['POSITION', 'NORMAL', 'TEXCOORD_0']) {
        if (attrs[requiredAttr] === undefined) {
          errors.push(`${label}: missing required attribute ${requiredAttr}`);
        }
      }
      if (attrs.POSITION === undefined || attrs.NORMAL === undefined || attrs.TEXCOORD_0 === undefined) {
        continue;
      }

      const posAccessor = accessors[attrs.POSITION];
      const normAccessor = accessors[attrs.NORMAL];
      const uvAccessor = accessors[attrs.TEXCOORD_0];
      if (!posAccessor || !normAccessor || !uvAccessor) {
        errors.push(`${label}: accessor reference out of bounds`);
        continue;
      }

      const posVals = readAccessorValues(posAccessor, bufferViews, binChunk, errors, `${label}.POSITION`);
      const normVals = readAccessorValues(normAccessor, bufferViews, binChunk, errors, `${label}.NORMAL`);
      const uvVals = readAccessorValues(uvAccessor, bufferViews, binChunk, errors, `${label}.TEXCOORD_0`);
      if (!posVals || !normVals || !uvVals) continue;

      const vCount = posAccessor.count;
      totalVertices += vCount;
      if (normAccessor.count !== vCount || uvAccessor.count !== vCount) {
        errors.push(`${label}: attribute vertex counts mismatch`);
      }

      for (let i = 0; i < posVals.length; i++) {
        if (!Number.isFinite(posVals[i])) {
          errors.push(`${label}.POSITION: non-finite float at index ${i}`);
          break;
        }
      }
      for (let i = 0; i < posVals.length; i += 3) {
        if (posVals[i] < min[0]) min[0] = posVals[i];
        if (posVals[i + 1] < min[1]) min[1] = posVals[i + 1];
        if (posVals[i + 2] < min[2]) min[2] = posVals[i + 2];
        if (posVals[i] > max[0]) max[0] = posVals[i];
        if (posVals[i + 1] > max[1]) max[1] = posVals[i + 1];
        if (posVals[i + 2] > max[2]) max[2] = posVals[i + 2];
      }

      for (let i = 0; i < normVals.length; i += 3) {
        const len = Math.hypot(normVals[i], normVals[i + 1], normVals[i + 2]);
        if (!Number.isFinite(len) || len < 0.95 || len > 1.05) {
          errors.push(`${label}.NORMAL: non-unit normal length (${len}) at vertex ${i / 3}`);
          break;
        }
      }

      for (let i = 0; i < uvVals.length; i++) {
        if (!Number.isFinite(uvVals[i])) {
          errors.push(`${label}.TEXCOORD_0: non-finite float at index ${i}`);
          break;
        }
      }

      if (prim.indices !== undefined) {
        const idxAccessor = accessors[prim.indices];
        if (!idxAccessor) {
          errors.push(`${label}: invalid indices accessor ${prim.indices}`);
          continue;
        }
        const indices = readAccessorValues(idxAccessor, bufferViews, binChunk, errors, `${label}.indices`);
        if (!indices) continue;
        if (indices.length % 3 !== 0) {
          errors.push(`${label}: triangle index count (${indices.length}) not divisible by 3`);
          continue;
        }
        for (let i = 0; i < indices.length; i += 3) {
          const i0 = indices[i];
          const i1 = indices[i + 1];
          const i2 = indices[i + 2];
          if (i0 >= vCount || i1 >= vCount || i2 >= vCount || i0 < 0 || i1 < 0 || i2 < 0) {
            errors.push(`${label}: triangle index out of bounds at triangle ${i / 3}`);
            break;
          }
          if (i0 === i1 || i1 === i2 || i0 === i2) {
            degenerateTriangles++;
            continue;
          }
          const ax = posVals[i1 * 3] - posVals[i0 * 3];
          const ay = posVals[i1 * 3 + 1] - posVals[i0 * 3 + 1];
          const az = posVals[i1 * 3 + 2] - posVals[i0 * 3 + 2];
          const bx = posVals[i2 * 3] - posVals[i0 * 3];
          const by = posVals[i2 * 3 + 1] - posVals[i0 * 3 + 1];
          const bz = posVals[i2 * 3 + 2] - posVals[i0 * 3 + 2];
          const cx = ay * bz - az * by;
          const cy = az * bx - ax * bz;
          const cz = ax * by - ay * bx;
          const twiceArea = Math.hypot(cx, cy, cz);
          if (twiceArea <= 1e-10) {
            degenerateTriangles++;
          }
        }
        totalTriangles += indices.length / 3;
      } else {
        totalTriangles += Math.floor(vCount / 3);
      }
    }
  }

  if (degenerateTriangles > 0) {
    errors.push(`Found ${degenerateTriangles} degenerate triangle(s)`);
  }

  const bbox = Number.isFinite(min[0])
    ? {
        min: min.map(round6),
        max: max.map(round6),
        size: [round6(max[0] - min[0]), round6(max[1] - min[1]), round6(max[2] - min[2])],
      }
    : null;

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    stats: {
      bytes: buffer.length,
      triangles: totalTriangles,
      vertices: totalVertices,
      materials: materials.length,
      images,
      externalUris,
      bbox,
    },
    json: jsonChunk,
  };
}
