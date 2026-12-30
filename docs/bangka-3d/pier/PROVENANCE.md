# 渡口來源與自審紀錄

2026-12-28，GPT-6.3 Astra 查核自製輸入。物件 act1-structure-pier-v1，教學鍵 act1-ferry。來源為同庫 pipeline/pier/source.json、pier.py 及 build.mjs。資產識別與檔案摘要見 assets/pier/manifest.json。工作版本以 evidence/BK-06/implementation/manifest.json 的 source 為準。

## 權利和年代

- 查閱基底 4f80ed6 的 index.html bank() 及 02-spec.md D1。沿用 26 板、兩側各 5 樁、樁距約 2.88 m 的河岸場景構想，非歷史測繪。18 世紀初晨光、灰綠水、繩綁木樁及濕板皆屬教學推定。1.7 m 人高對照約 0.81 m 的樁頂離板面高度。保留原本 2.15 m 視高，沒有更改詞卡與歷史敘述。
- 逐項檢視腳本。幾何以截面放樣，木紋由函數生成，無第三方模型、影像、字型、外站或試用服務。Blender、glTF Transform、Meshoptimizer、Sharp 與 Khronos Validator 只做本地加工或查核。測試件是同一自製父件旋轉 180°、放大 100 倍並加入多餘節點，未引入外部權利。Draco 不可用，未採用 Draco 編碼。
- 採 BK-03 的專案自製分類 SELF-OWNED-PROJECT/internal-v1，專案用途包括商用、AI 輔助改作、公開網站可下載交付，NT$0。無另授第三方開放授權。原始資料未含限制性附件。此為主責來源自查，保留獨審和正式放行。
- 作業程序由自製來源、隔離測試、驗證、候選製品依序進行。high.glb 與 low.glb 才是入口載入的版本。保留 parent.glb、fixture.glb、grain.png 及摘要供重建。說明按鈕可查署名，離線版只顯示簡模來源。失敗回退既有 bank() 模型。
