# BK-38 清代台灣低多邊形人物資產來源、權利與史料查核紀錄

**Ticket ID**：BK-38（美術升級人物資產）  
**Parent Spec**：[BKG-3D｜《艋舺三百年》四幕半寫實視覺與行動探索升級](../02-spec.md) · [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)  
**核查日期**：2026-12-30 · **工作基底**：`f521fbbf6973e72d1fbe0fd61d6b93866f3abc7d`  
**分支**：`bk-38-characters-agy`  
**涵蓋角色（均為背景氛圍角色，不計分、不擋辨物）**：
- `shared-character-porter-v1`（挑夫 / porter）
- `act1-character-fisherman-v1`（漁夫 / fisherman）
- `act2-character-pilgrim-v1`（香客 / pilgrim）
- `act3-character-merchant-v1`（商人 / merchant）

> **環境與驗證說明**：本容器未安裝 Blender，且 `scripts/verify-tool-evidence.mjs` 現行票號正則僅接受 `BK-01`–`BK-37`。比照 BK-03 純 Node.js 建構先例，BK-38 採確定性純 Node.js 程序管線（`@gltf-transform/core` 4.5.1、`@gltf-transform/functions` 4.5.1、`meshoptimizer` 1.3.0、`sharp` 0.35.6、`gltf-validator` 2.0.0-dev.3.10），無 Blender 版本序列化漂移，並保留全部 16 顆 GLB 與 7 張貼圖的雙建位元組一致（C3）與貼圖視覺等價門檻驗證。

---

## 一、零素材費、權利鏈與商用資格（B1–B3）

| 查核項目 | 核定內容 |
|---|---|
| 資產來源 | 專案自製參數化程式：`pipeline/characters/source.json`、`pipeline/characters/geometry.mjs`（LF SHA-256 `d429aa8487077825e9b58d388e0e4ea2fd64eb5924787e923002145700fe2b98`）、`pipeline/characters/build.mjs` |
| 作者署名 | `Three-Hundred-Years-of-Bangka Project Contributors (agy / BK-38)` |
| 授權分類 | `SELF-OWNED-PROJECT`（版本 `internal-v1`，條款見 `docs/bangka-3d/02-spec.md#b-零素材費與商用資格`） |
| 新增採購與服務成本 | **NT$0**（無付費模型、無第三方貼圖、無外部字型、無付費 API 或試用訂閱） |
| B2 六項條款確認 | `commercial_use: true`、`derivatives_allowed: true`、`public_web_redistribution: true`、`embedded_materials_and_fonts_cleared: true`、`ai_assisted_processing_allowed: true`、`platform_terms_compatible: true` |
| 退件外部候選 | 無（全數自製，公開署名零外部未授權或退件候選） |
| 互動與回退 | 全角色 `interactive: false`、`card: null`、`scoring: false`、`ignorePick: true`；簡模／離線／故障回退為省略裝飾人物（`none (ambient character omitted in simple/fallback mode)`） |

### 1. 程序生成貼圖清冊（皆 `256×256` sRGB PNG，≤ 512 px 上限）

| 檔名 | 解析度 | 位元組（B） | SHA-256 |
|---|---|---:|---|
| `assets/characters/skin-hair.png` | `256×256` | `21,416` | `50815dd602519748b73b39b8fbe570d36130d9d9f57e759ad063757efec6dbd2` |
| `assets/characters/cloth-porter.png` | `256×256` | `61,989` | `d20e1506b1be8f4c2e83c614e82f9c20d4d48c64f78132702190a2203682d154` |
| `assets/characters/cloth-fisherman.png` | `256×256` | `61,618` | `d9e1f1a9865fe06de3c4f1343737221ceaa3028a40e7f772ff74a44a2bd04fc4` |
| `assets/characters/cloth-pilgrim.png` | `256×256` | `61,583` | `04b9f6c8016ffc4c9453f81f7cb777f615883d6ba0155137fd8a9d309742d307` |
| `assets/characters/cloth-merchant.png` | `256×256` | `61,491` | `15fcfb93c815a56da5bf5b037dde13cd60f0b3f584b745ca9741eaf9a2ae26b1` |
| `assets/characters/bamboo-wood.png` | `256×256` | `65,269` | `e288d5d4887da709b4ea1885a5e3b8315c95454c2646d1bc0ca58deaf4d161b7` |
| `assets/characters/incense-wood.png` | `256×256` | `49,346` | `b9053986daa47885cdbe27fd6ed0cd1cd59cc19a6137cfef39fa47fe43557a66` |

- **跨平台貼圖視覺等價門檻**（沿用包 E `tests/bundle-e/shelters-asset.mjs` 準則）：尺寸相同 `256×256`、R/G/B 平均色差 `≤ 3.0`、標準差差 `≤ 3.0`、色彩分布 1D Wasserstein-1 (CDF L1) 距離 `≤ 4.0`、63-bit 2D-DCT pHash 漢明距離 `≤ 6`；已於 `tests/characters/characters-asset.mjs` Section 0c 通過正反例自測。

### 2. 16 顆 GLB 產物與 SHA-256 鎖定（Khronos Validator 全數 `0 errors / 0 warnings`）

| 角色 (`asset_id`) | 層級 | 三角形數 | 材質數 | 位元組（B） | 實測尺寸 `[W, H, D]` (m) | 動畫 (`idle`) | SHA-256 |
|---|---|---:|---:|---:|---|---|---|
| 挑夫 (`shared-character-porter-v1`) | `parent` | `2,996` | `3` | `124,284` | — | `4.0 s / 5 ch` | `dd061c0cd271f2ffe0eaa3bb46a42a71e28a24aa5c3737a52c340c394754242e` |
| 挑夫 | `fixture` | `2,996` | `3` | `273,604` | — | `4.0 s / 5 ch` | `ff3d74ef45f771f6ce16f5edb9d2f3292a1faaa402a6b31d3f95d32ddccfb4e2` |
| 挑夫 | `high` | `2,996` | `3` | `268,680` | `[0.728, 1.689, 1.870]` | `4.0 s / 5 ch` | `781e84c9b72329c44d57bc179ced5b2aed287870bae4d96973d6bf3cdbfcd1d3` |
| 挑夫 | `low` | `1,568` (`-47.7%`) | `3` | `226,716` | 同上 (`minY = 0`) | `4.0 s / 5 ch` | `793f21ff55ce413c106eaff9345a0920ba76886fb3579f19f9bd03a6d9d12e6c` |
| 漁夫 (`act1-character-fisherman-v1`) | `parent` | `2,872` | `3` | `117,476` | — | `4.4 s / 4 ch` | `84f2dea64f71491d53bb382c4c83bba4b746a27f8694a4c981f1ec832db06fd2` |
| 漁夫 | `fixture` | `2,872` | `3` | `266,432` | — | `4.4 s / 4 ch` | `12fe79623f9589ff2dc27845b5f224924c45177c2126408dc17831b05c1dccc5` |
| 漁夫 | `high` | `2,872` | `3` | `261,588` | `[0.680, 1.664, 0.720]` | `4.4 s / 4 ch` | `f09be7491fd037d10de90a297a323aeeb5dc4a665914d4fadf70782ed49b0f95` |
| 漁夫 | `low` | `1,604` (`-44.2%`) | `3` | `226,320` | 同上 (`minY = 0`) | `4.4 s / 4 ch` | `9c4bd15268b60ca488e1b947c591e5741fdf1a4657eef19194e95c61942d9b11` |
| 香客 (`act2-character-pilgrim-v1`) | `parent` | `2,280` | `3` | `90,636` | — | `4.8 s / 3 ch` | `c5f581dfb50548482028ea490693a469ac3825c90c3bc0ae519bf4a2905de3db` |
| 香客 | `fixture` | `2,280` | `3` | `223,636` | — | `4.8 s / 3 ch` | `ba773486347b2b9e1979782bab13ff759fb9fe0518883a8933eaf1970d268f47` |
| 香客 | `high` | `2,280` | `3` | `218,568` | `[0.524, 1.626, 0.580]` | `4.8 s / 3 ch` | `4ce77e35b529172fa648cb0496f0ebd2b8750a131721a709729501573d336d56` |
| 香客 | `low` | `1,175` (`-48.5%`) | `3` | `186,948` | 同上 (`minY = 0`) | `4.8 s / 3 ch` | `cac945b934c809465391a36688e99a72e8aadf3be7d831b9e0727f3f39e711db` |
| 商人 (`act3-character-merchant-v1`) | `parent` | `2,372` | `3` | `101,400` | — | `5.0 s / 4 ch` | `d383b7086aad0562a210e3c31eb5e467abd518ac19bd86ac284e5000c6ba3863` |
| 商人 | `fixture` | `2,372` | `3` | `234,312` | — | `5.0 s / 4 ch` | `18b044accf939a9fde29e4fb132f72f1ae04a5ba3b8fed7abcb95caa6fbc4971` |
| 商人 | `high` | `2,372` | `3` | `229,180` | `[0.725, 1.666, 0.672]` | `5.0 s / 4 ch` | `b3dcf22701db700553044b7001d6032dc2f1b569fbca717c372daee44e50746a` |
| 商人 | `low` | `1,299` (`-45.2%`) | `3` | `200,368` | 同上 (`minY = 0`) | `5.0 s / 4 ch` | `a4cf9d074f84f94d912c58cdafbf788aa74e6f09abd9c36bc1cdbfed046b4c10` |

- **E1 低階單件上限檢核**：全數遠低於 `≤ 12,000 tris`、`≤ 3 mats`、`≤ 512 px`、`≤ 4,000,000 B`；全部 4 位人物 `low` 減面幅度介於 `44.2%–48.5%`，且檔案位元組皆小於對應 `high`。

---

## 二、史料查核（A3）——明確區分「史實／推定／示意」

四位人物證據等級均標示為 **「推定」**（`period: "Qing Taiwan 1700s-1800s (inferred)"`），以下逐角列出史實脈絡、推定項目與示意邊界：

| 角色 | 史實（有據背景脈絡） | 推定（教學服飾與器物推定） | 示意（美術表現與場景站位） |
|---|---|---|---|
| **挑夫 (`porter`)** | 18–19 世紀艋舺淡水河岸碼頭與商街仰賴人力肩挑貨物接駁運輸（對應第一幕扁擔與第三幕商街敘事）。 | 粗藍染麻布對襟短衫、挽袖、短褲、草鞋、圓錐竹編斗笠與腦後辮髮，肩挑弧形竹扁擔吊掛雙竹簍。 | 第一幕 `[7.0, 0, 1.5]` 站位（及選配第三幕 `[-4.4, 0, -9.2]`）、貨包簡化色塊、低多邊形五官與 4.0 秒微晃動作。 |
| **漁夫 (`fisherman`)** | 18 世紀初艋舺淡水河系具備漁撈、渡河與交易聚落機能；第一幕課程並明示原住民族（凱達格蘭族）與早期漢人並存。 | 漢人漁夫靛藍右衽大襟短打、捲褲管、麻繩腰帶、寬簷竹編斗笠、辮髮、捲收麻繩漁網與竹編魚簍；**明確不代表全體河岸居民**（保留原住民族水域活動脈絡）。 | 第一幕 `[-5.65, 0, -1.55]` 站位（鄰近曬網架左側不擋網孔）、漁網捲束簡化造型與 4.4 秒檢視動作。 |
| **香客 (`pilgrim`)** | 艋舺龍山寺於 **1738 年動工、1740 年正殿落成**，為地方居民集資興建之信仰中心，廟埕具備持香祭拜活動；「香火袋夜光」屬傳說敘事。 | 素色灰藍右衽大襟長衫、黑色瓜皮帽、辮髮、布鞋，雙手合持三炷線香於胸前致敬；不主張當時全體信眾皆著同款服飾。 | 第二幕廟埕西側 `[-4.85, 0, -0.25]` 站位（避開香火袋視線與供桌／籤筒）、線香朱紅簡化色塊與 4.8 秒欠身動作。 |
| **商人 (`merchant`)** | 19 世紀剝皮寮為艋舺商街街區，以茶葉、米糧貿易與街屋店舖（前店後宅）為核心，店家日常以算盤與帳冊計價。 | 米駝色長衫外罩深棗褐對襟馬褂、盤扣立領、黑緞瓜皮帽與辮髮，手持木框算盤與線裝帳冊；排除日治洋裝與現代元素。 | 第三幕街巷西側茶行前 `[-3.95, 0, -2.60]` 站位（避開中央轎子軌道與水井）、簡化算盤珠色塊與 5.0 秒張望動作。 |

### 參考依據與禁止聲明
- 同期與脈絡背景參考專案既有查核：[艋舺龍山寺保存計畫說明書（文化部文化資產局／臺北市政府，2022）](https://data.boch.gov.tw/upload/file/2022-08-11/e30ed413-5d09-494a-85a6-6fafb54cd620/艋舺龍山寺保存計畫說明書.pdf#page=20)、`docs/bangka-3d/01-audit.md`、`docs/bangka-3d/02-spec.md`。
- 本專案程序生成之渲染圖、隔離預覽截圖（`docs/bangka-3d/characters/views/*.jpg`）均屬**教學視覺示意，絕不得充當歷史證據（A3）**。
- 正式 `index.html` 整合、獨立審查與真機實測均尚未完成，不得視為全站放行。
