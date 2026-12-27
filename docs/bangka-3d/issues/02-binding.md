# 02: 用渡口證明換外觀仍能點對詞卡

**Ticket ID**　BK-02　 **GitHub Issue**　[#3](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/3)

**Parent Spec**　[BKG-3D｜《艋舺三百年》四幕半寫實視覺與行動探索升級](../02-spec.md) · [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)

**Phase**　0　 **Priority**　P0

**Status:** ready-for-agent

> 工票已發布。實作另行啟動，有前置工票時須等其驗收完成。

**What to build:** 先在舊渡口引入獨立互動代理，讓同一地點能切換兩種內建外觀。

**Blocked by:** [BK-01｜鎖定四幕教學與開場基線](01-baseline.md) [#2](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/2)

**規格對照**　C4、F1、F2、F3、T1　｜　使用者故事 3、23、24、37

## Acceptance Criteria

- [ ] 舊渡口與簡單替身共用一個渡口 ID，實體、徽記、地環和 Locate 指向同一處。
- [ ] 棧道兩側不能落水，替身前後端皆可走，隔著遮擋物不能取得詞卡。
- [ ] 切換前後分數只增一次，其他 39 項基線相同。
- [ ] 交付版本、測試環境、可重跑步驟及實際結果。未測項標待驗，無新增付費需求。

## 驗證方式

徒步由出生點到棧道末端，來回換外觀並重點，再走原有通關路線。從網站入口驗證，不以直接操作內部計分狀態代替。

## 預期交付成果

可展示的雙外觀渡口與教學對照紀錄。範圍限上述行為，沿用已驗收的其他場景及替代素材。
