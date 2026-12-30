# BK-11 河岸茅草屋與草寮接入規格（供 GPT-6.3 Astra 整合 `index.html`）

**Ticket ID**：BK-11 · **GitHub Issue**：[#12](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/12)<br>
**目標基底**：`bundle-d-astra @ 3327d02fe9b79e97c86f14f58f2b87aeec42a0bc`<br>
**對應 ES 模組**：`src/bundle-e/shelters-module.mjs`（純 ES Module，零外部相依，瀏覽器與 Node 共用）<br>
**對應資產清單**：`assets/shelters/manifest.json`（支援 **Blender 4.0–4.5 LTS**，RNA 動態相容 4.2+ `export_vertex_color` / 5.x；已發布 GLB 基準版本 **4.0.2**；不鎖 `sharp`／Blender 版本，跨版／跨平台貼圖比對採視覺等價判定）<br>
**回退基準**：`index.html` 既有 `bank()` → `hut()`（L780–799）

---

## 一、模組載入介面與 GLB 路徑

GPT-6.3 Astra 可直接由 `src/bundle-e/shelters-module.mjs` 匯入規格常數、載入器、碰撞計算、LOD 切換與資源釋放函式（亦可將對應邏輯內聯進單一入口，行為須維持一致）：

```js
import {
  SHELTER_SPECS,
  BACKGROUND_SHELTERS,
  SHELTERS_MANIFEST_URL,
  createBundleELoader,
  transformLocalCollisionBoxes,
  isPointBlockedByBoxes,
  selectBundleELod,
  disposeBundleEAsset,
  getBundleEAttributions,
} from './src/bundle-e/shelters-module.mjs';
```

### 產物路徑與實測規格對照（同步自 `assets/shelters/manifest.json`）

| 資產鍵 / ID | 詞卡 ID | `high` GLB（面數 / 位元組 / SHA-256 前 12 碼） | `low` GLB（面數 / 位元組 / SHA-256 前 12 碼） | 材質與貼圖 | 回退資產 |
|---|---|---|---|---|---|
| `act1-thatched-hut` (`act1-structure-thatched-hut-v1`) | `act1-thatched-hut` | `assets/shelters/thatched-hut.high.glb`（`7,636 tris` / `994,716 B` / `f6e2edb78df3`） | `assets/shelters/thatched-hut.low.glb`（`4,150 tris` / `881,980 B` / `b92c6d124fcc`） | `3 mats`（`thatch`、`timber`、`plaster_rope`，皆 `512×512` PNG） | `bank() / act1-thatched-hut` |
| `act1-straw-shed` (`act1-structure-straw-shed-v1`) | `act1-straw-shed` | `assets/shelters/straw-shed.high.glb`（`7,856 tris` / `1,009,852 B` / `4cf5d8d288cb`） | `assets/shelters/straw-shed.low.glb`（`4,119 tris` / `878,996 B` / `a814bfb14267`） | `3 mats`（同上 3 張共用 `512×512` PNG） | `bank() / act1-straw-shed` |
| 4 棟背景複本 | `null`（不計分） | 複用上述對應變體 `low.glb`（建議背景優先載入 `low.glb` 節省面數） | 同左 | 同上 | `bank() / hut(...)` |

- **運行期對齊清單**：啟動增強載入前可呼叫 `await loader.loadManifest()` 讀取 `assets/shelters/manifest.json`；`applySheltersManifest()` 已原生相容最終清單鍵名（`variants['thatched-hut']`、`variants['straw-shed']`、以及 `{ id, minX, maxX, minZ, maxZ }` 格式之 `collisionBoxes`），若清單載入失敗則無縫沿用已同步之靜態預設常數。
- **GLB 安全檢核**：`createBundleELoader` 內建比照 `index.html` `loadFerry()`（L227–230）的標頭魔數（`0x46546c67`）、位元組長度與**零外部 URI** 檢查，並預設 12 秒逾時（`timeoutMs: 12000`）。
- **貼圖跨版驗證原則**：已發布貼圖資產維持不動；跨版本／跨平台執行 `tests/bundle-e/shelters-asset.mjs` 時不鎖 `sharp`／Blender 版本，貼圖改採視覺等價判定（尺寸完全相同 `512×512`、R/G/B 平均色差 `≤ 3.0`、標準差差 `≤ 3.0`、色彩分布 1D Wasserstein-1 (CDF L1) 距離 `≤ 4.0`、63-bit 2D-DCT pHash 漢明距離 `≤ 6`）。

---

## 二、尺度、方向、原點與世界座標配置

- **單位與軸向**：`1 unit = 1 m`、右手座標系、`+Y` 向上。
- **原點與落地**：樞紐設於地面中心（`origin: 'ground_y0_local'`，實測 `bounds.min[1] === 0`），柱腳與石礎直接落於 `y = 0`，不得懸空或深陷。
- **正面向位**：建築正面（茅草屋門框面／草寮開放正面）朝向局部 `+Z`，因此局部地環標記位於 `[0, 0.08, 2.52]`（建築門前外側，面向河岸中央動線）。
- **實測包圍盒尺寸**：
  - `thatched-hut`：`6.32 × 4.8402 × 5.3391 m`（`min [-3.1600, 0, -2.6652]`、`max [3.1600, 4.8402, 2.6740]`）
  - `straw-shed`：`6.32 × 4.8402 × 5.3420 m`（`min [-3.1600, 0, -2.6754]`、`max [3.1600, 4.8402, 2.6665]`）

### 互動計分建築（2 棟，必須分開計分）

| 詞卡 ID | 變體 | 世界座標 `[x, y, z]` | `rotY` (rad) | 局部標記 `[x, y, z]` | 地環半徑 `r` | `badgeBump` | `interactive` |
|---|---|---|---:|---|---:|---|---|
| `act1-thatched-hut` | `thatched-hut` | `[-12.4, 0, 0.1]` | `0.57` | `[0, 0.08, 2.52]` | `1.09` | `null`（自動公式） | `true` |
| `act1-straw-shed` | `straw-shed` | `[11.7, 0, 2.6]` | `-0.87` | `[0, 0.08, 2.52]` | `1.09` | `null`（自動公式） | `true` |

> **`badgeBump: null` 說明**：對照 `index.html` L1145–1146，`act1-thatched-hut` 與 `act1-straw-shed` 均未在手動 `bump` 對照表中，故自動套用既有公式 `0.44 + Math.min(0.53, dist * 0.027)`，維持原有 Locate 與徽記高度不變。

### 背景不計分複本（4 棟，對應 `index.html` L799）

| 背景 ID | 對應 `index.html` 呼叫 | 變體 | 世界座標 `[x, y, z]` | `rotY` (rad) | `interactive` | `cardId` |
|---|---|---|---|---:|---|---|
| `act1-bg-shelter-1` | `hut(-13, 12, 2.3)` | `thatched-hut` | `[-13, 0, 12]` | `2.3` | **`false`** | **`null`** |
| `act1-bg-shelter-2` | `hut(5, 20, PI, true)` | `straw-shed` | `[5, 0, 20]` | `Math.PI` | **`false`** | **`null`** |
| `act1-bg-shelter-3` | `hut(12, 16, -2.6)` | `thatched-hut` | `[12, 0, 16]` | `-2.6` | **`false`** | **`null`** |
| `act1-bg-shelter-4` | `hut(-5, 23, 2.8)` | `thatched-hut` | `[-5, 0, 23]` | `2.8` | **`false`** | **`null`** |

**強制隔離規則（BK-11 AC#3）**：
1. 4 棟背景複本不得呼叫 `mark()`、不得加入 `items`、不得產生 `ring` 或 `badge`。
2. 載入器會對背景複本所有子網格寫入 `userData.item = null`、`userData.interactive = false`、`userData.cardId = null`；若將其納入 `objects` 做遮蔽射線測試，點中時 `identify()` 必回傳 `null`，確保**背景複本絕不多算分數**，且 Act 1 `items.length` 嚴格維持 `10`。

---

## 三、門框與分段碰撞替換（取代 `solid(g, 0, 0, 5.4, 4)`）

### 現行問題
`index.html` L781 目前對所有 `hut()` 呼叫 `solid(g, 0, 0, 5.4, 4)`，把整棟茅草屋與草寮轉換為單一實心旋轉外接 AABB 推入 `blocks`：
1. **草寮（`straw-shed`）**：整個棚內開放空間被實心矩形封死，形成隱形牆，違反 BK-11 AC#2（「棚內開放區無隱形牆」）。
2. **茅草屋（`thatched-hut`）**：正面門框被外接矩形封住，且因屋體旋轉 `0.57 rad`（約 32.7°），若僅以軸對齊世界 AABB 切分薄牆，旋轉後 AABB 會向門洞膨脹約 0.5 m 擋住通行。

### 建議接入方式（精確 OBB 碰撞）
於 `index.html` 中，移除兩棟互動屋的整塊 `solid(g, 0, 0, 5.4, 4)`（背景 4 棟位於遠景外圍，可維持 `solid()` 或同採分段盒），改為維護一組 `shelterBlocks`（由 `transformLocalCollisionBoxes(spec.collisionBoxes, spec.placement)` 產生），並在 `allowed(x, z)`（L1309–1312）補上一行：

```js
function allowed(x, z) {
  if (abs(x) > 28.6 || abs(z) > 28.6 || (act === 1 && z < -2.58 && (abs(x) > 1.13 || z < -14.37))) return false;
  if (blocks.some(b => x > b[0] - .26 && x < b[1] + .26 && z > b[2] - .26 && z < b[3] + .26)) return false;
  if (act === 1 && isPointBlockedByBoxes(x, z, shelterBlocks, 0.26)) return false;
  return true;
}
```

### 核定分段局部碰撞盒定義（逐字同步自 `assets/shelters/manifest.json`，玩家半徑 `0.26 m`）

1. **茅草屋（`act1-thatched-hut`，5 段圍牆）**：正面門洞位於局部 `z = 1.85`、`x ∈ [-0.66, +0.66]`（**淨寬 `1.32 m ≥ 1.20 m`、淨高 `2.08 m ≥ 1.95 m`**，木板門扇向內開於 `x ≤ -0.66`，高低兩階皆無門洞阻擋頂點）；門檻 `local (0, 1.85)` 與屋內 `local (0, 0.5)` 均可通行，四面實牆確實阻擋穿模：
   - `back-wall`: `x [-2.58, 2.58]`, `z [-1.98, -1.72]`
   - `left-wall`: `x [-2.58, -2.32]`, `z [-1.98, 1.98]`
   - `right-wall`: `x [2.32, 2.58]`, `z [-1.98, 1.98]`
   - `front-wall-left`: `x [-2.58, -0.66]`, `z [1.72, 1.98]`
   - `front-wall-right`: `x [0.66, 2.58]`, `z [1.72, 1.98]`
2. **草寮（`act1-straw-shed`，7 段立柱／後屏／靠邊器物）**：僅阻擋後側竹編防風屏、4 根立柱、右側工作臺與左側倚靠竹竿；**核心開放區 `openCore: x ∈ [-1.6, 1.6], z ∈ [-1.0, 1.8]` 內零碰撞盒、零阻擋頂點、零隱形牆**（含玩家半徑 `0.26 m` 仍可於中央 `x ∈ [-1.4, 1.4], z ∈ [-1.0, 1.8]` 自由直入穿行）：
   - `back-screen`: `x [-2.58, 2.58]`, `z [-1.98, -1.72]`
   - `post-front-left`: `x [-2.60, -2.30]`, `z [1.70, 2.00]`
   - `post-mid-left`: `x [-2.60, -2.30]`, `z [-0.15, 0.15]`
   - `post-front-right`: `x [2.30, 2.60]`, `z [1.70, 2.00]`
   - `post-mid-right`: `x [2.30, 2.60]`, `z [-0.15, 0.15]`
   - `side-workbench`: `x [1.74, 2.40]`, `z [-1.28, 0.98]`
   - `leaning-poles-left`: `x [-2.46, -1.88]`, `z [-1.58, 0.68]`

> 上述預設值已與 `assets/shelters/manifest.json` 逐字對齊，且 `applySheltersManifest(manifest)` 亦會在運行期同步覆蓋，確保視覺與碰撞誤差 ≤ 0.2 m（A2）。

---

## 四、LOD 切換、資源釋放、回退與輕量離線版

### 1. LOD 切換規則（對齊 `index.html` L134–138 / L1134–1141）
- 使用 `selectBundleELod(projectedHeightPx, prevLod)`（別名 `lodForBundleE`）：
  - 投影高度門檻：**`160 / 48` CSS px**，遲滯 **`±10%`**（升／降邊界為 `176 / 144` px 與 `52.8 / 43.2` px）。
  - 建議參考實體高度：`projectedMetres = 4.8` m。
  - 對應載入策略：`lod === 2`（高階裝置／近景）顯示 `high.glb`；`lod === 1`（中景或低階裝置上限）顯示 `low.glb`；`lod === 0`（遠景或 `quality.step === 3`／Canvas 軟體路徑）顯示 `bank()` 簡模。
  - **互動代理獨立於視覺 LOD（F2）**：建議比照渡口（`index.html` L169–170）或將增強網格與舊版簡模明確維持單一射線擁有者，且 `userData.item` 永遠指向同一 `items` 實例，確保任何 LOD 切換或降級都不影響點選、徽記與 Locate。

### 2. 資源釋放與生命週期（E5）
- 切幕（`travel()`）、失去 WebGL context（`useCanvas()`）或降級至簡模（`adapt()` step 3）時：
  1. 立即呼叫 `sheltersLoader.cancelAll()` 撤銷所有進行中之網路請求與解碼，防止遲到結果回掛至新幕。
  2. 對每個已掛載之 GLB 根節點呼叫 `disposeBundleEAsset(root)`（完整釋放 `geometry`、`material`、`texture` 並關閉 `ImageBitmap`、自父節點移除）。
  3. 恢復既有 `bank()` 簡模網格 `visible = true`。

### 3. 故障回退（E4）
- 啟動時先顯示可操作之 `bank()` 簡模，背景非同步載入增強 GLB。
- 若發生 HTTP 404、網路中斷、12 秒逾時、GLB 損毀、含外部 URI 或解碼器缺失：`createBundleELoader` 不會拋出未捕獲拒絕（unhandled rejection），直接回傳 `{ status: 'fallback', fallback: 'bank() / ...' }`，畫面無縫留在簡模且保留既有進度與詞卡，並可提供重試入口。

### 4. 輕量離線版（Lite HTML）相容方式（C4／E2）
- 輕量單檔建置時傳入 `quality: 'simple'`（或沿用 `enhanced = false` 分支）：零網路請求、不載入 `assets/shelters/*.glb`、維持原本 `bank()` 內建幾何（但建議保留本節「分段碰撞替換」使輕量版草寮開放區與茅草屋門框亦可一致通行！）。
- `#help` 說明視窗於正式版加入 `getBundleEAttributions({ ticket: 'BK-11' })` 署名摘要；離線輕量版僅顯示簡模與教學推定來源，確保單檔無連線可完整授課。

---

## 五、必須等正式 `index.html` 整合後才能驗證的待驗清單

> 以下項目涉及完整網站入口、實景光影、跨裝置瀏覽器與五輪切幕循環，**無法由獨立模組單測或離線預覽代簽**，必須於 GPT-6.3 Astra 完成 `index.html` 正式整合後逐項實測取證：

- [ ] **T1 雙向步行與門框／內區實測**：從網站入口出生點走近茅草屋（正、側兩向）穿過門框，及走進草寮開放內區，確認無穿模、無隱形牆、路徑淨寬 ≥ 1.2 m。
- [ ] **計分與複本隔離實測**：分別點擊 `act1-thatched-hut`、`act1-straw-shed` 驗證三語詞卡與 6/10、10/10 進度，複習不重計；逐一點擊 4 棟背景複本確認絕不開卡、不多計分。
- [ ] **正式版與輕量版雙版一致性**：兩版皆可於合法位置取得兩張詞卡，切簡模重走行為一致，離線單檔開啟 ≤ 5 秒且無外部請求。
- [ ] **A1 三視點與 A4 構圖遮罩**：於正式場景光影與霧效下，針對開場、行走中景、可點近景拍圖評分（≥ 8/10 且無 0），確認屋體替換未遮擋開場主焦點。
- [ ] **E4 故障注入驗證**：於正式入口強制模擬 404、壞 GLB、12 秒逾時、WebGL context lost，確認退回 `bank()` 簡模且進度不失、可重試。
- [ ] **E1／E2／E5 跨裝置與五輪穩定性**：於桌機 Chrome／Firefox、macOS Safari、iPhone／iPad Safari 真機及中階 Android Chrome 量測 Draw calls、送繪三角形、紋理／記憶體、FPS 中位數與 p95 幀時間，以及 1→2→3→4→重玩五輪零幾何／紋理計數爬升。
