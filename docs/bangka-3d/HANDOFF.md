# 總主責交接

2026-12-28（台北）｜管理分支 `docs/orchestrator-intake-20261228`。#40 已合併。以 [main 7b2ac2951ec797c1854b21041e5d7915aacb6bdf](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/7b2ac2951ec797c1854b21041e5d7915aacb6bdf) 稽核。管理分支尚未併入時，從該分支讀取[進度](PROJECT-STATUS.md)、[決策](DECISIONS.md)及[版本、原始輸出與重跑方法](audit-20261228/README.md)。

## 恢復順序

1. 先查最新使用者裁決與其他工作階段是否仍有人執行，核對遠端分支、#1–38 及留言、全部 PR、審查分支與受審 SHA。若有後續管理提交，先對照差異。首次唯讀稽核已結束。依[裁決 A、B](DECISIONS.md)更新。
2. 已派 /root/sol（gpt-6.2-sol，獨立工作區 /tmp/sol，分支 bk-01-baseline，基底同上）恢復 [BK-01](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/2) 補正及獨立複驗。GPT-6.2 Sol 找回原始 patch 或重建，限基線測試、清冊、證據與說明。不得修改遊戲、放寬 A4 或移除失敗。用獨立分支提交、推送、核對遠端後由 GPT-6 Luna 在隔離工作區鎖定新 SHA 重驗。已核對遠端 bk-01-baseline 首批 9fa2887aa7455b9b5f1de8384bce656398b0fcff，含重建工具、重跑方式與首次失敗。四輪提交 2aa11918bd19ef9023127dc9cf4fdbefc56ce878 已核實，已派 /root/luna（gpt-6-luna，/tmp/luna，review/bk-01-luna-revalidation）固定該 SHA 獨立重播。矩陣待交，需再核最終版本差異，勿重派。
3. 24、40 各同尺寸跑兩輪，核對 ID 順序、地標、結算、40 張 DOM 八欄與兩處史實覆寫。現行入口 12 視窗 × 5 開場，保存遮罩、正常夜景、過近負例、幀、資源、事件、請求及 compare 原始輸出。缺測逐項交代。單檔本體由 04 交付，屆時另跑，避免前置倒置。A4 如重現，請使用者裁決基線偏差與 G1 前修正範圍，不能等 G1 之後的 08。
4. 使用者已限定放行 [BK-03](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/4) 的陶罐最小樣本，保留直接開檔、裝置與外部查證。Gemini 與 Claude 的唯讀通知已貼在對話供使用者轉交，尚未確認送達，本輪無須補正或新複驗。後續外部指令直接貼對話，管理文件追蹤狀態與證據。
5. 01 通過且使用者指定可用基底並授權後，優先 02（Claude／GPT-6.1 Terra），04（Claude／GPT-6.2 Sol）可分工作區並行。02→05，03 與 05→06，06 驗雙版時須協調 04 製品。04、06→07。詳見[平行交接](06-parallel.md)。

## 放行限制

- Phase 0 未過。G1（07）須 iPhone Safari 真機直橫向辨識河面、棧道、遠帆並走到開卡，核 A1、A4、E1、E2、簡模回退、單檔及 T1/T2 渡口正反例。未過不進 08–13。
- G2（14）須收齊 08–13，雙版十項、5/6/10 解鎖、日誌、三視點、所有畫幅及 T1 裝置、效能、載入、降級、五輪切換、全幕 T2、權利與史料通過。未過不開後三幕。
- 其後 15–20、21–26、27–33 可分幕推進。20、26、33 都過才進 34–36，37 查同版雙製品、完整課程及回復演練。每次放行記錄版本、原始證據、審查人、日期及使用者決定。
