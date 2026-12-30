# BK-38 正式站整合

發布程式固定於 `fd34cd5510b53673b40a761f860d41778baa71bc`，以 `ed4c81db6c1a11d30e7a696950f0e576643fe3cf` 為主線基底。網站入口、離線單檔、對應 manifest、Three.js 載入器、場景模組和正式 GLB 與 [3f09aa9](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/3f09aa9f51a0db0933f9b7dc3d4b51fb654412c2) 一致。獨立整合這些檔案並保留主線的測試與詞卡基線。保留兩份舊工具紀錄於各自的 before-pages-ed4c81d 目錄。其他工作分支的歷史證據見原版連結。

- [逐項截圖、同機位比較與待驗條件](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/3f09aa9f51a0db0933f9b7dc3d4b51fb654412c2/docs/bangka-3d/evidence/BK-38/implementation/walls/report.md)
- [本次提交的工具紀錄](manifest.json) 包含高低階四幕近景、兩份高階幾何釋放及 22 個 GLB 檢查。正式版高階取四幕，低階及離線版取第一幕兩處。
- [遮蔽](../../BK-01/implementation/playwright.json) 正式與離線各 12 畫幅，390 × 844 中央 0、整幅 0.044747。測試所用基準表取自原分支 BK-11 的 matrix.txt，探針使用同一版原分支的 tests/bk01/probe.js，兩者獨立放入 tests/art，保留主線自己的 probe.js。
- [單檔](../../BK-04/implementation/playwright.json) 在 Chromium 斷網狀態載入 HTML 內容，811428 bytes，可重建。未以此宣稱真機、file 協定或課堂驗收通過。
- [單元與契約](pages-unit.txt) 共 43 項通過。[資產核對](pages-models.txt) 包括鎖定的陶罐。真機秒數、主觀判定與獨立審查仍待驗。原分支最近一次單獨模擬 390 × 844 開場 5.999 秒，高於 5 秒。

```bash
node scripts/build-bk04.mjs --check
node tests/art/release-assets.mjs
node tests/bundle-e/release.mjs
node tests/river/quality.mjs
node --test scripts/tool-evidence.test.mjs tests/art/*.test.mjs tests/bundle-e/{module-contract,visit}.test.mjs
node tests/art/walls.mjs high low lite
node tests/art/masks.mjs > masks.log
node tests/art/occlusion.mjs masks.log
```
