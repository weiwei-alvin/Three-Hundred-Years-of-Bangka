# BK-01｜四幕教學與開場基線

GPT-6.2 Sol 補正，交 GPT-6 Luna 獨立複驗。遊戲來源為 main `7b2ac2951ec797c1854b21041e5d7915aacb6bdf`。`index.html` 的 Git blob 是 `f2f809489ba45c60ed947e49c3a1cee56a207b5c`，與前次附件使用的版本相同。現有工作區未取得原 ZIP 與 patch，本次從工單、規格、Luna 報告及 Issue 留言重建。此前的正常河岸病例與歷史覆寫保留為比對依據。 [BK-01 #2](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/2) · [父規格 #1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1) · [Luna 首輪審查](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/4cdb341075135db5fef0d5a249ff4d98f142476a/docs/bangka-3d/reviews/BK-01-review.md)

[驗收與偏差](FINDINGS.md) · [同尺寸四輪比對](reference/routes/compare.json) · [開場矩陣摘要](reference/summary.json)

**2026-12-28 第一幕 A4 補正：** 開場鏡位已調整，補正後證據、重跑指令與前後對照見 [act1-fix/README.md](act1-fix/README.md)。`check-entry.mjs` 預設改讀補正後路線，`reference/` 保留補正前基線。

## 重跑

在要複驗的完整 SHA 上執行。環境使用 Python 3.12、Playwright 1.62.0、Pillow 13.0.0、系統 Chromium 156.0.8078.79、DPR 1、Noto Serif CJK TC 及 SwiftShader。下列指令需要可啟動 Chromium 的環境、本機 loopback 連線，以及遊戲入口原用 CDN 的連線。遊戲既有 Three.js r160 CDN 檔案在本輪抽查的 SHA-256 為 `170c6789f43217c96b3170f4b42fafe135de7f7cd48497a4218f9757ee1d49fa`（669,884 B，未壓縮檔案）。Chromium 路徑可用 `--chromium` 自訂。

```bash
python3 -m venv /tmp/bk01-venv
/tmp/bk01-venv/bin/python -m pip install -r tests/bk01/requirements.txt
/tmp/bk01-venv/bin/python tests/bk01/run.py --mode routes --out /tmp/bk01-routes-recheck
/tmp/bk01-venv/bin/python tests/bk01/run.py --mode matrix --out /tmp/bk01-matrix-recheck
/tmp/bk01-venv/bin/python -B tests/bk01/report.py \
  --routes /tmp/bk01-routes-recheck --matrix /tmp/bk01-matrix-recheck \
  --reference-inventory docs/bangka-3d/bk01/reference/routes/observed-inventory.json \
  --out /tmp/bk01-report-recheck.json
```

`--mode single --size 390x844 --score 40` 可先重播單次。每個模式需指定尚未存在的輸出目錄。報告指令驗證證據完整性，A4 正常河岸達標與否另見輸出的失敗畫幅及偏差表。測試伺服器由版本庫的 `index.html` 供應網站根入口，僅在記憶體的回應加上測試探針。原檔 SHA 與實際回應 SHA 均記在 `environment.json`。正式路線與矩陣都由 runner 提交 `c9f3aafcf33457d78ba14104073fbe4117313775` 啟動，後續提交收錄原始輸出、證據檢核程式與說明。Playwright 用瀏覽器指標點單字簿與 Locate，再等相機跟上。探針從候選像素呼叫遊戲命中判斷以尋找可點位置。正式開卡仍由滑鼠事件觸發；遇遮擋時以鍵盤走動再定位。探針讀取框架、座標、渲染資料與詞卡來源。分數、開卡、換幕、結算與重玩均走網站輸入。

矩陣每個尺寸獨立開啟全新的瀏覽器頁面，從同一入口完成四幕，每幕前 6 張。幕卡與霧退後拍下第一幕、第二幕夜、第二幕日、第三幕、第四幕各一張。路線另外用同一 390×844 尺寸各跑 24 和 40 分兩輪，核對順序、各幕計分、地標、錨點及結算。24 分末幕按 Finish journey；40 分關閉最後一張卡後自動結算。交互證據由 `events.json` 保留，含 Locate、座標、重試、複習與重玩。

### Node Playwright 工具取證

此入口以原始 `index.html` 供應網站，啟動系統 Chromium，依 390×844 基線的指標座標完整重播 24 分路線。用瀏覽器 DOM 核對 ID 順序、24 張卡的八欄、各幕地標與分數、六張後開放換幕、24/40 結算與重玩清零。現有 Python 證據保留兩輪 24／40、12 視窗和 A4 判定。Node 結果是這條 Chromium 模擬路線的工具取證，正常河岸 A4 超標、離線製品與真機項目仍依偏差表處理。 [工具紀錄](../evidence/BK-01/implementation/manifest.json) · [驗收與偏差](FINDINGS.md)

```bash
npm ci --prefix tests/bk01
node tests/bk01/check-entry.mjs
```

預設瀏覽器為 `/usr/bin/chromium`，可用 `BK01_CHROMIUM` 指定其他系統 Chromium 路徑。

## 證據解讀

- `result.json` 留存每幕地標及分數、ID 順序、場景錨點與結算。 `compare.json` 跨輪比較上述欄位；移動的帆船與轎子保留錨點距離，靜態錨點逐項比較。
- `cards.json` 遊玩開卡時讀取 DOM 八欄。 `observed-inventory.json` 保留四幕各 10 項、原教學資料、實際顯示值及兩筆史實覆寫。寺廟卡標明 1738 年動工、1740 年正殿落成；軌道卡標明 1928 市電計畫未實現。結算後複習再比對八欄。
- `openings.json` 附畫面尺寸、相機狀態、HUD 區域與對應 PNG 雜湊。河岸遮罩在獨立渲染器中，以同視點白色像素統計合批後的榕樹網格全輪廓（含樹冠、氣根與樹幹）。負例只改獨立遮罩相機，使用同一 30%／10% 門檻。夜景比對香火袋全輪廓與通過深度遮擋的輪廓，並在原截圖相同區域計數暖色像素。暖色與輪廓測值只反映香火袋這一項。
- `frames.json` 記每次遊戲活動繪圖的時間戳、幀間隔、draw calls、三角形、幾何及紋理等資源計數。 `network.json` 記瀏覽器實際請求及 Resource Timing。 `console.json` 保留警告與例外。Git 證據中的大型 JSON 以 gzip 保留原資料。
- [初版失敗](reference/initial-attempt/) 保留未提交的測試初版在 390×844 首輪 13 張後未開出龍柱卡的原始輸出。初版等待固定時間後仍可能用到上一個相機投影。重建版等待 Locate 的 yaw/pitch 已套用到相機，再查有效像素。Issue 留言中原附件另記載一次固定 150 ms 造成籤筒誤點的觀察，來源可由 #2 查閱。

## 驗收範圍

網站入口的主責證據為 Chromium／SwiftShader 鍵鼠模擬。iPhone Safari、iPad Safari、Android Chrome、桌面 Firefox、macOS Safari、真機方向與觸控、瀏海及工具列安全區、完整 T1 碰撞／遮擋與故障注入、每幕三回 30 秒活動效能、GPU 常駐 bytes、真實裝置網路傳輸與跨裝置複驗仍待驗。現版仍從 CDN 載入 Three.js。離線單檔由 BK-04 交付，製品到手後需在斷網環境獨立測試。 [BK-04 #5](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/5)
