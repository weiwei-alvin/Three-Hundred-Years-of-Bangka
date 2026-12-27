# Tool

《艋舺三百年》開發與驗收工具指南｜2026-12-28

先查下表，再讀該工具的操作段落。這份指南不代表已安裝工具、完成驗收或取得新工單。角色與交接以最新版《工作守則.md》和使用者指派為準，技術門檻請核對[父規格 #1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)及[工單依賴](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/main/docs/bangka-3d/04-dependencies.md)。

## 1. 依任務選工具

| 遇到的問題 | 先用什麼 | 要交付的證據 |
|---|---|---|
| BK-01、04、34｜改完後少一張詞卡或離線卡住 | Playwright CLI 探索，再用專案測試重播 | 兩版分開保存 ID、計分、截圖、網路與錯誤紀錄 |
| BK-03｜陶罐能否使用 | 先人工查來源、授權、年代，再用 Validator 查格式 | 來源頁、作者、授權、署名、退件測試、驗證報告 |
| BK-05｜模型載入失敗或切幕後跑錯場景 | Three.js loaders ＋ Playwright 故障測試 | 失敗請求、簡模可操作證據、舊請求未寫入新幕 |
| BK-06、08–11｜木棧道、榕樹、船與岸線 | Blender → glTF Transform → Validator → Three.js | 重建腳本、前後統計、錨點與同視點比較 |
| BK-07、13、14、35｜手機卡頓、切幕後變慢 | Spector.js 找原因，再用真機重測 | 畫質、幀時間、繪製呼叫、切幕前後資源變化 |
| BK-15–33｜擴展其餘場景 | G2 放行後沿用第一幕流程，逐件查史料 | 每幕保留獨立素材清單、互動測試與年代依據 |
| BK-36、37｜兩版發行與課堂驗收 | 固定版本重建，重跑雙路線與真機操作 | 同版號、完整 SHA、製品清單、回復演練紀錄 |

## 2. 六項外部工具

先查執行環境是否已有工具與鎖定版本。以下指令假設已安裝對應 CLI，並在隔離工作區執行。檔名與連接埠為示例。若只有聊天介面，請標明缺少的執行環境，不得把指令當成測試結果。

### ① [Microsoft Playwright CLI](https://github.com/microsoft/playwright-cli)｜重現學生操作

**何時用**　改了開場、詞卡、計分、點擊區、載入或離線包時。CLI 適合重現單一案例，重複驗收用版本庫內的測試程式。

先啟動專案既有的本機伺服器，將網址換成實際入口。以下示範手機直向的一次檢查。

~~~bash
playwright-cli open http://127.0.0.1:8080/
playwright-cli resize 390 844
playwright-cli snapshot
~~~

依 snapshot 回傳的元素編號執行 `playwright-cli click e12`（e12 僅為例子）。等幕卡與霧退場後執行 `playwright-cli screenshot`，再用 `playwright-cli close` 結束。Canvas 內物件沒有 DOM 編號時，用固定視點及實際指標座標重播，核對打開的詞卡 ID。直接呼叫開卡函式無法證明點得到。

- **雙路線**　同尺寸下，24 分、40 分各跑兩輪。比較 ID 順序、結算、地標與 40 張 DOM 詞卡欄位。正式版與離線版分開跑，離線版用乾淨環境斷網開啟。
- **畫面矩陣**　320×850、360×800、390×844、430×932、768×1024 各跑直橫向，再加 1366×768、1440×900。每尺寸擷取五種開場，每版至少 60 張。縮放視窗只能驗構圖，觸控與效能另測。
- **A4 遮蔽**　用同視點樹木輪廓遮罩計算。第一幕樹冠加樹幹占全畫面 ≤30%，中央寬高各 40% 的區域內占比 ≤10%。故意拉近樹冠應失敗，正常夜景應通過。另查安全區、輪廓與近裁面。
- **故障**　用 Playwright Test 的路由攔截分別回傳 404、損壞 GLB、延遲回應。延遲時先切幕再放行，驗證仍可操作且舊模型未出現。另測 WebGL context loss 與恢復。

### ② [Three.js Skills](https://github.com/CloudAI-X/threejs-skills)｜選對 3D 開發方法

**何時用**　修改渲染、材質、互動或資源管理之前。先讀對應技能的 SKILL.md，再對照專案實際引擎版本。上游技能以 r188 為目標，本案先驗證 r160 相容性。採用範例前逐一核對 API，保留同站載入及離線簡模，不因範例更換框架。

| 技能 | 操作與檢查 |
|---|---|
| threejs-fundamentals | 檢查渲染迴圈、切幕清理，確認沒有重複啟動 |
| threejs-geometry | 對重複木樁試用實例化，比較 calls 並保留個別互動 ID |
| threejs-materials | 比較濕木、陶器粗糙度，確認散射色與資料貼圖色彩空間 |
| threejs-lighting | 固定相機比較日夜焦點，確認暗部仍可辨識 |
| threejs-textures | 檢查 UV、解析度、色彩空間及解碼後記憶體 |
| threejs-animation | 測船身搖晃後的點擊位置，切幕停止舊動畫 |
| threejs-loaders | 接入 GLTFLoader，驗證故障回退、延遲回應與釋放 |
| threejs-shaders | 河水波紋先做低成本版本，關閉效果後仍可辨識岸線 |
| threejs-postprocessing | 逐項開關特效，比較幀時間與文字清晰度 |
| threejs-interaction | 用射線核對最近可點物件，測遮擋、拖曳與誤觸 |
| threejs-performance | 分別量測 CPU、GPU、繪製呼叫與記憶體，再決定降級項目 |
| threejs-asset-pipeline | 對齊模型壓縮格式和實際解碼器，測無解碼器替代 |
| threejs-labels | 移動相機檢查標籤遮擋、螢幕邊界與 HUD 重疊 |

### ③ [MCP for Blender](https://github.com/ahujasid/mcp-for-blender)｜製作可重建的模型

**何時用**　已有史料、尺度與造型依據，需要製作可反覆調整的模型時。只查 GLB 格式可直接跳到第⑤項。

1. 在有 Blender 的電腦依上游 README 配對外掛與 MCP 客戶端。先在空白場景列出物件，確認連線。僅在副本執行已檢查的腳本。
2. 以 BK-06 為例，將木板長寬、樁距、材質與原點寫為參數，分開命名視覺網格、碰撞代理、互動錨點。保存 Blender Python 腳本與版本。
3. 從空白場景重建兩次，比對尺寸、材質、錨點與面數，再匯出 GLB。沒有 MCP 時可用 Blender 腳本編輯器重跑相同腳本。
4. 檢查棧道能否走到底、邊界碰撞與詞卡點擊。外部貼圖另查授權，無法證明可商用或改作時先隔離。

### ④ [glTF Transform](https://github.com/donmccurdy/glTF-Transform)｜縮小模型與清除重複資源

**何時用**　模型匯出後、整合進網頁前。保留原檔，逐步產出新檔。以下在模型暫存目錄執行。

~~~bash
gltf-transform inspect pier.glb > before.txt
gltf-transform dedup pier.glb pier-dedup.glb
gltf-transform prune pier-dedup.glb pier-clean.glb
gltf-transform inspect pier-clean.glb > after.txt
~~~

比較檔案大小、三角形、材質、貼圖、節點及錨點。清理可能刪除無網格的錨點，若缺失就退回上一步並調整清理選項。確認同站解碼器可用後，才試 `gltf-transform meshopt pier-clean.glb pier-meshopt.glb`。保留不依賴該解碼器的替代模型。檔案變小仍要實測解碼和首幀時間。

### ⑤ [Khronos glTF Validator](https://github.com/KhronosGroup/glTF-Validator)｜阻擋格式錯誤

**何時用**　原始匯出、每次最佳化後及發行前。使用官方 CLI，先以 `gltf_validator --help` 核對版本選項，再執行 `gltf_validator pier-clean.glb`，保存產生的 `pier-clean.glb.report.json`。壓縮版也要獨立驗證。

驗收時要求錯誤為零，每項警告記錄原因、處理方式與重測結果。再用專案實際載入器檢查外部依賴、比例、材質、點擊與碰撞。格式驗證無法判定史實或授權。

### ⑥ [Spector.js](https://github.com/BabylonJS/Spector.js)｜找出 WebGL 效能瓶頸

**何時用**　換模型後掉幀、切幕後資源增加、開啟陰影後明顯變慢時。

1. 在支援的測試瀏覽器啟用擴充套件，選取遊戲 Canvas。固定尺寸、相機和畫質，擷取一幀。
2. 查看重複 draw calls、貼圖、陰影與額外繪製流程。只改一項，例如將重複木樁實例化，重抓同一視點比較。
3. 關閉擷取再量測。BK-35 連續切幕五輪，回同一場景比較資源數與幀時間。保存前後擷取及真機紀錄，缺真機時標待驗。

## 3. 現有工作流程技能

以下技能在本工作環境可見，其他代理先確認自己的技能清單。需要時讀取對應 SKILL.md，依工單範圍採用。

| 時機 | 技能 | 做法 |
|---|---|---|
| 開工 | using-git-worktrees | 分離主責與審查工作區，記錄基準 SHA |
| 修缺陷前 | test-driven-development | 先讓測試重現錯誤，修復後保留反例 |
| 無法穩定重現 | systematic-debugging | 固定裝置、畫質與操作順序，每輪只改一個變因 |
| 設計詞卡或選單 | ui-ux-pro-max | 比較觸控區、對比、關閉與返回動線 |
| 文字過密 | desktop-typography-density | 以最長詞卡測換行和捲動，再以手機實測 |
| 轉場或誤觸 | desktop-motion-interaction | 檢查拖曳、點擊、動畫期間輸入與解除鎖定 |
| 交付前 | verification-before-completion | 重跑測試、查差異，將缺證據項目列為待驗 |
| 主責交審 | requesting-code-review | 交付遠端完整 SHA、重跑命令、證據與高風險案例 |
| 原主責補正 | receiving-code-review | 按 finding ID 重現、修正、回歸，交回原審查者 |

## 4. 尚未建立的六項專案技能

下列名稱是規劃提案，目前請按右欄人工執行，不能宣稱已呼叫技能。

| 預定名稱 | 啟用時機與人工替代方式 |
|---|---|
| bangka-3d-art-direction | 場景開工前固定參考圖、比例、色盤及同視點比較圖 |
| bangka-historical-accuracy | 新增器物或文案時核對年代，分開標示史實、傳說、推測與未實現計畫 |
| bangka-asset-compliance | 素材入庫前核對來源、作者、零元取得、商用、改作、再散布與署名條件 |
| bangka-mobile-performance | 畫質變更時記錄裝置、瀏覽器、網路、載入分段與幀時間，對照父規格 E |
| bangka-game-qa | 每輪回歸重跑雙路線、開場矩陣、反例、碰撞及離線測試 |
| bangka-agent-handoff | 每次交接核對原主責、原審查者、分支、遠端 SHA、證據與具名下一步 |

## 5. 如何留下可重現的結果

每輪記錄工單、角色、受測完整 SHA、製品版本、工具版本、裝置與瀏覽器、操作步驟、預期與實際結果、原始證據路徑。區分通過、失敗、待驗，附未量測原因。正式版和單檔版分開保存。

主責提交實作，審查者僅在獨立審查分支提交報告與證據。各自 commit、push 後比對遠端 SHA。若未推送成功，明記「尚未推送」。不得自行合併、部署、關票或啟動下一票。

## 6. 必要工具與交付

以 [工單對照表](../../scripts/tool-requirements.json) 及 [工具證據規範](TOOL-EVIDENCE.md) 作為最低要求。版本探測、安裝紀錄及教學範例不能當成驗收。
