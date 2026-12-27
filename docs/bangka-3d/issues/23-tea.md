# 23: 在茶行前讀懂店招

**Ticket ID**　BK-23　 **GitHub Issue**　[#24](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/24)

**Parent Spec**　[BKG-3D｜《艋舺三百年》四幕半寫實視覺與行動探索升級](../02-spec.md) · [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)

**Phase**　4　 **Priority**　P1

**Status:** ready-for-agent

> 工票已發布。實作另行啟動，有前置工票時須等其驗收完成。

**What to build:** 在已定位店面找到茶行，分辨店鋪與懸掛招牌。

**Blocked by:** [BK-21｜沿清代街屋走過連續遮簷](21-shops.md) [#22](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/22)

**規格對照**　A3、C1、D3、F1、F2、T1　｜　使用者故事 14、24、36

**本票主要詞卡**　茶行（act3-tea-shop）、招牌（act3-signboard）

## Acceptance Criteria

- [ ] 茶行、剝皮寮招牌依白名單繪製，模擬缺字時為空白板。
- [ ] 茶箱和木門不遮通路，茶行與招牌各開原卡。
- [ ] 側視或遠近切換不錯貼到鄰店，不補入後期店名。
- [ ] 每個列出的 ID 在正式版及輕量版均可由合法位置取得，複習不重計。新資產符合 NT$0、B1–B3 及 T2，按裝置核 E1，舊版簡模仍可用。

## 驗證方式

桌機和手機各測正字、缺字、側向點選及日誌定位。從網站入口驗證，不以直接操作內部計分狀態代替。從輸入清單重新產生製品，核對該票範圍的合格與不合格輸入。

## 預期交付成果

茶行店面、兩張詞卡互動與字形測例。範圍限上述行為，沿用已驗收的其他場景及替代素材。
