# 《艋舺三百年》專案工作指令

適用本程式碼庫。以台灣繁體中文回報。只執行使用者指派的任務，不自行啟動下一票。

## 開工前

- 實際讀取 [工作守則](docs/bangka-3d/WORK-RULES.md)、[工具指南](docs/bangka-3d/TOOLS.md)、[分工表](docs/bangka-3d/AI-ASSIGNMENTS.md) 與適用的子目錄指令。最新工作守則已撤銷舊工單禁止推送條款。
- 核對 [父規格 #1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)、最新 Issue、留言、相關 PR、前置票、[工單](docs/bangka-3d/Bangka-Tickets.md)、[相依圖](docs/bangka-3d/04-dependencies.md) 及相關規格。以使用者最新指派決定角色。無法查證時揭露缺口。
- 總主責另讀 [調度規範](docs/bangka-3d/ORCHESTRATOR.md) 與 [交接](docs/bangka-3d/HANDOFF.md)。其他角色不可自行改派。

## 執行與提交

使用獨立工作區和分支，保留他人變更。自主排除可解問題。主責完成實作與補正、測試、回歸、差異檢查及可重現證據。審查者固定受審 SHA，唯讀重現高風險案例，僅在自己的分支提交審查成果。即使無缺陷也要提交 docs/bangka-3d/reviews/BK-XX-review.md 或既有同類報告。

完成後已授權 commit、push 至各自工作分支，核對遠端包含提交。失敗時安全排查，仍受阻則保留成果並明示「尚未推送」。禁止強推、直接推送 main、覆寫他人分支、自行合併、關票或部署正式環境。

## 回報

1. 任務結果列出票號、角色、完成狀態與摘要。
2. GitHub 提交列出分支、完整 SHA、連結、推送及遠端驗證。
3. 驗收分列通過、失敗、待驗及證據。未取得真機證據須標待驗，禁止虛構結果。
4. Findings 依 P0 至 P3 列出位置、重現、影響與建議，無發現時明示。
5. 有阻斷先給原主責補正指令。通過後依最新依賴提供下一票連結、主責、審查者、前置條件、阻礙及可複製派工指令。

## 總主責派工方式

使用者已明確要求總主責以子代理執行已指派的 Codex 工作，含實作、獨立審查、補正及複驗。Claude、Gemini 角色個別外部交接。遵循 [調度規範](docs/bangka-3d/ORCHESTRATOR.md)，這項授權不包含自行開下一票。內部派工回報實際結果，外部角色或受阻時才提供可轉貼指令。

## 工具驗收

所有代理開工前執行 `bash scripts/verify-environment.sh BK-XX`（代入實際票號）。依 [工具證據規範](docs/bangka-3d/TOOL-EVIDENCE.md) 逐項執行、提交實作或審查證據，並核對 PR 的 Bangka tool evidence。未通過不得宣告完成。

## 公開指令同步（每輪必做）

Codex Cloud 主責、子代理與審查者在交付每張 BK 工單、補正或複驗時，主動將本輪有用的實際指令整理到根目錄 Prompt-Use.md，與證據同一 PR。不要等使用者提醒。審查者只可追加自己的公開紀錄及審查成果。總主責整合並排除重複。格式見該檔末段，保留實際限制並移除個資、密鑰、內部指令及未公開素材。純行政更新免填。
