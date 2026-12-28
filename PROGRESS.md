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

## 包 B · bundle-b-astra · GPT-6.3 Astra

基底為 bundle-a-agy 4f80ed6d03e0a4fdd5644cccac03071e43b45771。依派工接續既有 BK-02、03 成果，未代簽前置驗收。包 A 的 A4 偏差、實機與獨審待辦照舊。兩票均僅本機提交，推送待另行核准。

### BK-05

- index.html 在幕卡解除鎖定後才同站取得 r160 GLTFLoader 與 12 面自製樣本。保留舊渡口幾何參與射線和遮擋，碰撞、徽記和詞卡共用舊座標。每次離幕、中斷或逾時均取消工作，解析後再檢查歸屬。離線版不啟動增強載入。
- 重跑 npm ci、node scripts/build-delivery.mjs、node scripts/build-bk04.mjs --check、node tests/bundle-b/validate.mjs、node tests/bundle-b/delivery.mjs。Linux Chromium 156 SwiftShader，CHROME_PATH 可指定執行檔。工具原始輸出見 docs/bangka-3d/evidence/BK-05/implementation。
- 先測得舊版引擎請求兩次。修正後 404、損毀、注入解析器缺解碼例外、12 秒延遲、成功重試與 WebGL 中斷均點得 ferry pier，維持 1/10。樣本 Validator 零錯誤及警告，授權沿用專案自製，無外部素材。自審檢查重試保留分數、切幕取消、延遲解碼釋放與單一核心。實機 E2/E5、獨審和遠端 CI 待驗。既有輕量建置腳本需配合同站入口更新，CI 亦會索取 BK-04 證據，留由包 A 主責處理。
- 由日誌定位、滑鼠點選到 6/10 後切第二幕，釋放刻意扣住的解析結果，監聽到 geometry dispose，無新請求且第二幕為 0/10。
