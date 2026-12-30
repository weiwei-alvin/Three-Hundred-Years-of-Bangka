# BK-12 河岸漁網、陶罐與扁擔接入規格（供 GPT-6.3 Astra 整合 `index.html`）

**Ticket ID**：BK-12 · **GitHub Issue**：[#13](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/13)<br>
**目標基底**：`bundle-d-astra @ 3327d02fe9b79e97c86f14f58f2b87aeec42a0bc`<br>
**對應 ES 模組**：`src/bundle-e/gear-module.mjs`（純 ES Module，零外部相依，瀏覽器與 Node 共用）<br>
**對應資產清單**：`assets/gear/manifest.json`（支援 **Blender 4.0–4.5 LTS**，RNA 動態相容 4.2+ `export_vertex_color` / 5.x；已發布 GLB 基準版本 **4.0.2**）與 BK-03 `pipeline/release/current/scene-manifest.json`<br>
**回退基準**：`index.html` 既有 `bank()`（L809–847）

---

## 一、模組載入介面與 GLB 路徑（含 BK-03 陶罐原樣接軌）

GPT-6.3 Astra 可直接由 `src/bundle-e/gear-module.mjs` 匯入規格常數、BK-03 不可變鎖定物件、載入器、防誤觸拾取函式、LOD 切換與釋放函式：

```js
import {
  GEAR_SPECS,
  BK03_CLAY_POT_LOCK,
  GEAR_MANIFEST_URL,
  createBundleELoader,
  applyGearManifest,
  pickGearHit,
  selectBundleELod,
  disposeBundleEAsset,
  getBundleEAttributions,
} from './src/bundle-e/gear-module.mjs';
```

### 產物路徑與實測版本鎖定對照（同步自 `assets/gear/manifest.json`）

| 詞卡 ID | 資產來源 | `high` GLB（面數 / 位元組 / SHA-256 前 12 碼） | `low` GLB（面數 / 位元組 / SHA-256 前 12 碼） | 材質與貼圖 | 回退資產 |
|---|---|---|---|---|---|
| `act1-fishing-net` (`act1-prop-fishing_net-v1`) | BK-12 自製 | `assets/gear/fishing-net.high.glb`（`6,740 tris` / `302,368 B` / `ef7bc7600906`） | `assets/gear/fishing-net.low.glb`（`2,828 tris` / `191,564 B` / `3f0499c51a8a`） | `3 mats`（`timber`, `twine`, `rope_knot`；`wood-bark` `256×256`、`hemp-twine`/`rope-knot` `256×128`） | `bank() / act1-fishing-net` |
| `act1-clay-pot` (`act1-prop-clay_pot-v1-lod0`) | **原樣沿用 BK-03 (#4)** | `pipeline/release/current/assets/act1-prop-clay_pot-v1-lod0.glb`（`1,344 tris` / `76,240 B` / `a610a703caa2`） | 同左（共用單一低預算 GLB） | `3 mats`（線性頂點色 PBR，0 張貼圖） | `act1-prop-clay_pot-v0-procedural`（`bank() / pot()`） |
| `act1-carrying-pole` (`act1-prop-carrying_pole-v1`) | BK-12 自製 | `assets/gear/carrying-pole.high.glb`（`4,612 tris` / `191,148 B` / `f8a0873db505`） | `assets/gear/carrying-pole.low.glb`（`1,934 tris` / `124,928 B` / `c2f950c70827`） | `3 mats`（`bamboo_pole`, `wood_bucket`, `rope_knot`；`bucket-stave` `256×256`、`bamboo`/`rope-knot` `256×128`） | `bank() / act1-carrying-pole` |

- **運行期清單相容性**：`applyGearManifest()` 已原生相容最終 `assets/gear/manifest.json` 鍵名（`assets['fishing-net']`、`assets['carrying-pole']`、`assets['clay-pot']` 及 `high.file` / `low.file` / `sha256`），載入清單時若 `clay-pot.sha256` 與 BK-03 鎖定值不符立即拋錯拒絕。

### BK-03 陶罐接軌重點
1. **禁止重製或壓縮重寫**：直接載入既有 `pipeline/release/current/assets/act1-prop-clay_pot-v1-lod0.glb`（`1,344 tris`、`1,470 verts`、`3 mats`、`76,240 bytes`，遠低於 E1 低階上限 `12k tris / 3 mats / 4 MB`，高／低階共用同一 GLB 即可）。
2. **SHA-256 防竄改鎖定**：`BK03_CLAY_POT_LOCK.sha256` 鎖定為 `a610a703caa26e6836ab99ca6c176a3f34679cd845e75133e89ac2abfced7f59`；若運行期載入 `assets/gear/manifest.json` 出現陶罐 SHA 漂移，`applyGearManifest()` 會立即拋錯拒絕，確保陶罐與權利清單版本嚴格對應（BK-12 AC#3）。
3. **局部原點對齊**：BK-03 陶罐之 `pivot` 為 `ground_y0_local`（`minY = 0`），三只陶罐已在 GLB 內依 `index.html` L842 相對 `[-2.16, 0, 4.62]` 的位移烘焙完成（`bbox.min: [-1.24384, 0, -1.11384]`、`bbox.max: [0.56632, 1.1799, 0.55672]`）；因此接入時只要將 GLB 根節點直接置於世界座標 `[-2.16, 0, 4.62]`、`rotY = 0` 即可與既有三只 `pot()` 完全重疊且零懸空。

---

## 二、尺度、方向、原點、世界座標與 Locate／徽記／地環錨點

| 詞卡 ID | 群組世界座標 `[x, y, z]` | `rotY` (rad) | 標記掛載方式與完整座標映射 | 地環半徑 `r` | `badgeBump` | 對應 `index.html` |
|---|---|---:|---|---:|---:|---|
| `act1-fishing-net` | `[-3.35, 0, -1.17]` | `-0.26` | 掛於群組局部 `[0, 0.08, 0.26]`（世界座標 `[-3.41684, 0.08, -0.91874]`） | `0.71` | `null`（自動公式） | L809–814 |
| `act1-clay-pot` | `[-2.16, 0, 4.62]` | `0` | 世界標記 `[-2.16, 0.06, 4.62]`（局部原點 `[0, 0, 0]` 接地） | `0.66` | `1.23` | L842、L1145 |
| `act1-carrying-pole` | `[3.06, 0, 5.0]` | `-0.32` | **世界標記 `[3.06, 0.06, 5.36]`**；反旋 `+0.32 rad` 後之**群組精確局部座標 `[0.11324, 0.06, 0.34172]`**；GLB 內建 `anchor` 節點位移為 `[0, 0.06, 0.36]`（未旋轉之世界位移） | `0.83` | `1.41` | L843–847、L1145 |

> **扁擔標記座標映射重點提醒**：`index.html` L843–844 的 `mark('carrying-pole', model, 3.06, .06, 5.36, .83, ...)` 是將標記掛於 `model` 世界空間 `[3.06, 0.06, 5.36]`（相對於 `group(3.06, 0, 5.0, -0.32)` 之世界位移為 `+[0, 0.06, 0.36]`）；若改掛於已旋轉 `rotY = -0.32` 的扁擔群組下，必須使用反旋轉 `+0.32 rad` 後的精確局部座標 `[0.11324, 0.06, 0.34172]`，不可直接把 GLB 節點位移 `[0, 0.06, 0.36]` 疊加旋轉，否則地環與徽記會偏離既有 `index.html` 位置約 `0.11 m`。

---

## 三、三物緊鄰射線命中與開放網孔防誤觸規格（BK-12 AC#2）

BK-12 AC#2 明確要求：「**三者各自只開原卡，網孔旁及器物間空白不誤取其他目標**」。整合至 `index.html` `identify()`（L1256–1271）時，必須嚴格遵守下列 5 條契約（對應 `pickGearHit(intersections, badgeHit, ringHit)`）：

1. **漁網必須維持真實開放網孔，禁止整片透明／隱形代理盒**：
   - `fishing-net.high.glb` 與 `fishing-net.low.glb` 均由離散柱狀繩線與繩結構成，並經 Möller–Trumbore 射線驗證 60/60 個內部網孔中心完全貫通。
   - **禁止**在漁網區域建立覆蓋整片網面的透明 Quad 或整塊 BoxCollider 作為射線代理；必須直接以實體離散網線網格（或同拓撲之開放繩線網格）參與 `objects` 射線測試。
2. **點穿開放網孔不得跨孔吸附**：
   - 當滑鼠或手指點入漁網的開放網孔時，射線穿過繩線間隙並命中後方地面／河岸／水面（其 `userData.item === null`）或未命中任何網格（`intersections.length === 0`）。
   - `pickGearHit()` 嚴格僅檢查最前方的不透明射線命中（`intersections[0]`）：若最前方為地面／非互動網格或無命中，**必須回傳 `null`**，絕不做鄰近距離吸附（no snap-across-holes）。
3. **器物間空白與徽記容差邊界**：
   - 三物在河岸間有清晰間距，但遠距或手機觸控容易掃到鄰近空白。
   - 徽記點擊嚴格套用既有像素容差（滑鼠 `< 18 CSS px`、觸控 `< 28 CSS px`）與深度遮蔽（`badge.distance < near + 0.4 || firstHit.item === badge.item`）；超出容差之網孔旁或器物間空白一律回傳 `null`。
4. **地環深度遮蔽**：
   - 地環點擊嚴格要求 `ring.distance < near + 0.24`，且僅在 `ring.visible === true`（未發現）時參與拾取。
5. **嚴禁隔牆或穿透遮擋物誤觸**：
   - 任何位於器物前方的實體遮擋物（如牆面、榕樹幹、背景茅草屋 `interactive: false`）若成為 `intersections[0]`，即使後方緊鄰三件器物或徽記，一律回傳 `null`。

### 視覺切換與射線所有權銜接建議
- `fishing-net` 舊版 `bank()` 程序網格原本也是離散細桿（L811–813），與新版 GLB 網格結構一致；當增強 GLB 載入完成（`status === 'ready'`）時，建議將增強 GLB 之子網格納入 `objects` 並暫停舊版簡模參與射線（或僅以當前可見版本作為唯一射線擁有者），避免新舊兩套微偏的網線疊加反而把開放網孔填窄；若退回簡模（`status === 'fallback'` 或 `'simple'`），立即切回舊版 `bank()` 網格參與射線，維持行為一致。

---

## 四、碰撞與不擋動線檢查（BK-12 AC#1 & A2）

依實測 GLB 邊界與 `index.html` 擺放計算，三件器物於河岸呈開放三角分布，**兩兩零重疊且完全不侵入木棧道中軸（`x ∈ [-1.13, 1.13]`）**：

| 器物 | 實測世界 X 範圍 | 實測世界 Y 範圍（落地） | 實測世界 Z 範圍 | 與棧道中軸淨距 | 預設碰撞策略 |
|---|---:|---:|---:|---:|---|
| `act1-fishing-net` | `[-4.83, -1.80]` | `[0, 2.51]` | `[-1.96, -0.62]` | 左側淨距 `0.67 m` | 沿用 `bank()` 零封鎖矩形，方便近距離繞行觀察網孔 |
| `act1-clay-pot` | `[-3.40, -1.59]` | `[0, 1.18]` | `[3.51, 5.18]` | 左側淨距 `0.46 m`（對稱扁擔中央淨寬 `3.01 m`） | 沿用 `bank()` 零封鎖矩形（或僅對三罐底部加極小核心阻擋，不得壓縮中央 `≥ 1.2 m` 路線） |
| `act1-carrying-pole` | `[+1.42, +4.70]` | `[0, 1.27]` | `[4.10, 5.90]` | 右側淨距 `0.29 m`（對稱陶罐中央淨寬 `3.01 m`） | 沿用 `bank()` 零封鎖矩形，確保不阻斷草寮與棧道間動線 |

- 三物皆實測 `bounds.min[1] === 0` 直接接地，無懸空或插地。

---

## 五、LOD 切換、資源釋放、回退與輕量離線版

### 1. LOD 與分級規則
- 共用 `selectBundleELod(projectedHeightPx, prevLod)`（`160 / 48` CSS px ± `10%` 遲滯：`176/144`、`52.8/43.2`）：
  - 建議 `projectedMetres`：`act1-fishing-net` = `2.5` m、`act1-clay-pot` = `1.2` m、`act1-carrying-pole` = `1.4` m。
  - `fishing-net` 與 `carrying-pole` 依裝置與 LOD 在 `high.glb` / `low.glb` / `bank()` 簡模之間切換（`low.glb` 仍保留完整開放網孔與桶口凹深）。
  - `clay-pot` 原樣沿用 BK-03 `act1-prop-clay_pot-v1-lod0.glb`（僅 `1,344 tris`），於 `high`/`low` 皆直接使用該檔，於 `simple`/`canvas` 退回 `pot()`。

### 2. 資源釋放與生命週期（E5）
- 切幕（`travel()`）、`useCanvas()` 或 `adapt()` step 3 降級時：
  1. 呼叫 `gearLoader.cancelAll()` 中止所有進行中之下載與解碼。
  2. 呼叫 `disposeBundleEAsset(root)` 釋放幾何、材質、貼圖與 `ImageBitmap`，確認 `renderer.info.memory.geometries` 與 `textures` 不隨輪次爬升。
  3. 恢復 `bank()` 簡模可見性與射線所有權。

### 3. 故障回退（E4）與公開署名（B3）
- 任一器物發生 404、壞 GLB、外部 URI、逾時（12 秒）或解碼失敗時，`createBundleELoader` 不會拋出未處理拒絕，僅針對失敗物件退回其對應 `bank()` 簡模，其餘器物與已收集進度不受影響。
- `#help` 說明視窗接入 `getBundleEAttributions({ ticket: 'BK-12' })`（含漁網、扁擔與逐字繼承之 BK-03 陶罐授權／來源／SHA／改作紀錄），**嚴禁出現任何已退件外部候選（如 Tanit XR）**。

### 4. 輕量離線版（Lite HTML）相容方式（C4）
- 輕量單檔採 `quality: 'simple'`（不請求 `assets/gear/*.glb` 或 `pipeline/release/current/assets/*.glb`），直接渲染 `bank()` 原生漁網、三只 `pot()` 陶罐與扁擔簡模，三張詞卡、開放網孔防誤觸規則及 `#help` 簡模來源說明皆維持完整離線可用。

---

## 六、必須等正式 `index.html` 整合後才能驗證的待驗清單

> 以下項目涉及實際網站入口、觸控／滑鼠真實操作錄影、跨裝置真機與雙版驗收，**必須待 GPT-6.3 Astra 正式整合 `index.html` 後逐項實測完成，不可由單元測試或預覽頁代簽**：

- [ ] **觸控與滑鼠精準點選錄影（BK-12 驗證方式）**：依序點擊漁網、陶罐、扁擔，並刻意點擊**漁網開放網孔內部空白**、**網孔邊緣外空白**、以及**三物之間河岸空隙**，核對只開啟各自原卡且空白處零誤觸。
- [ ] **三語詞卡與計分一致性**：確認 `act1-fishing-net`、`act1-clay-pot`、`act1-carrying-pole` 三 ID 於正式版與輕量版皆可由合法步行位置取得，複習不重計，且切簡模與近景皆可取得三張。
- [ ] **公開署名兩次操作內可查核（B3）**：開啟 `#help` 核對三物署名與 BK-03 陶罐版本／授權／SHA 對應，並確認畫面上零退件候選（Tanit XR）殘留。
- [ ] **E4 故障與回退實測**：強制對三物個別注入 404、損毀 GLB、12 秒逾時、WebGL context lost，確認單件或全體無縫退回 `bank()` 簡模且進度保留。
- [ ] **A1 三視點與 E1／E2／E5 跨裝置實測**：於正式河岸光影下確認三物近景材質區分（網線／陶面／竹木繩結）與落地無穿模，並於桌機瀏覽器與 iPhone／iPad Safari、Android Chrome 實機完成 FPS、Draw calls、紋理與五輪切幕記憶體量測。
