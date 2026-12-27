# 35: 連續五輪切幕仍可探索和複習

**Ticket ID**　BK-35　 **GitHub Issue**　[#36](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/36)

**Parent Spec**　[BKG-3D｜《艋舺三百年》四幕半寫實視覺與行動探索升級](../02-spec.md) · [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)

**Phase**　6　 **Priority**　P0

**Status:** ready-for-agent

> 工票已發布。實作另行啟動，有前置工票時須等其驗收完成。

**What to build:** 使用者跨幕往返、重玩及切回前景時仍能順暢上課。

**Blocked by:** [BK-20｜交付能分清傳說與史實的龍山寺導覽](20-gate-temple.md) [#21](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/21)、[BK-26｜交付可走通的清領商街課程](26-gate-street.md) [#27](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/27)、[BK-33｜完成市場街區與結算導覽](33-gate-market.md) [#34](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/34)

**規格對照**　E1、E2、E3、E4、E5、F3、T1　｜　使用者故事 27、28、29、39、41

## Acceptance Criteria

- [ ] 五輪後無錯幕、黑屏、事件重複或非預期重載，符合 E5 峰值與增幅。
- [ ] 各級三次路線及五次冷啟動符合 E1、E2，原始量測與 N/A 理由可查。
- [ ] 斷線、解碼失敗、晚到回應、無 WebGL 與 context loss 各自通關，已見卡仍可複習。
- [ ] 交付版本、測試環境、可重跑步驟及實際結果。未測項標待驗，無新增付費需求。

## 驗證方式

在 T1 目標裝置重播，分列 WebGL、Canvas、低階與前背景結果，核對 Safari 真機。從網站入口驗證，不以直接操作內部計分狀態代替。

## 預期交付成果

可重跑的穩定性路線、逐幕資源曲線與故障結果。範圍限上述行為，沿用已驗收的其他場景及替代素材。
