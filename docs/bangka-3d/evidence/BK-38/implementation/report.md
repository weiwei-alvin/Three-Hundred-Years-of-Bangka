# BK-38 場景美術交付

主責為 GPT-6.3 Astra，人物資產由 agy 另交。工作分支 `astra/BK-38-art` 從 `f521fbbf6973e72d1fbe0fd61d6b93866f3abc7d` 開出。受測程式與測試固定在 `d889d5ceceed237bd9a0700cfd95a3af8e449ab8`。本輪為主責自審，仍需獨立審查與使用者真機驗收。未合併、未部署。

## 畫面

|場景|基底|本輪|今昔|
|---|---|---|---|
|河岸晨霧|[原版](before/1.jpg)|[晨光](high-1.jpg)|[河濱與橋](high-1-split.jpg)|
|龍山寺傳說|[原版](before/2.jpg)|[暮色](high-2.jpg)|[廟埕](high-2-split.jpg)|
|清代商街|[原版](before/3.jpg)|[午光](high-3.jpg)|[街角](high-3-split.jpg)|
|1908 年紅樓|[原版](before/4.jpg)|[冷光](high-4.jpg)|[市場廣場](high-4-split.jpg)|

以上為 Chromium 軟體 WebGL 1120 × 680 截圖。測試直接切幕，斷言用每幀 16 ms 的時鐘，另行攝影時暫停連續重繪，以免慢速繪製讓廟埕自動轉到日光。基底用相同畫幅與開場機位，動畫相位不同。這些圖不能用來評定幀率、真機秒數或手機觀感。

- 第一幕以方向光和雙半徑投影柔化接地陰影。高階水面用擾動法線和反射方向估算天光及帆影，不額外渲染整幕鏡像。遠岸兩層薄霧與帆影在低階、離線版或效果降級時省略。
- 茅草與木紋共用 512 × 512 程序圖，磚石另加磨耗，地面維持原物件定位。程序貼圖、光影與對照幾何為本專案自製，無新增外部素材或費用。原 GLB、署名與 BK-03 鎖版沿用。
- 點「今昔對照」才建立現代場景，沿用當下相機。左右拖曳或按方向鍵、Home、End 改變分界，Esc 或畫面按鈕返回。開啟期間暫停走動和辨物，釋放臨時幾何，關閉時清空兩張畫布。歷史場景的空間為推定，現代景觀為教學示意，無測繪或定點復原主張。保留第四幕 1908 年紅樓與原有 40 卡。
- [人物交接](../../../art/people.md)及 `assets/people/manifest.json` 列出五個站位。尚無可發布的人物檔，未提供供應函式時不請求人物。測試以幾何替身驗證不計分、視線保護和退場釋放，正式模型仍須重驗。

## 自審與補正

先在既有版本驗出光色、帆影方向、細紋、對照入口及建寺標示各自不足，分次修正。檢查點為 `4f55e00`。保留選取的失敗輸出於 red 子目錄，後續通過的命令另列。

### 規範

- P2 地面噪點多消耗一次亂數，後續種子物件漂移。`02c5e72` 恢復步數，以 BK-11 畫幅矩陣逐列比對。正式與單檔各 12 組全畫幅及中央值差異皆小於 0.0001。兩版 390 × 844 全畫幅 0.044747、中央 0，重複辨識榕樹各為 1/10。矩陣在修復後啟動，最新排程版另依 masks.mjs 重測靜態遮罩，首筆載入前後差異另列。
- P2 廟埕標籤單列 1738 可能誤讀為落成年。`4680da1` 標示建寺傳說、1738 動工、1740 本殿落成，並核對兩版詞卡原始內容。

### 規格

- P2 現代騎樓可能包圍已移動的歷史相機。依相機位置略過鄰近的示意立面與塔樓，保留場景座標。新增廟埕及商街可站點至四向 1 m 淨空測試。
- P3 僅檢查紋理色階無法發現屋頂未取到紋理。追加離線茅屋材質座標檢查，搭配已發布模型資料比對。幾何與紋理的機器檢查仍需真人看圖。

## 測試與重播

以下指令在專案根目錄執行，依專案工具規格安裝 Node、Playwright、Chromium、Blender、glTF Transform 及相關依賴。CHROME_PATH 指向 Chromium。本機啟動器另帶 disable-gpu-compositing、disable-accelerated-2d-canvas 和 disable-dev-shm-usage 選項。

```bash
set -e
e=docs/bangka-3d/evidence/BK-38/implementation
bash scripts/verify-environment.sh BK-38
node --test scripts/tool-evidence.test.mjs tests/bundle-e/{visit.test,module-contract.test}.mjs tests/art/*.test.mjs
node scripts/build-bk04.mjs --check
node tests/river/quality.mjs
node tests/bundle-e/release.mjs
node tests/bundle-e/shelters-asset.mjs
node tests/river/run.mjs 08 > /tmp/bk38-mask.log
node tests/art/occlusion.mjs /tmp/bk38-mask.log
node tests/bundle-e/scene.mjs high
SHOTS=$(mktemp -d) node tests/art/render.mjs high
node tests/art/render.mjs lite
export SHOTS=$(mktemp -d)
node --input-type=module < "$e/portrait.mjs"
node --input-type=module < "$e/masks.mjs" > /tmp/bk38-static.log
node --input-type=module < "$e/settled.mjs" > /tmp/bk38-net.log
# 850 × 320 的首次採樣可能早於前景網具。另以載入後的量測對齊 BK-11。
awk '!($1=="high" && $2==850 && $3==320)' /tmp/bk38-static.log > /tmp/bk38-loaded.log
cat /tmp/bk38-net.log >> /tmp/bk38-loaded.log
node tests/art/occlusion.mjs /tmp/bk38-loaded.log
node tests/art/opening.mjs
node scripts/verify-tool-evidence.mjs f521fbbf6973e72d1fbe0fd61d6b93866f3abc7d BK-38
```

- unit.txt 記錄 4680da1 的 39 項通過。啟動補正後重跑其中 22 項應用測試，見 retest.txt。quality.txt 檢測 24、30、55 FPS 判斷條件與 LOD 遲滯。未宣稱此環境實際達成這些幀率。
- lite-check.txt 證實重建一致，檔案 799,461 bytes。offline.txt 使用斷網 setContent 載入單檔原文，通過四幕開關、同機位、鍵盤滑桿、未變分數和材質檢查。未重跑完整 24/40 路線，未驗作業系統直接開檔。
- 4680da1 的 release.txt 與 shelters.txt 記錄 GLB 雜湊、三角形、Blender 兩次重建與草、木、繩灰貼圖等價。既有驗證工具原僅涵蓋 01–37，新增 38 的 Git 與 Playwright 識別，原票要求保留。請獨立審查此變更，人工真機門檻仍適用。
- 4680da1 的 fallback.txt 的 390 × 844 觸控模擬以縮小像素比執行。河面、棧道、帆船、獨木舟各有可見像素，兩棟通行、三件命中及間隙排除通過。注入慢幀觸發高到低、低到簡模，兩次各 9/9 件追蹤資源釋放，簡模幾何 33 → 27、貼圖 9 → 5。未證明五輪真機記憶體穩定。
- portrait.txt 記錄四張直向開場與四張直向對照的操作。相機不變，停用連續重繪後以場景原函式繪製，確認渡口 ready、操作返回、未新增分數或頁面錯誤。390 × 844 為觸控模擬，DPR 1，高階，未加人物供應者。可查看 [河岸](phone-1.jpg)、[廟埕](phone-2.jpg)、[商街](phone-3.jpg)、[市場](phone-4.jpg) 及同名 -split 圖。
- Git 與 Playwright 正式紀錄見 manifest.json。1120 × 680、DPR 1 的高階測試在四幕核對主光、霧、紋理、分屏差異、相機位置與方向、返回、鍵盤及 agy 接點生命週期。
- `4680da1` 大畫幅取證曾兩度在等待渡口 ready 時逾時，見 red/timeout.txt 和 red/timeout-2.txt。單獨量測亦曾回退，見 red/slow.txt。後續修正見下表。

## 首次取樣與模型就緒

兩組資料都保留。matrix.txt 為 02c5e72 開始執行的原版 BK-08 測試，含往返與重複計分。masks.txt 是 d889d5c 暫停動畫、逐畫幅呼叫原探針的靜態補測，含 390 × 844 逼近樹冠的負例。

P3，第一個 850 × 320 正式版靜態樣本沒有等待前景資產，中央 0.028699，與簡模相同，距 BK-11 高階基準 0.000114，超過額外的輪廓比對容差 0.0001。驗收上限 0.10 未超標。另以 settled.mjs 明確等渡口和漁網就緒，中央 0.028585 與高階基準相同。loaded.txt 僅此列採用就緒值，未刪除早期原始紀錄。兩次全畫幅分別為 0.171434 和 0.171456。後續逐像素比較應先固定模型載入狀態。

## 開場回歸

P2，軟體 WebGL。相同機器的本地 HTTP 正式頁，強制高階，DPR 1。只觀察 DOM 退幕與渡口狀態，沒有更動頁面程式、時鐘或資產。各測一次，自導覽起算，單位為秒。基準以 git archive 匯出原站，使用相同觀測器。

|版本|390 × 844 退幕|渡口就緒|1120 × 680 退幕|渡口就緒|
|---|---:|---:|---:|---:|
|f521fbb，base-opening.txt|6.927|9.542|8.885|18.107|
|4680da1，red/slow.txt|8.139|11.105|10.786|23.898 回退|
|d889d5c，opening.txt|6.412|6.504|8.604|8.681|

`d889d5c` 將幕卡計時與建置並行，沿用已檢查的開場首幀。首繪超過 100 ms 時，只在等待渡口解碼的首秒內省去空閒重畫，操作、調整視窗與降級優先。保留 12 秒載入逾時、既有 LOD 和 24/30/55 監測條件。未達 5 秒，不得據此視為 E2 通過。仍需按規格固定限速、冷快取五次及首次輸入回饋量測。

## 交接

1. agy，請依 `docs/bangka-3d/art/people.md` 和五個 slots 交付四類人物、授權與來源清單，另開分支，不修改詞卡、計分及路徑。接入後重驗人物遮蔽與釋放。
2. 獨立審查者尚未指派。請以 `astra/BK-38-art` 的固定交付 SHA 重播上列指令，優先檢查大畫幅解碼、轉場、今昔對照進出及工具範圍變更，獨立記錄 review 證據。
3. 真機取得前保留待驗。需在指定手機上提供四幕截圖、開場和路線預算證據、實際人物檢視與使用者「不粗糙」判定。不得自行合併、關票或部署。
