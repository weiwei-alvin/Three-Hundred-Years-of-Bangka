# BK-04 單檔輕量版離線驗收紀錄

- **票號**：BK-04（GitHub Issue #5）
- **階段**：Phase 2（已合併 BK-01 基線 `b74852a9`，40 卡 9 欄位比對 0 差異）
- **分支 / 受測 SHA**：`swarm-bk04-worker-da66a76a` / `fca16f2acb8100499cc2109358021f67dbd8a2f8`
- **製品**：`dist/bangka-lite.html`（758,821 bytes ≤ 2,000,000 bytes）
- **HTML SHA-256**：`b6574e0ff08d2e8558428196c0ebb1249755ec1d7be57a9fed4f618b94f5f927`
- **DATA SHA-256**：`95bdd4b5243e94d3c87bfeb207fb5aaf5ce2c50896f371d3e24f7bf020c16ceb`（與 `index.html` 位元組完全一致：`true`）
- **內嵌引擎**：`three@0.160.0`（MIT License，SHA-256 `170c6789f43217c96b3170f4b42fafe135de7f7cd48497a4218f9757ee1d49fa`）
- **付費資產**：0（NT$0）

## 驗收結果摘要

| 項目 | 狀態 | 證據 |
|---|---|---|
| 檔案大小 ≤ 2 MB | 通過 | 758821 bytes（741.0 KiB） |
| 共用詞卡來源（DATA 一致） | 通過 | `dist/bangka-lite.manifest.json` |
| 外部 URL / 外部請求為 0 | 通過 | `externalUrlsFound: []`，斷網 `file://` 實測 0 外部請求 |
| 核心授權聲明（1 次點擊可達） | 通過 | 點擊 `#help` 可見完整 Three.js MIT License 與《艋舺三百年》聲明；截圖 `bk04-license.png` |
| 5 次冷啟動離線開啟皆 ≤ 5 秒 | **待驗（SwiftShader 軟體模擬超標）** | 最快 39900.68 ms / 最慢 54397.88 ms / 平均 50233.16 ms（`offline-timings.json`）；繪圖器：`ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)` |
| 四幕皆可到達 | 通過 | `bk04-act1.png`～`bk04-act4.png` |
| Route 24（每幕 6 卡 → 24 / 40） | 通過 | 經真實 UI 操作完成，結算 `24 / 40 found` |
| Route 40（每幕 10 卡 → 40 / 40） | 通過 | 經真實 UI 操作完成，結算 `40 / 40 found`（`bk04-settlement.png`、`cards-40-scraped.json`） |
| 結算複習（#review 全 4 幕分頁） | 通過 | Act 1～4 分頁皆可點擊，各顯示 `10/10` |
| 重玩（#restart） | 通過 | 重置回 Act 1 `0/10`，`#next` 隱藏 |
| 與 BK-01 40 卡基準比對 | **通過（0 差異）** | `parity-vs-bk01.json`（40 IDs × 9 欄位 + 2 史實補充 `act2-temple`、`act4-tram-track` 全一致） |
| 手機真機離線開啟與觸控 | **待驗** | 本環境僅為無頭 Chrome + SwiftShader 軟體 WebGL 模擬，無實體手機 |

## 測試環境

- 作業系統：linux 7.0.0-58-generic (x64)
- Node.js：v24.22.1
- 瀏覽器：Google Chrome 159.0.8154.58（`/home/hatch/workspace/tools/chrome/extracted/opt/google/chrome/chrome`）
- 繪圖模式：angle/swiftshader (headless software emulation, NOT physical device)
- 視窗尺寸：1280×720
- 開啟途徑：`file://` 本機單檔直接開啟，`context.setOffline(true)` 且攔截所有 `http://` / `https://` 請求

## 說明：vendor/three-0.160.0/three.min.js 內含之非網路字串

建置腳本掃描 HTML、CSS 與應用腳本後，確認 **無任何外部資源網址**（`externalUrlsFound: []`）。僅原始未修改之 `three.min.js` 字面量包含下列文件／命名空間字串，執行期間皆不會發起請求：
- `https://threejs.org/docs/index.html#manual/en/introduction/Installation`
- `http://www.w3.org/1999/xhtml`
- `https://discourse.threejs.org/t/updates-to-lighting-in-three-js-r155/53733.`

## 可重跑指令

```bash
# 確定性重建與驗證
node scripts/build-bk04.mjs
node scripts/build-bk04.mjs --check

# 完整離線 Playwright 驗證（輸出截圖與報告至 docs/bangka-3d/bk04/）
node tests/bk04/verify-bk04.mjs

# 快速檢查模式（僅寫入暫存目錄，不更動工作樹）
node tests/bk04/verify-bk04.mjs --check
```

## Phase 2 合併與基準比對驗證

- 合併來源：`bundle-a-agy`（`b74852a972f2015015aa1106412abdac91734ce1`）
- 比對基準：`docs/bangka-3d/bk01/inventory-40-cards.json`（SHA-256 `5eeedb2749c32acf6d3e299d39c5e0cbaa0635dcecf5b8f91525678a32305574`）
- 受測輕量版：`dist/bangka-lite.html`（位元組未變，SHA-256 `b6574e0ff08d2e8558428196c0ebb1249755ec1d7be57a9fed4f618b94f5f927`）
- 結果：**40/40 IDs、9 欄位（`act`, `en`, `pos`, `ja`, `zh`, `def_en`, `def_zh`, `note_heading`, `dom_note_body`）與 2 項史實補充（`act2-temple`, `act4-tram-track`）完全一致（0 差異）**。
- Phase 2 `--check` 實測：`node tests/bk04/verify-bk04.mjs --check` 退出碼 `0`（離線冷啟動 1 次 `38472.79 ms`、0 外部請求、授權 1 次點擊 PASS、真實 UI 探索抽測 PASS、BK-01 基準比對 PASS）。
- 備註：5 次冷啟動與 Route 24/40 完整證據係於 Phase 1（`085518fb`）針對相同 SHA-256 之 `dist/bangka-lite.html` 實跑取得；SwiftShader 軟體模擬下單次開啟約 38–54 秒（硬體 GPU / 手機真機 5 秒門檻仍列**待驗**，未虛構數據）。
