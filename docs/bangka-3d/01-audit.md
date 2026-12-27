# 1　現況與差距｜艋舺三百年

2026-12-27 · v0.1 · 本文記錄發布前的調查基線。規格與工票現已發布於 [GitHub 父議題 #1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)。

**先驗證一段可走、可點、能失敗回退的渡口。** 手機上的河面、木棧道與遠帆同時可見，學生點到渡口後取得正確詞卡，才值得投入其餘模型。最大風險是換模型時破壞互動，以及把現代外觀誤教成歷史原貌。

### 調查範圍

- [GitHub 主分支勘查快照](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/tree/463bd9df03b2677c16501ba438c02c2a4b8aa7c9) · main @ 463bd9df03b2677c16501ba438c02c2a4b8aa7c9。搜尋回傳 main、3 筆提交，逐筆核對初始 README、首版網站、直向修正的異動。README 僅標題。網站與本地手機版 Git blob 同為 f2f809489ba45c60ed947e49c3a1cee56a207b5c。
- [Issues](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues?q=is%3Aissue) 與 [PR](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/pulls?q=is%3Apr) 在建立本批議題前，跨狀態各回傳 0 筆。未見既有規格、專案詞彙表、AGENTS.md、ADR、測試套件、建置規則或 tracker／triage 文件。採本次工作區指示、原始需求及程式內名稱。
- 已查安裝目錄及技能目錄，未見指定兩項。直接取得官方 [to-spec](https://github.com/mattpocock/skills/blob/688f28b1fffc493a91d0d92f4a41ec1a8a853194/skills/engineering/to-spec/SKILL.md) 及 [to-tickets](https://github.com/mattpocock/skills/blob/688f28b1fffc493a91d0d92f4a41ec1a8a853194/skills/engineering/to-tickets/SKILL.md) 全文，官方 main 快照 688f28b1fffc493a91d0d92f4a41ec1a8a853194。本次按指定 GitHub 與 ready-for-agent 辦理。
- 先前單檔要求依此次核准調整。沿用無寫實人物、必要時僅比例剪影、招牌正字、手機 30 FPS 目標。新舊製品共用教學資料。沒有把先前部署或舊版量測當作本版證據。

### 可以保留什麼

|面向與原始碼定位|已核對|需要補強|
|---|---|---|
|[資料及入口](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/463bd9df03b2677c16501ba438c02c2a4b8aa7c9/index.html#L123-L145)|單頁、Three.js 0.160.0 雙 CDN。四幕各 10 個唯一詞卡 ID，英日中、英中釋義及附註|兩 CDN 都失敗時引擎無法啟動。正式版固定同版核心與載入器，單檔保留可獨立啟動的引擎及聲明|
|[渲染與構圖](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/463bd9df03b2677c16501ba438c02c2a4b8aa7c9/index.html#L146-L392)|WebGL2／1，失去 context 或抽樣過暗有自製 Canvas 軟體路徑。直向改站位，垂直 FOV 58–110°，移動後不重設。手機 DPR 上限 1.45、桌機 1.8、像素總量上限 240 萬|五點暗色檢查無法可靠辨識局部黑橢圓。夜景可能誤判。Canvas 對材質有假設，需另用簡化幾何。軟體路徑有約 24 FPS 的節流|
|[模型與詞卡](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/463bd9df03b2677c16501ba438c02c2a4b8aa7c9/index.html#L393-L552)|基本幾何、頂點色、Lambert／Basic、Canvas 招牌與陰影、天空河水著色器。mark 建立詞卡歸屬，bake 依材質與詞卡合批|合批逐頂點取色與法線，未按通用索引 GLB 設計。新資產保留索引、材質和層級，以相同語意錨點接入。保留簡模回退|
|[四幕](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/463bd9df03b2677c16501ba438c02c2a4b8aa7c9/index.html#L553-L925)|河岸含左榕、四艘帆船和棧道。寺廟含夜間香火袋及天亮。剝皮寮兩列各 9 個模組與轎子。紅樓已有八角體、兩翼交叉的市場和地上軌道|改善比例、遮蔽、材質與年代判讀。已有十字市場，無須重開「從零新增」工票|
|[切幕、教學與輸入](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/463bd9df03b2677c16501ba438c02c2a4b8aa7c9/index.html#L929-L1134)|每幕建置核對 10 個詞卡掛點，切幕釋放登記資源。射線、徽記、地環、觸控 28／滑鼠 18 CSS px 容差與矩形碰撞。集合在本輪累計，6 張開門，末幕 10 張關卡片自動結算|需驗證可走到、看得到、點得準。避免新模型擋路、貼圖殘留、舊請求回寫。既有兩筆史實更正僅在顯示端覆蓋原文，複習與輕量版應共用同一校訂|

### 量測與界線

HTML 87,175 bytes，對該檔本機 gzip 等級 9 為 36,197 bytes，未含 CDN 或 HTTP。對相同鏡頭程式重跑 10 組尺寸 × 15 個地標投影，150/150 通過。腳本把可走判斷固定為真，僅驗投影和轉向後姿態保持，無法證明路徑或像素可見。

|開場|垂直 FOV|Draw calls|送繪三角形|幾何／紋理計數|碰撞矩形|
|---|---:|---:|---:|---:|---:|
|河岸渡口|98.02°|47|62,488|23／3|7|
|龍山寺夜間|95.59°|43|69,048|19／5|14|
|清領剝皮寮|89.21°|49|61,268|23／7|39|
|日治西門紅樓|98.02°|46|35,760|26／5|45|

本輪診斷在 Chromium 131.0.6778.0、SwiftShader WebGL、390 × 844 CSS px、DPR 1、Three r160 本機副本執行。只在記憶體用逐幕建置讀值取代自動開場循環，讀取 renderer.info，四幕均有 10 個物件。回第一幕重現相同數字。此為單幀送繪量，幾何及紋理是物件數。未量實機 FPS、往返網路、峰值記憶體、溫升或長時間穩定性。無法據此宣稱 Safari 通過。

### 史料與情境判讀

|場景|可支持的內容|設計限制|
|---|---|---|
|18 世紀初河岸|[文化資產保存計畫，頁 20](https://data.boch.gov.tw/upload/file/2022-08-11/e30ed413-5d09-494a-85a6-6fafb54cd620/艋舺龍山寺保存計畫說明書.pdf#page=20) 記錄交易碼頭與獨木舟脈絡|不要把榕樹確切位置、棧道尺寸、船型當作實測。原住民族相關敘述避免一概而論|
|1738 龍山寺傳說|[寺方年表](https://old.lungshan.org.tw/tw/01_3_chronology.php) 與 [建築沿革](https://old.lungshan.org.tw/tw/01_2_build.php) 可區分傳說、1738 動工、1740 本殿落成與後世改建|夜間香火袋明標傳說。寺貌為跨時示意。石獅、龍柱、斗栱逐件定年，不用現況推定初建|
|19 世紀剝皮寮|[交通部觀光署](https://www.tad.gov.tw/m1.aspx?id=A12-00068&sNo=0001090) 區分清代街型、日治立面及戰後改建|用清代街廓與傳統店屋為骨架。騎樓形式、磚材比例及鋪面需各自舉證|
|1908 西門市場|[紅樓官方沿革](https://www.redhouse.taipei/history.aspx) 支持八角入口及十字市場。[鐵道課程，頁 118](https://edu.kutrain.me/railway_course_modules/book/railway_course_guidebook_ver2304.pdf#page=118) 記錄後來市電提案|1908 街面不鋪營運電車軌。以可探索的未實現計畫保留原卡。廣告塔、喫茶店等另作年代核對|

### 上一輪素材與建議的證據等級

六筆 Sketchfab 的面數及 CC Attribution 來自公開索引摘要，直接開頁未能驗證完整條款。文策院兩筆已核對商品頁。**七筆免費候選、零筆正式放行、一筆付費排除**。無模型下載，尚未核對檔內貼圖、權利鏈、AI 加工條款、重新散布、效能或年代。

|作品／作者|公開線索|本輪處置與替代|
|---|---|---|
|[成大榕樹](https://sketchfab.com/3d-models/banyan-tree-of-ncku-692965e4f7e54f57abffb60ba6b3fb27) · 成大博物館|約 189.5k 三角形|僅作樹形候選，程序化氣根與分枝|
|[Tropical Forest](https://sketchfab.com/3d-models/tropical-forest-18c03d71230d47d8906fd907a352cac5) · Aki|約 10.6k|逐種確認，改用自製蘆葦叢|
|[Chinese Junk Ship](https://sketchfab.com/3d-models/chinese-junk-ship-35b340bce9fb4e0680bc0116cebc35c9) · pinkycolada|約 205.3k|先驗船型，參數化船體及帆|
|[Chinese Junk Ship](https://sketchfab.com/3d-models/chinese-junk-ship-a331d56c34ff4d958763114dc8e7c275) · Nisa Nurul Azizah|約 23.4k，作者說明為古代蘇門答臘脈絡|禁止直接當臺灣史證，改做有依據的小型商船|
|[Wooden Docks](https://sketchfab.com/3d-models/wooden-docks-1d2afd0b41234cb392747185518ac110) · AspectStudios|約 45.4k|核對樁板與金屬件，預設自製木構|
|[Thatched Hut](https://sketchfab.com/3d-models/thatched-hut-bbd820f6e49041b490eb08ac97abfda8) · stealth86|約 161.1k|檢查地域結構，改用草束屋面模組|
|[燈籠](https://tdal.tw/tw/3DModels/model/T202110290080) · 文策院|FREE、CC BY，含「國泰民安」|先查附屬條款及字樣，優先素面自製|
|[西門紅樓](https://tdal.tw/tw/3DModels/model/T202111030008) · 文策院|標 NT$1,000，頁面列 683,789 面|排除採購、下載及衍用。據史料自行建模|

[Poly Haven](https://polyhaven.com/license) 列資產為 CC0，仍逐檔留來源。ambientCG、BlenderKit、Kenney、Quaternius、CGTrader、3D Warehouse 等僅為搜尋入口。依 [CC BY 4.0 說明](https://creativecommons.org/licenses/by/4.0/) 規劃署名、授權連結與修改說明，不將版本套用到未知資產。三個地標均未確認有合格免費成品。

程序化建模、[glTF Transform](https://gltf-transform.dev/)、[Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html)、PBR 與分級載入為技術提案。零購買費可達半寫實、手機穩定達標、自動建模足以還原年代均為待證假設。舊提議首幕 10–15 MB 改作分級上限，先讓學生能操作。
