// BK-05 review item 07: Khronos glTF Validator full reports for the runtime GLBs,
// plus structural checks (glTF 2.0, embedded buffers/images, no extensions).
import {validateBytes, version} from 'gltf-validator';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {ROOT, OUT, writeJSON, glbParts} from './lib.mjs';
const files = ['assets/ferry.glb', 'assets/pier/high.glb', 'assets/pier/low.glb'];
const summary = {validator: version(), files: []};
for (const f of files) {
  const buf = fs.readFileSync(path.join(ROOT, f));
  const report = await validateBytes(new Uint8Array(buf), {uri: path.basename(f), maxIssues: 1000});
  fs.writeFileSync(path.join(OUT, path.basename(f) + '.report.json'), JSON.stringify(report, null, 2));
  const {json} = glbParts(buf);
  const row = {file: f, bytes: buf.length, errors: report.issues.numErrors, warnings: report.issues.numWarnings, infos: report.issues.numInfos, hints: report.issues.numHints,
    messages: report.issues.messages.map(m => m.code + ' ' + m.severity + ' ' + m.pointer),
    version: json.asset.version, generator: json.asset.generator, extensionsUsed: json.extensionsUsed || [], extensionsRequired: json.extensionsRequired || [],
    externalUris: [...json.buffers, ...(json.images || [])].filter(x => x.uri).map(x => x.uri),
    triangles: report.info.totalTriangleCount, materials: report.info.materialCount, nodes: (json.nodes || []).map(n => n.name)};
  summary.files.push(row);
  console.log(JSON.stringify(row));
}
writeJSON('models.json', summary);
assert.ok(summary.files.every(r => r.errors === 0 && r.warnings === 0 && r.version === '2.0' && !r.externalUris.length && !r.extensionsRequired.length));
console.log('MODELS PASS: 3 GLB, 0 errors, 0 warnings');
