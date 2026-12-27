// Fail-closed rights, historical provenance, traceability, vocab binding, and E1 budget validator.
// Implements BK-03 (#4) and parent spec (#1) A3, B1, B2, B3, C3, E1, T2.

export const ALLOWED_LICENSES = new Set([
  'SELF-OWNED-PROJECT',
  'CC0-1.0',
  'CC-BY-4.0',
  'CC-BY-3.0',
]);

export const CANONICAL_CC_DEED_PREFIXES = {
  'CC0-1.0': 'https://creativecommons.org/publicdomain/zero/1.0',
  'CC-BY-4.0': 'https://creativecommons.org/licenses/by/4.0',
  'CC-BY-3.0': 'https://creativecommons.org/licenses/by/3.0',
};

export const B2_REQUIRED_TRUE_CLAUSES = [
  'commercial_use',
  'derivatives_allowed',
  'public_web_redistribution',
  'embedded_materials_and_fonts_cleared',
  'ai_assisted_processing_allowed',
  'platform_terms_compatible',
];

export const ACT_ERA_RANGES = {
  1: [1700, 1735],
  2: [1738, 1740],
  3: [1800, 1895],
  4: [1908, 1908],
};

export const VALID_EVIDENCE_LEVELS = new Set(['有據', '推定', '傳說', '未實現計畫']);

const UNKNOWN_AUTHOR_EXACT = new Set(['', 'n/a', 'na', 'tbd', 'none', 'null', '待補', '無']);
const UNKNOWN_AUTHOR_SUBSTRINGS = ['unknown', 'anonymous', '未知', '不明', '佚名'];
const HAS_LETTER_OR_CJK_RE = /[A-Za-z\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;
const SHA256_HEX_RE = /^[0-9a-f]{64}$/i;

const ASSET_ID_RE = /^(act[1-4]|shared)-(arch|prop|nat|veh|sign|env)-[a-z0-9_]+-v[0-9]+-(lod[0-2]|procedural|raw)$/;

export const E1_LOW_END_LIMITS = {
  max_triangles: 12000,
  max_materials: 3,
  max_bytes: 4 * 1000 * 1000, // 4 MB decimal
};

function nonEmptyString(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

function isValidEraRange(r) {
  return (
    Array.isArray(r) &&
    r.length === 2 &&
    typeof r[0] === 'number' &&
    typeof r[1] === 'number' &&
    Number.isFinite(r[0]) &&
    Number.isFinite(r[1]) &&
    r[0] <= r[1]
  );
}

function rangesOverlap(a, b) {
  if (!isValidEraRange(a) || !isValidEraRange(b)) return false;
  return a[0] <= b[1] && b[0] <= a[1];
}

function isKnownAuthor(author) {
  if (!nonEmptyString(author)) return false;
  const trimmed = author.trim();
  const lower = trimmed.toLowerCase();
  if (UNKNOWN_AUTHOR_EXACT.has(lower)) return false;
  if (!HAS_LETTER_OR_CJK_RE.test(trimmed)) return false;
  if (UNKNOWN_AUTHOR_SUBSTRINGS.some((sub) => lower.includes(sub))) return false;
  return true;
}

export function analyzeLicenseUrl(licenseUrl) {
  const result = {
    validUrl: false,
    hasNC: false,
    hasSA: false,
    hasND: false,
    isCreativeCommons: false,
    parsed: null,
  };
  if (!nonEmptyString(licenseUrl)) return result;
  const trimmed = licenseUrl.trim();
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
    return result;
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return result;
  }
  result.validUrl = true;
  result.parsed = parsed;
  if (parsed.hostname.toLowerCase() === 'creativecommons.org') {
    result.isCreativeCommons = true;
    const m = parsed.pathname.match(/^\/licenses\/([a-z-]+)\/[^/]+/i);
    if (m) {
      const tokens = m[1].toLowerCase().split('-').filter(Boolean);
      if (tokens.includes('nc')) result.hasNC = true;
      if (tokens.includes('sa')) result.hasSA = true;
      if (tokens.includes('nd')) result.hasND = true;
    }
  }
  return result;
}

function isValidLicenseUrl(licenseId, licenseUrl) {
  if (!nonEmptyString(licenseUrl)) return false;
  const trimmed = licenseUrl.trim();
  if (Object.prototype.hasOwnProperty.call(CANONICAL_CC_DEED_PREFIXES, licenseId)) {
    const info = analyzeLicenseUrl(trimmed);
    if (!info.validUrl || !info.parsed || !info.isCreativeCommons) return false;
    if (info.parsed.protocol !== 'https:') return false;
    if (info.parsed.search || info.parsed.hash) return false;
    if (info.hasNC || info.hasSA || info.hasND) return false;
    const base = CANONICAL_CC_DEED_PREFIXES[licenseId];
    const allowedExact = new RegExp(
      `^${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:/|/(?:legalcode|deed)(?:\\.[a-zA-Z0-9_-]+)?/?)?$`,
    );
    return allowedExact.test(trimmed);
  }
  if (licenseId === 'SELF-OWNED-PROJECT') {
    if (trimmed.startsWith('docs/')) return true;
    const info = analyzeLicenseUrl(trimmed);
    if (!info.validUrl) return false;
    return !(info.hasNC || info.hasSA || info.hasND);
  }
  return false;
}

/**
 * Audit a single asset entry. Returns array of blocking error objects.
 */
export function auditAsset(asset, context) {
  const { registryIds, glbResult, vocabMap, isCandidateOnly = false, allowTestAssets = false } = context;
  const errors = [];
  const assetId = asset?.asset_id || '(missing-asset-id)';
  const fallbackId = asset?.fallback_asset_id ?? null;

  const push = (code, field, reason) => {
    errors.push({
      code,
      asset_id: assetId,
      field,
      reason,
      fallback_asset_id: fallbackId,
    });
  };

  // 0. Test-only fixture gate (P3-B): reject test_only assets in formal release mode.
  if (!isCandidateOnly && asset?.test_only === true && !allowTestAssets) {
    push(
      'ERR_TEST_ONLY_ASSET',
      'test_only',
      `資產「${assetId}」標記為 test_only=true，僅供測試模式演練（--allow-test-assets），不得進入正式發布包。`,
    );
  }

  // 1. Naming convention (B3)
  if (!nonEmptyString(asset?.asset_id) || !ASSET_ID_RE.test(asset.asset_id)) {
    push(
      'ERR_NAMING_CONVENTION',
      'asset_id',
      `識別名「${assetId}」不符合 B3 規範「幕或共用－類別－物件－版本－細節級」。`,
    );
  }

  // 2. Lifecycle stage & approval status (B1)
  if (asset?.pipeline_stage !== '可發布' || asset?.approval_status !== 'approved') {
    push(
      'ERR_STAGE_NOT_PUBLISHABLE',
      'pipeline_stage/approval_status',
      `資產狀態為 stage=${JSON.stringify(asset?.pipeline_stage)}, approval=${JSON.stringify(asset?.approval_status)}，未達「可發布／approved」。`,
    );
  }

  // 3. Zero-budget / paid API / paid software gate (B1)
  const cost = asset?.cost || {};
  if (cost.acquisition_cost_twd !== 0) {
    push(
      'ERR_PAID_ASSET_OR_API',
      'cost.acquisition_cost_twd',
      `素材成本必須為 NT$0（目前為 ${JSON.stringify(cost.acquisition_cost_twd)}），禁止付費採購或未知成本放行。`,
    );
  } else if (
    cost.requires_paid_api !== false ||
    cost.requires_trial_or_subscription !== false ||
    cost.requires_paid_software !== false
  ) {
    push(
      'ERR_PAID_ASSET_OR_API',
      'cost',
      `不得依賴付費 API、試用訂閱或付費軟體（paid_api=${JSON.stringify(cost.requires_paid_api)}, trial=${JSON.stringify(cost.requires_trial_or_subscription)}, paid_sw=${JSON.stringify(cost.requires_paid_software)}）。`,
    );
  }

  // 4. Rights checks (B2)
  const rights = asset?.rights || {};
  const licenseId = typeof rights.license_id === 'string' ? rights.license_id.trim() : '';
  const urlInfo = analyzeLicenseUrl(rights.license_url);

  const isNC = /NC/i.test(licenseId) || rights.commercial_use === false || urlInfo.hasNC;
  const isSA = /(^|[-_\s])SA($|[-_\s])/i.test(licenseId) || /BY-SA/i.test(licenseId) || urlInfo.hasSA;
  const isND = /(^|[-_\s])ND($|[-_\s])/i.test(licenseId) || /BY-ND/i.test(licenseId) || rights.derivatives_allowed === false || urlInfo.hasND;
  const isEditorial = /EDITORIAL/i.test(licenseId);

  if (isNC) {
    push(
      'ERR_NON_COMMERCIAL_LICENSE',
      urlInfo.hasNC && !/NC/i.test(licenseId) && rights.commercial_use !== false
        ? 'rights.license_url'
        : 'rights.license_id/commercial_use',
      urlInfo.hasNC && !/NC/i.test(licenseId) && rights.commercial_use !== false
        ? `授權連結「${rights.license_url}」含非商用（nc）條款，與授權識別「${licenseId}」矛盾，依 B2 阻擋。`
        : `授權「${licenseId || '未指定'}」禁止商用或 commercial_use=false，依 B2 不得進入發布包。`,
    );
  }
  if (isSA) {
    push(
      'ERR_SHARE_ALIKE_QUARANTINED',
      urlInfo.hasSA && !/(^|[-_\s])SA($|[-_\s])/i.test(licenseId) && !/BY-SA/i.test(licenseId)
        ? 'rights.license_url'
        : 'rights.license_id',
      urlInfo.hasSA && !/(^|[-_\s])SA($|[-_\s])/i.test(licenseId) && !/BY-SA/i.test(licenseId)
        ? `授權連結「${rights.license_url}」含相同方式分享（sa）條款，與授權識別「${licenseId}」矛盾，依 B2 隔離。`
        : `授權「${licenseId}」含相同方式分享（SA），依 B2 暫行隔離待相容審查，不得直接發布。`,
    );
  }
  if (isND) {
    push(
      'ERR_NO_DERIVATIVES_LICENSE',
      urlInfo.hasND && !/(^|[-_\s])ND($|[-_\s])/i.test(licenseId) && !/BY-ND/i.test(licenseId) && rights.derivatives_allowed !== false
        ? 'rights.license_url'
        : 'rights.license_id/derivatives_allowed',
      urlInfo.hasND && !/(^|[-_\s])ND($|[-_\s])/i.test(licenseId) && !/BY-ND/i.test(licenseId) && rights.derivatives_allowed !== false
        ? `授權連結「${rights.license_url}」含禁止改作（nd）條款，與授權識別「${licenseId}」矛盾，依 B2 阻擋。`
        : `授權「${licenseId || '未指定'}」禁止改作（ND），依 B2 不得進入發布包。`,
    );
  }
  if (isEditorial) {
    push(
      'ERR_EDITORIAL_ONLY_LICENSE',
      'rights.license_id',
      `授權「${licenseId}」屬編輯專用（Editorial），依 B2 不得進入發布包。`,
    );
  }

  if (!isKnownAuthor(rights.author)) {
    push(
      'ERR_MISSING_AUTHOR',
      'rights.author',
      `缺少可核對作者署名（目前為 ${JSON.stringify(rights.author)}），未知、匿名、佔位或無字母／中日文字之作者不自動放行。`,
    );
  }

  const hasSpecificLicenseBlock = isNC || isSA || isND || isEditorial;
  const hasUrlRestrictionBlock = urlInfo.hasNC || urlInfo.hasSA || urlInfo.hasND;
  if (!ALLOWED_LICENSES.has(licenseId)) {
    if (!hasSpecificLicenseBlock) {
      push(
        'ERR_UNKNOWN_OR_UNVERIFIED_LICENSE',
        'rights.license_id',
        `授權識別「${licenseId || '(空值)'}」未知或未列入允許商用清單（不可單憑免費標籤放行）。`,
      );
    }
  } else {
    if (!nonEmptyString(rights.license_version)) {
      push(
        'ERR_UNKNOWN_OR_UNVERIFIED_LICENSE',
        'rights.license_version',
        `授權「${licenseId}」缺少明確授權版本（license_version）。`,
      );
    }
    if (!isValidLicenseUrl(licenseId, rights.license_url) && !hasUrlRestrictionBlock) {
      push(
        'ERR_UNKNOWN_OR_UNVERIFIED_LICENSE',
        'rights.license_url',
        `授權「${licenseId}」的條款連結不符標準 deed 網址對照表或無效（${JSON.stringify(rights.license_url)}）。`,
      );
    }
    if (!nonEmptyString(rights.license_evidence_note) || !nonEmptyString(rights.license_checked_date)) {
      push(
        'ERR_UNKNOWN_OR_UNVERIFIED_LICENSE',
        'rights.license_evidence_note/license_checked_date',
        `授權「${licenseId}」缺少條款查核紀錄或查核日期。`,
      );
    }
  }

  // Six B2 required clauses: must be strictly true (null / undefined fail-closed).
  for (const clause of B2_REQUIRED_TRUE_CLAUSES) {
    const val = rights[clause];
    // Avoid duplicating NC / ND errors when explicitly false.
    if (clause === 'commercial_use' && val === false) continue;
    if (clause === 'derivatives_allowed' && val === false) continue;
    if (val !== true) {
      push(
        'ERR_UNKNOWN_RIGHTS_CLAUSE',
        `rights.${clause}`,
        `B2 權利條款「${clause}」未明確確認為 true（目前為 ${JSON.stringify(val)}），未知資訊不自動放行。`,
      );
    }
  }

  // 5. Texture rights & binary GLB image/URI cross-check (B2 / T2 / P1-2)
  const textures = Array.isArray(asset?.textures) ? asset.textures : null;
  const validDeclaredTextures = [];
  if (!textures) {
    push('ERR_UNVERIFIED_TEXTURE', 'textures', 'textures 欄位必須為陣列（無貼圖亦須明確登記為 []）。');
  } else {
    for (const [idx, tex] of textures.entries()) {
      const texUrlInfo = analyzeLicenseUrl(tex?.license_url);
      const texShaValid = typeof tex?.sha256 === 'string' && SHA256_HEX_RE.test(tex.sha256.trim());
      const texIndexValid =
        tex?.glb_image_index === undefined ||
        tex?.glb_image_index === null ||
        (Number.isInteger(tex.glb_image_index) && tex.glb_image_index >= 0);
      const texOk =
        tex?.rights_verified === true &&
        isKnownAuthor(tex?.author) &&
        ALLOWED_LICENSES.has(tex?.license_id) &&
        isValidLicenseUrl(tex?.license_id, tex?.license_url) &&
        !(texUrlInfo.hasNC || texUrlInfo.hasSA || texUrlInfo.hasND) &&
        tex?.commercial_use === true &&
        tex?.from_unlicensed_photo === false &&
        texShaValid &&
        texIndexValid;
      if (!texOk) {
        push(
          'ERR_UNVERIFIED_TEXTURE',
          `textures[${idx}]`,
          `貼圖「${tex?.id || idx}」權利或雜湊未核清（rights_verified=${JSON.stringify(tex?.rights_verified)}, author=${JSON.stringify(tex?.author)}, license_id=${JSON.stringify(tex?.license_id)}, sha256=${JSON.stringify(tex?.sha256 ?? null)}, from_unlicensed_photo=${JSON.stringify(tex?.from_unlicensed_photo)}）。`,
        );
      } else {
        validDeclaredTextures.push({
          idx,
          id: tex.id || `textures[${idx}]`,
          sha256: tex.sha256.trim().toLowerCase(),
          glb_image_index: tex.glb_image_index ?? null,
          matched: false,
        });
      }
    }
  }

  // 6. Historical provenance & cross-period / anachronism check (A3 / P3-A)
  const hist = asset?.historical || {};
  const actRange = ACT_ERA_RANGES[asset?.act];
  if (!actRange) {
    push('ERR_HISTORICAL_INVALID', 'act', `無效的幕別 ${JSON.stringify(asset?.act)}（需為 1–4）。`);
  }

  if (!VALID_EVIDENCE_LEVELS.has(hist.evidence_level)) {
    push(
      'ERR_HISTORICAL_INVALID',
      'historical.evidence_level',
      `史料證據等級無效（目前為 ${JSON.stringify(hist.evidence_level)}，需為「有據／推定／傳說／未實現計畫」）。`,
    );
  }

  if (hist.evidence_level && hist.evidence_level !== '有據') {
    if (hist.disclosed_before_interaction !== true) {
      push(
        'ERR_HISTORICAL_INVALID',
        'historical.disclosed_before_interaction',
        `證據等級為「${hist.evidence_level}」，必須於接觸前可辨識（disclosed_before_interaction=true）。`,
      );
    }
    if (!nonEmptyString(hist.card_short_note_zh)) {
      push(
        'ERR_HISTORICAL_INVALID',
        'historical.card_short_note_zh',
        `證據等級為「${hist.evidence_level}」，必須附卡片短註。`,
      );
    }
  }

  if (!nonEmptyString(hist.reviewer) || !nonEmptyString(hist.reviewed_date)) {
    push('ERR_HISTORICAL_INVALID', 'historical.reviewer/reviewed_date', '缺少史料判讀者或判讀日期。');
  }

  // Asset-level cross-period check: validate finite ordered era numbers FIRST (P3-A).
  const eraRange = hist.depicted_era_range;
  if (!isValidEraRange(eraRange)) {
    push(
      'ERR_ANACHRONISM_UNMARKED',
      'historical.depicted_era_range',
      `描繪年代區間無效或未知（目前為 ${JSON.stringify(eraRange)}），需為兩個有限數字且起年不晚於迄年；不得以跨期標示繞過。`,
    );
  } else {
    const assetOverlapsAct = actRange ? rangesOverlap(eraRange, actRange) : false;
    if (!assetOverlapsAct || hist.cross_period === true) {
      const properlyDisclosed =
        hist.cross_period === true &&
        hist.cross_period_disclosed === true &&
        nonEmptyString(hist.cross_period_comparison_note) &&
        hist.disclosed_before_interaction === true &&
        hist.evidence_level !== '有據';
      if (!properlyDisclosed) {
        push(
          'ERR_ANACHRONISM_UNMARKED',
          'historical.depicted_era_range/cross_period',
          `物件描繪年代 [${eraRange[0]}–${eraRange[1]}] 與第 ${asset?.act} 幕目標年代 [${actRange ? actRange.join('–') : '?'}] 跨期或未重疊，但未明確標示跨期對照與接觸前提醒。`,
        );
      }
    }
  }

  const refs = Array.isArray(hist.references) ? hist.references : [];
  if (refs.length === 0) {
    push('ERR_HISTORICAL_INVALID', 'historical.references', '至少需要一筆史料或背景參考資料紀錄。');
  } else {
    for (const [rIdx, ref] of refs.entries()) {
      for (const req of [
        'source_url',
        'author_or_institution',
        'work_year',
        'depicted_era',
        'location',
        'supported_details',
        'unsupported_details',
        'citation_rights',
      ]) {
        if (!nonEmptyString(ref?.[req])) {
          push('ERR_HISTORICAL_INVALID', `historical.references[${rIdx}].${req}`, `參考資料 ${rIdx + 1} 缺少欄位 ${req}。`);
        }
      }
      if (ref?.photo_used_as_texture !== false || ref?.fed_to_external_ai !== false || ref?.is_ai_generated_evidence !== false) {
        push(
          'ERR_HISTORICAL_INVALID',
          `historical.references[${rIdx}]`,
          `違反 A3 禁忌：無權照片不得貼圖或輸入外部生成服務，且 AI 畫面不得作為史證。`,
        );
      }
      if (!isValidEraRange(ref?.depicted_era_range)) {
        push(
          'ERR_ANACHRONISM_UNMARKED',
          `historical.references[${rIdx}].depicted_era_range`,
          `參考資料「${ref?.title || rIdx + 1}」年代區間無效（${JSON.stringify(ref?.depicted_era_range)}），需為有限數字且起年不晚於迄年。`,
        );
      } else {
        const refOverlaps = actRange ? rangesOverlap(ref.depicted_era_range, actRange) : false;
        if (!refOverlaps) {
          if (ref?.cross_period_reference !== true || !nonEmptyString(ref?.cross_period_comparison_note)) {
            push(
              'ERR_ANACHRONISM_UNMARKED',
              `historical.references[${rIdx}].depicted_era_range`,
              `參考資料「${ref?.title || rIdx + 1}」年代 ${JSON.stringify(ref.depicted_era_range)} 跨出第 ${asset?.act} 幕範圍，未標記 cross_period_reference 與跨期說明。`,
            );
          }
        }
      }
    }
  }

  // 7. Fallback asset check (B1 / T2)
  if (!nonEmptyString(fallbackId)) {
    push('ERR_MISSING_FALLBACK', 'fallback_asset_id', '缺少替代／回退素材 ID（fallback_asset_id）。');
  } else if (registryIds && !registryIds.has(fallbackId)) {
    push(
      'ERR_MISSING_FALLBACK',
      'fallback_asset_id',
      `指定的替代素材「${fallbackId}」不存在於素材清冊中。`,
    );
  }

  // 8. Vocab binding check (F1 / C4 / T2)
  if (!nonEmptyString(asset?.vocab_id) || (vocabMap && !vocabMap.has(asset.vocab_id))) {
    push(
      'ERR_MISSING_VOCAB_ID',
      'vocab_id',
      `對應詞卡 ID「${asset?.vocab_id || '(空值)'}」不存在於 index.html 正式 40 張詞卡清冊中。`,
    );
  }

  // 9. Derivative traceability (B3)
  if (asset?.kind === 'derivative') {
    const tr = asset?.traceability || {};
    for (const req of [
      'parent_asset_id',
      'parent_version',
      'processing_tool',
      'processing_params',
      'modifier',
      'changes_summary',
      'rights_id',
      'historical_id',
      'inspected_date',
    ]) {
      if (!nonEmptyString(tr[req])) {
        push('ERR_TRACEABILITY_MISSING', `traceability.${req}`, `衍生件缺少 B3 追溯欄位 ${req}。`);
      }
    }
  }

  // 10. GLB binary validation, per-image SHA-256 1-to-1 audit & E1 budget (P1-2)
  if (!isCandidateOnly && asset?.delivery?.format === 'glb') {
    if (!glbResult || glbResult.valid !== true) {
      push(
        'ERR_CORRUPT_GLB',
        'delivery.glb',
        `GLB 檔案驗證失敗：${glbResult?.errors?.join('；') || '未產出或無法解析'}`,
      );
    } else {
      const stats = glbResult.stats;
      if (stats.externalUris.length > 0) {
        push(
          'ERR_UNVERIFIED_TEXTURE',
          'delivery.glb.externalUris',
          `GLB 內含外部未封裝相依 URI：${stats.externalUris.join(', ')}`,
        );
      }

      // 1-to-1 SHA-256 (+ optional glb_image_index) verification for every embedded image.
      for (const img of stats.images) {
        if (!img.sha256) {
          push(
            'ERR_UNVERIFIED_TEXTURE',
            `delivery.glb.images[${img.index}]`,
            `GLB 內嵌影像 #${img.index}（${img.name || 'unnamed'}）無法計算 SHA-256，拒絕放行。`,
          );
          continue;
        }
        const match = validDeclaredTextures.find(
          (t) =>
            !t.matched &&
            t.sha256 === img.sha256 &&
            (t.glb_image_index === null || t.glb_image_index === img.index),
        );
        if (!match) {
          push(
            'ERR_UNVERIFIED_TEXTURE',
            `delivery.glb.images[${img.index}]`,
            `GLB 內嵌影像 #${img.index}（${img.name || 'unnamed'}, sha256=${img.sha256}）找不到雜湊與索引相符的已核清宣告貼圖。`,
          );
        } else {
          match.matched = true;
        }
      }

      for (const declared of validDeclaredTextures) {
        if (!declared.matched) {
          push(
            'ERR_UNVERIFIED_TEXTURE',
            `textures[${declared.idx}]`,
            `權利清單宣告的貼圖「${declared.id}」（sha256=${declared.sha256}）未對應到任何實際內嵌於 GLB 之影像。`,
          );
        }
      }

      if (
        stats.triangles > E1_LOW_END_LIMITS.max_triangles ||
        stats.materials > E1_LOW_END_LIMITS.max_materials ||
        stats.bytes > E1_LOW_END_LIMITS.max_bytes
      ) {
        push(
          'ERR_BUDGET_EXCEEDED',
          'delivery.glb.budget',
          `超過 E1 低階單件預算：tris=${stats.triangles}/${E1_LOW_END_LIMITS.max_triangles}, materials=${stats.materials}/${E1_LOW_END_LIMITS.max_materials}, bytes=${stats.bytes}/${E1_LOW_END_LIMITS.max_bytes}`,
        );
      }
    }
  }

  return errors;
}

export function buildChecksPassed(activeRecords, { allowTestAssets = false } = {}) {
  const checks = [];
  for (const { asset, glbInfo } of activeRecords) {
    const hist = asset.historical || {};
    const rights = asset.rights || {};
    const textures = Array.isArray(asset.textures) ? asset.textures : [];
    const eraStr = Array.isArray(hist.depicted_era_range) ? hist.depicted_era_range.join('–') : '?';

    checks.push(
      {
        asset_id: asset.asset_id,
        check: 'cost',
        result: 'pass',
        detail: `新增成本 NT$${asset.cost.acquisition_cost_twd}，無付費 API、試用訂閱或付費軟體相依。`,
      },
      {
        asset_id: asset.asset_id,
        check: 'license',
        result: 'pass',
        detail: `授權 ${rights.license_id}（${rights.license_version}），條款連結符合標準對照表且 6 項 B2 條款皆為 true。`,
      },
      {
        asset_id: asset.asset_id,
        check: 'author',
        result: 'pass',
        detail: `作者「${rights.author}」通過格式與禁用佔位字檢查。`,
      },
      {
        asset_id: asset.asset_id,
        check: 'textures',
        result: 'pass',
        detail:
          textures.length === 0
            ? '無宣告貼圖，且 GLB 內嵌影像為 0 張、外部 URI 為 0 筆。'
            : `已核清 ${textures.length} 張貼圖，且與 GLB 內嵌影像逐張 SHA-256 一對一相符。`,
      },
      {
        asset_id: asset.asset_id,
        check: 'historical',
        result: 'pass',
        detail:
          hist.cross_period === true
            ? `證據等級「${hist.evidence_level}」，年代 [${eraStr}] 為跨期對照並已完成接觸前揭露與說明。`
            : `證據等級「${hist.evidence_level}」，年代 [${eraStr}] 與第 ${asset.act} 幕範圍重疊且已附參考資料。`,
      },
      {
        asset_id: asset.asset_id,
        check: 'fallback',
        result: 'pass',
        detail: `已登記有效回退替代資產 ${asset.fallback_asset_id}。`,
      },
      {
        asset_id: asset.asset_id,
        check: 'glb',
        result: 'pass',
        detail: glbInfo
          ? `glTF 2.0 結構、法線、UV、索引與邊界檢驗通過（sha256=${glbInfo.sha256.slice(0, 16)}…）。`
          : `程序化基線資產（${asset.delivery?.source_ref || 'index.html'}），無外部 GLB 檔案相依。`,
      },
      {
        asset_id: asset.asset_id,
        check: 'budget',
        result: 'pass',
        detail: glbInfo
          ? `符合 E1 低階單件上限（${glbInfo.stats.triangles}/${E1_LOW_END_LIMITS.max_triangles} tris, ${glbInfo.stats.materials}/${E1_LOW_END_LIMITS.max_materials} mats, ${glbInfo.stats.bytes}/${E1_LOW_END_LIMITS.max_bytes} bytes）。`
          : '程序化基線不增加額外模型傳輸量。',
      },
      {
        asset_id: asset.asset_id,
        check: 'release_eligibility',
        result: 'pass',
        detail:
          asset.test_only === true && allowTestAssets
            ? 'test_only 測試件僅於 --allow-test-assets 測試演練模式通過。'
            : '正式可發布資產（test_only=false，pipeline_stage=可發布，approval_status=approved）。',
      },
    );
  }
  return checks;
}

export function validateScenarioBundle({ scenario, registry, glbResultsByIndex, vocabCards, allowTestAssets = false }) {
  const vocabMap = new Map(vocabCards.map((c) => [c.id, c]));
  const registryById = new Map(registry.assets.map((a) => [a.asset_id, a]));
  const registryIds = new Set(registryById.keys());

  const errors = [];
  const activeAssets = scenario.active_assets || [];

  // Duplicate ID & vocab_id checks across active bundle (T2)
  const seenAssetIds = new Set();
  const seenVocabIds = new Set();

  for (let i = 0; i < activeAssets.length; i++) {
    const entry = activeAssets[i];
    const assetId = entry.asset_id;
    if (seenAssetIds.has(assetId)) {
      errors.push({
        code: 'ERR_DUPLICATE_ID',
        asset_id: assetId,
        field: 'active_assets.asset_id',
        reason: `發布清單中出現重複的資產識別名「${assetId}」。`,
        fallback_asset_id: entry.fallback_asset_id ?? null,
      });
    } else {
      seenAssetIds.add(assetId);
    }

    if (entry.vocab_id) {
      if (seenVocabIds.has(entry.vocab_id)) {
        errors.push({
          code: 'ERR_DUPLICATE_ID',
          asset_id: assetId,
          field: 'active_assets.vocab_id',
          reason: `發布清單中出現重複綁定的詞卡 ID「${entry.vocab_id}」。`,
          fallback_asset_id: entry.fallback_asset_id ?? null,
        });
      } else {
        seenVocabIds.add(entry.vocab_id);
      }
    }

    const glbResult = glbResultsByIndex.get(i) || null;
    const assetErrors = auditAsset(entry, {
      registryIds,
      glbResult,
      vocabMap,
      isCandidateOnly: false,
      allowTestAssets,
    });
    errors.push(...assetErrors);
  }

  // Also audit tracked non-active candidates for transparent documentation (they NEVER enter release).
  const candidateAudit = [];
  const trackedIds = scenario.tracked_candidates || [];
  for (const candId of trackedIds) {
    const cand = registryById.get(candId);
    if (!cand) {
      candidateAudit.push({
        asset_id: candId,
        decision: 'rejected',
        downloaded: false,
        included_in_release: false,
        reasons: [{ code: 'ERR_CANDIDATE_NOT_FOUND', field: 'registry', reason: '候選 ID 未登記於清冊。' }],
        fallback_asset_id: null,
      });
      continue;
    }
    const candErrors = auditAsset(cand, {
      registryIds,
      glbResult: null,
      vocabMap,
      isCandidateOnly: true,
      allowTestAssets,
    });
    candidateAudit.push({
      asset_id: cand.asset_id,
      work_title: cand.work_title,
      source_url: cand.source?.url || null,
      author: cand.rights?.author || null,
      license_id: cand.rights?.license_id || null,
      license_version: cand.rights?.license_version ?? null,
      license_url: cand.rights?.license_url ?? null,
      acquisition_cost_twd: cand.cost?.acquisition_cost_twd ?? null,
      downloaded: cand.source?.downloaded === true,
      not_downloaded_reason: cand.source?.not_downloaded_reason || null,
      decision: candErrors.length > 0 ? 'rejected' : 'qualified_candidate_not_selected',
      included_in_release: false,
      fallback_asset_id: cand.fallback_asset_id || null,
      reasons: candErrors,
    });
  }

  const uniqueErrorCodes = [...new Set(errors.map((e) => e.code))].sort();

  return {
    passed: errors.length === 0,
    errors,
    unique_error_codes: uniqueErrorCodes,
    candidate_audit: candidateAudit,
  };
}
