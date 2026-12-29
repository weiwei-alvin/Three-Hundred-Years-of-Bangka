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

### BK-01 | implementation | 5e80f523725bb12c545d404a601eb92c4d8e7690
指令摘要：以 Node Playwright 啟動系統 Chromium，從未插入探針的原始網站入口重播 390×844 的 24 分路線。使用日誌 Locate 和實際指標逐幕核對 ID、八個詞卡欄位、五張鎖六張開、地標、結算與重玩，再驗證 Git 來源及工具紀錄。
執行結果：Chromium 模擬完成 24/40 結算、192 個 DOM 欄位與重玩 0/10，Git 與 Playwright 取證通過。既有四輪路線及 60 張開場證據重新核對，9 種畫幅的正常河岸 A4 遮蔽仍超標。真機與 BK-04 離線製品待驗。

### BK-01 | implementation | 228ff3bd7ff16b7622472af27db59b2c3d139ac6
指令摘要：依使用者「先修遮蔽」裁決，由 Claude 接手補正第一幕開場中央遮蔽：只調開場鏡位，不改樹木幾何、詞卡、計分與驗收門檻，重拍 12 畫幅並重跑 24／40 分各兩輪與正負控制，交 Antigravity 驗收。
執行結果：Chromium 151／SwiftShader 模擬下 12/12 畫幅正常樹中央 0.85%–6.12%、全畫面 ≤24.22%，符合 A4；過近負例 100% 判不通過，雙路線、40×8 DOM、其他三幕開場相機與基線一致，網站入口 24 分重播 PASS。真機、T1 效能與 BK-04 離線單檔待驗。

### BK-04 | implementation | 9b82bd2d5aa504aa1a6a8d8216ddbf6a1f8462dc
指令摘要：使用者改派 Claude 接手補正包 A 的 BK-04：只搬建置腳本與內嵌 three@0.160.0，對含 BK-01 補正的 main 重建單檔，以 file:// 斷網冷開啟桌機與 Pixel 7 模擬各 5 次，並重播 BK-01 已接受的 24、40 分路線各 2 輪，交 GPT-6.2 Sol 驗收。
執行結果：759,156 B 單檔每次只讀本檔、外部請求 0，說明頁含 MIT 全文；兩條路線 ID、各幕分數、272 次 DOM 八欄、複習、結算與重玩全與基準一致。SwiftShader 下 10 次開啟 5.8–6.3 秒，5 秒門檻不通過，真機待驗。

### BK-02 | implementation | 60a2e364572e194f480862213867f2f194d4d8ea
指令摘要：使用者選擇由 Claude 補正包 A 的渡口雙外觀：搬到 main f34456c，做進正式入口 index.html，用已放行的 BK-01 基線比對，補手機尺寸、截圖與工具紀錄，驗收交 GPT-6.2 Sol。從網站入口以鍵鼠徒步到棧道末端、來回換外觀重點，並重跑 BK-01 雙路線。
執行結果：Chromium 158／SwiftShader 模擬下 390×844、844×390 皆通過：同一 act1-ferry 的錨點、地環、徽記、命中體與 Locate 在兩種外觀相同；兩側不落水、替身前後端可走；被景物擋住時兩種外觀都點不到；分數只增一次。BK-01 runner 24／40 各兩輪與 main 基線相同、40 張 DOM 0 差異。真機觸控與 iOS／Android 待驗。

### BK-02 | implementation | f5625f40ea6f8dad0b240b7590fa4b7806386aa4
指令摘要：PR #46 在 BK-04 合併後與 main 衝突，依工單「維持正式版與離線單檔教學一致」：合併 main ed4c81d、以 build-bk04.mjs 從本版 index.html 重建離線單檔，在正式入口與離線單檔各跑渡口雙外觀測試，並重跑 BK-04 離線驗證。
執行結果：Chromium 158／SwiftShader 模擬下正式入口 390×844、844×390 與離線單檔 390×844 渡口四項檢查皆通過；離線單檔外部請求 0、24／40 分各兩輪與基準一致。斷網開啟 7.5–8.8 秒仍超過 5 秒（BK-04 既有 P1），同機 main 對照 7.3–8.1 秒。真機待驗。
