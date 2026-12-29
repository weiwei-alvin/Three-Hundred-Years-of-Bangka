# BK-38 清代台灣人物資產接入規格（供 GPT-6.3 Astra 整合 `index.html`）

**Ticket ID**：BK-38（美術升級人物資產）  
**基底版本**：`f521fbbf6973e72d1fbe0fd61d6b93866f3abc7d`  
**對應 ES 模組**：`src/characters/characters-module.mjs`（純 ES Module，零外部相依，相容瀏覽器 r160 與 Node.js）  
**對應資產清單**：`assets/characters/manifest.json`（純 Node.js 確定性程序建模，無 Blender 版本漂移）  
**回退基準**：省略氛圍裝飾人物（不影響既有詞卡、計分、碰撞或教學動線）

---

## 一、模組載入介面與 GLB 路徑

```js
import {
  CHARACTER_SPECS,
  CHARACTERS_MANIFEST_URL,
  createCharactersLoader,
  createCharacterAnimator,
  selectCharacterLod,
  applyCharactersManifest,
  checkCharacterNonOcclusion,
  disposeCharacterAsset,
  getCharacterAttributions,
} from './src/characters/characters-module.mjs';
```

### 產物路徑與實測規格對照（同步自 `assets/characters/manifest.json`）

| 角色鍵 | `assetId` | `high` GLB（面數 / 位元組 / SHA-256 前 12 碼） | `low` GLB（面數 / 位元組 / SHA-256 前 12 碼） | 材質與貼圖 | 實測身高 (`minY = 0`) |
|---|---|---|---|---|---|
| `porter` | `shared-character-porter-v1` | `assets/characters/porter.high.glb`（`2,996 tris` / `268,680 B` / `781e84c9b723`） | `assets/characters/porter.low.glb`（`1,568 tris` / `226,716 B` / `793f21ff55ce`） | `3 mats` / `3 × 256×256` PNG | `1.689 m` |
| `fisherman` | `act1-character-fisherman-v1` | `assets/characters/fisherman.high.glb`（`2,872 tris` / `261,588 B` / `f09be7491fd0`） | `assets/characters/fisherman.low.glb`（`1,604 tris` / `226,320 B` / `9c4bd15268b6`） | `3 mats` / `3 × 256×256` PNG | `1.664 m` |
| `pilgrim` | `act2-character-pilgrim-v1` | `assets/characters/pilgrim.high.glb`（`2,280 tris` / `218,568 B` / `4ce77e35b529`） | `assets/characters/pilgrim.low.glb`（`1,175 tris` / `186,948 B` / `cac945b934c8`） | `3 mats` / `3 × 256×256` PNG | `1.626 m` |
| `merchant` | `act3-character-merchant-v1` | `assets/characters/merchant.high.glb`（`2,372 tris` / `229,180 B` / `b3dcf22701db`） | `assets/characters/merchant.low.glb`（`1,299 tris` / `200,368 B` / `a4cf9d074f84`） | `3 mats` / `3 × 256×256` PNG | `1.666 m` |

- **運行期安全驗證**：`createCharactersLoader` 內建 glTF 2.0 magic header、位元組長度、**零外部 URI** 檢查與 12 秒逾時（`timeoutMs: 12000`）；`applyCharactersManifest` 若發現 `interactive === true`、`scoring === true` 或 `card !== null` 會立即拋錯拒絕。

---

## 二、位置、比例、原點與配置表（A2）

- **單位與朝向**：`1 unit = 1 m`、右手座標系、`+Y` 向上、正面朝局部 `+Z`、腳底嚴格接地 `minY = 0`（`±0.002 m`）。
- **比例基準**：對齊 `02-spec.md` A2 之 `1.70 m` 比例尺與場景眼高 `1.82–2.15 m`，所有角色採 `scale = 1.0`。

| 幕別 | 角色 | 世界座標 `[x, y, z]` | `rotY` (rad) | `scale` | 軟碰撞建議半徑 | 用途與視線關係 |
|---|---|---|---:|---:|---:|---|
| Act 1（主） | `porter`（挑夫） | `[7.0, 0, 1.5]` | `-1.10` | `1.0` | `0.34 m` | 河岸東側，朝向棧道與扁擔動線；避開草寮門前與獨木舟視線 |
| Act 1（主） | `fisherman`（漁夫） | `[-5.65, 0, -1.55]` | `0.72` | `1.0` | `0.34 m` | 河岸西側，位於曬網架左側；不擋開放網孔、不入中央 40% |
| Act 2（主） | `pilgrim`（香客） | `[-4.85, 0, -0.25]` | `2.55` | `1.0` | `0.32 m` | 廟埕西側，面向香爐與廟門；避開香火袋、籤筒與供桌視線 |
| Act 3（主） | `merchant`（商人） | `[-3.95, 0, -2.60]` | `1.35` | `1.0` | `0.33 m` | 茶行街屋前西側；避開中央轎子動畫軌道 (`x ≈ 0.61`) 與水井 |
| Act 3（選配複用） | `porter`（挑夫） | `[-4.4, 0, -9.2]` | `1.15` | `1.0` | `0.34 m` | 選配：第三幕西側商街搬運氛圍，同樣避開轎子軌道 |

---

## 三、不計分強制契約

1. **禁止呼叫 `mark()`、禁止加入 `items[]`、禁止建立 `ring` 或 `badge`**。
2. 全 4 幕維持每幕 `10` 張詞卡、總計 `40` 張不變。
3. 載入器會自動遍歷所有子節點寫入：
   - `userData.item = null`
   - `userData.interactive = false`
   - `userData.cardId = null`
   - `userData.scoring = false`
   - `userData.ignorePick = true`
4. 任何 manifest 嘗試把角色改寫為 `interactive: true`、`scoring: true` 或綁定 `card` 時，`applyCharactersManifest()` 直接拋錯。

---

## 四、不擋辨物與動線契約（F2 / A4）

1. **射線選取強制排除**：整合 `index.html` 時，**絕對不可**將任何 BK-38 人物網格推入 `objects[]` 射線清單；即使誤推入，`userData.ignorePick = true` 亦標明應略過。隔離預覽測試已驗證滑鼠點擊人物可直接穿透並點中後方互動目標（`1/1`）。
2. **開場視線幾何驗證（已由 `tests/characters/module-contract.test.mjs` 自動驗證通過）**：
   - 第 1 幕（寬螢幕 `[0, 2.15, 10.1]` / 直向 `[1.55, 3.33, 15.5]`）對全部 10 項目標連線零阻擋，且遠離木棧道中軸 `x ∈ [-1.13, 1.13]`（淨距 `≥ 1.20 m`）。
   - 第 2 幕（寬螢幕 `[-0.4, 1.82, 11.8]` / 直向 `[0.85, 1.82, 13.95]`）對全部 10 項目標連線零阻擋。
   - 第 3 幕（寬螢幕 `[0.55, 1.81, 15]` / 直向 `[0.26, 1.82, 15.75]`）對全部 10 項目標連線零阻擋，且避開轎子動畫軌道 `x ∈ [-0.2, 1.4]`、`z ∈ [-13, 5]`。
3. **Act 1 A4 樹木與中央安全區**：兩名 Act 1 角色均位於外側 `|x| > 5.6 m`，零侵入中央 `40% × 40%` 構圖安全區。

---

## 五、慢速動作、LOD、資源釋放、回退與離線單檔

1. **慢速動作（`idle`）**：
   - 每位人物內建 `idle` 循環動畫（`porter 4.0s` / `fisherman 4.4s` / `pilgrim 4.8s` / `merchant 5.0s`），**根節點位移鎖死 `[0, 0, 0]`**，僅上身、頭部、手臂與配件緩慢晃動／敬拜／張望。
   - 低電量模式或 `window.matchMedia('(prefers-reduced-motion: reduce)').matches` 時，傳入 `reducedMotion: true` 給 `createCharacterAnimator()`，即自動停留在靜態接地姿勢。
2. **LOD 切換**：共用 `selectCharacterLod(projectedHeightPx, prevLod)`（`160 / 48` CSS px、`±10%` 遲滯）；低階裝置預設直接載入 `low.glb`。
3. **資源釋放（E5）**：切幕（`travel()`）、`useCanvas()` 或 `adapt()` 降級時依序呼叫：
   - `charLoader.cancelAll()`
   - `animator.dispose()`
   - `disposeCharacterAsset(root)`（釋放 geometry、material、texture、關閉 ImageBitmap 並自父節點移除）。
   隔離預覽已實測 `disposeAll()` 後 `geometries: 50 → 0`、`textures: 13 → 0`、`drawCalls: 50 → 0`。
4. **故障回退與輕量離線版（C4 / E4）**：
   - 任何 404、損毀 GLB、外部 URI、12 秒逾時或解碼錯誤，載入器回傳 `{ status: 'fallback', root: null }`，不拋未處理拒絕、不影響詞卡與進度。
   - 輕量離線單檔（`dist/bangka-lite.html`）傳入 `quality: 'simple'`，零網路請求並省略裝飾人物。
5. **公開署名（B3）**：`#help` 說明窗格可併入 `getCharacterAttributions()`，呈現四位人物的專案自有授權、NT$0 成本、推定標示與史實／推定／示意短註。

---

## 六、正式 `index.html` 整合後待驗清單

> 以下項目須待 GPT-6.3 Astra 完成 `index.html` 正式整合後逐項實測，**不可由隔離預覽代簽**：

- [ ] **T1 開場矩陣與 40 卡回歸**：確認 Acts 1–3 在 12 種尺寸／方向下的開場構圖無遮蔽、40 張詞卡 ID 與計分完全維持 `10/10`、`40/40`。
- [ ] **A1 光影一致性與視覺檢核**：確認清代人物在正式晨光／夜景／街巷霧效下無過亮、過暗、穿模或懸空。
- [ ] **實機 E1 / E2 / E5 效能**：於桌機 Chrome/Firefox、macOS Safari、iPhone/iPad Safari 與 Android Chrome 實機量測 FPS、Draw calls 與五輪切幕資源釋放。
- [ ] **工具證據驗證器擴充**：現行 `scripts/verify-tool-evidence.mjs` 正則僅涵蓋 `BK-01`–`BK-37`，需由維護者評估擴充支援 `BK-38` 與純 Node.js 無 Blender 管線規則。
- [ ] **獨立審查**：由獨立審查者固定本分支最終 SHA 重跑所有測試與視覺檢核。
