# 總主責交接

2026-12-28（台北）｜現行管理分支 `docs/orchestrator-river-20261228`，基於 main [f34456c7fd7e070864163bb33f59cff290ac160e](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/f34456c7fd7e070864163bb33f59cff290ac160e)，承接 `docs/orchestrator-pier-release-20261228` 的 [64026a0](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/64026a0e5fad7fd7ff0a2b03a421786ea5e39dda)。未合併前從現行分支讀取[進度](PROJECT-STATUS.md)及[決策](DECISIONS.md)。首次[稽核與原始證據](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/4696bf6e16c3127e5faa8fd28674cd9f6c45de39/docs/bangka-3d/audit-20261228/README.md)仍存於 `docs/orchestrator-intake-20261228`。

## 調度分界

依[使用者最新指示](DECISIONS.md)，總主責只調度已授權工作，根據主責與獨立審查者交付的結果追蹤及回報。其他代理的工單由原主責補正、原審查者複驗，總主責不代寫、不代測、不代驗收。以下為交付紀錄，未取得最新 PR head 的 Bangka tool evidence 結果前不得報完成。

## 恢復順序

1. **包 E 可派，指令待使用者轉交。** 沒有 agy 專用派工通道，尚未確認收件或開工。建議 agy 以 Orchestrator Neon 開 swarm，從包 D 的 [3327d02fe9b79e97c86f14f58f2b87aeec42a0bc](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/3327d02fe9b79e97c86f14f58f2b87aeec42a0bc) 建立獨立分支 `bundle-e-agy`，逐票交付 [BK-11](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/12) 與 [BK-12](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/13)。僅 GPT-6.3 Astra 改場景入口 `index.html`，小卡依整合後 SHA 獨立審查。包 D 所帶的分工表較舊，調度依 [main 的 #44 分工表](AI-ASSIGNMENTS.md) 及使用者最新指示。
2. **包 D 有條件通過。** `bundle-d-astra` 承接包 B 的 c74faf5，主責在 [22a8258](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/22a825896c8c8c6f6ade005cbda3e23795c94035) 取證，彙整於 [3327d02](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/3327d02fe9b79e97c86f14f58f2b87aeec42a0bc/docs/bangka-3d/evidence/BK-13/implementation/README.md)。保留小卡獨立審查紀錄、PR CI 及實體裝置證據的追蹤。SwiftShader、注入慢幀、Canvas 短測及斷網 `setContent` 僅供模擬環境核對。仍需真機量測、直接開啟離線檔、完整 T1、E2 冷載與 E5 五輪。
3. **包 C 進行中。** 小卡整理 BK-07 手機驗證，agy 審查。依使用者裁決可並行 D、E。追蹤 iPhone Safari 真機直橫向證據。未取得 G1、G2 放行紀錄，包 F 未啟動。

## 包 A、B 交付與跨版本待辦

1. 使用者已放行 [BK-06](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/7) 木棧道。GPT-6.3 Astra 的 `bundle-b-astra` 受審版本為 [c74faf5b34239c6e9f58be8a8cf66e157494d57a](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/c74faf5b34239c6e9f58be8a8cf66e157494d57a)。GPT-6.2 Astra [初審](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/0e3e4452f817c73c28b51f15f8f473fbb0ecb74d)後在 `review/bk-06-astra-recheck` 確認 R1、R2 修復。[複驗報告與重跑方法](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/eb9a4a4a0f556258b99107d6a7ab1d9a1f140bfc/docs/bangka-3d/reviews/BK-06-review.md)與[原始輸出](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/tree/eb9a4a4a0f556258b99107d6a7ab1d9a1f140bfc/docs/bangka-3d/evidence/BK-06/review)均已提交。勿重派 BK-06。
2. Claude 在 `review/bk-05-claude` 的[報告 b5d4760](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/b5d4760cc81b8edf784c13972d7bce5d30b2d74d/docs/bangka-3d/reviews/BK-05-review.md) 接受 BK-05 程式的模擬結果。報告指定受審 SHA 為 `3261003a96019093212b5b2bd57d451eb2e7df29`，與包 B 最新提交 c74faf5 區分。F-02 至 F-05 不阻斷，實機 E2、E4、E5 與整包 CI 仍待核對。
3. agy 已於 `bundle-a-agy` [1eacd499a6686b65c4d1a1bc5b84b3146ff88727](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/1eacd499a6686b65c4d1a1bc5b84b3146ff88727) 補交 BK-01、02、04 的 implementation manifest（F-01）。B、D 分支從舊包 A [4f80ed6](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/4f80ed6d03e0a4fdd5644cccac03071e43b45771) 衍生。待合流後核對同版取證與驗證結果。
4. [包 A 的 BK-04 紀錄](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/1eacd499a6686b65c4d1a1bc5b84b3146ff88727/Prompt-Use.md) 顯示 SwiftShader 斷網直接開檔冷啟 16.57 秒，高於 5 秒門檻。包 B、D 的直接開檔另待驗。另有草稿 [PR #45](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/pull/45)（BK-04）和 [PR #46](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/pull/46)（BK-02）。核對時分開記錄分支版本，避免把不同製品的結果合併計算。

## 前次交接與後續版本

以下保留前次紀錄。BK-01 的 A4 失敗屬舊版。其後 Claude 補正鏡位，Antigravity [限定接受模擬與鏡位補正](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed1ab467c758459c18ab612d5cd1e8737e2adc0d/docs/bangka-3d/reviews/BK-01-review.md)，[#43](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/pull/43) 已合併。包 B 的基底為包 A 的 4f80ed6，交接時分開記錄 main 與包 B 的版本及證據。

1. 先查最新使用者裁決與其他工作階段是否仍有人執行，核對遠端分支、#1–38 及留言、全部 PR、審查分支與受審 SHA。若有後續管理提交，先對照差異。首次唯讀稽核已結束。依[裁決 A、B](DECISIONS.md)更新。
2. [BK-01](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/2) 由 /root/sol（gpt-6.2-sol）在 bk-01-baseline 重建測試，未取得原附件。首批 9fa2887aa7455b9b5f1de8384bce656398b0fcff 保留初版失敗；四輪 2aa11918bd19ef9023127dc9cf4fdbefc56ce878；完整矩陣 815634e50ffc220d74f098efdbff49a258215ef1。同步 #41、#42 後，工具證據來源 5e80f523725bb12c545d404a601eb92c4d8e7690，主責 [交付 bb7fee6326a2e41943e706b7c1e065fae8674fb6](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/bb7fee6326a2e41943e706b7c1e065fae8674fb6)。[重跑方法](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/bb7fee6326a2e41943e706b7c1e065fae8674fb6/docs/bangka-3d/bk01/README.md)及[量測](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/bb7fee6326a2e41943e706b7c1e065fae8674fb6/docs/bangka-3d/bk01/reference/summary.json)。未改遊戲、門檻或驗證器。
3. /root/luna（gpt-6-luna）在獨立工作區先鎖定 2aa1191 重播 390×844 的 24、40 分各兩輪及 844×390 風險案例。四幕 ID、地標、結算、40 張 DOM 詞卡八欄、史實覆寫、16 張差集與重玩一致。最終受審版本為 Sol 的 bb7fee6326a2e41943e706b7c1e065fae8674fb6。Luna 回報已推送並核對 review/bk-01-luna-final-revalidation 的 [f430df76a055a1c522b1946b4218b7c70268da25](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/f430df76a055a1c522b1946b4218b7c70268da25)，本機驗證器輸出 `verified BK-01`，驗證器自測 17/17。Sol 的 12×5 張截圖雜湊與尺寸均相符，12 份遮罩重算一致。Luna 只獨立重播兩種尺寸。**已複驗，PR CI 未確認，待使用者裁決，未放行。**

   **舊版 P1 A4 失敗。** 正常河岸 9/12 種中央遮蔽超過 10%，390×844 為 27.187%，844×390 為 14.940%。過近負例 100% 被抓到，夜景限香火袋檢查。真機、完整安全區與效能待驗，單檔依 04 另跑。
4. 使用者已限定放行 [BK-03](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/4) 的陶罐最小樣本，保留直接開檔、裝置與外部查證。Gemini 與 Claude 的唯讀通知已貼在對話供使用者轉交。使用者回報 B-2 的 Claude 驗收已完成，Gemini 是否收到通知仍未確認。本輪唯讀無須新提交。GitHub 稽核代理未見新增報告或留言，沿用 [Claude 二審](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/tree/76c44c3c801e5b267715db3a37f4262537dbc98f/reviews/bk-03) 為書面依據，未擴大裁決 B 範圍。後續外部指令直接貼對話，管理文件追蹤狀態與證據。
5. 先前的 02、04 前檢規劃已由包 A 交付紀錄更新。直接相依沿用[相依圖](04-dependencies.md)。

## 放行限制

- G1（07）須 iPhone Safari 真機直橫向辨識河面、棧道、遠帆並走到開卡，核 A1、A4、E1、E2、簡模回退、單檔及 T1/T2 渡口正反例。D、E 依使用者本輪裁決先行，G1 門檻保留。
- G2（14）須收齊 08–13，雙版十項、5/6/10 解鎖、日誌、三視點、所有畫幅及 T1 裝置、效能、載入、降級、五輪切換、全幕 T2、權利與史料通過。未過不開後三幕。
- 其後 15–20、21–26、27–33 可分幕推進。20、26、33 都過才進 34–36，37 查同版雙製品、完整課程及回復演練。每次放行記錄版本、原始證據、審查人、日期及使用者決定。
