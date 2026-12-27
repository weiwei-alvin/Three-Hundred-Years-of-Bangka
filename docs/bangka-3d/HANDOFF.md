# 總主責交接

2026-12-28（台北）｜現行管理分支 `docs/orchestrator-status-20261228`，基於 main `c4d770dd991a9c7c8938644759df6dde0b5cfd12`。舊分支 `docs/orchestrator-intake-20261228` 保存首次稽核原始檔，不再同步新進度。首次以 [main 7b2ac2951ec797c1854b21041e5d7915aacb6bdf](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/7b2ac2951ec797c1854b21041e5d7915aacb6bdf) 稽核。管理分支尚未併入時，從該分支讀取[進度](PROJECT-STATUS.md)、[決策](DECISIONS.md)及[版本、原始輸出與重跑方法](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/4696bf6e16c3127e5faa8fd28674cd9f6c45de39/docs/bangka-3d/audit-20261228/README.md)。

## 調度分界

依[使用者最新指示](DECISIONS.md)，總主責只調度已授權工作，根據主責與獨立審查者交付的結果追蹤及回報。其他代理的工單由原主責補正、原審查者複驗，總主責不代寫、不代測、不代驗收。以下為交付紀錄，未取得最新 PR head 的 Bangka tool evidence 結果前不得報完成。

## 恢復順序

1. 先查最新使用者裁決與其他工作階段是否仍有人執行，核對遠端分支、#1–38 及留言、全部 PR、審查分支與受審 SHA。若有後續管理提交，先對照差異。首次唯讀稽核已結束。依[裁決 A、B](DECISIONS.md)更新。
2. [BK-01](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/2) 由 /root/sol（gpt-6.2-sol）在 bk-01-baseline 重建測試，未取得原附件。首批 9fa2887aa7455b9b5f1de8384bce656398b0fcff 保留初版失敗；四輪 2aa11918bd19ef9023127dc9cf4fdbefc56ce878；完整矩陣 815634e50ffc220d74f098efdbff49a258215ef1。同步 #41、#42 後，工具證據來源 5e80f523725bb12c545d404a601eb92c4d8e7690，主責 [交付 bb7fee6326a2e41943e706b7c1e065fae8674fb6](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/bb7fee6326a2e41943e706b7c1e065fae8674fb6)。[重跑方法](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/bb7fee6326a2e41943e706b7c1e065fae8674fb6/docs/bangka-3d/bk01/README.md)及[量測](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/bb7fee6326a2e41943e706b7c1e065fae8674fb6/docs/bangka-3d/bk01/reference/summary.json)。未改遊戲、門檻或驗證器。
3. /root/luna（gpt-6-luna）在獨立工作區先鎖定 2aa1191 重播 390×844 的 24、40 分各兩輪及 844×390 風險案例。四幕 ID、地標、結算、40 張 DOM 詞卡八欄、史實覆寫、16 張差集與重玩一致。最終受審版本為 Sol 的 bb7fee6326a2e41943e706b7c1e065fae8674fb6。Luna 回報已推送並核對 review/bk-01-luna-final-revalidation 的 [f430df76a055a1c522b1946b4218b7c70268da25](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/f430df76a055a1c522b1946b4218b7c70268da25)，本機驗證器輸出 `verified BK-01`，驗證器自測 17/17。Sol 的 12×5 張截圖雜湊與尺寸均相符，12 份遮罩重算一致。Luna 只獨立重播兩種尺寸。**已複驗，PR CI 未確認，待使用者裁決，未放行。**

   **P1 A4 仍失敗。** 正常河岸 9/12 種中央遮蔽超過 10%，390×844 為 27.187%，844×390 為 14.940%。過近負例 100% 被抓到，夜景限香火袋檢查。真機、完整安全區與效能待驗，單檔依 04 另跑。請使用者裁決是否接受含既有偏差的基線紀錄及 G1 前場景修正範圍。G1 已要求 A4，不能等 G1 後才啟動的 08。
4. 使用者已限定放行 [BK-03](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/4) 的陶罐最小樣本，保留直接開檔、裝置與外部查證。Gemini 與 Claude 的唯讀通知已貼在對話供使用者轉交。使用者回報 B-2 的 Claude 驗收已完成，Gemini 是否收到通知仍未確認。本輪唯讀無須新提交。GitHub 稽核代理未見新增報告或留言，沿用 [Claude 二審](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/tree/76c44c3c801e5b267715db3a37f4262537dbc98f/reviews/bk-03) 為書面依據，未擴大裁決 B 範圍。後續外部指令直接貼對話，管理文件追蹤狀態與證據。
5. 01 通過且使用者指定可用基底並授權後，優先 02（Claude／GPT-6.1 Terra），04（Claude／GPT-6.2 Sol）可分工作區並行。02→05，03 與 05→06，06 驗雙版時須協調 04 製品。04、06→07。詳見[平行交接](06-parallel.md)。

## 放行限制

- Phase 0 未過。G1（07）須 iPhone Safari 真機直橫向辨識河面、棧道、遠帆並走到開卡，核 A1、A4、E1、E2、簡模回退、單檔及 T1/T2 渡口正反例。未過不進 08–13。
- G2（14）須收齊 08–13，雙版十項、5/6/10 解鎖、日誌、三視點、所有畫幅及 T1 裝置、效能、載入、降級、五輪切換、全幕 T2、權利與史料通過。未過不開後三幕。
- 其後 15–20、21–26、27–33 可分幕推進。20、26、33 都過才進 34–36，37 查同版雙製品、完整課程及回復演練。每次放行記錄版本、原始證據、審查人、日期及使用者決定。
