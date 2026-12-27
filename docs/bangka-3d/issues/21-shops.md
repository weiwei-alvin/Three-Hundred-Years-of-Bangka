# 21: 沿清代街屋走過連續遮簷

**Ticket ID**　BK-21　 **GitHub Issue**　[#22](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/22)

**Parent Spec**　[BKG-3D｜《艋舺三百年》四幕半寫實視覺與行動探索升級](../02-spec.md) · [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)

**Phase**　4　 **Priority**　P1

**Status:** ready-for-agent

> 工票已發布。實作另行啟動，有前置工票時須等其驗收完成。

**What to build:** 沿巷口走進店前遮蔽空間，辨別街屋和騎樓。

**Blocked by:** [BK-14｜G2 以完整河岸課堂決定能否擴幕](14-gate-bank.md) [#15](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/15)

**規格對照**　A2、A3、A4、C1、D3、E3、F2、T1　｜　使用者故事 12、31、36、37

**本票主要詞卡**　騎樓（act3-arcade）、街屋（act3-shophouse）

## Acceptance Criteria

- [ ] 至少三種參數組合生成連續街巷，屋脊及開間有變化，標示後世差異。
- [ ] 由巷口可看見延伸街道，簷下可通行，碰撞與柱位一致。
- [ ] 兩卡可分別取得，重複店屋不重計，遠近切換不封路。
- [ ] 每個列出的 ID 在正式版及輕量版均可由合法位置取得，複習不重計。新資產符合 NT$0、B1–B3 及 T2，按裝置核 E1，舊版簡模仍可用。

## 驗證方式

沿兩側各走一趟，核店面尺度、街型證據、兩卡及重複繪製量。從網站入口驗證，不以直接操作內部計分狀態代替。從輸入清單重新產生製品，核對該票範圍的合格與不合格輸入。

## 預期交付成果

模組化街巷、兩個學習點與街型對照。範圍限上述行為，沿用已驗收的其他場景及替代素材。
