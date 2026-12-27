# 24: 用米袋和算盤完成米行辨物

**Ticket ID**　BK-24　 **GitHub Issue**　[#25](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/25)

**Parent Spec**　[BKG-3D｜《艋舺三百年》四幕半寫實視覺與行動探索升級](../02-spec.md) · [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)

**Phase**　4　 **Priority**　P1

**Status:** ready-for-agent

> 工票已發布。實作另行啟動，有前置工票時須等其驗收完成。

**What to build:** 學生走到既有開間內的米行，辨認貨物和記帳工具。

**Blocked by:** [BK-21｜沿清代街屋走過連續遮簷](21-shops.md) [#22](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/22)

**規格對照**　A1、A2、D3、F1、F2、T1　｜　使用者故事 14、23、24

**本票主要詞卡**　米袋（act3-rice-sack）、算盤（act3-abacus）

## Acceptance Criteria

- [ ] 米行招牌正確或留白，布袋堆疊不浮空，算盤有可辨珠列。
- [ ] 近鄰目標可分別命中，桌後不誤觸，重複米袋僅一張卡。
- [ ] 轉屏或降低畫質後，兩卡及日誌定位保持一致。
- [ ] 每個列出的 ID 在正式版及輕量版均可由合法位置取得，複習不重計。新資產符合 NT$0、B1–B3 及 T2，按裝置核 E1，舊版簡模仍可用。

## 驗證方式

沿巷口走到櫃檯，先後點兩物並反向再試。從網站入口驗證，不以直接操作內部計分狀態代替。從輸入清單重新產生製品，核對該票範圍的合格與不合格輸入。

## 預期交付成果

米行櫃檯、貨物與雙卡驗證。範圍限上述行為，沿用已驗收的其他場景及替代素材。
