// Generates deterministic offline-openable public attribution artifacts strictly from
// approved active assets. Rejected candidates are structurally excluded.

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  if (/^[a-zA-Z0-9._/-]+(?:#[a-zA-Z0-9._%-]+)?$/.test(trimmed) && !trimmed.includes('..')) {
    return trimmed;
  }
  return null;
}

function renderLinkOrText(url, label) {
  const safe = sanitizeUrl(url);
  if (safe && (safe.startsWith('https://') || safe.startsWith('http://'))) {
    return `<a href="${escapeHtml(safe)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label || safe)}</a>`;
  }
  return `<code>${escapeHtml(label || url || '未提供')}</code>`;
}

export function buildAttributionJson({ releaseId, previousReleaseId, scenarioId, activeRecords, vocabMap }) {
  const entries = activeRecords.map(({ asset, glbInfo }) => {
    const card = vocabMap.get(asset.vocab_id) || {};
    const tr = asset.traceability || {};
    const hist = asset.historical || {};
    const r = asset.rights || {};
    return {
      asset_id: asset.asset_id,
      vocab_id: asset.vocab_id,
      vocab_en: card.en || null,
      vocab_ja: card.ja || null,
      vocab_zh: card.zh || null,
      work_title: asset.work_title,
      author: r.author,
      source_url: asset.source?.url || null,
      source_version: asset.source?.version || null,
      acquisition_cost_twd: asset.cost?.acquisition_cost_twd ?? null,
      license_id: r.license_id,
      license_version: r.license_version,
      license_url: r.license_url,
      license_checked_date: r.license_checked_date,
      b2_clauses: {
        commercial_use: r.commercial_use,
        derivatives_allowed: r.derivatives_allowed,
        public_web_redistribution: r.public_web_redistribution,
        embedded_materials_and_fonts_cleared: r.embedded_materials_and_fonts_cleared,
        ai_assisted_processing_allowed: r.ai_assisted_processing_allowed,
        platform_terms_compatible: r.platform_terms_compatible,
      },
      modification_history: {
        kind: asset.kind,
        parent_asset_id: tr.parent_asset_id || null,
        parent_version: tr.parent_version || null,
        processing_tool: tr.processing_tool || null,
        processing_params: tr.processing_params || null,
        modifier: tr.modifier || null,
        changes_summary: tr.changes_summary || null,
        inspected_date: tr.inspected_date || null,
      },
      historical: {
        evidence_level: hist.evidence_level,
        scene_era: hist.scene_era,
        depicted_era_range: hist.depicted_era_range,
        disclosed_before_interaction: hist.disclosed_before_interaction,
        card_short_note_zh: hist.card_short_note_zh,
        conflicting_views_note: hist.conflicting_views_note || null,
        references: (hist.references || []).map((ref) => ({
          title: ref.title,
          source_url: ref.source_url,
          author_or_institution: ref.author_or_institution,
          work_year: ref.work_year,
          depicted_era: ref.depicted_era,
          depicted_era_range: ref.depicted_era_range,
          cross_period_reference: ref.cross_period_reference === true,
          cross_period_comparison_note: ref.cross_period_comparison_note || null,
          supported_details: ref.supported_details,
          unsupported_details: ref.unsupported_details,
          citation_rights: ref.citation_rights,
        })),
      },
      delivery: glbInfo
        ? {
            format: 'glb',
            path: glbInfo.relPath,
            bytes: glbInfo.stats.bytes,
            sha256: glbInfo.sha256,
            triangles: glbInfo.stats.triangles,
            materials: glbInfo.stats.materials,
          }
        : {
            format: asset.delivery?.format || 'procedural',
            source_ref: asset.delivery?.source_ref || null,
          },
      fallback_asset_id: asset.fallback_asset_id,
      retained_notice: r.retained_notice || null,
    };
  });

  const totalCostTwd = entries.reduce((sum, e) => sum + (Number(e.acquisition_cost_twd) || 0), 0);

  return {
    schema_version: 'bk03-attribution/1.0',
    release_id: releaseId,
    previous_release_id: previousReleaseId || null,
    scenario_id: scenarioId,
    published_asset_count: entries.length,
    total_acquisition_cost_twd: totalCostTwd,
    rejected_candidates_included: false,
    policy_note: '公開署名僅由實際發布清單產生，所有退件與未核准候選素材已排除於本檔之外。',
    assets: entries,
  };
}

export function buildAttributionPreviewHtml(attribution) {
  const clauseLabels = [
    ['commercial_use', '商用'],
    ['derivatives_allowed', '改作'],
    ['public_web_redistribution', '公開網頁再散布'],
    ['embedded_materials_and_fonts_cleared', '材質／字體已核清'],
    ['ai_assisted_processing_allowed', 'AI 輔助處理'],
    ['platform_terms_compatible', '平台條款相容'],
  ];

  const cardsHtml = attribution.assets
    .map((entry) => {
      const clausesBadges = clauseLabels
        .map(
          ([key, label]) =>
            `<span class="badge badge-ok">${entry.b2_clauses[key] === true ? '✓' : '✗'} ${escapeHtml(label)}</span>`,
        )
        .join('');

      const refsHtml = (entry.historical.references || [])
        .map(
          (ref) => `
          <li>
            <strong>${escapeHtml(ref.title)}</strong>（${escapeHtml(ref.author_or_institution)}，${escapeHtml(ref.work_year)}）
            ${ref.cross_period_reference ? '<span class="badge badge-warn">跨期參考</span>' : ''}
            <div class="meta">連結：${renderLinkOrText(ref.source_url, ref.source_url)}</div>
            <div class="meta">描繪年代：${escapeHtml(ref.depicted_era)} [${escapeHtml((ref.depicted_era_range || []).join('–'))}]｜引用權：${escapeHtml(ref.citation_rights)}</div>
            <div class="meta">可支持：${escapeHtml(ref.supported_details)}</div>
            <div class="meta">不可支持：${escapeHtml(ref.unsupported_details)}</div>
            ${ref.cross_period_comparison_note ? `<div class="meta">跨期說明：${escapeHtml(ref.cross_period_comparison_note)}</div>` : ''}
          </li>`,
        )
        .join('');

      const mod = entry.modification_history || {};
      const deliveryHtml =
        entry.delivery.format === 'glb'
          ? `<code>${escapeHtml(entry.delivery.path)}</code>（${escapeHtml(entry.delivery.triangles)} tris · ${escapeHtml(entry.delivery.materials)} mats · ${escapeHtml(entry.delivery.bytes)} bytes · SHA-256: <code>${escapeHtml((entry.delivery.sha256 || '').slice(0, 16))}…</code>）`
          : `程序化基線（<code>${escapeHtml(entry.delivery.source_ref || 'index.html')}</code>）`;

      return `
      <article class="card" data-asset-id="${escapeHtml(entry.asset_id)}">
        <div class="card-head">
          <div>
            <h2>${escapeHtml(entry.work_title)}</h2>
            <p class="sub"><code>${escapeHtml(entry.asset_id)}</code> · 詞卡 <code>${escapeHtml(entry.vocab_id)}</code>（${escapeHtml(entry.vocab_en)} / ${escapeHtml(entry.vocab_ja)} / ${escapeHtml(entry.vocab_zh)}）</p>
          </div>
          <span class="badge badge-era">${escapeHtml(entry.historical.evidence_level)} · ${escapeHtml(entry.historical.scene_era)}</span>
        </div>

        <dl class="grid">
          <dt>作者與來源</dt>
          <dd>${escapeHtml(entry.author)}<br>${renderLinkOrText(entry.source_url, entry.source_url)}（版本：<code>${escapeHtml(entry.source_version)}</code>）</dd>

          <dt>新增成本</dt>
          <dd><strong>NT$${escapeHtml(entry.acquisition_cost_twd)}</strong>（零素材費）</dd>

          <dt>授權與查核</dt>
          <dd>
            <strong>${escapeHtml(entry.license_id)}</strong>（版本：<code>${escapeHtml(entry.license_version)}</code> · 查核日：${escapeHtml(entry.license_checked_date)}）<br>
            條款連結：${renderLinkOrText(entry.license_url, entry.license_url)}
            <div class="badges">${clausesBadges}</div>
          </dd>

          <dt>修改紀錄</dt>
          <dd>
            類型：<code>${escapeHtml(mod.kind)}</code>｜父版本：<code>${escapeHtml(mod.parent_asset_id || '無（原始基準）')}</code>（<code>${escapeHtml(mod.parent_version || '—')}</code>）<br>
            工具：${escapeHtml(mod.processing_tool || '—')}｜參數：<code>${escapeHtml(mod.processing_params || '—')}</code><br>
            修改者：${escapeHtml(mod.modifier || '—')}｜檢驗日：${escapeHtml(mod.inspected_date || '—')}<br>
            變更摘要：${escapeHtml(mod.changes_summary || '—')}
          </dd>

          <dt>交付製品</dt>
          <dd>${deliveryHtml}<br>回退替代：<code>${escapeHtml(entry.fallback_asset_id)}</code></dd>

          <dt>史料與情境</dt>
          <dd>
            <p>${escapeHtml(entry.historical.card_short_note_zh)}</p>
            ${entry.historical.conflicting_views_note ? `<p class="muted">異說／限制：${escapeHtml(entry.historical.conflicting_views_note)}</p>` : ''}
            <ul class="refs">${refsHtml}</ul>
          </dd>
        </dl>
        ${entry.retained_notice ? `<p class="notice">${escapeHtml(entry.retained_notice)}</p>` : ''}
      </article>`;
    })
    .join('\n');

  const compactModalList = attribution.assets
    .map(
      (e) =>
        `<li><strong>${escapeHtml(e.work_title)}</strong> — ${escapeHtml(e.author)}｜${escapeHtml(e.license_id)} (${escapeHtml(e.license_version)})｜詞卡 <code>${escapeHtml(e.vocab_id)}</code>｜證據：${escapeHtml(e.historical.evidence_level)}</li>`,
    )
    .join('');

  return `<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>《艋舺三百年》公開署名與史料來源預覽 · ${escapeHtml(attribution.release_id)}</title>
<style>
  :root{--bg:#f5f0e6;--paper:#fffdf8;--ink:#2b211a;--muted:#68574a;--line:#ddd2c2;--accent:#8a3b20;--ok:#1f6f4a;--okbg:#e6f4ec;--warn:#8f5600;--warnbg:#fff3db}
  *{box-sizing:border-box}
  body{margin:0;padding:24px 16px 48px;background:var(--bg);color:var(--ink);font-family:"Noto Sans TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif;line-height:1.58}
  main{max-width:920px;margin:0 auto}
  header{border-bottom:2px solid var(--accent);padding-bottom:14px;margin-bottom:18px}
  h1{margin:0 0 6px;font-size:1.55rem}
  h2{margin:0 0 4px;font-size:1.2rem;color:var(--accent)}
  .sub{margin:0;color:var(--muted);font-size:.92rem}
  .stats{display:flex;flex-wrap:wrap;gap:10px;margin:14px 0}
  .stat{background:var(--paper);border:1px solid var(--line);border-radius:8px;padding:8px 12px;font-size:.9rem}
  .policy{background:#efe5d5;border-left:4px solid var(--accent);padding:10px 14px;border-radius:4px;font-size:.92rem;margin:14px 0 20px}
  .card{background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:18px;margin-bottom:16px;box-shadow:0 2px 6px rgba(43,33,26,.06)}
  .card-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:8px;border-bottom:1px solid var(--line);padding-bottom:10px;margin-bottom:12px}
  dl.grid{display:grid;grid-template-columns:120px 1fr;gap:10px 14px;margin:0}
  dt{font-weight:700;color:var(--muted);font-size:.9rem}
  dd{margin:0;font-size:.94rem;word-break:break-word}
  .badges{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
  .badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:.8rem;font-weight:600}
  .badge-ok{background:var(--okbg);color:var(--ok)}
  .badge-warn{background:var(--warnbg);color:var(--warn)}
  .badge-era{background:#efe2d1;color:#6e321a}
  .refs{margin:6px 0 0;padding-left:18px}
  .refs li{margin-bottom:8px}
  .meta,.muted{color:var(--muted);font-size:.86rem}
  .notice{margin:12px 0 0;padding:8px 10px;border:1px dashed var(--line);border-radius:6px;font-size:.86rem;color:var(--muted)}
  code{background:#f0e8da;padding:1px 4px;border-radius:4px;font-size:.85em;font-family:ui-monospace,SFMono-Regular,Consolas,monospace}
  a{color:var(--accent)}
  .twoclick{background:var(--paper);border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin-bottom:18px}
  button{min-height:44px;min-width:44px;padding:8px 14px;border-radius:8px;border:1px solid var(--accent);background:var(--accent);color:#fff;font-size:.92rem;font-weight:600;cursor:pointer;margin-right:8px}
  button.ghost{background:transparent;color:var(--accent)}
  dialog{max-width:640px;width:92vw;border:1px solid var(--line);border-radius:12px;padding:18px;background:var(--paper);color:var(--ink)}
  dialog::backdrop{background:rgba(43,33,26,.45)}
  @media (max-width:640px){dl.grid{grid-template-columns:1fr;gap:4px}}
</style>
</head>
<body>
<main>
  <header>
    <h1>《艋舺三百年》公開署名與史料來源預覽</h1>
    <p class="sub">BK-03 離線可開啟樣本｜Release <code>${escapeHtml(attribution.release_id)}</code>｜前版 <code>${escapeHtml(attribution.previous_release_id || '無（首次發布）')}</code></p>
  </header>

  <section class="stats" aria-label="發布摘要">
    <div class="stat">場景組態：<code>${escapeHtml(attribution.scenario_id)}</code></div>
    <div class="stat">實際發布資產：<strong>${escapeHtml(attribution.published_asset_count)}</strong></div>
    <div class="stat">新增素材成本：<strong>NT$${escapeHtml(attribution.total_acquisition_cost_twd)}</strong></div>
    <div class="stat">離線狀態：無 CDN、無外部追蹤</div>
  </section>

  <div class="policy">${escapeHtml(attribution.policy_note)}</div>

  <section class="twoclick" aria-label="兩次操作內開啟署名示範">
    <div class="meta" style="margin-bottom:8px">B3 介面契約演練（兩次操作內開啟署名）：</div>
    <button id="step1Btn" type="button">1. 開啟「關於與授權」選單</button>
    <button id="step2Btn" type="button" hidden>2. 查看公開署名與變更紀錄</button>
    <dialog id="creditDialog" aria-labelledby="creditDialogTitle">
      <h2 id="creditDialogTitle">公開署名（由發布清單即時產生）</h2>
      <ul>${compactModalList}</ul>
      <p class="meta">版號：<code>${escapeHtml(attribution.release_id)}</code>｜退件未納入此清單。</p>
      <button id="closeDialogBtn" class="ghost" type="button">關閉</button>
    </dialog>
  </section>

  <section aria-label="已發布資產詳細署名">${cardsHtml}</section>
</main>
<script>
  const s1=document.getElementById('step1Btn'),s2=document.getElementById('step2Btn'),dlg=document.getElementById('creditDialog'),cls=document.getElementById('closeDialogBtn');
  s1.addEventListener('click',()=>{s2.hidden=false;s2.focus()});
  s2.addEventListener('click',()=>{if(typeof dlg.showModal==='function')dlg.showModal();else dlg.setAttribute('open','')});
  cls.addEventListener('click',()=>{if(typeof dlg.close==='function')dlg.close();else dlg.removeAttribute('open')});
</script>
</body>
</html>
`;
}
