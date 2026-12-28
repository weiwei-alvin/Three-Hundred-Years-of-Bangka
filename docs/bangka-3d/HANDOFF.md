# 總主責交接

2026-12-28（台北）｜現行管理分支 `docs/orchestrator-pier-release-20261228`，基於 main [f34456c7fd7e070864163bb33f59cff290ac160e](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/f34456c7fd7e070864163bb33f59cff290ac160e)，承接 `docs/orchestrator-status-20261228` 的 [5e617c8](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/5e617c89f2f287740fd40bfae18a36eefd4fc741)。未合併前從現行分支讀取[進度](PROJECT-STATUS.md)及[決策](DECISIONS.md)。首次[稽核與原始證據](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/4696bf6e16c3127e5faa8fd28674cd9f6c45de39/docs/bangka-3d/audit-20261228/README.md)仍存於 `docs/orchestrator-intake-20261228`。

## 調度分界

依[使用者最新指示](DECISIONS.md)，總主責只調度已授權工作，根據主責與獨立審查者交付的結果追蹤及回報。其他代理的工單由原主責補正、原審查者複驗，總主責不代寫、不代測、不代驗收。以下為交付紀錄，未取得最新 PR head 的 Bangka tool evidence 結果前不得報完成。

## 恢復順序

1. 使用者已放行 [BK-06](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/7) 木棧道。GPT-6.3 Astra 的 `bundle-b-astra` 受審版本為 [c74faf5b34239c6e9f58be8a8cf66e157494d57a](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/c74faf5b34239c6e9f58be8a8cf66e157494d57a)。GPT-6.2 Astra [初審](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/0e3e4452f817c73c28b51f15f8f473fbb0ecb74d)後在 `review/bk-06-astra-recheck` 確認 R1、R2 修復。[複驗報告與重跑方法](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/eb9a4a4a0f556258b99107d6a7ab1d9a1f140bfc/docs/bangka-3d/reviews/BK-06-review.md)與[原始輸出](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/tree/eb9a4a4a0f556258b99107d6a7ab1d9a1f140bfc/docs/bangka-3d/evidence/BK-06/review)均已提交。勿重派 BK-06。
2. BK-05 已提供 Claude 審查指令，待回報。收到後核對受審 SHA、報告與原始輸出。未確認交付前，不逕列審查通過。包 B 仍未放行。
3. 追蹤 BK-04 的 `docs/bangka-3d/evidence/BK-04/implementation/manifest.json`。GPT-6.2 Astra 回報，相對包 A [4f80ed6](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/4f80ed6d03e0a4fdd5644cccac03071e43b45771) 的整包檢查因缺件未過。包 A 分支 `bundle-a-agy` 最新為 [3d8b330](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/3d8b3309a4920ba6242e93af647cbd6302b2b0ad)。待權責方補證後核對適用版本與 PR CI。離線複驗僅用 Chromium 的 `setContent`，直接開啟離線檔、真機觸控與 E1／E2／E5 仍待驗。
4. BK-07 尚未啟動。先核對 BK-04、包 A 與包 B 的交付狀態及使用者授權。依最新[分包表](AI-ASSIGNMENTS.md)與使用者指示確認角色。本輪無其他改派或放行。

## 前次交接與後續版本

以下保留前次紀錄。BK-01 的 A4 失敗屬舊版。其後 Claude 補正鏡位，Antigravity [限定接受模擬與鏡位補正](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed1ab467c758459c18ab612d5cd1e8737e2adc0d/docs/bangka-3d/reviews/BK-01-review.md)，[#43](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/pull/43) 已合併。包 B 的基底為包 A 的 4f80ed6，交接時分開記錄 main 與包 B 的版本及證據。

1. 先查最新使用者裁決與其他工作階段是否仍有人執行，核對遠端分支、#1–38 及留言、全部 PR、審查分支與受審 SHA。若有後續管理提交，先對照差異。首次唯讀稽核已結束。依[裁決 A、B](DECISIONS.md)更新。
2. [BK-01](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/2) 由 /root/sol（gpt-6.2-sol）在 bk-01-baseline 重建測試，未取得原附件。首批 9fa2887aa7455b9b5f1de8384bce656398b0fcff 保留初版失敗；四輪 2aa11918bd19ef9023127dc9cf4fdbefc56ce878；完整矩陣 815634e50ffc220d74f098efdbff49a258215ef1。同步 #41、#42 後，工具證據來源 5e80f523725bb12c545d404a601eb92c4d8e7690，主責 [交付 bb7fee6326a2e41943e706b7c1e065fae8674fb6](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/bb7fee6326a2e41943e706b7c1e065fae8674fb6)。[重跑方法](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/bb7fee6326a2e41943e706b7c1e065fae8674fb6/docs/bangka-3d/bk01/README.md)及[量測](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/bb7fee6326a2e41943e706b7c1e065fae8674fb6/docs/bangka-3d/bk01/reference/summary.json)。未改遊戲、門檻或驗證器。
3. /root/luna（gpt-6-luna）在獨立工作區先鎖定 2aa1191 重播 390×844 的 24、40 分各兩輪及 844×390 風險案例。四幕 ID、地標、結算、40 張 DOM 詞卡八欄、史實覆寫、16 張差集與重玩一致。最終受審版本為 Sol 的 bb7fee6326a2e41943e706b7c1e065fae8674fb6。Luna 回報已推送並核對 review/bk-01-luna-final-revalidation 的 [f430df76a055a1c522b1946b4218b7c70268da25](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/f430df76a055a1c522b1946b4218b7c70268da25)，本機驗證器輸出 `verified BK-01`，驗證器自測 17/17。Sol 的 12×5 張截圖雜湊與尺寸均相符，12 份遮罩重算一致。Luna 只獨立重播兩種尺寸。**已複驗，PR CI 未確認，待使用者裁決，未放行。**

   **舊版 P1 A4 失敗。** 正常河岸 9/12 種中央遮蔽超過 10%，390×844 為 27.187%，844×390 為 14.940%。過近負例 100% 被抓到，夜景限香火袋檢查。真機、完整安全區與效能待驗，單檔依 04 另跑。
4. 使用者已限定放行 [BK-03](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/4) 的陶罐最小樣本，保留直接開檔、裝置與外部查證。Gemini 與 Claude 的唯讀通知已貼在對話供使用者轉交。使用者回報 B-2 的 Claude 驗收已完成，Gemini 是否收到通知仍未確認。本輪唯讀無須新提交。GitHub 稽核代理未見新增報告或留言，沿用 [Claude 二審](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/tree/76c44c3c801e5b267715db3a37f4262537dbc98f/reviews/bk-03) 為書面依據，未擴大裁決 B 範圍。後續外部指令直接貼對話，管理文件追蹤狀態與證據。
5. 先前的 02、04 前檢規劃已由包 A 交付紀錄更新。直接相依沿用[相依圖](04-dependencies.md)。

## 放行限制

- Phase 0 未過。G1（07）須 iPhone Safari 真機直橫向辨識河面、棧道、遠帆並走到開卡，核 A1、A4、E1、E2、簡模回退、單檔及 T1/T2 渡口正反例。未過不進 08–13。
- G2（14）須收齊 08–13，雙版十項、5/6/10 解鎖、日誌、三視點、所有畫幅及 T1 裝置、效能、載入、降級、五輪切換、全幕 T2、權利與史料通過。未過不開後三幕。
- 其後 15–20、21–26、27–33 可分幕推進。20、26、33 都過才進 34–36，37 查同版雙製品、完整課程及回復演練。每次放行記錄版本、原始證據、審查人、日期及使用者決定。
