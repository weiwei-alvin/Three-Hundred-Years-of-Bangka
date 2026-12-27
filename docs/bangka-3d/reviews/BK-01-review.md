# BK-01 獨立複驗｜GPT-6 Luna

**工單：** [BK-01 #2](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/2)
**裁決建議：** 接受基線交付；A4 正常河岸遮蔽維持 P1 失敗並交產品負責人裁決，不能當成 G1 通過。
**補正負責人：** GPT-6.2 Sol。**複驗負責人：** GPT-6 Luna。
**下一步：** 產品負責人裁決是否在 G1 前修正第一幕鏡位／樹冠；真機與 BK-04 離線版本到手後另行驗收。
**受審主責 SHA：** `bb7fee6326a2e41943e706b7c1e065fae8674fb6`（遠端 `bk-01-baseline`）。
**審查分支：** `review/bk-01-luna-final-revalidation`。

## 版本與範圍

審查者在隔離工作樹固定上述 SHA。`index.html` SHA-256 為 `20b601bd2107a33dd9b2de900d412dfb1e8f604a66c0a39faa3511afbb32b555`，與基線 route replay 所記錄值相同；受審差異未改動遊戲入口。相對 2aa1191，主責後續補了測試摘要、12 畫幅矩陣和工具證據，`tests/bk01/run.py` 未變；最終 SHA 的 844×390 風險重播再次證實遊戲結果一致。

Node 複驗環境：Node 24.22.3、Playwright 1.62.0、Chromium 156.0.8078.79、Linux headless、DPR 1、SwiftShader、Three.js r160。環境探測 `bash scripts/verify-environment.sh BK-01` 通過。另以最終 SHA 的 `node tests/bk01/check-entry.mjs` 從本機網站入口重播。完整工具紀錄位於 `docs/bangka-3d/evidence/BK-01/review/manifest.json`。

Python route replay 是基線 SHA `2aa11918bd19ef9023127dc9cf4fdbefc56ce878`，相同 `index.html` hash；最終 SHA 的新增 Node Playwright replay、844×390 replay 與 60 張矩陣資料檢查均在最終受審 SHA 執行。所有瀏覽器數值是模擬環境結果，不代表實機驗收。

## 驗收結果

### 基線路線與教學資料：通過（模擬）

- 同尺寸 390×844：24 分兩輪各 `24 / 40 found`；40 分兩輪各 `40 / 40 found`。每輪均由網站入口實際指標點選，24 張 ID 在兩輪一致，40 張 ID 兩輪一致。各幕地標與分幕計數一致，重玩清零。
- 24 張是 40 張的真子集，每幕各多 4 張，總差 16。40 DOM 詞卡八欄兩輪完全一致，40×8 欄位比對一致；兩處覆寫保留為龍山寺 1738 動工／1740 正殿落成，以及電車軌道卡明示 1928 市電計畫未實現。
- Node Playwright 在受審 SHA 再跑 24 分路線：四幕各點 6 張，核對 192 個 DOM 欄位；結算 `24 / 40 found`、重玩 `0/10`、無 page error。受審版 844×390 也獨立完成 24 分路線。
- 靜態地標錨點逐項相同。路線抓取時刻造成移動錨點小幅變動：帆船約 0.043 m、轎子約 0.480 m，均記錄在比較資料。

### 12 畫幅 × 5 開場：已核對，正常樹冠 9/12 不符 A4

最終 SHA 的矩陣含 60 張實際開場圖。逐張重算 SHA-256、檢查畫幅，結果 60/60 與清冊一致。另讀取 12 張原始樹遮罩 PNG，逐像素重新計算全畫面及中央 40%×40% 遮蔽比例，與各自 `openings.json` 完全一致。

| 畫幅 | 全畫面 | 中央 40%×40% | A4 樹遮罩 |
| --- | ---: | ---: | --- |
| 320×850 | 11.37% | 23.67% | 失敗 |
| 360×800 | 13.59% | 27.20% | 失敗 |
| 390×844 | 13.95% | 27.19% | 失敗 |
| 430×932 | 13.93% | 27.19% | 失敗 |
| 768×1024 | 23.00% | 22.33% | 失敗 |
| 850×320 | 23.54% | 20.09% | 失敗 |
| 800×360 | 25.53% | 15.56% | 失敗 |
| 844×390 | 25.88% | 14.94% | 失敗 |
| 932×430 | 25.86% | 15.05% | 失敗 |
| 1024×768 | 28.62% | 7.33% | 通過 |
| 1366×768 | 28.21% | 9.87% | 通過 |
| 1440×900 | 28.18% | 9.77% | 通過 |

全畫面比例 12/12 符合 ≤30%；中央比例只有 3/12 符合 ≤10%。主要 P1 是中央區域遮蔽超標。

### 正負控制：通過（窄義 guard）

受審 SHA 的 844×390 重播中，正常樹遮罩為 25.88%／14.94%，正確判為不通過；故意移近樹冠負例為 100%／100%，正確判為不通過；正常夜景香火袋輪廓可見率 94.86%，暖色像素 615，guard 通過。12 畫幅夜景 guard 亦為 12/12 通過。此夜景結果只涵蓋香火袋窄義輪廓／暖色檢查，不等於完整安全區與首屏輪廓驗收。

### 待驗

- iPhone/iPad Safari、Android Chrome、桌面 Firefox/macOS Safari、實體觸控與安全區尚無證據；SwiftShader 不能代替真機。
- T1 三回 30 秒效能、GPU 常駐記憶體、真實網路傳輸及完整碰撞／遮擋尚未驗；目前幀樣本不當作 T1 達標。
- BK-04 單檔未交付，斷網離線操作及兩版一致性待驗。
- D4 軌道詞卡已明示未實現計畫，但畫面仍顯示地面軌道；保留為後續歷史呈現偏差，不在 BK-01 修改遊戲。

## Findings

### P1｜正常河岸中央遮蔽超過 A4 上限（產品驗收阻斷）

- **責任／依據：** 產品負責人裁決第一幕是否 G1 前修正；A4 要求樹冠及樹幹全畫面 ≤30%、中央 40%×40% ≤10%。這是已記錄的基線偏差，本輪未改遊戲或放寬門檻。
- **位置／重現：** `docs/bangka-3d/bk01/reference/matrix/<尺寸>/openings.json` 的 `act1-opening.tree`；用原始 `tree-normal.png` 重算。390×844 為 13.95%／27.19%，844×390 為 25.88%／14.94%。12 畫幅有 9 種中央區超標。
- **影響：** 河岸焦點仍被樹遮住過多，不能宣稱符合 A4，也不能據此放行 G1。
- **建議：** 保留本輪失敗證據。產品負責人決定 G1 前修正範圍；若核准調整，主責以同視點重測正常樹與過近負例，並重跑受影響畫幅。
- **驗收證據：** `docs/bangka-3d/evidence/BK-01/review/raw/final-report.json`、`matrix-integrity.json`、`landscape-final/844x390/openings.json`。

### P3｜紅樓地面軌道仍呈現為現存設施（已知基線偏差）

- **依據／位置：** D4 與 F1；第四幕軌道詞卡明示 1928 計畫未實現，但地面仍可見軌道。
- **重現：** 開啟第四幕 `act4-tram-track` 卡並比對 `act4-opening.png`。
- **影響／建議：** 可能讓學生把未實現計畫誤認為已通車。沿用已記錄偏差，後續改為可點計畫圖並保留詞卡定位；不在 BK-01 改遊戲。

## 審查證據

- 四輪 390×844 路線及其原始 JSON、截圖、遮罩、網路、事件、卡片、幀及比較資料：`docs/bangka-3d/evidence/BK-01/review/raw/routes-baseline/`。
- 受審 SHA 844×390 24 分路線及正負控制：`docs/bangka-3d/evidence/BK-01/review/raw/landscape-final/`。
- 60 張圖 SHA／尺寸與 12 個原始樹遮罩像素重算：`docs/bangka-3d/evidence/BK-01/review/raw/matrix-integrity.json`。原圖及矩陣清冊保留於 `docs/bangka-3d/bk01/reference/matrix/`。
- 以最終報告工具核對四輪 routes、40 張 DOM、矩陣及正負控制：`docs/bangka-3d/evidence/BK-01/review/raw/final-report.json`。
- Node Playwright 與 Git 審查證據及完整受審 SHA：`docs/bangka-3d/evidence/BK-01/review/manifest.json`。

## 給 GPT-6.2 Sol 的本輪指令

```text
GPT-6.2 Sol，BK-01 #2 本輪由你負責補正、GPT-6 Luna 複驗；受審 SHA 是 bb7fee6326a2e41943e706b7c1e065fae8674fb6，報告為 docs/bangka-3d/reviews/BK-01-review.md，獨立證據在 docs/bangka-3d/evidence/BK-01/review/。

P1 A4：請保留正常樹中央遮蔽超標的原始失敗，先交產品負責人決定 G1 前修正範圍；本輪不要改 index.html、A4 門檻或測試判定。若產品負責人核准修正，再按同視點重跑正常河岸與過近負例，記錄所有受影響畫幅的遮罩 PNG、opening JSON、前後 SHA 與差異，推送主責分支並交回 GPT-6 Luna 複驗。

本輪沒有其他遊戲程式補正要求。維持 D4 地面軌道與「1928 計畫未實現」詞卡間的已知偏差紀錄，留待後續場景工單處理。真機、效能與 BK-04 離線製品維持待驗，禁止以 SwiftShader 模擬代簽。

請核對差異，保留 24/40 路線、40 DOM 八欄、16 張差集、12×5 圖片與正負控制證據；不得改驗證器、合併、關票或部署。回覆產品裁決狀態、未改遊戲的理由及待驗清單。需要提交新證據時同步更新 docs/bangka-3d/evidence/BK-01/implementation/、Prompt-Use.md，並以完整 SHA 交回原審查者。
```
