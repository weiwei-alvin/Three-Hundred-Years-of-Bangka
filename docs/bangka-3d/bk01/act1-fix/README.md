# BK-01 補正｜第一幕開場中央遮蔽（A4）

**工單：** [BK-01 #2](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/2) · [父規格 #1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)
**主責：** Claude（使用者 2026-12-28 改派；原主責 GPT-6.2 Sol）。**驗收：** Antigravity（使用者指定）。
**裁決來源：** 使用者對 Luna 複驗 P1 的裁決「先修遮蔽」再放行。
**基底：** `bk-01-baseline` @ `bb7fee6326a2e41943e706b7c1e065fae8674fb6`（= main `c4d770d` + Sol 基線、測試與證據）。
**放行：** 由使用者決定。本文件不代表 BK-01 已放行。

## 改了什麼

只改 `index.html` 第一幕開場相機一行（`openings[0]`），其他三幕、樹木幾何、詞卡、計分、解鎖與操作皆未動。

| 姿勢 | 原值 `[x, 眼高, z, yaw, pitch]` | 新值 |
| --- | --- | --- |
| 寬螢幕 `wide` | `[0, 2.15, 10.1, 0, -.053]` | `[1.5, 2.15, 10.1, -.05, -.053]` |
| 直式 `portrait` | `[1.55, 3.33, 15.5, .018, -.05]` | `[3, 3.33, 15.5, -.08, -.05]` |

相機往右移並微幅右轉，榕樹仍留在畫面左側當框景，渡口、遠帆和扁擔留在中景。選擇改鏡位而不改樹冠，理由是：樹木幾何、碰撞牆、第二幕同一棵榕樹與過近負例的固定遮罩相機都不受影響，遊戲亂數序列也不變。

`index.html` SHA-256：`20b601bd…b555`（基線）→ `0ec1389bf1bb687e788b4ff086ef0080a20bc1fd18df117c74dcadf744517c87`。

## A4 前後對照（正常河岸樹遮罩，模擬）

門檻：全畫面 ≤30%、中央 40%×40% ≤10%。原值取自 [基線矩陣摘要](../reference/summary.json)，新值取自 [補正報告](report.json)。

| 畫幅 | 原全畫面 | 原中央 | 新全畫面 | 新中央 | 新判定 |
| --- | ---: | ---: | ---: | ---: | --- |
| 320×850 | 11.37% | 23.67% | 5.80% | 4.97% | 通過 |
| 360×800 | 13.59% | 27.20% | 6.94% | 5.95% | 通過 |
| 390×844 | 13.95% | 27.19% | 7.13% | 6.12% | 通過 |
| 430×932 | 13.93% | 27.19% | 7.11% | 6.09% | 通過 |
| 768×1024 | 23.00% | 22.33% | 13.01% | 5.80% | 通過 |
| 850×320 | 23.54% | 20.09% | 22.92% | 5.82% | 通過 |
| 800×360 | 25.53% | 15.56% | 24.22% | 4.75% | 通過 |
| 844×390 | 25.88% | 14.94% | 23.97% | 4.59% | 通過 |
| 932×430 | 25.86% | 15.05% | 23.99% | 4.61% | 通過 |
| 1024×768 | 28.62% | 7.33% | 18.58% | 0.85% | 通過 |
| 1366×768 | 28.21% | 9.87% | 22.60% | 3.03% | 通過 |
| 1440×900 | 28.56% | 7.94% | 21.12% | 2.25% | 通過 |

中央 12/12 符合（最高 6.12%，距門檻約 3.9 個百分點），全畫面 12/12 符合。

## 回歸結果（模擬）

- **雙路線同尺寸兩輪：** 390×844 的 24 分兩輪、40 分兩輪皆完成；ID 順序、各幕分數、地標、結算（24／40 found）與重玩清零兩輪一致，也與基線完全相同。24 張是 40 張的真子集，每幕差 4 張。 [compare.json](routes/compare.json)
- **40 張三語詞卡：** 40×8 欄 DOM 兩輪一致，且與基線 [observed-inventory](../reference/routes/observed-inventory.json) 逐欄相同；兩處史實覆寫（龍山寺 1738 動工／1740 正殿、1928 市電計畫未實現）保留。
- **每幕 6 張解鎖：** 每輪每幕前五張鎖住換幕、第六張開放，由 runner 每張斷言。
- **正負控制：** 390×844 正常樹 7.13%／6.12% 判通過；過近樹冠負例 100%／100% 判不通過（正確抓到）；正常夜景香火袋可見 94.77%、暖色像素 459，通過。12 畫幅夜景 12/12 通過。
- **其他三幕：** 12 畫幅中第二幕夜、第二幕日、第三幕、第四幕的開場相機位置、yaw、pitch、FOV 與基線逐項相同，只有第一幕開場改變。
- **錨點：** 靜態錨點與基線相同；只有移動物件帆船、轎子因抓取時刻不同而有差。
- **Node 網站入口重播：** `check-entry.mjs` 依新路線座標完成 24 分、192 個 DOM 欄位、重玩 0/10，PASS。

## 重跑

在要驗收的完整 SHA 上執行，輸出目錄須尚未存在。

```bash
python3 -m pip install -r tests/bk01/requirements.txt
npm ci --prefix tests/bk01
# 可連 CDN 的環境
python3 tests/bk01/run.py --chromium /path/to/chromium --mode all --out /tmp/bk01-act1-recheck
# 連不到 Three.js CDN 的沙箱：以與基線紀錄同 SHA 的本機檔回應 CDN 網址（npm pack three@0.160.0）
python3 tests/bk01/local-cdn.py --three /path/three.min.js -- --chromium /path/to/chromium --mode all --out /tmp/bk01-act1-recheck
cd tests/bk01 && python3 -B report.py --routes /tmp/bk01-act1-recheck --matrix /tmp/bk01-act1-recheck \
  --reference-inventory ../../docs/bangka-3d/bk01/reference/routes/observed-inventory.json --out /tmp/bk01-act1-report.json
cd ../.. && BK01_CHROMIUM=/path/to/chromium node tests/bk01/check-entry.mjs   # 沙箱再加 BK01_THREE_JS=/path/three.min.js
```

`report.py` 應印出 `A4 normal tree failures (0/12)`。`check-entry.mjs` 預設讀取本目錄的新路線；要重播原基線，請在基線 SHA 上設 `BK01_EVIDENCE=docs/bangka-3d/bk01/reference/routes/`。

## 環境與差異說明

- 本輪：Python 3.13.18、Playwright 1.62.0、Pillow 13.0.0、Chrome for Testing 151.0.7922.34（Google 官方 CfT 下載）、SwiftShader、DPR 1、Noto CJK。基線用的是系統 Chromium 156.0.8078.79，版本不同，截圖雜湊不可跨環境比對；遮罩是幾何渲染，本輪在同環境重跑基線 390×844 得到 13.95%／27.19%，與基線紀錄一致。
- 沙箱封鎖 jsDelivr 與 cdnjs，本輪以 `tests/bk01/local-cdn.py` 回應兩個 CDN 網址，檔案 SHA-256 `170c6789…49fa`（669,884 B）與基線 README 記錄的 CDN 檔相同；`network.json` 中的 CDN 請求即由本機回應。遊戲本體與 `run.py` 未修改。
- `check-entry.mjs` 只改兩處：證據目錄可用 `BK01_EVIDENCE` 指定（預設改為本目錄），以及沙箱可用 `BK01_THREE_JS` 指定本機 Three.js；判定邏輯不變。

## 證據

- [routes/](routes/)：四輪路線的原始 JSON、截圖、遮罩、網路、事件、卡片與幀紀錄（幀紀錄 gzip）。
- [matrix/](matrix/)：12 畫幅 × 5 開場共 60 張，含各自 `openings.json` 與樹遮罩 PNG。
- [report.json](report.json)：`report.py` 的完整性與 A4 判定。[run.log](run.log)：runner 輸出。
- 工具證據：[implementation/manifest.json](../../evidence/BK-01/implementation/manifest.json)。

## 仍待驗

- 真機：iPhone／iPad Safari、Android Chrome、桌面 Firefox、macOS Safari、實體觸控、瀏海與工具列安全區。本輪全部是 Chromium／SwiftShader 模擬，不可代簽。
- T1 每幕三回 30 秒效能、GPU 常駐記憶體、真實網路傳輸、完整碰撞與遮擋。
- 離線單檔：BK-04 尚未交付。BK-04 須沿用本補正的第一幕開場姿勢，製品到手後在斷網環境比對兩版一致。
- 第四幕地面軌道與「1928 計畫未實現」詞卡的既有偏差（P3）沿用，不在本票修改。

## 交給 Antigravity 的驗收重點

1. 固定受審 SHA（見 PR 與回報），確認 `index.html` 相對 `bb7fee6` 只改 `openings[0]` 一行。
2. 獨立重跑 12 畫幅矩陣，逐張用 `tree-normal.png` 重算全畫面與中央比例；特別看中央最接近門檻的 390×844（6.12%）、360×800、430×932，以及混合比例的 768×1024。
3. 確認過近負例仍為 100%／100% 且判不通過，夜景香火袋 guard 未退步。
4. 比對雙路線兩輪與基線的 ID、分數、結算、40×8 DOM 欄位，確認沒有因鏡位改變造成漏卡或點擊失敗。
5. 目視第一幕新開場：榕樹仍在左側框景、遠帆與渡口可見，直式右側茅草屋變大屬預期。
6. 真機與 BK-04 單檔維持待驗，不可用模擬結果簽核。
