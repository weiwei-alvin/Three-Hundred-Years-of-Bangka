#!/usr/bin/env node
// End-to-end BK-03 verification suite:
// 1. Guards BK-01 website baseline (index.html unchanged vs 165724e, 40 cards, 6-card unlock).
// 2. Proves C3 / T2.1 double-rebuild byte-identical determinism from clean directories.
// 3. Switches qualified -> CC BY 4.0 substitute -> procedural fallback -> qualified self-made.
// 4. Runs all 6 mandatory single-fault negative tests + neg-05b + neg-07..neg-12 and proves
//    non-zero exit, exact error codes, zero leakage, and byte-identical release preservation.
// 5. Generates JSON/Markdown reports and Claude review packet.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  readJson,
  removeDirSafe,
  sha256Buffer,
  sha256File,
  snapshotDirectory,
  writeCanonicalJson,
} from './lib/fs-utils.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const PIPELINE_CLI = path.join(REPO_ROOT, 'pipeline/bk03-pipeline.mjs');
const RELEASE_DIR = path.join(REPO_ROOT, 'pipeline/release');
const REPORTS_DIR = path.join(REPO_ROOT, 'pipeline/reports');
const REJECTIONS_DIR = path.join(REPORTS_DIR, 'rejections');

const BASELINE_COMMIT = '165724ea394aa14d67501df61a4ba2aa7782e23b';

function runCli(args) {
  return spawnSync(process.execPath, [PIPELINE_CLI, ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
}

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

function main() {
  const checks = [];
  fs.mkdirSync(REJECTIONS_DIR, { recursive: true });
  // Clear old rejection reports before run.
  for (const f of fs.readdirSync(REJECTIONS_DIR)) {
    fs.unlinkSync(path.join(REJECTIONS_DIR, f));
  }

  // --- 1. BK-01 Baseline Guard ---
  const indexPath = path.join(REPO_ROOT, 'index.html');
  const indexBuf = fs.readFileSync(indexPath);
  const indexSha = sha256Buffer(indexBuf);
  const baselineIndexBuf = execFileSync('git', ['show', `${BASELINE_COMMIT}:index.html`], {
    cwd: REPO_ROOT,
    maxBuffer: 10 * 1024 * 1024,
  });
  const baselineIndexSha = sha256Buffer(baselineIndexBuf);
  assert(indexSha === baselineIndexSha, `index.html hash changed vs ${BASELINE_COMMIT}`);

  const indexText = indexBuf.toString('utf8');
  const dataMatch = indexText.match(/const DATA=(\{.*?\});\s*\n/);
  assert(Boolean(dataMatch), 'Could not parse DATA from index.html');
  const data = JSON.parse(dataMatch[1]);
  assert(data.acts.length === 4, `Expected 4 acts, got ${data.acts.length}`);
  assert(data.cards.length === 40, `Expected 40 cards, got ${data.cards.length}`);
  assert(Boolean(data.cards.find((c) => c.id === 'act1-clay-pot')), 'Missing act1-clay-pot');
  assert(indexText.includes('next.hidden=n<6;') && indexText.includes('count()>=6'), '6-card unlock logic missing');

  const baselineGuard = {
    passed: true,
    baseline_commit: BASELINE_COMMIT,
    index_html_sha256: indexSha,
    matches_baseline: true,
    acts_count: data.acts.length,
    cards_count: data.cards.length,
    clay_pot_card: data.cards.find((c) => c.id === 'act1-clay-pot'),
    six_card_unlock_present: true,
  };
  checks.push({ id: 'baseline-guard', name: 'BK-01 網站基線未改動且詞卡契約完整', passed: true, detail: `index.html SHA-256 = ${indexSha.slice(0, 16)}…, 4 幕 × 10 = 40 張三語詞卡, 6 張解鎖完整` });

  // --- 2. C3 / T2.1 Clean Double-Rebuild Determinism ---
  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'bk03-determinism-'));
  const runADir = path.join(tmpBase, 'runA');
  const runBDir = path.join(tmpBase, 'runB');
  const qualifiedInput = path.join(REPO_ROOT, 'pipeline/inputs/scenarios/qualified-selfmade.json');
  let determinism;
  try {
    const resA = runCli(['--input', qualifiedInput, '--release-dir', runADir, '--clean']);
    const resB = runCli(['--input', qualifiedInput, '--release-dir', runBDir, '--clean']);
    assert(resA.status === 0, `runA failed: ${resA.stderr}`);
    assert(resB.status === 0, `runB failed: ${resB.stderr}`);

    const snapA = snapshotDirectory(path.join(runADir, 'current'));
    const snapB = snapshotDirectory(path.join(runBDir, 'current'));
    assert(snapA.digest_sha256 === snapB.digest_sha256, `Determinism mismatch: ${snapA.digest_sha256} vs ${snapB.digest_sha256}`);
    determinism = {
      passed: true,
      file_count: snapA.file_count,
      digest_sha256_run_a: snapA.digest_sha256,
      digest_sha256_run_b: snapB.digest_sha256,
      byte_identical: true,
      files: snapA.files,
    };
    checks.push({
      id: 'c3-double-rebuild',
      name: 'C3 / T2.1 乾淨環境連建兩次位元組一致',
      passed: true,
      detail: `${snapA.file_count} 檔完全相同，digest=${snapA.digest_sha256.slice(0, 16)}…`,
    });
  } finally {
    removeDirSafe(tmpBase);
  }

  // --- 3. Formal Input Switching (qualified -> cross-period-disclosed -> procedural -> qualified) ---
  removeDirSafe(RELEASE_DIR);
  const requiredCheckNames = [
    'cost',
    'license',
    'author',
    'textures',
    'historical',
    'fallback',
    'glb',
    'budget',
    'release_eligibility',
  ];
  const switchPlan = [
    { file: 'qualified-selfmade.json', expectedAsset: 'act1-prop-clay_pot-v1-lod0', expectedLicense: 'SELF-OWNED-PROJECT', clean: true },
    { file: 'qualified-cross-period-disclosed.json', expectedAsset: 'act1-prop-clay_pot-v1-lod0', expectedLicense: 'SELF-OWNED-PROJECT', clean: false },
    { file: 'substitute-procedural.json', expectedAsset: 'act1-prop-clay_pot-v0-procedural', expectedLicense: 'SELF-OWNED-PROJECT', clean: false },
    { file: 'qualified-selfmade.json', expectedAsset: 'act1-prop-clay_pot-v1-lod0', expectedLicense: 'SELF-OWNED-PROJECT', clean: false },
  ];

  const switchResults = [];
  const tmpSwitchReports = fs.mkdtempSync(path.join(os.tmpdir(), 'bk03-switch-rep-'));
  let lastReleaseId = null;
  try {
    for (const step of switchPlan) {
      const inputPath = path.join(REPO_ROOT, 'pipeline/inputs/scenarios', step.file);
      const repPath = path.join(tmpSwitchReports, `${step.file}.report.json`);
      const cliArgs = ['--input', inputPath, '--release-dir', RELEASE_DIR, '--report-out', repPath];
      if (step.clean) cliArgs.push('--clean');
      const res = runCli(cliArgs);
      assert(res.status === 0, `Switch ${step.file} failed: ${res.stderr}`);

      const runRep = readJson(repPath);
      assert(Array.isArray(runRep.checks_passed) && runRep.checks_passed.length >= requiredCheckNames.length, `Missing checks_passed in ${step.file}`);
      const checkKeys = new Set(runRep.checks_passed.map((c) => c.check));
      for (const reqKey of requiredCheckNames) {
        assert(checkKeys.has(reqKey), `Missing checks_passed item "${reqKey}" in ${step.file}`);
      }

      const ptr = readJson(path.join(RELEASE_DIR, 'release-pointer.json'));
      const manifest = readJson(path.join(RELEASE_DIR, 'current/scene-manifest.json'));
      const attr = readJson(path.join(RELEASE_DIR, 'current/attribution.json'));
      const html = fs.readFileSync(path.join(RELEASE_DIR, 'current/attribution-preview.html'), 'utf8');

      assert(Array.isArray(manifest.checks_passed) && manifest.checks_passed.length >= requiredCheckNames.length, `Missing checks_passed in scene-manifest.json on ${step.file}`);
      assert(attr.assets.length === 1 && attr.assets[0].asset_id === step.expectedAsset, `Expected active asset ${step.expectedAsset}`);
      assert(attr.assets[0].license_id === step.expectedLicense, `Expected license ${step.expectedLicense}`);
      assert(!html.includes('Tanit XR') && !html.includes('Patrick Molen') && !html.includes('4f9ec8b90be94c0491f2494fdb9f8061'), `Rejected candidate leaked into HTML on ${step.file}`);
      assert(!html.includes('Bangka 3D Test Fixtures Team'), `Virtual test_only author leaked into formal HTML on ${step.file}`);
      assert(html.includes(step.expectedAsset), `Active asset missing from HTML on ${step.file}`);
      if (lastReleaseId && lastReleaseId !== ptr.release_id) {
        assert(ptr.previous_release_id === lastReleaseId, `Expected previous_release_id=${lastReleaseId}, got ${ptr.previous_release_id}`);
        assert(fs.existsSync(path.join(RELEASE_DIR, 'history', lastReleaseId)), `History snapshot missing for ${lastReleaseId}`);
      }

      switchResults.push({
        scenario: step.file,
        release_id: ptr.release_id,
        previous_release_id: ptr.previous_release_id,
        active_asset_id: attr.assets[0].asset_id,
        license_id: attr.assets[0].license_id,
        checks_passed_count: runRep.checks_passed.length,
        digest_sha256: ptr.digest_sha256,
        html_sha256: sha256File(path.join(RELEASE_DIR, 'current/attribution-preview.html')),
        rejected_absent_from_preview: true,
      });
      lastReleaseId = ptr.release_id;
    }
  } finally {
    removeDirSafe(tmpSwitchReports);
  }

  const historyListAfterSwitch = fs.readdirSync(path.join(RELEASE_DIR, 'history')).sort();
  assert(historyListAfterSwitch.length === 3, `Expected 3 formal history snapshots, got ${historyListAfterSwitch.length}: ${historyListAfterSwitch.join(', ')}`);
  assert(!historyListAfterSwitch.some((h) => h.includes('ccby-test')), `test_only snapshot found in formal release/history: ${historyListAfterSwitch.join(', ')}`);

  checks.push({
    id: 'input-switching',
    name: '正式模式切換（自製 / 跨期完整揭露 / 程序化簡模）與 checks_passed',
    passed: true,
    detail: `完成 4 次正式切換並保留 3 份正式歷史快照（零 test_only 混入），每筆通過報告皆含 ${requiredCheckNames.length} 項 checks_passed`,
  });

  // --- 3b. Isolated Positive Tests (embedded texture SHA-256 match + --allow-test-assets rehearsal) ---
  const tmpPosBase = fs.mkdtempSync(path.join(os.tmpdir(), 'bk03-pos-'));
  const isolatedPositives = [];
  try {
    const texMatchInput = path.join(REPO_ROOT, 'pipeline/inputs/scenarios/qualified-embedded-texture-match.json');
    const texMatchDir = path.join(tmpPosBase, 'tex-match');
    const texMatchRep = path.join(tmpPosBase, 'tex-match.json');
    const resTex = runCli(['--input', texMatchInput, '--release-dir', texMatchDir, '--report-out', texMatchRep]);
    assert(resTex.status === 0, `qualified-embedded-texture-match failed: ${resTex.stderr}`);
    const texRepObj = readJson(texMatchRep);
    assert(texRepObj.status === 'approved' && texRepObj.checks_passed.length >= requiredCheckNames.length, 'Missing checks_passed in texture match positive');
    isolatedPositives.push({
      scenario_id: 'qualified-embedded-texture-match',
      mode: 'formal',
      exit_code: 0,
      checks_passed_count: texRepObj.checks_passed.length,
      release_id: texRepObj.release_id,
    });

    const ccbyInput = path.join(REPO_ROOT, 'pipeline/inputs/scenarios/substitute-ccby-test.json');
    const ccbyDir = path.join(tmpPosBase, 'ccby-test-rehearsal');
    const ccbyRep = path.join(tmpPosBase, 'ccby-test.json');
    const resCcby = runCli(['--input', ccbyInput, '--release-dir', ccbyDir, '--report-out', ccbyRep, '--allow-test-assets']);
    assert(resCcby.status === 0, `substitute-ccby-test with --allow-test-assets failed: ${resCcby.stderr}`);
    const ccbyRepObj = readJson(ccbyRep);
    assert(ccbyRepObj.status === 'approved' && ccbyRepObj.checks_passed.length >= requiredCheckNames.length, 'Missing checks_passed in ccby rehearsal positive');
    isolatedPositives.push({
      scenario_id: 'substitute-ccby-test',
      mode: 'test-only (--allow-test-assets)',
      exit_code: 0,
      checks_passed_count: ccbyRepObj.checks_passed.length,
      release_id: ccbyRepObj.release_id,
    });
  } finally {
    removeDirSafe(tmpPosBase);
  }

  checks.push({
    id: 'isolated-positives',
    name: '額外正例（GLB 貼圖 SHA-256 相符＋跨期完整揭露＋測試模式演練）',
    passed: true,
    detail: 'qualified-cross-period-disclosed、qualified-embedded-texture-match（正式）及 substitute-ccby-test（--allow-test-assets）皆 exit 0 且附 checks_passed',
  });

  // --- 4. Negative Rejection Tests against Live pipeline/release/current & history ---
  const preNegSnapshot = snapshotDirectory(path.join(RELEASE_DIR, 'current'));
  const preNegPointer = readJson(path.join(RELEASE_DIR, 'release-pointer.json'));
  const preNegHistory = fs.readdirSync(path.join(RELEASE_DIR, 'history')).sort();

  const negFiles = fs
    .readdirSync(path.join(REPO_ROOT, 'pipeline/inputs/negatives'))
    .filter((f) => f.endsWith('.json'))
    .sort();

  const rejectionResults = [];
  function runNegativeCase({ scenarioId, title, category, singleFault, negPath, expectedCodes, extraArgs = [], reportFileName }) {
    const reportOut = path.join(REJECTIONS_DIR, reportFileName);
    const res = runCli(['--input', negPath, '--release-dir', RELEASE_DIR, '--report-out', reportOut, ...extraArgs]);
    assert(res.status !== 0, `Negative test ${scenarioId} unexpectedly exited 0`);
    assert(fs.existsSync(reportOut), `Rejection report missing for ${scenarioId}`);

    const rep = readJson(reportOut);
    assert(rep.status === 'rejected', `Expected rejected status for ${scenarioId}`);
    assert(rep.preserved_previous_release.unchanged_byte_for_byte === true, `Previous release not preserved for ${scenarioId}`);
    assert(rep.preserved_previous_release.history_unchanged === true, `History changed flag false for ${scenarioId}`);
    assert(rep.preserved_previous_release.pre_history_count === preNegHistory.length && rep.preserved_previous_release.post_history_count === preNegHistory.length, `History count mismatch in report for ${scenarioId}`);

    const actualCodes = [...rep.unique_error_codes].sort();
    const sortedExpected = [...expectedCodes].sort();
    assert(
      JSON.stringify(actualCodes) === JSON.stringify(sortedExpected),
      `${scenarioId} error codes mismatch: actual=${JSON.stringify(actualCodes)} vs expected=${JSON.stringify(sortedExpected)}`,
    );
    if (singleFault) {
      assert(actualCodes.length === 1, `${scenarioId} expected strict single fault, got ${actualCodes.length}`);
    }

    const postSnapshot = snapshotDirectory(path.join(RELEASE_DIR, 'current'));
    assert(postSnapshot.digest_sha256 === preNegSnapshot.digest_sha256, `release/current mutated by ${scenarioId}!`);

    const postHistory = fs.readdirSync(path.join(RELEASE_DIR, 'history')).sort();
    assert(JSON.stringify(postHistory) === JSON.stringify(preNegHistory), `release/history mutated by ${scenarioId}!`);

    rejectionResults.push({
      scenario_id: scenarioId,
      title,
      category,
      single_fault: singleFault,
      exit_code: res.status,
      expected_error_codes: sortedExpected,
      actual_error_codes: actualCodes,
      violation_count: rep.error_count,
      violating_asset_ids: [...new Set(rep.violations.map((v) => v.asset_id))],
      reasons: rep.violations.map((v) => `${v.code}: ${v.reason}`),
      fallback_asset_ids: [...new Set(rep.violations.map((v) => v.fallback_asset_id))],
      pre_digest_sha256: preNegSnapshot.digest_sha256,
      post_digest_sha256: postSnapshot.digest_sha256,
      pre_history_count: preNegHistory.length,
      post_history_count: postHistory.length,
      preserved_byte_for_byte: true,
      history_unchanged: true,
      report_path: `pipeline/reports/rejections/${reportFileName}`,
      passed: true,
    });
  }

  for (const negFile of negFiles) {
    const negPath = path.join(REPO_ROOT, 'pipeline/inputs/negatives', negFile);
    const negSpec = readJson(negPath);
    runNegativeCase({
      scenarioId: negSpec.scenario_id,
      title: negSpec.title,
      category: negSpec.category,
      singleFault: negSpec.single_fault === true,
      negPath,
      expectedCodes: negSpec.expected_error_codes,
      reportFileName: `${negSpec.scenario_id}.json`,
    });
  }

  // Explicit P1-1 test: negative input WITH --clean must still exit 1 and preserve current/ + all 3 history snapshots.
  runNegativeCase({
    scenarioId: 'neg-01-paid-with-clean',
    title: '負例 1 + --clean（P1-1）：退件搭配 --clean 不得刪除 current/ 或 history/',
    category: 'bk03-review-fix',
    singleFault: true,
    negPath: path.join(REPO_ROOT, 'pipeline/inputs/negatives/neg-01-paid.json'),
    expectedCodes: ['ERR_PAID_ASSET_OR_API'],
    extraArgs: ['--clean'],
    reportFileName: 'neg-01-paid-with-clean.json',
  });

  // Ensure transient pipeline/processed/ has no leftover staging folders.
  const leftoverStaging = fs
    .readdirSync(path.join(REPO_ROOT, 'pipeline/processed'))
    .filter((f) => f !== '.gitkeep');
  assert(leftoverStaging.length === 0, `Leftover staging files in pipeline/processed/: ${leftoverStaging.join(', ')}`);

  checks.push({
    id: 'negative-rejections',
    name: '6 種必填反例 + Claude 複核修補負例（含 --clean、換圖、by-nc 網址、佔位作者、空年代、test_only）',
    passed: true,
    detail: `${rejectionResults.length}/${rejectionResults.length} 負例全數 exit≠0、精準對應錯誤碼、current SHA-256 與 ${preNegHistory.length} 份 history 快照完全不變`,
  });

  // Final read-only assertions on current/ preview
  const finalAttr = readJson(path.join(RELEASE_DIR, 'current/attribution.json'));
  const finalAudit = readJson(path.join(RELEASE_DIR, 'current/registry-audit.json'));
  const finalHtml = fs.readFileSync(path.join(RELEASE_DIR, 'current/attribution-preview.html'), 'utf8');
  const finalGlbStats = readJson(path.join(RELEASE_DIR, 'current/budget-report.json'));
  assert(!finalHtml.includes('Tanit XR') && !finalHtml.includes('Patrick Molen'), 'Final HTML leaked rejected candidate');
  assert(!finalHtml.includes('Bangka 3D Test Fixtures Team'), 'Final HTML leaked test_only author');
  assert(finalAudit.muse_agent_status.received === false, 'Muse agent status must remain received:false');
  checks.push({
    id: 'final-release-clean',
    name: '最終發布包與離線署名預覽乾淨無退件／測試件混入',
    passed: true,
    detail: `release=${preNegPointer.release_id}, cost=NT$${finalAttr.total_acquisition_cost_twd}, tris=${finalGlbStats.assets[0].triangles}, mats=${finalGlbStats.assets[0].materials}`,
  });

  // --- 5. Write Consolidated Reports & Claude Review Packet ---
  const verificationReport = {
    schema_version: 'bk03-verification-report/1.1',
    ticket: 'BK-03 (#4)',
    parent_spec: 'BKG-3D (#1)',
    review_ref: 'review/bk-03 @ 391a197',
    node_version: process.version,
    baseline_guard: baselineGuard,
    determinism,
    input_switching: switchResults,
    isolated_positives: isolatedPositives,
    negative_tests_summary: {
      total: rejectionResults.length,
      passed: rejectionResults.length,
      pre_digest_sha256: preNegSnapshot.digest_sha256,
      post_digest_sha256: snapshotDirectory(path.join(RELEASE_DIR, 'current')).digest_sha256,
      pre_history_count: preNegHistory.length,
      post_history_count: fs.readdirSync(path.join(RELEASE_DIR, 'history')).length,
      preserved_byte_for_byte: true,
      history_unchanged: true,
    },
    final_release: {
      release_id: preNegPointer.release_id,
      previous_release_id: preNegPointer.previous_release_id,
      digest_sha256: preNegPointer.digest_sha256,
      files: preNegPointer.files,
      budget: finalGlbStats.assets[0],
      muse_agent_received: finalAudit.muse_agent_status.received,
    },
    checks,
    overall_passed: true,
  };
  writeCanonicalJson(path.join(REPORTS_DIR, 'bk03-verification-report.json'), verificationReport);

  const rejectionBundle = {
    schema_version: 'bk03-rejection-bundle/1.1',
    ticket: 'BK-03 (#4)',
    review_ref: 'review/bk-03 @ 391a197',
    release_protected: preNegPointer.release_id,
    pre_digest_sha256: preNegSnapshot.digest_sha256,
    post_digest_sha256: snapshotDirectory(path.join(RELEASE_DIR, 'current')).digest_sha256,
    pre_history_count: preNegHistory.length,
    post_history_count: fs.readdirSync(path.join(RELEASE_DIR, 'history')).length,
    all_preserved_byte_for_byte: true,
    all_history_unchanged: true,
    external_candidate_registry_audit: finalAudit.candidate_audit,
    cases: rejectionResults,
  };
  writeCanonicalJson(path.join(REPORTS_DIR, 'rejection-report.json'), rejectionBundle);

  // Markdown: rejection-report.md
  const rejRows = rejectionResults
    .map(
      (r) =>
        `| \`${r.scenario_id}\` | ${r.title} | ${r.single_fault ? '是' : '多缺陷'} | \`${r.exit_code}\` | \`${r.actual_error_codes.join(', ')}\` | \`${r.fallback_asset_ids.join(', ')}\` | ${r.preserved_byte_for_byte && r.history_unchanged ? `相同（history=${r.post_history_count}）` : '異動'} | [JSON](rejections/${r.scenario_id}.json) |`,
    )
    .join('\n');
  const rejMd = `# BK-03 拒絕報告（Rejection Report · v1.1 複核修補版）

- 對應複核報告：\`review/bk-03\` @ \`391a197\`
- 受保護現行發布包：\`${preNegPointer.release_id}\`
- 負例執行前 \`release/current\` SHA-256：\`${preNegSnapshot.digest_sha256}\`
- 全部負例執行後 \`release/current\` SHA-256：\`${rejectionBundle.post_digest_sha256}\`
- \`release/history\` 快照數：${rejectionBundle.pre_history_count} → ${rejectionBundle.post_history_count}（**零異動**）
- 位元組完全未變動：**${rejectionBundle.all_preserved_byte_for_byte ? '是（100% 相同）' : '否'}**
- 暫存區殘留（\`pipeline/processed/\`）：無（失敗即立即清空）

| 測例 | 說明 | 單一缺陷 | Exit | 實際阻擋錯誤碼 | 替代 ID | 前版與歷史 | 原始報告 |
|---|---|---|---:|---|---|---|---|
${rejRows}

## 真實外部候選稽核（未下載原檔）

- 識別名：\`act1-prop-clay_pot_ext_tanitxr-v1-raw\`
- 作品：Large clay pot (Tanit XR building kit)
- 來源：https://sketchfab.com/3d-models/large-clay-pot-tanit-xr-building-kit-4f9ec8b90be94c0491f2494fdb9f8061
- 作者：Patrick Molen (uploaded by Tanit XR / @TanitXR)
- 頁面顯示授權：\`CC-BY-NC-SA\`（頁面未載明版本號與 deed URL，故 \`license_version=null\`、\`license_url=null\`）
- 是否下載原檔：否（頁面條款階段即退件，\`sha256=null\`）
- 替代資產：\`act1-prop-clay_pot-v1-lod0\`
- 是否出現在發布包或署名預覽：**否**
`;
  fs.writeFileSync(path.join(REPORTS_DIR, 'rejection-report.md'), rejMd, 'utf8');

  // Markdown: bk03-verification-report.md
  const switchRows = switchResults
    .map(
      (s, idx) =>
        `| ${idx + 1} | \`${s.scenario}\` | \`${s.active_asset_id}\` | \`${s.license_id}\` | ${s.checks_passed_count} | \`${s.release_id}\` | \`${s.previous_release_id || '無'}\` | \`${s.digest_sha256.slice(0, 12)}…\` |`,
    )
    .join('\n');
  const checkRows = checks
    .map((c) => `| \`${c.id}\` | ${c.name} | ${c.passed ? '通過' : '失敗'} | ${c.detail} |`)
    .join('\n');
  const posRows = isolatedPositives
    .map((p) => `| \`${p.scenario_id}\` | \`${p.mode}\` | \`${p.exit_code}\` | ${p.checks_passed_count} | \`${p.release_id}\` |`)
    .join('\n');
  const verMd = `# BK-03 驗證報告（Verification Report · v1.1 複核修補版）

- 工單：BK-03（#4）｜父規格：BKG-3D（#1）｜複核修正基準：\`review/bk-03\` @ \`391a197\`
- 執行環境：Node.js ${process.version}（零外部 npm 套件、零付費 API、零付費模型下載）
- BK-01 基線檢查：\`index.html\` SHA-256 = \`${indexSha}\`（與 \`${BASELINE_COMMIT}\` 完全相同）
- Muse Agent 狀態：\`received: false\`（未收到資料，未確認欄位留空，無虛報）

## 檢查總覽

| 項目 | 說明 | 結果 | 證據摘要 |
|---|---|---|---|
${checkRows}

## 正式輸入切換紀錄

| 順序 | 情境檔 | 啟用資產 | 授權 | \`checks_passed\` 項數 | Release ID | 前版 Release ID | 摘要前綴 |
|---:|---|---|---|---:|---|---|---|
${switchRows}

## 隔離正例紀錄

| 情境檔 | 模式 | Exit | \`checks_passed\` 項數 | Release ID |
|---|---|---:|---:|---|
${posRows}

## 最終現行發布包（\`pipeline/release/current/\`）

- Release ID：\`${preNegPointer.release_id}\`
- 整體摘要 SHA-256：\`${preNegPointer.digest_sha256}\`
- 正式歷史快照數：${preNegHistory.length} 份（無 \`test_only\` 混入）
- GLB 統計：${finalGlbStats.assets[0].triangles} tris / ${finalGlbStats.assets[0].vertices} verts / ${finalGlbStats.assets[0].materials} materials / ${finalGlbStats.assets[0].bytes} bytes / 0 embedded images / 0 external URIs
- 拒絕報告：[rejection-report.md](rejection-report.md)
- Claude 複核包：[claude-review-packet.md](claude-review-packet.md)
`;
  fs.writeFileSync(path.join(REPORTS_DIR, 'bk03-verification-report.md'), verMd, 'utf8');

  // Markdown: claude-review-packet.md
  const reviewFixCases = rejectionResults.filter(
    (r) => r.category === 'bk03-six-required' || r.category === 'bk03-review-fix' || r.scenario_id === 'neg-05b-glb-embedded-undeclared-image',
  );
  const fixRows = reviewFixCases
    .map(
      (r) =>
        `| \`${r.scenario_id}\` | ${r.title} | \`${r.actual_error_codes.join(', ')}\` | \`${r.exit_code}\` | ${r.single_fault ? '單一缺陷純淨' : '多缺陷'} | ${r.preserved_byte_for_byte && r.history_unchanged ? `未變（history=${r.post_history_count}）` : '異動'} | [證據](rejections/${r.scenario_id}.json) |`,
    )
    .join('\n');
  const claudeMd = `# Claude 複核材料｜BK-03（#4）· 修補版（對應 \`review/bk-03\` @ \`391a197\`）

**複核重點**：「審查六種拒絕案例與 \`391a197\` 退回問題之修補，確認不合格檔案進不了發布包且前版／歷史不被破壞。」

## 1. 複核 Findings 修補對照表

| 複核項目 | 嚴重度 | 修正檔案 | 修補說明 | 驗證測例 |
|---|---|---|---|---|
| 高 1：\`--clean\` 提前刪光 \`release/\` | P1-1 | \`pipeline/bk03-pipeline.mjs\` | 移除審核前刪除 \`releaseDir\` 的邏輯；於任何變動前取 \`previousSnapshot\` 與 \`previousHistory\`；僅於審核通過後清理 \`current/\`，**永遠不刪 \`history/\`**；報告新增 \`pre_history_count\` / \`post_history_count\` / \`history_unchanged\`。 | \`neg-01-paid-with-clean\` |
| 高 2：貼圖只比張數、換圖可過關 | P1-2 | \`pipeline/lib/glb-builder.mjs\`、\`pipeline/lib/glb-validator.mjs\`、\`pipeline/lib/rights-validator.mjs\` | \`glb-validator\` 逐張驗證 \`bufferView\` 界線並計算內嵌影像 \`sha256\`；\`textures[]\` 強制 64-hex \`sha256\`（選填 \`glb_image_index\`），進行一對一雜湊比對。 | \`neg-05c-texture-swap\`（阻擋）、\`qualified-embedded-texture-match\`（放行） |
| 中 3：CC 授權網址只看開頭 | P2-1 | \`pipeline/lib/rights-validator.mjs\` | 改用 \`CANONICAL_CC_DEED_PREFIXES\` 對照表並精確允許標準 deed / legalcode 路徑；新增 \`analyzeLicenseUrl\` 偵測 \`nc\` / \`sa\` / \`nd\` 並套用對應阻擋。 | \`neg-13-ccby-url-nc-mismatch\` |
| 中 4：佔位作者名通過 | P2-2 | \`pipeline/lib/rights-validator.mjs\` | 要求作者含英文字母或中日文字（擋下 \`?\`），並對 \`unknown\`、\`anonymous\`、\`未知\`、\`不明\`、\`佚名\` 做不分大小寫子字串阻擋。 | \`neg-14-author-unknown-artist\`、\`neg-15-author-question-mark\` |
| 低 5：年代 \`[null, null]\` 加跨期揭露繞過 | P3-A | \`pipeline/lib/rights-validator.mjs\` | 新增 \`isValidEraRange\`（兩個有限數字且起年 ≤ 迄年），在跨期揭露判斷之前先行檢查（資產層與參考資料層皆適用）。 | \`neg-16-era-null-disclosed\`（阻擋）、\`qualified-cross-period-disclosed\`（放行） |
| 低 6：CC BY 測試件虛擬作者進入正式歷史 | P3-B | \`pipeline/inputs/registry.json\`、\`pipeline/lib/rights-validator.mjs\`、\`pipeline/bk03-pipeline.mjs\` | 標記 \`test_only: true\` 並將虛擬父版本 \`act1-prop-clay_pot_ccby_test-v0-raw\` 登記入清冊（\`隔離驗證\`）；正式模式預設拒收（\`ERR_TEST_ONLY_ASSET\`），需加 \`--allow-test-assets\` 才能演練。現有正式 \`release/history/\` 僅留 3 份正式快照。 | \`neg-17-test-only-formal-release\`（阻擋）、隔離 \`substitute-ccby-test --allow-test-assets\`（放行） |
| 低 7：通過樣本缺少通過理由清單 | P3-C | \`pipeline/lib/rights-validator.mjs\`、\`pipeline/bk03-pipeline.mjs\` | 新增 \`buildChecksPassed()\`，於通過報告與 \`scene-manifest.json\` 列出 9 項檢查結果與繁中理由。 | \`input-switching\` 與 \`isolated-positives\` 全部驗證 |

## 2. 六種必填拒絕案例＋複核修補測例結果

受保護版本：\`${preNegPointer.release_id}\`（SHA-256：\`${preNegSnapshot.digest_sha256}\`，歷史快照：${preNegHistory.length} 份）

| 測例 | 違規情境 | 實際阻擋錯誤碼 | Exit | 隔離純度 | 前版與歷史 | 原始報告 |
|---|---|---|---:|---|---|---|
${fixRows}

> **供 Claude 重跑 \`scripts/t1.py\` 的注意事項**：由於低 6 已將 \`act1-prop-clay_pot_ccby_test-v1-lod0\` 標為 \`test_only: true\`，正式模式（不加 \`--allow-test-assets\`）會對以該測試件為底的變異額外回報 \`ERR_TEST_ONLY_ASSET\`；因此本分支的 \`neg-01\`–\`neg-16\` 皆已改以正式資產 \`act1-prop-clay_pot-v1-lod0\` 為基底。若 \`t1.py\` 仍以 CC BY 測試件為底跑變異，請在呼叫時加上 \`--allow-test-assets\` 或改以 \`act1-prop-clay_pot-v1-lod0\` 為基底。

## 3. 仍待驗證事項

1. 外部候選 Sketchfab 頁面授權與作者、兩筆史料 PDF 原文細部佐證（沿用先前紀錄）。
2. 離線 \`attribution-preview.html\` 於桌機瀏覽器實開與手機真機（iOS Safari / Android Chrome）操作紀錄。
3. Khronos 官方 \`gltf-validator\` 交叉驗證（本機無預裝且新增預算 NT$0）。
`;
  fs.writeFileSync(path.join(REPORTS_DIR, 'claude-review-packet.md'), claudeMd, 'utf8');

  console.log('\n=== BK-03 VERIFICATION SUMMARY ===');
  for (const c of checks) {
    console.log(`[PASS] ${c.id}: ${c.name} — ${c.detail}`);
  }
  console.log('All BK-03 checks passed.');
}

main();

