# BK-03 驗證報告（Verification Report）

- 工單：BK-03（#4）｜父規格：BKG-3D（#1）
- 執行環境：Node.js v22.23.5（零外部 npm 套件、零付費 API、零付費模型下載）
- BK-01 基線檢查：`index.html` SHA-256 = `20b601bd2107a33dd9b2de900d412dfb1e8f604a66c0a39faa3511afbb32b555`（與 `165724ea394aa14d67501df61a4ba2aa7782e23b` 完全相同）
- Muse Agent 狀態：`received: false`（未收到資料，未確認欄位留空，無虛報）

## 檢查總覽

| 項目 | 說明 | 結果 | 證據摘要 |
|---|---|---|---|
| `baseline-guard` | BK-01 網站基線未改動且詞卡契約完整 | 通過 | index.html SHA-256 = 20b601bd2107a33d…, 4 幕 × 10 = 40 張三語詞卡, 6 張解鎖完整 |
| `c3-double-rebuild` | C3 / T2.1 乾淨環境連建兩次位元組一致 | 通過 | 6 檔完全相同，digest=7489e28c35d13a86… |
| `input-switching` | 合格 / CC BY 替代 / 程序化簡模 切換與舊版保留 | 通過 | 完成 4 次切換並保留 3 份歷史快照，退件均未出現於預覽 |
| `negative-rejections` | 6 種必填單一缺陷 + 二進位貼圖 + 真實外部退件 + T2 延伸阻擋 | 通過 | 13/13 負例全數 exit≠0、精準對應錯誤碼、release/current 前後 SHA-256 完全相同 |
| `final-release-clean` | 最終發布包與離線署名預覽乾淨無退件混入 | 通過 | release=bk03-qualified-selfmade-e66853c930b4, cost=NT$0, tris=1344, mats=3 |

## 輸入切換紀錄

| 順序 | 情境檔 | 啟用資產 | 授權 | Release ID | 前版 Release ID | 摘要前綴 |
|---:|---|---|---|---|---|---|
| 1 | `qualified-selfmade.json` | `act1-prop-clay_pot-v1-lod0` | `SELF-OWNED-PROJECT` | `bk03-qualified-selfmade-e66853c930b4` | `無` | `7489e28c35d1…` |
| 2 | `substitute-ccby-test.json` | `act1-prop-clay_pot_ccby_test-v1-lod0` | `CC-BY-4.0` | `bk03-substitute-ccby-test-b9cecd277180` | `bk03-qualified-selfmade-e66853c930b4` | `37be34526a54…` |
| 3 | `substitute-procedural.json` | `act1-prop-clay_pot-v0-procedural` | `SELF-OWNED-PROJECT` | `bk03-substitute-procedural-153271a3f3fa` | `bk03-substitute-ccby-test-b9cecd277180` | `3b618b78208d…` |
| 4 | `qualified-selfmade.json` | `act1-prop-clay_pot-v1-lod0` | `SELF-OWNED-PROJECT` | `bk03-qualified-selfmade-e66853c930b4` | `bk03-substitute-procedural-153271a3f3fa` | `fe73875a094b…` |

## 最終現行發布包（`pipeline/release/current/`）

- Release ID：`bk03-qualified-selfmade-e66853c930b4`
- 整體摘要 SHA-256：`fe73875a094beec217318192b24172dc97322365904cb0f58dda40e86c98b007`
- GLB 統計：1344 tris / 1470 verts / 3 materials / 76240 bytes / 0 embedded images / 0 external URIs
- 拒絕報告：[rejection-report.md](rejection-report.md)
- Claude 複核包：[claude-review-packet.md](claude-review-packet.md)
