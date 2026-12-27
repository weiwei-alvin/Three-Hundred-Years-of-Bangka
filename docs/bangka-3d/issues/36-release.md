# 36: 從清單重建兩版並核對發行資格

**Ticket ID**　BK-36　 **GitHub Issue**　[#37](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/37)

**Parent Spec**　[BKG-3D｜《艋舺三百年》四幕半寫實視覺與行動探索升級](../02-spec.md) · [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)

**Phase**　6　 **Priority**　P0

**Status:** ready-for-agent

> 工票已發布。實作另行啟動，有前置工票時須等其驗收完成。

**What to build:** 發行者從同一來源產出可追溯的雙版候選包，訪客能查閱實際使用作品。

**Blocked by:** [BK-20｜交付能分清傳說與史實的龍山寺導覽](20-gate-temple.md) [#21](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/21)、[BK-26｜交付可走通的清領商街課程](26-gate-street.md) [#27](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/27)、[BK-33｜完成市場街區與結算導覽](33-gate-market.md) [#34](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/34)

**規格對照**　A3、B1、B2、B3、C1、C2、C3、C4、E1、T2　｜　使用者故事 33、34、35、36、37、38、41

## Acceptance Criteria

- [ ] 兩次乾淨重建達 C3，40 個 ID、實際引用與史料、版本、署名一致，新增成本 NT$0。
- [ ] 每版兩次操作內可開署名，無未授權原檔或缺漏聲明，輕量版斷網可讀。
- [ ] T2 每個負例均擋下發行，能還原前版，沒有未審核的候選素材。
- [ ] 交付版本、測試環境、可重跑步驟及實際結果。未測項標待驗，無新增付費需求。

## 驗證方式

比較雙次清單，逐一注入拒絕樣本並驗證回復，記錄檔案摘要。 從輸入清單重新產生製品，核對該票範圍的合格與不合格輸入。

## 預期交付成果

兩種本地候選製品、署名、授權及拒絕紀錄。範圍限上述行為，沿用已驗收的其他場景及替代素材。
