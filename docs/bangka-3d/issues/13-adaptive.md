# 13: 讓河岸在低效能裝置上自動降級

**Ticket ID**　BK-13　 **GitHub Issue**　[#14](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/14)

**Parent Spec**　[BKG-3D｜《艋舺三百年》四幕半寫實視覺與行動探索升級](../02-spec.md) · [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)

**Phase**　2　 **Priority**　P0

**Status:** ready-for-agent

> 工票已發布。實作另行啟動，有前置工票時須等其驗收完成。

**What to build:** 用渡口示範在低幀率或缺解碼器時調低負載，學生不必重新開始。

**Blocked by:** [BK-07｜G1 在手機上驗證可授課的渡口](07-gate-one.md) [#8](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/8)

**規格對照**　E1、E2、E3、E4、E5、F3、T1　｜　使用者故事 27、28、29、39

## Acceptance Criteria

- [ ] 兩個低幀率視窗觸發降級，記錄 DPR、效果及 LOD 變化，本幕不來回跳動。
- [ ] 在 LOD 邊界往返無連續閃爍，無壓縮支援時使用合格替代。
- [ ] 強制無 WebGL 仍可取六張，Canvas 達 E4，正常夜景不誤切。
- [ ] 交付版本、測試環境、可重跑步驟及實際結果。未測項標待驗，無新增付費需求。

## 驗證方式

先取兩張再限速、禁解碼、失去 context，續玩過關並核原始幀時間。從網站入口驗證，不以直接操作內部計分狀態代替。

## 預期交付成果

可展示的降級與續玩路線、逐級資源對照。範圍限上述行為，沿用已驗收的其他場景及替代素材。
