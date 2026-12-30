# 河岸茅草屋與草寮來源、權利與史料查核紀錄（BK-11）

**Ticket ID**：BK-11 · **GitHub Issue**：[#12](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/12)<br>
**Parent Spec**：[BKG-3D｜《艋舺三百年》四幕半寫實視覺與行動探索升級](../02-spec.md) · [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)<br>
**核查日期**：2026-12-28 · **工作基底**：`bundle-d-astra @ 3327d02fe9b79e97c86f14f58f2b87aeec42a0bc`<br>
**本票涵蓋資產**：
- `act1-structure-thatched-hut-v1`（詞卡 `act1-thatched-hut`｜茅草屋 / thatched hut / 茅葺き小屋）
- `act1-structure-straw-shed-v1`（詞卡 `act1-straw-shed`｜草寮 / straw shed / 藁小屋）
- 4 棟河岸背景複本（`act1-bg-shelter-1`～`4`，均為 `interactive: false`、`cardId: null`，不計分）

> **取證定位**：本文供 `provenance` 稽核與 G2 審查對照；以下所列數值與 SHA-256 已與實際發布之 `assets/shelters/manifest.json`（腳本 `pipeline/shelters/shelters.py` SHA-256 `bbdeb35a7f2c50904c9bdf61b106bb3c05760ba19f217d290d30e86c7baa1d14`）逐欄同步核對，並通過雙次乾淨重建位元組一致（C3）與 Khronos `gltf-validator` 零錯誤零警告檢驗。
>
> **支援 Blender 版本範圍**：**Blender 4.0 – 4.5 LTS**（`shelters.py` 透過 `bpy.ops.export_scene.gltf.get_rna_type().properties` 動態相容 4.0–4.1 `export_colors=False` 與 4.2–4.5 / 5.x `export_vertex_color='NONE'`）。**已發布 GLB 基準鎖定版本為 Blender 4.0.2**（同版雙建與已發布資產位元組 100% 一致；跨版本執行時雙次重建位元組一致並驗證結構、包圍盒、清空區與格式等價，如需以其他版本鎖定發布則重跑 `node pipeline/shelters/build.mjs`）。
>
> **跨版本／跨平台貼圖比對原則（不鎖定 `sharp`／Blender 版本）**：已發布 `assets/shelters/` 資產維持不變。`tests/bundle-e/shelters-asset.mjs` 於同機雙次乾淨重建仍要求全 12 檔 SHA-256 100% 位元組一致（C3）；但跨版本／跨平台比對已發布貼圖時，因 64 色調色盤 PNG 量化在跨作業系統／`libvips`／`libimagequant`／`sharp` 版本下輸出位元組可能不同，改採**視覺等價判定**：尺寸完全相同（`512×512`）、R/G/B 平均色差 `≤ 3.0`、標準差差 `≤ 3.0`、色彩分布 1D Wasserstein-1 (CDF L1) 距離 `≤ 4.0`、63-bit 2D-DCT pHash 漢明距離 `≤ 6`。

---

## 一、零素材費、權利鏈與商用資格（B1–B3）

| 查核項目 | 核定內容 |
|---|---|
| 資產來源 | 同庫專案自製共用參數化模組：`pipeline/shelters/source.json`、`pipeline/shelters/shelters.py`（SHA-256 `bbdeb35a7f2c50904c9bdf61b106bb3c05760ba19f217d290d30e86c7baa1d14`）、`pipeline/shelters/build.mjs` |
| 作者署名 | `Three-Hundred-Years-of-Bangka Project Contributors (agy / shelters-modeler)` |
| 授權分類 | `SELF-OWNED-PROJECT`（版本 `internal-v1`，條款對照 `docs/bangka-3d/02-spec.md#b-零素材費與商用資格`） |
| 新增採購與服務成本 | **NT$0**（無付費模型、無付費 API、無試用訂閱、無付費字型或貼圖外掛） |
| B2 六項條款確認 | `commercial_use: true`、`derivatives_allowed: true`、`public_web_redistribution: true`、`embedded_materials_and_fonts_cleared: true`、`ai_assisted_processing_allowed: true`、`platform_terms_compatible: true` |
| 幾何與貼圖來源 | 幾何以固定隨機種子於本機 Blender 4.0–4.5 LTS（基準鎖定 4.0.2，RNA 動態相容 4.2+/5.x）程序化生成；3 組材質（`thatch`、`timber`、`plaster_rope`）貼圖（`thatch.png`、`timber.png`、`plaster-rope.png`，皆 `512×512` sRGB PNG）由本機 `sharp` 以程序像素函數合成，無任何第三方影像或掃描照片貼圖 |
| 本地加工與驗證工具鏈 | Blender 4.0–4.5 LTS（基準 4.0.2；相容 4.2+/5.x）、`sharp`、`@gltf-transform/core`、`@gltf-transform/functions`、`meshoptimizer`、Khronos `gltf-validator`（皆為本機離線加工與格式檢驗，未引入外部資產權利或線上生成服務） |
| 隔離測試件（Fixture） | `thatched-hut.fixture.glb` 與 `straw-shed.fixture.glb` 由同源自製父件（`*.parent.glb`）做幾何變換加工供隔離管線演練，未引入任何外部第三方模型 |
| 回退替代資產 | 茅草屋：`bank() / act1-thatched-hut`；草寮：`bank() / act1-straw-shed`（既有 `index.html` 內建程序幾何） |

### 已鎖定發布產物與檔案摘要（同步自 `assets/shelters/manifest.json`）

#### 1. 程序 sRGB 貼圖（共用 3 組材質，皆 ≤ 512×512）

| 檔名 | 解析度 | 位元組（bytes） | SHA-256 |
|---|---|---:|---|
| `assets/shelters/thatch.png` | `512×512` | `195,444` | `ecc32e2463fa1fe1b0b349c1bef0018132a68840c6a14a937083ed6fde22c95d` |
| `assets/shelters/timber.png` | `512×512` | `154,535` | `b6ff7affa3e5312904c24b138221f2434692cb297d30be1b564f660dc9b6cd22` |
| `assets/shelters/plaster-rope.png` | `512×512` | `130,724` | `71f43642556fff61974127eda009d12f369dd24638a3f3b042b9e52514cd928c` |

> 上表 SHA-256 為已鎖定發布資產之磁碟雜湊（資產本身未更動）；跨版本／跨平台驗證不鎖 `sharp`／Blender 版本，改以上述視覺等價門檻判定（尺寸 `512×512`、平均色差 `≤ 3.0`、標準差差 `≤ 3.0`、色彩分布 EMD `≤ 4.0`、pHash 漢明距離 `≤ 6`）。

#### 2. GLB 產物、面數、尺寸與 SHA-256 鎖定（Khronos Validator 均為 0 Errors / 0 Warnings）

| 資產與變體 | 檔案 | 三角形數 | 材質數 | 位元組（bytes） | 包圍盒尺寸 `[W × H × D]`（`minY = 0`） | SHA-256 |
|---|---|---:|---:|---:|---|---|
| 茅草屋 (`act1-structure-thatched-hut-v1`) | `thatched-hut.high.glb` | `7,636` | `3` | `994,716` | `6.32 × 4.8402 × 5.3391 m`（`min [-3.1600, 0, -2.6652]` / `max [3.1600, 4.8402, 2.6740]`） | `f6e2edb78df38560e82c780ba5e7a8aeec9f69f84dc8356c72d64e0c331a99c0` |
| 茅草屋 (`act1-structure-thatched-hut-v1`) | `thatched-hut.low.glb` | `4,150`（`-45.7%`） | `3` | `881,980` | 同上 | `b92c6d124fcc646d322510a59e1ec768dc53503f14d4c0cdca6610b1aa454982` |
| 茅草屋（父件／隔離測試件） | `thatched-hut.parent.glb` / `fixture.glb` | `7,636` | `3` | `515,932` / `996,768` | 父件／測試件 | `9d67ada4aba68ddd8edb89d2d8641d248a420f4a8d98121eb795ea4794168925` / `e1828c57288ec9bbeb3332305dbd486e25de6ef4c26a615410eaab7cd6616bdc` |
| 草寮 (`act1-structure-straw-shed-v1`) | `straw-shed.high.glb` | `7,856` | `3` | `1,009,852` | `6.32 × 4.8402 × 5.3420 m`（`min [-3.1600, 0, -2.6754]` / `max [3.1600, 4.8402, 2.6665]`） | `4cf5d8d288cb912284ac19f5ef48da8430d57069b625d28e1daca3f53d19853c` |
| 草寮 (`act1-structure-straw-shed-v1`) | `straw-shed.low.glb` | `4,119`（`-47.6%`） | `3` | `878,996` | 同上 | `a814bfb14267a3606ed90154b7a744324d72856fb2a816a19d8aad7290009845` |
| 草寮（父件／隔離測試件） | `straw-shed.parent.glb` / `fixture.glb` | `7,856` | `3` | `530,304` / `1,011,140` | 父件／測試件 | `9b8707570ed0200020631cf65089d65b0a64999addbf25189ff4732a9b319939` / `48bcb4a98a08c81ab47f6c8e76c84496cac1bc32215b2f2a88e0b005bf81af7e` |

- **E1 低階單件預算檢核**：兩變體皆遠低於上限（`≤ 12,000 tris`、`≤ 3 mats`、`≤ 512 px`、`≤ 4,000,000 B`），且 `low.glb` 減面幅度達 `45.7%` 與 `47.6%`，並於高低兩階均保留茅草屋門框淨寬 `1.32 m × 高 2.08 m` 及草寮中央開放區 `x ∈ [-1.6, 1.6], z ∈ [-1.0, 1.8]` 零阻擋頂點。

### 外部候選查核與排除紀錄（內部稽核留存，不進公開署名）

依 `docs/bangka-3d/01-audit.md` 前期勘查與 B1／B2 原則，曾檢視外部免費索引候選：

| 候選作品／作者 | 來源索引 | 處置結果 | 原因說明 |
|---|---|---|---|
| *Thatched Hut* (`stealth86`) | `https://sketchfab.com/3d-models/thatched-hut-bbd820f6e49041b490eb08ac97abfda8` | **排除（未下載、未進發布包）** | 公開索引約 161.1k 三角形遠超低階單件預算（12k），未確認完整授權條款鏈、貼圖權利與臺灣河岸地域構造，依 B1／B2 不得放行；改由專案自製共用草束屋面參數化模組替代。 |

> 公開署名清單（見 `src/bundle-e/shelters-module.mjs` `getBundleEAttributions()`）僅由實際發布資產產生，絕不包含未核准或已排除之外部候選。

---

## 二、建築與生活用途史料查核（A3）——明確區分「史實／推定／示意」

本模組之證據等級判定為 **「推定」**（`evidence_level: "推定"`、`depicted_era_range: [1700, 1735]`、`disclosed_before_interaction: true`）。以下依 `02-spec.md` A3 明確區分三層證據界線，避免將教學設計誤作為實測考古復原：

### 1. 史實（有據）

| 參考資料 | 作者／機構與年份 | 引用權界線 | 可支持之細節 | 不能支持之細節 |
|---|---|---|---|---|
| [艋舺龍山寺保存計畫說明書（頁 20）](https://data.boch.gov.tw/upload/file/2022-08-11/e30ed413-5d09-494a-85a6-6fafb54cd620/艋舺龍山寺保存計畫說明書.pdf#page=20)（轉引自 `docs/bangka-3d/01-audit.md`） | 文化部文化資產局／臺北市政府（2022） | 政府公開檔案（僅限史料文字引述與脈絡判讀，不含無權照片貼圖） | 支持 18 世紀初淡水河岸艋舺一帶存在渡口交易、舟楫往來與早期聚落脈絡。 | 不能支持本場景中任何特定茅草屋或草寮之確切平面尺寸、開間柱距、屋頂坡度、門窗尺寸、牆體編法或河岸座標配置。 |

### 2. 推定（教學情境推論，須於接觸前揭露）

- **`index.html` 既有詞卡小記與 `02-spec.md` D1 均屬教學推定**：
  - 既有 `index.html`（L124）詞卡保留文字 *「Ketagalan indigenous families lived here before the town grew.」*（茅草屋）與 *「Early Han immigrants lived in sheds like this.」*（草寮），以及 `02-spec.md` D1 所載 18 世紀初河岸「草屋留修補痕」與住居／遮棚對照構想，皆為**課堂單字對照之教學推定**。
  - 依 `01-audit.md` 設計限制，**不可將此對照過度簡化為對凱達格蘭族或早期漢人聚落建築型制的一概而論**；實際歷史上平埔原住民族（含凱達格蘭族群）與早期漢人拓墾者在潮濕多雨河岸皆可能依氣候、用途與可及植材（竹、木、茅草、泥土、藤／麻繩）搭建多樣化居所與工寮，且目前並無艋舺渡口該點位 1700–1735 年間之建築實測圖。
- **結構與開口對照之教學推定**：
  - **茅草屋（`thatched-hut`）**：採四面封閉編竹泥牆（wattle-and-daub）、正面木框門洞與微開木板門扇、側面遮簷竹柵窗，以及分層修補感茅草坡屋頂與繩結綁紮，用以向學生呈現「可供起居遮風避雨之封閉式住居」構造特徵。
  - **草寮（`straw-shed`）**：沿用同一共用木竹屋架與茅草屋面系統，但正面與兩側開放、僅保留背面編竹擋風屏與柱架斜撐，用以讓學生從建築開口與通透視線一眼辨識「臨時遮蔭、理貨、修補漁具或歇腳之開放式勞作遮棚」。

### 3. 示意（場景配置、尺度與生活痕跡）

- **河岸座標與數量**：2 棟可探索建築（茅草屋 `[-12.4, 0, 0.1]`、草寮 `[11.7, 0, 2.6]`）及 4 棟背景複本（`[-13, 0, 12]`、`[5, 0, 20]`、`[12, 0, 16]`、`[-5, 0, 23]`）沿用既有 `index.html` `bank()` 空間構圖，屬空間濃縮示意。
- **尺度與比例校核**：以 1.7 m 人物身高與現行 2.15 m 視高校核，寬約 5.4–6.8 m、深約 4.4–5.4 m、高約 4.5–5.6 m，正面門框淨寬 ≥ 1.20 m、高 ≥ 1.95 m，屬兼顧行動探索可達性與視覺比例之教學示意尺度。
- **生活痕跡細節**：茅草屋簷下柴火堆、捲席長凳、儲水小缸／踏石，以及草寮內側靠邊木工作臺、竹篩、盤捲麻繩與斜倚備用竹竿，皆為強化「住居 vs. 勞作遮棚」辨識度之情境示意道具，**不作特定出土遺物之實證宣稱**。
- **去現代化檢核（BK-11 AC#1）**：全模組明確排除玻璃窗、現代金屬五金／浪板、水泥地坪、機製紅瓦、招牌字樣或現代電氣設備。

---

## 三、史料證據禁用紅線與接觸前揭露

1. **禁止把概念圖、3D 渲染圖或 AI 生成畫面當作歷史證據**（`02-spec.md` A3）。本模組程序化腳本與預覽截圖僅為教學視覺與軟體測試證據，不得於課程說明或公開文件中宣稱為 18 世紀初艋舺原貌復原。
2. **接觸前可辨識**：正式版與輕量版之說明面板（`#help`）及詞卡脈絡均明確揭露第一幕場景為「18 世紀初教學推定與空間濃縮」，並保留既有 `DATA.cards` 詞卡三語內容不任意篡改（F1）。
3. **本紀錄為 Bundle E 主責來源自查**；正式合併至主線與對外發布前，仍保留獨立審查（`reviewer`）與 `index.html` 整合後之 G2 完整驗收程序。
