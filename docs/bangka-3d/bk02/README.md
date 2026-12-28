# BK-02 渡口雙外觀互動代理驗證紀錄

## 任務與版本
- 工單：BK-02（`docs/bangka-3d/issues/02-binding.md`）
- 分支：`bundle-a-agy`
- 受測 SHA：`9cfedaf91681caedcfb796fc927f1978b238d462`
- 執行模式：record
- 建置入口：`dist/bk02-ferry.html`（原文保留 `index.html` 場景主體，僅於 `loadThree()` 前插入 `../src/bk02/ferry-proxy.js`）

## 測試環境
- Node.js：`v24.22.1`
- Playwright：`1.52.0`
- Chrome：`/home/hatch/workspace/tools/chrome/extracted/opt/google/chrome/chrome`（SwiftShader WebGL）
- 視窗尺寸：`1280×720`
- Three.js：r160（本機 `vendor/three-0.160.0/three.min.js` 攔截替代 CDN）
- 真機驗證：**待驗**（本次為桌面無頭 Chrome / SwiftShader 軟體 WebGL，未取得實體手機證據）

## 重跑步驟
```bash
node scripts/build-bk02.mjs
node tests/bk02/verify-bk02.mjs
node tests/bk02/verify-bk02.mjs --check
```

## 驗收結果摘要
| 項目 | 狀態 | 證據與數值 |
|---|---|---|
| 單一渡口 ID（`act1-ferry`） | 通過 | 實體、`proxyHitMesh`、地環、徽記與 Journal `Locate` 均指向同一處（`legacy` / `proxy-alt` 一致） |
| 切換鈕尺寸與顯示範圍 | 通過 | `#bk02-toggle` 尺寸 `107.81×44` CSS px（≥44×44）；Act 1 顯示、Act 2–4 隱藏 |
| 雙外觀像素差異 | 通過 | 差異像素 `129864/921600`（14.09%） |
| 棧道護欄與前後端可行走 | 通過 | `legacy` 最大 `|x|=1.0602`、最遠 `z=-14.1004`；`proxy-alt` 最大 `|x|=1.1244`、最遠 `z=-14.281` |
| 遮擋物阻斷取卡 | 通過 | 掛載遮擋物後點擊渡口維持 `0/10`；移除後點擊開啟 `act1-ferry`（`1/10`） |
| 來回切換重複點擊僅計一次 | 通過 | `legacy` → `proxy-alt` → `legacy` 重複點擊後分數維持 `1/10` |
| 完整 40 張詞卡路線 | 通過 | `300 YEARS OF BANGKA 300 years, one street, three languages. 40 / 40 found Restart · 重新探索 Review words · 複習單字` |
| 完整 24 張詞卡路線 | 通過 | `300 YEARS OF BANGKA 300 years, one street, three languages. 24 / 40 found Restart · 重新探索 Review words · 複習單字` |
| 重新開始（Restart）清理 | 通過 | Restart 後僅 1 顆 `#bk02-toggle`、無殘留遮擋物、分數歸零 |
| 與 BK-01 基線對照 | 通過 | 已比對 BK-01 基線（docs/bangka-3d/bk01/inventory-40-cards.json）：40 張全數一致 = true，其餘 39 張一致 = true，`act1-ferry` 世界座標一致 = true，史實補充覆蓋 = ["act2-temple","act4-tram-track"]，差異數 = 0 |
| 真機觸控與效能 | 待驗 | 無實體手機裝置，依規範標示待驗 |

## 附檔
- `bk02-legacy.png`：舊渡口外觀（Act 1 開場視角）
- `bk02-proxy-alt.png`：替身渡口外觀（檜木／石板甲板、青綠路緣、黃銅纜柱與末端燈籠門架）
- `bk02-occluded.png`：掛載測試遮擋物阻斷點擊之畫面
- `bk02-pier-end.png`：替身渡口棧道末端視角
- `result.json`：結構化驗證結果
- `environment.json`：執行環境與版本紀錄
- `parity-vs-bk01.json`：與 BK-01 四十張詞卡基線比對紀錄
