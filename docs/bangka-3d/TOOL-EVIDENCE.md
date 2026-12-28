# 工具證據與放行

每個送往 main 的 PR 都會執行 **Bangka tool evidence**。使用 Node.js 20 以上、Git 和 Bash，從程式庫根目錄執行。CI 使用 Node.js 22。GitHub 若要硬性禁止紅燈合併，還需在 main 的 ruleset 將此檢查列為 required，並限制直接推送與繞過權限。

## 1. 選票與準備

PR 標題及分支明列 BK-XX，多票逐一標記。以 [對照表](../../scripts/tool-requirements.json) 的閉區間決定工具，另依實際變更追加檢查。所有票要求 Git。互動需要 Playwright，模型格式需要 gltf-validator，建模需要 Blender 和 glTF Transform。provenance 代表人工查核授權及年代，spector 代表 Spector.js，device 代表實體裝置。工單另有要求仍要完成。

執行 `bash scripts/verify-environment.sh BK-02` 檢查版本與人工項目。先解決缺少的相依工具，再實跑。探測只確認 CLI 或套件可查詢，不能證明瀏覽器可啟動。

## 2. 產生證據

先提交受測程式和測試腳本，在乾淨工作區固定 HEAD。以下以 BK-02 為例，先將 TEST_SCRIPT 指向實際載入 Playwright 並有斷言的 Node 測試入口，ACTOR 填實際執行者。失敗須傳回非零退出碼，成功須於 stdout 輸出結果。不得包含密鑰或個資。

```bash
set -eu
check=scripts/verify-tool-evidence.mjs
node "$check" --record BK-02 implementation "${ACTOR:?}" git "$(git --version)" git rev-parse HEAD
node "$check" --record BK-02 implementation "$ACTOR" playwright "$(playwright --version)" node "${TEST_SCRIPT:?}"
git add docs/bangka-3d/evidence/BK-02/implementation
git commit -m "BK-02: record implementation evidence"
node "$check" origin/main BK-02
```

格式為 `--record 票號 角色 執行者 工具 版本 命令及參數…`。CLI 直接使用工具名，Node 入口使用 node 加腳本相對路徑，支援 Playwright、gltf-validator 及 @gltf-transform/core。每工具一份結果，多案例由同一入口彙總。保留獨立截圖、量測報告及重播步驟。輸出過大時提交摘要與原始製品索引。

人工項目將命令及參數換為「檔案 操作者 觀察結果」。device 再附機型、OS、瀏覽器、方向。只有親自查驗實體裝置才可設定 PHYSICAL_DEVICE=yes。檔案應涵蓋工單全部指定裝置與方向。若為模擬、未測或失敗，在報告記下原因，不產生 PASS。

審查者從受審 SHA 建立獨立分支，角色改為 review，匯出 IMPLEMENTER 為原主責名稱，另提交 docs/bangka-3d/reviews/BK-XX-review.md，正文包含完整受審 SHA。只提交審查紀錄。若分支包含未合併的實作差異，亦須保留相應實作證據。

## 3. CI 判定

- 只讀取已提交的檔案。以 merge-base 比對差異，標題、分支、檔名與證據中的工單需逐票滿足。無票號的產品變更失敗。只有列入白名單的管理文件和驗證工具本身可免遊戲證據，仍須跑測試。
- 每個角色提供 docs/bangka-3d/evidence/BK-XX/角色/manifest.json。檢查來源提交、角色、執行者、版本、命令、退出碼、非空輸出、SHA-256 與證據路徑。只接受 PASS。FAIL、BLOCKED、NOT RUN、N/A 均不能替代必需項目。替代工具須先核准並更新對照表、驗證器及測試。
- CI 不執行清單內的命令。紀錄可查出檔案與摘要不一致，無法獨立證明作者身分、人工聲明或測試品質。審查者仍須重跑、核對實物與授權。變更驗證器或工作流程時須人工審查差異。
- 重跑 `node --test scripts/tool-evidence.test.mjs`。測試以暫存 Git 庫及模擬套件驗證放行與拒絕行為，不計入任何工單成果。
