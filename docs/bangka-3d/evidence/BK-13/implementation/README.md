# 包 D 最終取證

來源 22a825896c8c8c6f6ade005cbda3e23795c94035。各票 implementation/views 為這個版本。較早 river/08、09、10 預覽反映各自當票版本。兩版 DATA、兩項歷史覆寫、card、allowed 及渡口 mark 逐字比對 c74faf5 相同。四十個 ID 唯一。離線用 setContent，file:// 待驗。

- BK-08 補測從樹前定位茅草屋，見 occlusion.mjs、occlusion.txt、views/behind-tree.jpg，背景帆 0/10，前方榕樹攔截 1/10。
- BK-09 補測兩版交換岸與棧道，執行 bash docs/bangka-3d/evidence/BK-09/implementation/cross.sh，見 cross.txt 及 cross/。連同主重播涵蓋雙版雙點。
- BK-10 最終開場高、低、單檔各 52、51、50 calls。無實機峰值結論。
- BK-13 原生 Canvas、失去 context 後 Canvas 短測 19.65、17.96 FPS，十筆輸入至 putImageData 返回值 p95 為 55.1、72.2 ms。兩路皆六卡後換幕，見 playwright.json。另跑 night.mjs，未注入時間的 WebGL 夜景正常，見 night.txt。Spector.js 是額外分離的四階擷取，spector.artifact 收錄逐筆 draw 及當幀資源增量，非總常駐資源。WebGL 以測試注入的 200 ms 幀間隔驗降級，非硬體跑分。

無實體裝置，不產生 device PASS。未驗完整 T1、E2 冷載與 E5，待小卡獨立審查及實機取證。
