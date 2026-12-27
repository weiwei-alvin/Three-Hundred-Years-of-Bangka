# 14: G2 以完整河岸課堂決定能否擴幕

**Ticket ID**　BK-14　 **GitHub Issue**　[#15](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/15)

**Parent Spec**　[BKG-3D｜《艋舺三百年》四幕半寫實視覺與行動探索升級](../02-spec.md) · [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)

**Phase**　2　 **Priority**　P0

**Status:** ready-for-agent

> 工票已發布。實作另行啟動，有前置工票時須等其驗收完成。

**What to build:** 讓教師在實機驗完整第一幕與進入下一幕，作出可回溯的擴幕決定。

**Blocked by:** [BK-08｜讓左側榕樹能近看又不擋河景](08-banyan.md) [#9](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/9)、[BK-09｜從棧道辨別帆船與獨木舟](09-boats.md) [#10](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/10)、[BK-10｜沿蘆葦岸看見水紋、晨霧與岸線](10-shore.md) [#11](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/11)、[BK-11｜比較茅草屋與草寮的使用方式](11-shelters.md) [#12](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/12)、[BK-12｜在岸邊找到漁網、陶罐與扁擔](12-gear.md) [#13](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/13)、[BK-13｜讓河岸在低效能裝置上自動降級](13-adaptive.md) [#14](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/14)

**規格對照**　A1、A4、B3、C3、D1、E1、E2、E3、E4、E5、F1、F2、F3、T1、T2　｜　使用者故事 1、21、24、25、29、32、38、39、40

## Acceptance Criteria

- [ ] 兩版可走完 10 項，5 鎖、6 開、10 可進下一幕，日誌正確。
- [ ] T1 裝置矩陣、第一幕所有畫幅與三視點通過，實機 FPS、載入、資源及降級達標。
- [ ] T2 全幕通過，五輪進出第一幕無殘留或進度錯置。未通過時 G2 不放行。
- [ ] 交付版本、測試環境、可重跑步驟及實際結果。未測項標待驗，無新增付費需求。

## 驗證方式

從乾淨製品重建、走兩種路線並核 T1／T2，逐項附證據及失敗原因。從網站入口驗證，不以直接操作內部計分狀態代替。從輸入清單重新產生製品，核對該票範圍的合格與不合格輸入。

## 預期交付成果

第一幕候選包、跨裝置對照與 G2 簽核表。範圍限上述行為，沿用已驗收的其他場景及替代素材。
