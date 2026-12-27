# 04: 讓單檔輕量版離線走完四幕

**Ticket ID**　BK-04　 **GitHub Issue**　[#5](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/5)

**Parent Spec**　[BKG-3D｜《艋舺三百年》四幕半寫實視覺與行動探索升級](../02-spec.md) · [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)

**Phase**　0　 **Priority**　P0

**Status:** ready-for-agent

> 工票已發布。實作另行啟動，有前置工票時須等其驗收完成。

**What to build:** 教師只帶一個自含 HTML 也能授課，與正式入口共用詞卡來源。

**Blocked by:** [BK-01｜鎖定四幕教學與開場基線](01-baseline.md) [#2](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/2)

**規格對照**　C4、E2、F1、F3、T1　｜　使用者故事 21、24、25、26、30

## Acceptance Criteria

- [ ] 全新環境斷網開啟，無必要外部請求，含核心授權聲明，檔案 ≤2 MB。
- [ ] 五次離線開啟皆在 5 秒內可操作，四幕均可到達。
- [ ] 兩條路線分別得到 24 與 40，複習及重玩與基準一致。
- [ ] 交付版本、測試環境、可重跑步驟及實際結果。未測項標待驗，無新增付費需求。

## 驗證方式

在桌機及可執行 HTML 的手機瀏覽環境清快取斷網開啟，記錄實際開檔途徑和請求。從網站入口驗證，不以直接操作內部計分狀態代替。

## 預期交付成果

可重建的輕量版製品與離線驗收紀錄。範圍限上述行為，沿用已驗收的其他場景及替代素材。
