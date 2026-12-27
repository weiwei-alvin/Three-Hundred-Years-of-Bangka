# BK-03 驗證報告（Verification Report · v1.1 複核修補版）

- 工單：BK-03（#4）｜父規格：BKG-3D（#1）｜複核修正基準：`review/bk-03` @ `391a197`
- 執行環境：Node.js v22.23.5（零外部 npm 套件、零付費 API、零付費模型下載）
- BK-01 基線檢查：`index.html` SHA-256 = `20b601bd2107a33dd9b2de900d412dfb1e8f604a66c0a39faa3511afbb32b555`（與 `165724ea394aa14d67501df61a4ba2aa7782e23b` 完全相同）
- Muse Agent 狀態：`received: false`（未收到資料，未確認欄位留空，無虛報）

## 檢查總覽

| 項目 | 說明 | 結果 | 證據摘要 |
|---|---|---|---|
| `baseline-guard` | BK-01 網站基線未改動且詞卡契約完整 | 通過 | index.html SHA-256 = 20b601bd2107a33d…, 4 幕 × 10 = 40 張三語詞卡, 6 張解鎖完整 |
| `c3-double-rebuild` | C3 / T2.1 乾淨環境連建兩次位元組一致 | 通過 | 6 檔完全相同，digest=cd6f002963bc87c2… |
| `input-switching` | 正式模式切換（自製 / 跨期完整揭露 / 程序化簡模）與 checks_passed | 通過 | 完成 4 次正式切換並保留 3 份正式歷史快照（零 test_only 混入），每筆通過報告皆含 9 項 checks_passed |
| `isolated-positives` | 額外正例（GLB 貼圖 SHA-256 相符＋跨期完整揭露＋測試模式演練） | 通過 | qualified-cross-period-disclosed、qualified-embedded-texture-match（正式）及 substitute-ccby-test（--allow-test-assets）皆 exit 0 且附 checks_passed |
| `negative-rejections` | 6 種必填反例 + Claude 複核修補負例（含 --clean、換圖、by-nc 網址、佔位作者、空年代、test_only） | 通過 | 20/20 負例全數 exit≠0、精準對應錯誤碼、current SHA-256 與 3 份 history 快照完全不變 |
| `final-release-clean` | 最終發布包與離線署名預覽乾淨無退件／測試件混入 | 通過 | release=bk03-qualified-selfmade-e66853c930b4, cost=NT$0, tris=1344, mats=3 |

## 正式輸入切換紀錄

| 順序 | 情境檔 | 啟用資產 | 授權 | `checks_passed` 項數 | Release ID | 前版 Release ID | 摘要前綴 |
|---:|---|---|---|---:|---|---|---|
| 1 | `qualified-selfmade.json` | `act1-prop-clay_pot-v1-lod0` | `SELF-OWNED-PROJECT` | 9 | `bk03-qualified-selfmade-e66853c930b4` | `無` | `cd6f002963bc…` |
| 2 | `qualified-cross-period-disclosed.json` | `act1-prop-clay_pot-v1-lod0` | `SELF-OWNED-PROJECT` | 9 | `bk03-qualified-cross-period-disclosed-8f0866525f55` | `bk03-qualified-selfmade-e66853c930b4` | `0d6d716775f9…` |
| 3 | `substitute-procedural.json` | `act1-prop-clay_pot-v0-procedural` | `SELF-OWNED-PROJECT` | 9 | `bk03-substitute-procedural-153271a3f3fa` | `bk03-qualified-cross-period-disclosed-8f0866525f55` | `0d75abaf36ec…` |
| 4 | `qualified-selfmade.json` | `act1-prop-clay_pot-v1-lod0` | `SELF-OWNED-PROJECT` | 9 | `bk03-qualified-selfmade-e66853c930b4` | `bk03-substitute-procedural-153271a3f3fa` | `f7405f218992…` |

## 隔離正例紀錄

| 情境檔 | 模式 | Exit | `checks_passed` 項數 | Release ID |
|---|---|---:|---:|---|
| `qualified-embedded-texture-match` | `formal` | `0` | 9 | `bk03-qualified-embedded-texture-match-a6f63a531650` |
| `substitute-ccby-test` | `test-only (--allow-test-assets)` | `0` | 9 | `bk03-substitute-ccby-test-b9cecd277180` |

## 最終現行發布包（`pipeline/release/current/`）

- Release ID：`bk03-qualified-selfmade-e66853c930b4`
- 整體摘要 SHA-256：`f7405f2189929292342c23663040b2fd584c8b584bc18ed3de87119d814482d2`
- 正式歷史快照數：3 份（無 `test_only` 混入）
- GLB 統計：1344 tris / 1470 verts / 3 materials / 76240 bytes / 0 embedded images / 0 external URIs
- 拒絕報告：[rejection-report.md](rejection-report.md)
- Claude 複核包：[claude-review-packet.md](claude-review-packet.md)
