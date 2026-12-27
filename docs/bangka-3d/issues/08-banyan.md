# 08: 讓左側榕樹能近看又不擋河景

**Ticket ID**　BK-08　 **GitHub Issue**　[#9](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/9)

**Parent Spec**　[BKG-3D｜《艋舺三百年》四幕半寫實視覺與行動探索升級](../02-spec.md) · [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)

**Phase**　2　 **Priority**　P0

**Status:** ready-for-agent

> 工票已發布。實作另行啟動，有前置工票時須等其驗收完成。

**What to build:** 學生從河景走向榕樹，能看出樹幹、枝葉空隙與氣根，並取得榕樹卡。

**Blocked by:** [BK-07｜G1 在手機上驗證可授課的渡口](07-gate-one.md) [#8](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/8)

**規格對照**　A1、A2、A4、C2、D1、F2、T1　｜　使用者故事 1、2、22、23、32

**本票主要詞卡**　榕樹（act1-banyan）

## Acceptance Criteria

- [ ] 各畫幅滿足 A4 兩項遮蔽上限，水面、棧道、遠帆可讀。
- [ ] 氣根不封死主路，走近樹幹不穿模，轉向後不跳回出生點。
- [ ] 切換遠近輪廓仍能點中同一棵榕樹，樹後物件不誤觸。
- [ ] 每個列出的 ID 在正式版及輕量版均可由合法位置取得，複習不重計。新資產符合 NT$0、B1–B3 及 T2，按裝置核 E1，舊版簡模仍可用。

## 驗證方式

逐尺寸截取遮罩和首幀，轉屏後沿樹側來回，復查故意放大樹冠反例。從網站入口驗證，不以直接操作內部計分狀態代替。從輸入清單重新產生製品，核對該票範圍的合格與不合格輸入。

## 預期交付成果

榕樹場景變體、遮蔽比例表及點選回放。範圍限上述行為，沿用已驗收的其他場景及替代素材。
