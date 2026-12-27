# 07: G1 在手機上驗證可授課的渡口

**Ticket ID**　BK-07　 **GitHub Issue**　[#8](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/8)

**Parent Spec**　[BKG-3D｜《艋舺三百年》四幕半寫實視覺與行動探索升級](../02-spec.md) · [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)

**Phase**　1　 **Priority**　P0

**Status:** ready-for-agent

> 工票已發布。實作另行啟動，有前置工票時須等其驗收完成。

**What to build:** 把第一個完整渡口設為可重播的手機示範，判定是否可展開河岸建模。

**Blocked by:** [BK-04｜讓單檔輕量版離線走完四幕](04-lite.md) [#5](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/5)、[BK-06｜重建一座能走到底的木棧道](06-pier.md) [#7](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/7)

**規格對照**　A1、A4、C3、D1、E1、E2、E4、T1、T2　｜　使用者故事 1、3、27、28、29、32、38、39、40

## Acceptance Criteria

- [ ] iPhone Safari 真機直橫向同時辨認河面、棧道與遠帆，符合 A4，走上棧道能開卡。
- [ ] 標準手機 E1、E2 路線和渡口三視點 A1 通過，單檔可達同卡。
- [ ] 替換壞包或壞檔後仍能取得渡口卡，任一證據缺失顯示暫停。
- [ ] 交付版本、測試環境、可重跑步驟及實際結果。未測項標待驗，無新增付費需求。

## 驗證方式

重播 T1 渡口、T2 渡口正反例，記錄實機型號、成品版本及通過或退回理由。從網站入口驗證，不以直接操作內部計分狀態代替。從輸入清單重新產生製品，核對該票範圍的合格與不合格輸入。

## 預期交付成果

可重播示範與 G1 放行紀錄，未通過不得標完成。範圍限上述行為，沿用已驗收的其他場景及替代素材。
