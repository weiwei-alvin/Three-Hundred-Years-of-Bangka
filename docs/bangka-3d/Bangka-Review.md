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

---

# 2　BKG-3D｜《艋舺三百年》四幕半寫實視覺與行動探索升級

[GitHub 父議題 #1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)

Parent Spec · v0.1 · 已核准規格 · 2026-12-27。範圍含 Phase 0–6。測試入口、交付形式、37 張工票及 GitHub 發布已核准。本次授權限規劃與工票管理，尚未啟動產品實作。

## Problem Statement

學生在手機上必須先看清場景、找到物件，才有機會學單字。現有開場已調過鏡頭，但替換更大的榕樹、屋簷或招牌後，局部遮蔽、錯點與穿模可能再次發生。四幕的基本造型可辨，近看時材質與尺度不足以解釋地方特色。老師也難從場景本身分辨史實、傳說與後來才有的事物。沒有預算購買模型，仍要保留日後公開商用及整堂課穩定操作的空間。

## Solution

學生先進入可行走的場景，清楚看見本幕焦點。裝置允許時，當幕換上有年代依據的建築、器物和材質。網路或繪圖故障時仍能找齊同一批詞卡。教師可以離線開啟輕量版，也能說明哪些細節出自史料、哪些屬教學想像。先用一座渡口證明這條路可行，再完成第一幕並依驗收結果擴充。

## User Stories

1. 身為學生，我希望在手機直向開場看見河面、棧道和帆船，以便立刻知道往哪裡走。
2. 身為學生，我希望讓榕樹從側邊入鏡且能走近查看氣根，以便認得樹種又不被樹冠遮住。
3. 身為學生，我希望沿木棧道安全走到渡口並點選，以便把地方與單字連起來。
4. 身為學生，我希望分辨遠帆和近岸獨木舟，以便比較船體與用途。
5. 身為學生，我希望觀察水紋、霧、泥岸與蘆葦的前後層次，以便理解河港環境。
6. 身為學生，我希望比較茅草屋和草寮的開口與用途，以便分清住宅和遮棚。
7. 身為學生，我希望在岸邊找出漁網、陶罐和扁擔，以便用器物理解日常勞動。
8. 身為學生，我希望在夜間找到香火袋，天亮時保有視角，以便辨別傳說和建寺歷史。
9. 身為教師，我希望展示有年代標記的屋頂、斗栱、廟埕與正殿，以便解釋動工與落成的差別。
10. 身為學生，我希望分別點選石獅及龍柱並看到證據等級，以便認識裝飾又不誤記年代。
11. 身為學生，我希望沿廟埕辨認香爐、籤、供桌、燈籠、青草攤和戲台，以便理解信仰與市集的關係。
12. 身為學生，我希望沿清代街巷穿過店屋遮簷，以便辨別街屋、騎樓及後世變動。
13. 身為學生，我希望近看紅磚、木構、石板和井口，以便比較不同材料的用途。
14. 身為學生，我希望看清茶行、米行與招牌，操作米袋和算盤詞卡，以便理解商業活動。
15. 身為學生，我希望辨識移動的轎子和油燈，以便了解往來與照明。
16. 身為學生，我希望從街角看見八角樓的飾帶、拱窗與屋簷，以便看懂市場入口。
17. 身為學生，我希望沿側面看出十字形市場與攤位，以便理解建築平面及用途。
18. 身為學生，我希望在市街辨識人力車、腳踏車、郵筒和電燈，以便比較城市交通和設施。
19. 身為學生，我希望辨認喫茶店、廣告塔及其年代標記，以便區分實景依據與情境推想。
20. 身為教師，我希望讓學生探索未實現的市電計畫，以便在保留軌道單字時避免錯誤史實。
21. 身為學生，我希望在桌機、平板和手機以鍵鼠或觸控探索，以便不用更換裝置。
22. 身為學生，我希望旋轉螢幕或收起網址列後仍能繼續走，以便保持方向感。
23. 身為學生，我希望透過實體、徽記、光環或日誌找到正確目標，以便避免隔牆誤觸。
24. 身為學生，我希望看完英日中詞條、詞性、釋義及小記再複習，以便保有完整學習脈絡。
25. 身為學生，我希望每幕找六項即可前進，也能留到十項，以便自行調整課堂時間。
26. 身為學生，我希望結算後複習或重玩，以便檢查本輪發現且重新練習。
27. 身為網路較慢的學生，我希望先操作簡版並只載入所在幕，以便減少等待。
28. 身為低階裝置使用者，我希望在畫質下降、解碼或繪圖失敗時繼續探索，以便保留進度。
29. 身為iPhone 使用者，我希望在 Safari 反覆切幕與回到前景，以便不中斷上課。
30. 身為教師，我希望只拿一個輕量 HTML 就能開完整課程，以便應付教室網路不穩。
31. 身為教師，我希望看到可信度、參考資料與情境說明，以便知道哪些細節可以當史證。
32. 身為美術審查者，我希望使用固定視點比對尺度、光影、色彩和磨損，以便讓四幕有一致質感又可區分。
33. 身為素材管理者，我希望比對零元來源與品質並替換不合格模型，以便不增加採購費。
34. 身為發行者，我希望查清作者、授權版本、商用、修改和分發權，以便保留商業化可能。
35. 身為訪客，我希望在網站及單檔中找到署名與變更紀錄，以便追溯創作來源。
36. 身為建模代理，我希望從已核對的參考與參數重建模組及外部模型變體，以便降低重複人工修改。
37. 身為整合代理，我希望輸出已清理、減面、壓縮的 GLB 和對應錨點，以便讓不同畫質共用互動。
38. 身為維護者，我希望重跑一批素材並阻止不合格輸出，以便避免未核准內容進入發布包。
39. 身為效能審查者，我希望依同一操作路線比較繪製量、下載、幀時間與記憶體，以便量化畫質代價。
40. 身為產品負責人，我希望在第一幕驗收後才放行其餘場景，以便避免反覆重建。
41. 身為授課教師，我希望在全站兩個版本檢查四十張卡和兩條通關路線，以便確保更新後仍能授課。

## Implementation Decisions

下列編號用於需求追溯。金額、保留功能及兩項已核准決策為硬限制。數值預算為待驗證的初始驗收值。驗收紀錄應保留舊值、量測及變更理由，禁止以降低教學要求換取過關。

### A　視覺與史料

- **A1 半寫實標準**　每幕固定開場、行走中景、可點近景各一處。每處驗五項，分別為主輪廓與尺度、材質有別、接觸陰影與光向、前中遠景可讀、生活痕跡與年代。各項 0 缺漏、1 可辨、2 近看可信。各視點至少 8/10 且無 0。保留同尺寸前後圖與逐項理由。錯字、偽史、黑屏、擋住目標或穿模一律退回，分數不得抵銷。
- **A2 尺度與光色**　以 1 單位對應 1 m、Y 向上，地面或水線為樞紐。未知尺寸標估算，先用 1.7 m 比例尺和現有視高校核，物件匯入後與核定包圍盒各軸差 ≤5%。標準路線淨寬至少 1.2 m，視覺邊界與碰撞差 ≤0.2 m，河岸及安全緩衝另註。主光、天空補光、烘焙遮蔽及接觸陰影方向一致。近處保留木紋、磚縫、繩結、磨耗，遠處降低對比。現有色調可調，詞卡及徽記不受霧和曝光淹沒。
- **A3 史料**　每個地標及具年代意義的器物記錄館藏或來源連結、作者／機構、作品及描繪年代、位置、支持及不能支持的細節、引用權、判讀者與日期。優先同期照片、圖面、地圖或公文，次為研究與館方說明。跨期資料需對照變更，衝突保留兩說。分類為「有據／推定／傳說／未實現計畫」，後三類在接觸前可辨識，卡內有短註和來源。無權照片限參考，禁止直接貼圖或輸入外部生成服務。禁止把 AI 畫面當史證。
- **A4 構圖**　保留依畫幅調整水平涵蓋角、後移側移與移動後不重定位。先調站位再調 FOV。四幕焦點見 D。以可視畫面扣掉 HUD、瀏海、底部操作區為安全區。主焦點中心在安全區中間 60% 寬、70% 高內，首屏關鍵輪廓各可見至少一半。第一幕樹冠及樹幹合計占全畫面 ≤30%，中央 40% 寬 × 40% 高區域內樹遮蔽 ≤10%。用同視點輪廓遮罩和截圖判讀，另驗近裁面無穿透。禁用全畫面暗色覆蓋遮醜。

### B　零素材費與商用資格

- **B1 採集**　新增軟體、素材及付費服務支出 NT$0，不開試用訂閱。AI 按物件、時地與用途查館藏及免費來源，先讀頁面與條款。比較輪廓／尺度、時代、拓撲、UV、貼圖、成本及可減面性。採「待查 → 可下載檢查 → 隔離驗證 → 可發布」或「退件」。只取有權取得的必要檔，登入、費用、權利或品質阻礙時用程序化替身。失敗原因與替代 ID 可查。
- **B2 權利**　自製與來源明確 CC0 優先。CC BY 須核版本、作者、授權連結、改作標示及所有附屬內容。逐項確認商用、改作、公開網頁可下載檔的再散布、模型內材質／字體、AI 輔助處理與平台條款。BY-SA 暫隔離待相容審查，NC、ND、Editorial、來源不明或限制無法滿足者不進發行。禁止單憑免費標籤放行。
- **B3 追溯與署名**　識別名採「幕或共用－類別－物件－版本－細節級」。按原始、加工、發布分類。原件保留摘要、取得日、URL、作品名、作者、版本、授權存證與限制，不公開未獲准原檔。衍生件保留父版本、處理工具／參數、變更人及差異、權利與史料 ID、檢驗日、核准狀態及替代。公開署名由實際清單產生，兩版皆可在兩次操作內開啟，含作品、作者、來源、授權與變更，按需保留聲明。舊版可回溯，移除未使用資產後同步移除其引用。

### C　AI 可重建建模流程

- **C1 參數化**　AI 整理可用參考、尺寸區間、材料、接點和可信度。固定 Blender、Python、工具鏈版本、種子與單位。以 Blender Python 從柱距、開間、坡度、屋深和輪廓生成可替換模組。經許可的外模先隔離清除非必要內容，再校正方向、縮放、原點及年代不符零件。自製與外模走相同輸出。缺少可用外模時用自有授權測試件演練。
- **C2 交付**　清重疊／退化面、反法線、錯誤接縫、漏 UV 及無用節點。保護輪廓、文字及互動錨點後減面。PBR 色彩貼圖採 sRGB，法線與粗糙度等資料走線性，可合併遮蔽／粗糙度／金屬度。輸出 GLB 後以 glTF Transform 去重、清理、壓縮，再檢驗 glTF、尺寸、外部依賴、三角形與解碼。驗證器錯誤為零，警告逐項處置。無壓縮解碼能力時仍有可用替代。
- **C3 可重跑**　同一批次由乾淨環境以一個入口重建，輸出場景清單、資產、署名、預算報告及預覽。連跑兩次比對 ID、錨點、尺寸、材質、面數、來源與授權。允許時間戳差異，其他差異須可解釋。任一必要欄缺失、超額、引用遺失或越權即拒絕發行該包，保留上一個合格版本。
- **C4 接入**　同站託管相容版本的 Three.js 核心、GLTFLoader 及必要解碼器，先驗證與 r160 及既有材質共存。每幕清單關聯版本、物件 ID、局部變換、視覺節點、LOD、互動代理、徽記、碰撞、史料、署名與簡模。新模型走保留索引及材質的載入路徑，舊幾何維持合批。兩版由同一教學來源產生，輕量 HTML 內含引擎、簡模及必要聲明，無連線可玩。

### D　四幕場景與教學清單

|編號與年代|開場與視覺設計|每幕十項必達目標及歷史處理|
|---|---|---|
|D1 河岸渡口，18 世紀初|晨光偏暖、灰綠水、濕泥與草岸。左榕氣根框景，棧道導向河面及遠帆。低霧不壓帆頂，微波不閃爍。草屋留修補痕、木樁留水痕|榕樹、渡口、帆船、獨木舟、蘆葦、茅草屋、草寮、漁網、陶罐、扁擔。船型與河岸配置標示推定，保留原住民族交易脈絡|
|D2 龍山寺傳說，1738 動工|靛藍夜景以香火袋暖光為焦點，約第 4 秒起轉為日間廟埕、屋脊和入口。木、灰瓦、石材、朱漆分明，檢核閩南屋頂、斗栱、柱腳與裝飾|香火袋、廟宇、石獅、龍柱、香爐、籤、燈籠、青草攤、戲台、供桌。明示傳說與 1740 本殿落成。未證明為初建構件者改放具年代說明的示意展示|
|D3 清領剝皮寮，19 世紀|沿巷看店面與轎子，天光切過遮簷。街屋開間、簷下深度、屋脊及貨物有變化，木門、磨平石板、紅磚有尺度。排除整排後期牌樓立面|街屋、騎樓、紅磚、茶行、招牌、米袋、算盤、轎子、油燈、水井。米行作店景，騎樓採當時可支持的店前遮蔽空間，細節無據時註明示意|
|D4 日治西門紅樓，1908|斜向看清八角輪廓、紅磚白帶、拱窗與屋簷。明亮天光、街道尺度及行車空間引向十字市場。側路可讀其平面|八角樓、市場、攤位、人力車、腳踏車、喫茶店、電燈、郵筒、廣告塔、電車軌道。未證設施用年代對照，將軌道改為可點的 1928 未實現計畫圖，保留相同詞卡與定位，不在地面暗示通車|

### E　預算、載入與穩定性

**E1 下表為建議門檻，尚無裝置達標結論。** 先以開場約 36k–69k 三角形及 43–49 calls 作參照，標準手機保留約兩倍的送繪空間給材質及焦點。最高畫質由量測決定，非固定機型判斷。MB 為十進位傳輸量，MiB 為二進位估算。

|單幕同時可見或使用的上限|低階 WebGL|標準手機／平板|高階桌機|
|---|---:|---:|---:|
|三角形／Draw calls，含額外通道|85k／70|150k／100|300k／160|
|相異材質實例，含標記|48|64|96|
|單一焦點模型三角形／材質|12k／3|30k／5|60k／8|
|一般／焦點貼圖最大邊 px|512／1024|1024／2048|2048／2048|
|估計常駐紋理／總圖形資源 MiB|48／96|96／160|192／320|
|當幕增強包傳輸上限，含專用解碼器|4 MB|10 MB|15 MB|
|30 秒路線 FPS 中位數下限／幀時間 p95 上限|24／65 ms|30／50 ms|55／25 ms|

- **E2 首屏**　正式版冷快取初始必要資源合計 ≤1.5 MB。固定 10 Mbps 下行、2 Mbps 上行、80 ms RTT，五次從導覽至幕卡退場、畫面可辨且首次輸入有效，中位 ≤5 秒、最慢 ≤7 秒。首幕標準增強版就緒中位 ≤15 秒。切幕至可操作簡模 ≤5 秒。單檔 ≤2 MB，離線開啟 ≤5 秒。把下載、解碼、首幀、解除操作鎖分開記錄。
- **E3 分級**　只請求當幕，低階初始用簡模。近中遠 LOD 先依投影高度 160／48 CSS px 切換，遲滯 10%，挑戰路線不得反覆跳動。相同草叢、樁與屋構用 Instancing 或合批，保留個別詞卡代理。優先 KTX2 或等效壓縮，檢查 GPU 格式支援。紋理預算涵蓋 Canvas、mipmap、未壓縮回退，含陰影貼圖。現行 1536 陰影圖低階須縮減。總量再加頂點、索引與渲染緩衝，不把檔案大小當記憶體。
- **E4 回退**　可操作簡模先顯示。校驗、下載、逾時 12 秒或解碼失敗留在簡模，允許重試，不離開進度。連續兩個 3 秒視窗低於該級幀率下限，先降 DPR，再降陰影、霧與 LOD，最後簡模。避免抖動，本幕不自動升回。WebGL 不可用或中斷時轉 Canvas 簡模，目標 ≥15 FPS、輸入至可見回饋 p95 ≤200 ms，仍可通關。獨立列報，禁止當成手機 WebGL 達標。
- **E5 生命週期**　切幕撤銷舊載入，遲到結果不可掛回。按所有權釋放網格、紋理、材質、事件與動畫，僅保留有界共用資源。連走 1→2→3→4→重玩五輪，同級同視點靜置 10 秒再比，末輪對第二輪的常駐圖形估值與可讀程序記憶體增幅各 ≤10%，幾何和紋理計數不得逐輪增加。零崩潰、重載、錯幕或重複事件。記錄換幕峰值，估計總圖形資源峰值 ≤該級上限的 1.25 倍。不可讀指標標 N/A 並附原因與替代證據。

### F　教學契約

- **F1 詞卡**　沿用 40 個 ID 及幕別，保存英語、詞性、日語及讀音、繁體中文、英中釋義與背景註記。更正廟宇與軌道的矛盾敘述，保留原文與修改依據作校對，遊玩及複習一致。招牌限 Canvas 正字「龍山寺、剝皮寮、茶行、米行、西門市場、喫茶店」。缺字則留白木牌，不合成假字。
- **F2 操作**　鍵鼠、觸控搖桿、拖曳轉向、點選實體、徽記、地環與日誌 Locate 均保留。控制項可點區至少 44 × 44 CSS px，詞卡能捲動且可關閉。碰撞與選取代理獨立於視覺 LOD，保留深度遮蔽，動件同步。每個 ID 至少有一條從出生點合法走到有效點位的路徑。不得隔牆或穿過水岸，拖曳結束不誤開詞卡。
- **F3 進度**　同 ID 重點不累加。5 張鎖、6 張可前進、可留到 10 張。已見可複習，當幕未見可定位，未來幕不解鎖。第四幕 6–9 可手動結束，10 張關卡片後自動結算。可得 24–40 張，複習不增分，重玩清零。旋轉、轉場、降級不抹除本輪紀錄，不新增帳號或跨重新整理存檔。

## Testing Decisions

已確認兩個最高層入口。驗外部行為與輸出。現有建幕時 ID 檢查和本機鏡頭投影可作診斷先例，儲存庫未見自動測試。內部函式、快取物件或合批次數不作功能正確性的唯一證據。

**T1　透過網站完成一堂課**　涵蓋相機、渲染、輸入、場景、卡片、日誌、轉場與結算。

1. 先在 320×850、360×800、390×844、430×932、768×1024 與各自橫向、1366×768 及 1440×900 驗四幕共五種開場（含夜／日），每版至少 60 張。幕卡與過場霧退後截取。核 A4 遮罩，主焦點可辨。企圖穿牆、拖曳後旋轉、收合工具列、切回前景、開關卡片，截圖與輸入紀錄皆要通過。故意過近的樹冠應被判失敗，合法夜景不得誤報。
2. 桌機 Chrome 與 Firefox、macOS Safari、iPhone Safari 真機、iPad Safari 真機、中階 Android Chrome 各記機型、OS、瀏覽器、方向、DPR、畫質、製品版本。手機和平板雙方向。每版跑 6×4 及 10×4，含 5→6、同卡重點、切幕後複習、終局重玩。每 ID 成功點一次，另測遮擋與鄰近空白不誤點。強制 404、壞檔、延遲、解碼器缺失、失去 context、無 WebGL 和離線單檔。實機缺席列待驗，不用模擬器代簽。
3. 每幕按「原地環視 10 秒、行走 10 秒、接近並點擊 10 秒」跑三回。統計活動幀，不含刻意暫停的模態窗或背景，另列過場。逐回計算每秒 FPS 中位數及幀間隔 p95，三回均需達標。報送繪峰值、慢幀、記憶體計算表與 E2／E5 原始紀錄。高階桌機以 60 FPS 為設計目標。輕量版 WebGL 依實機同級幀率驗收。

**T2　從素材清單產生可發布場景包**　涵蓋史料、權利、重建、輸出、壓縮、署名、預算與教學對應。

1. 採自製物件及合法可改作測試件，從乾淨狀態連建兩次。核 C3 及授權、來源、版本、錨點全數對應，兩版無孤兒詞卡、未署名引用或外部依賴遺漏。
2. 獨立注入付費、未知授權、NC、缺作者、未核貼圖、史料跨期未標、漏 ID、重複 ID、壞 GLB、缺替代、超預算各一例。每次要指出違規物件、原因與替代，舊合格包保持可用。只輸出警告仍可發布算失敗。

## Out of Scope

本次僅規劃及發布工票。實作階段也不採購、不大量抓取、不引入付費 API、寫實人群、全城復原、多人連線、帳號、課程改版或引擎全面換代。沒有證據時不承諾精確復原。禁止提前量產第二至四幕。

## Further Notes

|階段|可展示結果|放行條件|
|---|---|---|
|0 現況與前置調整|重現兩版基線、可切換簡模、合法與拒絕樣本|先完成共用接入與對照測試，無功能倒退|
|1 渡口概念驗證|一座可走可點的正式木棧道，能退回簡模|G1 通過 T1 渡口路線、T2、手機 Safari 實機與預算，才擴建本幕|
|2 河岸完整驗收|十項、三視點、雙版本與跨裝置報告|G2 全部第一幕要求通過，才能開工其他幕。缺實機、權利、史料標示或效能失敗時維持封鎖|
|3 龍山寺|夜與日、十項、史料說明|G2 後可獨立開始，幕內整合後驗收|
|4 剝皮寮|街巷、商業活動、十項|同受 G2 控制，無須等待寺廟|
|5 西門市場|八角樓、十字市場及年代對照、十項|同受 G2 控制，無須等待剝皮寮|
|6 全站|兩種製品及驗收紀錄|後三幕各自通過後，全站 T1／T2、雙路線、五輪穩定與署名全過。失敗退回上一個合格包|

各幕依階段順序安排資源，3–5 得在不同工作區平行。未測即待驗，超標先刪減非教學性裝飾或替換模型。每次放行需附版本、原始證據、審查人與日期。

---

# 3　工票總覽與拆分決策

目前共 37 張。編號按依賴先後排列，均已發布。P0 優先處理基礎、河岸與最終放行，P1 為 G2 後必做的各幕。優先序不解除阻擋。每張以一段能展示的行為或一個可重跑的放行判定為界。跨裝置驗收重用前票回放，缺陷回原票修正。

|編號與議題|階段|優先|標題|直接前置|可驗收成果|
|---|---:|---|---|---|---|
|BK-01 · [#2](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/2)|0|P0|[鎖定四幕教學與開場基線](issues/01-baseline.md)|無|可重播情境、基準快照、40 項清冊與已知偏差表|
|BK-02 · [#3](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/3)|0|P0|[用渡口證明換外觀仍能點對詞卡](issues/02-binding.md)|[01](issues/01-baseline.md)|可展示的雙外觀渡口與教學對照紀錄|
|BK-03 · [#4](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/4)|0|P0|[讓一件自製陶罐通過零元審核與署名](issues/03-rights.md)|無|可重建的自製樣本包、權利與史料清單、署名預覽及拒絕報告|
|BK-04 · [#5](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/5)|0|P0|[讓單檔輕量版離線走完四幕](issues/04-lite.md)|[01](issues/01-baseline.md)|可重建的輕量版製品與離線驗收紀錄|
|BK-05 · [#6](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/6)|1|P0|[同站載入渡口樣本並在故障時繼續探索](issues/05-delivery.md)|[02](issues/02-binding.md)|可互動的同站渡口樣本、載入時序及故障回放|
|BK-06 · [#7](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/7)|1|P0|[重建一座能走到底的木棧道](issues/06-pier.md)|[03](issues/03-rights.md)、[05](issues/05-delivery.md)|渡口建模參數、最佳化場景包、製品預覽及重建比對|
|BK-07 · [#8](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/8)|1|P0|[G1 在手機上驗證可授課的渡口](issues/07-gate-one.md)|[04](issues/04-lite.md)、[06](issues/06-pier.md)|可重播示範與 G1 放行紀錄，未通過不得標完成|
|BK-08 · [#9](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/9)|2|P0|[讓左側榕樹能近看又不擋河景](issues/08-banyan.md)|[07](issues/07-gate-one.md)|榕樹場景變體、遮蔽比例表及點選回放|
|BK-09 · [#10](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/10)|2|P0|[從棧道辨別帆船與獨木舟](issues/09-boats.md)|[07](issues/07-gate-one.md)|雙船場景、船型判讀及導航紀錄|
|BK-10 · [#11](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/11)|2|P0|[沿蘆葦岸看見水紋、晨霧與岸線](issues/10-shore.md)|[07](issues/07-gate-one.md)|可走的河岸、蘆葦詞卡路徑與兩級水景對照|
|BK-11 · [#12](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/12)|2|P0|[比較茅草屋與草寮的使用方式](issues/11-shelters.md)|[07](issues/07-gate-one.md)|兩種住居模組實景與可達性紀錄|
|BK-12 · [#13](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/13)|2|P0|[在岸邊找到漁網、陶罐與扁擔](issues/12-gear.md)|[07](issues/07-gate-one.md)|岸邊器物組及三目標點選錄影|
|BK-13 · [#14](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/14)|2|P0|[讓河岸在低效能裝置上自動降級](issues/13-adaptive.md)|[07](issues/07-gate-one.md)|可展示的降級與續玩路線、逐級資源對照|
|BK-14 · [#15](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/15)|2|P0|[G2 以完整河岸課堂決定能否擴幕](issues/14-gate-bank.md)|[08](issues/08-banyan.md)、[09](issues/09-boats.md)、[10](issues/10-shore.md)、[11](issues/11-shelters.md)、[12](issues/12-gear.md)、[13](issues/13-adaptive.md)|第一幕候選包、跨裝置對照與 G2 簽核表|
|BK-15 · [#16](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/16)|3|P1|[跟著香火袋從夜色走到廟埕](issues/15-legend.md)|[14](issues/14-gate-bank.md)|夜日傳說體驗及三種行為回放|
|BK-16 · [#17](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/17)|3|P1|[從廟埕看懂初建與落成時序](issues/16-temple.md)|[14](issues/14-gate-bank.md)|可探索廟宇主體與經校訂的跨版本教學內容|
|BK-17 · [#18](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/18)|3|P1|[從廟門分辨石獅與龍柱](issues/17-guardians.md)|[16](issues/16-temple.md)|門前裝飾、年代說明和雙目標命中紀錄|
|BK-18 · [#19](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/19)|3|P1|[在供桌前辨認香爐、籤與供桌](issues/18-ritual.md)|[14](issues/14-gate-bank.md)|祭祀近景與三卡回放|
|BK-19 · [#20](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/20)|3|P1|[走訪燈籠、青草攤和戲台](issues/19-forecourt.md)|[14](issues/14-gate-bank.md)|周邊市集路線與素材替代紀錄|
|BK-20 · [#21](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/21)|3|P1|[交付能分清傳說與史實的龍山寺導覽](issues/20-gate-temple.md)|[15](issues/15-legend.md)、[17](issues/17-guardians.md)、[18](issues/18-ritual.md)、[19](issues/19-forecourt.md)|第二幕整合導覽與放行紀錄|
|BK-21 · [#22](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/22)|4|P1|[沿清代街屋走過連續遮簷](issues/21-shops.md)|[14](issues/14-gate-bank.md)|模組化街巷、兩個學習點與街型對照|
|BK-22 · [#23](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/23)|4|P1|[在井邊比較磚、木和石板](issues/22-well.md)|[14](issues/14-gate-bank.md)|井邊尋物路線及材料近景對照|
|BK-23 · [#24](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/24)|4|P1|[在茶行前讀懂店招](issues/23-tea.md)|[21](issues/21-shops.md)|茶行店面、兩張詞卡互動與字形測例|
|BK-24 · [#25](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/25)|4|P1|[用米袋和算盤完成米行辨物](issues/24-rice.md)|[21](issues/21-shops.md)|米行櫃檯、貨物與雙卡驗證|
|BK-25 · [#26](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/26)|4|P1|[跟隨轎子找到油燈](issues/25-sedan.md)|[14](issues/14-gate-bank.md)|可跟隨的街景路線與動件命中紀錄|
|BK-26 · [#27](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/27)|4|P1|[交付可走通的清領商街課程](issues/26-gate-street.md)|[22](issues/22-well.md)、[23](issues/23-tea.md)、[24](issues/24-rice.md)、[25](issues/25-sedan.md)|第三幕整合導覽與放行紀錄|
|BK-27 · [#28](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/28)|5|P1|[從街角辨認八角樓入口](issues/27-octagon.md)|[14](issues/14-gate-bank.md)|市場入口場景、構件依據和環繞紀錄|
|BK-28 · [#29](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/29)|5|P1|[沿市場側路看見十字平面與攤位](issues/28-market.md)|[14](issues/14-gate-bank.md)|十字市場、攤位與配置對照|
|BK-29 · [#30](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/30)|5|P1|[比較人力車和腳踏車的移動空間](issues/29-transport.md)|[14](issues/14-gate-bank.md)|雙車路線、年代對照及點選紀錄|
|BK-30 · [#31](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/31)|5|P1|[沿著電燈找到郵筒](issues/30-services.md)|[14](issues/14-gate-bank.md)|街道設施及兩級畫質對照|
|BK-31 · [#32](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/32)|5|P1|[比較喫茶店與廣告塔的年代](issues/31-cafe.md)|[14](issues/14-gate-bank.md)|商業街角與跨期展示說明|
|BK-32 · [#33](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/33)|5|P1|[把電車軌道變成未實現計畫的線索](issues/32-tram.md)|[14](issues/14-gate-bank.md)|可點的市電計畫圖及史實校訂驗證|
|BK-33 · [#34](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/34)|5|P1|[完成市場街區與結算導覽](issues/33-gate-market.md)|[27](issues/27-octagon.md)、[28](issues/28-market.md)、[29](issues/29-transport.md)、[30](issues/30-services.md)、[31](issues/31-cafe.md)、[32](issues/32-tram.md)|第四幕完整市場路線與放行紀錄|
|BK-34 · [#35](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/35)|6|P0|[驗證兩種製品都能上完整四幕課程](issues/34-journeys.md)|[20](issues/20-gate-temple.md)、[26](issues/26-gate-street.md)、[33](issues/33-gate-market.md)|整堂課回放、雙版功能與裝置覆蓋報告|
|BK-35 · [#36](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/36)|6|P0|[連續五輪切幕仍可探索和複習](issues/35-endurance.md)|[20](issues/20-gate-temple.md)、[26](issues/26-gate-street.md)、[33](issues/33-gate-market.md)|可重跑的穩定性路線、逐幕資源曲線與故障結果|
|BK-36 · [#37](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/37)|6|P0|[從清單重建兩版並核對發行資格](issues/36-release.md)|[20](issues/20-gate-temple.md)、[26](issues/26-gate-street.md)、[33](issues/33-gate-market.md)|兩種本地候選製品、署名、授權及拒絕紀錄|
|BK-37 · [#38](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/38)|6|P0|[用同一版號做最後課堂驗收與回復演練](issues/37-accept.md)|[34](issues/34-journeys.md)、[35](issues/35-endurance.md)、[36](issues/36-release.md)|帶版本及日期的最終驗收表、回復證據與未結事項|

### 拆分與依賴決策

核准版本保留 37 張子議題及 61 條直接阻擋關係。每張交付一段可展示的行為或一次有證據的驗收。BK-17 採用 BK-16 的門柱座標，BK-23、BK-24 使用 BK-21 的店面開間。BK-05 的故障回退與 BK-06 的正式渡口分開驗收，方便區分載入問題與模型問題。

---

# 4　工票相依圖

箭頭由前置成果指向後續工票。跨圖同號是同一張票。14 要收齊 08–13，33 要收齊 27–32。共 61 條直接依賴。Phase 3、4、5 共用第一幕放行點。

### 前置調整與渡口

```mermaid
flowchart TD
  B01["01 教學基線"]
  B02["02 渡口代理"]
  B03["03 素材審核"]
  B04["04 單檔離線"]
  B05["05 同站載入"]
  B06["06 木棧道"]
  B07["07 G1渡口"]
  B01 --> B02
  B01 --> B04
  B02 --> B05
  B03 --> B06
  B05 --> B06
  B04 --> B07
  B06 --> B07
```

### 第一幕自然景觀

```mermaid
flowchart TD
  B07["07 G1渡口"]
  B08["08 榕樹"]
  B09["09 雙船"]
  B10["10 河岸水景"]
  B14["14 G2河岸"]
  B07 --> B08
  B07 --> B09
  B07 --> B10
  B08 --> B14
  B09 --> B14
  B10 --> B14
```

### 第一幕生活與效能

```mermaid
flowchart TD
  B07["07 G1渡口"]
  B11["11 住居"]
  B12["12 岸邊器物"]
  B13["13 畫質降級"]
  B14["14 G2河岸"]
  B07 --> B11
  B07 --> B12
  B07 --> B13
  B11 --> B14
  B12 --> B14
  B13 --> B14
```

### 第二幕

```mermaid
flowchart TD
  B14["14 G2河岸"]
  B15["15 香火袋"]
  B16["16 廟宇主體"]
  B17["17 門前石雕"]
  B18["18 祭祀器具"]
  B19["19 周邊市集"]
  B20["20 龍山寺驗收"]
  B14 --> B15
  B14 --> B16
  B16 --> B17
  B14 --> B18
  B14 --> B19
  B15 --> B20
  B17 --> B20
  B18 --> B20
  B19 --> B20
```

### 第三幕

```mermaid
flowchart TD
  B14["14 G2河岸"]
  B21["21 街屋"]
  B22["22 井邊"]
  B23["23 茶行"]
  B24["24 米行"]
  B25["25 轎子"]
  B26["26 剝皮寮驗收"]
  B14 --> B21
  B14 --> B22
  B21 --> B23
  B21 --> B24
  B14 --> B25
  B22 --> B26
  B23 --> B26
  B24 --> B26
  B25 --> B26
```

### 第四幕建築與車輛

```mermaid
flowchart TD
  B14["14 G2河岸"]
  B27["27 八角樓"]
  B28["28 市場"]
  B29["29 雙車"]
  B33["33 紅樓驗收"]
  B14 --> B27
  B14 --> B28
  B14 --> B29
  B27 --> B33
  B28 --> B33
  B29 --> B33
```

### 第四幕設施與史實

```mermaid
flowchart TD
  B14["14 G2河岸"]
  B30["30 公共設施"]
  B31["31 商業街角"]
  B32["32 市電計畫"]
  B33["33 紅樓驗收"]
  B14 --> B30
  B14 --> B31
  B14 --> B32
  B30 --> B33
  B31 --> B33
  B32 --> B33
```

### 全站驗收

```mermaid
flowchart TD
  B20["20 龍山寺驗收"]
  B26["26 剝皮寮驗收"]
  B33["33 紅樓驗收"]
  B34["34 課堂全程"]
  B35["35 五輪穩定"]
  B36["36 發行資格"]
  B37["37 最終驗收"]
  B20 --> B34
  B26 --> B34
  B33 --> B34
  B20 --> B35
  B26 --> B35
  B33 --> B35
  B20 --> B36
  B26 --> B36
  B33 --> B36
  B34 --> B37
  B35 --> B37
  B36 --> B37
```

---

# 5　核准開工後可立即開始

已核准工票發布，實作另行啟動。按依賴計算，只有兩張沒有前置工票。

1. [#2](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/2) · **BK-01　鎖定四幕教學與開場基線**。提供可重播課程和反例，之後每次換模都能辨識退步。
2. [#4](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/4) · **BK-03　讓一件自製陶罐通過零元審核與署名**。可用既有資產與測試資料獨立驗證，無須等建模或外部帳號。

BK-01 完成後可接續處理 BK-02 及 BK-04。BK-03 若先完成，BK-06 仍須等 BK-05。

---

# 6　平行開發與交接

|條件|可並行的工作|交接方式|
|---|---|---|
|核准開工|01、03|一方保存舊版行為，一方製作權利與署名樣本|
|01 完成|02、04，未結束的 03 可續行|02 改互動代理，04 只處理自含製品，合流時對照相同詞卡清冊|
|02 完成|05 可先做，不必等待 04|05 用自製小樣，待 03、05 合流由 06 驗正式渡口。04、06 合流供 07|
|07 通過 G1|08、09、10、11、12、13|固定渡口、水線、視點與詞卡 ID，各自僅替換所屬情境。14 整合驗第一幕|
|14 通過 G2|第二幕 15、16、18、19，第三幕 21、22、25，第四幕 27–32|沿用現有軸線和座標。共用入口採單一整合者，分開審查各情境，避免彼此覆寫|
|16 或 21 完成|16 解鎖 17，21 解鎖 23 與 24|以已核定門柱及開間實際尺寸為界，各幕分別進 20、26、33|
|20、26、33 都完成|34、35、36|同一候選版本平行跑課堂、穩定性及重建，37 核同版證據|

當多張票接觸同一頁面，按場景分支整合並重跑基線。合併衝突屬協調問題，不額外增加工票相依。第 3–5 階段保留建議順序，人力不足時先做龍山寺。

---

# 7　逐票索引

每項列出標題、直接阻擋與學生或維護者能驗證的行為。點標題開啟工票全文，點議題號碼查看 GitHub 上的最新進度。

1. **[BK-01 鎖定四幕教學與開場基線](issues/01-baseline.md)** · [#2](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/2)　前置【無】　讓維護者從現行入口重播四幕，辨認後續替換造成的退步。
2. **[BK-02 用渡口證明換外觀仍能點對詞卡](issues/02-binding.md)** · [#3](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/3)　前置【01】　先在舊渡口引入獨立互動代理，讓同一地點能切換兩種內建外觀。
3. **[BK-03 讓一件自製陶罐通過零元審核與署名](issues/03-rights.md)** · [#4](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/4)　前置【無】　用既有陶罐建立完整來源到公開署名的最小範例，拒絕不可商用替代品。
4. **[BK-04 讓單檔輕量版離線走完四幕](issues/04-lite.md)** · [#5](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/5)　前置【01】　教師只帶一個自含 HTML 也能授課，與正式入口共用詞卡來源。
5. **[BK-05 同站載入渡口樣本並在故障時繼續探索](issues/05-delivery.md)** · [#6](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/6)　前置【02】　學生一進場就能走，以自製極簡 GLB 切換渡口，驗證故障及切幕時的安全性。
6. **[BK-06 重建一座能走到底的木棧道](issues/06-pier.md)** · [#7](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/7)　前置【03、05】　用參數化木樁、繩結和濕木板替代樣本，從來源重建到網站上點中渡口。
7. **[BK-07 G1 在手機上驗證可授課的渡口](issues/07-gate-one.md)** · [#8](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/8)　前置【04、06】　把第一個完整渡口設為可重播的手機示範，判定是否可展開河岸建模。
8. **[BK-08 讓左側榕樹能近看又不擋河景](issues/08-banyan.md)** · [#9](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/9)　前置【07】　學生從河景走向榕樹，能看出樹幹、枝葉空隙與氣根，並取得榕樹卡。
9. **[BK-09 從棧道辨別帆船與獨木舟](issues/09-boats.md)** · [#10](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/10)　前置【07】　學生由岸邊辨別近岸獨木舟與遠帆，移動時仍能各取一張卡。
10. **[BK-10 沿蘆葦岸看見水紋、晨霧與岸線](issues/10-shore.md)** · [#11](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/11)　前置【07】　走到岸邊能分辨水、濕泥、草岸與遠景，也能找到蘆葦。
11. **[BK-11 比較茅草屋與草寮的使用方式](issues/11-shelters.md)** · [#12](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/12)　前置【07】　學生走近封閉茅草屋與開放草寮，從屋架和生活痕跡認出兩種用途。
12. **[BK-12 在岸邊找到漁網、陶罐與扁擔](issues/12-gear.md)** · [#13](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/13)　前置【07】　把岸邊勞動器物做成一段近距離辨物路線。
13. **[BK-13 讓河岸在低效能裝置上自動降級](issues/13-adaptive.md)** · [#14](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/14)　前置【07】　用渡口示範在低幀率或缺解碼器時調低負載，學生不必重新開始。
14. **[BK-14 G2 以完整河岸課堂決定能否擴幕](issues/14-gate-bank.md)** · [#15](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/15)　前置【08、09、10、11、12、13】　讓教師在實機驗完整第一幕與進入下一幕，作出可回溯的擴幕決定。
15. **[BK-15 跟著香火袋從夜色走到廟埕](issues/15-legend.md)** · [#16](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/16)　前置【14】　讓學生辨認傳說中的發光香火袋，並在天亮後繼續探索。
16. **[BK-16 從廟埕看懂初建與落成時序](issues/16-temple.md)** · [#17](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/17)　前置【14】　從正面和側面辨識閩南屋頂、柱距、斗栱，點廟宇能分辨動工和落成年。
17. **[BK-17 從廟門分辨石獅與龍柱](issues/17-guardians.md)** · [#18](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/18)　前置【16】　學生從兩側靠近已確定的門柱位置，點選石獅和龍柱了解其象徵。
18. **[BK-18 在供桌前辨認香爐、籤與供桌](issues/18-ritual.md)** · [#19](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/19)　前置【14】　學生走到祭祀區，從同一組供具中分別取三張卡。
19. **[BK-19 走訪燈籠、青草攤和戲台](issues/19-forecourt.md)** · [#20](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/20)　前置【14】　沿廟埕周邊完成一段不擋主入口的市集探索。
20. **[BK-20 交付能分清傳說與史實的龍山寺導覽](issues/20-gate-temple.md)** · [#21](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/21)　前置【15、17、18、19】　教師可由香火袋帶到廟宇與市集，連續玩過夜日轉場。
21. **[BK-21 沿清代街屋走過連續遮簷](issues/21-shops.md)** · [#22](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/22)　前置【14】　沿巷口走進店前遮蔽空間，辨別街屋和騎樓。
22. **[BK-22 在井邊比較磚、木和石板](issues/22-well.md)** · [#23](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/23)　前置【14】　學生從既有井邊走到磚牆，辨別鋪面、井緣和店屋材料。
23. **[BK-23 在茶行前讀懂店招](issues/23-tea.md)** · [#24](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/24)　前置【21】　在已定位店面找到茶行，分辨店鋪與懸掛招牌。
24. **[BK-24 用米袋和算盤完成米行辨物](issues/24-rice.md)** · [#25](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/25)　前置【21】　學生走到既有開間內的米行，辨認貨物和記帳工具。
25. **[BK-25 跟隨轎子找到油燈](issues/25-sedan.md)** · [#26](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/26)　前置【14】　學生在行進路線辨識轎子，再找到固定的油燈。
26. **[BK-26 交付可走通的清領商街課程](issues/26-gate-street.md)** · [#27](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/27)　前置【22、23、24、25】　教師能由巷口帶到井邊、店面與轎子，說明清代街型。
27. **[BK-27 從街角辨認八角樓入口](issues/27-octagon.md)** · [#28](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/28)　前置【14】　學生從正面走向側面，看到八角體、紅磚、白色飾帶、拱窗和屋簷。
28. **[BK-28 沿市場側路看見十字平面與攤位](issues/28-market.md)** · [#29](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/29)　前置【14】　從原有市場側路看懂兩翼關係，再走近攤位。
29. **[BK-29 比較人力車和腳踏車的移動空間](issues/29-transport.md)** · [#30](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/30)　前置【14】　學生在街邊觀察車輪、車身與把手，辨認兩種交通工具。
30. **[BK-30 沿著電燈找到郵筒](issues/30-services.md)** · [#31](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/31)　前置【14】　學生用路燈作方向線索，辨識郵筒及公共設施的年代。
31. **[BK-31 比較喫茶店與廣告塔的年代](issues/31-cafe.md)** · [#32](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/32)　前置【14】　學生走進商業街角，能區分 1908 年已有證據的景物和跨期展示。
32. **[BK-32 把電車軌道變成未實現計畫的線索](issues/32-tram.md)** · [#33](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/33)　前置【14】　學生在市場旁找到市電計畫示意圖，保留原電車軌道卡的發現與複習。
33. **[BK-33 完成市場街區與結算導覽](issues/33-gate-market.md)** · [#34](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/34)　前置【27、28、29、30、31、32】　讓學生從八角入口走到十字市場，完成十項或在第六項後結束。
34. **[BK-34 驗證兩種製品都能上完整四幕課程](issues/34-journeys.md)** · [#35](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/35)　前置【20、26、33】　教師從第一幕帶到結算，正式版和離線單檔有一致的教學結果。
35. **[BK-35 連續五輪切幕仍可探索和複習](issues/35-endurance.md)** · [#36](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/36)　前置【20、26、33】　使用者跨幕往返、重玩及切回前景時仍能順暢上課。
36. **[BK-36 從清單重建兩版並核對發行資格](issues/36-release.md)** · [#37](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/37)　前置【20、26、33】　發行者從同一來源產出可追溯的雙版候選包，訪客能查閱實際使用作品。
37. **[BK-37 用同一版號做最後課堂驗收與回復演練](issues/37-accept.md)** · [#38](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/38)　前置【34、35、36】　產品負責人取得可重驗的放行或退回決定，確定教師能安全使用指定版本。

---

# 8　需求追溯

每列均對應已發布工票，測試結果須在實作後另行驗收。T1 驗網站旅程，T2 驗可發布場景包。跨票最終由 37 比對同版證據。

### 規格決策與工票

|規格|主責或驗證票|
|---|---|
|A1 美術三視點|06、07、08、10、11、12、14、18、20、22、24、26、33、37|
|A2 尺度與材質|06、08、10、11、16、17、18、21、22、24、25、27、28、29、30|
|A3 史料分級|03、09、11、15、16、17、19、20、21、22、23、26、27、28、29、30、31、32、33、36、37|
|A4 構圖與遮罩|01、07、08、09、10、14、15、16、20、21、26、27、33、34|
|B1 搜尋與替代|03、12、19、36|
|B2 權利與商用|03、06、19、36|
|B3 版本與署名|03、06、12、14、31、36、37|
|C1 程序化生成與外模|06、09、11、16、21、23、27、28、36|
|C2 PBR、清理與壓縮|06、08、10、22、36|
|C3 重建及拒絕|03、06、07、14、36、37|
|C4 雙製品接入|02、04、05、06、25、34、36|
|D1 河岸渡口|06、07、08、09、10、11、12、14、34|
|D2 龍山寺傳說|15、16、17、18、19、20、34|
|D3 清領剝皮寮|21、22、23、24、25、26、34|
|D4 日治西門紅樓|27、28、29、30、31、32、33、34|
|E1 繪製與資源上限|01、07、13、14、20、26、33、35、36|
|E2 下載和可操作時間|04、05、07、13、14、35|
|E3 LOD、合批與壓縮|10、13、14、21、35|
|E4 故障與降級|05、07、13、14、35|
|E5 切幕與記憶體|05、13、14、35、37|
|F1 三語與校訂|01、02、04、14、15、16、17、18、20、23、24、26、27、30、31、32、33、34|
|F2 命中與通行|01、02、05、06、08、09、10、11、12、14、15、17、18、19、21、22、23、24、25、27、28、29、30、31、32、34|
|F3 進度及結算|01、02、04、05、13、14、20、26、32、33、34、35、37|
|T1 網站行為|01、02、04、05、06、07、08、09、10、11、12、13、14、15、16、17、18、19、20、21、22、23、24、25、26、27、28、29、30、31、32、33、34、35、37|
|T2 重建至可發布包|03、06、07、14、20、26、33、36、37|

### 故事與可展示行為

|故事|需求|工票|
|---|---|---|
|1|在手機直向開場看見河面、棧道和帆船|07、08、09、10、14|
|2|讓榕樹從側邊入鏡且能走近查看氣根|08|
|3|沿木棧道安全走到渡口並點選|02、05、06、07|
|4|分辨遠帆和近岸獨木舟|09|
|5|觀察水紋、霧、泥岸與蘆葦的前後層次|10|
|6|比較茅草屋和草寮的開口與用途|11|
|7|在岸邊找出漁網、陶罐和扁擔|12|
|8|在夜間找到香火袋，天亮時保有視角|15、20|
|9|展示有年代標記的屋頂、斗栱、廟埕與正殿|16、20|
|10|分別點選石獅及龍柱並看到證據等級|17、20|
|11|沿廟埕辨認香爐、籤、供桌、燈籠、青草攤和戲台|18、19、20|
|12|沿清代街巷穿過店屋遮簷|21、26|
|13|近看紅磚、木構、石板和井口|22、26|
|14|看清茶行、米行與招牌，操作米袋和算盤詞卡|23、24、26|
|15|辨識移動的轎子和油燈|25、26|
|16|從街角看見八角樓的飾帶、拱窗與屋簷|27、33|
|17|沿側面看出十字形市場與攤位|28、33|
|18|在市街辨識人力車、腳踏車、郵筒和電燈|29、30、33|
|19|辨認喫茶店、廣告塔及其年代標記|31、33|
|20|讓學生探索未實現的市電計畫|32、33|
|21|在桌機、平板和手機以鍵鼠或觸控探索|01、04、14、34|
|22|旋轉螢幕或收起網址列後仍能繼續走|01、08、15、34|
|23|透過實體、徽記、光環或日誌找到正確目標|01、02、08、12、17、18、22、24、25、28、29、30、34|
|24|看完英日中詞條、詞性、釋義及小記再複習|01、02、04、14、16、18、23、24、31、32、34|
|25|每幕找六項即可前進，也能留到十項|01、04、14、20、26、33、34|
|26|結算後複習或重玩|01、04、33、34|
|27|先操作簡版並只載入所在幕|05、07、13、35|
|28|在畫質下降、解碼或繪圖失敗時繼續探索|05、07、13、35|
|29|在 Safari 反覆切幕與回到前景|07、13、14、34、35、37|
|30|只拿一個輕量 HTML 就能開完整課程|04、34|
|31|看到可信度、參考資料與情境說明|03、09、15、16、17、20、21、26、27、29、30、31、32|
|32|使用固定視點比對尺度、光影、色彩和磨損|06、07、08、10、11、14、20、22、26、33|
|33|比對零元來源與品質並替換不合格模型|03、12、19、36|
|34|查清作者、授權版本、商用、修改和分發權|03、06、19、36、37|
|35|在網站及單檔中找到署名與變更紀錄|03、06、12、36|
|36|從已核對的參考與參數重建模組及外部模型變體|06、09、11、16、21、23、27、28、36|
|37|輸出已清理、減面、壓縮的 GLB 和對應錨點|02、05、06、10、21、25、36|
|38|重跑一批素材並阻止不合格輸出|03、06、07、14、36|
|39|依同一操作路線比較繪製量、下載、幀時間與記憶體|01、07、13、14、35、37|
|40|在第一幕驗收後才放行其餘場景|07、14、37|
|41|在全站兩個版本檢查四十張卡和兩條通關路線|34、35、36、37|

### 40 張原始詞卡逐一核對

|幕|既有 ID|英文|日文|繁中|主責|幕驗收|
|---|---|---|---|---|---|---|
|1|act1-sailboat|sailboat|帆船（はんせん）|帆船|09|14|
|1|act1-ferry|ferry pier|渡し場（わたしば）|渡口|06|14|
|1|act1-banyan|banyan tree|ガジュマル|榕樹|08|14|
|1|act1-thatched-hut|thatched hut|茅葺き小屋（かやぶきごや）|茅草屋|11|14|
|1|act1-straw-shed|straw shed|藁小屋（わらごや）|草寮|11|14|
|1|act1-fishing-net|fishing net|漁網（ぎょもう）|漁網|12|14|
|1|act1-clay-pot|clay pot|土器（どき）|陶罐|12|14|
|1|act1-canoe|canoe|カヌー|獨木舟|09|14|
|1|act1-reeds|reeds|葦（あし）|蘆葦|10|14|
|1|act1-carrying-pole|carrying pole|天秤棒（てんびんぼう）|扁擔|12|14|
|2|act2-incense-pouch|incense pouch|香り袋（かおりぶくろ）|香火袋|15|20|
|2|act2-temple|temple|お寺（おてら）|廟宇|16|20|
|2|act2-stone-lion|stone lion|石獅子（いしじし）|石獅|17|20|
|2|act2-dragon-pillar|dragon pillar|龍柱（りゅうばしら）|龍柱|17|20|
|2|act2-incense-burner|incense burner|香炉（こうろ）|香爐|18|20|
|2|act2-fortune-sticks|fortune sticks|おみくじ|籤|18|20|
|2|act2-lantern|lantern|提灯（ちょうちん）|燈籠|19|20|
|2|act2-herb-stall|herb stall|薬草店（やくそうてん）|青草攤|19|20|
|2|act2-stage|temple stage|野外舞台（やがいぶたい）|戲台|19|20|
|2|act2-altar-table|offering table|供物台（くもつだい）|供桌|18|20|
|3|act3-arcade|arcade|アーケード|騎樓|21|26|
|3|act3-red-brick|red brick|赤レンガ（あかレンガ）|紅磚|22|26|
|3|act3-shophouse|shophouse|店舗兼住宅（てんぽけんじゅうたく）|街屋|21|26|
|3|act3-tea-shop|tea shop|茶屋（ちゃや）|茶行|23|26|
|3|act3-rice-sack|rice sack|米袋（こめぶくろ）|米袋|24|26|
|3|act3-abacus|abacus|そろばん|算盤|24|26|
|3|act3-sedan-chair|sedan chair|駕籠（かご）|轎子|25|26|
|3|act3-oil-lamp|oil lamp|油灯（ゆとう）|油燈|25|26|
|3|act3-well|well|井戸（いど）|水井|22|26|
|3|act3-signboard|signboard|看板（かんばん）|招牌|23|26|
|4|act4-red-house|octagonal tower|八角塔（はっかくとう）|八角樓|27|33|
|4|act4-market|market|市場（いちば）|市場|28|33|
|4|act4-rickshaw|rickshaw|人力車（じんりきしゃ）|人力車|29|33|
|4|act4-bicycle|bicycle|自転車（じてんしゃ）|腳踏車|29|33|
|4|act4-cafe|café|喫茶店（きっさてん）|喫茶店|31|33|
|4|act4-street-lamp|electric street lamp|電灯（でんとう）|電燈|30|33|
|4|act4-postbox|postbox|郵便ポスト（ゆうびんポスト）|郵筒|30|33|
|4|act4-stall|market stall|屋台（やたい）|攤位|28|33|
|4|act4-advertising-tower|advertising tower|広告塔（こうこくとう）|廣告塔|31|33|
|4|act4-tram-track|tram track|路面電車の線路（ろめんでんしゃのせんろ）|電車軌道|32|33|

### 核准事項與證據去向

|需求|工票與證據|
|---|---|
|NT$0、商用、AI 自動製作|03、06、36 的來源與拒絕樣本、重建報告及署名|
|單入口同站分檔、單檔輕量版|04、05、34、36 的離線與同站製品比對|
|保留探索、進度、教學與黑色橢圓反例|01、02、07、08、14、34 的兩條完整路線與遮罩|
|裝置、輸入、分級、切幕|13、14、34、35 的真機與五輪證據|
|第一幕先行|07、14 缺證即停止，第二至四幕開始票均由 14 控制|
|原生關係及發布審核|屬本次規劃交付的核准流程，不另派開發票。已核准發布並確認 37 張子議題與 61 條原生阻擋關係。|
