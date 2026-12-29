# 艋舺三百年｜包 E 接入正式河岸

GPT-6.3 Astra ｜ BK-11 #12、BK-12 #13、BK-04 單檔同步

|版本|提交|
|---|---|
|包 D 基準|3327d02fe9b79e97c86f14f58f2b87aeec42a0bc|
|[Draft PR #47](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/pull/47) 指定來源|8b29da2cb73e2a40c02c19edcb7a998b69904de4|
|astra/BK-11-BK-12-pr47 受測程式|ad35a330ebd2b9fd0b3db3d2b3b7ce0fee3d04a8|

本次從 PR #47 的指定提交建立獨立分支，沿用前輪 Astra 的接入程式與測試，重新建置、跑測試及產生工具紀錄。未修改上游 GLB、渡口及河岸資產。三份工具清單置於 docs/bangka-3d/evidence/BK-{04,11,12}/implementation/manifest.json。本文位於 BK-11 的 implementation 目錄，其他兩票以相同目錄結構歸檔。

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
|正式 high|6,932|1,800|9,444|843|
|正式 low|6,936|1,792|9,446|844|
|正式 GLB 404|6,836|1,884|9,457|835|
|離線單檔|6,836|1,884|9,457|835|

- 正式 high 截圖見 high-opening.jpg，另附五件實景近照。原始計數見 BK-11 的 playwright.json（high）、BK-12 的 playwright.json（low、404）及 BK-04 的 playwright.json（lite）。
- 高階轉低階收到 9/9 件舊資源釋放事件，載入替代模型後總量仍為 33 個幾何、7 張紋理。低階轉簡模收到 9/9 件釋放，總量降至 27 個幾何、3 張紋理。兩次切換均保留原卡與簡模所有權。高階五視點最高 63,365 三角形、41 calls，低階最高 55,097 三角形、40 calls。
- unit.txt 有 35 項通過，含 957 個開放區點位、九件掛載／遲到結果的釋放與背景不計分檢查。兩套乾淨重建通過，含 Blender 4.3.2、三張 512×512 貼圖視覺等價與器物負例，分見 shelters-rebuild.txt 和 BK-12 的 gear-rebuild.txt。發布版 GLB 原檔未重寫，各票工具紀錄另有 Blender 匯入、glTF Transform 讀檔和 gltf-validator 檢查。
- BK-04 的 parity.txt 逐一核對包 D、PR #47 與受測提交中 index.html 和 dist/bangka-lite.html 的 DATA。六份 SHA-256 一致，每幕 10 張共 40 張。rebuild.txt 確認單檔 780,947 bytes，可重建且資料相符。
