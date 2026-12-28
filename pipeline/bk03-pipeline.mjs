#!/usr/bin/env node
// Single-entry reproducible BK-03 build, audit, attribution, and fail-closed release gate.
// Usage: node pipeline/bk03-pipeline.mjs --input <scenario.json> [--release-dir <dir>] [--report-out <file.json>] [--clean] [--allow-test-assets]

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  canonicalJson,
  copyDirRecursive,
  ensureCleanDir,
  readJson,
  removeDirSafe,
  sha256Buffer,
  snapshotDirectory,
  writeCanonicalJson,
} from './lib/fs-utils.mjs';
import { buildClayPotGlb } from './lib/glb-builder.mjs';
import { validateGlbBuffer } from './lib/glb-validator.mjs';
import { E1_LOW_END_LIMITS, buildChecksPassed, validateScenarioBundle } from './lib/rights-validator.mjs';
import { buildAttributionJson, buildAttributionPreviewHtml } from './lib/attribution-generator.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = {
    input: null,
    registry: path.join(REPO_ROOT, 'pipeline/inputs/registry.json'),
    releaseDir: path.join(REPO_ROOT, 'pipeline/release'),
    reportOut: null,
    clean: false,
    allowTestAssets: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--input' && argv[i + 1]) {
      args.input = path.resolve(argv[++i]);
    } else if (a === '--registry' && argv[i + 1]) {
      args.registry = path.resolve(argv[++i]);
    } else if (a === '--release-dir' && argv[i + 1]) {
      args.releaseDir = path.resolve(argv[++i]);
    } else if (a === '--report-out' && argv[i + 1]) {
      args.reportOut = path.resolve(argv[++i]);
    } else if (a === '--clean') {
      args.clean = true;
    } else if (a === '--allow-test-assets') {
      args.allowTestAssets = true;
    } else if (a === '--help' || a === '-h') {
      console.log(
        'Usage: node pipeline/bk03-pipeline.mjs --input <scenario.json> [--registry <registry.json>] [--release-dir <dir>] [--report-out <file.json>] [--clean] [--allow-test-assets]',
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${a}`);
    }
  }
  if (!args.input) {
    throw new Error('Missing required flag: --input <scenario.json>');
  }
  return args;
}

function deepMerge(target, patch) {
  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) {
    return structuredClone(patch);
  }
  const out = structuredClone(target ?? {});
  for (const [k, v] of Object.entries(patch)) {
    if (v !== null && typeof v === 'object' && !Array.isArray(v) && out[k] !== null && typeof out[k] === 'object' && !Array.isArray(out[k])) {
      out[k] = deepMerge(out[k], v);
    } else {
      out[k] = structuredClone(v);
    }
  }
  return out;
}

export function loadVocabFromIndexHtml(indexPath = path.join(REPO_ROOT, 'index.html')) {
  const html = fs.readFileSync(indexPath, 'utf8');
  const match = html.match(/const DATA=(\{.*?\});\s*\n/);
  if (!match) {
    throw new Error('Failed to locate const DATA={...}; inside index.html');
  }
  const data = JSON.parse(match[1]);
  if (!Array.isArray(data.cards) || data.cards.length !== 40) {
    throw new Error(`Expected 40 vocabulary cards in index.html, got ${data.cards?.length}`);
  }
  return data;
}

function resolveScenarioAssets(scenarioInput, registry) {
  const byId = new Map(registry.assets.map((a) => [a.asset_id, a]));
  const activeAssets = [];

  if (scenarioInput.base_asset_id) {
    const base = byId.get(scenarioInput.base_asset_id);
    if (!base) {
      throw new Error(`base_asset_id not found in registry: ${scenarioInput.base_asset_id}`);
    }
    const mutated = deepMerge(base, scenarioInput.patch || {});
    activeAssets.push(mutated);
  } else if (Array.isArray(scenarioInput.active_asset_ids)) {
    for (const id of scenarioInput.active_asset_ids) {
      const found = byId.get(id);
      if (!found) {
        throw new Error(`active_asset_id not found in registry: ${id}`);
      }
      activeAssets.push(structuredClone(found));
    }
  } else {
    throw new Error('Scenario must define either active_asset_ids or base_asset_id');
  }

  return {
    ...scenarioInput,
    active_assets: activeAssets,
  };
}

function assertStagingClean({ stagingDir, activeAssetFiles, candidateAudit }) {
  const rejectedTokens = [];
  for (const cand of candidateAudit) {
    if (cand.decision === 'rejected') {
      if (cand.asset_id) rejectedTokens.push(cand.asset_id);
      if (cand.work_title) rejectedTokens.push(cand.work_title);
      if (cand.source_url) rejectedTokens.push(cand.source_url);
      if (cand.author && cand.author.includes('Patrick Molen')) rejectedTokens.push('Patrick Molen');
      if (cand.author && cand.author.includes('Tanit XR')) rejectedTokens.push('Tanit XR');
    }
  }

  const publicFiles = ['scene-manifest.json', 'attribution.json', 'attribution-preview.html'];
  for (const rel of publicFiles) {
    const content = fs.readFileSync(path.join(stagingDir, rel), 'utf8');
    for (const tok of rejectedTokens) {
      if (tok && content.includes(tok)) {
        throw new Error(`SECURITY GATE BREACH: rejected candidate token "${tok}" leaked into ${rel}`);
      }
    }
  }

  const assetsDir = path.join(stagingDir, 'assets');
  if (fs.existsSync(assetsDir)) {
    const diskAssets = fs.readdirSync(assetsDir).sort();
    const expectedAssets = [...activeAssetFiles].sort();
    if (JSON.stringify(diskAssets) !== JSON.stringify(expectedAssets)) {
      throw new Error(
        `SECURITY GATE BREACH: unexpected files in staging/assets (${JSON.stringify(diskAssets)} vs ${JSON.stringify(expectedAssets)})`,
      );
    }
  }
}

export function runPipeline(options) {
  const { input, registry: registryPath, releaseDir, reportOut, clean, allowTestAssets = false } = options;
  const scenarioInput = readJson(input);
  const registry = readJson(registryPath);
  const vocabData = loadVocabFromIndexHtml();
  const vocabMap = new Map(vocabData.cards.map((c) => [c.id, c]));

  const currentDir = path.join(releaseDir, 'current');
  const historyDir = path.join(releaseDir, 'history');
  const pointerPath = path.join(releaseDir, 'release-pointer.json');

  // Snapshot previous release & history BEFORE any mutation (P1-1: never delete releaseDir before audit).
  const previousPointer = fs.existsSync(pointerPath) ? readJson(pointerPath) : null;
  const previousSnapshot = snapshotDirectory(currentDir);
  const previousHistory = fs.existsSync(historyDir) ? fs.readdirSync(historyDir).sort() : [];

  const scenario = resolveScenarioAssets(scenarioInput, registry);

  const processedRoot = path.join(REPO_ROOT, 'pipeline/processed');
  fs.mkdirSync(processedRoot, { recursive: true });
  const stagingToken = `${process.pid}-${crypto.randomBytes(6).toString('hex')}`;
  const stagingDir = path.join(processedRoot, `staging-${stagingToken}`);
  const stagingAssetsDir = path.join(stagingDir, 'assets');

  try {
    ensureCleanDir(stagingAssetsDir);

    const glbResultsByIndex = new Map();
    const glbInfoByIndex = new Map();
    const activeAssetFiles = new Set();

    // Build and validate GLBs into isolated staging directory only.
    for (let i = 0; i < scenario.active_assets.length; i++) {
      const asset = scenario.active_assets[i];
      if (asset.delivery?.format === 'glb') {
        const built = buildClayPotGlb({
          variant: asset.delivery.variant || 'selfmade-v1',
          assetId: asset.asset_id,
          vocabId: asset.vocab_id,
          injectUndeclaredImage: asset.delivery.inject_undeclared_image === true,
          embedTestImage: asset.delivery.embed_test_image === true,
          corruptMode: asset.delivery.corrupt_mode === true,
        });
        const filename = asset.delivery.filename || `${asset.asset_id}.glb`;
        const absPath = path.join(stagingAssetsDir, filename);
        fs.writeFileSync(absPath, built.buffer);
        const validation = validateGlbBuffer(built.buffer);
        glbResultsByIndex.set(i, validation);
        glbInfoByIndex.set(i, {
          filename,
          relPath: `assets/${filename}`,
          sha256: sha256Buffer(built.buffer),
          stats: validation.stats,
          validationErrors: validation.errors,
        });
        activeAssetFiles.add(filename);
      }
    }

    const auditResult = validateScenarioBundle({
      scenario,
      registry,
      glbResultsByIndex,
      vocabCards: vocabData.cards,
      allowTestAssets,
    });

    if (!auditResult.passed) {
      // Fail-closed: delete staging only and keep releaseDir/current and releaseDir/history completely untouched.
      removeDirSafe(stagingDir);
      const afterSnapshot = snapshotDirectory(currentDir);
      const afterHistory = fs.existsSync(historyDir) ? fs.readdirSync(historyDir).sort() : [];
      const historyUnchanged = JSON.stringify(previousHistory) === JSON.stringify(afterHistory);
      const report = {
        schema_version: 'bk03-run-report/1.0',
        status: 'rejected',
        exit_code: 1,
        scenario_id: scenario.scenario_id,
        scenario_title: scenario.title || scenario.scenario_id,
        input_path: path.relative(REPO_ROOT, input).split(path.sep).join('/'),
        error_count: auditResult.errors.length,
        unique_error_codes: auditResult.unique_error_codes,
        violations: auditResult.errors,
        candidate_audit: auditResult.candidate_audit,
        preserved_previous_release: {
          previous_release_id: previousPointer?.release_id || null,
          pre_digest_sha256: previousSnapshot.digest_sha256,
          post_digest_sha256: afterSnapshot.digest_sha256,
          unchanged_byte_for_byte: previousSnapshot.digest_sha256 === afterSnapshot.digest_sha256,
          pre_history_count: previousHistory.length,
          post_history_count: afterHistory.length,
          history_unchanged: historyUnchanged,
        },
      };
      if (reportOut) {
        writeCanonicalJson(reportOut, report);
      }
      return report;
    }

    // Build deterministic release payloads inside stagingDir.
    const activeRecords = scenario.active_assets.map((asset, i) => ({
      asset,
      glbInfo: glbInfoByIndex.get(i) || null,
    }));

    const manifestCore = {
      schema_version: 'bk03-scene-manifest/1.0',
      ticket: 'BK-03 (#4)',
      parent_spec: 'BKG-3D (#1)',
      baseline_commit: registry.baseline_commit,
      scenario_id: scenario.scenario_id,
      total_acquisition_cost_twd: activeRecords.reduce((s, r) => s + (r.asset.cost?.acquisition_cost_twd || 0), 0),
      active_assets: activeRecords.map(({ asset, glbInfo }) => ({
        asset_id: asset.asset_id,
        vocab_id: asset.vocab_id,
        act: asset.act,
        work_title: asset.work_title,
        kind: asset.kind,
        pipeline_stage: asset.pipeline_stage,
        approval_status: asset.approval_status,
        author: asset.rights.author,
        license_id: asset.rights.license_id,
        license_version: asset.rights.license_version,
        license_url: asset.rights.license_url,
        acquisition_cost_twd: asset.cost.acquisition_cost_twd,
        evidence_level: asset.historical.evidence_level,
        scene_era: asset.historical.scene_era,
        depicted_era_range: asset.historical.depicted_era_range,
        disclosed_before_interaction: asset.historical.disclosed_before_interaction,
        rights_id: asset.rights.rights_id,
        historical_id: asset.historical.historical_id,
        fallback_asset_id: asset.fallback_asset_id,
        anchor: {
          world: [-2.16, 0.06, 4.62],
          ring_radius: 0.66,
          badge_bump: 1.23,
          pivot: 'ground_y0_local',
        },
        delivery: glbInfo
          ? {
              format: 'glb',
              path: glbInfo.relPath,
              bytes: glbInfo.stats.bytes,
              sha256: glbInfo.sha256,
              triangles: glbInfo.stats.triangles,
              vertices: glbInfo.stats.vertices,
              materials: glbInfo.stats.materials,
              bbox: glbInfo.stats.bbox,
            }
          : {
              format: 'procedural',
              source_ref: asset.delivery?.source_ref || 'index.html#L611-L656',
            },
      })),
    };

    const shortHash = sha256Buffer(Buffer.from(canonicalJson(manifestCore), 'utf8')).slice(0, 12);
    const releaseId = `bk03-${scenario.scenario_id}-${shortHash}`;
    const prevReleaseId =
      previousPointer && previousPointer.release_id !== releaseId
        ? previousPointer.release_id
        : previousPointer?.previous_release_id || null;

    const checksPassed = buildChecksPassed(activeRecords, { allowTestAssets });

    const sceneManifest = {
      ...manifestCore,
      release_id: releaseId,
      previous_release_id: prevReleaseId,
      checks_passed: checksPassed,
    };

    const budgetReport = {
      schema_version: 'bk03-budget-report/1.0',
      release_id: releaseId,
      limits_e1_low_end_single_object: E1_LOW_END_LIMITS,
      assets: activeRecords.map(({ asset, glbInfo }) => ({
        asset_id: asset.asset_id,
        format: glbInfo ? 'glb' : 'procedural',
        bytes: glbInfo ? glbInfo.stats.bytes : 0,
        triangles: glbInfo ? glbInfo.stats.triangles : 0,
        vertices: glbInfo ? glbInfo.stats.vertices : 0,
        materials: glbInfo ? glbInfo.stats.materials : 0,
        embedded_images: glbInfo ? glbInfo.stats.images.length : 0,
        external_uris: glbInfo ? glbInfo.stats.externalUris : [],
        bbox: glbInfo ? glbInfo.stats.bbox : null,
        within_e1_low_end_budget: true,
      })),
    };

    const registryAudit = {
      schema_version: 'bk03-registry-audit/1.0',
      release_id: releaseId,
      muse_agent_status: registry.muse_agent_status,
      active_asset_ids: activeRecords.map((r) => r.asset.asset_id),
      candidate_audit: auditResult.candidate_audit,
    };

    const attributionJson = buildAttributionJson({
      releaseId,
      previousReleaseId: prevReleaseId,
      scenarioId: scenario.scenario_id,
      activeRecords,
      vocabMap,
    });
    const attributionHtml = buildAttributionPreviewHtml(attributionJson);

    writeCanonicalJson(path.join(stagingDir, 'scene-manifest.json'), sceneManifest);
    writeCanonicalJson(path.join(stagingDir, 'budget-report.json'), budgetReport);
    writeCanonicalJson(path.join(stagingDir, 'registry-audit.json'), registryAudit);
    writeCanonicalJson(path.join(stagingDir, 'attribution.json'), attributionJson);
    fs.writeFileSync(path.join(stagingDir, 'attribution-preview.html'), attributionHtml, 'utf8');

    // Defense-in-depth check before touching releaseDir.
    assertStagingClean({
      stagingDir,
      activeAssetFiles,
      candidateAudit: auditResult.candidate_audit,
    });

    // Only after audit & defense-in-depth pass: ensure release directories exist.
    // P1-1: NEVER delete historyDir even when --clean is passed; only cleanly replace current/.
    fs.mkdirSync(releaseDir, { recursive: true });
    fs.mkdirSync(historyDir, { recursive: true });

    const historyTarget = path.join(historyDir, releaseId);
    ensureCleanDir(historyTarget);
    copyDirRecursive(stagingDir, historyTarget);

    // Explicitly replace current/ cleanly (same behavior whether --clean is set or not, preserving history/).
    if (clean || fs.existsSync(currentDir)) {
      ensureCleanDir(currentDir);
    } else {
      fs.mkdirSync(currentDir, { recursive: true });
    }
    copyDirRecursive(stagingDir, currentDir);

    const releaseSnapshot = snapshotDirectory(currentDir);
    const pointer = {
      schema_version: 'bk03-release-pointer/1.0',
      release_id: releaseId,
      previous_release_id: prevReleaseId,
      scenario_id: scenario.scenario_id,
      digest_sha256: releaseSnapshot.digest_sha256,
      files: releaseSnapshot.files,
    };
    writeCanonicalJson(pointerPath, pointer);

    removeDirSafe(stagingDir);

    const report = {
      schema_version: 'bk03-run-report/1.0',
      status: 'approved',
      exit_code: 0,
      scenario_id: scenario.scenario_id,
      scenario_title: scenario.title || scenario.scenario_id,
      input_path: path.relative(REPO_ROOT, input).split(path.sep).join('/'),
      release_id: releaseId,
      previous_release_id: prevReleaseId,
      release_digest_sha256: releaseSnapshot.digest_sha256,
      active_asset_ids: activeRecords.map((r) => r.asset.asset_id),
      checks_passed: checksPassed,
      candidate_audit: auditResult.candidate_audit,
      files: releaseSnapshot.files,
    };
    if (reportOut) {
      writeCanonicalJson(reportOut, report);
    }
    return report;
  } catch (err) {
    removeDirSafe(stagingDir);
    throw err;
  }
}

// Execute when invoked directly as CLI
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  try {
    const args = parseArgs(process.argv.slice(2));
    const report = runPipeline(args);
    if (report.status === 'approved') {
      console.log(
        `[PASS] ${report.scenario_id} -> release ${report.release_id} (digest ${report.release_digest_sha256.slice(0, 12)}…, prev=${report.previous_release_id || 'none'}, checks_passed=${report.checks_passed.length})`,
      );
      process.exitCode = 0;
    } else {
      console.error(
        `[REJECTED] ${report.scenario_id} -> ${report.error_count} violation(s) [${report.unique_error_codes.join(', ')}]; previous release preserved=${report.preserved_previous_release.unchanged_byte_for_byte} (history=${report.preserved_previous_release.post_history_count}, unchanged=${report.preserved_previous_release.history_unchanged})`,
      );
      for (const v of report.violations) {
        console.error(`  - ${v.code} (${v.asset_id} :: ${v.field}): ${v.reason} [fallback=${v.fallback_asset_id ?? 'none'}]`);
      }
      process.exitCode = 1;
    }
  } catch (err) {
    console.error(`[FATAL] ${err.message}`);
    process.exitCode = 2;
  }
}
