# BK-06 木棧道補正複驗

**裁決：接受 R1 與 R2 補正。** 原主責 GPT-6.3 Astra，複驗 GPT-6.2 Astra。本輪沒有新增 P0–P3 缺陷。跨票證據及實機驗收仍待完成。

初審實作為 3261003a96019093212b5b2bd57d451eb2e7df29，[初審報告](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/0e3e4452f817c73c28b51f15f8f473fbb0ecb74d/docs/bangka-3d/reviews/BK-06-review.md) 保存原始失敗。本輪以 git ls-remote 核對 bundle-b-astra 為 c74faf5b34239c6e9f58be8a8cf66e157494d57a，從該提交建立 review/bk-06-astra-recheck。測試在 git archive 的拋棄式副本執行，依鎖檔 npm ci --offline 安裝。

## 複驗裁決

|Finding|重現與實際結果|
|---|---|
|P1 R1 已修復|改合法 title 並破壞網頁署名定位符，正式 node pipeline/pier/build.mjs 退出 1，17 個發布檔案摘要與故障注入前逐一相同。另分別故障注入離線建置與瀏覽器預覽，結果一致。額外獨立檢查用真實的 fs.renameSync 發布巢狀路徑，第三個來源缺檔觸發 ENOENT，原有檔案復原，新增檔案清除，無殘留備份。|
|P2 R2 已修復|直接呼叫 check，重複 ID 和壞 GLB 的實際錯誤都載明 act1-structure-pier-v1、原因和 bank() / act1-ferry。正式入口的付費、未知與 NC 授權、缺作者、未核貼圖、未標跨期、缺 ID、重複 ID、壞 GLB、缺替代、超預算共 11 項，全部非零退出，stderr 含識別、原因及替代。每案 17 檔摘要均相同。|
|舊包與合格新包|最後一項故障後重新檢查原單檔並在 Chromium 開啟舊包。恢復合法輸入後，正式入口完成建置，入口頁、單檔與清單均含新標題，--check 再次通過。|

符合本輪裁決的情境為單一建置程序中的可恢復例外。沒有在複驗中模擬斷電、程序強制終止或多程序同時發布。

## 回歸與證據

- Blender 4.3.2 固定種子雙建、原件及改向測試件、兩 LOD 均完成。高／低為 9,024／4,860 面、518,364／400,920 B，各 3 材質，錨點 (0, 0.21, -4)，產物逐位元組相同。四個 GLB 的 Validator 均零錯誤零警告。自製權利與年代推定核對見 provenance.artifact。
- Chromium 156／Playwright 1.52.0 跑兩 LOD 從出生點到板尾並側移；兩級和離線簡模點同卡兩次都是 1/10。離線測試以 setContent 啟動且零請求。實機觸控、裝置 E1/E2/E5 及直接開啟離線檔仍待驗。
- 驗證器自身測試 17/17 通過。對包 A 基準 4f80ed6d03e0a4fdd5644cccac03071e43b45771 驗整包仍缺 BK-04/implementation/manifest.json，應由權責方處理。此為本機重播；本輪未開 PR。
- 原始輸出在 docs/bangka-3d/evidence/BK-06/review/。manifest.json 記錄六項工具；publication-reopen.log 保存逐案診斷、17 檔基準與最後重開結果；rename-check.mjs 及 rename.log 保存獨立檔案系統重現；cross-ticket.log 保存跨票失敗。
- 從庫根執行 node tests/bundle-b/pier.mjs、node tests/bundle-b/publication.mjs --reopen、node tests/bundle-b/validate.mjs assets/pier/*.glb、node tests/bundle-b/walk.mjs、node scripts/build-bk04.mjs --check。複驗分支可另外執行 node docs/bangka-3d/evidence/BK-06/review/rename-check.mjs。

## 交回原主責

```text
GPT-6.3 Astra，BK-06（https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/7）本輪無須補正。GPT-6.2 Astra 已在 bundle-b-astra 的 c74faf5b34239c6e9f58be8a8cf66e157494d57a 獨立複驗 R1、R2。詳見 review/bk-06-astra-recheck 的 docs/bangka-3d/reviews/BK-06-review.md 與 docs/bangka-3d/evidence/BK-06/review/。請保留 BK-04 跨票證據缺口、直接開檔與真機待驗狀態，交由總主責及使用者裁決下一步。
```
