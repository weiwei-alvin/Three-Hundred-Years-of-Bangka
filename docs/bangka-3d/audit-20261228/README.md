# 首次接管稽核 · 2026-12-28 台北

[工單進度](../PROJECT-STATUS.md) · [恢復順序](../HANDOFF.md) · [核准規格](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)

總主責 Codex（GPT-6 系列，平台未顯示細分型號）。三位子代理繼承模型，未另指定。github 查 GitHub 與審查，spec 查原生相依與規格，env 查環境。均唯讀，無工單派工。總主責核對版本、重跑既有檢查及保存管理證據，沒有替代原審查者。

## 查核範圍

- #1 原文與 02-spec 一致。核對 GitHub #1 的 sub_issues 及 #2–38 的 dependencies/blocked_by、正文、留言、分工、37 份 issues/、01–08、Bangka-Review、Bangka-Tickets。37 子票，148 條驗收框未勾，41 故事、40 ID。Phase 0–6 各 4、3、7、6、6、7、4 票。61 條唯一直接相依，無環，與 Mermaid 和分工表一致。只有 01、03 無前置。ready-for-agent 只標內容備妥。
- 等工期估計最長鏈 12 票。01→02→05→06→07→08–13 任一→14→（16→17→20 或 21→23/24→26）→34–36 任一→37。此為結構分析，匯合點仍須全部前置。
- 八份管理檔均在 main。舊進度與交接未反映兩次合併，本輪更新。AGENTS、WORK-RULES、ORCHESTRATOR 及最新指令優先。AI-ASSIGNMENTS 舊替代安排未採用，TOOLS 的工具清單不等於現有安裝。
- 建立管理分支前共 7 個 heads。全部 PR 只有 [#39](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/pull/39)、[#40](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/pull/40)，均 merged，未見 GitHub PR 正式 review。獨立審查另存分支。下表提交連結可查差異。

| 分支或版本 | Commit | 查核結果 |
|---|---|---|
| main | [7b2ac2951ec797c1854b21041e5d7915aacb6bdf](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/7b2ac2951ec797c1854b21041e5d7915aacb6bdf) | #40 合併，較 #39 合併點只增 8 份管理檔 |
| 舊基準 | [165724ea394aa14d67501df61a4ba2aa7782e23b](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/165724ea394aa14d67501df61a4ba2aa7782e23b) | 到 main 91 檔新增，入口 blob f2f809489ba45c60ed947e49c3a1cee56a207b5c 未變 |
| #39 合併 | [f96baa8123c47880435909c830fdd5be7b6ddd2c](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/f96baa8123c47880435909c830fdd5be7b6ddd2c) | 新增 83 份 pipeline 檔，與受審 head 全樹相同 |
| BK-03 初版 | [e45cfaaafa3ef7c43d32b836e1339db6e993de24](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/e45cfaaafa3ef7c43d32b836e1339db6e993de24) | Claude 初審退回 |
| bk-03-rights-clay-pot | [3c62bf79be85e90b606ec8af0dc960229198811c](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/3c62bf79be85e90b606ec8af0dc960229198811c) | PR head 保存在歷史，已無同名遠端 head |
| BK-03 初審 | [391a19777c966601ae4bf1aab954bceb911aa1fb](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/391a19777c966601ae4bf1aab954bceb911aa1fb) | 7 項退回 |
| review/bk-03 | [76c44c3c801e5b267715db3a37f4262537dbc98f](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/76c44c3c801e5b267715db3a37f4262537dbc98f) | Claude 二審建議接受 |
| review/bk-01-luna | [4cdb341075135db5fef0d5a249ff4d98f142476a](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/4cdb341075135db5fef0d5a249ff4d98f142476a) | Luna 附件核對 |
| review/bk-01-recheck | [d44845aabd9bb7d5b39384d578923d3ffb87cf05](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/d44845aabd9bb7d5b39384d578923d3ffb87cf05) | GPT-6.2 記錄缺件 |
| bk-02-ferry-proxy | [696422d75fe412e185c42b795f7190d41399e190](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/696422d75fe412e185c42b795f7190d41399e190) | 兩份前檢文件 |
| docs/codex-cloud-instructions | [9dd42c67e91e336b8005bd3da514ca3857042cc6](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/9dd42c67e91e336b8005bd3da514ca3857042cc6) | #40 head 已合併 |
| docs/prompt-use | [6cc1091a6bffaf94240147c81e552b339956e0bf](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/6cc1091a6bffaf94240147c81e552b339956e0bf) | 僅 Prompt-Use.md，無 PR，摘錄不作派工依據 |

## BK-01

[主責留言](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/2#issuecomment-8123111680) · [複核留言](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/2#issuecomment-8123366385) · [Luna](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/4cdb341075135db5fef0d5a249ff4d98f142476a/docs/bangka-3d/reviews/BK-01-review.md) · [重驗阻斷](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/d44845aabd9bb7d5b39384d578923d3ffb87cf05/docs/bangka-3d/reviews/BK-01-review.md)

P1 缺 bk-01-baseline、受審 SHA、runner、清冊與原始附件。Luna 記載 patch SHA-256 `344b04ee25fde80e34dd9345af9a8ce512349794344a58bde1445739d358bcfa`，本輪未取得。舊附件 40 ID、八欄、1738/1740 廟宇與 1928 未實現市電覆寫、計分差 16 可核。24 分兩輪尺寸不同，只有 2/12 視窗、20 張截圖。舊模擬正常河岸全畫面直橫 13.755%／25.177% 符合 ≤30%，中央 27.253%／13.854% 違反 ≤10%。本輪無同版重測。GPT-6.2 缺件紀錄不能代替 Luna 複驗。

## BK-02

[Claude 前檢](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/696422d75fe412e185c42b795f7190d41399e190/docs/bangka-3d/bk02/BK-02-blocker.md) 與 refs 紀錄基於 165724e。沒有渡口實作。缺 BK-01，無法驗其他 39 項不變。

## BK-03

[交付清單](../../../pipeline/inputs/registry.json) 記 Gemini，未收到 Muse。模型身分依交付自述。[Claude 兩輪報告與原始紀錄](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/tree/76c44c3c801e5b267715db3a37f4262537dbc98f/reviews/bk-03) 固定初版及修補版。初審前版保護、貼圖雜湊、授權網址、作者、年代、測試件及通過理由七項均經二審確認修補。採 round2-t3-isolated.log 排除測試件干擾。PR 本文 13 例已過時。main 的 pipeline 與 3c62bf7 無差異。

- [本次重跑](bk03.txt) exit 0。六組通過，20/20 拒絕，含工單六類，前版與三份歷史不變。隔離副本 git diff 僅兩份報告的 Node 版號改變。這不涵蓋全站 T2。
- [Khronos](validator.json) 0 errors、0 warnings、3 條未用 TEXCOORD_0 資訊。[Transform](inspect.txt) 已去終端色碼與行尾空白。樣本 76,240 bytes、1,344 三角形、3 材質，SHA-256 `a610a703caa26e6836ab99ca6c176a3f34679cd845e75133e89ac2abfced7f59`。
- [離線 HTML 測試與輸出](credit.txt) 使用系統 Chromium，兩步開署名、核對 ID、關閉通過。[桌面](credit-1366.png)、[直向](credit-390.png)、[橫向](credit-844.png)。file URL 遭 ERR_BLOCKED_BY_ADMINISTRATOR，改用 offline + set_content，直接開檔與手機真機仍待驗。
- P2 來源限制。外部候選維持拒絕，Sketchfab 作者及授權、兩份 PDF 的細節佐證未獨立確認。陶罐保留「推定」。P3 沿用二審 A/B/C，建議限制自有授權連結、演練另設 release-dir、公開包排除 registry-audit.json。未放行部署。

## 環境與重跑

[環境指令及輸出](bangka-env.txt) · [入口](bangka-entry.png) · [繁中](bangka-chinese.png)

Linux x86_64。沙箱初次連線、子程序、瀏覽器 socket 受阻，核准重試後成功。本機臨時 HTTP 與 jsDelivr 各 200，Three r160、第一幕 0/10，無 page error，有棄用與 ReadPixels 警告。WebGL 1/2 讀回綠色像素無錯，ANGLE SwiftShader 軟體渲染。未測外部預覽、遊戲離線版、完整課程、硬體效能或實機。Playwright 內建三瀏覽器、playwright-cli、@playwright/test 及全域 glTF CLI 缺件。使用系統 Chromium，glTF 套件僅暫裝 /tmp。npm 提示間接依賴 glob 與 node-domexception 已棄用，未加入專案。

從 repo 根目錄執行，使用全新暫存工作樹，verify 會重建報告且需要 Git。瀏覽器檢查另照上方文字檔重播。

```bash
git ls-remote --heads origin
git diff --stat 165724e 7b2ac29
git diff --exit-code 3c62bf7 7b2ac29 -- pipeline
tmp=$(mktemp -d)
git worktree add --detach "$tmp/src" 7b2ac2951ec797c1854b21041e5d7915aacb6bdf
cd "$tmp/src"
node pipeline/verify-bk03.mjs
git diff --stat
npm install --prefix "$tmp/tools" --ignore-scripts --no-fund --no-audit gltf-validator@2.0.0-dev.3.10 @gltf-transform/cli@4.2.1
f=pipeline/release/current/assets/act1-prop-clay_pot-v1-lod0.glb
"$tmp/tools/node_modules/.bin/gltf-transform" inspect "$f"
node -e "require(process.argv[1]).validateBytes(require('fs').readFileSync(process.argv[2])).then(r=>console.log(JSON.stringify(r,null,2)))" "$tmp/tools/node_modules/gltf-validator" "$f"
```
