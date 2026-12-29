# BK-11 獨立審查（小卡）

- 工單：BK-11 (#12) 包 E 草寮/茅草屋
- 裁決：條件通過（待驗項未清前不放行整合）
- 補正負責人：agy（bundle-e-agy 主責）
- 複驗負責人：小卡
- 下一個動作：真機/T1/跨版筆電實測與正式 index.html 整合後複驗
- 受審 SHA：8b29da2cb73e2a40c02c19edcb7a998b69904de4
- base：3327d02fe9b79e97c86f14f58f2b87aeec42a0bc
- 工具取證 source：0de2da6dd0cf75bfbfe63b64f9d762af5414f177

## 獨立重現
- `git diff base..HEAD -- index.html pipeline/release/ scripts/ package.json package-lock.json` = 0 bytes（空）✓
- `node --test scripts/tool-evidence.test.mjs` 17/17 ✓
- `node --test tests/bundle-e/module-contract.test.mjs` 16/16 ✓（含草寮開放內部零隱形牆、柱/背屏阻擋）
- `node scripts/verify-tool-evidence.mjs 3327d02… 'BK-11 BK-12'` → verified BK-11, BK-12 ✓

## 補正核對
- 補正一 Blender RNA：pipeline/shelters/shelters.py 動態 enum_items 相容 4.0–4.5/5.x ✓（跨版筆電實測待驗）
- 補正二 .gitattributes：py/mjs/js/json/sh eol=lf、glb/png/jpg/webm binary ✓
- 補正三 貼圖視覺等價：shelters-asset.mjs 正例（self/RGB/palette）+ 負例（resize/mean-shift/distribution/rotate）門檻齊 ✓（本機缺相依套件未實跑，ERR_MODULE_NOT_FOUND，列待驗）
- 高低階 GLB：assets/shelters thatched-hut/straw-shed high/low/parent/fixture 齊 ✓

## Findings
- P2 待驗（非阻斷補正）：真機、T1 效能、跨版 Blender 筆電實測、正式 index.html 整合、shelters-asset 本機實跑（相依缺失）。

## 補正指令
```
agy：BK-11 本輪無須程式補正。請於真機/T1/跨版實測與正式整合完成後，
附新 SHA 與證據交小卡複驗；不得改動受審範圍外檔案。
```
