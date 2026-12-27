# 01: 鎖定四幕教學與開場基線

**Ticket ID**　BK-01　 **GitHub Issue**　[#2](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/2)

**Parent Spec**　[BKG-3D｜《艋舺三百年》四幕半寫實視覺與行動探索升級](../02-spec.md) · [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)

**Phase**　0　 **Priority**　P0

**Status:** ready-for-agent

> 工票已發布。實作另行啟動，有前置工票時須等其驗收完成。

**What to build:** 讓維護者從現行入口重播四幕，辨認後續替換造成的退步。

**Blocked by:** None (can start immediately)

**規格對照**　A4、F1、F2、F3、E1、T1　｜　使用者故事 21、22、23、24、25、26、39

## Acceptance Criteria

- [ ] 列出四幕各 10 個 ID 及畫面實際顯示的詞卡欄位，標記兩處史實覆寫。
- [ ] 可重跑 24 和 40 分路線，輸出五種開場與視窗方向、幀時間、繪製及資源紀錄。
- [ ] 過近樹冠反例必須被抓到，正常夜景通過。未能量測的欄位保留原因。
- [ ] 保存輸入版號、環境及原始輸出，不能把模擬數值當作實機通過。

## 驗證方式

同版重跑兩次比較 ID、結算值與地標，對照調查表，無法取得真機時只列為模擬。從網站入口驗證，不以直接操作內部計分狀態代替。

## 預期交付成果

可重播情境、基準快照、40 項清冊與已知偏差表。範圍限上述行為，沿用已驗收的其他場景及替代素材。
