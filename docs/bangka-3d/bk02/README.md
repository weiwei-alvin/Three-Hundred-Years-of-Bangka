# BK-02｜渡口換外觀仍能點對詞卡

Claude 主責，交 GPT-6.2 Sol 驗收。[BK-02 #3](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/3) · [父規格 #1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1) · 前置 [BK-01 #2](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/2)

## 來源與範圍

- 基底：main `f34456c`（含 BK-01 補正 `31f6816`）。使用者 2026-12-28 以合併 PR #43 放行 BK-01，Antigravity 尚未對 BK-01 驗收。
- 本票是補正包 A（`bundle-a-agy` @ `4f80ed6`，Antigravity 實作）。沿用包 A 的拆分方式、命中體尺寸（3.05 × 1.1 × 12.6，中心 0, 0.5, -8.3）與 Act 1 切換鈕，改為直接寫進正式入口 `index.html`，不另做 `dist/bk02-ferry.html`，也不帶入包 A 對 `tests/bk01/` 的改寫。
- 只改 `index.html` 的渡口一段、`allowed()` 走道常數、HUD 切換鈕。其他 39 張詞卡、計分、開場鏡位、離線單檔（BK-04）都沒有動。

## 做了什麼

| 部分 | 改動前 | 改動後 |
|---|---|---|
| 詞卡 ID 與錨點 | `mark('ferry', model, 0, .21, -4, 1.01)`，命中靠視覺網格 | 同一個 `act1-ferry`、同一錨點；命中改由隱形命中體負責 |
| 命中 | 棧道視覺網格帶詞卡 ID | 隱形方塊帶 ID（不繪製，射線仍會測）；兩種外觀的網格不帶 ID，只當遮擋物 |
| 走道 | `allowed()` 內寫死 1.13 / -2.58 / -14.37 | 同樣數字移到共用 `pier` 常數，兩種外觀共用 |
| 外觀 | 只有舊渡口 | 舊渡口（原始幾何與亂數順序不變）＋簡單替身（灰色方塊棧道、路緣與柱，不取亂數） |
| 切換 | 無 | 網址加 `?ferry=old` 或 `?ferry=simple` 才在 Act 1 顯示切換鈕（≥44 × 44 px）；不加參數的正式入口不顯示、固定舊渡口 |

切換時只改哪一組外觀繪製、哪一組能擋射線。ID、錨點、地環、徽記、命中體、走道都不變。

簡單替身是示範用簡模，不代表史實樣貌；詞卡文字未改，史實、推定與傳說標記照舊。

## 驗收結果

環境：Linux x86_64、Node 22.24.0、Playwright 1.62.0、Chromium 158.0.8127.0（npm `@sparticuz/chromium` 解出的二進位檔）、SwiftShader、DPR 1。Three.js r160 從 npm 取得，SHA-256 `170c6789f43217c96b3170f4b42fafe135de7f7cd48497a4218f9757ee1d49fa`，與 BK-01 基線紀錄的 CDN 檔相同，在瀏覽器內攔截兩個 CDN 網址回應。皆為無頭模擬，非真機。

| 驗收條件 | 結果 | 證據 |
|---|---|---|
| 共用一個 ID，實體、徽記、地環、Locate 同一處 | 通過（模擬） | `run/result.json` 的 `binding`：兩種外觀錨點、地環、命中體、走道逐欄相同；Locate 提示「渡口」、轉向角相同、徽記螢幕位置差 < 1 px |
| 棧道兩側不落水、替身前後端可走 | 通過（模擬） | `lane`：舊→替身→舊三輪，兩種尺寸都用鍵盤走到末端 z ≈ -14.32～-14.36、左右推到底停在 |x| ≤ 1.13、再走回棧道頭 z ≈ -2.4；兩側水面與末端外不可走 |
| 隔遮擋物不能取得詞卡 | 通過（模擬） | `occlusion`：走到被非詞卡景物完全擋住的位置，Locate 後點徽記，兩種外觀都不開卡、分數 0/10，可點到渡口的像素 0 個 |
| 切換前後分數只增一次 | 通過（模擬） | `score`：第一次 Discovered 1/10，之後替身／舊／替身各點一次都是 Field notes 1/10 |
| 其他 39 項基線相同 | 通過（模擬） | `parity-vs-baseline.json`、`baseline-routes/`：BK-01 runner 在本版跑 24／40 分各兩輪，ID 順序、每幕分數、地標、結算、重玩與 main 基線相同；40 張 8 欄 DOM 0 差異；第一幕開場樹遮蔽比例不變 |
| 交付版本、環境、重跑步驟、未測標待驗 | 完成 | 本檔與 `run/`、`docs/bangka-3d/evidence/BK-02/` |
| 真機觸控、iOS Safari、Android Chrome | **待驗** | 沒有實體裝置，不以模擬代簽 |
| 新增付費需求 | 無 | 只用既有工具與免費套件 |

畫面：`run/390x844/`、`run/844x390/` 各有開場（舊／替身）、被遮擋位置（舊／替身）、棧道末端回望（舊／替身）六張。

## 重跑

在受測提交上執行，需要可啟動的 Chromium。沙箱連不到 jsdelivr 時，用 `BK01_THREE_JS` 指向與基線同 SHA 的 three.min.js（例如 `npm pack three@0.160.0` 取 `package/build/three.min.js`）。

```bash
npm ci --prefix tests/bk02
# 離線單檔：加 --entry dist/bangka-lite.html（不需 BK01_THREE_JS）
BK02_CHROMIUM=/path/to/chromium BK01_THREE_JS=/path/to/three.min.js \
  node tests/bk02/check-ferry.mjs --sizes 390x844,844x390 --out /tmp/bk02-run

python3 -m venv /tmp/bk01-venv && /tmp/bk01-venv/bin/python -m pip install -r tests/bk01/requirements.txt
/tmp/bk01-venv/bin/python tests/bk01/local-cdn.py --three /path/to/three.min.js -- \
  --mode routes --chromium /path/to/chromium --out /tmp/bk02-bk01-routes
python3 -I tests/bk02/compare-baseline.py --routes /tmp/bk02-bk01-routes \
  --reference docs/bangka-3d/bk01/act1-fix/routes --out /tmp/bk02-parity.json
```

`check-ferry.mjs` 只在測試伺服器的記憶體回應插入唯讀探針 `tests/bk02/probe.js`，不寫入分數、相機或場景。行走用鍵盤、點選用滑鼠、定位用日誌 Locate。

## 已知影響

- `tests/bk01/check-entry.mjs` 會比對 `index.html` 雜湊必須等於 BK-01 基線，本版之後它只能在 BK-01 的提交上跑；本版的回歸改用上面的 BK-01 runner 加 `compare-baseline.py`。
- 舊渡口改成獨立網格（原本和其他靜態物合批），可能多 1 個繪製批次；本次第一幕實測 390×844 為 26 calls、844×390 為 32 calls，沒有與 main 同一視角逐格比對。
- 簡單替身不投影到預先烘好的陰影圖；舊渡口的陰影保留，所以切到替身時水面上仍留原陰影，屬示範簡模的限制。
- 動態地標（帆船、轎子）的錨點每輪會因讀取時刻不同而偏移，比對容差取 BK-01 自己兩輪之間的最大差（0.05 m、1.0 m）。
- `run/` 與 `baseline-routes/` 是在提交前的工作區跑出（runner 記錄的 HEAD 為合併提交 `65ce90b`），當時 `index.html` 的 SHA-256 為 `e3203515b5a8cc1ac0bfa2458ffb8dff676f28c0e8153972e354a572faab68db`，與本提交的檔案相同。正式工具紀錄在提交後於乾淨工作區重跑，見 `docs/bangka-3d/evidence/BK-02/implementation/`。

## 2026-12-29 併入 BK-04 後

BK-04（PR #45）合併進 main `ed4c81d` 後，本分支與 main 在 `Prompt-Use.md` 衝突，且 `dist/bangka-lite.html` 仍由 BK-02 之前的 `index.html` 建出。處理方式：

- 合併 main，`Prompt-Use.md` 保留 main 的全部內容，BK-02 段落接在檔尾。
- 用 BK-04 的 `node scripts/build-bk04.mjs` 從本版 `index.html` 重建離線單檔，讓正式版與離線單檔的渡口一致；`--check` 通過，40 張詞卡 DATA 雜湊不變（`95bdd4b5…`）。
- 在重建後的離線單檔跑 `tests/bk04/verify-bk04.mjs`：外部請求 0、四幕可達、24／40 分各兩輪與基準一致（PASS）。五次斷網開啟仍超過 5 秒，這是 BK-04 已知的 P1。同一台雲端機器上，本版 7.5–8.8 秒、main 對照 7.3–8.1 秒，差距在同一範圍，沒有看到 BK-02 造成的退步，原始數字見 `offline/cold-opens-*.txt`。
- 在離線單檔跑 `node tests/bk02/check-ferry.mjs --entry dist/bangka-lite.html --sizes 390x844`，四項渡口檢查與正式入口相同，結果見 `offline/result.json`，棧道末端回望截圖在 `offline/`。
