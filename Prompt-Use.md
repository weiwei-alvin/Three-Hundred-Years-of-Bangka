# 《艋舺三百年》開發指令選集
# Three Hundred Years of Bangka · Selected development prompts

**English overview.** This four-scene 3D learning game pairs historical exploration with English vocabulary. The prompts below show how we specified two playable routes, tested whether scenery blocks the view, and tracked the rights and historical context of a clay pot. The original working language is Traditional Chinese. Each entry identifies its source. A prompt describes a request, not a successful test.

**從第 3 則開始看。** 把樹冠移近鏡頭，測試應該失敗。換成正常的夜景，測試應該通過。這一對案例讓我們能追問：測試真的看得出玩家的視線被擋住了嗎？

本文依可取得的對話與工單整理，保留會影響結果的條件。只有「原文節錄」逐字引用。工單與任命草案不代表已在特定模型執行。完整規格見 [Issue #1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)，活動說明見 [12 Days of Astra](https://community.openai.com/t/1448277)。

## 1. 把零素材費的構想拆成可驗收工單 · Planning

**對話整理｜原始需求**　使用者要求依前一輪免費素材調查，以 Matt Pocock 的 `to-spec` 和 `to-tickets` 規劃開發。下列版本補回專案背景，方便獨立閱讀。

> 請先用 to-spec 整理《艋舺三百年》的 3D 升級規格，再用 to-tickets 拆成可獨立驗收的工單。遊戲已有四幕，學生會用手機探索場景、點選物件學英文。換上半寫實模型後，學生仍須看清開場地標、點到原來的詞卡。
>
> 素材採購預算為零。把候選模型的來源、授權、修改需求與行動裝置負擔列入評估。先用第一幕驗證，再說明哪些證據足以支持後續三幕開工。每張工單列出前置條件、可觀察的結果及重測方式。

對照 [核准規格](docs/bangka-3d/02-spec.md) 與 [工單相依圖](docs/bangka-3d/04-dependencies.md)。兩份文件可用來檢查哪些工作能並行，哪些必須等待前一票的證據。

## 2. 換模型之前，先留下學生能走完的兩條路 · Gameplay baseline

**[BK-01 工單](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/2) 摘編｜原分工建議 GPT-6.2 Sol**

> 從網站入口進入遊戲，重播四幕。建立能分別取得 24 分與 40 分的路線，不得直接修改內部計分狀態。相同版本、相同視窗各跑兩次，逐輪記錄詞卡 ID、結算值與地標。
>
> 每幕列出 10 個 ID，從畫面實際顯示的 DOM 詞卡讀取欄位，標出兩處史實覆寫。保存輸入版本、瀏覽器環境、操作紀錄與原始輸出。無法量測的欄位寫出原因。

**為什麼要核對 ID？** 兩次都拿到 24 分，仍可能點到不同的物件。保留逐輪 ID 才能追查模型替換後，哪個互動位置發生偏移。

## 3. 讓測試抓到樹冠，也放過夜景 · Visual regression

**使用者原文節錄｜BK-01 獨立複核**

> 1. 執行 24／40 分路線同 viewport 各兩輪，核對 ID、結算及地標。
> 2. 執行完整 --matrix，確認規定的 12 種尺寸／方向與至少 60 張開場截圖；正式版與離線單檔分開驗證。
> 3. 核對 40 張 DOM 詞卡欄位及兩處史實覆寫。
> 4. 確認正常河岸遮蔽符合 A4，故意移近樹冠的負例仍被判失敗；確認正常夜景不誤報。
> 5. 保存環境、原始輸出、截圖、compare 結果與未量測原因。真機未測項目標待驗，不以模擬代簽。

| 測試畫面 | 預期判定 | 判錯時先查什麼 |
|---|---|---|
| 正常河岸 | 依規格 A4 通過 | 河岸是否被誤算成遮擋物 |
| 故意移近的樹冠 | 失敗 | 測試是否真的能偵測地標遭遮擋 |
| 正常夜景 | 通過 | 判定是否過度依賴畫面亮度 |

以上是驗收目標。重跑前先固定受審提交並確認該版本提供測試入口。缺少測試程式或實機時，保留缺口，勿將預期判定填入實測結果。

## 4. 用一件陶罐驗證素材能否公開使用 · Asset provenance

**[BK-03 工單](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/4) 摘編｜原分工建議 Gemini 主責、Claude 審查**

> 用自製陶罐和一件外部候選素材，示範從來源登記到公開署名的完整流程。記錄出處、版本、成本、權利、年代、修改紀錄和替代方案。資訊不足時暫停放行。
>
> 分別測試六種退件原因：付費、限非商用、缺作者、授權不明、貼圖來源不明、跨年代使用卻未標示。每次只改一項，確認報告能指出原因，退件不出現在公開署名預覽，上一版合格成果仍可使用。
>
> 最後從輸入清單重新產生報告和預覽，確認全程不需要付費模型或付費 API。

可查閱 [已合併的 PR #39](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/pull/39) 及 [處理程式](pipeline/bk03-pipeline.mjs)。分工表記載的是建議角色，實際變更以提交紀錄為準。

## 5. 審查找不到受審版本時，交回誰處理？ · Recovery

**使用者原文節錄｜BK-01 補正**

> 你就是 BK-01 的原始主責實作代理 GPT-6.2 Sol。
> Luna 才是獨立審查者。
>
> 本次任務是修正 Luna 退回的問題，完成實作交付。
> 不要等待其他主責推送，也不要只補寫審查報告。

**同一輪後續要求整理**

> 先找回原工作分支、修補檔、交接包和測試程式。若工作區已消失，從交接成果恢復。仍無法恢復時，依原工單重建。完成回歸後推送獨立工作分支，確認遠端包含該提交，交給原審查者以完整 SHA 複驗。

這一輪把「缺少受審提交」列為阻斷項。審查者留下的報告不能代替可供重跑的實作。詳見 [工作守則](docs/bangka-3d/WORK-RULES.md)。

## 6. 由總主責調度，保留獨立審查 · Delegation

**使用者原文節錄**

> 另外，是否能夠改由總主責派工（以子代理的方式派工），除非是claude或gemini

**首次任命草案摘編｜未據此宣稱子代理已執行**

> 首次接手先查 37 張工單、相依關係、遠端分支與 PR。分別核對遊戲實作、審查證據和雲端環境。若進度表與遠端不一致，附上查核時間及來源再更新。
>
> 對已授權的 Codex 工作，直接調度子代理。由不同代理負責實作與審查，先核對遠端 SHA，再隔離複驗。Claude 或 Gemini 的部分交由使用者轉交，尚未送達時保留待交接狀態。首次盤點不得啟動新工單。

管理文件收錄於 [PR #40](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/pull/40)。可從 [AGENTS.md](AGENTS.md) 及 [總主責規範](docs/bangka-3d/ORCHESTRATOR.md) 查閱完整的權限與交接條件。

## 7. 從工具指南到可檢查的證據 · Evidence checks

**使用者原文節錄**

> 請你直接幫我建立強制工具使用與證據驗收機制，更新相關文件、腳本及 GitHub Actions，測試通過後連同 Prompt-Use.md 一起合併到 main。

**後續要求**

> 另外也要確保codex cloud會更新Prompt-Use

[PR #41](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/pull/41) 加入 37 票的工具對照及取證流程。測試刻意修改輸出、移除工具、換掉受測版本，確認這些情況會被拒絕。實體裝置與人工判讀另由審查者核對。

## 開發續記 · Development log

後續交付在檔尾新增段落，每票每角色各一段。使用實際票號、角色 implementation 或 review，以及 manifest 的完整 source SHA。指令以單行公開摘要呈現，保留能重現問題的限制。結果寫明測了什麼、尚缺什麼。以下僅示範欄位。

```text
### BK-XX | implementation | <40 位受測 SHA>
指令摘要：<本輪實際指令與驗收要求>
執行結果：<觀察結果及未驗事項>
```

### BK-05 | implementation | 3e80eea9c88c6f9f4d7bee913f47746494bb89f4
指令摘要：由包 A 接續，先測再實作同站載入，注入四種故障、跨幕遲到及 WebGL 中斷，從入口點選原卡，僅本機提交。
執行結果：Chromium 156 模擬環境四故障可操作，重試及 Canvas 維持 1/10，切幕晚到釋放。實機、獨審與遠端 CI 待驗。

### BK-05 | implementation | 971933c60342ce31df920d836093f3ffd20ba4ca
指令摘要：換上正式棧道後，以同版原始碼重跑同站載入、逾時、損毀、缺解碼器、404、重試、WebGL 中斷及跨幕回收。
執行結果：三個 GLB 無錯警，模擬瀏覽器中故障回退及重試可點，切幕清理通過，實機與包 A 取證仍待驗。

### BK-06 | implementation | 971933c60342ce31df920d836093f3ffd20ba4ca
指令摘要：固定種子重建濕木板、木樁與繩結，查核自製來源及十一項拒絕案例，接通兩種 LOD、實走、兩版詞卡與署名，僅本機提交。
執行結果：雙建一致，9024／4860 面、各三材質，十一項拒絕通過，正式兩種 LOD 走到底，離線 HTML 用斷網 setContent 測試。file:// 受限、實機及獨審待驗。

### BK-05 | implementation | e94d04bfaef9facde97fa60bd7b9a038a9c1deb2
指令摘要：BK-06 發布流程補正後，重跑同站渡口故障、重試、Canvas 與跨幕回收，保留兩票同版證據。
執行結果：三件模型驗證、四種回退及跨幕釋放通過，真機與遠端 CI 待驗。

### BK-06 | implementation | e94d04bfaef9facde97fa60bd7b9a038a9c1deb2
指令摘要：以正式入口重現署名失敗後清單被覆寫，修正整包暫存與回滾，驗十一種退件的物件、原因、替代與前版保留，新增提交不得推送。
執行結果：十四種故障均非零且十七檔摘要不變，第三次替換失敗可還原。雙建、模型驗證及兩種 LOD 實走重測通過。獨立複驗、實機與 BK-04 跨票證據待辦。

### BK-08 | implementation | 22a825896c8c8c6f6ade005cbda3e23795c94035
指令摘要：先以 BK-01 同視點遮罩重現 390×844 中央樹遮蔽 0.272607，保留渡口動線及四十卡，重建榕枝、氣根與榕葉並跑兩版矩陣、近冠反例和轉屏實走。
執行結果：雙版各十二尺寸通過，390×844 中央降至零，近冠反例被拒，樹側轉屏不回出生點。真機與小卡審查待驗。

### BK-09 | implementation | 22a825896c8c8c6f6ade005cbda3e23795c94035
指令摘要：先量測船隻擺動與徽記，接通挖空獨木舟、木槳及主帆船的吃水和命中，從岸上和棧道驗兩張卡，保留背景船不計分。
執行結果：主帆與獨木舟取得兩張不同卡，複習維持二分，無增強版可走至棧道取得。船型標為推定，真機待驗。

### BK-10 | implementation | 22a825896c8c8c6f6ade005cbda3e23795c94035
指令摘要：先驗低階關霧及高階水景，再加濕泥、草岸和共用蘆葦幾何。試走兩岸邊界，切換 Canvas 重點蘆葦，記錄繪製量。
執行結果：高低與單檔開場抽樣五十二、五十一、五十次繪製，左右岸未越界，蘆葦複習一分。未宣告真機效能達標。

### BK-13 | implementation | 22a825896c8c8c6f6ade005cbda3e23795c94035
指令摘要：驗連續兩個三秒慢速視窗與細節切換遲滯，先取兩卡再注入缺解碼、限速與 WebGL 中斷。另從無 WebGL 開始取六卡，保留降級與續玩紀錄。
執行結果：逐階降低 DPR、效果與細節，最後回簡模，Canvas 兩路可至六卡。夜景確認未誤判。僅本機提交，實體裝置未簽，整包不能放行。

### BK-11 | implementation | b049b7fcbe6081060631f7234e29de8bb213cfa7
指令摘要：從 bundle-d-astra（3327d02）開出 bundle-e-agy，採 TDD 與 Swarm 製作 BK-11 茅草屋與草寮共用 Blender 模組、高低階 GLB、開放草寮無隱形牆碰撞、整合模組介面與隔離預覽驗證，不改正式 index.html。
執行結果：茅草屋 7636/4150 面與草寮 7856/4119 面各 3 材質，8 顆 GLB 零錯零警、雙建一致、11 項 T2 負例全攔截；隔離預覽通過門框 1.32m、草寮 7/7 棚內無牆、背景不計分、複習不重計與 GPU 釋放歸零。待 6.3 整合正式入口、真機與小卡獨審。

### BK-12 | implementation | b049b7fcbe6081060631f7234e29de8bb213cfa7
指令摘要：於 bundle-e-agy 採 TDD 與 Swarm 製作 BK-12 漁網與扁擔高低階 GLB、原樣鎖定 BK-03 陶罐 SHA-256 與權利署名、執行桌機滑鼠與 390×844 觸控防誤觸及操作錄影，不改正式 index.html。
執行結果：漁網 6740/2828 面（60/60 開放網孔）、扁擔 4612/1934 面、原樣 BK-03 陶罐 1344 面（a610a703…），9 顆 GLB 零錯零警、雙建一致、13 項負例全攔截；桌機與 390 觸控 3/3 命中、6/6 空隙與網孔零誤開、附 WebM 錄影。待 6.3 整合、真機與小卡獨審。

### BK-11 | implementation | 56ccbf0961162628e55ed3dc1036cedf7211dcdf
指令摘要：補正筆電實測 shelters-asset 因 Blender 4.2+ 移除 export_colors 失敗問題；改以 RNA 動態偵測匯出參數相容 4.0–4.5 LTS 與 5.x，補齊跨版本參數單測與版本感知比對，並於 manifest 與文件註明支援範圍，僅本機提交不 push、不合併。
執行結果：Blender 4.0.2 乾淨重建發布 12 檔與原 GLB 位元組一致（scriptSha256 更新），3 組 RNA 情境單測（4.0/4.1、4.2–5.x、最小 RNA）、8 顆 GLB 零錯零警、11 項 T2 負例及隔離預覽全通過。跨版實機仍待使用者筆電重跑確認，正式整合、真機與獨審待驗。

### BK-12 | implementation | 56ccbf0961162628e55ed3dc1036cedf7211dcdf
指令摘要：補正筆電實測 gear-asset 回報 carrying-pole.fixture.glb 與乾淨重建不一致；於 gear.py 同步 RNA 動態匯出參數相容 4.0–4.5 LTS 與 5.x，以乾淨重建重新發布 gear 資產並更新 manifest、source.json、provenance 與整合文件，保留 BK-03 陶罐鎖定且不 push、不合併。
執行結果：Blender 4.0.2 乾淨重建發布 14 檔位元組全一致（含 carrying-pole.fixture.glb ebc3d5721b2a…），確認筆電差異屬跨版 Blender 序列化；已補 3 組 RNA 單測與版本感知檢查，9 顆 GLB 零錯零警、60/60 開放網孔、13 項負例與隔離預覽全通過。待正式整合、筆電跨版重測、真機與獨審。

### BK-11 | implementation | a5ba88788e2ebbbf566e5f18cb4262381d16e0f5
指令摘要：依裁示改測試不鎖版本，將 shelters-asset 貼圖跨版本／跨編碼器逐位元比對改為視覺等價判定（尺寸相同 512×512、R/G/B 平均色差 ≤ 3.0、標準差差 ≤ 3.0、色彩分布 1D Wasserstein-1 CDF L1 ≤ 4.0、63-bit 2D-DCT pHash 漢明距離 ≤ 6），補齊正反例自測並於文件註明，資產不動，逐項 commit 不 push。
執行結果：本機無 Blender 通過 shelters-asset.mjs --hash-only（含貼圖視覺等價正反例自測）、gear-asset.mjs --hash-only 與 module-contract.test.mjs（16/16 PASS）；資產、管線、模組與 index.html 零更動，僅本機提交尚未推送。待筆電含 Blender 完整實跑、同版取證更新、正式整合、真機與獨審。

### BK-11 | implementation | 0de2da6dd0cf75bfbfe63b64f9d762af5414f177
指令摘要：於遠端 0de2da6（含補正一 Blender 相容、補正二 CRLF LF 正規化與 .gitattributes、補正三貼圖視覺等價判定）以 Blender 4.0.2、glTF Transform 4.5.1、Khronos glTF Validator 2.0.0-dev.3.10 與 Playwright 1.52.0 補跑完整實測並重錄 6 項同版工具取證。
執行結果：shelters-asset.mjs 全數通過（RNA 相容單測、LF/CRLF 雜湊一致、貼圖視覺等價正反例自測、茅草屋 7636/4150 面與草寮 7856/4119 面雙建一致），8 顆 GLB 驗證 0 errors / 0 warnings，隔離預覽 exit 0 且 GPU 釋放歸零（geometries=0、textures=0）。筆電跨版 Blender、正式 index.html 整合、真機與小卡獨審維持待驗。

### BK-12 | implementation | 0de2da6dd0cf75bfbfe63b64f9d762af5414f177
指令摘要：於遠端 0de2da6（含補正一 Blender 相容與 gear 重建發布、補正二 CRLF LF 正規化與 .gitattributes）以 Blender 4.0.2、glTF Transform 4.5.1、Khronos glTF Validator 2.0.0-dev.3.10 與 Playwright 1.52.0 補跑完整實測並重錄 6 項同版工具取證。
執行結果：gear-asset.mjs 全數通過（RNA 相容單測、LF/CRLF 雜湊一致、漁網高低階 60/60 開放網孔、13 項負例與原子回滾），9 顆 GLB（含原樣鎖定 BK-03 陶罐 1344 面）驗證 0 errors / 0 warnings；桌機滑鼠與 390×844 觸控 3/3 命中、複習 3/3、6/6 空隙與網孔零誤開、署名排除 Tanit XR／CC-BY-NC-SA。筆電跨版 Blender、正式 index.html 整合、真機與小卡獨審維持待驗。

### BK-11 | implementation | ad35a330ebd2b9fd0b3db3d2b3b7ce0fee3d04a8
指令摘要：GPT-6.3 Astra 以 Draft PR #47 指定來源 8b29da2 和包 D 基準 3327d02 接入兩座可通行棚舍與四座不計分背景屋，保留榕樹改善，實測第一幕河面、棧道與遠帆，提交獨立分支及同版證據。
執行結果：兩屋通行、開場可見像素與高低階切換通過，兩次切換各釋放 9/9 件舊資源。新版 Blender 重建及跨版貼圖比對通過。真機與五輪記憶體仍待驗。

### BK-12 | implementation | ad35a330ebd2b9fd0b3db3d2b3b7ce0fee3d04a8
指令摘要：GPT-6.3 Astra 依 PR #47 契約接入漁網、扁擔和鎖定 BK-03 SHA 的陶罐，保留計分、複習與簡模降級，排除退件候選署名。
執行結果：三物各自命中原卡，兩個網孔及兩處空隙無誤取，低階和 404 回退可操作。器物重建、13 項拒絕案例與陶罐原檔驗證通過。真機待驗。

### BK-04 | implementation | ad35a330ebd2b9fd0b3db3d2b3b7ce0fee3d04a8
指令摘要：GPT-6.3 Astra 重建並核對離線單檔與正式版，驗證包 D 基準、PR #47 來源及整合後 40 張詞卡 ID 與內容一致，重播雙版路線。
執行結果：單檔 780947 bytes，六份 DATA 雜湊一致，斷網重播 24 卡及 40 卡通過。受管瀏覽器下用單檔原文測試，直接檔案開啟與實機效能待驗。

### BK-11 | implementation | a6338ac8a3b98a957b0a6ebde8dbd28afad84c62
指令摘要：GPT-6.3 Astra 在原分支複驗兩棟主屋、四座無分數背景屋、開場構圖、逐級降級與切幕釋放。
執行結果：調整測試慢幀視窗與追蹤範圍，正式品質門檻不變。564 組時序、兩座門框、開放工作區及高階降級通過。

### BK-12 | implementation | a6338ac8a3b98a957b0a6ebde8dbd28afad84c62
指令摘要：GPT-6.3 Astra 核對三物及 BK-03 陶罐鎖版、公開署名和三物防誤觸，檢查第一幕卸載。
執行結果：三物各自命中，網孔及器物間隙無誤觸。跨視點與切至第二幕共追蹤九個模型，78 個資源各釋放一次。

### BK-04 | implementation | a6338ac8a3b98a957b0a6ebde8dbd28afad84c62
指令摘要：GPT-6.3 Astra 依 PR #47 指定來源再建離線單檔，與正式頁比對資料和簡模行為。
執行結果：單檔 780947 bytes，重建無差異，六份 DATA 相同，離線場景可操作。真機、直接開檔及效能簽核待驗。

### BK-38 | implementation | d889d5ceceed237bd9a0700cfd95a3af8e449ab8
指令摘要：GPT-6.3 Astra 依使用者補送票面，從 f521fbb 改善四幕光影、河面反射與程序紋理，加入同機位今昔對照並為 agy 預留人物位置。保留辨物、計分、降級與真機門檻。
執行結果：正式與單檔四幕對照、24 組樹冠遮罩、40 張詞卡內容、棚舍貼圖等價及高低簡模釋放通過。大畫幅連續取證曾兩次等不到渡口 ready，改為共用已驗證首幀後，正式頁兩畫幅都載入，保留失敗和補正紀錄。軟體 WebGL 390×844 單次退幕 6.412 秒。人物模型、真機開場秒數、使用者觀感與獨立審查仍待驗。

### BK-38 | implementation | c0d71cb38733355c3b0ffd9c6967db05bb1ae623
指令摘要：GPT-6.3 Astra 依真機回饋在原工作分支補正茅草屋、草寮及其餘三幕的平面牆。加竹編骨架、加厚門柱與不規則草簷，補簷下和接地陰影，降低條紋對比。保留辨物和門檻，分項提交並附手機畫幅截圖，不合併、不部署。
執行結果：五項分別取圖，修正降級仍占用高階幾何。正式及單檔 24 組遮蔽、40 卡、四幕今昔、實走、拾取與資源釋放通過。雲端軟體 WebGL 單獨量測 390 × 844 退幕 5.999 秒。實機 ≤5 秒、幀率及使用者判定「不平面」待驗。
