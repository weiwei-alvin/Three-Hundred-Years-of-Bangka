# 艋舺三百年｜包 E 接入正式河岸

GPT-6.3 Astra ｜ BK-11 #12、BK-12 #13、BK-04 單檔同步

|版本|提交|
|---|---|
|包 D 基準|3327d02fe9b79e97c86f14f58f2b87aeec42a0bc|
|[Draft PR #47](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/pull/47) 指定來源|8b29da2cb73e2a40c02c19edcb7a998b69904de4|
|上輪受測程式|ad35a330ebd2b9fd0b3db3d2b3b7ce0fee3d04a8|
|astra/BK-11-BK-12-pr47 本輪受測提交|a6338ac8a3b98a957b0a6ebde8dbd28afad84c62|

本次從 PR #47 的指定提交建立獨立分支，沿用前輪 Astra 的接入程式與測試，重新建置、跑測試及產生工具紀錄。未修改上游 GLB、渡口及河岸資產。三份工具清單置於 docs/bangka-3d/evidence/BK-{04,11,12}/implementation/manifest.json。本文位於 BK-11 的 implementation 目錄，其他兩票以相同目錄結構歸檔。

## 重新驗證的範圍

本輪在相同交付分支重建單檔，重新檢查票證、工具、模型、互動和 GPU 釋放。兩次受測提交之間，除了取證與指令紀錄，只改了 tests/bundle-e/scene.mjs。下列差異檢查應為空。沿用上輪同一程式的 Blender 雙建、24／40 雙路線、遮蔽矩陣、Canvas 路線及冷啟動結果，原始資料仍在同目錄。本輪重新匯入 Blender、核驗 GLB、比對單檔、重跑 35 項測試及四種場景，並增加跨幕釋放檢查。

```bash
git diff --exit-code ad35a33 a6338ac -- index.html dist src assets pipeline
node --input-type=module < docs/bangka-3d/evidence/BK-11/implementation/windows.txt
```

舊版測試在 DPR 0.35 下等待 low 逾時，見 partial-window-failure.txt。測試先前固定餵入 120 個 100 ms 慢幀。若正在累計的第一個 3 秒視窗已有足夠快幀，該視窗可能合格，剩餘時間就不足以連續完成兩次降級。現在以正式監測器回報的品質級為準，最多額外等待一個視窗，超過就失敗。高低階的 GLB 實際載入及 dispose 斷言均保留。windows-result.txt 覆蓋 24、30、55 各 188 種起始偏移，564 組全過。正式品質門檻及程式碼不變。

## 實作與自審

- 兩座主屋沿用原標記，門框淨寬 1.32 m、高 2.08 m。用 5／7 個局部旋轉碰撞盒取代整棟實心矩形。走近門楣時眼高平順降至 1.78 m。為保留完整工作區，僅右側工作臺的玩家緩衝取 0.139 m，其餘保留 0.26 m。每 0.1 m 掃過草寮含邊界的 957 點。四座背景屋不加入詞卡或計分，模型與簡模都維持非互動。
- 同站 GLTFLoader 搭配兩個 createBundleELoader，12 秒逾時，依 CSS 投影高 160／48 px 與 10% 遲滯選階。背景最高 low，進入房內保留近景。相同下載只在當幕共用，解碼後各自擁有材質、幾何和紋理。使用河岸既有半球光、方向光和簡模烘焙陰影。切換時只讓可見版本擁有射線。切幕、Canvas 和簡模降級時 cancelAll 並釋放模型，遲到解碼不能跨幕掛載。
- 網線保留真實開孔。射線落在開孔且後方有遠帆時排除跨孔開卡。扁擔地環固定於世界座標 [3.06,0.06,5.36]。陶罐模型 y=0、標記 y=0.06，沿用原始 SHA-256 a610a703caa26e6836ab99ca6c176a3f34679cd845e75133e89ac2abfced7f59。兩版共用 pickGearHit。正式版說明列出五件素材的作者、來源、授權及推定說明，排除退件候選。
- Canvas 路線先在本輪接入版重現 12.33 FPS 的失敗，見 canvas-before.txt。修正後僅在實際 CPU 繪製連續五幀各超過 1/15 秒時，將 Canvas 的最高像素數由 490,000 降至 150,000。這會降低慢速相容模式的清晰度。相機、CSS 點選範圍、WebGL 分級和原驗收下限都保持不變。

## 怎麼重跑

先 npm ci，將專案 node_modules/.bin 與 gltf-transform CLI 4.5.1 加入 PATH，安裝 Blender 並設定 CHROME_PATH。環境及工具版本見 probes.txt。雲端 Chromium 使用 SwiftShader。矩陣與 Canvas 測試使用的啟動包裝腳本在 /usr/bin/chromium 參數前加上 --disable-gpu-compositing --disable-accelerated-2d-canvas --disable-dev-shm-usage。

```bash
for n in 04 11 12; do bash scripts/verify-environment.sh BK-$n; done
node scripts/build-bk04.mjs --check
node tests/bundle-e/shelters-asset.mjs
node tests/bundle-e/gear-asset.mjs
node tests/bundle-e/release.mjs
node --test scripts/tool-evidence.test.mjs tests/bundle-e/{visit.test,module-contract.test}.mjs
mkdir -p /tmp/bangka-views
SHOTS=/tmp/bangka-views node tests/bundle-e/scene.mjs high
node tests/bundle-e/scene.mjs low broken
node tests/bundle-e/scene.mjs lite
OFFLINE_CONTENT=1 node tests/bundle-e/routes.mjs lite web
node tests/river/run.mjs 08
node tests/river/route.mjs
node scripts/verify-tool-evidence.mjs 8b29da2cb73e2a40c02c19edcb7a998b69904de4 'BK-04 BK-11 BK-12'
```

## 驗證範圍

1. 近景以測試腳本插入可控視點，390×844 CSS px。高階 DPR 1，其他功能組 DPR 0.35。遮罩在 390×844 深度緩衝中給河面、棧道、帆船、獨木舟分配不同純色，其餘實體保留深度遮擋，排除 HUD、標記和透明陰影。統計可見像素並確認非零。另由包 D 的原遮罩驗證榕樹。
2. 測試從屋前按 Shift 與 W，另呼叫正式 walk(.08) 十次驗證通行。滑鼠和觸控各測三個實體、兩個網孔、罐側及扁擔下方。高階組另用正式監測器注入連續慢幀，記錄切換時 Three.js dispose 事件及 renderer.info.memory。這是資源計數，不能換算為 GPU 驅動實際常駐位元組。
3. 雙路線用未改寫的頁面、Book、Locate、畫布點選及結算，依 BK-01 的目標檢查器選點並逐欄比對 DOM。為控制軟體繪圖成本，採 640×360 CSS px、DPR 0.25。受管瀏覽器限制 file 導覽，離線採 context.setOffline(true) 與 setContent 單檔原文。直接以本機檔案開啟另待驗。
4. 仍需 iOS、iPadOS 與 Android 真機、實體手機手勢、E1 三回 30 秒效能、標準網路冷啟動、E5 五輪記憶體、獨立審查和遠端 CI。未代簽 G1、G2。

## 同版取證結果

|390×844 開場遮罩|河面像素|木棧道像素|遠帆像素|獨木舟像素|
|---|---:|---:|---:|---:|
|正式 high|6,886|1,800|9,447|842|
|正式 low|6,892|1,792|9,447|842|
|正式 GLB 404|6,837|1,884|9,455|837|
|離線單檔|6,837|1,884|9,455|837|

- 正式 high 截圖見 high-opening.jpg，另附五件實景近照。原始計數見 BK-11 的 playwright.json（high）、BK-12 的 playwright.json（low、404）及 BK-04 的 playwright.json（lite）。
- 高階轉低階收到 9/9 件舊資源釋放事件，載入替代模型後總量仍為 33 個幾何、7 張紋理。低階轉簡模收到 9/9 件釋放，總量降至 27 個幾何、3 張紋理。兩次切換均保留原卡與簡模所有權。高階五視點最高 63,365 三角形、41 calls，低階最高 55,097 三角形、40 calls。
- unit.txt 有 35 項通過，含 957 個開放區點位、九件掛載／遲到結果的釋放與背景不計分檢查。兩套乾淨重建通過，含 Blender 4.3.2、三張 512×512 貼圖視覺等價與器物負例，分見 shelters-rebuild.txt 和 BK-12 的 gear-rebuild.txt。發布版 GLB 原檔未重寫，各票工具紀錄另有 Blender 匯入、glTF Transform 讀檔和 gltf-validator 檢查。
- BK-04 的 parity.txt 逐一核對包 D、PR #47 與受測提交中 index.html 和 dist/bangka-lite.html 的 DATA。六份 SHA-256 一致，每幕 10 張共 40 張。rebuild.txt 確認單檔 780,947 bytes，可重建且資料相符。
- routes.txt（BK-04）記錄正式版與斷網單檔分別完成 24/40、40/40，外站請求及頁面錯誤均為零。本次多個 Chromium 作業並行，開場正式版 10,722 ms、單檔 13,543 ms。雲端軟體繪圖在此條件下未達開場時間目標，不能當作真機冷啟動通過。

- 低階組另逐一對準兩座主屋、四座背景屋和三件器物，追蹤九個真實模型的幾何、材質及紋理。移動視點造成的卸載與最後呼叫正式 travel(2) 換幕合計 78/78 個資源各收到一次 dispose。第二幕舊模型及可拾取的包 E 網格皆為零。詳見 BK-12 的 playwright.json。這是單輪生命週期測試，五輪記憶體仍待驗。
- 高階 DPR 1 第一段注入 130 個慢幀到達 effects，第二段再注入 58 幀到達 simple。另在 2afaa31 的原逾時條件下關閉 SHOTS，以 DPR 0.35 重跑 high，通過結果見 partial-window-retest.txt。後續僅將低階換幕驗證改讀 textContent，避免 innerText 受 CSS 轉大寫影響。

## 取證基準

驗證器對整段差異內的所有票採相同的附加工具要求，既拒絕缺項，也拒絕多出的工具。未修改驗證器。兩組紀錄的程式、單檔與受測 SHA 均相同。

- 由包 D 到 PR #47，在 8b29da2 執行下列第一條指令，BK-11、BK-12 通過。
- 由包 D 跨包檢驗，差異包含 agy 的 GLB。初次因 BK-04 缺 gltf-validator 未過。本輪已在 a6338ac 再驗九個 GLB。在 39ee7f775c5a859f5cfaa25a0311f16c3e49671c 以包含 gltf-validator 的 BK-04 清單執行第二條指令，三票通過。跨包取證版清單另存 manifest-vs-bundle-d.json。
- 本分支交付差異以 PR #47 為起點，沒有 GLB 變動，BK-04 只接受 Git 及 Playwright。分支末端應執行第三條指令。直接對末端執行第二條會因兩個基準的清單要求不同而缺項。遠端檢查仍待驗。

```bash
node scripts/verify-tool-evidence.mjs 3327d02 'BK-11 BK-12'
node scripts/verify-tool-evidence.mjs 3327d02 'BK-04 BK-11 BK-12'
node scripts/verify-tool-evidence.mjs 8b29da2 'BK-04 BK-11 BK-12'
```

## 開場與相容模式

- matrix.txt 及 matrix-vs-d.csv 對照包 D 提交 3327d02 內 BK-08 的 playwright.json。兩版各 12 種畫幅全過，中央遮蔽未增加，最差 2.8699%。390×844 兩版全畫面 4.4747%、中央 0%，與包 D 相同。部分橫幅全畫面遮蔽略有增加，最大變動為 844×390 正式版增加 0.2215 個百分點，全畫面仍低於 30%。兩版重取榕樹後仍為 1/10。
- 原包 D tests/river/route.mjs 單獨執行完整通過，含 24／30／55 門檻、載入失敗與重試、DPR → effects → simple、WebGL 中斷後維持進度、收滿六張進第二幕歸零。canvas-isolated.txt 中強制 Canvas 為 19.10 FPS、輸入 p95 49.3 ms，中斷後為 19.36 FPS、p95 53.6 ms。兩者符合相容模式 ≥15 FPS、p95 ≤200 ms。並行壓力下的 canvas-adapt.txt 中斷後僅 5.96 FPS、p95 249.4 ms，該次未過。這些量測不代表手機 WebGL 幀率。

## 效能與自審發現

- 首次必要檔案 index.html、Three.js 及六個包 E 模組原始總長 841,443 bytes。包 E 高／低各自的五個模型合計 2,574,324／2,153,708 bytes，另加同級渡口和 gltf.js 為 3,139,855／2,601,795 bytes。此處按每級每檔一次計算，不含跨級追加請求、傳輸協定及重試。單檔低於 2 MB。
- P2　開場時間。從專案根目錄執行下列指令。每次使用新瀏覽器內容，640×360、DPR 0.25、SwiftShader。正式版設定 10 Mbps 下行、2 Mbps 上行及 80 ms 延遲，停用快取。單檔先斷網再注入原文。dom、unlocked、input 都是從啟動起算的累積毫秒，分別為文件就緒、幕卡退場、滑鼠點說明後可見繼續按鈕。包含瀏覽器自動化的耗時，未細分解碼和第一幀。單檔的 dom 包含插入整份 HTML。這項雲端測試不足以認定 E2 通過，待實機以正式驗收流程複驗。

```bash
CHROME_PATH=/tmp/fastchrome node --input-type=module < docs/bangka-3d/evidence/BK-04/implementation/cold.txt
```

- cold-5x.txt 記錄整合版正式頁首次操作中位 8,291 ms、最慢 8,688 ms，斷網單檔中位 7,006 ms、最慢 7,245 ms。均超過目標。兩版各五次點選說明都成功。
- cold-d-5x.txt 以 git archive 3327d02 匯出 index.html、vendor、assets/ferry.glb、assets/pier、dist、tests/bk01/server.mjs，使用相同套件和 cold.txt 依序執行。包 D 正式頁首次操作中位 7,889 ms、最慢 8,370 ms，斷網單檔中位 6,957 ms、最慢 7,133 ms。整合版中位較基準多 402／49 ms。這是先後各五次的觀察值，無法單獨歸因於資產接入。正式版退幕時間中位則由 6,586 ms 降至 6,198 ms。
- 暫無 P0、P1 或 P3 程式發現。上述 P2 阻擋效能簽核。建議 Astra 在實機上分段量測載入、解碼、繪製與首次輸入。若再現，優先檢查啟動期主執行緒及退幕後增強模型的工作量。保留原始 E2 門檻，交獨立審查者複驗後再送 G2。
