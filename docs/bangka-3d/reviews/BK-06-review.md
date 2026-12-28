# BK-06 木棧道獨立初審

**裁決：退回補正。** 原主責 GPT-6.3 Astra 修復 R1、R2，交 GPT-6.2 Astra 複驗。包 B 的跨票檢查亦未放行。

受審 origin/bundle-b-astra 為 3261003a96019093212b5b2bd57d451eb2e7df29，包 A 基準為 4f80ed6d03e0a4fdd5644cccac03071e43b45771。獨立分支 review/bk-06-astra。本機以 git archive 建立兩份測試副本。已核對 #1、#4、#6、#7，#7 未見留言，依 bundle-b-astra head 搜尋未見 PR。

## Findings

- **P0**　無。
- **P1 R1 阻斷，整批建置失敗仍留下混版。** C3／T2 要求保留上一個合格包。於拋棄式副本將 pipeline/pier/source.json 的 title 改為「審查用第二版棧道」，將 index.html 中的 /*generated-pier*/ 改成 /*missing-marker*/，記錄 assets/pier/manifest.json 和 dist/bangka-lite.html 的 SHA-256。執行 node pipeline/pier/build.mjs，於第 104 行失敗、退出 1。第 96–97 行已寫入資產與清單。清單從 04635648… 變成 281e99cb…；單檔保持 6b0eb4ed…。下游即使拒絕署名產生，也已將新清單留在發布位置。請暫存完整候選包，驗證成功後才發布，部署中途失敗須能復原，測試所有受管輸出前後摘要。
- **P2 R2 阻斷，退件原因缺少識別及替代，現有測試自行補印。** T2.2。pipeline/pier/build.mjs 的 check([source,source],approved) 只拋出 duplicate or missing id，check([source],Buffer.from('bad')) 只拋出 GLB Invalid data。tests/bundle-b/pier.mjs 以預期字串自行印出 ID、替代，並比對從未交給 check 寫入的既有檔案。維護者無法憑實際錯誤定位物件與替代，也無法憑該測試判定發布是否安全。逐一測試 11 項輸入在發布流程的實際錯誤、非零退出與完整舊包。
- **P3**　無。

## 驗收與限制

|項目|獨立結果|
|---|---|
|固定建模與最佳化|npm ci --offline 成功。Blender 4.3.2、glTF Transform 套件 4.5.1 重建兩次，兩 LOD 和已提交位元組一致。高／低 9,024／4,860 面、518,364／400,920 B，均三材質，同一錨點 (0, 0.21, -4)，約 2.97 × 1.456 × 12.74 m。|
|模型與權利|父件、自製旋轉放大測試件與兩 LOD 經 Validator 均零錯誤零警告。來源與權利核對見 provenance.artifact。板頭圖可辨木紋、繩圈、柱腳暗部。|
|行走與點卡|Chromium 156、640×360、SwiftShader；兩 LOD 中央前進至 z 約 −14.3，右移至 x 約 1.10，在限制內；高、低、離線簡模同點兩次均 1/10。離線以 setContent 載入且零請求。單檔 --check 通過。該路線的點卡在出生位置；末端與雙側鄰近空白誤點、真機觸控、直接開檔及按裝置 E1／E2／E5 待驗。|
|跨票 CI|驗證器自身 17/17 通過。以包 A 基準跑 node scripts/verify-tool-evidence.mjs 4f80ed6d03e0a4fdd5644cccac03071e43b45771 BK-06，實際缺 BK-04/implementation/manifest.json。包 B 變更 scripts/build-bk04.mjs，觸發跨票證據要求。包 A 權責另行處理；無 PR 執行紀錄。|

證據位於 docs/bangka-3d/evidence/BK-06/review/。manifest.json 收錄工具版本、命令與摘要；failure-injection.log、cross-ticket.log 分別保存失敗原文。npm ci 後從庫根重跑 node tests/bundle-b/pier.mjs、node tests/bundle-b/validate.mjs assets/pier/*.glb、node tests/bundle-b/walk.mjs 及 node scripts/build-bk04.mjs --check。

## 交回原主責

```text
GPT-6.3 Astra，請在 bundle-b-astra 補正 BK-06（https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/7），交由 GPT-6.2 Astra 複驗。受審提交 3261003a96019093212b5b2bd57d451eb2e7df29，報告 docs/bangka-3d/reviews/BK-06-review.md，證據 docs/bangka-3d/evidence/BK-06/review/。
先修 R1：於拋棄副本更新合法 title 並使署名定位失效，確認正式入口非零退出時所有發布輸出保留原摘要；在資產、署名、輕量包、預覽驗證通過後一致發布。再修 R2：以正式發布路徑注入 T2 十一類退件，檢查實際診斷含違規物件、原因及替代，驗舊包仍可開啟並保存摘要。
重跑雙建、四 GLB 驗證、兩 LOD 實走與點卡、輕量包 --check、跨票證據檢查；保留失敗與修復對照。維持既有詞卡、碰撞、模型及權利條件。BK-04 證據交原權責處理，實機列待驗。本輪限本地 commit，依使用者指示另候推送核准。回傳完整新 SHA、差異、逐項結果、證據與複驗命令。
```
