# BK-38 補正自審 · 牆面、屋簷與地面

GPT-6.3 Astra 沿用 `astra/BK-38-art`。使用者指出真機靠近茅草屋時，牆像貼上條紋的紙板。本次修正聚焦實體高低差、簷下暗部與垂邊。四幕構造是教學示意，沒有新增歷史斷言、外部模型、費用或署名。人物供應介面仍由 agy 另交資產。

受測程式與測試為 `c0d71cb38733355c3b0ffd9c6967db05bb1ae623`，對照為 `c4642c4e999a1a3d78396c13d96f6e45e11bb87b`。本輪 Git 與 Playwright 結果列在[上層 manifest](../manifest.json)，前次工具紀錄封存於 [baseline-c4642c4](baseline-c4642c4/manifest.json)。主責自審，未經獨立審查或使用者真機評分。

## 逐項查看

|提交|施工內容與檢查|該次截圖|
|---|---|---|
|b16f558|泥牆每格有弧度，竹篾上下交織，束繩與門柱立體化。檢查門洞淨空與草寮通道。|[正面](steps/b16f558/high-hut.jpg) · [門柱](steps/b16f558/high-jamb.jpg)|
|13c51bb|頂點色沿牆高漸暗，原地表貼圖烘入柱腳和牆根陰影。檢查中段、簷下與牆腳照度。|[正面](steps/13c51bb/high-hut.jpg) · [門柱](steps/13c51bb/high-jamb.jpg)|
|ba15431|兩坡厚草束帶暗底，錯開垂梢與端面。檢查滴水線變化與入口上方淨高。|[正面](steps/ba15431/high-hut.jpg) · [門柱](steps/ba15431/high-jamb.jpg)|
|6b0d8ad|256² 灰泥多尺度噪點加柔化木紋。檢查橫縱向變化及相同種子再現性。|[正面](steps/6b0d8ad/high-hut.jpg) · [門柱](steps/6b0d8ad/high-jamb.jpg)|
|3ca8739|廟門與院牆、街屋窗臺與拉環、紅樓拱石與市場框線。依幕合成一批，檢查立面深度和拾取隔離。|[廟](steps/3ca8739/high-temple.jpg) · [街](steps/3ca8739/high-street.jpg) · [市場](steps/3ca8739/high-market.jpg)|
|c0d71cb|共用低階幾何，效果降級時銷毀高階版本，重建離線單檔。|[高階](after/high-hut.jpg) · [低階](after/low-hut.jpg) · [單檔](after/lite-hut.jpg)|

## 同機位前後比對

以下均為 Chromium 156 的 SwiftShader 軟體 WebGL、390 × 844、DPR 1、模擬觸控。測試固定相機與主動畫迴圈，正式高低階等候對應 GLB，單檔阻斷網路。此處的截圖、三角形與繪製批次只證明對應機位，不代表真機幀率。高階在草寮內景拍完後才注入慢幀，後續切幕重設品質。

|正式高階|補正前|補正後|
|---|---|---|
|茅草屋|[前](before/high-hut.jpg)|[後](after/high-hut.jpg)|
|門柱與牆腳|[前](before/high-jamb.jpg)|[後](after/high-jamb.jpg)|
|草寮|[前](before/high-shed.jpg)|[後](after/high-shed.jpg)|
|竹編內側|[前](before/high-screen.jpg)|[後](after/high-screen.jpg)|
|龍山寺|[前](before/high-temple.jpg)|[後](after/high-temple.jpg)|
|剝皮寮|[前](before/high-street.jpg)|[後](after/high-street.jpg)|
|紅樓|[前](before/high-market.jpg)|[後](after/high-market.jpg)|

低階和離線版另外留存正面與草寮內側各一組，檔名前綴分別為 `low-` 和 `lite-`。原圖收在 before 和 after。分項重播用 [steps.sh](steps.sh)，提交全碼在 [steps.txt](steps.txt)。

## 驗證與風險

- [紅燈](red/) 記錄六項未實作時的失敗。[單元](unit.txt) 43 項全過，正式與單檔 40 張卡片摘要與原基底一致。[單檔](lite-check.txt) 為 811,428 bytes，重建相符。未更改教學命中、碰撞、計分或複習邏輯。
- [降級](../playwright.json) 的自審發現已修正。以 120 幀各 100 ms 觸發第二階段時，舊版仍保留兩份高階幾何。修正後釋放兩份，六座屋的外層從 26,576 降為 18,480 個三角形，六個外層都不參與拾取。高階門柱機位 24 批及 64,920 三角形。四幕近景各新增一個繪製批次，資料見 [基底](before.txt) 和本輪工具輸出。高低階仍沿用 [24、30、55](quality.txt) 和原本的連續慢窗觸發條件。
- [遮蔽矩陣](matrix.txt) 正式與離線各 12 組，[全部符合](occlusion.txt) BK-11 參照容差 0.0001。兩版 390 × 844 中央皆為 0，全畫面皆為 0.044747。最大中央值 0.028699，低於 0.10。正式版第一個畫幅等待渡口與漁網完成，迴圈凍結後調整尺寸，另以放大樹冠驗證負對照。
- [棚舍](shelters.txt) 雙次重建和三張紋理視覺等價驗證通過。[發布資產](release.txt) 沒有更換，陶罐 SHA-256 仍為 `a610a703caa26e6836ab99ca6c176a3f34679cd845e75133e89ac2abfced7f59`。
- [實走與拾取](fallback.txt) 正式高低階、單檔和 GLB 回應 404 四種情況均通過。第一幕四個地標的可見像素皆大於零。高階五個近景最多 44 批、65,355 三角形，低階最多 41 批、53,797 三角形。高轉低、低轉簡模各釋放 9／9，轉場追蹤 78／78 各一次。Canvas 只驗證切換與撤下模型，未以 Canvas 判斷美術。
- [今昔對照](render.txt) 正式與斷網單檔共八次，同機位比對、分界兩端、返回原視角、分數保持及材質紋理檢查通過。另交可離線比對的 11 組同機位原圖。瀏覽器禁止直接導覽 file 網址，改為離線載入完整 HTML 內容測試圖片解碼與按鈕。直接開檔待驗。

### 自審發現

P0、P1 未發現未修正的功能缺陷。P2 保留開場秒數風險。執行 `node tests/art/opening.mjs`，以全新瀏覽器頁面從本機 HTTP 導覽至標題幕隱藏為止。沒有改時鐘或停用正式主迴圈。首輪與其他驗證並行，另將兩個版本依序各量一次。下表為秒，DPR 1，強制高階。

|條件|390 × 844 退幕|渡口就緒|1120 × 680 退幕|渡口就緒|
|---|---:|---:|---:|---:|
|[c0d71cb 並行](opening.txt)|9.277|9.54|12.424|12.661|
|[c4642c4 單獨](baseline-opening.txt)|7.577|7.672|10.101|10.197|
|[c0d71cb 單獨](serial-opening.txt)|5.999|6.095|8.822|8.936|

以上為共享雲端的軟體繪製診斷，退幕超過 5 秒。單次讀數不足以判定效能變化，真機 ≤5 秒不能簽核。建議在同一實機重測基準與本版，分別記錄腳本啟動、首幀、退幕和第一次操作回饋。P3 未發現其他待修項目。

## 重播方式

在專案根目錄備妥 Node、Playwright、Chromium、Blender 與既有相依套件。工具使用的 Chromium 路徑由 CHROME_PATH 指定。本機包裝器只補上 `--disable-gpu-compositing --disable-accelerated-2d-canvas --disable-dev-shm-usage`。測試版本以本報告開頭 SHA 為準。先在另一目錄保留本報告隨附的兩支重播腳本。

```bash
set -eu
e=docs/bangka-3d/evidence/BK-38/implementation/walls
out=$(mktemp -d)
bash scripts/verify-environment.sh BK-38
node --test tests/art/*.test.mjs tests/bundle-e/{visit.test,module-contract.test}.mjs scripts/tool-evidence.test.mjs
node scripts/build-bk04.mjs --check
node tests/river/quality.mjs
node tests/bundle-e/release.mjs
node tests/bundle-e/shelters-asset.mjs
SHOTS="$out" node tests/art/walls.mjs high low lite
node --input-type=module < "$e/masks.mjs" > "$out/matrix.txt"
node tests/art/occlusion.mjs "$out/matrix.txt"
node tests/art/render.mjs high lite
node tests/bundle-e/scene.mjs high low lite broken
bash "$e/steps.sh" "$out"
node tests/art/opening.mjs
node scripts/verify-tool-evidence.mjs c4642c4e999a1a3d78396c13d96f6e45e11bb87b BK-38
```

前版近景使用同一機位，從 b16f558 取出 `tests/art/walls.mjs`，在 c4642c4 站台根目錄執行。開場量測使用各版未插樁的頁面和相同的 DOM 觀察器。各組結果只可在其測試條件下解讀。

## 待驗與交接

請獨立審查者以固定 SHA 復測兩棟屋出入、射線空隙、竹編降級、今昔切換與四幕牆腳。真機以原驗收網路條件、冷快取多次測量開場及路線幀率，再由使用者走近茅草屋，沿牆移動、抬頭看簷底、進草寮看竹編，判定是否「不平面」。未取得真機秒數、實拍與主觀結論，保留待驗。未合併、部署或關票。
