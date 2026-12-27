# 《艋舺三百年》｜37 張工票 AI 分工

2026\-12\-27 · [核准規格](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1) · [工票依賴](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/165724ea394aa14d67501df61a4ba2aa7782e23b/docs/bangka-3d/04-dependencies.md) · 規劃建議，未派工。

**先跑 BK\-01 與 BK\-03。** 以第一幕作為 12 Days of Astra 的優先展示，先做到 BK\-14。G1 需要真機證據，G2 未通過前不開工後三幕。第一幕完成不代表全站驗收完成。

## 如何調度

每票只由一個主責整合提交。複核欄是遇到指定風險時的第二意見，不必重做整張票。Muse Agent 交付對照材料，讓主責取用。所有模型都需具備該票所需的程式、檔案及工具權限。若 Claude 或 Gemini 只有聊天介面，用 GPT\-6\.2 Sol 在 Repo 完成實作，原主責改交決策與佐證。若無真機，保留待驗。實際放行由專案負責人決定。

|建議主責            |票數|工票編號                         |
|----------------|-:|-----------------------------|
|GPT-6.3 Astra   |10|05、06、08、09、10、13、15、16、21、27|
|GPT-6.2 Astra   |7 |11、14、17、22、28、29、35         |
|GPT-6.2 Sol     |6 |01、12、24、25、30、34            |
|Claude          |8 |02、04、18、20、23、26、33、36      |
|Gemini          |4 |03、19、31、32                  |
|GPT-6.2 Sol Work|1 |37                           |
|GPT-6.1 Terra   |1 |07                           |

GPT\-6 Luna 與 GPT\-6\.1 Sol 只安排範圍明確的複核。GPT\-6\.2 Sol Work 負責彙整最後的驗收證據。不同名稱不代表一定有獨立額度。這是依工作內容安排的分工，並非模型實測排行。

## 第一幕調度順序  

1. BK\-01 與 BK\-03 並行。01 完成後啟動 02、04。
2. 02 完成可進 05。等 03 和 05 都完成，才進 06。04 與 06 完成才進 G1（07）。
3. G1 通過，08–13 可分開做。若只有一條 GPT\-6\.3 Astra 工作線，建議先做 08 的遮擋和 10 的岸線，再做 09 的船，最後用 13 實測降級。11 與 12 可交其他模型同步處理。這個順序不新增阻擋條件。
4. G2（14）要收齊 08–13。通過後才平行展開第二至四幕。20、26、33 都驗收後才進 34–36，最後由 37 核對同版號。

## 逐票安排

### Phase 0　基線與前置調整

|工票與 GitHub                                                                                      |主責         |直接前置|主責工作                         |按需複核                               |
|------------------------------------------------------------------------------------------------|-----------|----|-----------------------------|-----------------------------------|
|[BK-01](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/2) 鎖定四幕教學與開場基線     |GPT-6.2 Sol|無   |建立可重跑的雙路線測試，保留故意遮住畫面的反例。     |GPT-6 Luna · 比對 40 個 ID 與兩條路線的計分差異。|
|[BK-02](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/3) 用渡口證明換外觀仍能點對詞卡  |Claude     |01  |將詞卡命中、碰撞與外觀拆開，先用渡口驗證不破壞原有互動。 |GPT-6.1 Terra · 看切換前後的徽記、棧道邊界與視覺位置。|
|[BK-03](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/4) 讓一件自製陶罐通過零元審核與署名|Gemini     |無   |用陶罐示範來源、授權、年代、退件到署名的完整流程。    |Claude · 審查六種拒絕案例，確認不合格檔案進不了發布包。   |
|[BK-04](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/5) 讓單檔輕量版離線走完四幕    |Claude     |01  |把引擎、四幕簡模、聲明及共用教學資料封裝成單一 HTML。|GPT-6.2 Sol · 清快取斷網重跑 24 與 40 分路線。 |

### Phase 1　渡口概念驗證

|工票與 GitHub                                                                                       |主責           |直接前置 |主責工作                                  |按需複核                                    |
|-------------------------------------------------------------------------------------------------|-------------|-----|--------------------------------------|----------------------------------------|
|[BK-05](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/6) 同站載入渡口樣本並在故障時繼續探索|GPT-6.3 Astra|02   |建立簡模先行、同站 GLB 替換及故障回退，阻止舊請求跨幕寫入。      |Claude · 注入 404、解碼失敗、延遲回應與 context loss。|
|[BK-06](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/7) 重建一座能走到底的木棧道     |GPT-6.3 Astra|03、05|把木樁和濕木板做成可重建的 Blender 模組，接通 GLB、行走與點選。|GPT-6.2 Astra · 比對兩次重建的尺寸、材質、錨點及面數。     |
|[BK-07](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/8) G1 在手機上驗證可授課的渡口  |GPT-6.1 Terra|04、06|整理手機直橫向開場、棧道行走與點卡證據，形成 G1 驗收表。        |GPT-6.2 Sol · 重播故障路線並核對真機、幀時間與載入紀錄。     |

### Phase 2　完整河岸

|工票與 GitHub                                                                                       |主責           |直接前置             |主責工作                                |按需複核                                           |
|-------------------------------------------------------------------------------------------------|-------------|-----------------|------------------------------------|-----------------------------------------------|
|[BK-08](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/9) 讓左側榕樹能近看又不擋河景    |GPT-6.3 Astra|07               |重做氣根、樹冠與手機站位，保留左側框景和遠帆。             |GPT-6.1 Terra · 用遮罩核對全畫面 ≤30%、中央區域 ≤10%，再驗樹後誤點。|
|[BK-09](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/10) 從棧道辨別帆船與獨木舟     |GPT-6.3 Astra|07               |生成不同船體、帆具和水線，讓搖擺中的雙船保持正確命中。         |Gemini · 核對船型、年代及獨木舟用途，無證據之處標推定。               |
|[BK-10](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/11) 沿蘆葦岸看見水紋、晨霧與岸線  |GPT-6.3 Astra|07               |統一水面著色器、岸線、蘆葦與晨霧，保留低畫質可讀性。          |GPT-6.1 Terra · 從兩側岸線驗水面閃爍、遮帆、越界與轉屏。           |
|[BK-11](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/12) 比較茅草屋與草寮的使用方式   |GPT-6.2 Astra|07               |以同一套柱架和草束屋面生成封閉住屋、開放草寮。             |Gemini · 核對用途、地域結構及現代構件混入風險。                   |
|[BK-12](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/13) 在岸邊找到漁網、陶罐與扁擔   |GPT-6.2 Sol  |07               |沿用渡口材質流程，完成網、罐、扁擔的鄰近物件點選。           |GPT-6.1 Terra · 檢查網孔、空白與相鄰物件的手機誤觸。             |
|[BK-13](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/14) 讓河岸在低效能裝置上自動降級  |GPT-6.3 Astra|07               |整合幀率監測、DPR、LOD、特效與 Canvas 回退，保住探索進度。|Claude · 重播低幀率和解碼失敗，驗狀態不抖動、不重計。                |
|[BK-14](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/15) G2 以完整河岸課堂決定能否擴幕|GPT-6.2 Astra|08、09、10、11、12、13|整合第一幕十項、兩版、資產驗證與效能報告，列出 G2 未達項。     |GPT-6.1 Terra · 看直橫向與真機回放，缺實機資料不簽過。            |

### Phase 3　龍山寺傳說

|工票與 GitHub                                                                                       |主責           |直接前置       |主責工作                         |按需複核                                    |
|-------------------------------------------------------------------------------------------------|-------------|-----------|-----------------------------|----------------------------------------|
|[BK-15](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/16) 跟著香火袋從夜色走到廟埕    |GPT-6.3 Astra|14         |做出香火袋光源、夜轉日與相機聯動，避免轉場搶走使用者視角。|Gemini · 區分傳說與史實，確認夜、日都能找到同一卡。          |
|[BK-16](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/17) 從廟埕看懂初建與落成時序    |GPT-6.3 Astra|14         |依柱距和屋脊建立可調的寺廟主體、斗栱及屋頂，交付穩定柱位。|Gemini · 核對 1738 動工與 1740 本殿落成，排除後代外觀誤植。|
|[BK-17](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/18) 從廟門分辨石獅與龍柱      |GPT-6.2 Astra|16         |依已定門柱座標處理石獅、龍柱雕飾、減面和通行範圍。    |Gemini · 對照構件年代，證據不足的裝飾須標示。             |
|[BK-18](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/19) 在供桌前辨認香爐、籤與供桌   |Claude       |14         |處理供桌、籤與香爐的近鄰選取，確保關煙霧仍可操作。    |GPT-6.1 Terra · 從桌前和側面測三個觸控區及空白處。       |
|[BK-19](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/20) 走訪燈籠、青草攤和戲台     |Gemini       |14         |整合廟埕三處生活場景，核對年代並選用可用素材或自製替代。 |GPT-6.2 Sol · 驗三個掛點、重複燈籠不增分及低階可見性。      |
|[BK-20](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/21) 交付能分清傳說與史實的龍山寺導覽|Claude       |15、17、18、19|合併夜日與周邊互動，驗六張可轉場、十張全收集與第二幕複習。|Gemini · 搜尋兩版仍把傳說或後代構件當史實的地方。           |

### Phase 4　清領剝皮寮

|工票與 GitHub                                                                                   |主責           |直接前置       |主責工作                              |按需複核                               |
|---------------------------------------------------------------------------------------------|-------------|-----------|----------------------------------|-----------------------------------|
|[BK-21](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/22) 沿清代街屋走過連續遮簷 |GPT-6.3 Astra|14         |以參數化街屋、連續遮簷和可通行柱網重建清領街巷。          |Gemini · 分開檢查清代街型及日治、戰後立面。         |
|[BK-22](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/23) 在井邊比較磚、木和石板 |GPT-6.2 Astra|14         |統一磚縫、木紋、石板尺度，處理井緣碰撞和遠近貼圖。         |GPT-6.1 Terra · 檢查兩級畫質下的材質差別、閃爍與通行。|
|[BK-23](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/24) 在茶行前讀懂店招    |Claude       |21         |將茶行和招牌綁定不同詞卡，處理 Canvas 正字、側視與缺字回退。|GPT-6.1 Sol · 對照白名單及缺字案例，排查誤用店名。   |
|[BK-24](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/25) 用米袋和算盤完成米行辨物|GPT-6.2 Sol  |21         |沿用街屋開間，完成米袋堆疊、算盤和櫃檯選取。            |GPT-6.1 Terra · 測旋轉後的雙卡命中及桌後誤觸。    |
|[BK-25](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/26) 跟隨轎子找到油燈    |GPT-6.2 Sol  |14         |讓轎子的動畫、徽記與命中範圍同步，保留油燈定位。          |GPT-6.1 Terra · 檢查起中末三位置及關閉發光時的點選。 |
|[BK-26](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/27) 交付可走通的清領商街課程|Claude       |22、23、24、25|整合兩側店面、井口與轎子動線，跑完商街和跨幕複習。         |Gemini · 核對招牌、騎樓、街型及年代說明。          |

### Phase 5　日治西門紅樓

|工票與 GitHub                                                                                      |主責           |直接前置             |主責工作                         |按需複核                                |
|------------------------------------------------------------------------------------------------|-------------|-----------------|-----------------------------|------------------------------------|
|[BK-27](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/28) 從街角辨認八角樓入口     |GPT-6.3 Astra|14               |重建八角幾何、白帶、拱窗與屋簷，從正側視點保住主輪廓。  |Gemini · 比對 1908 年入口與後期整修差異。        |
|[BK-28](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/29) 沿市場側路看見十字平面與攤位 |GPT-6.2 Astra|14               |保留市場軸線，接合十字形兩翼、側路及可點攤位。      |GPT-6.1 Terra · 核對俯視配置和地面通路，避免隱形牆。  |
|[BK-29](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/30) 比較人力車和腳踏車的移動空間 |GPT-6.2 Astra|14               |製作人力車與腳踏車的不同輪廓、輪框空隙及碰撞。      |Gemini · 核對輪具、車身與年代，排除現代零件。         |
|[BK-30](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/31) 沿著電燈找到郵筒       |GPT-6.2 Sol  |14               |完成電燈、郵筒的視覺引導及兩級畫質下的定位。       |Gemini · 逐件審查形制與年代，缺證明示意。           |
|[BK-31](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/32) 比較喫茶店與廣告塔的年代   |Gemini       |14               |釐清喫茶店和廣告塔是否有同期證據，完成跨期展示及詞卡校訂。|Claude · 查驗展示標記、缺字與複習狀態一致。          |
|[BK-32](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/33) 把電車軌道變成未實現計畫的線索|Gemini       |14               |把市電改作未實現計畫圖，校訂實景與日誌，保留原卡 ID。 |GPT-6.2 Sol · 測作為第六及第十項時的結算，避免遺失一分。 |
|[BK-33](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/34) 完成市場街區與結算導覽    |Claude       |27、28、29、30、31、32|整合市場各區、年代說明、手動及自動結算。         |GPT-6.1 Terra · 核對兩翼銜接、街角通行、十項可達與重玩。|

### Phase 6　全站驗收

|工票與 GitHub                                                                                        |主責              |直接前置    |主責工作                            |按需複核                                       |
|--------------------------------------------------------------------------------------------------|----------------|--------|--------------------------------|-------------------------------------------|
|[BK-34](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/35) 驗證兩種製品都能上完整四幕課程  |GPT-6.2 Sol     |20、26、33|串接四幕測試，對比兩版 24、30、40 分路線及三語資料。  |GPT-6 Luna · 批次比對 40 個 ID、每版至少 60 張開場證據與缺件。|
|[BK-35](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/36) 連續五輪切幕仍可探索和複習    |GPT-6.2 Astra   |20、26、33|追查五輪切幕的記憶體、資源釋放和晚到請求，對照裝置預算。    |Claude · 獨立重跑最差案例，確認降級與進度保留。               |
|[BK-36](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/37) 從清單重建兩版並核對發行資格   |Claude          |20、26、33|建置雙版可重跑的發布檢查，對缺檔、超額、越權及還原做拒絕測試。 |Gemini · 追查每個外部資產的作者、版本、改作與商用條款。           |
|[BK-37](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/38) 用同一版號做最後課堂驗收與回復演練|GPT-6.2 Sol Work|34、35、36|彙整同一版號的功能、穩定性與授權證據，列出放行或退回的具體理由。|Claude · 驗明候選包摘要及實際回復結果，缺證據時退回。            |

## Muse Agent 支援清單

|工票                                                                              |交給主責的成果                     |
|--------------------------------------------------------------------------------|----------------------------|
|[BK-03](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/4) |整理候選素材的原始頁、作者及授權頁連結，缺資料留空。  |
|[BK-07](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/8) |將相同視點的改版前後截圖並排，附裝置、方向與版號。   |
|[BK-08](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/9) |依實際截圖排出三種樹冠位置的構圖對照，標示棧道及遠帆。 |
|[BK-11](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/12)|並排屋架、開口、屋頂草束與修補方式，保留每張參考圖來源。|
|[BK-12](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/13)|依三種器物的材質和用途整理近景擺放圖。         |
|[BK-15](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/16)|並排夜景、轉場與日景的色彩和光線參考。         |
|[BK-19](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/20)|繪製攤位、燈籠與戲台的擺位參考，標出入口及香火袋視線。 |
|[BK-22](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/23)|按磚、木、石排列材質對照，附比例提示及來源。      |
|[BK-23](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/24)|整理茶箱、懸牌和門面構圖，保留空白牌面供程式繪字。   |
|[BK-24](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/25)|比較米袋、算盤、木櫃檯的相對尺寸與貨品堆疊。      |
|[BK-31](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/32)|整理可考與推定街景的對照板，分列資料年代及出處。    |
|[BK-37](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/38)|整理四幕代表畫面與操作證據索引，逐張標明來源和版號。  |

只使用現有免費工具與獲准資料。概念圖不能當史料，參考板也不代表圖片、貼圖或模型可商用。每票保留實際使用的模型、Prompt、提交版本、成果截圖及驗證結果。參賽時區分既有原型和新增工作，照實列出模型貢獻。

[模型選擇參考](https://developers.openai.com/api/docs/guides/model-selection) · [活動公告](https://community.openai.com/t/12-days-of-astra-build-something-awesome-in-3d-and-compete-for-8-5k-in-openai-api-credits/1448277)