# BK-12 獨立審查（小卡）

- 工單：BK-12 (#13) 包 E 漁網/扁擔/陶罐
- 裁決：條件通過（待驗項未清前不放行整合）
- 補正負責人：agy（bundle-e-agy 主責）
- 複驗負責人：小卡
- 下一個動作：真機/T1/跨版筆電實測與正式 index.html 整合後複驗
- 受審 SHA：8b29da2cb73e2a40c02c19edcb7a998b69904de4
- base：3327d02fe9b79e97c86f14f58f2b87aeec42a0bc
- 工具取證 source：0de2da6dd0cf75bfbfe63b64f9d762af5414f177

## 獨立重現
- 指定路徑 diff 為空 ✓；tool-evidence 17/17 ✓；module-contract 16/16 ✓；verify-tool-evidence verified BK-11, BK-12 ✓
- BK-03 陶罐 SHA-256 實算 pipeline/release/current/assets/act1-prop-clay_pot-v1-lod0.glb = a610a703caa26e6836ab99ca6c176a3f34679cd845e75133e89ac2abfced7f59，與鎖定值一致 ✓
- Tanit XR 僅出現於 provenance 退件紀錄與防呆斷言，公開署名 hasRejectedTanit=false ✓
- 漁網開放網孔：module-contract pickGearHit 防誤觸 + Playwright 證據網孔/間隙負例全 null、正例 3/3 ✓（60/60 以證據紀錄為準，本機 gear-asset 缺相依未實跑，列待驗）
- Blender RNA/.gitattributes 同 BK-11 ✓；高低階 GLB 證據 triangles high/low/simple 齊 ✓

## Findings
- P2 待驗：真機、T1 效能、跨版實測、正式整合、gear-asset 本機實跑。

## 補正指令
```
agy：BK-12 本輪無須程式補正。請於真機/T1/跨版實測與正式整合完成後，
附新 SHA 與證據交小卡複驗；Tanit XR 不得進公開署名。
```
