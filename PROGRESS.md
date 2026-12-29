# 《艋舺三百年》包 A 執行進度（bundle-a-agy）

- 分支：`bundle-a-agy`
- 基底：`c4d770d`（`origin/main`）
- 邊界：僅於 `bundle-a-agy` 工作；不修改 `index.html` 場景本體；不推送、不合併、不部署、不關 Issue。
- 本機瀏覽器：`/home/hatch/workspace/tools/chrome/extracted/opt/google/chrome/chrome`（Google Chrome 159.0.8154.58，WebGL2/SwiftShader 模擬環境，非真機）。

| 票號 | 狀態 | 負責人 / Swarm Worker | 分支 / Commit | 證據路徑 | 未完成 / 待驗項目 |
|---|---|---|---|---|---|
| BK-01 | 實作完成（待工具取證 / 真機 / 獨立審查） | `bk01-impl` | `bundle-a-agy`（`b74852a`；來源 `87ade52`） | `docs/bangka-3d/bk01/`（40 卡清冊、24/40 雙路線、60 張矩陣、A4 遮蔽與夜景）、`tests/bk01/` | 真機驗證（iPhone/iPad Safari、Android Chrome）待驗；獨立審查待執行；**既有 `index.html` A4 實測偏差**：390×844 第一幕樹遮蔽 `center40Ratio=0.272607`（> 0.10） |
| BK-02 | 實作完成（待工具取證 / 真機 / 獨立審查） | `bk02-worker` + `agy-orchestrator` | `bundle-a-agy`（本提交；第一階段來源 `715ea40`） | `dist/bk02-ferry.html`、`src/bk02/ferry-proxy.js`、`scripts/build-bk02.mjs`、`docs/bangka-3d/bk02/`、`tests/bk02/` | 雙外觀單一 ID `act1-ferry` 命中/碰撞/外觀拆分、遮擋阻斷、雙外觀行走護欄、40/24 路線、Restart 及 BK-01 40 卡 9 欄位 + `act1-ferry` 世界座標 + 2 史實覆寫對齊 0 diff 全通過；工具取證（`docs/bangka-3d/evidence/BK-02` 與 `Prompt-Use.md`）、真機觸控與獨立審查待驗 |
| BK-04 | 實作完成（待工具取證 / 真機 / 獨立審查） | `bk04-worker` | `bundle-a-agy`（`9cfedaf`；來源 `ec0cef8`） | `dist/bangka-lite.html`（758,821 B）、`dist/bangka-lite.manifest.json`、`docs/bangka-3d/bk04/`、`scripts/build-bk04.mjs`、`tests/bk04/` | 40/40 卡與 2 史實覆寫對齊 BK-01（0 diff）；SwiftShader 軟體冷啟 `39.9–54.4s`（待硬體 GPU / 手機實測 ≤5s）；手機離線與獨立審查待驗 |

## 包 B · bundle-b-astra · GPT-6.3 Astra

基底為 bundle-a-agy 4f80ed6d03e0a4fdd5644cccac03071e43b45771。依派工接續既有 BK-02、03 成果，未代簽前置驗收。包 A 的 A4 偏差、實機與獨審待辦照舊。兩票均僅本機提交，推送待另行核准。

### BK-05

- index.html 在幕卡解除鎖定後才同站取得 r160 GLTFLoader 與 12 面自製樣本。保留舊渡口幾何參與射線和遮擋，碰撞、徽記和詞卡共用舊座標。每次離幕、中斷或逾時均取消工作，解析後再檢查歸屬。離線版不啟動增強載入。
- 重跑 npm ci、node scripts/build-delivery.mjs、node scripts/build-bk04.mjs --check、node tests/bundle-b/validate.mjs、node tests/bundle-b/delivery.mjs。Linux Chromium 156 SwiftShader，CHROME_PATH 可指定執行檔。工具原始輸出見 docs/bangka-3d/evidence/BK-05/implementation。
- 先測得舊版引擎請求兩次。修正後 404、損毀、注入解析器缺解碼例外、12 秒延遲、成功重試與 WebGL 中斷均點得 ferry pier，維持 1/10。樣本 Validator 零錯誤及警告，授權沿用專案自製，無外部素材。自審檢查重試保留分數、切幕取消、延遲解碼釋放與單一核心。實機 E2/E5、獨審和遠端 CI 待驗。既有輕量建置腳本需配合同站入口更新，CI 亦會索取 BK-04 證據，留由包 A 主責處理。
- 由日誌定位、滑鼠點選到 6/10 後切第二幕，釋放刻意扣住的解析結果，監聽到 geometry dispose，無新請求且第二幕為 0/10。

### BK-06

- Linux x86_64、Blender 4.3.2 / Python 3.13.5、Node 24.22.3、glTF Transform 4.5.1（CLI 探測 4.2.1）、Validator 2.0.0-dev.3.10、Playwright 1.52 / Chromium 156 SwiftShader。npm ci 後從庫根執行 node pipeline/pier/build.mjs 產生 GLB、預算與權利清單、署名、單檔與預覽。node tests/bundle-b/pier.mjs 雙建比對與 11 項反例，node tests/bundle-b/walk.mjs 實走驗證。來源核查及開場、板頭、末端圖見 docs/bangka-3d/pier/。
- 測試先揭露兩 LOD 均為 9,024 面及正式頁仍載樣本。移除低版非木材的平面法線後重新焊接、減面並補法線。高／低為 9,024／4,860 面，518,364／400,920 B，各 3 材質、256×128 PNG，符合低階單件上限。自製父件、改向測試件與兩 LOD 皆無 Validator 錯誤或警告。雙次重建、拒絕案例原始結果見 evidence/BK-06/implementation。
- 用 ?pier=high 或 ?pier=low 驗同站版本，?pier=sample 可重播 BK-05。一般游標預設高，粗指標預設低。正式版兩 LOD 皆由出生點朝前走至 z 約 -14.3，再橫移，未越過 x=1.13。可走淨寬 2.26 m，板緣至限制約 0.18 m，末端安全緩衝 0.20 m。兩 LOD 與離線簡模均重點 1/10，說明可見署名。Chromium 政策拒絕 file://，改以全新斷網頁面 setContent 載入完整單檔，零請求。實際檔案開啟、實機 E1/E2/E5、觸控與獨審待驗。
- 自審檢查審核拒絕發生在寫檔前、來源與授權、LOD 保留錨點及正式頁射線。原 scripts/build-bk04.mjs 以逐字比對整段舊 CDN 函式定位，無其他替換介面，改成辨認同站 loadThree 邊界再內嵌原引擎。--check 通過。此路徑觸發驗證器索取 BK-04 manifest，包 A 尚缺，整包不放行。未變更驗證器、未代簽、未推送。

### BK-06 補正 R1、R2 · 受審 3261003a96019093212b5b2bd57d451eb2e7df29

- 重現 R1。副本將標題改為「審查用第二版棧道」，移除署名定位符。原入口非零退出，但清單 SHA-256 從 04635648… 變成 281e99cb…。正式入口現於同檔案系統的暫存目錄先建模型、署名、離線包及瀏覽器預覽。全通過才逐檔替換，有例外時逆序回滾。測第三次替換失敗，覆寫與新增都須還原。適用單一建置程序，未承諾斷電或多程序競寫時具交易保證。
- 修正 R2。node tests/bundle-b/pier.mjs 跑雙建、直接診斷、發布回滾和正式 CLI 拒絕。node tests/bundle-b/publication.mjs --reopen 於拋棄式副本注入 T2 全 11 案及署名定位、輕量建置、瀏覽器預覽故障。每案須非零並由實作輸出物件、原因與替代，核前後 17 檔 SHA-256，最後重開舊包再發布合法新標題。自審比對未改場景、權利、模型、詞卡及碰撞。
- 取證見 docs/bangka-3d/evidence/BK-06/implementation，更新兩票同版來源。原版已依單次核准推送至 3261003，補正僅本機提交，未推送。跨票 BK-04、實機、直接開啟離線檔及原審查者複驗待辦維持。

## 包 D · bundle-d-astra · GPT-6.3 Astra

基準 c74faf5。依指定在 G1 待驗時平行進行，僅本機，未推送。小卡獨審與真機、遠端 CI 皆待驗。Linux x86_64 Chromium 156 SwiftShader，Playwright 1.52，Blender 4.3.2，glTF Transform 4.5.1，Validator 2.0.0-dev.3.10。執行 npm ci、node pipeline/river/build.mjs、node tests/river/asset.mjs banyan、node tests/bundle-b/validate.mjs assets/river/*.glb、SHOTS=/tmp/river node tests/river/run.mjs 08（先建立輸出目錄）。後續按票替換部件名及票號。模型及授權清單見 assets/river，預覽和遮罩見 docs/bangka-3d/river。輕量版採乾淨斷網 setContent，直接 file:// 待驗。

### BK-08

- 先以 BK-01 同一探針重現 390×844 中央 0.272607。首次修剪仍有 850×320 中央 0.150345。最後把第一幕樹幹及碰撞一起左移 1.1 m，收窄朝河分枝，保留氣根與枝隙，加入自製折面葉。兩版各 12 畫幅最大中央 0.028699、最大全畫面 0.176631。390×844 中央 0、全畫面 0.044747。近冠反例被拒。見 08/ratios.txt，依次為版本、寬、高、全畫面、中央。
- 自審核對樹枝與氣根接點、第二幕無移樹、碰撞與徽記同源、原計分與資料未變。以專案 D1 及既有簡模為推定基礎，無外部模型或貼圖，使用 Blender 原創 4 面葉、去重、內嵌頂點。雙建與十一種拒絕案例走同一建置前檢查，未逐案執行完整發布。全站 T1、真機 E1 及後方遮擋完整路線待驗。

### BK-09

- 首測獨木舟錨點連續 24 幀固定 0.07，原底面高於河水。獨木舟現在單獨合批，槳、船殼、座板、挖空內底、詞卡及徽記跟隨同群組。船側下緣降至 -0.31，對應水面 -0.17。三桅船加深吃水與護舷，只標主帆船。無新增卡與計分。船型依 D1 教學推定，不主張復原。
- 檢視棧道截圖見獨木舟靠近石塊，船心改為 z=-5.15。正式岸上與離線棧道 z 約 -4 分點帆船及獨木舟，複習維持 1/10、2/10。見 09/。自審檢查原四船只有一組 mark，船身和徽記共用 matrixWorld，原簡模在無增強時保留。部件名 canoe。動態降級與 LOD 另見 BK-13。岸上及棧道交叉全組合與真機待驗。

### BK-10

- 首測沒有分級水景。現用同張地表圖疊濕泥與草帶，減亮高光，低階關閉晨霧與額外諧波。蘆葦穗重用幾何再合批，只有指定一叢計分。部件名 reeds。自審核對水面高度、既有岸界與棧道限制、Canvas 回退及雙版 40 卡 DATA 原文。
- 高畫質右岸、低畫質左岸、離線右岸嘗試越界後均不過 z=-2.58，回頭尋找及複習蘆葦仍 1/10，離線途中強制失去 WebGL 後用 Canvas。開場高、低、單檔抽樣為 50／50／48 calls、68258／64094／64250 面，非峰值或實機結論。證據見 10/walk.txt 及各圖。

### BK-13

- 原版單視窗只改 DPR，規則測試先失敗。新增 24／30／55 FPS 各級，兩個連續低於門檻的 3 秒活動視窗才降一階，依序降 DPR、關影霧並限制細節、取消增強回簡模。本幕不升。LOD 僅控制葉片、纜索、槳葉及穗等裝飾，投影高度 48／160 CSS px、10% 遲滯，拾取與碰撞走常駐主體。低階預設粗指標且裝置記憶體 ≤4 GB 或邏輯核心 ≤4，初始簡模及 512 陰影，明定 ?pier=low 仍可測低版 GLB。
- 自審查切幕重設、隱藏及模態暫停、逾時、Canvas 與掛點。重現強制 Canvas 的狀態被首次切幕覆蓋，以及 context loss 後立即 Locate 點到前一張卡，修正狀態並讓 Canvas 定位同步提交畫面。24／30／55 規則及邊界測試通過。Spector.js 四階實擷取 640→480 px，draw 52／52／50／47。模擬 WebGL 時鐘不當作硬體速度，Canvas 則用原生時鐘，輸入量至 putImageData 返回，未涵蓋實體面板延遲。
- 重跑 node tests/river/quality.mjs、node tests/river/route.mjs、node tests/river/night.mjs。另在獨立目錄安裝 spectorjs@0.9.33，指定 SPECTOR 為 dist/spector.bundle.js 絕對路徑執行 node tests/river/spector.mjs。證據原始資料、截圖見 docs/bangka-3d/evidence/BK-13/implementation。實機、E2 冷載、E5 五輪資源與完整 T1 待驗，device 未簽，驗證器應拒絕整包。

## 包 E · bundle-e-agy · agy（Orchestrator Neon + Swarm）

基準 `bundle-d-astra` @ `3327d02fe9b79e97c86f14f58f2b87aeec42a0bc`。依 PR #44 口語版分工（`main`）與包 E 派工，使用 Orchestrator Neon 協調四位 `gemini-4-neon-high` 子代理平行完成（`shelters-modeler`、`gear-modeler`、`provenance-docs`、`qa-preview`），各子代理採隔離目錄與 TDD（先寫測試→RED→實作→GREEN）。場景本體 `index.html` 全程零改動（僅由 GPT-6.3 Astra 修改）；完成後僅本機提交，**尚未推送**（等待戴良維核准）。小卡獨立審查、真機、T1 效能、G1／G2 均待驗，不得代簽。

環境：Linux x86_64、Blender 4.0.2（加裝 `python3-numpy` 1.26.4 以啟用 `io_scene_gltf2` 匯出）、Node v22.23.5、`@gltf-transform/core` 4.5.1（隔離 CLI 4.2.1）、Khronos `gltf-validator` 2.0.0-dev.3.10、Playwright 1.52.0、Chrome for Testing 159.0.8154.6 SwiftShader、`sharp` 0.35.6。

### BK-11

- 共用參數化 Blender 模組 `pipeline/shelters/shelters.py`（固定隨機種子 `1709`/`1711`）與 `pipeline/shelters/build.mjs`，一次生成封閉式 `thatched-hut`（竹編土牆、門框與內開木門、竹櫺窗、屋簷柴堆、草蓆與接地水缸等住屋痕跡）與開放式 `straw-shed`（外露屋架與斜撐、後竹屏、側工作木台、魚乾竹篩、捲繩與備用竹竿），全數柱腳落地（`min.y = 0`）、零現代建材。
- 高／低階與貼圖：`thatched-hut` `7,636 / 4,150` 面（`-45.7%`）、`994,716 / 881,980 B`；`straw-shed` `7,856 / 4,119` 面（`-47.6%`）、`1,009,852 / 878,996 B`；各 `3` 材質（`thatch`／`timber`／`plaster_rope`），程序化 sRGB PNG `512×512`（`195,444 / 154,535 / 130,724 B`），符合 E1 單件低階上限（`≤12k tris / 3 mats / 4 MB`）。8 顆 GLB（含 `parent`/`fixture`）Khronos 驗證全數 `0 errors / 0 warnings`。
- 雙建與拒絕：乾淨環境連建兩次 12 檔 SHA-256 完全相同（C3）；`tests/bundle-e/shelters-asset.mjs` 通過 T2 全 11 項拒絕反例（皆指出違規物件、原因與回退且不改既有輸出）及原子替換回滾。
- 門框、開放棚內與隔離預覽（`preview/bundle-e/`、`tests/bundle-e/bk11-preview.mjs`）：`thatched-hut` 門框寬 `1.32 m × 高 2.08 m`（5/5 門洞點可通、5/5 牆壁阻擋）；`straw-shed` 核心開放區 `x ∈ [-1.6, 1.6], z ∈ [-1.0, 1.8]` 零碰撞盒與零阻擋頂點（7/7 棚內點可通、4/4 後屏／工作台／立柱阻擋）；背景 4 座複本不計分、複習不重計；`high`/`low`/`simple` 三模式皆可發現兩卡，第一幕開場無遮蔽河面／渡口／遠帆，`disposeAll()` 後 GPU `geometries: 137 -> 0`、`textures: 28 -> 0`。
- 證據與整合規格：`src/bundle-e/shelters-module.mjs`、`docs/bangka-3d/shelters/{provenance.md,integration-astra.md,views/}`（9 張截圖）、`docs/bangka-3d/evidence/BK-11/implementation/`。正式 `index.html` 整合、輕量版重建比對、真機與小卡獨審待辦。

### BK-12

- 參數化 Blender 模組 `pipeline/gear/gear.py`（固定隨機種子 `312`）與 `pipeline/gear/build.mjs` 自製 `fishing-net` 與 `carrying-pole`，**原樣沿用並鎖定 BK-03 已限定放行陶罐** `pipeline/release/current/assets/act1-prop-clay_pot-v1-lod0.glb`（未重做、未修改權利或 `pipeline/release/`），SHA-256 `a610a703caa26e6836ab99ca6c176a3f34679cd845e75133e89ac2abfced7f59`、`1,344` 面、`3` 材質、`76,240 B`、`SELF-OWNED-PROJECT/internal-v1`、`推定`；外部退件候選 Tanit XR（`CC-BY-NC-SA`、未下載）不進公開署名。
- 高／低階與貼圖：`fishing-net` `6,740 / 2,828` 面（`-58.0%`）、`302,368 / 191,564 B`、`3` 材質（`timber`／`twine`／`rope_knot`）；`carrying-pole` `4,612 / 1,934` 面（`-58.1%`）、`191,148 / 124,928 B`、`3` 材質（`bamboo_pole`／`wood_bucket`／`rope_knot`）；5 張程序化 sRGB PNG `≤256×256`（`2,458–77,245 B`）；`clay-pot` `1,344` 面、`76,240 B`、`3` 材質。9 顆 GLB Khronos 驗證全數 `0 errors / 0 warnings`。
- 雙建、結構與拒絕：乾淨環境連建兩次 14 檔 SHA-256 完全相同（C3）；`fishing-net` 經 Möller–Trumbore 射線驗證高低階皆 **60/60 開放網孔**；`carrying-pole` 雙桶具中空凹深（`firstHitY < 0.25`）；三件世界 AABB 互不重疊且避開渡口主軸 `x ∈ [-1.13, 1.13]`。`tests/bundle-e/gear-asset.mjs` 通過 T2 11 項 + BK-03 SHA 竄改 + `carrying-pole` NC 共 **13 項負例**與原子回滾。模組契約測試 `tests/bundle-e/module-contract.test.mjs` **16/16 PASS**。
- 隔離預覽與操作錄影（`tests/bundle-e/bk12-preview.mjs`）：桌機 `1280×720` 滑鼠與行動 `390×844` 觸控（`hasTouch: true` + `tap`）各驗證 `3/3` 精準命中、複習維持 `3/3` 及 **6/6 網孔與空隙防誤觸反例**（`hitId: null`、卡片未開）；`high`/`low`/`simple` 三模式皆可發現三物；署名窗格顯示 BK-03 版本／授權／推定／SHA-256 且零 `Tanit`/`CC-BY-NC-SA`；附 `docs/bangka-3d/gear/views/` 9 張截圖與 `bk12-gear-interaction.webm`（`572,151 B`，116 幀 VP9）。正式 `index.html` 整合、輕量版重建比對、真機觸控確認（留意 `390×844` 漁網與陶罐徽記縱向較近）與小卡獨審待辦。

### 包 E 補正（Blender 版本相容與 gear 資產重建）

- **問題重現與根因**：
  1. 筆電以新版 Blender 執行 `shelters-asset` 時，因 Blender 4.2+ 移除 `bpy.ops.export_scene.gltf` 的舊布林參數 `export_colors` 並改為 `export_vertex_color` 列舉，導致匯出失敗。
  2. 筆電執行 `gear-asset` 時回報 `carrying-pole.fixture.glb` 與乾淨重建不一致；於基準環境 Blender 4.0.2 重跑基線測試確認全 14 檔（含 `carrying-pole.fixture.glb`，SHA-256 `ebc3d5721b2a…`）與已發布產物 100% 位元組一致，差異源於跨 Blender 版本（4.0.2 vs 4.2+）的 `io_scene_gltf2` 序列化輸出。
- **補正內容**：
  1. `pipeline/shelters/shelters.py` 與 `pipeline/gear/gear.py` 新增 `build_gltf_export_kwargs()`，透過 `bpy.ops.export_scene.gltf.get_rna_type().properties` 動態切換 4.0–4.1 `export_colors=False`、4.2–4.5 / 5.x `export_vertex_color='NONE'`；主程序以 `if __name__ == '__main__':` 保護以支援 Python 匯出參數單測。
  2. `pipeline/shelters/build.mjs` 與 `pipeline/gear/build.mjs` 記錄 `blenderVersion` / `blender_version` 與 `supportedBlenderRange` / `supported_blender_range`；以 Blender 4.0.2 乾淨重建重新發布 `assets/shelters/`（12 檔）與 `assets/gear/`（14 檔）並更新兩份 `manifest.json`（`pipeline/release/` BK-03 陶罐零改動）。
  3. `tests/bundle-e/shelters-asset.mjs` 與 `tests/bundle-e/gear-asset.mjs` 加入 3 組 RNA 情境單測（4.0/4.1、4.2–5.x、最小 RNA），並讓「重建 vs 已發布」比對採版本感知：同版要求 100% 位元組一致，跨版驗證 PNG／腳本 SHA／BK-03 鎖定不變與 GLB 格式、面數、材質、包圍盒、門框／開放內區／60 網孔／中空桶體等價。
  4. 支援 Blender 版本範圍已註明於 `shelters/gear` 兩份腳本、`build.mjs`、`manifest.json`、`source.json`、`provenance.md`、`integration-astra.md` 與 `src/bundle-e/shared.mjs`：**Blender 4.0–4.5 LTS**（RNA 動態相容 4.2+/5.x），已發布基準版本 **Blender 4.0.2**。
- **待辦維持**：正式 `index.html` 整合、真機觸控與效能、小卡獨立審查、尚未推送與合併。

### 包 E 補正二（跨平台 CRLF 腳本雜湊同步與測試補正）

- **查證結論與根因**：
  1. 核對 `origin/bundle-e-agy`（`7ce0bf3`）之 `assets/shelters/manifest.json` 與 `assets/gear/manifest.json` 在 LF 換行下**原本已與腳本同步**（`shelters.py` `bbdeb35a7f2c50904c9bdf61b106bb3c05760ba19f217d290d30e86c7baa1d14`、`gear.py` `e79951cc04cf5a13d65fae898f3362d3457557916a29fdfafd7370fab298b851`），且 `assets/shelters/`（12 檔）、`assets/gear/`（14 檔）與 BK-03 陶罐磁碟雜湊全數符合 manifest。
  2. **真正根因**：倉庫缺乏 `.gitattributes`，筆電於 Windows（Git `core.autocrlf=true`）乾淨 pull 時將 `.py` 與 `.json` 轉為 CRLF（`\r\n`），而 `pipeline/shelters/build.mjs` 與 `pipeline/gear/build.mjs` 直接對原始位元組做 SHA-256：`shelters.py` CRLF 雜湊為 `1dc380ea5013160b5cfd1a94055b2c43950383047b934fbf77f3200003b23156`、`gear.py` CRLF 雜湊為 `3f2ad68faac045e745402abd90a770781e0ac6a37127c403ccc8b78d4901984f`，因而觸發 `scriptSha256 must match published manifest` 與 `fishing-net script_sha256 mismatch`。
- **補正內容**：
  1. `pipeline/shelters/build.mjs` 與 `pipeline/gear/build.mjs` 新增並匯出 `normalizeLf()`、`hashTextLf()`、`hashScriptFile()`，將腳本雜湊改為 LF 正規化後計算。
  2. `tests/bundle-e/shelters-asset.mjs` 與 `tests/bundle-e/gear-asset.mjs` 新增 Section 0b（重現 CRLF 原始雜湊失配並驗證 LF 正規化一致，同時逐檔核對已發布 PNG／GLB 雜湊），`.json` 比對改採 LF 正規化，`gear-asset.mjs` Windows 目錄 symlink 改用 `'junction'`，並加入 `--hash-only` 供無 Blender 環境執行完整性驗證（不影響預設完整模式）。
  3. 新增 `.gitattributes` 鎖定 `*.py`、`*.mjs`、`*.js`、`*.json`、`*.sh` 為 `text eol=lf` 及二進位產物（`*.glb`、`*.png`、`*.jpg`、`*.webm`）為 `binary`。
- **驗證範圍與待辦**：
  - 本機（無 Blender）已通過 `node tests/bundle-e/shelters-asset.mjs --hash-only`、`node tests/bundle-e/gear-asset.mjs --hash-only`、`node tests/bundle-e/module-contract.test.mjs`（16/16 PASS）。
  - Blender 雙次乾淨重建、`docs/bangka-3d/evidence/BK-11|12` 與 `Prompt-Use.md` 同版取證更新待於具備 Blender 的環境補跑；本輪僅本機 commit，尚未 push。

### 包 E 補正三（shelters-asset 貼圖跨版本／跨編碼器視覺等價判定）

- **筆電複測與根因**：
  1. 筆電複測 `gear-asset` 全過；`shelters-asset` 卡在 `thatch.png must be byte-identical across Blender versions`。
  2. `pipeline/shelters/build.mjs` 以 `sharp(...).png({ compressionLevel: 9, palette: true, colours: 64, effort: 1, dither: 0 })` 生成 3 張貼圖（`thatch.png`、`timber.png`、`plaster-rope.png`），跨作業系統／`libvips`／`libimagequant`／`sharp` 版本可能輸出不同 PNG 位元組。
- **裁示與補正內容**：
  1. 改測試不鎖版本，**資產零改動**（`assets/`、`pipeline/`、`src/`、`index.html`、`gear-asset.mjs` 均未更動）。
  2. `tests/bundle-e/shelters-asset.mjs` 保留同機雙次乾淨重建（C3）全 12 檔 SHA-256 100% 位元組一致；跨 Blender 版本或跨編碼器比對已發布貼圖時改採**視覺等價判定**：尺寸完全相同（`512×512`）、R/G/B 平均色差 `≤ 3.0`、標準差差 `≤ 3.0`、色彩分布 1D Wasserstein-1 (CDF L1) 距離 `≤ 4.0`、63-bit 2D-DCT pHash 漢明距離 `≤ 6`；若同 Blender 版僅貼圖編碼器位元組不同，仍要求未含貼圖之 `${variant}.parent.glb` 位元組一致。
  3. 新增 Section 0c 正反例自測（`--hash-only` 與完整模式皆執行）：3 張貼圖自身、無調色盤 RGB 重編碼、不同調色盤（48 色）重編碼正例皆通過；縮放（`256×256`）、平均色偏移（`+25`）、對比度壓縮（`20%`）、旋轉 `90°` 與跨貼圖誤換反例皆被正確拒絕。
  4. 於 `docs/bangka-3d/shelters/provenance.md` 與 `docs/bangka-3d/shelters/integration-astra.md` 註明不鎖版本原則與四項視覺等價門檻。
- **驗證範圍與待辦**：
  - 本機（無 Blender）已通過 `node tests/bundle-e/shelters-asset.mjs --hash-only`、`node tests/bundle-e/gear-asset.mjs --hash-only`、`node tests/bundle-e/module-contract.test.mjs`（16/16 PASS）。
  - 筆電具備 Blender 環境後之完整 `node tests/bundle-e/shelters-asset.mjs` 實跑、`docs/bangka-3d/evidence/BK-11|12` 同版取證更新、正式 `index.html` 整合、真機與獨審維持待驗；本輪僅本機逐項 commit，尚未 push。

## BK-38 · `bk-38-characters-agy` · agy（清代台灣低多邊形人物資產）

基準 `f521fbbf6973e72d1fbe0fd61d6b93866f3abc7d`。產出挑夫（`porter`）、漁夫（`fisherman`）、香客（`pilgrim`）、商人（`merchant`）四款清代台灣低多邊形人物資產（各 `parent` / `fixture` / `high` / `low` 共 16 顆 GLB + 7 張 `256×256` sRGB PNG 紋理 + `assets/characters/manifest.json`）。**未修改 `index.html`、`dist/`、`pipeline/release/` 或驗證器；僅本機逐項 commit，不 push、不合併。**

- **環境說明**：本容器未安裝 Blender，且 `scripts/verify-tool-evidence.mjs` 票號正則僅接受 `BK-01`–`BK-37`；比照 BK-03 先例採純 Node.js 確定性程序管線（`@gltf-transform/core` 4.5.1 + `meshoptimizer` 1.3.0 + `sharp` 0.35.6 + `gltf-validator` 2.0.0-dev.3.10）。
- **規格與實測**：
  - `porter`（挑夫，`shared-character-porter-v1`）：`2,996 / 1,568` tris（`-47.7%`）、`268,680 / 226,716 B`、`1.689 m`、`idle 4.0s`。
  - `fisherman`（漁夫，`act1-character-fisherman-v1`）：`2,872 / 1,604` tris（`-44.2%`）、`261,588 / 226,320 B`、`1.664 m`、`idle 4.4s`。
  - `pilgrim`（香客，`act2-character-pilgrim-v1`）：`2,280 / 1,175` tris（`-48.5%`）、`218,568 / 186,948 B`、`1.626 m`、`idle 4.8s`。
  - `merchant`（商人，`act3-character-merchant-v1`）：`2,372 / 1,299` tris（`-45.2%`）、`229,180 / 200,368 B`、`1.666 m`、`idle 5.0s`。
- **已驗證**：
  - `node tests/characters/characters-asset.mjs`：LF/CRLF 24 檔雜湊一致、貼圖視覺等價正反例、雙次乾淨重建 24/24 位元組一致、16/16 GLB Khronos `gltf-validator` 0 errors / 0 warnings、12/12 負例攔截、原子回滾全過。
  - `node --test tests/characters/module-contract.test.mjs`：7/7 PASS（含第 1–3 幕 30 項目標視線與走道不擋辨物幾何檢核、LOD 遲滯、防計分竄改、動畫器與釋放）。
  - `node tests/characters/bk38-preview.mjs`：Playwright Chrome 159 SwiftShader 通過 `high` / `low` 載入、`idle` 動作微動且根節點鎖死、點擊人物零計分（`0/1`）、點擊穿透人物命中後方目標（`1/1`）、`disposeAll()` GPU 歸零（`geometries: 50→0`, `textures: 13→0`），並完成 6 張截圖人工視覺檢視與肩線／右衽大襟／算盤細節補正。
- **文件與待驗**：`docs/bangka-3d/characters/{provenance.md,integration-astra.md,views/}`。待 GPT-6.3 Astra 正式整合 `index.html`、驗證器擴充支援 `BK-38`、真機 E1/E2/E5 實測與獨立審查。
