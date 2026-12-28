// BK-05 independent review entry point (role: review). Runs every suite in a fresh
// Node process from the repository root and fails if any suite fails.
// Usage (repository root): CHROME_PATH=<chromium> BASELINE_ROOT=<worktree of 4f80ed6> node docs/bangka-3d/evidence/BK-05/review/run-all.mjs
import {spawnSync} from 'node:child_process';
import {chromium} from 'playwright';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
console.log('playwright chromium', chromium.executablePath() ? 'resolved' : 'missing', 'CHROME_PATH', process.env.CHROME_PATH ? 'set' : 'unset');
const suites = ['models.mjs', 'faults.mjs', 'races.mjs', 'webgl-warning.mjs', 'extras.mjs', 'contract.mjs'];
let failed = 0;
for (const s of suites) {
  const t = Date.now();
  const r = spawnSync(process.execPath, [path.join(dir, s)], {encoding: 'utf8', env: process.env, maxBuffer: 64 * 1024 * 1024});
  const lines = (r.stdout || '').split('\n').filter(l => l && !/^\s+at /.test(l));
  console.log('=== ' + s + ' exit=' + r.status + ' ' + Math.round((Date.now() - t) / 1000) + 's');
  console.log(lines.join('\n'));
  if (r.status !== 0) { failed++; console.log((r.stderr || '').split('\n').slice(0, 20).join('\n')); }
}
console.log(failed ? 'BK-05 REVIEW SUITES FAILED: ' + failed : 'BK-05 REVIEW SUITES PASS (' + suites.length + ')');
process.exit(failed ? 1 : 0);
