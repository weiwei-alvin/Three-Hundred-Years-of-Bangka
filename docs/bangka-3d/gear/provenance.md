# 河岸漁網、陶罐與扁擔來源、權利與史料查核紀錄（BK-12）

**Ticket ID**：BK-12 · **GitHub Issue**：[#13](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/13)<br>
**Parent Spec**：[BKG-3D｜《艋舺三百年》四幕半寫實視覺與行動探索升級](../02-spec.md) · [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)<br>
**核查日期**：2026-12-28 · **工作基底**：`bundle-d-astra @ 3327d02fe9b79e97c86f14f58f2b87aeec42a0bc`<br>
**本票涵蓋資產**：
- `act1-prop-fishing_net-v1`（詞卡 `act1-fishing-net`｜漁網 / fishing net / 漁網）——本票專案自製
- `act1-prop-clay_pot-v1-lod0`（詞卡 `act1-clay-pot`｜陶罐 / clay pot / 土器）——**原樣沿用 BK-03 (#4) 既有核准 GLB，未重製、未修改**
- `act1-prop-carrying_pole-v1`（詞卡 `act1-carrying-pole`｜扁擔 / carrying pole / 天秤棒）——本票專案自製

> **取證定位**：以下漁網與扁擔之三角形數、材質數、貼圖解析度、位元組與 SHA-256 已與實際發布之 `assets/gear/manifest.json`（腳本 `pipeline/gear/gear.py` seed `312`，SHA-256 `e79951cc04cf5a13d65fae898f3362d3457557916a29fdfafd7370fab298b851`）逐欄核對，並通過雙次乾淨重建位元組一致（C3）與 Khronos `gltf-validator` 零錯誤零警告檢驗；陶罐之不可變鎖定資料直接繼承自 `pipeline/release/current/scene-manifest.json` 與 `pipeline/release/current/attribution.json`。
>
> **支援 Blender 版本範圍**：**Blender 4.0 – 4.5 LTS**（`gear.py` 透過 `bpy.ops.export_scene.gltf.get_rna_type().properties` 動態相容 4.0–4.1 `export_colors=False` 與 4.2–4.5 / 5.x `export_vertex_color='NONE'`）。**已發布 GLB 基準鎖定版本為 Blender 4.0.2**（同版雙建與已發布 14 檔包含 `carrying-pole.fixture.glb` 位元組 100% 一致；跨版本執行時 `io_scene_gltf2` 序列化位元組可能不同，測試改以雙次重建位元組一致並驗證結構、網孔、中空桶體、包圍盒與格式等價，如需以其他版本鎖定發布則重跑 `node pipeline/gear/build.mjs`）。

---

## 一、零素材費、權利鏈與商用資格（B1–B3）

### 1. 本票自製資產（漁網與扁擔）

| 查核項目 | 核定內容 |
|---|---|
| 資產來源 | 同庫專案自製參數化模組：`pipeline/gear/source.json`、`pipeline/gear/gear.py`（seed `312`，SHA-256 `e79951cc04cf5a13d65fae898f3362d3457557916a29fdfafd7370fab298b851`）、`pipeline/gear/build.mjs` |
| 作者署名 | `Three-Hundred-Years-of-Bangka Project Contributors (agy / gear-modeler)` |
| 授權分類 | `SELF-OWNED-PROJECT`（版本 `internal-v1`，條款對照 `docs/bangka-3d/02-spec.md#b-零素材費與商用資格`） |
| 新增採購與服務成本 | **NT$0**（無付費模型、無第三方付費貼圖、無外部字型、無付費 API 或試用訂閱） |
| B2 六項條款確認 | `commercial_use: true`、`derivatives_allowed: true`、`public_web_redistribution: true`、`embedded_materials_and_fonts_cleared: true`、`ai_assisted_processing_allowed: true`、`platform_terms_compatible: true` |
| 幾何與材質來源 | 以固定種子 `seed = 312` 於本機 Blender 4.0–4.5 LTS（基準鎖定 4.0.2，RNA 動態相容 4.2+/5.x）程序化建構：漁網採真實離散繩線與繩結（開放網孔 60/60 貫通，無整片貼圖平面），扁擔採竹節扁擔、麻繩吊索與中空凹陷雙木桶；5 張程序 sRGB 貼圖（皆 `≤ 256×256`）由本機 `sharp` 生成，無外站 URI |
| 本地加工與驗證工具鏈 | Blender 4.0–4.5 LTS（基準 4.0.2；相容 4.2+/5.x）、`sharp`、`@gltf-transform/core`、`@gltf-transform/functions`、`meshoptimizer`、Khronos `gltf-validator` |
| 隔離測試件（Fixture） | `fishing-net.fixture.glb` 與 `carrying-pole.fixture.glb` 由同源自製父件（`*.parent.glb`）變換加工，未引入外部權利 |
| 回退替代資產 | 漁網：`bank() / act1-fishing-net`；扁擔：`bank() / act1-carrying-pole` |

#### 本票自製程序貼圖清單（皆 ≤ 256 px sRGB PNG）

| 檔名 | 解析度 | 位元組（bytes） | SHA-256 |
|---|---|---:|---|
| `assets/gear/wood-bark.png` | `256×256` | `77,245` | `a382dbbfe18081a40de40f138729d385631c38bf31c9b318a132bbbf704ce43e` |
| `assets/gear/hemp-twine.png` | `256×128` | `2,636` | `2573519ddf2e2998dd812a5d3ced8b18475199ce0e490378b80ebd819061aeea` |
| `assets/gear/rope-knot.png` | `256×128` | `2,524` | `192d78421ea39abdc9abc960c48c5128a39b8d65d648a203e2c6f953e7220735` |
| `assets/gear/bamboo.png` | `256×128` | `2,458` | `c54b3c71ca2704d92c2cbb63faed282c40150e294b56c050c2e3495c3cfc359d` |
| `assets/gear/bucket-stave.png` | `256×256` | `59,052` | `7658ad55833eb5a33af1db9ef1d3d6be8da2d2c7cf9ac866cf4fd02e134cd259` |

#### 本票自製 GLB 產物、面數、邊界與 SHA-256 鎖定（Khronos Validator 均為 0 Errors / 0 Warnings）

| 資產與詞卡 | 檔案 | 三角形數 | 材質數 | 位元組（bytes） | 局部包圍盒（`minY = 0`） | SHA-256 |
|---|---|---:|---:|---:|---|---|
| 漁網 (`act1-prop-fishing_net-v1`) | `fishing-net.high.glb` | `6,740` | `3`（`timber`, `twine`, `rope_knot`） | `302,368` | `min [-1.4844, 0, -0.4212]` / `max [1.4869, 2.5070, 0.1732]` | `ef7bc76009065cedfd63dd8eafbebd5f58c45b8ce6a2347e3570edd622b50f3d` |
| 漁網 (`act1-prop-fishing_net-v1`) | `fishing-net.low.glb` | `2,828`（`-58.0%`） | `3` | `191,564` | `min [-1.4844, 0, -0.4212]` / `max [1.4869, 2.5070, 0.1707]` | `3f0499c51a8a6be87dabf1f51754d7249907b69369035572551a6de31aaae0eb` |
| 漁網（父件／隔離測試件） | `fishing-net.parent.glb` / `fixture.glb` | `6,740` | `3` | `219,816` / `302,376` | 父件／測試件 | `05e26ecfbfa8dee3fbbe5ce8311a453b35af03c3db6413852c1a6098a2e42450` / `b5ce8ef21bf3c6b0e7835fa25d9a87624e7e96767cefbe46f484a314a493836c` |
| 扁擔 (`act1-prop-carrying_pole-v1`) | `carrying-pole.high.glb` | `4,612` | `3`（`bamboo_pole`, `wood_bucket`, `rope_knot`） | `191,148` | `min [-1.5900, 0, -0.4226]` / `max [1.5900, 1.2655, 0.4226]` | `f8a0873db50560af754bda57595abef7c793b87670c26a578c9479372c047d1c` |
| 扁擔 (`act1-prop-carrying_pole-v1`) | `carrying-pole.low.glb` | `1,934`（`-58.1%`） | `3` | `124,928` | 同上 | `c2f950c70827fa3b7362045e141f961f289cca7e2ead7a869a7cc6e79ecdabf9` |
| 扁擔（父件／隔離測試件） | `carrying-pole.parent.glb` / `fixture.glb` | `4,612` | `3` | `126,960` / `191,152` | 父件／測試件 | `e5da9a0ca6447b7c20dda657ab2d15ada47ac8137b05c906e3e56117bc936d35` / `ebc3d5721b2a09ba70fa2df483b5ee4aab54c95601654573d0e1bbeb68b060b2` |

- **E1 低階單件預算檢核**：三物（含下方 BK-03 陶罐）全數遠低於單件上限（`≤ 12,000 tris`、`≤ 3 mats`、`≤ 512 px`、`≤ 4,000,000 B`）；漁網與扁擔 `low.glb` 減面幅度達 `58.0%` 與 `58.1%`，且漁網於高／低兩階均通過 60/60 內部網孔射線貫通驗證、扁擔雙木桶於高／低兩階均具中空凹陷內腔。

### 2. 原樣沿用 BK-03 (#4) 河岸陶罐組（不可變鎖定）

本票依 BK-12 AC#3（「陶罐與權利清單版本對應」）**原樣沿用** BK-03 已核准發布之陶罐 GLB，不重新建模、不重新打包，亦不改寫其權利與史料紀錄。以下欄位逐字對照 `pipeline/release/current/scene-manifest.json` 與 `pipeline/release/current/attribution.json`：

| 欄位 | 鎖定值（逐字繼承自 BK-03） |
|---|---|
| 資產識別碼（`asset_id`） | `act1-prop-clay_pot-v1-lod0` |
| 發布批次（`release_id`） | `bk03-qualified-selfmade-e66853c930b4`（前版 `bk03-substitute-procedural-153271a3f3fa`，基線 commit `165724ea394aa14d67501df61a4ba2aa7782e23b`） |
| 作品名稱（`work_title`） | 河岸陶罐組（自製 glTF 2.0 樣本包） |
| 檔案路徑 | `pipeline/release/current/assets/act1-prop-clay_pot-v1-lod0.glb`（發布包相對路徑 `assets/act1-prop-clay_pot-v1-lod0.glb`） |
| **SHA-256 鎖定值** | **`a610a703caa26e6836ab99ca6c176a3f34679cd845e75133e89ac2abfced7f59`** |
| 幾何與預算規格 | `1,344` 三角形、`1,470` 頂點、`3` 組 PBR metallicRoughness 材質、`76,240` bytes、0 張內嵌影像、0 筆外部 URI |
| 作者（`author`） | `Three-Hundred-Years-of-Bangka Project Contributors` |
| 授權與成本 | `SELF-OWNED-PROJECT`（`internal-v1`、`docs/bangka-3d/02-spec.md#b-零素材費與商用資格`），核查日 `2026-12-27`，新增成本 **NT$0**，6 項 B2 條款全數為 `true` |
| 權利與史料 ID | `rights-act1-clay_pot-v1` / `hist-act1-clay_pot-v1`（證據等級：`推定`，年代 `[1700, 1735]`，`disclosed_before_interaction: true`） |
| 改作紀錄（`modification_history`） | 母件 `act1-prop-clay_pot-v0-procedural`（版本 `165724ea394aa14d67501df61a4ba2aa7782e23b`），由 `BK-03 主責（Gemini）` 以 `node pipeline/lib/glb-builder.mjs` 重建三只陶罐群組，補齊 `NORMAL`、`TEXCOORD_0`、線性 RGB `COLOR_0` 與地面樞紐（`minY = 0`） |
| 保留聲明（`retained_notice`） | 自製樣本資產（由 `act1-prop-clay_pot-v0-procedural` 重建為索引化 glTF 2.0 檔案），可商用、改作與離線再散布。 |
| 回退替代資產 | `act1-prop-clay_pot-v0-procedural`（對應 `index.html` 既有 `pot()` 三只陶罐程序幾何） |

---

## 二、外部退件候選稽核紀錄（嚴禁進入公開署名清單！）

以下逐字引述 `pipeline/release/current/registry-audit.json` 所記錄之 BK-03 陶罐外部候選退件證據，供內部權利追溯與 `provenance` 取證：

| 稽核欄位 | 紀錄內容 |
|---|---|
| 候選資產 ID | `act1-prop-clay_pot_ext_tanitxr-v1-raw` |
| 作品名稱 | `Large clay pot (Tanit XR building kit)` |
| 作者 | `Patrick Molen (uploaded by Tanit XR / @TanitXR)` |
| 來源頁面 | `https://sketchfab.com/3d-models/large-clay-pot-tanit-xr-building-kit-4f9ec8b90be94c0491f2494fdb9f8061` |
| 授權標示 | `CC-BY-NC-SA` |
| **下載狀態** | **`downloaded: false`（未下載原檔！）** |
| 未下載原因 | 「於頁面條款檢查階段即因 CC BY-NC-SA 不可商用與地域年代不符退件，未下載原檔。」 |
| 審查決定與發布狀態 | `decision: "rejected"`、`included_in_release: false`（回退替代為 `act1-prop-clay_pot-v1-lod0`） |
| 阻擋錯誤碼摘要 | `ERR_STAGE_NOT_PUBLISHABLE`、`ERR_NON_COMMERCIAL_LICENSE`（禁止商用）、`ERR_SHARE_ALIKE_QUARANTINED`（SA 隔離）、`ERR_UNKNOWN_RIGHTS_CLAUSE`（5 項未確認欄位皆誠實留空 `null` 未虛報）、`ERR_HISTORICAL_INVALID`、`ERR_ANACHRONISM_UNMARKED`（年代 `[2026–2026]` 跨出第 1 幕 `[1700–1735]`） |

> **公開署名強制隔離規則（B3）**：
> - `pipeline/release/current/attribution.json` 與 `src/bundle-e/gear-module.mjs` 的 `getBundleEAttributions()` / `getBundleEAttributionManifest()` 均嚴格執行 `rejected_candidates_included: false`。
> - **絕不可將 Tanit XR、Patrick Molen 或 `CC-BY-NC-SA` 寫入網站 `#help` 說明視窗、輕量單檔署名區或任何公開署名輸出**，且已以 `tests/bundle-e/module-contract.test.mjs` 自動斷言鎖死防呆。

---

## 三、史料查核（A3）——明確區分「史實／推定／示意」

三件岸邊器物之證據等級均為 **「推定」**（`evidence_level: "推定"`、`depicted_era_range: [1700, 1735]`、`disclosed_before_interaction: true`），以下明確劃分史料依據邊界：

### 1. 史實（有據）與跨期背景對照

| 參考資料 | 作者／機構與年份 | 性質與引用權 | 支持的細節 | 不能支持的細節 |
|---|---|---|---|---|
| [艋舺龍山寺保存計畫說明書（頁 20）](https://data.boch.gov.tw/upload/file/2022-08-11/e30ed413-5d09-494a-85a6-6fafb54cd620/艋舺龍山寺保存計畫說明書.pdf#page=20) | 文化部文化資產局／臺北市政府（2022） | 同期文脈參考；政府公開檔案（限史料引用與文字判讀，不含無權照片貼圖） | 支持 18 世紀初淡水河岸存在交易碼頭與日常往來物資脈絡。 | 不能支持三件器物之確切尺寸、陶胎胎色與雙帶紋飾、曬網架形制、網目大小或三只陶罐並列位置。 |
| [盧泰康〈十七世紀前半西班牙人在北臺灣的陶瓷貿易〉](https://arthistory.tnnua.edu.tw/var/file/46/1046/img/770/119532063.pdf) | 盧泰康／國立臺南藝術大學藝術史學系（2013） | **跨期背景對照**（`cross_period_reference: true`，涵蓋 `1626–1642`）；學術公開論文（僅書目與文字論述引用，未擷取圖檔作貼圖） | 說明北臺灣早於 18 世紀即透過水路貿易流通裝盛物資之陶瓷容器。 | 年代早於第一幕約數十年且地點含雞籠，不能直接證明 18 世紀初艋舺河岸即使用同款西班牙運補陶甕。 |

### 2. 推定（日常勞動脈絡與兩說保留）

- **陶罐（`act1-clay-pot`）**：採 BK-03 原有卡片短註——「推定：18 世紀初淡水河岸交易碼頭脈絡下之日用／儲物陶罐示意，確切器型、紋飾與擺放數量非實測原貌。」保留文獻中「十七世紀以來北臺灣同時流通原住民陶器與外來輸入陶瓷」之並存脈絡，不單一武斷歸屬。
- **漁網（`act1-fishing-net`）**：對應第一幕詞卡「*The river fed the first settlement.*」之淡水河岸捕漁與曬網日常勞動脈絡；目前未見該點位 1700–1735 年間完整出土網具測繪，木竹曬網支架、麻繩編結與垂墜石墜屬天然纖維與河岸工藝之**教學推定**。
- **扁擔（`act1-carrying-pole`）**：對應第一幕詞卡「*Everything moved on shoulders before carts and cars.*」之河岸碼頭人力肩挑搬運脈絡；以弧形竹扁擔、雙端麻繩吊索與箍帶木桶表現人力挑運之結構原理，屬**教學推定**，非特定館藏單件測繪復原。

### 3. 示意（擺放配置、材質表現與去現代化）

- **岸邊近距離辨物路線配置**：三物依 `index.html` 既有座標置於河岸兩側（漁網 `[-3.35, 0, -1.17]`、陶罐 `[-2.16, 0.06, 4.62]`、扁擔 `[3.06, 0, 5.0]`），中間留出寬敞渡口動線，屬課堂教學空間示意。
- **材質區別與去現代化（BK-12 AC#1）**：三物透過 PBR 材質與微觀結構清楚區分「粗糙麻繩與繩結（漁網）」、「燒製陶土胎面與雙帶紋（陶罐）」及「竹節表皮、木桶板箍與麻繩吊索（扁擔）」，嚴格排除現代尼龍網、塑膠桶、烤漆金屬箍件或任何現代工廠標籤。
- **禁止偽史與 AI 畫面充當史證（A3）**：任何概念圖、本專案程序建模渲染截圖或 AI 輸出影像均**不得作為歷史證據**。本文為 Bundle E 來源自查紀錄，正式放行仍須經獨立審查與整合後實景驗收。
