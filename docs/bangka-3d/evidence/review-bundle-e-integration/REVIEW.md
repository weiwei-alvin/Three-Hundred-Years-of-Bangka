# 包 E 整合複驗（小卡獨立審查）

受審：astra/BK-11-BK-12-pr47 @ f521fbbf6973e72d1fbe0fd61d6b93866f3abc7d（遠端 SHA 核對一致），同版取證 a6338ac8。判定：條件通過（無 P0/P1；P2 開場效能未放行，見下）。

## 複驗結果
- 工具證據：以 dd806ad 為基底 verify-tool-evidence 'BK-04 BK-11 BK-12' 輸出 verified。以包 D 基底 3327d02 驗 BK-11/BK-12 會缺 gltf-validator（該範圍含 GLB 但證據 source 為整合版），屬基底選用問題，非證據缺失，建議交付說明註明基底。
- 測試重跑：module-contract + tool-evidence 33/33 PASS；visit.test PASS；scene.mjs（SwiftShader headless）exit 0，三物命中與空隙防誤觸輸出正常。
- 接入核對：src/bundle-e 模組與 index.html GearHit/shelters 接入存在；陶罐 SHA a610a703…f59 記載於 assets/gear/manifest.json 與 provenance；390×844 中央遮蔽 0%、全畫面 4.4747% 記載於 BK-11 scene.md；單檔 780,947 bytes rebuild 紀錄一致；降級選階（160/48px、10% 遲滯）與切幕釋放記載完整。
- asset 測試需 Blender，本機未跑；補習班 Blender 5.3 先前實測 shelters/gear 全過（bundle-e-agy 補正版）。

## Findings
- P2 開場效能：SwiftShader 冷啟動正式版 8.29s、離線 7.01s 超 5s 目標。SwiftShader 為軟體渲染，真機 GPU 通常快數倍，此數據不能證明真機超標，也不能證明達標；G2 放行前需真機量測。在此之前維持未放行正確，不阻擋功能整合判定。
- P3：verify 基底說明缺失（上）。
- 未代簽：真機、離線檔直接開啟、E1/E2/E5、遠端 CI、G1/G2。
