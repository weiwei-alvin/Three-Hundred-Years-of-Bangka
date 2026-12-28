# BK-05 獨立審查報告｜同站載入渡口樣本並在故障時繼續探索

- **工單**：BK-05（[#6](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/6)），父規格 [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)
- **裁決**：建議接受（限本報告列出的模擬環境範圍）。阻斷事項 0 項。真機、E2／E5 實測與直接開檔真機驗收待驗。
- **實作主責／補正責任**：GPT-6.3 Astra
- **獨立審查／複驗責任**：Claude
- **下一個動作**：使用者裁決是否放行。GPT-6.3 Astra 本輪無須補正；四項 P3 為可延後建議。

## 一、版本

|項目|值|
|---|---|
|Repository|weiwei-alvin/Three-Hundred-Years-of-Bangka|
|受審分支|bundle-b-astra|
|受審完整 SHA|c74faf5b34239c6e9f58be8a8cf66e157494d57a（2026-12-28 git ls-remote 確認遠端與指定 SHA 一致）|
|包 A 基準|bundle-a-agy 指定 SHA 4f80ed6d03e0a4fdd5644cccac03071e43b45771；遠端分支已前進到 3d8b3309a4920ba6242e93af647cbd6302b2b0ad（只多一個 docs/bangka-3d/AI-ASSIGNMENTS.md 文件提交），審查仍以 4f80ed6 為準|
|BK-05 原始實作／取證|3e80eea9c88c6f9f4d7bee913f47746494bb89f4／f86a7e1cb7d17ddcae93efbda20aaac6004556b6|
|包 B 最新程式來源|e94d04bfaef9facde97fa60bd7b9a038a9c1deb2（c74faf5 相對 e94d04b 只改證據與文件）|
|審查分支|review/bk-05-claude（自 c74faf5 建立；遠端原本不存在此分支）|
|差異範圍|4f80ed6..c74faf5 共 45 檔。BK-05 相關：index.html、vendor/three-0.160.0/gltf.js、assets/ferry.glb、scripts/build-delivery.mjs、scripts/build-bk04.mjs、dist/bangka-lite.*、tests/bundle-b/delivery.mjs、validate.mjs、package*.json。其餘為 BK-06 棧道（assets/pier、pipeline/pier、walk/pier/publication 測試）|

## 二、測試環境

|項目|版本|
|---|---|
|作業系統|Ubuntu 24.04.5 LTS 雲端容器（Linux 6.18，x86_64）|
|Node.js／npm／Git|22.24.0／10.9.9／2.43.0|
|Playwright|1.52.0（鎖檔版本，npm ci 安裝）|
|瀏覽器|Chromium 137.0.7151.0 headless。Playwright 官方下載站被本環境網路政策拒絕，改從 npm 取得 @sparticuz/chromium 137.0.1 的 Chromium 執行檔。主責使用 Chromium 156，兩者版本不同|
|WebGL|WebGL2 與 WebGL1 可用，ANGLE Vulkan SwiftShader（軟體算繪）|
|Three.js|vendor/three-0.160.0/three.min.js，SHA-256 170c6789…49fa，與 npm three@0.160.0 build/three.min.js 位元組相同|
|glTF Validator|Khronos gltf-validator 2.0.0-dev.3.10（npm 官方 JS 版）|
|HTTP|審查自寫的本機 node:http 伺服器（逐路徑故障注入）與主責 tests/bk01/server.mjs|
|繁體中文|zh-Hant 文字實際算繪正常（字型截圖見執行紀錄）|

本環境全部為桌機 Chromium 模擬，不能代替實體 iPhone、Android 或 Safari。

## 三、重跑主責測試與工具

原始輸出在 evidence/BK-05/review/logs/。

|命令|結果|
|---|---|
|bash scripts/verify-environment.sh BK-05（npm ci 前）|BLOCKED：gltf-validator 模組不存在，exit 1（01-…log）|
|npm ci 後再跑|git 2.43.0、playwright 1.63.0（全域 CLI；測試實際載入鎖檔的 1.52.0）、gltf-validator 2.0.0-dev.3.10，exit 0|
|node tests/bundle-b/validate.mjs assets/ferry.glb assets/pier/high.glb assets/pier/low.glb|PASS，三件 0 錯誤 0 警告|
|node tests/bundle-b/delivery.mjs（CHROME_PATH 指向上述 Chromium）|PASS，四故障、重試、Canvas 1/10，晚到解析在第二幕釋放|
|node tests/bundle-b/walk.mjs|PASS，lite／high／low 點渡口兩次皆 1/10，兩 LOD 走到板尾不越界|
|node scripts/build-bk04.mjs --check|PASS，763,089 B，dataMatchesIndex=true|
|node --test scripts/tool-evidence.test.mjs|PASS|
|node scripts/verify-tool-evidence.mjs f86a7e1 'BK-05 BK-06'|PASS，verified BK-05, BK-06|
|node scripts/verify-tool-evidence.mjs origin/bundle-a-agy 'BK-05 BK-06'|FAIL：missing new docs/bangka-3d/evidence/BK-04/implementation/manifest.json。屬 BK-04 既有缺件，不計入 BK-05|

## 四、獨立高風險測試

審查腳本全部放在 evidence/BK-05/review/，從庫根執行：

```bash
npm ci
CHROME_PATH=<chromium> BASELINE_ROOT=<4f80ed6 的工作區> node docs/bangka-3d/evidence/BK-05/review/run-all.mjs
```

腳本只做觀察：記錄 renderer、正在算繪的場景與相機、每次 GLB 解析結果的 dispose 事件、事件監聽數與 requestAnimationFrame 次數。故障只注入在網路回應與 GLTFLoader.parseAsync 的時間點。全程沒有改寫 found、分數或幕別，也沒有直接呼叫 card()。詞卡一律以真實滑鼠點擊開啟，必要時先用 HUD 單字簿的 Locate 轉向，再點畫面中心。

## 五、逐項驗收結果

判定代號：PASS 實測通過、FAIL 實測失敗、BLOCKED 環境或前置阻斷、NOT RUN 尚未測試、SIMULATED 模擬環境通過、DEVICE PENDING 真機待驗。本報告的 PASS 均在上述 Chromium SwiftShader 模擬環境取得。

### 01 同站資源與引擎

|項目|預期|實際|判定|證據|
|---|---|---|---|---|
|Three.js 核心只載入一次|一份 three.min.js|入口只請求一次；gltf.js 以 esbuild 外部化 three，內容不含 REVISION，重建後位元組相同|PASS|out/extras.json X3、logs/40-rebuild-reproducibility.log|
|引擎與 loader 版本相容|r160 + r160 GLTFLoader|gltf.js 由 three@0.160.0 的 GLTFLoader 建置，重建 SHA-256 5ebd6a41… 與提交一致|PASS|logs/40-…log|
|不依賴外站 CDN|零跨站請求|全部請求同站；GLTFLoader 內嵌貼圖以同站 blob: 讀取|PASS|out/extras.json X3|
|只請求當幕增強資源|第一幕才載 GLB 與 loader|第二至四幕零 GLB 請求；每輪重玩只載一次 GLB，loader 全程一次|PASS|out/contract.json C1 rounds|
|無付費 API 或未核准依賴|無|新增依賴為 devDependencies（esbuild、gltf-transform、validator、playwright 等），執行期無外部服務|PASS|package.json|
|首屏必要資源|≤1.5 MB|index 91,301 B + three.min.js 669,884 B = 761,185 B；增強件 gltf.js 47,167 B + high.glb 518,364 B 另計|PASS（大小）|out/extras.json X3|
|E2 時間門檻（10 Mbps／80 ms RTT）|中位 ≤5 秒等|未以規格網路條件量測；本機無節流到幕卡退場約 6.6–7.2 秒（SwiftShader）|NOT RUN／DEVICE PENDING|out/faults.json tSettledMs|

### 02 簡模先行

|項目|預期|實際|判定|證據|
|---|---|---|---|---|
|GLB 未完成時簡模可操作|可走、可點|回應扣住 12 秒期間 data-ferry=loading，鍵盤移動 1.05 m，點渡口開卡 1/10|PASS|out/faults.json F12|
|載入期間取得六張詞卡|可以|回應扣住時從入口取 6 張（含 ferry），第 6 張後出現下一幕|PASS|out/races.json R1、out/R1-act1-loading-simple.png|
|不阻塞課堂流程、不黑屏|無黑屏或無限 loading|所有故障案例皆回到可玩的簡模；逾時 12.0 秒收尾|PASS|out/*-fallback.png|
|增強模型出現後選取一致|點可見棧道開渡口卡|走上棧道後以射線找出可見增強棧道點，正式取證重跑抽 11 點（預跑 13 點）逐一實點，全部開 ferry pier|PASS|out/contract.json C2、out/C2-enhanced-pier-view.png|
|碰撞一致|不越界|主責 walk.mjs 重跑，high／low 走到 z≈-14.3 再側移不超過 x=1.13|PASS|logs/12-walk.log|

### 03 故障回退（每案全新頁面，從入口進場）

每案都檢查：回退簡模、仍可走、原渡口卡 1/10、重點一次仍 1/10（Field notes）、重試成功後恰好一個增強模型且舊渡口隱藏、重試後點卡仍 1/10、無 pageerror／unhandledrejection、失敗後場景不殘留模型。

|案例|注入方式|觀察到的錯誤|判定|
|---|---|---|---|
|HTTP 404|伺服器回 404|Error: HTTP 404|PASS|
|HTTP 500|伺服器回 500|Error: HTTP 500|PASS|
|損毀 GLB（亂碼）|200 回 "bad"|RangeError（DataView）|PASS|
|損毀 GLB（截半）|200 回前半位元組|Error: GLB（長度不符）|PASS|
|空白回應|200 空內容|RangeError（DataView）|PASS|
|解碼失敗|合法 GLB 標頭，accessor 指向不存在的 bufferView|TypeError（GLTFLoader 解析）|PASS|
|必要解碼器缺失（Draco）|extensionsRequired 加 KHR_draco_mesh_compression|No DRACOLoader instance provided|PASS|
|必要解碼器缺失（Meshopt）|extensionsRequired 加 EXT_meshopt_compression|setMeshoptDecoder must be called|PASS|
|loader 模組缺失|gltf.js 回 404|Error: loader；重試重新載入 loader|PASS|
|網路中斷（連線切斷）|伺服器 destroy socket|TypeError: Failed to fetch|PASS|
|網路中斷（離線）|Playwright 以 internetdisconnected 中止|TypeError: Failed to fetch|PASS|
|超過 12 秒逾時|回應扣住 13 秒以上|請求開始後 12.0 秒中止（net::ERR_ABORTED），伺服器記錄用戶端已離開；之後放行也不出現模型|PASS|
|載入期間切幕|見 04 R1、R2|—|PASS|
|失敗後重試|上列每案|皆成功且不重計分|PASS|
|重複快速重試|5 次連點重試鈕|只發 1 次新請求，恰好 1 個增強模型，未誤開詞卡|PASS（R5）|
|WebGL context loss（就緒後）|WEBGL_lose_context|轉 Canvas，增強件 3 幾何 3 材質 1 貼圖全數 dispose，舊渡口恢復可見，點卡 1/10，可取 6 張並進第二幕|PASS（R6）|
|WebGL context loss（載入中）|回應扣住時中斷|請求被中止，放行後無模型，Canvas 點卡 1/10|PASS（R7）|
|WebGL 不可用|getContext 回傳 null|開場即 Canvas，零 GLB 與 loader 請求，點卡 1/10，可取 6 張|PASS（R8）|

Canvas 模式的 ≥15 FPS 與輸入回饋 p95 ≤200 ms 未量測（SwiftShader 無代表性）：DEVICE PENDING。原始資料：out/faults.json、out/races.json。

### 04 跨幕非同步競態

|情境|預期|實際|判定|
|---|---|---|---|
|A–G：入口 GLB 回應扣住，載入中取 6 張，正常切到第二幕，第二幕完全顯示並等待 8 秒後才放行|舊模型不掛入第二幕、不加分、資源不增加|切幕時請求仍在 loading；伺服器記錄請求被用戶端中止；放行後第二幕 enhanced=0、解析次數 0、0/10、日誌 6/40、幾何與貼圖計數不變、零新請求|PASS（R1）|
|晚到的解析結果（真解碼完成後扣住）在第二幕放行|幾何、材質、貼圖釋放|3 幾何、3 材質、1 貼圖全部收到 dispose，未掛入場景，第二幕 0/10|PASS（R2）|
|重試後舊請求才成功（順序顛倒）|舊結果丟棄並釋放，只留一個|12 秒看門狗回退、重試就緒後再放行舊結果：舊結果全數 dispose，場景仍只有 1 個增強模型，狀態維持 ready，點卡 1/10|PASS（R3）|
|重試後舊請求才失敗|狀態不被打回 fallback|舊解析遲到拋錯不影響，維持 ready，1 個模型，無例外|PASS（R4）|
|切幕後立即重玩、多次進出場景|重玩清零、資源不逐輪增加|五輪 1→2→3→4→重玩：每輪 GLB 1 次、loader 共 1 次、renderer 1 個；第一幕靜置 10 秒後幾何/貼圖/程式為 27/4/11（第一輪）與 28/4/13（第二至五輪，不再增加）；重玩後 0/10，渡口點兩次 1/10|PASS（C1）|
|已取消請求仍回傳結果|丟棄|R1（網路）、R2（解析）、R7（中斷時）皆丟棄|PASS|

第二幕約開場 5 秒時會因既有晝夜轉場多上傳 1 個幾何，與 BK-05 無關；R1 已等計數穩定後才比較。JS heap 只取得 Chromium 量化後的 performance.memory（19.3 MB 不變），不足以判定 E5 的 10% 門檻：N/A。

### 05 詞卡與教學契約

|項目|預期|實際|判定|
|---|---|---|---|
|act1-ferry ID 不變|不變|DATA 與 bake 綁定未改；簡模、樣本 GLB（?pier=sample）、high、low 都開 ferry pier|PASS|
|實體、徽記、Locate|指向正確|實體點擊（640×360 開場座標、棧道上 11 點）與 Locate 後中心點擊都開 ferry；手機模擬觸控點 low.glb 也開 ferry|PASS（手機為 SIMULATED）|
|同卡重點只計一次|一次|所有故障、重試、Canvas 案例都維持 1/10|PASS|
|5 張鎖、6 張可前進|如規格|四幕皆在第 5 張後無下一幕鈕、第 6 張後出現|PASS|
|複習不加分|不變|日誌複習 ferry 前後皆 10/10|PASS|
|切幕及降級不遺失進度|保留|Canvas 降級後保留 1/10 並續玩；切幕後日誌 6/40|PASS|
|其他 39 張未退步|與包 A 相同|同一套 Locate+中心點擊流程跑完整 40 卡，受審版與包 A 4f80ed6 的逐卡結果（開到的卡、分數、下一幕鈕）完全相同，皆 37/40。差異 3 張（第二幕 temple、stone-lion 會先開到相鄰卡，第三幕 abacus 中心點不到）在包 A 同樣出現，屬既有 Locate 精度，與本票無關|PASS（無退步）|

徽記地環（ring）沒有單獨設計點擊案例：NOT RUN。

### 06 資源與生命週期

|項目|實際|判定|
|---|---|---|
|geometry／material／texture dispose|releaseModel 依所有權收集並 dispose；R2、R3、R6 監聽到全部事件|PASS|
|共用資源|增強模型不與簡模共用幾何或材質；簡模 resources 由 build() 換幕時釋放，與增強件分開|PASS|
|事件監聽|五輪後 webglcontextlost 等監聽數與第一輪相同，未逐輪增加；重試鈕以 onclick 單一屬性綁定|PASS|
|animation frame|每秒 rAF 次數第一至五輪一致（SwiftShader 約 12–13 次），未出現重複迴圈|PASS（SIMULATED）|
|重複 loader 或 renderer|loader 只建一次（失敗才重載），WebGLRenderer 一個|PASS|
|已取消請求|網路層中止，解析層丟棄並 dispose|PASS|
|Canvas 回退後|舊 renderer 由 useCanvas 呼叫 dispose，增強件已釋放|PASS|
|GPU 記憶體、程序記憶體 10% 門檻|renderer.info 計數可讀；記憶體位元組不可讀|N/A，待 BK-35／真機|

### 07 模型合法性與完整性

|檔案|格式|Validator|三角面|外部 URI／擴充|來源|
|---|---|---|---|---|---|
|assets/ferry.glb|glTF 2.0|0 錯誤、0 警告、0 info|12|無|scripts/build-delivery.mjs 以 BoxGeometry 自製；在 git archive 副本重建，SHA-256 9e580432… 與提交相同|
|assets/pier/high.glb|glTF 2.0|0 錯誤、0 警告、1 info（NODE_EMPTY /nodes/1）|9,024|無|BK-06 自製棧道，manifest 與 PROVENANCE 標專案自製、NT$0|
|assets/pier/low.glb|glTF 2.0|0 錯誤、0 警告、1 info（NODE_EMPTY /nodes/1）|4,860|無|同上|

NODE_EMPTY 是刻意保留的 act1-ferry-anchor 錨點節點，不是警告。三件均內嵌緩衝與 PNG，無外部貼圖、無付費素材。棧道權利與年代推定已由 BK-06 複驗另行核對，本報告不重複判定。完整報告：out/*.report.json、out/models.json。結果：PASS。

### 08 離線版與跨票回歸

|項目|實際|判定|
|---|---|---|
|修改 BK-04 建置的必要性|index.html 的 loadThree 由 CDN 改同站，原腳本逐字比對舊 CDN 區塊必然失敗；改為擷取 loadThree 邊界後再內嵌引擎，屬必要且最小的修改|PASS|
|仍能建置、可重現|--check 通過；git archive 副本重建 dist/bangka-lite.html SHA-256 6b0eb4ed… 與提交相同，763,089 B ≤2 MB|PASS|
|引擎內嵌、不依賴網路|無 script src，THREE.REVISION=160，斷網零請求；增強載入不啟動（重試鈕隱藏，說明只列簡模署名）|PASS|
|離線 setContent|斷網開啟，渡口兩次 1/10，取 6 張出現下一幕|PASS（SIMULATED）|
|離線 file://|headless Chromium 137 斷網 file:// 直接開啟，同樣通過；主責環境曾被政策拒絕，兩者分開列示|PASS（SIMULATED）；真機直接開檔 DEVICE PENDING|
|BK-06 補正回歸|主責 walk.mjs、delivery.mjs 重跑通過；預設改載 pier/high（粗指標 low）後故障與競態全數通過|PASS|

### 09 WebGL 中斷時的 trim 警告

- 只在「404 回退 → 點卡 → 重試就緒 → 點卡 → loseContext」這個順序重現；就緒後立刻中斷、就緒 2 秒後、載入中、單純開卡後中斷都沒有出現。
- 來源：three.min.js r160 的 WebGLProgram 首次 getUniforms 時呼叫 getProgramInfoLog(...).trim()。context 已遺失時 WebGL 回傳 null，所以拋出 TypeError。堆疊：WebGLProgram D → getUniforms → renderBufferDirect → WebGLRenderer.render → index.html draw()。
- 例外在 draw() 的 try/catch 內同步捕捉，立即轉 Canvas。沒有 pageerror、沒有未處理 Promise rejection；增強件 3 幾何、3 材質、1 貼圖全部 dispose，舊渡口可見；之後點卡 1/10、取 6 張並進第二幕 0/10。
- 判定：r160 既有限制下的可接受警告，不是 BK-05 缺陷。原始紀錄：out/webgl-warning.json。

## 六、Findings

本輪沒有 P0、P1、P2。

### BK05-R1｜P3｜主責測試缺漏：未涵蓋網路延遲跨幕與真實缺解碼器

- 是否阻斷：否。責任人：GPT-6.3 Astra（可延後）。
- 規格依據：工單驗證方式「延遲回應到切幕後，分別注入四種故障」；TOOLS.md「延遲時先切幕再放行」。
- 位置：tests/bundle-b/delivery.mjs:35、39 以覆寫 parseAsync 拋錯模擬缺解碼器；:66–87 只扣住解析結果再切幕。
- 重現：閱讀測試內容；以 git grep 'decoder' 確認沒有真實 extensionsRequired 案例，也沒有在切幕前扣住網路回應的案例。
- 預期：主責回歸測試能抓到網路層晚到與真實缺解碼器。
- 實際：實作在本審查 F07、F08、R1 實測通過，但主責自己的測試不會在日後回歸時發現這兩類退步。
- 影響：日後改動 loadFerry 時的回歸保護不足。
- 建議：把 R1（網路回應扣住→取 6 張→切幕→放行）與 F07（GLB 加 KHR_draco_mesh_compression 為必要擴充）的等價案例加入 tests/bundle-b/delivery.mjs，並補 HTTP 500 與空白回應。
- 複驗條件：新案例在現行實作通過；把 loadFerry 的 visit!==scene 檢查暫時拿掉時，新案例會失敗。

### BK05-R2｜P3｜載入時序沒有分段記錄

- 是否阻斷：否（真機時序本來就待驗）。
- 規格依據：工單預期交付成果「載入時序」；E2「把下載、解碼、首幀、解除操作鎖分開記錄」。
- 位置：docs/bangka-3d/evidence/BK-05/implementation/playwright.json 只有事件順序文字，沒有時間戳。
- 實際：本審查在模擬環境補充了部分時間：增強請求在解除操作鎖後才發出；逾時在請求開始後 12.0 秒中止。解碼與首幀沒有分開計時。
- 建議：在測試加一份時序紀錄（解除操作鎖、請求開始、回應結束、parseAsync 完成、掛入場景、首幀），桌機模擬與真機分開保存。
- 複驗條件：證據內有分段時間戳，並標明環境。

### BK05-R3｜P3｜Canvas 模式切幕後 data-ferry 顯示 simple

- 是否阻斷：否，玩家看不到。
- 位置：index.html:1067 travel() 一律 ferryStatus('simple')；useCanvas（:367）設定的 canvas 會被覆寫。
- 重現：WebGL 不可用時開場（R8）data-ferry=simple；或 context loss 後進第二幕（R6）。
- 預期：Canvas 模式下狀態維持 canvas。
- 影響：只影響測試掛鉤與診斷，主責與審查測試都以此屬性判斷狀態。
- 建議：travel() 內在 render.software 時保留 canvas。
- 複驗條件：R6、R8 情境的狀態屬性為 canvas，原有測試仍通過。

### BK05-R4｜P3｜重試鈕只有中文且位置貼近場景物件

- 是否阻斷：否。
- 位置：index.html:116「重試載入渡口」，right:var(--side)、top:42%。
- 實際：其他控制項為英中雙語（例如 Retry · 重試）。640×360 回退畫面中，按鈕在右側中段，靠近徽記（out/F01-http404-fallback.png）。按鈕高 44 px，符合觸控下限。
- 建議：改為雙語標籤（例：Retry pier · 重試載入渡口），並在 BK-07 畫面矩陣確認不遮住徽記與文字。
- 複驗條件：直橫向畫面矩陣中按鈕不遮住徽記，文字雙語。

## 七、跨票影響

- **BK-02**：包 A（4f80ed6）的 BK-02 是獨立的 src/bk02/ferry-proxy.js 與 dist/bk02-ferry.html，沒有整合進 index.html。BK-05 自行採用「舊渡口網格留在射線清單當選取代理」的作法，與 BK-02 成果並存但未共用。包 A 沒有 BK-02 工具證據 manifest。
- **BK-03**：無影響。BK-05 的樣本與棧道都是專案自製，未使用陶罐素材。
- **BK-04**：BK-05 修改 scripts/build-bk04.mjs 屬必要（見 08）。離線版建置、重建與 --check 均通過。包 A 仍缺 docs/bangka-3d/evidence/BK-04/implementation/manifest.json，對 bundle-a-agy 驗證整包失敗；這是 BK-04 既有缺件，不歸為 BK-05 已通過的證據。
- **BK-06**：預設路徑改為 pier/high.glb（粗指標 low.glb）後，BK-05 的故障、競態、選取與碰撞皆通過；未見回歸。BK-06 本身已由 GPT-6.2 Astra 複驗，本報告不沿用其結論。
- **G1**：E2 首屏時間、E4 Canvas 幀率與回饋、E5 記憶體門檻、T1 手機 Safari 實機均未在本環境驗收。另外 main 已合併 BK-01 開場鏡位補正（PR #43，31f6816），包 A／包 B 都建立在較舊的 c4d770d，尚未包含此修正。包 B 合入 main 時，主責與審查測試中依開場座標點擊的案例（例如 640×360 的 (320,215)）需要重跑。BK-01 河岸 A4 遮蔽超標的既有紀錄仍須保留。

## 八、尚待驗證

- 真機：iPhone Safari、Android Chrome 的載入、觸控、Canvas 回退與 context loss：DEVICE PENDING。
- 效能：E2 規格網路條件下的五次首屏與增強就緒、E4 Canvas ≥15 FPS 與 p95 ≤200 ms、E5 記憶體增幅：DEVICE PENDING／N/A。
- 外部環境：遠端 GitHub Actions（本輪未開 PR）、包 A 的 BK-04 證據：BLOCKED（前置）。
- 其他：直接在真機開離線單檔 DEVICE PENDING；徽記地環單獨點擊 NOT RUN；webglcontextrestored 後是否回到 WebGL 未設計（目前設計為留在 Canvas）。

## 九、給 GPT-6.3 Astra 的指令

```text
GPT-6.3 Astra，BK-05（https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/6）本輪無須補正。

Claude 已在 bundle-b-astra 的 c74faf5b34239c6e9f58be8a8cf66e157494d57a 完成獨立審查，建議接受（限 Chromium 137 SwiftShader 模擬環境），阻斷 0 項。報告：review/bk-05-claude 分支 docs/bangka-3d/reviews/BK-05-review.md；證據：docs/bangka-3d/evidence/BK-05/review/。

可延後建議（不影響本輪放行，若要處理請另開補正輪並交回 Claude 複驗）：
1. BK05-R1：在 tests/bundle-b/delivery.mjs 補「網路回應扣住→取 6 張→切幕→放行」與「GLB 以 KHR_draco_mesh_compression 為必要擴充」兩案，並補 HTTP 500、空白回應。不得改動 index.html 的載入行為來配合測試。通過標準：現行實作通過，暫時移除 visit!==scene 檢查時新案例失敗。
2. BK05-R2：保存分段載入時序（解除操作鎖、請求開始、回應結束、解析完成、掛入場景、首幀），桌機模擬與真機分開標示。
3. BK05-R3：index.html travel() 在 render.software 時保留 data-ferry=canvas。重測 WebGL 不可用開場與 context loss 後切幕。
4. BK05-R4：重試鈕改雙語，並在畫面矩陣確認不遮住徽記。

外部待驗維持：真機 E2／E4／E5、iPhone Safari、直接開啟離線單檔、遠端 CI。包 A 的 BK-04 manifest 缺件由 BK-04 權責方處理。包 B 合入 main 前需在含 PR #43（BK-01 開場鏡位）的基底重跑 BK-05 測試。若處理上述建議，完成後回歸、檢查差異、commit、push，回傳完整 SHA、提交連結與逐項結果，交回 Claude 複驗。
```
