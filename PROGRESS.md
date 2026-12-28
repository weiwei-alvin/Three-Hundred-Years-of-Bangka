# 《艋舺三百年》包 A 執行進度（bundle-a-agy）

- 分支：`bundle-a-agy`
- 基底：`c4d770d`（`origin/main`）
- 邊界：僅於 `bundle-a-agy` 工作；不修改 `index.html` 場景本體；不推送、不合併、不部署、不關 Issue。
- 本機瀏覽器：`/home/hatch/workspace/tools/chrome/extracted/opt/google/chrome/chrome`（Google Chrome 159.0.8154.58，WebGL2/SwiftShader 模擬環境，非真機）。

| 票號 | 狀態 | 負責人 / Swarm Worker | 分支 / Commit | 證據路徑 | 未完成 / 待驗項目 |
|---|---|---|---|---|---|
| BK-01 | 實作完成（待工具取證 / 真機 / 獨立審查） | `bk01-impl` | `bundle-a-agy`（`b74852a`；來源 `87ade52`） | `docs/bangka-3d/bk01/`（40 卡清冊、24/40 雙路線、60 張矩陣、A4 遮蔽與夜景）、`tests/bk01/` | 真機驗證（iPhone/iPad Safari、Android Chrome）待驗；獨立審查待執行；**既有 `index.html` A4 實測偏差**：390×844 第一幕樹遮蔽 `center40Ratio=0.272607`（> 0.10） |
| BK-02 | 實作完成（待工具取證 / 真機 / 獨立審查） | `bk02-worker` + `agy-orchestrator` | `bundle-a-agy`（本提交；第一階段來源 `715ea40`） | `dist/bk02-ferry.html`、`src/bk02/ferry-proxy.js`、`scripts/build-bk02.mjs`、`docs/bangka-3d/bk02/`、`tests/bk02/` | 雙外觀單一 ID `act1-ferry` 命中/碰撞/外觀拆分、遮擋阻斷、雙外觀行走護欄、40/24 路線、Restart 及 BK-01 40 卡 9 欄位 + `act1-ferry` 世界座標 + 2 史實覆寫對齊 0 diff 全通過；工具取證（`docs/bangka-3d/evidence/BK-02` 與 `Prompt-Use.md`）、真機觸控與獨立審查待驗 |
| BK-04 | 實作完成（待工具取證 / 真機 / 獨立審查） | `bk04-worker` | `bundle-a-agy`（`9cfedaf`；來源 `ec0cef8`） | `dist/bangka-lite.html`（758,821 B）、`dist/bangka-lite.manifest.json`、`docs/bangka-3d/bk04/`、`scripts/build-bk04.mjs`、`tests/bk04/` | 40/40 卡與 2 史實覆寫對齊 BK-01（0 diff）；SwiftShader 軟體冷啟 `39.9–54.4s`（待硬體 GPU / 手機實測 ≤5s）；手機離線與獨立審查待驗 |

## 2026-12-28 BK-06 審查紀錄（戴良維接受）

- BK-06 補正版：GPT-6.3 Astra，c74faf5。
- BK-06 初審：GPT-6.2 Astra，0e3e445（review/bk-06-astra）；複驗：GPT-6.2 Astra，eb9a4a4（review/bk-06-astra-recheck）。
- 審查者與主責同屬 Astra 家族，獨立性弱於跨家族審查；戴良維 2026-12-28 裁示接受。
