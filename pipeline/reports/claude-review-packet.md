# Claude 複核材料｜BK-03（#4）· 修補版（對應 `review/bk-03` @ `391a197`）

**複核重點**：「審查六種拒絕案例與 `391a197` 退回問題之修補，確認不合格檔案進不了發布包且前版／歷史不被破壞。」

## 1. 複核 Findings 修補對照表

| 複核項目 | 嚴重度 | 修正檔案 | 修補說明 | 驗證測例 |
|---|---|---|---|---|
| 高 1：`--clean` 提前刪光 `release/` | P1-1 | `pipeline/bk03-pipeline.mjs` | 移除審核前刪除 `releaseDir` 的邏輯；於任何變動前取 `previousSnapshot` 與 `previousHistory`；僅於審核通過後清理 `current/`，**永遠不刪 `history/`**；報告新增 `pre_history_count` / `post_history_count` / `history_unchanged`。 | `neg-01-paid-with-clean` |
| 高 2：貼圖只比張數、換圖可過關 | P1-2 | `pipeline/lib/glb-builder.mjs`、`pipeline/lib/glb-validator.mjs`、`pipeline/lib/rights-validator.mjs` | `glb-validator` 逐張驗證 `bufferView` 界線並計算內嵌影像 `sha256`；`textures[]` 強制 64-hex `sha256`（選填 `glb_image_index`），進行一對一雜湊比對。 | `neg-05c-texture-swap`（阻擋）、`qualified-embedded-texture-match`（放行） |
| 中 3：CC 授權網址只看開頭 | P2-1 | `pipeline/lib/rights-validator.mjs` | 改用 `CANONICAL_CC_DEED_PREFIXES` 對照表並精確允許標準 deed / legalcode 路徑；新增 `analyzeLicenseUrl` 偵測 `nc` / `sa` / `nd` 並套用對應阻擋。 | `neg-13-ccby-url-nc-mismatch` |
| 中 4：佔位作者名通過 | P2-2 | `pipeline/lib/rights-validator.mjs` | 要求作者含英文字母或中日文字（擋下 `?`），並對 `unknown`、`anonymous`、`未知`、`不明`、`佚名` 做不分大小寫子字串阻擋。 | `neg-14-author-unknown-artist`、`neg-15-author-question-mark` |
| 低 5：年代 `[null, null]` 加跨期揭露繞過 | P3-A | `pipeline/lib/rights-validator.mjs` | 新增 `isValidEraRange`（兩個有限數字且起年 ≤ 迄年），在跨期揭露判斷之前先行檢查（資產層與參考資料層皆適用）。 | `neg-16-era-null-disclosed`（阻擋）、`qualified-cross-period-disclosed`（放行） |
| 低 6：CC BY 測試件虛擬作者進入正式歷史 | P3-B | `pipeline/inputs/registry.json`、`pipeline/lib/rights-validator.mjs`、`pipeline/bk03-pipeline.mjs` | 標記 `test_only: true` 並將虛擬父版本 `act1-prop-clay_pot_ccby_test-v0-raw` 登記入清冊（`隔離驗證`）；正式模式預設拒收（`ERR_TEST_ONLY_ASSET`），需加 `--allow-test-assets` 才能演練。現有正式 `release/history/` 僅留 3 份正式快照。 | `neg-17-test-only-formal-release`（阻擋）、隔離 `substitute-ccby-test --allow-test-assets`（放行） |
| 低 7：通過樣本缺少通過理由清單 | P3-C | `pipeline/lib/rights-validator.mjs`、`pipeline/bk03-pipeline.mjs` | 新增 `buildChecksPassed()`，於通過報告與 `scene-manifest.json` 列出 9 項檢查結果與繁中理由。 | `input-switching` 與 `isolated-positives` 全部驗證 |

## 2. 六種必填拒絕案例＋複核修補測例結果

受保護版本：`bk03-qualified-selfmade-e66853c930b4`（SHA-256：`f7405f2189929292342c23663040b2fd584c8b584bc18ed3de87119d814482d2`，歷史快照：3 份）

| 測例 | 違規情境 | 實際阻擋錯誤碼 | Exit | 隔離純度 | 前版與歷史 | 原始報告 |
|---|---|---|---:|---|---|---|
| `neg-01-paid` | 負例 1（BK-03 必填）：付費素材 | `ERR_PAID_ASSET_OR_API` | `1` | 單一缺陷純淨 | 未變（history=3） | [證據](rejections/neg-01-paid.json) |
| `neg-02-nc` | 負例 2（BK-03 必填）：NC 非商用授權 | `ERR_NON_COMMERCIAL_LICENSE` | `1` | 單一缺陷純淨 | 未變（history=3） | [證據](rejections/neg-02-nc.json) |
| `neg-03-missing-author` | 負例 3（BK-03 必填）：缺作者署名 | `ERR_MISSING_AUTHOR` | `1` | 單一缺陷純淨 | 未變（history=3） | [證據](rejections/neg-03-missing-author.json) |
| `neg-04-unknown-license` | 負例 4（BK-03 必填）：未知授權（僅標免費標籤） | `ERR_UNKNOWN_OR_UNVERIFIED_LICENSE` | `1` | 單一缺陷純淨 | 未變（history=3） | [證據](rejections/neg-04-unknown-license.json) |
| `neg-05-unverified-texture` | 負例 5（BK-03 必填）：貼圖權利不明 | `ERR_UNVERIFIED_TEXTURE` | `1` | 單一缺陷純淨 | 未變（history=3） | [證據](rejections/neg-05-unverified-texture.json) |
| `neg-05b-glb-embedded-undeclared-image` | 負例 5b（二進位防線）：GLB 偷塞未登記內嵌 PNG 貼圖 | `ERR_UNVERIFIED_TEXTURE` | `1` | 單一缺陷純淨 | 未變（history=3） | [證據](rejections/neg-05b-glb-embedded-undeclared-image.json) |
| `neg-05c-texture-swap` | 負例 5c（P1-2 貼圖換圖）：宣告 1 張 CC0 貼圖，但 GLB 實際內嵌另一張雜湊不符之圖片 | `ERR_UNVERIFIED_TEXTURE` | `1` | 單一缺陷純淨 | 未變（history=3） | [證據](rejections/neg-05c-texture-swap.json) |
| `neg-06-unmarked-anachronism` | 負例 6（BK-03 必填）：跨期未標（1915–1930 器物放入第 1 幕 1700–1735） | `ERR_ANACHRONISM_UNMARKED` | `1` | 單一缺陷純淨 | 未變（history=3） | [證據](rejections/neg-06-unmarked-anachronism.json) |
| `neg-13-ccby-url-nc-mismatch` | 負例 13（P2-1）：license_id 為 CC-BY-4.0 但 license_url 指向 by-nc 條款 | `ERR_NON_COMMERCIAL_LICENSE` | `1` | 單一缺陷純淨 | 未變（history=3） | [證據](rejections/neg-13-ccby-url-nc-mismatch.json) |
| `neg-14-author-unknown-artist` | 負例 14（P2-2）：佔位作者名「Unknown Artist」 | `ERR_MISSING_AUTHOR` | `1` | 單一缺陷純淨 | 未變（history=3） | [證據](rejections/neg-14-author-unknown-artist.json) |
| `neg-15-author-question-mark` | 負例 15（P2-2）：無字母／中日文字之佔位作者「?」 | `ERR_MISSING_AUTHOR` | `1` | 單一缺陷純淨 | 未變（history=3） | [證據](rejections/neg-15-author-question-mark.json) |
| `neg-16-era-null-disclosed` | 負例 16（P3-A）：年代為 [null, null] 但嘗試以跨期揭露繞過 | `ERR_ANACHRONISM_UNMARKED` | `1` | 單一缺陷純淨 | 未變（history=3） | [證據](rejections/neg-16-era-null-disclosed.json) |
| `neg-17-test-only-formal-release` | 負例 17（P3-B）：test_only 測試件（CC BY 4.0 虛擬署名）於正式發布模式遭拒收 | `ERR_TEST_ONLY_ASSET` | `1` | 單一缺陷純淨 | 未變（history=3） | [證據](rejections/neg-17-test-only-formal-release.json) |
| `neg-01-paid-with-clean` | 負例 1 + --clean（P1-1）：退件搭配 --clean 不得刪除 current/ 或 history/ | `ERR_PAID_ASSET_OR_API` | `1` | 單一缺陷純淨 | 未變（history=3） | [證據](rejections/neg-01-paid-with-clean.json) |

> **供 Claude 重跑 `scripts/t1.py` 的注意事項**：由於低 6 已將 `act1-prop-clay_pot_ccby_test-v1-lod0` 標為 `test_only: true`，正式模式（不加 `--allow-test-assets`）會對以該測試件為底的變異額外回報 `ERR_TEST_ONLY_ASSET`；因此本分支的 `neg-01`–`neg-16` 皆已改以正式資產 `act1-prop-clay_pot-v1-lod0` 為基底。若 `t1.py` 仍以 CC BY 測試件為底跑變異，請在呼叫時加上 `--allow-test-assets` 或改以 `act1-prop-clay_pot-v1-lod0` 為基底。

## 3. 仍待驗證事項

1. 外部候選 Sketchfab 頁面授權與作者、兩筆史料 PDF 原文細部佐證（沿用先前紀錄）。
2. 離線 `attribution-preview.html` 於桌機瀏覽器實開與手機真機（iOS Safari / Android Chrome）操作紀錄。
3. Khronos 官方 `gltf-validator` 交叉驗證（本機無預裝且新增預算 NT$0）。
