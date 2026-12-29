# BK-02 開工檢查（阻斷紀錄）

> 2026-12-28 更新：阻斷已解除。使用者以合併 PR #43（main `31f6816`）放行 BK-01，BK-02 在 main `f34456c` 上實作，見 [README.md](README.md)。以下保留 2026-12-27 的原始紀錄。

- 日期：2026-12-27（台北）
- 工單：[BK-02 #3](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/3)；父規格：[BKG-3D #1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)
- 角色：主責（Claude Opus 5.5）
- 起始版本：`main` @ `165724ea394aa14d67501df61a4ba2aa7782e23b`
- 狀態：**暫停實作**。前置票 BK-01 未驗收，成果不在工作版本。本分支只有這份紀錄，`index.html` 零異動。

## 已讀資料

- 工作守則（頻道附件）、工單包 `Tickets/BK-02.md`、分工文件 `Bangka-AI-Assignments.md`。
- GitHub #3（BK-02）、#2（BK-01）及其 2 則留言、#1 規格條款 C4、F1、F2、F3、T1。
- `docs/bangka-3d/`（02-spec、04-dependencies 等）、遠端分支 `review/bk-01-luna`、`review/bk-01-recheck`。
- repo 沒有 AGENTS.md 或 CLAUDE.md。進行中 PR 只有 #39（BK-03），與本票無關，沒有重做風險。

## 阻塞原因（證據）

| # | 條件 | 預期 | 實際 | 證據 |
|---|---|---|---|---|
| 1 | BK-01 驗收 | #2 已驗收、放行 | #2 仍 open（label `ready-for-agent`）；主責建議「接受基線，暫不放行完整驗收」；Luna 獨立複核建議「退回補正後重測」 | #2 留言 2026-12-27T14:53Z、15:06Z |
| 2 | BK-01 成果在工作版本 | main 或主責遠端分支有 `tests/bk01/`、`docs/bangka-3d/bk01/` | 兩者都不存在；BK-01.patch 只在 ChatGPT 交付 ZIP，未上傳 GitHub | [BK-02-remote-refs.txt](BK-02-remote-refs.txt) |
| 3 | 可比對的基線 | 有主責 SHA 可重跑雙路線與 40 ID | GPT-6.2 重驗報告標 P1「主責遠端版本缺失，全部重驗被阻斷」 | `review/bk-01-recheck` @ `d44845a` |
| 4 | 基線本身 | 開場 A4 通過或已裁決 | 正常河岸中央遮蔽直向 27.253%、橫向 13.854%，上限 10%；24 分路線缺同尺寸第二輪 | Luna 報告 `review/bk-01-luna` @ `4cdb341` |

本票驗收條件第 3 條要求「其他 39 項基線相同」，必須有 BK-01 鎖定、可重跑的基線 runner 與 40 ID 清冊作比較。沒有它，切換外觀前後的對照無法成立，做出來也無法驗收。

## 解鎖需要的證據

1. BK-01 主責把 `tests/bk01/`、`docs/bangka-3d/bk01/` 推到遠端分支，回報完整 SHA 與重跑指令。
2. 補跑 24 分同尺寸第二輪；河岸 A4 失敗由產品負責人裁決（保留為已知基線，或另開票修正）。
3. Luna 或指定審查者對該 SHA 重驗後，產品負責人在 #2 明確放行。
4. BK-01 成果合併進 main，或明確指定 BK-02 以哪個 BK-01 SHA 為基底。

## 解鎖後的實作範圍（供規劃，未動工）

- 現況：渡口由 `index.html` 的 `mark('ferry', model, 0, .21, -4, 1.01, …)`（約第 636 行）建出，詞卡命中、徽記與木棧道視覺綁在同一個 `mark()` 群組。
- 計畫：把 `act1-ferry` 拆成獨立互動代理（命中體、徽記錨點、地環、Locate 目標）與獨立棧道碰撞，視覺改為可替換節點；內建兩種外觀「舊渡口」與「簡單替身」，共用同一 ID 與同一錨點。
- 驗證：沿用 BK-01 runner，從網站入口徒步出生點到棧道末端，來回切換外觀並重點，比對分數只增一次、其他 39 ID 與基線相同；加棧道兩側落水與隔遮擋物點擊的反例。手機真機待驗，不以模擬代簽。
