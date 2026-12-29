# BK-04｜單檔輕量版離線走完四幕

[BK-04 #5](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/5) · [父規格 #1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1) · 前置 [BK-01 #2](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/2)

Claude 主責補正，GPT-6.2 Sol 獨立驗收（使用者 2026-12-28 改派）。本版接手 Antigravity 在 `bundle-a-agy` @ `4f80ed6d03e0a4fdd5644cccac03071e43b45771` 的 BK-04 實作，只搬建置腳本與內嵌引擎，改以 main（含 BK-01 第一幕補正）重建，測試改寫為直接重播 BK-01 已接受的路線。包 A 對 `tests/bk01` 的改寫與 BK-01／BK-02 檔案未帶入。

## 製品

- `dist/bangka-lite.html`：由 `index.html` 產生的自含單檔。內嵌 `vendor/three-0.160.0/three.min.js`（npm `three@0.160.0` 的 `build/three.min.js`，SHA-256 `170c6789…49fa`，與 BK-01 記錄的 CDN 檔相同），`LICENSE` 取自同一套件。
- `dist/bangka-lite.manifest.json`：大小、來源 `index.html` SHA-256、詞卡 DATA SHA-256、引擎與授權 SHA-256。不含時間戳，可重建比對。
- 與 `index.html` 的差異只有四處：一個版本標記 `<meta>`、授權區塊樣式、`loadThree()` 改為直接啟動內嵌引擎、說明頁（右上「?」）加「核心授權與聲明」（專案聲明、共用詞卡來源、Three.js MIT 全文）。詞卡 `DATA`、場景、計分、日誌與結算程式碼逐字相同。
- 教師用法：把這一個 HTML 複製到電腦或手機，直接開啟即可，不需網路。

## 重建與檢查

```bash
node scripts/build-bk04.mjs           # 從 index.html 重建 dist/
node scripts/build-bk04.mjs --check   # dist/ 與重建結果逐位元比對，失敗代表過期
```

`index.html` 一改（例如 BK-02 渡口、BK-05 同站載入）就要重跑建置並提交新的 `dist/`，`--check` 會擋下過期製品。建置會拒絕：`loadThree()` 不只一個、說明頁錨點消失、DATA 不一致、引擎以外出現外部網址、超過 2,000,000 B。

## 離線驗收

```bash
npm ci --prefix tests/bk04
node tests/bk04/verify-bk04.mjs --out /tmp/bk04-run --chromium /path/to/chromium   # 或設 BK04_CHROMIUM
```

- 開檔途徑一律 `file://` 本機檔，瀏覽器 context 設為離線，所有非 `file://` 請求都攔下並記錄。受測檔不改、不注入探針。
- 冷開啟：桌機 1366×768 與 Pixel 7 模擬各 5 次，每次新的瀏覽器行程與空白設定檔。分別記錄載入完成、DOMContentLoaded（含引擎解析與第一幕建模）、首幀顯示、解除操作鎖、首次輸入生效（點說明頁並看到授權全文）。門檻 5,000 ms 逐次判定，超標照實記錄。
- 路線：以 `docs/bangka-3d/bk01/act1-fix/routes/390x844-24-1`、`390x844-40-1` 記錄的指標座標重播，每條 2 輪。全程走網站輸入：單字簿、Locate、滑鼠點擊、Next、複習、結算後複習、重玩。逐張比對 DOM 八欄與 BK-01 `observed-inventory.json`，比對 ID 順序、各幕地標與分數、6 張後開放換幕、首張複習不加分、結算文字及重玩清零。
- 輸出：`build.json`、`cold-opens.json`、`routes.json`、`environment.json`、`summary.json` 與截圖。本輪結果與工具紀錄見 `docs/bangka-3d/evidence/BK-04/implementation/`。

## 未在雲端驗證的項目

真實手機（iPhone Safari、Android Chrome）與桌機實體瀏覽器的離線開檔、觸控與 5 秒門檻需人工實測。步驟見 evidence 目錄的 `RESULTS.md`。
