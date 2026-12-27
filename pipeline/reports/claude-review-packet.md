# Claude 複核材料｜BK-03（#4）

**複核重點（依工單要求）**：「審查六種拒絕案例，確認不合格檔案進不了發布包。」

## 1. 核心防線與審查路徑

| 元件 | 路徑 | 審查重點 |
|---|---|---|
| 權利與史料閘門 | `pipeline/lib/rights-validator.mjs` | fail-closed（`null` / `undefined` / 空字串一律擋下）、6 項 B2 條款須全為 `true`、CC/NC/SA/ND/Editorial 阻擋、貼圖與 GLB 影像數量交叉比對、A3 跨期未標阻擋 |
| 二進位 GLB 檢驗器 | `pipeline/lib/glb-validator.mjs` | magic/version/alignment/JSON 解析、`POSITION/NORMAL/TEXCOORD_0`、退化三角形、外部 URI 偵測、內嵌 `images[]` 清點 |
| 單一入口發布管線 | `pipeline/bk03-pipeline.mjs` | staging 隔離（`pipeline/processed/staging-*`）→ 驗證失敗立即刪除 staging 並 exit 1 → 成功後執行 `assertStagingClean` 防禦性關鍵字與資產清單核對 → 才寫入 `release/history/` 與 `release/current/` |
| 署名產生器 | `pipeline/lib/attribution-generator.mjs` | 僅接收通過審核之 `activeRecords`，結構上排除退件候選；輸出全離線 HTML 並執行跳脫與 URL 協定檢查 |

## 2. 六種必填拒絕案例＋二進位內嵌貼圖測試結果

受保護版本：`bk03-qualified-selfmade-e66853c930b4`（SHA-256：`fe73875a094beec217318192b24172dc97322365904cb0f58dda40e86c98b007`）

| 測例 | 違規情境 | 實際阻擋錯誤碼 | Exit | 隔離純度 | 前版狀態 | 原始報告 |
|---|---|---|---:|---|---|---|
| `neg-01-paid` | 負例 1（BK-03 必填）：付費素材 | `ERR_PAID_ASSET_OR_API` | `1` | 單一缺陷純淨 | 未動搖前版 | [證據](rejections/neg-01-paid.json) |
| `neg-02-nc` | 負例 2（BK-03 必填）：NC 非商用授權 | `ERR_NON_COMMERCIAL_LICENSE` | `1` | 單一缺陷純淨 | 未動搖前版 | [證據](rejections/neg-02-nc.json) |
| `neg-03-missing-author` | 負例 3（BK-03 必填）：缺作者署名 | `ERR_MISSING_AUTHOR` | `1` | 單一缺陷純淨 | 未動搖前版 | [證據](rejections/neg-03-missing-author.json) |
| `neg-04-unknown-license` | 負例 4（BK-03 必填）：未知授權（僅標免費標籤） | `ERR_UNKNOWN_OR_UNVERIFIED_LICENSE` | `1` | 單一缺陷純淨 | 未動搖前版 | [證據](rejections/neg-04-unknown-license.json) |
| `neg-05-unverified-texture` | 負例 5（BK-03 必填）：貼圖權利不明 | `ERR_UNVERIFIED_TEXTURE` | `1` | 單一缺陷純淨 | 未動搖前版 | [證據](rejections/neg-05-unverified-texture.json) |
| `neg-05b-glb-embedded-undeclared-image` | 負例 5b（二進位防線）：GLB 偷塞未登記內嵌 PNG 貼圖 | `ERR_UNVERIFIED_TEXTURE` | `1` | 單一缺陷純淨 | 未動搖前版 | [證據](rejections/neg-05b-glb-embedded-undeclared-image.json) |
| `neg-06-unmarked-anachronism` | 負例 6（BK-03 必填）：跨期未標（1915–1930 器物放入第 1 幕 1700–1735） | `ERR_ANACHRONISM_UNMARKED` | `1` | 單一缺陷純淨 | 未動搖前版 | [證據](rejections/neg-06-unmarked-anachronism.json) |

其餘延伸測試（`neg-07-real-external-tanitxr`、`neg-08-missing-fallback`、`neg-09-corrupt-glb`、`neg-10-over-budget`、`neg-11-duplicate-id`、`neg-12-unknown-clause`）亦全數 exit ≠ 0 且未更動 `release/current/`，詳見 [rejection-report.md](rejection-report.md)。

## 3. 已辨識限制與建議複核事項

1. **未安裝 Blender / glTF Transform / Khronos glTF-Validator**：因本機環境無預裝 Blender 且新增預算 NT$0，本票採純 Node.js 實作 glTF 2.0 產生器與檢驗器；尚未經官方 Khronos `gltf-validator` 交叉驗證。
2. **尚未接入 `index.html` 正式載入**：本票依指示獨立建立樣本與檢查流程，不改動 BK-01 基線（`index.html` SHA-256 未變）。實際網站載入與三視點美術／命中測試屬 BK-02 / BK-05 / BK-06 / BK-12 範圍。
3. **Muse Agent 支援資料未收到**：`registry.json` 已明確記錄 `received: false`；外部候選 Tanit XR 之未驗證條款與授權版本號均留空（`null`）。
4. **風險複核問題建議**：
   - `rights-validator.mjs` 是否存在把 `null`、空白或大小寫變體（例如 `cc-by-nc`、`By-Sa`、`Unknown`）誤放行的漏洞？
   - `assertStagingClean` 對於退件名稱的字串偵測是否足夠，或是否另有間接欄位可能混入 `attribution-preview.html`？
   - `glb-validator.mjs` 對未壓縮 GLB 之結構檢查是否足以擋下惡意或損毀緩衝區？
   - 本票中 `act1-prop-clay_pot_ccby_test-v1-lod0` 的 `parent_asset_id` 指向虛擬測試源 ID（`act1-prop-clay_pot_ccby_test-v0-raw`），正式專案資產進入 BK-06 / BK-36 時應確認父版本檔案是否需同步留存摘要。
